# Colloscope ATS — Rouen

Site statique pour consulter le planning hebdomadaire des cours, TP et khôlles par groupe et par semaine.

## Mettre à jour le colloscope

Remplace `colloscope.pdf` à la racine du dépôt par le nouveau PDF, en gardant exactement ce nom, puis pousse le changement sur la branche `main`. GitHub Actions extrait les semaines, les groupes, les enseignants, les salles et les horaires, puis met à jour `colloscope-data.js`. La mise à jour du site intervient après la fin de cette action.

Le parseur prend en charge le PDF fourni par le lycée : une page A4 paysage, avec du texte sélectionnable, les semaines A/B en colonnes et le tableau organisé par matière comme le document 2026–2027. Les PDF scannés, les mises en page différentes ou les valeurs qui ne sont pas intégrées comme texte ne sont pas pris en charge automatiquement ; dans ce cas l’action échoue sans remplacer les données publiées. Chaque étudiant doit vérifier son groupe, la semaine et sa date, les horaires et les salles dans le colloscope officiel de sa classe : l’extraction automatique peut contenir des erreurs.

Pour que l’action puisse enregistrer le fichier généré, autorise l’écriture du contenu du dépôt dans **Settings → Actions → General → Workflow permissions**. Une règle de protection de `main` ne doit pas bloquer le push de `github-actions[bot]`. Si GitHub Pages est utilisé, sa source de publication doit rester configurée comme avant.

## Développement et tests

Le site s’ouvre directement avec `index.html`; aucun outil de build n’est nécessaire. L’emploi du temps de `edt.jpg` est transcrit dans `weeklyCourses` au début de `data.js`. Si les cours réguliers changent, mets à jour ces créneaux depuis l’image, sans ajouter les blocs génériques « Colles » ni les blocs DS issus de l’agenda. Les cours d’une même matière consécutifs (avec au plus 10 minutes d’interruption) sont regroupés en un seul bloc, tout en conservant les groupes et horaires de chaque créneau. Le groupe de khôlles choisi (1–15) détermine aussi le groupe TP/SI Gr1–Gr3 à partir des affectations TP Info du colloscope pour la semaine ; A/B reste un filtre distinct pour les cours en demi-groupe. Les TP Info et les khôlles affichés proviennent de `colloscope-data.js`. Si aucune affectation TP Info ne permet de déduire Gr1–Gr3, le planning l’indique au lieu de choisir un groupe au hasard. Chaque devoir daté du samedi dans `agendaData` apparaît comme bloc DS à la date concordant avec la semaine sélectionnée, avec son intitulé d’origine et sans horaire inventé. Un événement qui ne se déroule pas le samedi (comme le concours blanc du mercredi au vendredi) reste dans la bannière d’agenda et porte `saturdayDs: false`.

Pour régénérer les données du colloscope à la main :

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python scripts\parse_colloscope.py
python -m unittest discover -s tests
```

Le PDF utilisé pour la génération est `colloscope.pdf`. `data.js` contient les cours récurrents transcrits depuis `edt.jpg` ainsi que les devoirs et observations saisis dans l’agenda. L’illustration d’accueil est stockée dans `assets/shadok-devise-semaine.png`. Les flashcards et leur contenu ont été retirés.

`edt.jpg` est conservé comme référence de transcription ; il n’est plus affiché comme un onglet séparé.
