// --- DOM ---
const mainMenuEl = document.getElementById('main-menu');
const colloscopeAreaEl = document.getElementById('colloscope-area');
const scheduleResultsEl = document.getElementById('schedule-results');
const kholleListEl = document.getElementById('kholles-list');
const backBtn = document.getElementById('back-btn');

function initApp() {
    // Groupe mémorisé depuis la dernière visite
    const savedGroup = localStorage.getItem('khollapp_group');
    if (savedGroup) {
        document.getElementById('group-select').value = savedGroup;
    }

    // Semaine courante
    document.getElementById('week-select').value = getCurrentWeekIndex();

    renderKholles();
    renderSchedule();
}

function getCurrentWeekIndex() {
    const now = new Date();
    const startStr = "2026-09-01"; 
    
    if (now < new Date(startStr)) return "0";
    
    const weekDates = [
        "2026-09-01", "2026-09-07", "2026-09-14", "2026-09-21", "2026-09-28",
        "2026-10-05", "2026-10-12", "2026-11-02", "2026-11-09", "2026-11-16",
        "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14", "2027-01-04",
        "2027-01-11", "2027-01-18", "2027-01-25", "2027-02-01", "2027-02-08",
        "2027-02-15", "2027-03-08", "2027-03-15", "2027-03-22", "2027-03-29",
        "2027-04-05", "2027-04-12"
    ];
    
    let currentIndex = 0;
    // La boucle cherche la semaine passée la plus récente.
    for (let i = 0; i < weekDates.length; i++) {
        if (now >= new Date(weekDates[i])) {
            currentIndex = i;
        } else {
            break; // Dès qu'on trouve une date dans le futur, on arrête la boucle.
        }
    }
    return currentIndex.toString();
}

function showMainMenu() {
    mainMenuEl.classList.remove('hidden');
    colloscopeAreaEl.classList.add('hidden');
    document.getElementById('edt-area').classList.add('hidden');
    backBtn.classList.add('hidden');
}

// --- KHÔLLES (PDF) : liste construite depuis le tableau "kholles" de data.js ---
function renderKholles() {
    if (!kholles.length) {
        kholleListEl.innerHTML = `
            <div class="text-center p-8 bg-slate-800/50 rounded-xl border border-dashed border-slate-700">
                <i class="fa-regular fa-file-pdf text-slate-500 text-4xl mb-3"></i>
                <p class="text-slate-400">Aucune khôlle pour l'instant.<br>Dépose un PDF dans <code>kholles/</code> et ajoute son nom dans <code>data.js</code>.</p>
            </div>`;
        return;
    }

    // Regroupement par matière (texte avant " - " dans le nom du fichier)
    const groups = {};
    kholles.forEach(file => {
        const base = file.replace(/\.pdf$/i, '');
        const sep = base.indexOf(' - ');
        const subject = sep > -1 ? base.slice(0, sep).trim() : 'Autre';
        const title = sep > -1 ? base.slice(sep + 3).trim() : base;
        (groups[subject] = groups[subject] || []).push({ file, title });
    });

    kholleListEl.innerHTML = '';
    Object.entries(groups).forEach(([subject, items]) => {
        const s = subjectStyles[subject] || subjectStyles['Autre'];
        const cards = items.map(it => `
            <a href="kholles/${encodeURIComponent(it.file)}" target="_blank" rel="noopener"
               class="bg-slate-800 ${s.border} border rounded-xl p-4 flex items-center gap-4 hover:scale-[1.02] hover:shadow-lg transition-all">
                <div class="w-11 h-11 rounded-lg ${s.bg} flex items-center justify-center shrink-0">
                    <i class="fa-solid fa-file-pdf ${s.color} text-xl"></i>
                </div>
                <span class="text-white font-medium leading-tight">${it.title}</span>
                <i class="fa-solid fa-arrow-up-right-from-square text-slate-500 text-xs ml-auto"></i>
            </a>`).join('');

        kholleListEl.innerHTML += `
            <section>
                <h3 class="text-lg font-bold ${s.color} mb-3 flex items-center">
                    <i class="fa-solid ${s.icon} mr-2"></i> ${subject}
                </h3>
                <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">${cards}</div>
            </section>`;
    });
}

function showColloscope() {
    mainMenuEl.classList.add('hidden');
    colloscopeAreaEl.classList.remove('hidden');
    backBtn.classList.remove('hidden');
    renderSchedule();
}

function showEDT() {
    mainMenuEl.classList.add('hidden');
    document.getElementById('edt-area').classList.remove('hidden');
    backBtn.classList.remove('hidden');
}

function toggleEdtZoom() {
    const lightbox = document.getElementById('edt-lightbox');
    const isHidden = lightbox.classList.contains('hidden');
    lightbox.classList.toggle('hidden', !isHidden);
    lightbox.classList.toggle('flex', isHidden);
}

function renderSchedule() {
    const groupSelect = document.getElementById('group-select');
    const weekSelect = document.getElementById('week-select');
    
    if (!groupSelect || !weekSelect) return;
    
    localStorage.setItem('khollapp_group', groupSelect.value);

    scheduleResultsEl.innerHTML = '';
    
    const agendaBanner = document.getElementById('agenda-banner');
    const agendaInfo = agendaData[weekSelect.value];
    
    if (agendaInfo && (agendaInfo.ds || agendaInfo.obs)) {
        let content = "";
        if (agendaInfo.ds) {
            // "Jusqu'au" a été supprimé ici :
            content += `<div class="text-blue-400"><i class="fa-solid fa-file-pen mr-2"></i> Devoir (${agendaInfo.date}) : <span class="text-white">${agendaInfo.ds}</span></div>`;
        }
        if (agendaInfo.obs) {
            content += `<div class="text-yellow-400 text-sm mt-1"><i class="fa-solid fa-circle-exclamation mr-1"></i> ${agendaInfo.obs}</div>`;
        }
        
        agendaBanner.innerHTML = content;
        agendaBanner.className = "mb-6 p-4 rounded-xl border font-semibold text-center flex flex-col items-center justify-center gap-1 bg-blue-900/20 border-blue-500/30";
        if(agendaInfo.obs && !agendaInfo.ds) {
             agendaBanner.className = "mb-6 p-4 rounded-xl border font-semibold text-center flex flex-col items-center justify-center gap-1 bg-yellow-900/20 border-yellow-500/30";
        }
        agendaBanner.classList.remove('hidden');
    } else {
        agendaBanner.classList.add('hidden');
    }
    
    let foundColles = false;

    colloscopeData.forEach(colle => {
        const currentGroupData = colle.groups[weekSelect.value];
        
        if (currentGroupData && currentGroupData !== "-") {
            const groupsArray = currentGroupData.toString().split(',').map(s => s.trim());
            
            let isMatch = false;
            let specialNote = "";

            groupsArray.forEach(g => {
                if (g === groupSelect.value) {
                    isMatch = true;
                } else if (g.includes('.')) {
                    const parts = g.split('.');
                    if (parts[0] === groupSelect.value) {
                        isMatch = true;
                        specialNote = `<div class="mt-3 text-xs font-bold text-rose-300 bg-rose-900/40 inline-flex items-center px-2 py-1 rounded-md border border-rose-500/30"><i class="fa-solid fa-user-pen mr-2"></i> Uniquement pour l'élève n°${parts[1]}</div>`;
                    }
                }
            });

            if (isMatch) {
                foundColles = true;
                const card = `
                    <div class="bg-slate-800 ${colle.border} border rounded-xl p-5 shadow-md hover:shadow-lg transition-shadow flex items-start gap-4 flex-col sm:flex-row">
                        <div class="w-12 h-12 rounded-lg ${colle.bg} flex items-center justify-center shrink-0">
                            <i class="fa-solid ${colle.icon} ${colle.color} text-xl"></i>
                        </div>
                        <div class="flex-grow">
                            <h4 class="text-white font-bold text-lg leading-tight mb-1">${colle.subject}</h4>
                            <div class="text-slate-400 text-sm flex flex-col gap-1">
                                <span><i class="fa-regular fa-clock w-4"></i> ${colle.time}</span>
                                <span><i class="fa-solid fa-location-dot w-4"></i> Salle ${colle.room}</span>
                                <span><i class="fa-solid fa-user-tie w-4"></i> ${colle.prof}</span>
                            </div>
                            ${specialNote}
                        </div>
                    </div>
                `;
                scheduleResultsEl.innerHTML += card;
            }
        }
    });

    if (!foundColles) {
        scheduleResultsEl.innerHTML = `
            <div class="col-span-1 md:col-span-2 text-center p-8 bg-slate-800/50 rounded-xl border border-dashed border-slate-700">
                <i class="fa-regular fa-face-smile text-slate-500 text-4xl mb-3"></i>
                <p class="text-slate-400">Aucune khôlle programmée pour le Groupe ${groupSelect.value} cette semaine.</p>
            </div>
        `;
    }
}

window.addEventListener('DOMContentLoaded', initApp);
