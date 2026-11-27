'use strict';

const byId = id => document.getElementById(id);
const storageKey = 'meu-full-body-v1';
// Published images are keyed by the exact exercise name, including its variation.
const exerciseReferences = new Map();
const dateKey = (date = new Date()) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(value => String(value).padStart(2, '0')).join('-');
const dateValue = key => new Date(key + 'T12:00:00');
const dateLabel = key => dateValue(key).toLocaleDateString('pt-BR');
const seriesLabel = count => count + (count === 1 ? ' série' : ' séries');
let today = dateKey();
let state = { routine: [], cycle: '', days: {} };
try {
  const data = localStorage.getItem(storageKey);
  if (data) state = JSON.parse(data);
} catch {
  byId('error').hidden = false;
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    byId('error').hidden = true;
  } catch {
    byId('error').hidden = false;
  }
}

function element(tag, text, parent) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function renderProgress() {
  const targets = state.routine;
  const day = state.days[today]?.exercises ?? {};
  const done = targets.reduce((count, exercise, index) =>
    count + (day[index]?.done ?? []).slice(0, exercise.sets).filter(Boolean).length, 0);
  const total = targets.reduce((count, exercise) => count + exercise.sets, 0);
  const bar = byId('progress-bar');
  bar.hidden = !total;
  if (total) {
    bar.max = total;
    bar.value = done;
  }
  byId('open-setup').hidden = Boolean(total);
  byId('celebration').hidden = !total || done !== total;
  byId('progress').textContent = !total ? 'Adicione seus exercícios para começar.' :
    done === total ? 'Treino concluído! Napoleão comemora com você. ♡' : done + ' de ' + total + ' séries concluídas';
}

function renderReference(card, name) {
  const reference = exerciseReferences.get(name.trim().toLocaleLowerCase('pt-BR'));
  if (!reference) {
    const placeholder = element('p', 'Imagem de referência pendente', card);
    placeholder.className = 'reference placeholder';
    return;
  }
  const button = element('button', '', card);
  button.className = 'reference';
  button.setAttribute('aria-label', 'Ampliar imagem de ' + name);
  const image = element('img', '', button);
  Object.assign(image, { src: reference.src, alt: reference.alt, loading: 'lazy' });
  image.addEventListener('error', () => {
    button.disabled = true;
    button.textContent = 'Imagem de referência indisponível';
  });
  button.addEventListener('click', () => {
    byId('reference-title').textContent = name;
    Object.assign(byId('reference-image'), { src: reference.src, alt: reference.alt });
    byId('reference-dialog').showModal();
  });
}

function renderToday() {
  byId('date').textContent = dateValue(today).toLocaleDateString('pt-BR', { dateStyle: 'full' });
  const ordinal = key => Date.parse(key + 'T00:00:00Z') / 86400000;
  const week = Math.floor((ordinal(today) - ordinal(state.cycle)) / 7) + 1;
  byId('week').hidden = !state.cycle;
  byId('week').textContent = !state.cycle ? '' : week < 1 ? 'Ciclo começa em ' + dateLabel(state.cycle) :
    week > 8 ? 'Ciclo de oito semanas encerrado' : 'Semana ' + week + ' de 8';
  const container = byId('exercises');
  container.replaceChildren();
  state.routine.forEach((exercise, index) => {
    const card = element('article', '', container);
    card.className = 'exercise';
    element('h3', exercise.name, card);
    element('p', seriesLabel(exercise.sets) + ' · ' + exercise.reps + ' repetições', card);
    renderReference(card, exercise.name);
    const label = element('label', 'Carga (kg) ', card);
    const load = element('input', '', label);
    load.type = 'number';
    load.min = '0';
    load.step = 'any';
    load.inputMode = 'decimal';
    const initial = state.days[today]?.exercises[index];
    const record = () => {
      const day = state.days[today] ??= { exercises: {} };
      return day.exercises[index] ??= { name: exercise.name, load: '', done: [] };
    };
    load.value = initial?.load ?? '';
    load.addEventListener('input', () => {
      if (load.validity.valid) {
        record().load = load.value;
        save();
      }
    });
    const buttons = element('div', '', card);
    buttons.className = 'sets';
    for (let set = 0; set < exercise.sets; set++) {
      const button = element('button', 'Série ' + (set + 1), buttons);
      button.setAttribute('aria-label', exercise.name + ', série ' + (set + 1));
      button.setAttribute('aria-pressed', String(Boolean(initial?.done[set])));
      button.addEventListener('click', () => {
        const entry = record();
        entry.done[set] = !entry.done[set];
        button.setAttribute('aria-pressed', String(entry.done[set]));
        save();
        renderProgress();
      });
    }
  });
  renderProgress();
}

byId('cycle').value = state.cycle || today;
for (let index = 0; index < 5; index++) {
  const field = element('fieldset', '', byId('fields'));
  element('legend', 'Exercício ' + (index + 1), field);
  const exercise = state.routine[index];
  for (const [name, title, type, value] of [
    ['name', 'Nome', 'text', exercise?.name ?? ''],
    ['sets', 'Séries', 'number', exercise?.sets ?? 3],
    ['reps', 'Repetições', 'text', exercise?.reps ?? '']
  ]) {
    const label = element('label', title + ' ', field);
    const input = element('input', '', label);
    Object.assign(input, { name: name + index, type, value, required: true, maxLength: 80 });
    if (type === 'number') Object.assign(input, { min: '1', max: '20' });
  }
}

byId('routine').addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const routine = Array.from({ length: 5 }, (_, index) => ({
    name: form.get('name' + index).trim(),
    sets: Number(form.get('sets' + index)),
    reps: form.get('reps' + index).trim()
  }));
  if (routine.some(exercise => !exercise.name || !exercise.reps)) {
    alert('Preencha o nome e as repetições de todos os exercícios.');
    return;
  }
  const day = state.days[today];
  if (day) {
    const updated = {};
    for (const [index, exercise] of routine.entries()) {
      const previous = Object.values(day.exercises).find(entry => entry.name === exercise.name);
      if (previous) updated[index] = previous;
    }
    day.exercises = updated;
  }
  state.routine = routine;
  state.cycle = byId('cycle').value;
  save();
  renderToday();
  show('today');
});

const entries = day => Object.values(day?.exercises ?? {}).filter(entry => entry.done.some(Boolean) || entry.load !== '');
let selectedDay = today;
byId('month').value = today.slice(0, 7);

function renderLoads() {
  const name = byId('exercise-select').value;
  const list = byId('loads');
  list.replaceChildren();
  for (const key of Object.keys(state.days).sort()) {
    for (const entry of entries(state.days[key])) {
      if (entry.name === name && entry.load !== '') element('li', dateLabel(key) + ' · ' + entry.load + ' kg', list);
    }
  }
  if (!list.children.length) element('li', 'Nenhuma carga registrada.', list);
}

function renderHistory() {
  const month = byId('month').value;
  const grid = byId('calendar');
  grid.replaceChildren();
  for (const weekday of ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']) element('span', weekday, grid);
  if (month) {
    const first = dateValue(month + '-01');
    for (let offset = 0; offset < first.getDay(); offset++) element('span', '', grid);
    for (const date = first; dateKey(date).startsWith(month + '-'); date.setDate(date.getDate() + 1)) {
      const key = dateKey(date);
      const button = element('button', String(date.getDate()), grid);
      const hasRecord = entries(state.days[key]).length > 0;
      button.classList.toggle('logged', hasRecord);
      button.setAttribute('aria-label', dateLabel(key) + (hasRecord ? ', com registro' : ''));
      button.setAttribute('aria-pressed', String(key === selectedDay));
      button.addEventListener('click', () => {
        selectedDay = key;
        renderHistory();
        grid.querySelector('[aria-pressed=true]')?.focus();
      });
    }
  }
  const details = byId('records');
  details.replaceChildren();
  if (selectedDay.startsWith(month + '-')) {
    element('h3', dateLabel(selectedDay), details);
    const records = entries(state.days[selectedDay]);
    if (!records.length) element('p', 'Sem registros neste dia.', details);
    for (const record of records) {
      element('p', record.name + ' · ' + seriesLabel(record.done.filter(Boolean).length) +
        (record.load === '' ? '' : ' · ' + record.load + ' kg'), details);
    }
  }
  const select = byId('exercise-select');
  const previous = select.value;
  const names = new Set(state.routine.map(exercise => exercise.name));
  Object.values(state.days).flatMap(entries).forEach(entry => names.add(entry.name));
  select.replaceChildren();
  for (const name of names) element('option', name, select);
  if (names.has(previous)) select.value = previous;
  renderLoads();
}

function show(view) {
  for (const button of document.querySelectorAll('[data-view]')) {
    const active = button.dataset.view === view;
    button.setAttribute('aria-pressed', String(active));
    byId(button.dataset.view).hidden = !active;
  }
  if (view === 'history') renderHistory();
  window.scrollTo(0, 0);
}

document.querySelectorAll('[data-view]').forEach(button =>
  button.addEventListener('click', () => show(button.dataset.view)));
byId('open-setup').addEventListener('click', () => {
  show('setup');
  byId('cycle').focus();
});
byId('month').addEventListener('change', () => {
  if (byId('month').value) selectedDay = byId('month').value + '-01';
  renderHistory();
});
byId('exercise-select').addEventListener('change', renderLoads);

let deadline = 0;
let remaining = Number(byId('seconds').value);
function tick() {
  const current = dateKey();
  if (today !== current) {
    today = current;
    renderToday();
  }
  if (deadline) remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  const seconds = remaining;
  if (deadline && seconds === 0) {
    deadline = 0;
    byId('timer-status').textContent = 'Descanso concluído.';
    byId('stop').disabled = true;
  }
  const formatted = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  if (byId('clock').textContent !== formatted) byId('clock').textContent = formatted;
}
byId('seconds').addEventListener('input', () => {
  if (!deadline && byId('seconds').validity.valid) remaining = Number(byId('seconds').value);
});
byId('start').addEventListener('click', () => {
  if (!byId('seconds').reportValidity() || !Number(byId('seconds').value)) return;
  deadline = Date.now() + Number(byId('seconds').value) * 1000;
  byId('stop').disabled = false;
  byId('timer-status').textContent = '';
  tick();
});
byId('stop').addEventListener('click', () => {
  deadline = 0;
  remaining = byId('seconds').validity.valid ? Number(byId('seconds').value) : 60;
  byId('stop').disabled = true;
  byId('timer-status').textContent = 'Cronômetro parado.';
  tick();
});
document.addEventListener('visibilitychange', tick);
setInterval(tick, 250);
renderToday();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.error);
