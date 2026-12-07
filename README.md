# Colloscope ATS — Rouen

Site statique pour consulter les khôlles et les TP par groupe et par semaine, et afficher l’emploi du temps de la classe.

## Mettre à jour le colloscope

Remplace `colloscope.pdf` à la racine du dépôt par le nouveau PDF, en gardant exactement ce nom, puis pousse le changement sur la branche `main`. GitHub Actions extrait les semaines, les groupes, les enseignants, les salles et les horaires, puis met à jour `colloscope-data.js`. La mise à jour du site intervient après la fin de cette action.

Le parseur prend en charge le PDF fourni par le lycée : une page A4 paysage, avec du texte sélectionnable, les semaines A/B en colonnes et le tableau organisé par matière comme le document 2026–2027. Les PDF scannés, les mises en page différentes ou les valeurs qui ne sont pas intégrées comme texte ne sont pas pris en charge automatiquement ; dans ce cas l’action échoue sans remplacer les données publiées. Vérifie toujours les changements importants avec le PDF source.

Pour que l’action puisse enregistrer le fichier généré, autorise l’écriture du contenu du dépôt dans **Settings → Actions → General → Workflow permissions**. Une règle de protection de `main` ne doit pas bloquer le push de `github-actions[bot]`. Si GitHub Pages est utilisé, sa source de publication doit rester configurée comme avant.

## Développement et tests

Le site s’ouvre directement avec `index.html`; aucun outil de build n’est nécessaire. Pour régénérer les données à la main :

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python scripts\parse_colloscope.py
python -m unittest discover -s tests
```

Le PDF utilisé pour la génération est `colloscope.pdf`. `data.js` conserve seulement les devoirs et observations saisis dans l’agenda. Les flashcards et leur contenu ont été retirés.

`edt.jpg` contient l’emploi du temps affiché dans l’onglet correspondant ; il peut être remplacé séparément.
