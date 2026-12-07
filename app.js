const views = [...document.querySelectorAll('.view')];
const navigationButtons = [...document.querySelectorAll('[data-view]')];
const groupSelect = document.getElementById('group-select');
const weekSelect = document.getElementById('week-select');
const agendaBanner = document.getElementById('agenda-banner');
const scheduleResults = document.getElementById('schedule-results');
const resultsCount = document.getElementById('results-count');

function showView(viewId) {
    views.forEach(view => {
        view.hidden = view.id !== viewId;
    });

    navigationButtons.forEach(button => {
        if (button.classList.contains('nav-link')) {
            if (button.dataset.view === viewId) {
                button.setAttribute('aria-current', 'page');
            } else {
                button.removeAttribute('aria-current');
            }
        }
    });
}

function subjectClass(subject) {
    if (subject.startsWith('Math')) return 'subject-maths';
    if (subject.startsWith('Physique')) return 'subject-physics';
    if (subject.startsWith('Anglais')) return 'subject-english';
    if (subject.startsWith('Mécanique')) return 'subject-mechanics';
    if (subject.startsWith('Électricité')) return 'subject-electronics';
    if (subject.startsWith('Français')) return 'subject-french';
    return 'subject-tp';
}

function addDetail(list, label, value) {
    const row = document.createElement('div');
    row.className = 'session-detail';

    const term = document.createElement('dt');
    term.textContent = label;
    const description = document.createElement('dd');
    description.textContent = value;

    row.append(term, description);
    list.append(row);
}

function matchingStudent(groupAssignments, selectedGroup) {
    let studentNumber = '';

    for (const assignment of groupAssignments) {
        if (assignment === selectedGroup) return { matches: true, studentNumber: '' };
        const [group, student] = assignment.split('.');
        if (student && group === selectedGroup) studentNumber = student;
    }

    return { matches: studentNumber !== '', studentNumber };
}

function renderAgenda(weekIndex) {
    const entry = agendaData[String(weekIndex)];
    agendaBanner.replaceChildren();

    if (!entry || (!entry.ds && !entry.obs)) {
        agendaBanner.hidden = true;
        return;
    }

    if (entry.ds) {
        const homework = document.createElement('p');
        homework.className = 'agenda-homework';
        homework.textContent = `Devoirs · ${entry.date} : ${entry.ds}`;
        agendaBanner.append(homework);
    }

    if (entry.obs) {
        const note = document.createElement('p');
        note.className = 'agenda-note';
        note.textContent = entry.obs;
        agendaBanner.append(note);
    }

    agendaBanner.hidden = false;
}

function createSessionCard(session, selectedGroup) {
    const card = document.createElement('article');
    card.className = `session-card ${subjectClass(session.subject)}`;

    const subject = document.createElement('p');
    subject.className = 'session-subject';
    subject.textContent = session.subject;

    const professor = document.createElement('h3');
    professor.textContent = session.prof;

    const details = document.createElement('dl');
    details.className = 'session-details';
    addDetail(details, 'Horaire', session.time);
    addDetail(details, 'Salle', session.room);

    card.append(subject, professor, details);

    const match = matchingStudent(session.groups, selectedGroup);
    if (match.studentNumber) {
        const note = document.createElement('p');
        note.className = 'student-note';
        note.textContent = `Concerne l’élève n°${match.studentNumber}`;
        card.append(note);
    }

    return { card, matches: match.matches };
}

function renderSchedule() {
    if (!window.colloscopeData || !Array.isArray(window.colloscopeData.records)) {
        scheduleResults.textContent = 'Les données du colloscope ne sont pas disponibles. Vérifie que le PDF source est présent à la racine du dépôt et que la génération GitHub Actions a réussi.';
        resultsCount.textContent = '';
        return;
    }

    const weekIndex = Number(weekSelect.value);
    const selectedGroup = groupSelect.value;
    const week = window.colloscopeData.weeks[weekIndex];
    if (!week) {
        scheduleResults.textContent = 'Cette semaine n’existe pas dans le PDF du colloscope.';
        resultsCount.textContent = '';
        return;
    }

    renderAgenda(weekIndex);
    scheduleResults.replaceChildren();
    const matchingCards = [];

    for (const session of window.colloscopeData.records) {
        const groupAssignments = session.groups[weekIndex] === '-' ? [] : session.groups[weekIndex].split(',');
        const result = createSessionCard({ ...session, groups: groupAssignments }, selectedGroup);
        if (result.matches) matchingCards.push(result.card);
    }

    if (matchingCards.length === 0) {
        const emptyState = document.createElement('p');
        emptyState.className = 'empty-state';
        emptyState.textContent = `Aucune khôlle programmée pour le groupe ${selectedGroup} cette semaine.`;
        scheduleResults.append(emptyState);
        resultsCount.textContent = '0 rendez-vous';
        return;
    }

    scheduleResults.append(...matchingCards);
    resultsCount.textContent = `${matchingCards.length} rendez-vous`;
}

function initializeColloscope() {
    const data = window.colloscopeData;
    if (!data || !Array.isArray(data.weeks) || !Array.isArray(data.records) || data.weeks.length === 0) {
        weekSelect.disabled = true;
        groupSelect.disabled = true;
        scheduleResults.textContent = 'Les données du colloscope ne sont pas disponibles. Vérifie que le PDF source est présent à la racine du dépôt et que la génération GitHub Actions a réussi.';
        return;
    }

    data.weeks.forEach((week, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = `${week.code} · ${week.date}`;
        weekSelect.append(option);
    });

    try {
        const savedGroup = localStorage.getItem('khollapp_group');
        if (savedGroup && [...groupSelect.options].some(option => option.value === savedGroup)) {
            groupSelect.value = savedGroup;
        }
    } catch (error) {
        console.warn('Le groupe ne peut pas être mémorisé dans ce navigateur.', error);
    }

    const today = new Date();
    const currentWeek = data.weeks.reduce((latest, week, index) => {
        if (new Date(`${week.startsOn}T00:00:00`) <= today) return index;
        return latest;
    }, 0);
    weekSelect.value = String(currentWeek);
    renderSchedule();
}

navigationButtons.forEach(button => {
    button.addEventListener('click', () => showView(button.dataset.view));
});

groupSelect.addEventListener('change', () => {
    try {
        localStorage.setItem('khollapp_group', groupSelect.value);
    } catch (error) {
        console.warn('Le groupe ne peut pas être mémorisé dans ce navigateur.', error);
    }
    renderSchedule();
});
weekSelect.addEventListener('change', renderSchedule);

const edtImage = document.getElementById('edt-image');
const edtDialog = document.getElementById('edt-dialog');
document.getElementById('edt-zoom-button').addEventListener('click', () => edtDialog.showModal());
document.getElementById('edt-close-button').addEventListener('click', () => edtDialog.close());
edtImage.addEventListener('error', () => {
    edtImage.hidden = true;
    document.getElementById('edt-zoom-button').disabled = true;
    document.getElementById('edt-error').hidden = false;
});

initializeColloscope();
