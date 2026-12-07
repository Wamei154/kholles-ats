#!/usr/bin/env python3
"""Convert the school's one-page, text-based colloscope PDF into static JS data."""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from collections import Counter
from datetime import date
from pathlib import Path

import pymupdf


ROOT = Path(__file__).resolve().parents[1]
WEEK_CODE = re.compile(r"^[AB]-\d+$")
DATE = re.compile(r"^\d{2}/\d{2}$")
GROUP_VALUE = re.compile(r"^\d{1,2}(?:\.\d+)?$")
TIME = re.compile(r"^\d{1,2}h\d{2}-\d{1,2}h\d{2}$")
DAY = re.compile(r"^(?:Lun|Mar|Mer|Jeu|Ven)$")
PROFESSOR = re.compile(r"^Gr\.?\s*(\d+)$")
ACADEMIC_YEAR = re.compile(r"\b(\d{2})\s*[-–]\s*(\d{2})\b")


def _plain(text: str) -> str:
    return (
        unicodedata.normalize("NFKD", text)
        .encode("ascii", "ignore")
        .decode("ascii")
        .lower()
        .strip()
    )


def _group_lines(words: list[tuple]) -> list[dict]:
    lines: list[dict] = []
    for word in sorted(words, key=lambda item: (item[1], item[0])):
        x0, y0, x1, y1, text, *_ = word
        if not lines or y0 - lines[-1]["anchor"] > 1:
            lines.append({"anchor": y0, "words": []})
        lines[-1]["words"].append(
            {"x0": x0, "x1": x1, "y0": y0, "y1": y1, "text": text}
        )
    return lines


def _rotated_labels(page: pymupdf.Page) -> tuple[list[dict], list[dict]]:
    subjects: list[dict] = []
    tp_groups: list[dict] = []

    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            for span in line["spans"]:
                x0, y0, x1, y1 = span["bbox"]
                if x0 >= 130:
                    continue
                text = span["text"].strip()
                normalized = _plain(text)
                subject = None
                if normalized.startswith("mathematiques"):
                    subject = "Mathématiques"
                elif normalized.startswith("physique"):
                    subject = "Physique"
                elif normalized.startswith("anglais"):
                    subject = "Anglais"
                elif normalized.startswith("meca"):
                    subject = "Mécanique"
                elif normalized.startswith("elec"):
                    subject = "Électricité"
                elif normalized.startswith("francais"):
                    subject = "Français"
                if subject:
                    subjects.append({"subject": subject, "top": y0, "bottom": y1})
                    continue

                group_match = PROFESSOR.fullmatch(text)
                if group_match:
                    tp_groups.append(
                        {
                            "group": group_match.group(1),
                            "top": y0,
                            "bottom": y1,
                        }
                    )

    if not subjects or len(tp_groups) != 3:
        raise ValueError("Les libellés de matière ou les trois groupes TP Info sont introuvables.")
    return subjects, tp_groups


def _subject_at(y: float, subjects: list[dict]) -> str:
    def distance(label: dict) -> float:
        if y < label["top"]:
            return label["top"] - y
        if y > label["bottom"]:
            return y - label["bottom"]
        return 0

    return min(subjects, key=distance)["subject"]


def _week_columns(words: list[tuple], first_year: int) -> list[dict]:
    codes = [
        {"code": word[4], "center": (word[0] + word[2]) / 2}
        for word in words
        if 58 <= word[1] <= 63 and WEEK_CODE.fullmatch(word[4])
    ]
    dates = [
        {"date": word[4], "center": (word[0] + word[2]) / 2}
        for word in words
        if 66 <= word[1] <= 70 and DATE.fullmatch(word[4])
    ]
    if len(codes) != 27 or len(dates) != len(codes):
        raise ValueError("Le PDF doit contenir exactement 27 semaines A/B avec leurs dates.")

    columns = []
    academic_year = first_year
    for code, week_date in zip(codes, dates):
        if abs(code["center"] - week_date["center"]) > 2:
            raise ValueError("Les colonnes des semaines et des dates ne sont pas alignées.")
        day, month = (int(part) for part in week_date["date"].split("/"))
        if columns and month < int(columns[-1]["date"].split("/")[1]):
            academic_year += 1
        columns.append(
            {
                "code": code["code"],
                "date": week_date["date"],
                "startsOn": date(academic_year, month, day).isoformat(),
                "center": code["center"],
            }
        )

    for column in columns:
        del column["center"]
    return columns


def _values_for_line(line: dict, columns: list[dict], centers: list[float]) -> list[str]:
    values = ["-"] * len(columns)
    for word in line["words"]:
        if not GROUP_VALUE.fullmatch(word["text"]) or word["x0"] < 280:
            continue
        center = (word["x0"] + word["x1"]) / 2
        index = min(range(len(centers)), key=lambda candidate: abs(centers[candidate] - center))
        if abs(centers[index] - center) > 9:
            raise ValueError(f"Valeur {word['text']!r} hors des colonnes de semaine.")
        if values[index] != "-":
            raise ValueError(f"Plusieurs groupes détectés dans la semaine {columns[index]['code']}.")
        values[index] = word["text"]
    return values


def parse_colloscope(pdf_path: Path) -> dict:
    try:
        document = pymupdf.open(pdf_path)
    except (pymupdf.FileDataError, OSError) as error:
        raise ValueError(f"Impossible d’ouvrir le PDF : {error}") from error

    if document.page_count != 1:
        raise ValueError("Le PDF doit contenir une seule page.")

    page = document[0]
    if page.rect.width <= page.rect.height:
        raise ValueError("Le PDF doit être en orientation paysage.")

    page_text = page.get_text()
    words = page.get_text("words")
    if len(words) < 500 or "COLLOSCOPE ATS ROUEN" not in page_text.upper():
        raise ValueError("Le PDF ne contient pas le tableau de colloscope attendu sous forme de texte.")

    year_match = ACADEMIC_YEAR.search(page_text)
    if not year_match or int(year_match.group(2)) != (int(year_match.group(1)) + 1) % 100:
        raise ValueError("L’année scolaire (par exemple 26-27) est absente ou invalide dans le PDF.")
    year_suffix = int(year_match.group(1))
    first_year = (1900 if year_suffix >= 80 else 2000) + year_suffix

    columns = _week_columns(words, first_year)
    centers = [
        (word[0] + word[2]) / 2
        for word in words
        if 58 <= word[1] <= 63 and WEEK_CODE.fullmatch(word[4])
    ]
    subjects, tp_groups = _rotated_labels(page)
    lines = _group_lines([word for word in words if 78 <= word[1] <= 560 and 130 <= word[0] <= 755])
    records = []

    for line in lines:
        line_words = line["words"]
        time_words = [word for word in line_words if TIME.fullmatch(word["text"])]
        if not time_words:
            continue

        y = line["anchor"]
        day_words = [word for word in line_words if DAY.fullmatch(word["text"])]
        professor_words = [
            word for word in line_words if 130 <= word["x0"] < 200 and not GROUP_VALUE.fullmatch(word["text"])
        ]
        room_words = [word for word in line_words if 200 <= word["x0"] < 231]
        subject = _subject_at(y, subjects)
        if not professor_words or not room_words:
            merged_cells = [
                candidate
                for candidate in lines
                if abs(candidate["anchor"] - y) <= 20
                and _subject_at(candidate["anchor"], subjects) == subject
                and any(130 <= word["x0"] < 200 for word in candidate["words"])
                and any(200 <= word["x0"] < 231 for word in candidate["words"])
            ]
            if merged_cells:
                source_words = min(merged_cells, key=lambda candidate: abs(candidate["anchor"] - y))["words"]
                professor_words = [
                    word for word in source_words if 130 <= word["x0"] < 200
                ]
                room_words = [word for word in source_words if 200 <= word["x0"] < 231]
        if not day_words or not professor_words or not room_words:
            raise ValueError(f"Informations de professeur, salle ou horaire manquantes à la ligne {y:.1f}.")

        professor = " ".join(word["text"] for word in sorted(professor_words, key=lambda item: item["x0"]))
        room = " ".join(word["text"] for word in sorted(room_words, key=lambda item: item["x0"]))
        day = sorted(day_words, key=lambda item: item["x0"])[0]["text"]
        time = sorted(time_words, key=lambda item: item["x0"])[0]["text"]
        tp_group = next(
            (
                group
                for group in tp_groups
                if group["top"] - 9 <= y <= group["bottom"] + 9
            ),
            None,
        )

        if tp_group:
            data_lines = [
                candidate
                for candidate in lines
                if tp_group["top"] - 9 <= candidate["anchor"] <= tp_group["bottom"] + 9
                and any(
                    GROUP_VALUE.fullmatch(word["text"]) and word["x0"] >= 280
                    for word in candidate["words"]
                )
            ]
            if len(data_lines) != 5:
                raise ValueError(f"Le groupe TP Info {tp_group['group']} doit avoir 5 lignes de répartition.")
            subject = f"TP Info - Groupe {tp_group['group']}"
        else:
            data_lines = [line]

        for data_line in data_lines:
            records.append(
                {
                    "subject": subject,
                    "prof": professor,
                    "room": room,
                    "time": f"{day} {time}",
                    "groups": _values_for_line(data_line, columns, centers),
                }
            )

    subject_counts = Counter(record["subject"] for record in records)
    required_subjects = {"Mathématiques", "Physique", "Anglais", "Mécanique", "Électricité", "Français"}
    if not required_subjects.issubset(subject_counts) or len(records) < 50:
        raise ValueError(f"Tableau incomplet : matières ou lignes manquantes ({dict(subject_counts)}).")
    if any(len(record["groups"]) != len(columns) for record in records):
        raise ValueError("Le nombre de cellules par ligne ne correspond pas au nombre de semaines.")

    return {"weeks": columns, "records": records}


def write_javascript(data: dict, output_path: Path) -> None:
    serialized = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    serialized = serialized.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    output_path.write_text(f"window.colloscopeData = {serialized};\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=ROOT / "colloscope.pdf")
    parser.add_argument("--output", type=Path, default=ROOT / "colloscope-data.js")
    args = parser.parse_args()

    try:
        data = parse_colloscope(args.input)
    except ValueError as error:
        print(f"Erreur de génération du colloscope : {error}", file=sys.stderr)
        return 1

    write_javascript(data, args.output)
    print(f"{len(data['records'])} lignes et {len(data['weeks'])} semaines générées dans {args.output}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
