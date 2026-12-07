import tempfile
import unittest
from collections import Counter
from pathlib import Path

import pymupdf

from scripts.parse_colloscope import ROOT, parse_colloscope


class ParseColloscopeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = parse_colloscope(ROOT / "colloscope.pdf")

    def test_extracts_the_pdf_week_columns_and_academic_year(self):
        weeks = self.data["weeks"]
        self.assertEqual(len(weeks), 27)
        self.assertEqual(weeks[0], {"code": "A-1", "date": "01/09", "startsOn": "2026-09-01"})
        self.assertEqual(weeks[2]["code"], "A-3")
        self.assertEqual(weeks[-1], {"code": "A-27", "date": "12/04", "startsOn": "2027-04-12"})

    def test_extracts_each_subject_and_tp_assignment_line(self):
        counts = Counter(record["subject"] for record in self.data["records"])
        self.assertEqual(counts["Mathématiques"], 15)
        self.assertEqual(counts["Physique"], 8)
        self.assertEqual(counts["Anglais"], 8)
        self.assertEqual(counts["Mécanique"], 4)
        self.assertEqual(counts["Électricité"], 4)
        self.assertEqual(counts["Français"], 2)
        self.assertEqual(counts["TP Info - Groupe 1"], 5)
        self.assertEqual(counts["TP Info - Groupe 2"], 5)
        self.assertEqual(counts["TP Info - Groupe 3"], 5)

    def test_extracts_the_pdf_cells_and_french_student_subgroups(self):
        devalland = next(
            record
            for record in self.data["records"]
            if record["prof"] == "M. Devalland" and record["room"] == "403"
        )
        self.assertEqual(devalland["groups"][:5], ["-", "-", "11", "-", "1"])

        french = next(record for record in self.data["records"] if record["time"] == "Ven 17h30-18h00")
        self.assertEqual(french["groups"][2], "5.1")
        self.assertEqual(french["groups"][25], "15.3")

    def test_rejects_an_invalid_pdf_instead_of_generating_partial_data(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            invalid_pdf = Path(temporary_directory) / "not-a-colloscope.pdf"
            invalid_pdf.write_bytes(b"not a PDF")
            with self.assertRaises(ValueError):
                parse_colloscope(invalid_pdf)


if __name__ == "__main__":
    unittest.main()
