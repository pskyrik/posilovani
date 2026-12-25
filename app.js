'use strict';

const $ = (id) => document.getElementById(id);
const main = $('main');
const DAY = 864e5;

// ---------- Drobnosti ----------

// Prvky se skládají přes textContent, takže se text ze zálohy nikdy nevykoná jako HTML.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...children);
  return el;
}

const nf = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 2 });
const fmt = (n) => nf.format(n);
const fmtDay = (t) => new Date(t).toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtDate = (t) => new Date(t).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' });
const fmtShort = (t) => new Date(t).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' });
const plural = (n, one, few, many) => `${fmt(n)} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
const parseNum = (s) => {
  const n = Number(String(s).trim().replace(',', '.'));
  return String(s).trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
};

const exById = (id) => state.exercises.find((e) => e.id === id);
const planById = (id) => state.plans.find((p) => p.id === id);
const unit = (type) => ({ weight: 'kg', body: 'opakování', time: 's' })[type];

function setText(type, s) {
  if (type === 'time') return `${fmt(s.s)} s`;
  if (type === 'body') return s.w ? `${fmt(s.r)} (+${fmt(s.w)} kg)` : `${fmt(s.r)}×`;
  return `${fmt(s.w)} kg × ${fmt(s.r)}`;
}

function setsText(type, sets) {
  if (type === 'weight' && sets.length > 1 && sets.every((s) => s.w === sets[0].w)) {
    return `${fmt(sets[0].w)} kg × ${sets.map((s) => fmt(s.r)).join(', ')}`;
  }
  return sets.map((s) => setText(type, s)).join(', ');
}

function targetText(type, t) {
  const range = t.lo === t.hi ? fmt(t.lo) : `${fmt(t.lo)}–${fmt(t.hi)}`;
  return `${fmt(t.sets)} × ${range}${type === 'time' ? ' s' : ''}`;
}

function plate(planId, size = 44) {
  const label = { a: 'A', b: 'B', doma: 'D' }[planId] || '';
  const text = svg('text', { x: 50, y: 51, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'plate-text' });
  text.textContent = label;
  return svg('svg', { viewBox: '0 0 100 100', width: size, height: size, class: 'plate', 'aria-hidden': 'true' },
    svg('circle', { cx: 50, cy: 50, r: 49, class: 'plate-disc' }),
    svg('circle', { cx: 50, cy: 50, r: 38, class: 'plate-ring' }),
    text);
}

let toastTimer;
function toast(text, undo) {
  const box = $('toast');
  box.replaceChildren(h('span', {}, text));
  if (undo) box.append(h('button', { onclick: () => { box.classList.remove('on'); undo(); } }, 'Vrátit'));
  box.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('on'), undo ? 7000 : 3500);
}

function openDialog(...content) {
  const d = $('dialog');
  d.replaceChildren(...content);
  if (!d.open) d.showModal();
  d.focus(); // jinak by se na telefonu hned otevřela klávesnice
}
const closeDialog = () => $('dialog').close();
$('dialog').addEventListener('click', (e) => { if (e.target === $('dialog')) closeDialog(); });

function confirmDialog(title, text, action, onConfirm) {
  openDialog(
    h('h2', {}, title), h('p', {}, text),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: closeDialog }, 'Zpět'),
      h('button', { class: 'btn danger', onclick: () => { closeDialog(); onConfirm(); } }, action)),
  );
}

// ---------- Stav ----------

let state;
let canSave = true;

function warn(text) {
  $('warning').textContent = text;
  $('warning').hidden = !text;
}

function load() {
  let json = null;
  try {
    json = localStorage.getItem(KEY);
    state = json ? parseState(json) : freshState();
  } catch {
    state = freshState();
    if (json) {
      // Nečitelná data nepřepisujeme, dokud si je neodložíme stranou.
      try {
        localStorage.setItem(`${KEY}-poskozeno`, json);
        warn('Uložené záznamy se nepodařilo přečíst. Obnovte je ze zálohy na stránce Plány.');
      } catch {
        canSave = false;
        warn('Uložené záznamy se nepodařilo přečíst a nic nového se neuloží.');
      }
    } else {
      warn('Prohlížeč nedovoluje ukládat data. Záznamy se po zavření stránky ztratí.');
    }
  }
}

function save() {
  if (!canSave) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    warn('Záznam se nepodařilo uložit. Stáhněte si zálohu na stránce Plány.');
  }
}

function update(fn) {
  fn();
  save();
  render();
}

// Stránka otevřená ve dvou oknech: převezmeme novější stav, ať ho nepřepíšeme starým.
window.addEventListener('storage', (e) => { if (e.key === KEY) { load(); render(); } });

// ---------- Trénink ----------

let openIndex = null; // rozbalený cvik
let editing = null; // pořadí upravované série
let draft = null; // hodnoty v ovladačích, dokud se nezapíšou

function select(i) {
  openIndex = i;
  editing = null;
  draft = null;
}

function startSession(plan) {
  update(() => {
    state.active = {
      id: newId(), plan: plan.id, name: plan.name, start: Date.now(), end: null, note: '',
      entries: plan.items.map(({ ex, sets, lo, hi }) => ({ ex, target: { sets, lo, hi }, sets: [] })),
    };
  });
  select(0);
  // Chrome rozhodne sám podle toho, jak často se stránka používá. Nic se neptá.
  navigator.storage?.persist?.().catch(() => {});
  location.hash = '#/trenink';
}

function finishSession() {
  const s = state.active;
  const entries = s.entries.filter((e) => e.sets.length);
  if (!entries.length) {
    confirmDialog('Zahodit trénink?', 'Zatím v něm není zapsaná žádná série.', 'Zahodit', () => {
      update(() => { state.active = null; });
      location.hash = '#/';
    });
    return;
  }
  const before = groupScores(state);
  update(() => {
    state.sessions.push({ ...s, end: Date.now(), entries });
    state.sessions.sort((a, b) => a.start - b.start);
    state.active = null;
  });
  location.hash = `#/historie/${s.id}`;
  const after = groupScores(state);
  const up = RANK_GROUPS.filter((g) => after[g] != null && (before[g] == null || Math.floor(after[g]) > Math.floor(before[g])));
  toast(['Trénink je uložený.', up.length && `Nový rank: ${up.map((g) => `${GROUPS[g]} ${rankOf(after[g]).name}`).join(', ')}.`].filter(Boolean).join(' '));
}

function draftFor(session, entry, type) {
  if (editing != null && entry.sets[editing]) return { ...entry.sets[editing] };
  const last = entry.sets.at(-1);
  const prev = previousEntry(state, entry.ex, session.start)?.entry.sets;
  const base = prev?.[Math.min(entry.sets.length, prev.length - 1)];
  const lo = entry.target?.lo || (type === 'time' ? 30 : 8);
  if (type === 'time') return { s: (base || last)?.s ?? lo };
  // Váhu držíme podle dnešní poslední série, opakování podle stejné série minule.
  return { w: (last || base)?.w ?? (type === 'body' ? 0 : null), r: (base || last)?.r ?? lo };
}

function stepper(label, field, step, unitText) {
  const input = h('input', {
    type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': `${label} (${unitText})`,
    placeholder: '–', value: draft[field] == null ? '' : fmt(draft[field]).replace(/\s/g, ''),
    oninput: () => { draft[field] = parseNum(input.value); },
    onfocus: () => input.select(),
  });
  const change = (dir) => () => {
    draft[field] = Math.max(0, Math.round(((draft[field] ?? 0) + dir * step) * 100) / 100);
    input.value = fmt(draft[field]).replace(/\s/g, '');
  };
  return h('div', { class: 'stepper' },
    h('span', { class: 'stepper-label' }, unitText === 'počet' ? label : `${label}, ${unitText}`),
    h('button', { 'aria-label': `${label}: ubrat ${fmt(step)}`, onclick: change(-1) }, '−'),
    input,
    h('button', { 'aria-label': `${label}: přidat ${fmt(step)}`, onclick: change(1) }, '+'));
}

function logSet(session, entry, type) {
  const error = main.querySelector('.error');
  const amount = type === 'time' ? draft.s : draft.r;
  if (type === 'weight' && draft.w == null) { error.textContent = 'Nejdřív nastavte váhu.'; return; }
  if (!amount || (type !== 'time' && !Number.isInteger(amount)) || (draft.w ?? 0) > 2000 || amount > 9999) {
    error.textContent = type === 'time' ? 'Zadejte počet sekund.' : 'Zkontrolujte váhu a počet opakování.';
    return;
  }
  const set = type === 'time' ? { s: draft.s } : { w: draft.w ?? 0, r: draft.r };
  const isEdit = editing != null;
  update(() => {
    if (isEdit) entry.sets[editing] = set;
    else entry.sets.push(set);
    editing = null;
    draft = null;
    if (!isEdit && entry.target && entry.sets.length === entry.target.sets) {
      const next = session.entries.findIndex((e) => e.sets.length < (e.target?.sets ?? 1));
      select(next === -1 ? null : next);
    }
  });
}

function removeWithUndo(list, i, text) {
  const [item] = list.splice(i, 1);
  editing = null;
  draft = null;
  toast(text, () => update(() => { list.splice(i, 0, item); }));
}

function exerciseCard(session, entry, i) {
  const ex = exById(entry.ex);
  const open = openIndex === i;
  const prev = previousEntry(state, ex.id, session.start);
  const slots = Math.max(entry.target?.sets ?? 0, entry.sets.length);
  const done = entry.target && entry.sets.length >= entry.target.sets;

  const head = h('button', {
    class: 'ex-head', 'aria-expanded': String(open), 'data-k': `head-${i}`,
    onclick: () => { select(open ? null : i); render(); },
  },
  h('span', { class: 'ex-name' }, ex.name),
  h('span', { class: 'ex-target' }, done ? 'Hotovo' : entry.target ? targetText(ex.type, entry.target) : ''),
  h('span', { class: 'ex-prev' }, prev ? `Minule ${setsText(ex.type, prev.entry.sets)}` : entry.sets.length ? '' : 'Zatím bez záznamu'));

  const setRow = slots > 0 && (open || entry.sets.length > 0) && h('ol', { class: 'sets' },
    Array.from({ length: slots }, (_, n) => {
      const s = entry.sets[n];
      if (!s) return h('li', { class: 'slot' }, h('span', {}, `${n + 1}.`));
      return h('li', {}, h('button', {
        class: 'set', 'aria-pressed': String(open && editing === n), 'data-k': `set-${i}-${n}`,
        'aria-label': `${n + 1}. série: ${setText(ex.type, s)}. Upravit`,
        onclick: () => { const same = open && editing === n; select(i); editing = same ? null : n; render(); },
      }, setText(ex.type, s)));
    }));

  const best = bestSet(state, ex, entry.sets);
  const rank = best && h('p', { class: 'set-rank' }, 'Rank za výkon ', rankLabel(best.score));

  if (!open) return h('section', { class: `ex${done ? ' done' : ''}` }, head, setRow, rank);

  draft ??= draftFor(session, entry, ex.type);
  const isEdit = editing != null;
  const add = ex.type === 'weight' && !entry.sets.length && readyToAdd(prev?.entry, entry.target);
  return h('section', { class: 'ex open' }, head, setRow, rank,
    add && h('p', { class: 'hint' }, 'Minule jste splnili všechny série naplno. Zkuste dnes přidat váhu.'),
    h('div', { class: 'steppers' },
      ex.type === 'time'
        ? stepper('Čas', 's', 5, 's')
        : [stepper(ex.type === 'body' ? 'Přidaná váha' : 'Váha', 'w', 2.5, 'kg'), stepper('Opakování', 'r', 1, 'počet')]),
    h('p', { class: 'error', role: 'alert' }),
    h('button', { class: 'btn primary', 'data-k': 'log', onclick: () => logSet(session, entry, ex.type) },
      isEdit ? `Uložit ${editing + 1}. sérii` : `Zapsat ${entry.sets.length + 1}. sérii`),
    isEdit
      ? h('button', { class: 'btn quiet', onclick: () => update(() => removeWithUndo(entry.sets, editing, 'Série je smazaná.')) }, 'Smazat sérii')
      : !entry.sets.length && h('button', {
        class: 'btn quiet',
        onclick: () => update(() => { removeWithUndo(session.entries, i, `${ex.name}: odebráno z tréninku.`); select(null); }),
      }, 'Dnes vynechat'));
}

function sessionEditor(session) {
  return [
    session.entries.map((e, i) => exerciseCard(session, e, i)),
    h('button', {
      class: 'btn', onclick: () => pickExercise((ex) => {
        update(() => {
          const at = session.entries.findIndex((e) => e.ex === ex.id);
          if (at === -1) session.entries.push({ ex: ex.id, target: null, sets: [] });
          select(at === -1 ? session.entries.length - 1 : at);
        });
      }),
    }, 'Přidat cvik'),
    h('label', { class: 'field' }, 'Poznámka',
      h('textarea', { rows: 2, maxlength: 1000, value: session.note, onchange: (e) => { session.note = e.target.value; save(); } })),
  ];
}

function viewWorkout() {
  const s = state.active;
  if (!s) return viewHome();
  return [
    h('header', { class: 'head' }, plate(s.plan, 52), h('div', {}, h('h1', {}, s.name), h('p', {}, fmtDay(s.start)))),
    sessionEditor(s),
    h('button', { class: 'btn finish', onclick: finishSession }, 'Ukončit trénink'),
  ];
}

// ---------- Výběr cviku ----------

function pickExercise(onPick) {
  const choose = (ex) => { closeDialog(); onPick(ex); };
  const options = (map) => Object.entries(map).map(([k, v]) => h('option', { value: k }, v));
  const norm = (x) => x.toLocaleLowerCase('cs').normalize('NFD').replace(/\p{M}/gu, '');
  const recent = new Set(state.sessions.flatMap((s) => s.entries.map((e) => e.ex)));

  const list = h('div', { class: 'pick' });
  const search = h('input', { type: 'search', 'aria-label': 'Hledat cvik', placeholder: 'Hledat', oninput: () => fill() });
  const group = h('select', { 'aria-label': 'Partie', onchange: () => fill() }, h('option', { value: '' }, 'Všechny partie'), options(GROUPS));
  const gear = h('select', { 'aria-label': 'Vybavení', onchange: () => fill() }, h('option', { value: '' }, 'Vybavení'), options(GEAR));

  const row = (ex) => h('li', {}, h('button', { onclick: () => choose(ex) },
    h('span', {}, ex.name), h('small', {}, GEAR[exInfo(ex).gear] ?? 'Vlastní cvik')));
  const section = (title, items) => items.length > 0 && [h('h3', {}, title), h('ul', {}, items.map(row))];

  function fill() {
    const words = norm(search.value).split(/\s+/).filter(Boolean);
    const found = state.exercises
      .filter((e) => {
        const info = exInfo(e);
        return (!group.value || info.group === group.value) && (!gear.value || info.gear === gear.value)
          && words.every((w) => norm(e.name).includes(w));
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
    const filtered = words.length || group.value || gear.value;
    list.replaceChildren(...[
      !filtered && section('Už jste cvičili', found.filter((e) => recent.has(e.id))),
      Object.entries(GROUPS).map(([k, v]) => section(v, found.filter((e) => exInfo(e).group === k))),
      section('Ostatní', found.filter((e) => !exInfo(e).group)),
      !found.length && h('p', { class: 'empty' }, 'Takový cvik tu není. Přidejte ho níže.'),
    ].flat(3).filter(Boolean));
    list.scrollTop = 0;
  }
  fill();

  const name = h('input', { type: 'text', maxlength: 80, required: true });
  const type = h('select', {}, options(TYPES));
  const ownGroup = h('select', {}, h('option', { value: '' }, 'Neurčeno'), options(GROUPS));
  openDialog(
    h('h2', {}, 'Vyberte cvik'),
    search,
    h('div', { class: 'filters' }, group, gear),
    list,
    h('details', {}, h('summary', {}, 'Přidat vlastní cvik'),
      h('form', {
        onsubmit: (e) => {
          e.preventDefault();
          const label = name.value.trim();
          if (!label) return;
          const same = state.exercises.find((x) => sameName(x.name, label));
          const ex = same || { id: newId(), name: label, type: type.value, ...(ownGroup.value && { group: ownGroup.value }) };
          if (!same) { state.exercises.push(ex); save(); }
          choose(ex);
        },
      },
      h('label', { class: 'field' }, 'Název', name),
      h('label', { class: 'field' }, 'Partie', ownGroup),
      h('label', { class: 'field' }, 'Co se zapisuje', type),
      h('button', { class: 'btn primary' }, 'Přidat'))),
    h('button', { class: 'btn quiet', onclick: closeDialog }, 'Zavřít'),
  );
}

// ---------- Přehled ----------

// Nový citát při každém otevření. Telefon často nechá stránku běžet na pozadí,
// proto se za otevření počítá i návrat po delší době.
const QUOTE_PAUSE = 10 * 60e3;
let quote = nextQuote();
let hiddenAt = null;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (hiddenAt == null || Date.now() - hiddenAt < QUOTE_PAUSE) return;
  quote = nextQuote();
  main.querySelector('.quote')?.replaceWith(quoteBox());
});

function quoteBox() {
  return h('figure', { class: 'quote' }, h('blockquote', {}, quote.text), h('figcaption', {}, quote.author));
}

function viewHome() {
  const last = (id) => state.sessions.findLast((s) => s.plan === id);
  const ago = (t) => {
    const midnight = (x) => new Date(x).setHours(0, 0, 0, 0);
    const d = Math.round((midnight(Date.now()) - midnight(t)) / DAY);
    return d <= 0 ? 'dnes' : d === 1 ? 'včera' : `před ${fmt(d)} dny`;
  };
  const backupBase = state.lastBackup ?? state.sessions[0]?.start;
  const backupDue = state.sessions.length > 0 && Date.now() - backupBase > 30 * DAY;
  return [
    quoteBox(),
    h('h1', {}, state.active ? 'Trénink běží' : 'Co dnes?'),
    backupDue && h('div', { class: 'note' },
      h('p', {}, 'Záznamy jsou jen v tomto telefonu a měsíc nemáte novou zálohu.'),
      h('button', { class: 'btn', onclick: exportBackup }, 'Stáhnout zálohu')),
    state.active
      ? h('a', { class: 'start', href: '#/trenink', 'data-plan': state.active.plan },
        plate(state.active.plan, 72),
        h('span', {}, h('strong', {}, state.active.name), h('small', {}, 'Pokračovat v tréninku')))
      : state.plans.map((p) => h('button', { class: 'start', 'data-plan': p.id, onclick: () => startSession(p) },
        plate(p.id, 72),
        h('span', {},
          h('strong', {}, p.name),
          h('small', {}, `${p.place}, ${plural(p.items.length, 'cvik', 'cviky', 'cviků')}`),
          h('small', {}, last(p.id) ? `Naposledy ${ago(last(p.id).start)}` : 'Ještě bez tréninku')))),
  ];
}

// ---------- Historie ----------

function viewHistory(id) {
  if (id) return viewSession(id);
  if (!state.sessions.length) {
    return [h('h1', {}, 'Historie'), h('p', { class: 'empty' }, 'Tady uvidíte své tréninky, jakmile první dokončíte.')];
  }
  return [h('h1', {}, 'Historie'),
    h('ul', { class: 'list' }, [...state.sessions].reverse().map((s) => h('li', {},
      h('a', { href: `#/historie/${s.id}`, 'data-plan': s.plan }, plate(s.plan),
        h('span', {}, h('strong', {}, s.name), h('small', {}, fmtDay(s.start)),
          h('small', {}, s.entries.map((e) => exById(e.ex).name).join(', ')))))))];
}

function viewSession(id) {
  const s = state.sessions.find((x) => x.id === id);
  if (!s) return viewHistory();
  return [
    h('a', { class: 'back', href: '#/historie' }, 'Zpět na historii'),
    h('header', { class: 'head' }, plate(s.plan, 52), h('div', {}, h('h1', {}, s.name), h('p', {}, fmtDay(s.start)))),
    sessionEditor(s),
    h('button', {
      class: 'btn quiet danger', onclick: () => confirmDialog('Smazat trénink?', `${s.name}, ${fmtDay(s.start)}. Smazání nejde vrátit.`, 'Smazat', () => {
        update(() => { state.sessions = state.sessions.filter((x) => x !== s); });
        location.replace('#/historie');
      }),
    }, 'Smazat trénink'),
  ];
}

// ---------- Pokrok ----------

function viewProgress(id) {
  const used = state.exercises
    .map((ex) => ({ ex, pts: progress(state, ex) }))
    .filter((x) => x.pts.length)
    .sort((a, b) => b.pts.at(-1).t - a.pts.at(-1).t);
  if (!used.length) {
    return [h('h1', {}, 'Pokrok'), h('p', { class: 'empty' }, 'Po prvním tréninku tu u každého cviku uvidíte rekord a vývoj v čase.')];
  }
  const { ex, pts } = used.find((x) => x.ex.id === id) || used[0];
  const best = pts.reduce((a, b) => (b.value > a.value ? b : a));
  const diff = pts.at(-1).value - pts[0].value;
  const u = unit(ex.type);
  return [
    h('h1', {}, 'Pokrok'),
    h('label', { class: 'field' }, 'Cvik',
      h('select', { onchange: (e) => location.replace(`#/pokrok/${e.target.value}`) },
        used.map((x) => h('option', { value: x.ex.id, selected: x.ex === ex }, x.ex.name)))),
    h('div', { class: 'record' },
      h('p', {}, h('b', {}, fmt(best.value)), ` ${u}`),
      h('p', {}, `Osobní rekord, ${fmtDate(best.t)}`),
      pts.length > 1 && h('p', {}, diff === 0 ? 'Stejně jako na začátku' : `${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} ${u} od prvního tréninku`)),
    pts.length > 1
      ? chart(pts, ex)
      : h('p', { class: 'empty' }, 'Graf se objeví po druhém tréninku s tímto cvikem.'),
    h('div', { class: 'scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Datum'), h('th', {}, 'Série'))),
      h('tbody', {}, [...pts].reverse().map((p) => h('tr', {},
        h('td', {}, h('a', { href: `#/historie/${p.id}` }, fmtDate(p.t))),
        h('td', {}, setsText(ex.type, p.sets))))))),
    h('button', { class: 'btn quiet', onclick: () => renameExercise(ex) }, 'Přejmenovat cvik'),
  ];
}

function renameExercise(ex) {
  const input = h('input', { type: 'text', maxlength: 80, required: true, value: ex.name });
  openDialog(h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      if (!input.value.trim()) return;
      closeDialog();
      update(() => { ex.name = input.value.trim(); });
    },
  }, h('h2', {}, 'Přejmenovat cvik'), h('label', { class: 'field' }, 'Název', input),
  h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: closeDialog }, 'Zpět'), h('button', { class: 'btn primary' }, 'Uložit'))));
}

function niceTicks(min, max) {
  const raw = (max - min || Math.max(max * 0.2, 1)) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const from = Math.max(0, Math.floor(min / step - 0.25) * step);
  const ticks = [];
  for (let v = from; ; v += step) {
    ticks.push(Math.round(v * 1000) / 1000);
    if (v >= max) return ticks;
  }
}

function chart(pts, ex) {
  const W = Math.min(main.clientWidth || 360, 640) - 32;
  const H = 210;
  const box = { l: 40, r: 26, t: 26, b: 26 };
  const u = unit(ex.type);
  const values = pts.map((p) => p.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const [t0, t1] = [pts[0].t, pts.at(-1).t];
  const x = (t) => box.l + (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)) * (W - box.l - box.r);
  const y = (v) => H - box.b - ((v - ticks[0]) / (ticks.at(-1) - ticks[0])) * (H - box.t - box.b);
  const label = (attrs, text) => { const el = svg('text', attrs); el.textContent = text; return el; };

  const title = { weight: 'Nejvyšší váha v tréninku', body: 'Nejvíc opakování v sérii', time: 'Nejdelší výdrž' }[ex.type];
  const root = svg('svg', {
    viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img',
    'aria-label': `${title}: od ${fmt(values[0])} do ${fmt(values.at(-1))} ${u}. Všechny hodnoty jsou v tabulce pod grafem.`,
  });
  for (const v of ticks) {
    root.append(svg('line', { x1: box.l, x2: W - box.r, y1: y(v), y2: y(v), class: 'grid' }),
      label({ x: box.l - 8, y: y(v), 'text-anchor': 'end', 'dominant-baseline': 'central' }, fmt(v)));
  }
  root.append(label({ x: box.l, y: H - 6 }, fmtShort(t0)), label({ x: W - box.r, y: H - 6, 'text-anchor': 'end' }, fmtShort(t1)));
  root.append(svg('polyline', { points: pts.map((p) => `${x(p.t)},${y(p.value)}`).join(' '), class: 'line' }));
  if (pts.length <= 20) for (const p of pts) root.append(svg('circle', { cx: x(p.t), cy: y(p.value), r: 4, class: 'dot' }));

  const cross = svg('line', { y1: box.t, y2: H - box.b, class: 'cross' });
  const mark = svg('circle', { r: 6, class: 'dot' });
  root.append(cross, mark);
  const readout = h('p', { class: 'readout' });
  const show = (p) => {
    cross.setAttribute('x1', x(p.t));
    cross.setAttribute('x2', x(p.t));
    mark.setAttribute('cx', x(p.t));
    mark.setAttribute('cy', y(p.value));
    readout.replaceChildren(h('strong', {}, `${fmt(p.value)} ${u}`), ` ${fmtDate(p.t)}`);
  };
  const onPoint = (e) => {
    const r = root.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    show(pts.reduce((a, b) => (Math.abs(x(b.t) - px) < Math.abs(x(a.t) - px) ? b : a)));
  };
  root.addEventListener('pointerdown', onPoint);
  root.addEventListener('pointermove', onPoint);
  show(pts.at(-1));
  return h('figure', {}, h('figcaption', {}, `${title}, ${u}`), readout, root);
}

// ---------- Ranky ----------

const rankMark = (score) => h('span', { class: 'rank-mark', 'data-rank': score == null ? 'zadny' : rankOf(score).id, 'aria-hidden': 'true' });
const rankLabel = (score) => h('span', { class: 'rank-label' }, rankMark(score), score == null ? 'Bez ranku' : rankOf(score).name);

function rankBar(score) {
  const top = score >= RANKS.length - 1;
  return h('span', { class: 'rank-bar', 'data-rank': rankOf(score).id, 'aria-hidden': 'true' },
    h('span', { style: `width: ${top ? 100 : Math.round((score % 1) * 100)}%` }));
}

function bodyFigure(title, parts, scores) {
  const half = (mirror) => svg('g', { transform: `translate(82 4)${mirror ? ' scale(-1 1)' : ''}` },
    svg('path', { d: BODY_OUTLINE, class: 'body-base' }),
    ...Object.entries(parts).flatMap(([group, paths]) => paths.map((d) => {
      const path = svg('path', { d, class: 'muscle', 'data-rank': scores[group] == null ? 'zadny' : rankOf(scores[group]).id });
      path.addEventListener('click', () => { location.hash = `#/ranky/${group}`; });
      return path;
    })));
  // Pro čtečky je stejný obsah v seznamu partií pod postavou.
  return h('div', {},
    svg('svg', { viewBox: '0 0 164 386', class: 'body', 'aria-hidden': 'true' },
      half(false), half(true),
      svg('ellipse', { cx: 82, cy: 27, rx: 16, ry: 22, class: 'body-base' })),
    h('p', {}, title));
}

function viewRanks(group) {
  if (RANK_GROUPS.includes(group)) return viewRankGroup(group);
  const scores = groupScores(state);
  const any = Object.values(scores).some((s) => s != null);
  return [
    h('h1', {}, 'Ranky'),
    !any && h('p', { class: 'empty' }, 'Postava se vybarví po prvním dokončeném tréninku. Klepněte na partii a uvidíte, jaká váha odpovídá jakému ranku.'),
    h('figure', {},
      h('div', { class: 'bodies' }, bodyFigure('Zepředu', BODY_FRONT, scores), bodyFigure('Zezadu', BODY_BACK, scores)),
      h('ul', { class: 'legend' }, RANKS.map((r, i) => h('li', {}, rankLabel(i))), h('li', {}, rankLabel(null)))),
    h('ul', { class: 'list ranks' }, RANK_GROUPS.map((g) => h('li', {},
      h('a', { href: `#/ranky/${g}` },
        h('strong', {}, GROUPS[g]), rankLabel(scores[g]),
        scores[g] != null && rankBar(scores[g]))))),
    h('section', { class: 'text' },
      h('h2', {}, 'Jak se rank počítá'),
      h('p', {}, 'Z váhy a opakování se odhadne, kolik byste zvedli jednou, a výsledek se porovná s normami pro daný cvik. Partie má rank podle svého nejlepšího výkonu. Cviky, které jí jen pomáhají, se počítají o stupeň níž.'),
      h('p', {}, 'Bronz znamená výkon lepší než u 5\u00a0% cvičících mužů, stříbro 20\u00a0%, zlato 50\u00a0%, platina 80\u00a0% a diamant 95\u00a0%. Normy jsou z webu ',
        h('a', { href: 'https://strengthlevel.com/strength-standards/male/kg', rel: 'noopener', target: '_blank' }, 'Strength Level'),
        '. U strojů a kladek berte rank s rezervou, každý stroj má jiný odpor.'),
      h('label', { class: 'field' }, 'Tělesná váha v kg (nepovinné)',
        h('input', {
          type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: String(DEFAULT_BODY_WEIGHT),
          value: state.bodyWeight == null ? '' : fmt(state.bodyWeight),
          onchange: (e) => {
            const n = parseNum(e.target.value);
            const empty = !e.target.value.trim();
            if (!empty && (n == null || n < 30 || n > 300)) {
              toast('Zadejte váhu od 30 do 300 kg.');
              render();
              return;
            }
            update(() => { state.bodyWeight = empty ? null : n; });
          },
        })),
      h('p', { class: 'empty' }, `Stejný výkon je pro lehčího člověka těžší. Když váhu nevyplníte, počítá se s\u00a0${fmt(DEFAULT_BODY_WEIGHT)}\u00a0kg.`)),
  ];
}

// Které váze při kolika opakováních odpovídá který rank.
function rankTable(ex, score) {
  const limits = thresholds(ex.id, bodyWeight(state));
  const reps = [1, 5, 10];
  const weighted = ex.type === 'weight';
  return h('table', { class: 'rank-table' },
    h('thead', {}, h('tr', {}, h('th', {}, weighted ? 'Rank, kg' : 'Rank'),
      weighted ? reps.map((r) => h('th', {}, `${r}×`)) : h('th', {}, 'Opakování'))),
    h('tbody', {}, limits.map((limit, i) => h('tr', { 'aria-current': score != null && Math.floor(score) === i + 1 ? 'true' : null },
      h('td', {}, rankLabel(i + 1)),
      weighted
        ? reps.map((r) => h('td', {}, fmt(weightFor(limit, r))))
        : h('td', {}, fmt(Math.ceil(limit - 1e-9)))))));
}

function nextRankText(ex, best) {
  const next = Math.floor(best.score) + 1;
  if (next >= RANKS.length) return 'Máte nejvyšší rank.';
  const limit = thresholds(ex.id, bodyWeight(state))[next - 1];
  const goal = ex.type === 'weight'
    ? `${fmt(weightFor(limit, best.set.r))} kg × ${fmt(best.set.r)}`
    : `${plural(Math.ceil(limit - 1e-9), 'opakování', 'opakování', 'opakování')}${best.set.w ? ' bez zátěže' : ''}`;
  return `Na rank ${RANKS[next].name} stačí ${goal}.`;
}

function viewRankGroup(group) {
  const ranks = exerciseRanks(state);
  const score = groupScores(state, ranks)[group];
  const all = groupExercises(state, group);
  const done = all.filter(({ ex }) => ranks.has(ex.id)).sort((a, b) => b.main - a.main || ranks.get(b.ex.id).score - ranks.get(a.ex.id).score);
  const rest = all.filter(({ ex, main: own }) => own && !ranks.has(ex.id));
  return [
    h('a', { class: 'back', href: '#/ranky' }, 'Zpět na ranky'),
    h('h1', {}, GROUPS[group]),
    h('div', { class: 'rank-now' }, rankLabel(score), score != null && rankBar(score)),
    done.map(({ ex, main: own }) => {
      const best = ranks.get(ex.id);
      return h('section', { class: 'ex rank-ex' },
        h('h2', {}, ex.name), rankLabel(best.score), rankBar(best.score),
        h('p', {}, `Nejlepší výkon ${setText(ex.type, best.set)}, ${fmtDate(best.t)}. ${nextRankText(ex, best)}`),
        !own && h('p', {}, 'Tady jen pomáhá, partii se počítá o stupeň níž.'),
        h('details', {}, h('summary', {}, ex.type === 'weight' ? 'Od jaké váhy je který rank' : 'Od kolika opakování je který rank'), rankTable(ex, best.score)));
    }),
    rest.length > 0 && h('section', { class: 'text' },
      h('h2', { class: 'rest' }, done.length ? 'Další cviky s rankem' : 'Cviky s rankem'),
      h('div', { class: 'ex rank-rest' }, rest.map(({ ex }) => h('details', {}, h('summary', {}, ex.name), rankTable(ex, null))))),
  ];
}

// ---------- Plány a záloha ----------

function viewPlans(id) {
  const plan = id && planById(id);
  if (plan) return viewPlan(plan);
  return [
    h('h1', {}, 'Plány'),
    h('ul', { class: 'list' }, state.plans.map((p) => h('li', {},
      h('a', { href: `#/plany/${p.id}`, 'data-plan': p.id }, plate(p.id),
        h('span', {}, h('strong', {}, p.name), h('small', {}, p.items.map((i) => exById(i.ex).name).join(', '))))))),
    h('section', { class: 'text' },
      h('h2', {}, 'Jak podle nich cvičit'),
      h('p', {}, 'Plány A a B střídejte, ideálně dvakrát týdně. Začněte vahou, kterou technicky zvládnete ve všech sériích, a skončete asi jedno opakování před vyčerpáním. Mezi sériemi odpočívejte 2 až 3 minuty.'),
      h('p', {}, 'Když dáte všechny série na horní hranici opakování, přidejte příště 2,5 kg. U cviků se dvěma jednoručkami zapisujte váhu jedné.'),
      h('p', {}, 'Výchozí plány A a B vycházejí z ', h('a', { href: 'https://www.strengthlog.com/strengthlogs-full-body-workout-2x-week/', rel: 'noopener', target: '_blank' }, 'celotělového plánu StrengthLog'),
        '. Dvakrát týdně na každou svalovou skupinu doporučuje i ', h('a', { href: 'https://acsm.org/resistance-training-guidelines-update-2026/', rel: 'noopener', target: '_blank' }, 'ACSM'), '.')),
    h('section', { class: 'text' },
      h('h2', {}, 'Záloha'),
      h('p', {}, state.lastBackup ? `Poslední záloha: ${fmtDate(state.lastBackup)}.` : 'Zatím nemáte žádnou zálohu.',
        ' Záznamy jsou uložené jen v tomto telefonu. Když smažete data prohlížeče, přijdete o ně.'),
      h('button', { class: 'btn', onclick: exportBackup }, 'Stáhnout zálohu'),
      h('label', { class: 'btn file' }, 'Obnovit ze zálohy',
        h('input', { type: 'file', accept: '.json,application/json', onchange: importBackup }))),
  ];
}

function viewPlan(plan) {
  const number = (item, field, label) => h('label', {}, label, h('input', {
    type: 'text', inputmode: 'numeric', value: String(item[field]),
    onfocus: (e) => e.target.select(),
    onchange: (e) => {
      const n = parseNum(e.target.value);
      update(() => {
        if (n && Number.isInteger(n) && n <= (field === 'sets' ? 20 : 999)) item[field] = n;
        if (item.lo > item.hi) item[field === 'lo' ? 'hi' : 'lo'] = item[field];
      });
    },
  }));
  const move = (i, d) => () => update(() => { plan.items.splice(i + d, 0, ...plan.items.splice(i, 1)); });
  return [
    h('a', { class: 'back', href: '#/plany' }, 'Zpět na plány'),
    h('header', { class: 'head' }, plate(plan.id, 52), h('div', {}, h('h1', {}, plan.name), h('p', {}, plan.place))),
    h('label', { class: 'field' }, 'Název plánu', h('input', {
      type: 'text', maxlength: 40, value: plan.name,
      onchange: (e) => update(() => { plan.name = e.target.value.trim() || plan.name; }),
    })),
    plan.items.map((it, i) => {
      const ex = exById(it.ex);
      const range = ex.type === 'time' ? 'sekund' : 'opakování';
      return h('section', { class: 'ex plan-item' },
        h('h2', {}, ex.name),
        h('div', { class: 'nums' }, number(it, 'sets', 'Série'), number(it, 'lo', `Od ${range}`), number(it, 'hi', `Do ${range}`)),
        h('div', { class: 'row' },
          h('button', { class: 'btn quiet', disabled: i === 0, 'aria-label': `${ex.name}: posunout výš`, onclick: move(i, -1) }, 'Výš'),
          h('button', { class: 'btn quiet', disabled: i === plan.items.length - 1, 'aria-label': `${ex.name}: posunout níž`, onclick: move(i, 1) }, 'Níž'),
          h('button', { class: 'btn quiet', 'aria-label': `${ex.name}: odebrat z plánu`, onclick: () => update(() => removeWithUndo(plan.items, i, `${ex.name}: odebráno z plánu.`)) }, 'Odebrat')));
    }),
    h('button', {
      class: 'btn', onclick: () => pickExercise((ex) => {
        if (plan.items.some((it) => it.ex === ex.id)) { toast(`${ex.name} už v plánu je.`); return; }
        const [lo, hi] = ex.type === 'time' ? [30, 60] : [8, 12];
        update(() => { plan.items.push({ ex: ex.id, sets: 3, lo, hi }); });
      }),
    }, 'Přidat cvik'),
    h('p', { class: 'empty' }, 'Změny se ukládají samy a platí od dalšího tréninku.'),
  ];
}

function exportBackup() {
  const now = Date.now();
  const json = JSON.stringify({ ...state, lastBackup: now });
  const d = new Date(now);
  const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = h('a', { href: url, download: `posilovani-zaloha-${day}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  update(() => { state.lastBackup = now; });
  toast('Záloha se stahuje do telefonu.');
}

async function importBackup(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let next;
  try {
    next = parseState(await file.text());
  } catch {
    toast('Tohle není platná záloha. Nic se nezměnilo.');
    return;
  }
  confirmDialog('Obnovit ze zálohy?',
    `V záloze ${next.sessions.length === 1 ? 'je' : 'je celkem'} ${plural(next.sessions.length, 'trénink', 'tréninky', 'tréninků')}. Nahradí všechno, co je teď v telefonu (${plural(state.sessions.length, 'trénink', 'tréninky', 'tréninků')}).`,
    'Nahradit', () => {
      const old = state;
      warn('');
      select(null);
      update(() => { state = next; });
      toast('Záznamy jsou obnovené.', () => update(() => { state = old; }));
    });
}

// ---------- Vykreslení ----------

const ROUTES = { '': viewHome, trenink: viewWorkout, historie: viewHistory, pokrok: viewProgress, ranky: viewRanks, plany: viewPlans };

function route() {
  const [name = '', id] = location.hash.replace(/^#\/?/, '').split('/');
  return { name: Object.hasOwn(ROUTES, name) ? name : '', id };
}

function render() {
  const { name, id } = route();
  const focusKey = document.activeElement?.dataset?.k;
  const shown = name === 'trenink' ? state.active : name === 'historie' && id ? state.sessions.find((s) => s.id === id) : null;
  const plan = shown?.plan ?? (name === 'plany' ? id : null);
  if (plan) main.dataset.plan = plan;
  else delete main.dataset.plan;
  main.replaceChildren(...ROUTES[name](id).flat(2).filter(Boolean));
  if (focusKey) main.querySelector(`[data-k="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
  const tab = name === 'trenink' ? '' : name;
  for (const a of $('nav').children) {
    if (a.getAttribute('href') === `#/${tab}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

window.addEventListener('hashchange', () => {
  if ($('dialog').open) closeDialog();
  const { name } = route();
  const next = name === 'trenink' && state.active
    ? state.active.entries.findIndex((e) => e.sets.length < (e.target?.sets ?? 1))
    : -1;
  select(next === -1 ? null : next);
  render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
});

load();
if (route().name === 'trenink' && state.active) select(Math.max(0, state.active.entries.findIndex((e) => e.sets.length < (e.target?.sets ?? 1))));
render();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
