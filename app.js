const views = [...document.querySelectorAll('.view')];
const navigationButtons = [...document.querySelectorAll('[data-view]')];
const groupSelect = document.getElementById('group-select');
const courseGroupSelect = document.getElementById('course-group-select');
const weekSelect = document.getElementById('week-select');
const agendaBanner = document.getElementById('agenda-banner');
const weeklySchedule = document.getElementById('weekly-schedule');
const resultsCount = document.getElementById('results-count');
const scheduleMessage = document.getElementById('schedule-message');
const weekdays = [
    { key: 'Lun', label: 'Lundi' },
    { key: 'Mar', label: 'Mardi' },
    { key: 'Mer', label: 'Mercredi' },
    { key: 'Jeu', label: 'Jeudi' },
    { key: 'Ven', label: 'Vendredi' },
    { key: 'Sam', label: 'Samedi' }
];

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

function subjectClass(subject, format) {
    if (format === 'DS') return 'subject-exam';
    if (subject.startsWith('Math')) return 'subject-maths';
    if (subject.startsWith('Physique')) return 'subject-physics';
    if (subject.startsWith('Anglais')) return 'subject-english';
    if (subject.startsWith('Mécanique')) return 'subject-mechanics';
    if (subject.startsWith('Électricité')) return 'subject-electronics';
    if (subject.startsWith('Français')) return 'subject-french';
    if (subject.startsWith('SI')) return 'subject-si';
    if (subject.startsWith('EPS')) return 'subject-sport';
    if (subject.startsWith('Devoirs')) return 'subject-exam';
    return 'subject-tp';
}

const saturdayMonthLabels = [
    'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
    'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'
];

function saturdayDateForWeek(weekIndex) {
    const startsOn = window.colloscopeData?.weeks?.[weekIndex]?.startsOn;
    if (typeof startsOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(startsOn)) return '';

    const [year, month, day] = startsOn.split('-').map(Number);
    const saturday = new Date(Date.UTC(year, month - 1, day));
    const daysUntilSaturday = (6 - saturday.getUTCDay() + 7) % 7;
    saturday.setUTCDate(saturday.getUTCDate() + daysUntilSaturday);
    return `${saturday.getUTCDate()} ${saturdayMonthLabels[saturday.getUTCMonth()]}`;
}

function saturdayDevoirForWeek(weekIndex) {
    const entry = agendaData[String(weekIndex)];
    const expectedDate = saturdayDateForWeek(weekIndex);
    if (!entry || !expectedDate || entry.date.toLowerCase() !== expectedDate.toLowerCase()) return null;

    const subjects = entry.ds.split(/\s*\+\s*/).map(subject => subject.trim());
    if (subjects.length !== 2 ||
        !subjects.includes('Mécanique') ||
        !subjects.includes('Français')) return null;

    return {
        day: 'Sam',
        date: expectedDate,
        subject: 'Mécanique + Français',
        format: 'DS'
    };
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

function colloscopeTpGroup(records, weekIndex, selectedGroup) {
    const groups = new Set();

    for (const record of records) {
        const groupMatch = /^TP Info - Groupe ([123])$/.exec(record.subject);
        if (!groupMatch) continue;

        const assignments = (record.groups[weekIndex] || '-').split(',');
        if (matchingStudent(assignments, selectedGroup).matches) {
            groups.add(`Gr${groupMatch[1]}`);
        }
    }

    return groups.size === 1 ? [...groups][0] : '';
}

function renderAgenda(weekIndex) {
    const entry = agendaData[String(weekIndex)];
    const saturdayDevoir = saturdayDevoirForWeek(weekIndex);
    agendaBanner.replaceChildren();

    if (!entry || (!entry.ds && !entry.obs)) {
        agendaBanner.hidden = true;
        return;
    }

    if (entry.ds && !saturdayDevoir) {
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

function toMinutes(time) {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
}

function mergeAdjacentCourses(courses) {
    const groups = new Map();

    for (const course of courses) {
        const key = JSON.stringify([course.day, course.subject, course.format, course.teacher, course.room]);
        let group = groups.get(key);
        if (!group) {
            group = [];
            groups.set(key, group);
        }
        group.push(course);
    }

    const merged = [];
    for (const group of groups.values()) {
        const sorted = group.sort((left, right) => toMinutes(left.start) - toMinutes(right.start));
        const blocks = [];

        for (const course of sorted) {
            const previous = blocks[blocks.length - 1];
            const previousSegments = previous?.segments;
            const gap = previous ? toMinutes(course.start) - toMinutes(previous.end) : Infinity;
            const previousDuration = previous ? toMinutes(previous.end) - toMinutes(previous.start) : Infinity;
            const courseDuration = toMinutes(course.end) - toMinutes(course.start);
            const canMerge = previous &&
                gap >= 0 && gap <= 10 &&
                previousDuration <= 60 &&
                courseDuration <= 60 &&
                (!previousSegments || previousSegments.length < 2);

            if (!canMerge) {
                blocks.push({ ...course, type: 'course' });
                continue;
            }

            if (!previous.segments) {
                previous.segments = [{
                    start: previous.start,
                    end: previous.end,
                    group: previous.group
                }];
            }
            previous.segments.push({
                start: course.start,
                end: course.end,
                group: course.group
            });
            previous.end = course.end;
        }

        merged.push(...blocks);
    }

    return merged;
}

function colloscopeEvents(records, weekIndex, selectedGroup) {
    const events = [];
    const unplaced = [];

    for (const session of records) {
        const assignments = (session.groups[weekIndex] || '-').split(',');
        const match = matchingStudent(assignments, selectedGroup);
        if (!match.matches) continue;

        const time = session.time.match(/^(Lun|Mar|Mer|Jeu|Ven|Sam) (\d{1,2})h(\d{2})-(\d{1,2})h(\d{2})$/);
        if (!time) {
            unplaced.push(session.time);
            console.error(`Horaire du colloscope non reconnu : ${session.time}`);
            continue;
        }

        const isTp = session.subject.startsWith('TP Info');
        events.push({
            day: time[1],
            start: `${time[2].padStart(2, '0')}:${time[3]}`,
            end: `${time[4].padStart(2, '0')}:${time[5]}`,
            subject: session.subject,
            format: isTp ? 'TP' : 'Khôlle',
            teacher: session.prof,
            room: session.room,
            studentNumber: match.studentNumber
        });
    }

    return { events, unplaced };
}

function createEventCard(event) {
    const card = document.createElement('article');
    const isKholle = event.format === 'Khôlle';
    const isDS = event.format === 'DS';
    const parallelCourses = event.parallelCourses;
    const hasTime = Boolean(event.start && event.end);
    const classes = ['event-card'];
    if (parallelCourses) classes.push('event-card--parallel');
    else classes.push(subjectClass(event.subject, event.format));
    if (isKholle) classes.push('event-card--kholle');
    if (isDS) classes.push('event-card--ds');
    if (!hasTime) classes.push('event-card--untimed');
    card.className = classes.join(' ');

    const content = parallelCourses
        ? createParallelCourseContent(parallelCourses)
        : createEventContent(event);

    if (hasTime) {
        const time = document.createElement('time');
        time.className = 'event-time';
        time.textContent = `${event.start}–${event.end}`;
        card.append(time, content);
    } else {
        card.append(content);
    }

    return card;
}

function createEventContent(event) {
    const content = document.createElement('div');
    content.className = `event-content ${subjectClass(event.subject, event.format)}`;

    const format = document.createElement('p');
    format.className = 'event-format';
    format.textContent = event.format;

    const subject = document.createElement('h3');
    subject.className = 'event-subject';
    subject.textContent = event.subject;

    content.append(format, subject);

    const groupDetails = event.segments
        ? event.segments
            .map(segment => [segment.group, `${segment.start}–${segment.end}`].filter(Boolean).join(' '))
            .join(' / ')
        : event.group;
    const details = [event.date, groupDetails, event.teacher, event.room && `Salle ${event.room}`]
        .filter(Boolean)
        .join(' · ');
    if (details) {
        const metadata = document.createElement('p');
        metadata.className = 'event-meta';
        metadata.textContent = details;
        content.append(metadata);
    }

    if (event.studentNumber) {
        const note = document.createElement('p');
        note.className = 'event-note';
        note.textContent = `Élève n°${event.studentNumber}`;
        content.append(note);
    }

    return content;
}

function createParallelCourseContent(courses) {
    const content = document.createElement('div');
    content.className = 'event-parallel-list';
    content.append(...courses.map(createEventContent));
    return content;
}

function groupParallelCourses(courses) {
    const groups = new Map();

    for (const course of courses) {
        const key = `${course.day}|${course.start}|${course.end}`;
        let group = groups.get(key);
        if (!group) {
            group = [];
            groups.set(key, group);
        }
        group.push(course);
    }

    return [...groups.values()].map(group => {
        const [first, ...parallelCourses] = group;
        if (parallelCourses.length === 0) return { ...first, type: 'course' };

        return {
            ...first,
            subject: group.map(course => course.subject).join(' / '),
            type: 'course',
            parallelCourses: group
        };
    });
}

function renderWeeklySchedule(
    colloscopeSessions = [],
    message = '',
    showColloscopeCounts = true,
    weekIndex = null,
    selectedTpGroup = ''
) {
    const selectedCourses = weeklyCourses.filter(course => {
        const subgroup = /^Groupe ([AB])$/.exec(course.group || '');
        const tpGroup = /^Gr[123]$/.exec(course.group || '');
        const subgroupMatches = !subgroup ||
            courseGroupSelect.value === 'all' ||
            subgroup[1] === courseGroupSelect.value;
        const tpGroupMatches = !tpGroup || tpGroup[0] === selectedTpGroup;
        return subgroupMatches && tpGroupMatches;
    });
    const events = groupParallelCourses(mergeAdjacentCourses(selectedCourses));
    const saturdayDevoir = showColloscopeCounts ? saturdayDevoirForWeek(weekIndex) : null;
    if (saturdayDevoir) events.push({ ...saturdayDevoir, type: 'agenda' });
    events.push(...colloscopeSessions.map(session => ({ ...session, type: 'colloscope' })));
    weeklySchedule.replaceChildren();

    const kholleCount = colloscopeSessions.filter(event => event.format === 'Khôlle').length;
    const tpCount = colloscopeSessions.length - kholleCount;
    resultsCount.textContent = showColloscopeCounts
        ? `${kholleCount} khôlle${kholleCount === 1 ? '' : 's'} · ${tpCount} TP${tpCount === 1 ? ' attribué' : ' attribués'}`
        : 'Colloscope indisponible';

    const emptyState = document.getElementById('colloscope-empty-state');
    emptyState.hidden = !showColloscopeCounts || colloscopeSessions.length > 0;
    emptyState.textContent = emptyState.hidden
        ? ''
        : `Aucune khôlle ni aucun TP n’est attribué au groupe ${groupSelect.value} cette semaine.`;

    for (const day of weekdays) {
        const dayEvents = events
            .filter(event => event.day === day.key)
            .sort((left, right) => {
                const startOrder =
                    (left.start ? toMinutes(left.start) : Number.MAX_SAFE_INTEGER) -
                    (right.start ? toMinutes(right.start) : Number.MAX_SAFE_INTEGER);
                const endOrder =
                    (left.end ? toMinutes(left.end) : Number.MAX_SAFE_INTEGER) -
                    (right.end ? toMinutes(right.end) : Number.MAX_SAFE_INTEGER);
                return startOrder ||
                    endOrder ||
                    (left.type === right.type ? left.subject.localeCompare(right.subject, 'fr') : left.type === 'course' ? -1 : 1);
            });

        const column = document.createElement('section');
        column.className = 'day-column';
        column.setAttribute('aria-labelledby', `day-${day.key}`);

        const heading = document.createElement('h2');
        heading.className = 'day-heading';
        heading.id = `day-${day.key}`;
        heading.textContent = day.label;
        column.append(heading);

        const list = document.createElement('div');
        list.className = 'day-events';

        if (dayEvents.length === 0) {
            const emptyState = document.createElement('p');
            emptyState.className = 'day-empty';
            emptyState.textContent = 'Rien de prévu';
            list.append(emptyState);
        } else {
            list.append(...dayEvents.map(createEventCard));
        }

        column.append(list);
        weeklySchedule.append(column);
    }

    scheduleMessage.hidden = !message;
    scheduleMessage.textContent = message;
}

function colloscopeDataProblem(data) {
    if (!data) {
        return 'Le fichier colloscope-data.js n’a pas été chargé. Vérifie sa présence, le PDF source et le résultat de l’action GitHub Actions ; les cours réguliers restent affichés.';
    }

    if (!Array.isArray(data.weeks) || data.weeks.length === 0 || !Array.isArray(data.records) || data.records.length === 0) {
        return 'Le fichier colloscope-data.js est vide ou incomplet. Vérifie le PDF source et le résultat de l’action GitHub Actions ; les cours réguliers restent affichés.';
    }

    const validWeeks = data.weeks.every(week =>
        week &&
        typeof week.code === 'string' && /^([AB])-\d+$/.test(week.code) &&
        typeof week.date === 'string' && /^\d{2}\/\d{2}$/.test(week.date) &&
        typeof week.startsOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(week.startsOn)
    );
    if (!validWeeks) {
        return 'Les semaines du fichier colloscope-data.js sont illisibles. Vérifie le PDF source et relance l’action GitHub Actions.';
    }

    const validRecords = data.records.every(record =>
        record &&
        typeof record.subject === 'string' && record.subject.length > 0 &&
        typeof record.prof === 'string' && record.prof.length > 0 &&
        typeof record.room === 'string' && record.room.length > 0 &&
        typeof record.time === 'string' && /^(Lun|Mar|Mer|Jeu|Ven) \d{1,2}h\d{2}-\d{1,2}h\d{2}$/.test(record.time) &&
        Array.isArray(record.groups) &&
        record.groups.length === data.weeks.length &&
        record.groups.every(group => typeof group === 'string' && /^(?:-|\d+(?:\.\d+)?)$/.test(group))
    );
    if (!validRecords) {
        return 'Les horaires ou groupes du fichier colloscope-data.js sont illisibles. Vérifie le PDF source et relance l’action GitHub Actions.';
    }

    return '';
}

function showColloscopeUnavailable(message) {
    groupSelect.disabled = true;
    weekSelect.replaceChildren();

    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Données indisponibles';
    option.selected = true;
    weekSelect.append(option);
    weekSelect.disabled = true;

    renderAgenda(-1);
    renderWeeklySchedule([], message, false);
}

function renderSchedule() {
    const data = window.colloscopeData;
    const dataProblem = colloscopeDataProblem(data);
    if (dataProblem) {
        showColloscopeUnavailable(dataProblem);
        return;
    }

    const weekIndex = Number(weekSelect.value);
    if (!Number.isInteger(weekIndex) || weekIndex < 0 || weekIndex >= data.weeks.length) {
        showColloscopeUnavailable('La semaine sélectionnée est introuvable dans le colloscope. Recharge la page et vérifie le PDF source.');
        return;
    }

    renderAgenda(weekIndex);
    const { events, unplaced } = colloscopeEvents(data.records, weekIndex, groupSelect.value);
    const selectedTpGroup = colloscopeTpGroup(data.records, weekIndex, groupSelect.value);
    const messages = [];
    if (unplaced.length) {
        messages.push(`Certaines activités du colloscope n’ont pas pu être placées car leur horaire est illisible : ${[...new Set(unplaced)].join(', ')}. Vérifie le PDF source.`);
    }
    if (!selectedTpGroup) {
        messages.push(`Le groupe TP/SI (Gr1–Gr3) ne peut pas être déduit du groupe colloscope ${groupSelect.value} pour cette semaine. Vérifie les affectations du colloscope officiel.`);
    }
    renderWeeklySchedule(events, messages.join(' '), true, weekIndex, selectedTpGroup);
}

function initializeColloscope() {
    const data = window.colloscopeData;
    const dataProblem = colloscopeDataProblem(data);
    if (dataProblem) {
        showColloscopeUnavailable(dataProblem);
        return;
    }

    weekSelect.replaceChildren();
    weekSelect.disabled = false;
    groupSelect.disabled = false;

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
        const savedCourseGroup = localStorage.getItem('khollapp_course_group');
        if (savedCourseGroup && [...courseGroupSelect.options].some(option => option.value === savedCourseGroup)) {
            courseGroupSelect.value = savedCourseGroup;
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
courseGroupSelect.addEventListener('change', () => {
    try {
        localStorage.setItem('khollapp_course_group', courseGroupSelect.value);
    } catch (error) {
        console.warn('Le sous-groupe de cours ne peut pas être mémorisé dans ce navigateur.', error);
    }
    renderSchedule();
});
weekSelect.addEventListener('change', renderSchedule);

initializeColloscope();
