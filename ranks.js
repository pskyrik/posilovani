'use strict';

// Ranky: výkon v sérii se převede na odhad maxima a porovná s normami pro daný cvik.
// Normy pro muže: https://strengthlevel.com/strength-standards/male/kg (prosinec 2026).

// Prahy v normách odpovídají výkonu lepšímu než 5, 20, 50, 80 a 95 % cvičících.
const RANKS = [
  { id: 'drevo', name: 'Dřevo' },
  { id: 'bronz', name: 'Bronz' },
  { id: 'stribro', name: 'Stříbro' },
  { id: 'zlato', name: 'Zlato' },
  { id: 'platina', name: 'Platina' },
  { id: 'diamant', name: 'Diamant' },
];

// Celé tělo není partie na postavě, tyto cviky se počítají jen pomáhajícím partiím.
const RANK_GROUPS = Object.keys(GROUPS).filter((g) => g !== 'cele');

// Bez vyplněné tělesné váhy se použijí normy pro tuto váhu.
const DEFAULT_BODY_WEIGHT = 80;
const NORM_WEIGHTS = [50, 65, 80, 100, 120, 140];

// Řádky odpovídají NORM_WEIGHTS, sloupce prahům pro bronz až diamant.
// U cviků s váhou jde o maximum na jedno opakování v kg (u jednoruček váha jedné),
// u cviků s vlastní vahou o počet opakování. `helps` jsou pomáhající partie a `lift`
// je podíl tělesné váhy, který cvik zvedá, aby šla započítat přidaná zátěž.
const NORMS = {
  // Prsa
  bench: { helps: ['triceps', 'ramena'], rows: [[27, 41, 58, 78, 101], [42, 59, 79, 102, 128], [56, 75, 98, 124, 151], [73, 95, 120, 149, 179], [89, 113, 140, 171, 203], [104, 129, 158, 191, 225]] },
  incline: { helps: ['triceps', 'ramena'], rows: [[22, 34, 49, 66, 85], [36, 50, 68, 88, 110], [50, 66, 86, 109, 133], [66, 85, 108, 133, 160], [82, 103, 128, 156, 185], [96, 119, 146, 175, 205]] },
  'jednorucky-bench': { helps: ['triceps', 'ramena'], rows: [[9, 16, 24, 35, 47], [14, 22, 33, 45, 58], [19, 28, 40, 53, 68], [25, 36, 48, 63, 79], [31, 42, 56, 72, 89], [36, 48, 63, 80, 97]] },
  'jednorucky-incline': { helps: ['triceps', 'ramena'], rows: [[10, 16, 24, 32, 42], [16, 23, 32, 42, 53], [22, 29, 39, 50, 62], [28, 37, 48, 60, 73], [34, 44, 56, 69, 83], [40, 51, 63, 77, 91]] },
  kliky: { helps: ['triceps', 'ramena'], lift: 0.65, rows: [[1, 18, 42, 70, 102], [4, 20, 41, 65, 92], [6, 20, 38, 60, 84], [6, 19, 35, 54, 74], [6, 17, 32, 49, 67], [6, 16, 29, 44, 60]] },

  // Záda
  'mrtvy-tah': { helps: ['hyzde', 'stehna'], rows: [[46, 68, 96, 129, 164], [68, 95, 127, 164, 204], [89, 119, 155, 196, 239], [114, 148, 188, 232, 279], [137, 174, 217, 265, 315], [159, 198, 243, 294, 346]] },
  'pritah-cinka': { helps: ['biceps'], rows: [[23, 36, 52, 72, 94], [36, 51, 71, 94, 119], [48, 66, 88, 114, 141], [63, 84, 108, 136, 166], [77, 100, 127, 157, 188], [90, 114, 143, 175, 208]] },
  'jednorucka-pritah': { helps: ['biceps'], rows: [[8, 16, 26, 38, 52], [14, 23, 35, 49, 65], [19, 30, 43, 59, 76], [26, 38, 53, 70, 89], [32, 45, 62, 80, 100], [38, 52, 70, 89, 111]] },
  kladka: { helps: ['biceps'], rows: [[29, 43, 60, 79, 101], [39, 54, 73, 95, 118], [47, 64, 85, 108, 133], [57, 76, 98, 123, 150], [66, 86, 110, 136, 164], [74, 95, 120, 148, 177]] },
  'kladka-pritah': { helps: ['biceps'], rows: [[26, 40, 57, 78, 101], [37, 53, 73, 96, 122], [47, 65, 87, 112, 140], [59, 79, 104, 131, 160], [70, 92, 118, 147, 178], [81, 104, 131, 162, 194]] },
  shyby: { helps: ['biceps'], lift: 1, rows: [[1, 6, 14, 24, 34], [1, 7, 14, 23, 32], [1, 7, 13, 21, 29], [1, 6, 11, 18, 25], [1, 5, 10, 16, 22], [1, 4, 9, 13, 19]] },
  'shyby-podhmat': { helps: ['biceps'], lift: 1, rows: [[1, 7, 14, 24, 34], [1, 8, 14, 23, 32], [1, 7, 13, 21, 29], [1, 7, 12, 18, 25], [1, 6, 10, 16, 22], [1, 4, 9, 13, 19]] },

  // Ramena
  'tlak-nad-hlavu': { helps: ['triceps'], rows: [[15, 24, 36, 51, 67], [24, 35, 50, 67, 85], [33, 46, 62, 81, 101], [44, 59, 77, 98, 120], [54, 71, 90, 113, 136], [63, 81, 102, 126, 151]] },
  'jednorucky-tlak': { helps: ['triceps'], rows: [[7, 12, 19, 27, 36], [11, 17, 25, 35, 46], [15, 22, 31, 42, 54], [20, 28, 39, 50, 63], [25, 34, 45, 58, 71], [29, 39, 51, 64, 79]] },
  upazovani: { rows: [[2, 6, 11, 18, 26], [4, 8, 14, 22, 31], [5, 10, 16, 25, 34], [7, 12, 19, 28, 39], [8, 14, 22, 32, 42], [10, 16, 25, 34, 46]] },

  // Biceps a předloktí
  'biceps-cinka': { rows: [[11, 19, 30, 43, 58], [17, 26, 39, 54, 70], [22, 33, 46, 63, 80], [28, 40, 55, 73, 92], [34, 47, 63, 82, 102], [39, 53, 71, 90, 111]] },
  'jednorucky-biceps': { rows: [[4, 9, 15, 23, 32], [6, 11, 19, 28, 38], [8, 14, 22, 32, 42], [11, 17, 26, 36, 48], [13, 20, 29, 40, 52], [15, 22, 32, 44, 56]] },
  'kladivove-zdvihy': { rows: [[5, 9, 15, 22, 30], [8, 13, 20, 28, 37], [11, 16, 24, 33, 42], [14, 21, 29, 39, 49], [17, 25, 34, 44, 55], [20, 28, 38, 49, 61]] },

  // Triceps
  'bench-uzky': { helps: ['prsa'], rows: [[25, 37, 52, 69, 88], [40, 55, 73, 94, 116], [55, 72, 93, 116, 140], [73, 93, 116, 142, 169], [90, 112, 137, 165, 194], [106, 129, 156, 186, 217]] },
  'francouzsky-tlak': { rows: [[8, 15, 25, 37, 50], [14, 23, 34, 48, 64], [20, 30, 43, 59, 76], [27, 39, 54, 71, 90], [35, 48, 64, 83, 103], [41, 56, 73, 93, 114]] },
  'kladka-triceps': { rows: [[10, 21, 36, 55, 78], [16, 29, 47, 69, 93], [22, 36, 56, 80, 107], [29, 46, 67, 93, 122], [35, 54, 77, 105, 135], [41, 61, 86, 115, 147]] },
  dipy: { helps: ['prsa'], lift: 1, rows: [[1, 8, 19, 33, 47], [2, 10, 20, 32, 45], [3, 10, 20, 31, 42], [4, 10, 19, 28, 38], [4, 10, 17, 25, 34], [3, 9, 15, 23, 31]] },

  // Stehna
  drep: { helps: ['hyzde'], rows: [[36, 55, 78, 106, 137], [56, 79, 107, 139, 174], [75, 101, 132, 168, 206], [98, 128, 163, 203, 244], [120, 152, 191, 233, 278], [140, 175, 215, 261, 307]] },
  'predni-drep': { helps: ['hyzde'], rows: [[30, 45, 64, 87, 112], [45, 63, 85, 111, 139], [59, 80, 104, 132, 162], [76, 99, 127, 158, 190], [91, 117, 147, 180, 215], [106, 133, 164, 199, 236]] },
  rdl: { helps: ['hyzde', 'zada'], rows: [[32, 51, 76, 106, 140], [49, 72, 102, 136, 174], [65, 92, 125, 163, 203], [85, 115, 152, 194, 238], [104, 137, 176, 221, 268], [121, 156, 198, 245, 295]] },
  'jednorucky-rdl': { helps: ['hyzde', 'zada'], rows: [[9, 17, 27, 41, 56], [14, 23, 36, 51, 69], [19, 30, 44, 61, 79], [25, 37, 53, 71, 91], [31, 44, 61, 81, 102], [36, 50, 68, 89, 111]] },
  goblet: { helps: ['hyzde'], rows: [[9, 18, 30, 46, 64], [12, 22, 36, 53, 72], [15, 26, 41, 59, 80], [19, 31, 47, 66, 88], [23, 36, 52, 73, 95], [26, 39, 57, 78, 101]] },
  'leg-press': { helps: ['hyzde'], rows: [[51, 89, 141, 204, 275], [81, 127, 188, 260, 339], [109, 162, 230, 309, 395], [144, 205, 280, 366, 460], [176, 243, 324, 417, 516], [206, 278, 364, 462, 567]] },
  predkopavani: { rows: [[29, 49, 75, 106, 142], [39, 61, 90, 125, 163], [48, 72, 103, 140, 180], [58, 85, 119, 158, 201], [68, 97, 132, 173, 218], [76, 107, 144, 187, 233]] },
  zakopavani: { rows: [[23, 38, 58, 83, 111], [31, 49, 72, 99, 128], [39, 58, 83, 112, 144], [48, 69, 96, 127, 161], [56, 79, 107, 140, 175], [63, 88, 118, 152, 188]] },
  'drep-vlastni': { helps: ['hyzde'], lift: 1, rows: [[2, 29, 68, 118, 175], [3, 26, 59, 101, 148], [3, 23, 52, 88, 127], [2, 20, 45, 75, 109], [1, 17, 39, 65, 94], [1, 14, 34, 57, 82]] },

  // Hýždě
  'hip-thrust': { helps: ['stehna'], rows: [[20, 46, 85, 135, 193], [38, 72, 118, 176, 242], [56, 96, 149, 213, 285], [80, 126, 186, 257, 335], [102, 154, 219, 295, 379], [123, 179, 249, 330, 419]] },

  // Lýtka
  'lytka-cinka': { rows: [[22, 45, 78, 120, 169], [37, 66, 105, 153, 208], [52, 85, 129, 182, 241], [70, 108, 157, 215, 279], [87, 130, 183, 245, 313], [103, 149, 206, 271, 343]] },
  'lytka-stroj': { rows: [[22, 50, 92, 146, 210], [35, 70, 118, 179, 249], [49, 88, 141, 207, 282], [65, 110, 169, 240, 320], [81, 129, 193, 269, 353], [95, 147, 214, 294, 382]] },
  'lytka-vsede': { rows: [[14, 33, 61, 98, 141], [23, 46, 78, 119, 166], [31, 57, 93, 138, 188], [42, 71, 111, 159, 213], [51, 84, 126, 178, 235], [61, 95, 140, 194, 254]] },

  // Břicho a střed těla
  zkracovacky: { rows: [[1, 22, 57, 101, 152], [1, 22, 53, 91, 133], [3, 22, 49, 82, 118], [3, 20, 44, 72, 104], [3, 19, 40, 64, 92], [3, 17, 36, 58, 82]] },
  'zvedani-nohou-vis': { rows: [[1, 5, 16, 29, 43], [1, 8, 17, 29, 41], [1, 9, 17, 28, 38], [2, 9, 16, 25, 35], [2, 8, 15, 23, 32], [1, 7, 13, 21, 28]] },
  'kladka-zkracovacky': { rows: [[15, 29, 49, 75, 104], [21, 37, 59, 87, 118], [26, 44, 68, 97, 130], [32, 51, 77, 108, 143], [37, 58, 86, 118, 154], [42, 64, 93, 127, 164]] },

  // Celé tělo
  premisteni: { helps: ['zada', 'stehna', 'ramena'], rows: [[29, 41, 57, 76, 96], [41, 56, 74, 94, 117], [52, 68, 88, 111, 135], [65, 84, 106, 130, 156], [77, 97, 121, 147, 174], [88, 109, 134, 162, 190]] },
};

const bodyWeight = (state) => state.bodyWeight ?? DEFAULT_BODY_WEIGHT;

// Prahy pro bronz až diamant při dané tělesné váze. Mimo rozsah norem platí krajní řádek.
function thresholds(exId, kg) {
  const { rows } = NORMS[exId];
  const i = NORM_WEIGHTS.findIndex((w) => w >= kg);
  if (i === 0) return rows[0];
  if (i === -1) return rows.at(-1);
  const part = (kg - NORM_WEIGHTS[i - 1]) / (NORM_WEIGHTS[i] - NORM_WEIGHTS[i - 1]);
  return rows[i].map((v, n) => rows[i - 1][n] + part * (v - rows[i - 1][n]));
}

// Epleyho vzorec. Nad 30 opakování už odhad maxima nic neříká, proto dál neroste.
const repFactor = (r) => (r <= 1 ? 1 : 1 + Math.min(r, 30) / 30);

// Výkon ve stejných jednotkách jako normy: odhad maxima v kg, nebo počet opakování
// bez zátěže, kterému odpovídá série s přidanou vahou.
function setPower(exId, type, set, kg) {
  if (!set.r) return 0;
  if (type === 'weight') return set.w * repFactor(set.r);
  const { lift } = NORMS[exId];
  return lift ? ((lift * kg + set.w) / (lift * kg)) * (30 + set.r) - 30 : set.r;
}

// Skóre 0 až 5: celá část je pořadí v RANKS, zbytek postup k dalšímu ranku.
function scoreOf(power, limits) {
  const i = limits.findIndex((x) => power < x);
  if (i === -1) return limits.length;
  const from = i ? limits[i - 1] : 0;
  return i + (power - from) / (limits[i] - from);
}

const isRanked = (ex) => Object.hasOwn(NORMS, ex.id);
const rankOf = (score) => RANKS[Math.floor(score)];

// Nejlepší série cviku podle ranku, nebo null, když cvik nemá normy ani platnou sérii.
function bestSet(state, ex, sets) {
  if (!isRanked(ex)) return null;
  const kg = bodyWeight(state);
  const limits = thresholds(ex.id, kg);
  let best = null;
  for (const set of sets) {
    const power = setPower(ex.id, ex.type, set, kg);
    if (power > 0 && (!best || power > best.power)) best = { set, power, score: scoreOf(power, limits) };
  }
  return best;
}

// Nejlepší výkon v každém cviku ze všech dokončených tréninků.
function exerciseRanks(state) {
  const result = new Map();
  const byId = new Map(state.exercises.map((e) => [e.id, e]));
  for (const s of state.sessions) {
    for (const entry of s.entries) {
      const best = bestSet(state, byId.get(entry.ex), entry.sets);
      if (best && best.power > (result.get(entry.ex)?.power ?? 0)) result.set(entry.ex, { ...best, t: s.start });
    }
  }
  return result;
}

// Cviky, které se partii počítají: hlavní naplno, pomáhající o stupeň níž.
function groupExercises(state, group) {
  return state.exercises.filter(isRanked).flatMap((ex) => {
    if (exInfo(ex).group === group) return [{ ex, main: true }];
    return NORMS[ex.id].helps?.includes(group) ? [{ ex, main: false }] : [];
  });
}

// Rank partie je její nejlepší výkon, takže slabší trénink ho nikdy nesníží.
function groupScores(state, ranks = exerciseRanks(state)) {
  return Object.fromEntries(RANK_GROUPS.map((group) => {
    const scores = groupExercises(state, group)
      .filter(({ ex }) => ranks.has(ex.id))
      .map(({ ex, main }) => Math.max(0, ranks.get(ex.id).score - (main ? 0 : 1)));
    return [group, scores.length ? Math.max(...scores) : null];
  }));
}

// Kolik je při daném počtu opakování potřeba zvednout, zaokrouhleno nahoru na půl kila.
const weightFor = (limit, reps) => Math.ceil((limit / repFactor(reps)) * 2 - 1e-9) / 2;

// ---------- Postava ----------

// Pravá polovina těla se středem v x = 0, levá vznikne zrcadlením.
const BODY_OUTLINE = 'M0 42H9C9 53 12 58 24 62C40 64 51 69 53 84C55 96 57 107 59 118C63 128 66 139 68 151C71 165 72 177 73 188C78 196 79 209 74 217C69 221 65 211 65 201L62 189C57 176 52 161 50 147C46 135 43 122 41 109C39 124 35 136 31 149C31 160 35 171 38 185C42 207 42 233 37 258C35 270 35 280 37 291C40 307 37 325 32 341C30 351 29 357 30 363C36 369 38 374 34 377H18C15 371 17 361 17 351C14 331 12 311 13 293C14 279 12 266 10 250C7 231 4 214 2 200H0Z';
const BODY_FRONT = {
  zada: ['M10 51C11 58 16 61 27 64L11 66C8 62 8 56 10 51Z'],
  prsa: ['M1.5 72C10 67 23 67 32 71C38 79 37 92 31 99C21 106 8 105 1.5 98Z'],
  ramena: ['M34 66C46 66 52 75 52 86C54 96 54 102 52 107C46 101 41 94 39 86C38 79 37 72 34 66Z'],
  biceps: [
    'M41 96C45 103 53 108 56 118C60 130 59 138 56 143C51 142 48 133 46 122C44 113 41 105 41 96Z',
    'M59 143C64 145 67 156 69 170C70 178 70 185 69 188L64 188C59 176 54 162 52 149C55 148 57 146 59 143Z',
  ],
  stred: [
    'M1.5 108C6 107 11 108 13 109V121H1.5Z',
    'M1.5 124H13V136H1.5Z',
    'M1.5 139H13V152H1.5Z',
    'M1.5 155H13C14 166 10 180 1.5 192Z',
    'M16 109C24 107 30 104 35 99C35 116 31 131 27 146C27 157 31 168 34 178L16 160Z',
  ],
  stehna: [
    'M36 184C41 207 41 232 36 254C33 264 29 262 28 250C27 226 29 204 36 184Z',
    'M32 184C22 196 17 220 18 244C19 258 25 264 26 252C25 228 26 206 32 184Z',
    'M29 184C22 184 12 192 4 199C6 214 9 230 12 246C14 260 17 266 21 264C15 250 14 222 29 184Z',
  ],
  lytka: [
    'M36 292C39 307 36 325 31 338C28 326 30 306 36 292Z',
    'M15 292C13 308 15 326 19 340C22 326 20 306 15 292Z',
  ],
};
const BODY_BACK = {
  zada: [
    'M1 46H8C9 57 16 61 31 65C23 71 14 80 11 92C8 104 5 113 1 119Z',
    'M34 70C27 73 18 80 15 90C22 91 30 88 36 83C36 78 36 74 34 70Z',
    'M38 87C31 92 21 94 14 93C12 106 8 116 4 124C10 134 20 139 30 143C35 129 40 112 38 87Z',
    'M1 127C8 138 18 143 29 147C28 154 29 159 30 163C18 159 8 163 1 171Z',
  ],
  ramena: ['M34 66C46 66 52 75 52 86C54 96 54 102 52 106C46 101 41 94 39 86C39 79 38 72 34 66Z'],
  triceps: [
    'M42 97C44 104 48 108 50 116C52 126 52 134 51 142C48 137 46 130 45 122C43 113 42 105 42 97Z',
    'M46 104C52 108 56 114 58 122C61 131 61 138 59 143C57 143 55 142 54 140C55 128 53 114 46 104Z',
  ],
  biceps: ['M61 145C66 149 68 158 70 171C71 179 71 185 70 188L64 188C59 176 54 162 52 147C55 148 58 147 61 145Z'],
  hyzde: ['M1.5 175C8 164 25 162 33 171C39 181 40 194 36 203C27 210 10 210 1.5 202Z'],
  stehna: [
    'M37 206C40 222 39 240 35 258C32 268 28 264 26 252C24 236 23 222 23 211C29 211 33 209 37 206Z',
    'M20 211C20 224 22 240 23 254C22 266 16 268 14 258C10 242 6 224 4 208C9 211 14 212 20 211Z',
  ],
  lytka: [
    'M27 282C34 282 38 294 38 306C37 318 32 325 28 323C26 310 25 294 27 282Z',
    'M23 282C16 282 13 292 13 304C14 317 19 325 25 323C24 310 24 294 23 282Z',
    'M34 327C32 338 30 348 28 356H20C18 346 17 336 16 325C21 329 28 330 34 327Z',
  ],
};
