'use strict';

// Výchozí cviky a plány, ukládání do telefonu, záloha a výpočty nad záznamy.

const KEY = 'posilovani';
const TYPES = {
  weight: 'S váhou',
  body: 'S vlastní vahou',
  time: 'Na čas',
};

const DEFAULT_EXERCISES = [
  ['drep', 'Dřep s činkou', 'weight'],
  ['bench', 'Bench press', 'weight'],
  ['rdl', 'Rumunský mrtvý tah', 'weight'],
  ['pritah-cinka', 'Přítahy činky v předklonu', 'weight'],
  ['mrtvy-tah', 'Mrtvý tah', 'weight'],
  ['tlak-nad-hlavu', 'Tlaky s činkou nad hlavu', 'weight'],
  ['predni-drep', 'Přední dřep', 'weight'],
  ['kladka', 'Stahování horní kladky', 'weight'],
  ['shyby', 'Shyby', 'body'],
  ['kliky', 'Kliky', 'body'],
  ['goblet', 'Goblet dřep s jednoručkou', 'weight'],
  ['jednorucky-tlak', 'Tlaky s jednoručkami nad hlavu', 'weight'],
  ['jednorucka-pritah', 'Přítahy s jednoručkou', 'weight'],
  ['jednorucky-biceps', 'Bicepsové zdvihy s jednoručkami', 'weight'],
  ['leg-press', 'Leg press', 'weight'],
  ['incline', 'Tlaky na šikmé lavici', 'weight'],
  ['zakopavani', 'Zakopávání na stroji', 'weight'],
  ['vypady', 'Výpady', 'body'],
  ['prkno', 'Prkno', 'time'],
];

// Plány A a B: StrengthLog, Full-Body Workout 2x/Week.
const DEFAULT_PLANS = [
  { id: 'a', name: 'Plán A', place: 'Posilovna', items: [['drep', 3, 5, 10], ['bench', 3, 5, 10], ['rdl', 3, 5, 10], ['pritah-cinka', 3, 5, 10]] },
  { id: 'b', name: 'Plán B', place: 'Posilovna', items: [['mrtvy-tah', 3, 5, 10], ['tlak-nad-hlavu', 3, 5, 10], ['predni-drep', 3, 5, 10], ['kladka', 3, 5, 10]] },
  { id: 'doma', name: 'Doma', place: 'Volné cvičení', items: [['shyby', 3, 5, 10], ['kliky', 3, 10, 15], ['goblet', 3, 8, 12], ['jednorucky-tlak', 3, 8, 12], ['jednorucka-pritah', 3, 8, 12], ['jednorucky-biceps', 3, 8, 12]] },
];

function freshState() {
  return {
    v: 1,
    exercises: DEFAULT_EXERCISES.map(([id, name, type]) => ({ id, name, type })),
    plans: DEFAULT_PLANS.map((p) => ({
      ...p, items: p.items.map(([ex, sets, lo, hi]) => ({ ex, sets, lo, hi })),
    })),
    sessions: [],
    active: null,
    lastBackup: null,
  };
}

// Zkontroluje data z úložiště nebo ze zálohy a vrátí čistou kopii. Při chybě vyhodí výjimku.
function parseState(json) {
  const raw = JSON.parse(json);
  const fail = () => { throw new Error('Neplatná data'); };
  const arr = (x) => (Array.isArray(x) ? x : fail());
  const str = (x) => (typeof x === 'string' && x.length <= 2000 ? x : fail());
  const num = (x, max = 1e5) => (Number.isFinite(x) && x >= 0 && x <= max ? x : fail());
  const time = (x) => num(x, 8.6e15);
  if (!raw || raw.v !== 1) fail();

  const exercises = arr(raw.exercises).map((e) => ({
    id: str(e.id), name: str(e.name), type: Object.hasOwn(TYPES, e.type) ? e.type : fail(),
  }));
  const types = new Map(exercises.map((e) => [e.id, e.type]));
  const known = (id) => (types.has(id) ? id : fail());
  const target = (t) => ({ sets: num(t.sets), lo: num(t.lo), hi: num(t.hi) });
  const session = (s) => ({
    id: str(s.id),
    plan: str(s.plan),
    name: str(s.name),
    start: time(s.start),
    end: s.end == null ? null : time(s.end),
    note: str(s.note),
    entries: arr(s.entries).map((en) => ({
      ex: known(en.ex),
      target: en.target ? target(en.target) : null,
      sets: arr(en.sets).map((x) => (types.get(en.ex) === 'time'
        ? { s: num(x.s) }
        : { w: num(x.w), r: num(x.r) })),
    })),
  });

  return {
    v: 1,
    exercises,
    plans: arr(raw.plans).map((p) => ({
      id: str(p.id), name: str(p.name), place: str(p.place),
      items: arr(p.items).map((it) => ({ ex: known(it.ex), ...target(it) })),
    })),
    sessions: arr(raw.sessions).map(session).sort((a, b) => a.start - b.start),
    active: raw.active ? session(raw.active) : null,
    lastBackup: raw.lastBackup == null ? null : time(raw.lastBackup),
  };
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Poslední trénink s daným cvikem před zadaným časem.
function previousEntry(state, ex, before) {
  for (let i = state.sessions.length - 1; i >= 0; i--) {
    const s = state.sessions[i];
    if (s.start >= before) continue;
    const entry = s.entries.find((e) => e.ex === ex && e.sets.length);
    if (entry) return { session: s, entry };
  }
  return null;
}

// Hodnota, podle které se měří pokrok: váha, opakování, nebo sekundy.
function setValue(type, set) {
  if (type === 'time') return set.s;
  return type === 'body' ? set.r : set.w;
}

function progress(state, ex) {
  const points = [];
  for (const s of state.sessions) {
    const sets = s.entries.filter((e) => e.ex === ex.id).flatMap((e) => e.sets);
    if (!sets.length) continue;
    points.push({ t: s.start, id: s.id, value: Math.max(...sets.map((x) => setValue(ex.type, x))), sets });
  }
  return points;
}

// Všechny předepsané série na horní hranici opakování znamenají, že je čas přidat.
function readyToAdd(prev, target) {
  if (!prev || !target || prev.sets.length < target.sets) return false;
  const top = Math.max(...prev.sets.map((s) => s.w));
  return top > 0 && prev.sets.every((s) => s.w === top && s.r >= target.hi);
}
