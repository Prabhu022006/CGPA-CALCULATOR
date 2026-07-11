/* ============================================================
   Ledger — GPA / CGPA calculator
   All math is done on raw (unrounded) numbers. Rounding to two
   decimal places happens only at the point of display.
   ============================================================ */

'use strict';

/* ---------- Grade scales (edit here to match your institution) ---------- */

const GRADE_SCALES = {
  '10pt': [
    { key: 'O',  label: 'O   — Outstanding (10)',    points: 10 },
    { key: 'A+', label: 'A+  — Excellent (9)',        points: 9  },
    { key: 'A',  label: 'A   — Very good (8)',         points: 8  },
    { key: 'B+', label: 'B+  — Good (7)',              points: 7  },
    { key: 'B',  label: 'B   — Above average (6)',     points: 6  },
    { key: 'C',  label: 'C   — Average (5)',           points: 5  },
    { key: 'U',  label: 'U   — Reappear (0)',          points: 0  }
  ],
  '4.0': [
    { key: 'A',  label: 'A   (4.0)',  points: 4.0 },
    { key: 'A-', label: 'A-  (3.7)',  points: 3.7 },
    { key: 'B+', label: 'B+  (3.3)',  points: 3.3 },
    { key: 'B',  label: 'B   (3.0)',  points: 3.0 },
    { key: 'B-', label: 'B-  (2.7)',  points: 2.7 },
    { key: 'C+', label: 'C+  (2.3)',  points: 2.3 },
    { key: 'C',  label: 'C   (2.0)',  points: 2.0 },
    { key: 'C-', label: 'C-  (1.7)',  points: 1.7 },
    { key: 'D',  label: 'D   (1.0)',  points: 1.0 },
    { key: 'F',  label: 'F   (0.0)',  points: 0.0 }
  ]
};

const STORAGE_KEY = 'ledger-gpa-state-v1';

/* ---------- State ---------- */

let state = loadState() || {
  scale: '10pt',
  semesters: [],
  activeSemesterId: null,
  whatIf: {
    open: false,
    futureSemesters: []
  }
};

function uid(prefix) {
  return prefix + '-' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

function newSubject() {
  return { id: uid('sub'), name: '', credits: '', grade: '' };
}

function newSemester(index) {
  return { id: uid('sem'), name: 'Semester ' + index, subjects: [newSubject()] };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Could not save to localStorage:', e);
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

/* ---------- Calculation core ---------- */

function pointsFor(gradeKey) {
  const scale = GRADE_SCALES[state.scale];
  const found = scale.find(g => g.key === gradeKey);
  return found ? found.points : null;
}

/**
 * Sum of (credits * grade points) and sum of credits for a list of
 * subjects. Subjects with invalid/incomplete data are skipped so a
 * half-filled row never corrupts the running total.
 */
function accumulate(subjects) {
  let qualityPoints = 0;
  let credits = 0;
  for (const s of subjects) {
    const c = parseFloat(s.credits);
    const p = pointsFor(s.grade);
    if (!isFinite(c) || c <= 0 || p === null) continue;
    qualityPoints += c * p;
    credits += c;
  }
  return { qualityPoints, credits };
}

function gpaFromAccumulator(acc) {
  if (acc.credits <= 0) return null;
  return acc.qualityPoints / acc.credits;
}

function calcSemesterGPA(semester) {
  return gpaFromAccumulator(accumulate(semester.subjects));
}

function calcCGPA(semesters) {
  let total = { qualityPoints: 0, credits: 0 };
  for (const sem of semesters) {
    const acc = accumulate(sem.subjects);
    total.qualityPoints += acc.qualityPoints;
    total.credits += acc.credits;
  }
  return { gpa: gpaFromAccumulator(total), credits: total.credits, qualityPoints: total.qualityPoints };
}

function fmt(n) {
  return (n === null || n === undefined || !isFinite(n)) ? '—' : n.toFixed(2);
}

/* ---------- DOM refs ---------- */

const el = {
  scaleRadios: document.querySelectorAll('input[name="scale"]'),
  resetBtn: document.getElementById('resetBtn'),
  addSemesterBtn: document.getElementById('addSemesterBtn'),
  tabs: document.getElementById('semesterTabs'),
  panels: document.getElementById('semesterPanels'),
  emptyState: document.getElementById('emptyState'),
  cgpaValue: document.getElementById('cgpaValue'),
  currentGpaValue: document.getElementById('currentGpaValue'),
  totalCreditsValue: document.getElementById('totalCreditsValue'),
  semesterCountValue: document.getElementById('semesterCountValue'),
  whatIfToggle: document.getElementById('whatIfToggle'),
  whatIfPanel: document.getElementById('whatIfPanel'),
  addFutureSemesterBtn: document.getElementById('addFutureSemesterBtn'),
  futureList: document.getElementById('futureSemesterList'),
  futureEmptyState: document.getElementById('futureEmptyState'),
  projectedCgpaValue: document.getElementById('projectedCgpaValue'),
  projectedCreditsValue: document.getElementById('projectedCreditsValue'),
  targetCgpaInput: document.getElementById('targetCgpaInput'),
  targetCreditsInput: document.getElementById('targetCreditsInput'),
  targetResult: document.getElementById('targetResult'),
  subjectRowTemplate: document.getElementById('subjectRowTemplate')
};

/* ---------- Grade <select> population ---------- */

function populateGradeSelect(select, currentKey) {
  select.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Grade';
  placeholder.disabled = true;
  select.appendChild(placeholder);

  GRADE_SCALES[state.scale].forEach(g => {
    const opt = document.createElement('option');
    opt.value = g.key;
    opt.textContent = g.label;
    select.appendChild(opt);
  });

  select.value = GRADE_SCALES[state.scale].some(g => g.key === currentKey) ? currentKey : '';
}

/* ---------- Rendering: real transcript ---------- */

function ensureActiveSemester() {
  if (!state.semesters.length) {
    state.activeSemesterId = null;
    return;
  }
  if (!state.semesters.some(s => s.id === state.activeSemesterId)) {
    state.activeSemesterId = state.semesters[state.semesters.length - 1].id;
  }
}

function renderTabs() {
  el.tabs.innerHTML = '';
  state.semesters.forEach(sem => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'semester-tab';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(sem.id === state.activeSemesterId));
    btn.textContent = sem.name || 'Untitled semester';
    btn.addEventListener('click', () => {
      state.activeSemesterId = sem.id;
      saveState();
      renderTranscript();
    });
    el.tabs.appendChild(btn);
  });
}

function buildSubjectRow(subject, onChange, onRemove) {
  const frag = el.subjectRowTemplate.content.cloneNode(true);
  const row = frag.querySelector('[data-subject-row]');
  const nameInput = row.querySelector('.subject-name');
  const creditsInput = row.querySelector('.subject-credits');
  const gradeSelect = row.querySelector('.subject-grade');
  const pointsSpan = row.querySelector('[data-points]');
  const removeBtn = row.querySelector('[data-remove]');

  nameInput.value = subject.name;
  creditsInput.value = subject.credits;
  populateGradeSelect(gradeSelect, subject.grade);

  const updatePoints = () => {
    const c = parseFloat(subject.credits);
    const p = pointsFor(subject.grade);
    pointsSpan.textContent = (isFinite(c) && c > 0 && p !== null) ? (c * p).toFixed(1) : '—';
  };
  updatePoints();

  nameInput.addEventListener('input', () => {
    subject.name = nameInput.value;
    onChange();
  });
  creditsInput.addEventListener('input', () => {
    subject.credits = creditsInput.value;
    updatePoints();
    onChange();
  });
  gradeSelect.addEventListener('change', () => {
    subject.grade = gradeSelect.value;
    updatePoints();
    onChange();
  });
  removeBtn.addEventListener('click', () => onRemove());

  return row;
}

function renderSemesterPanel(sem) {
  const panel = document.createElement('div');
  panel.className = 'semester-panel';
  panel.id = 'panel-' + sem.id;
  panel.hidden = sem.id !== state.activeSemesterId;
  panel.setAttribute('role', 'tabpanel');

  const meta = document.createElement('div');
  meta.className = 'semester-meta';

  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.className = 'semester-name-input';
  nameInput.value = sem.name;
  nameInput.setAttribute('aria-label', 'Semester name');
  nameInput.addEventListener('input', () => {
    sem.name = nameInput.value;
    saveState();
    renderTabs();
  });

  const gpaChip = document.createElement('span');
  gpaChip.className = 'semester-gpa-chip';

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'semester-remove';
  removeBtn.textContent = 'Remove semester';
  removeBtn.addEventListener('click', () => {
    if (!confirm('Remove "' + (sem.name || 'this semester') + '" and all its subjects?')) return;
    state.semesters = state.semesters.filter(s => s.id !== sem.id);
    ensureActiveSemester();
    saveState();
    renderTranscript();
  });

  const metaRight = document.createElement('div');
  metaRight.style.display = 'flex';
  metaRight.style.gap = '0.6rem';
  metaRight.style.alignItems = 'center';
  metaRight.appendChild(gpaChip);
  metaRight.appendChild(removeBtn);

  meta.appendChild(nameInput);
  meta.appendChild(metaRight);
  panel.appendChild(meta);

  const head = document.createElement('div');
  head.className = 'subject-table-head';
  head.innerHTML = '<span>Subject</span><span>Credits</span><span>Grade</span><span>Points</span><span></span>';
  panel.appendChild(head);

  const rows = document.createElement('div');
  const refreshGpaChip = () => {
    const gpa = calcSemesterGPA(sem);
    gpaChip.textContent = 'GPA ' + fmt(gpa);
  };

  const rerenderRows = () => {
    rows.innerHTML = '';
    sem.subjects.forEach(subject => {
      const row = buildSubjectRow(
        subject,
        () => { saveState(); refreshGpaChip(); renderSummary(); },
        () => {
          sem.subjects = sem.subjects.filter(s => s.id !== subject.id);
          saveState();
          rerenderRows();
          refreshGpaChip();
          renderSummary();
        }
      );
      rows.appendChild(row);
    });
  };
  rerenderRows();
  refreshGpaChip();
  panel.appendChild(rows);

  const addSubjectBtn = document.createElement('button');
  addSubjectBtn.type = 'button';
  addSubjectBtn.className = 'add-subject-btn';
  addSubjectBtn.textContent = '+ Add subject';
  addSubjectBtn.addEventListener('click', () => {
    sem.subjects.push(newSubject());
    saveState();
    rerenderRows();
    refreshGpaChip();
    renderSummary();
  });
  panel.appendChild(addSubjectBtn);

  return panel;
}

function renderTranscript() {
  ensureActiveSemester();
  el.emptyState.hidden = state.semesters.length > 0;
  renderTabs();
  el.panels.innerHTML = '';
  state.semesters.forEach(sem => {
    el.panels.appendChild(renderSemesterPanel(sem));
  });
  renderSummary();
}

/* ---------- Rendering: summary sidebar ---------- */

function renderSummary() {
  const cgpa = calcCGPA(state.semesters);
  el.cgpaValue.textContent = fmt(cgpa.gpa);
  el.totalCreditsValue.textContent = cgpa.credits > 0 ? cgpa.credits.toFixed(1).replace(/\.0$/, '') : '0';
  el.semesterCountValue.textContent = String(state.semesters.length);

  const active = state.semesters.find(s => s.id === state.activeSemesterId);
  el.currentGpaValue.textContent = active ? fmt(calcSemesterGPA(active)) : '—';

  renderWhatIf();
}

/* ---------- What-if mode ---------- */

function renderFutureSemesterCard(sem, index) {
  const card = document.createElement('div');
  card.className = 'future-semester-card';

  const meta = document.createElement('div');
  meta.className = 'semester-meta';

  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.className = 'semester-name-input';
  nameInput.value = sem.name;
  nameInput.setAttribute('aria-label', 'Hypothetical semester name');
  nameInput.addEventListener('input', () => {
    sem.name = nameInput.value;
    saveState();
  });

  const gpaChip = document.createElement('span');
  gpaChip.className = 'semester-gpa-chip';

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'semester-remove';
  removeBtn.textContent = 'Remove';
  removeBtn.addEventListener('click', () => {
    state.whatIf.futureSemesters = state.whatIf.futureSemesters.filter(s => s.id !== sem.id);
    saveState();
    renderWhatIf();
  });

  const metaRight = document.createElement('div');
  metaRight.style.display = 'flex';
  metaRight.style.gap = '0.6rem';
  metaRight.style.alignItems = 'center';
  metaRight.appendChild(gpaChip);
  metaRight.appendChild(removeBtn);

  meta.appendChild(nameInput);
  meta.appendChild(metaRight);
  card.appendChild(meta);

  const head = document.createElement('div');
  head.className = 'subject-table-head';
  head.innerHTML = '<span>Subject</span><span>Credits</span><span>Grade</span><span>Points</span><span></span>';
  card.appendChild(head);

  const rows = document.createElement('div');
  const refreshGpaChip = () => {
    gpaChip.textContent = 'GPA ' + fmt(calcSemesterGPA(sem));
  };
  const rerenderRows = () => {
    rows.innerHTML = '';
    sem.subjects.forEach(subject => {
      const row = buildSubjectRow(
        subject,
        () => { saveState(); refreshGpaChip(); renderProjection(); },
        () => {
          sem.subjects = sem.subjects.filter(s => s.id !== subject.id);
          saveState();
          rerenderRows();
          refreshGpaChip();
          renderProjection();
        }
      );
      rows.appendChild(row);
    });
  };
  rerenderRows();
  refreshGpaChip();
  card.appendChild(rows);

  const addSubjectBtn = document.createElement('button');
  addSubjectBtn.type = 'button';
  addSubjectBtn.className = 'add-subject-btn';
  addSubjectBtn.textContent = '+ Add subject';
  addSubjectBtn.addEventListener('click', () => {
    sem.subjects.push(newSubject());
    saveState();
    rerenderRows();
    refreshGpaChip();
    renderProjection();
  });
  card.appendChild(addSubjectBtn);

  return card;
}

function renderWhatIf() {
  el.futureEmptyState.hidden = state.whatIf.futureSemesters.length > 0;
  el.futureList.innerHTML = '';
  state.whatIf.futureSemesters.forEach((sem, i) => {
    el.futureList.appendChild(renderFutureSemesterCard(sem, i));
  });
  renderProjection();
  renderTargetCalc();
}

function renderProjection() {
  const combined = calcCGPA([...state.semesters, ...state.whatIf.futureSemesters]);
  el.projectedCgpaValue.textContent = fmt(combined.gpa);
  el.projectedCreditsValue.textContent = combined.credits > 0 ? combined.credits.toFixed(1).replace(/\.0$/, '') : '0';
}

function renderTargetCalc() {
  const target = parseFloat(el.targetCgpaInput.value);
  const remaining = parseFloat(el.targetCreditsInput.value);
  const current = calcCGPA(state.semesters);

  el.targetResult.classList.remove('warn', 'ok');

  if (!isFinite(target) || !isFinite(remaining) || remaining <= 0) {
    el.targetResult.textContent = '';
    return;
  }

  const maxPoint = Math.max(...GRADE_SCALES[state.scale].map(g => g.points));
  const requiredTotalPoints = target * (current.credits + remaining);
  const requiredPoints = (requiredTotalPoints - current.qualityPoints) / remaining;

  if (requiredPoints <= 0) {
    el.targetResult.textContent = 'You have already secured this CGPA — even a 0 average on the remaining credits keeps you at or above target (mathematically; obviously aim higher).';
    el.targetResult.classList.add('ok');
  } else if (requiredPoints > maxPoint) {
    el.targetResult.textContent = 'Not reachable: you would need an average grade point of ' + requiredPoints.toFixed(2) +
      ', which is above the maximum of ' + maxPoint.toFixed(1) + ' on the ' + (state.scale === '10pt' ? '10-point' : '4.0') + ' scale.';
    el.targetResult.classList.add('warn');
  } else {
    el.targetResult.textContent = 'You need an average grade point of ' + requiredPoints.toFixed(2) +
      ' across your remaining ' + remaining + ' credits to reach a CGPA of ' + target.toFixed(2) + '.';
    el.targetResult.classList.add('ok');
  }
}

/* ---------- Scale switching ---------- */

function handleScaleChange(newScale) {
  if (newScale === state.scale) return;
  const hasGrades = state.semesters.some(s => s.subjects.some(sub => sub.grade)) ||
                     state.whatIf.futureSemesters.some(s => s.subjects.some(sub => sub.grade));
  if (hasGrades && !confirm(
    'Switching grading scale will reset any grades already selected (credits and subject names are kept). Continue?'
  )) {
    // revert the radio UI to the current state.scale
    document.querySelector('input[name="scale"][value="' + state.scale + '"]').checked = true;
    return;
  }
  state.scale = newScale;
  const clearGrades = subjects => subjects.forEach(s => { s.grade = ''; });
  state.semesters.forEach(s => clearGrades(s.subjects));
  state.whatIf.futureSemesters.forEach(s => clearGrades(s.subjects));
  saveState();
  renderTranscript();
}

/* ---------- Event wiring ---------- */

el.scaleRadios.forEach(radio => {
  radio.addEventListener('change', e => handleScaleChange(e.target.value));
});

el.addSemesterBtn.addEventListener('click', () => {
  const sem = newSemester(state.semesters.length + 1);
  state.semesters.push(sem);
  state.activeSemesterId = sem.id;
  saveState();
  renderTranscript();
});

el.resetBtn.addEventListener('click', () => {
  if (!confirm('This clears every semester, subject, and simulation on this device. This cannot be undone. Continue?')) return;
  state = { scale: state.scale, semesters: [], activeSemesterId: null, whatIf: { open: state.whatIf.open, futureSemesters: [] } };
  saveState();
  renderTranscript();
});

el.whatIfToggle.addEventListener('click', () => {
  state.whatIf.open = !state.whatIf.open;
  el.whatIfPanel.hidden = !state.whatIf.open;
  el.whatIfToggle.setAttribute('aria-expanded', String(state.whatIf.open));
  el.whatIfToggle.lastChild.textContent = state.whatIf.open ? 'Close "what if" mode' : 'Open "what if" mode';
  saveState();
  if (state.whatIf.open) {
    renderWhatIf();
    el.whatIfPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});

el.addFutureSemesterBtn.addEventListener('click', () => {
  state.whatIf.futureSemesters.push(newSemester(state.semesters.length + state.whatIf.futureSemesters.length + 1));
  saveState();
  renderWhatIf();
});

el.targetCgpaInput.addEventListener('input', renderTargetCalc);
el.targetCreditsInput.addEventListener('input', renderTargetCalc);

/* ---------- Init ---------- */

function init() {
  document.querySelector('input[name="scale"][value="' + state.scale + '"]').checked = true;
  el.whatIfPanel.hidden = !state.whatIf.open;
  el.whatIfToggle.setAttribute('aria-expanded', String(state.whatIf.open));
  el.whatIfToggle.lastChild.textContent = state.whatIf.open ? 'Close "what if" mode' : 'Open "what if" mode';
  renderTranscript();
}

init();
