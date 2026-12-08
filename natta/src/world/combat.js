/**
 * 🩸 نطّة — القتال: الدم والدروع والعلاج، أول 3 أسلحة + المسدس، الطلقة (سرعة + جاذبية + نقص الضرر)،
 * مضاعفات الإصابة، اختراق المواد، وأشكال الجسم (راس/جسم/أطراف) لكل وضعية.
 * كل الأرقام من دراسة الجولة (قسم «الأسلحة والدروع» و«الوگعة والإجهاز») — ماخوذة من مصادر PUBG ونضبطها بالتجربة.
 * هذا الملف منطق صافي (بلا رسم): match.js يستخدمه للكل، والواجهة تقرا منه الأسماء والأرقام.
 */
export const GRAV = 9.81;

/** 🔫 الأسلحة: الضرر، سرعة الطلقة (م/ث)، بين طلقة وطلقة (ث)، المخزن، التعبئة (ث)، المدى الفعّال والأقصى، الارتداد والتشتت (راديان) */
export const GUNS = {
  m416: { id: 'm416', name: 'الصقر', real: 'M416', cls: 'ar', icon: '🦅', dmg: 41, v: 880, rof: 0.086, mag: 30, ammo: 'a556', reload: 2.1, auto: true, eff: 120, max: 600, rec: 0.0062, recY: 0.0026, hip: 0.032, ads: 0.0035, bloom: 0.004, scope: '4x', noise: 80 },
  ump: { id: 'ump', name: 'الزنبور', real: 'UMP45', cls: 'smg', icon: '🐝', dmg: 39, v: 360, rof: 0.092, mag: 25, ammo: 'a45', reload: 1.9, auto: true, eff: 60, max: 260, rec: 0.0045, recY: 0.002, hip: 0.024, ads: 0.0045, bloom: 0.003, scope: 'red', noise: 80 },
  kar: { id: 'kar', name: 'البرنو', real: 'Kar98k', cls: 'sr', icon: '🎯', dmg: 79, v: 760, rof: 1.9, mag: 5, ammo: 'a762', reload: 3.6, auto: false, eff: 1e9, max: 1000, rec: 0.045, recY: 0.006, hip: 0.07, ads: 0.0006, bloom: 0, scope: '8x', noise: 80 },
  pistol: { id: 'pistol', name: 'الفرد', real: 'P92', cls: 'pistol', icon: '🔫', dmg: 35, v: 380, rof: 0.135, mag: 15, ammo: 'a9', reload: 1.6, auto: false, eff: 35, max: 160, rec: 0.011, recY: 0.004, hip: 0.026, ads: 0.006, bloom: 0.004, scope: '1x', noise: 80 },
};
export const GUN_IDS = Object.keys(GUNS);
export const PRIMARY = ['m416', 'ump', 'kar'];
/** الرصاص: الاسم والكمية الابتدائية (تكفي 3–4 عركات) */
export const AMMO = { a556: { name: '5.56', start: 150 }, a45: { name: '.45', start: 150 }, a762: { name: '7.62', start: 40 }, a9: { name: '9 ملم', start: 60 } };
/** مضاعفات الإصابة حسب فئة السلاح */
export const MULT = { sr: { head: 2.5, body: 1.3, limb: 0.95 }, ar: { head: 2.45, body: 1.0, limb: 0.9 }, smg: { head: 1.8, body: 1.0, limb: 0.9 }, pistol: { head: 2.0, body: 1.0, limb: 0.9 } };
/** 🔭 المناظير: التقريب، والحساسية الخاصة (كل منظار إله حساسيته) */
export const SCOPES = {
  '1x': { id: '1x', name: 'بلا منظار', z: 1, sens: 1, fp: false },
  red: { id: 'red', name: 'نقطة حمرة', z: 1.25, sens: 0.82, fp: false, dot: true },
  '2x': { id: '2x', name: '2×', z: 2, sens: 0.62, fp: true },
  '4x': { id: '4x', name: '4×', z: 4, sens: 0.4, fp: true, marks: true },
  '6x': { id: '6x', name: '6×', z: 6, sens: 0.3, fp: true },
  '8x': { id: '8x', name: '8×', z: 8, sens: 0.24, fp: true, marks: true },
};
export const SCOPE_IDS = Object.keys(SCOPES);
/** 🪖 الدروع: النقص 30/40/55%، والتحمّل (الخوذ 80/150/230، الستر 200/220/250) — تحمي بكامل نسبتها لحد ما تنكسر */
export const ARMOR = { cut: [0, 0.3, 0.4, 0.55], helm: [0, 80, 150, 230], vest: [0, 200, 220, 250] };
/** 💊 العلاج والطاقة */
export const HEALS = {
  band: { id: 'band', name: 'ضماد', icon: '🩹', t: 4, add: 10, cap: 75 },
  kit: { id: 'kit', name: 'إسعاف', icon: '⛑️', t: 6, to: 75 },
  med: { id: 'med', name: 'صندوق طبي', icon: '🏥', t: 8, to: 100 },
  drink: { id: 'drink', name: 'مشروب طاقة', icon: '🥤', t: 4, en: 40 },
  pill: { id: 'pill', name: 'مسكّن', icon: '💊', t: 6, en: 60 },
};
export const HEAL_IDS = Object.keys(HEALS);
export const START_HEALS = { band: 5, kit: 1, drink: 1 };
/** 🩸 الدم والوگعة */
export const BLOOD = {
  HP: 100, BLEED: [60, 40, 25, 15], REVIVE: 6, REVIVE_HP: 15, KILL_EN: 20,
  EN_DECAY: 100 / 150, // الطاقة تخلص بدقيقتين ونص
  CRAWL: 0.75, DRAG: 0.5, HEAL_SPD: 0.55,
};

/** 🧱 المواد: شنو يوگف الطلقة وشنو تعبره (k = الضرر اللي يبقى بعد العبور) */
const PASS = { reed: 0.5, reedhut: 0.5, hay: 0.5, wood: 0.65, door: 0.65, planks: 0.65, cupboard: 0.65, chest: 0.7, table: 0.75, bed: 0.75, bench: 0.75, shelf: 0.7, counter: 0.7, rail: 0.85, lrail: 0.85, post: 0.8, stilt: 0.65, shop: 0.65 };
export function matPass(part) { return part && PASS[part] != null ? PASS[part] : 0; }
export const MAT_NAME = (part) => (!part ? 'صخر' : PASS[part] != null ? (part.startsWith('reed') || part === 'hay' ? 'قصب' : 'خشب') : /brick/.test(part) ? 'طابوق' : /stone|fstone|merlon/.test(part) ? 'حجر' : 'طين');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;

/** نقص الضرر بالمسافة: الهجومية والرشاشة والمسدس تنزل لحد 75% بعد مداها الفعّال، والقناص لا */
export function falloff(w, d) { if (w.cls === 'sr' || d <= w.eff) return 1; return lerp(1, 0.75, clamp((d - w.eff) / Math.max(1, w.max - w.eff), 0, 1)); }
/** ضرر الطلقة قبل الدرع */
export const rawDamage = (w, region, d) => w.dmg * MULT[w.cls][region] * falloff(w, d);
/** الدرع: الخوذة للراس والسترة للجسم (الأطراف بلا حماية). يرجّع الضرر بعد النقص ويكسّر الدرع إذا خلص تحمّله */
export function armorCut(p, region, raw) {
  const slot = region === 'head' ? 'helm' : region === 'body' ? 'vest' : null; const a = slot && p[slot];
  if (!a || a.l <= 0) return { dmg: raw, broke: null };
  const out = raw * (1 - ARMOR.cut[a.l]); a.d -= raw; let broke = null;
  if (a.d <= 0) { broke = slot; p[slot] = null; }
  return { dmg: out, broke };
}
/** نزول الطلقة بالجاذبية بعد مسافة d (بلا مقاومة هوا) — للمنظار وتصويب الآليين */
export const dropAt = (v, d) => 0.5 * GRAV * (d / v) ** 2;
/** الطاقة ترجّع دم بهدوء (حسب مستواها) */
export const enRegen = (en) => (en <= 0 ? 0 : en > 90 ? 0.5 : en > 60 ? 0.4 : en > 20 ? 0.3 : 0.2);
/** يصلح هالعلاج هسه؟ */
export function healOK(p, id) {
  const H = HEALS[id]; if (!H || !(p.heals[id] > 0)) return false;
  if (H.en) return p.en < 100;
  if (H.to) return p.hp < H.to;
  return p.hp < H.cap;
}
/** العلاج بضغطة: ياخذ الأنسب لدمك */
export function bestHeal(p) {
  const miss = 100 - p.hp;
  const order = miss > 60 ? ['med', 'kit', 'band', 'pill', 'drink'] : miss > 25 ? ['kit', 'band', 'med', 'pill', 'drink'] : miss > 0 ? ['band', 'kit', 'drink', 'pill', 'med'] : ['drink', 'pill'];
  for (const id of order) if (healOK(p, id)) return id;
  return null;
}
export function applyHeal(p, id) {
  const H = HEALS[id]; p.heals[id]--; if (!p.heals[id]) delete p.heals[id];
  if (H.en) p.en = Math.min(100, p.en + H.en);
  else if (H.to) p.hp = Math.max(p.hp, H.to);
  else p.hp = Math.min(H.cap, p.hp + H.add);
}

/** 🎒 عدّة البداية: سلاحين رئيسيين + مسدس، كل واحد بمنظاره، ورصاصهم، وعلاج البداية، ودرع مستوى 1 */
export function makeKit(prim = ['m416', 'kar']) {
  const guns = [...prim.slice(0, 2), 'pistol'].map((id) => ({ id, mag: GUNS[id].mag, scope: GUNS[id].scope }));
  const ammo = {}; for (const g of guns) { const a = GUNS[g.id].ammo; ammo[a] = (ammo[a] || 0) + AMMO[a].start; }
  return { guns, ammo, heals: { ...START_HEALS }, helm: { l: 1, d: ARMOR.helm[1] }, vest: { l: 1, d: ARMOR.vest[1] } };
}

// ================================================================ 🧍 شكل الجسم (للإصابة): راس كرة، والجسم والأطراف كبسولات
/** أقرب مسافة بين قطعتين (للكبسولة): يرجّع [مربع المسافة، s على الطلقة 0..1] */
function segSeg(px, py, pz, ux, uy, uz, qx, qy, qz, vx, vy, vz) {
  const wx = px - qx, wy = py - qy, wz = pz - qz, a = ux * ux + uy * uy + uz * uz, b = ux * vx + uy * vy + uz * vz, c = vx * vx + vy * vy + vz * vz, d = ux * wx + uy * wy + uz * wz, e = vx * wx + vy * wy + vz * wz;
  const den = a * c - b * b; let s = den > 1e-9 ? clamp((b * e - c * d) / den, 0, 1) : 0, t = c > 1e-9 ? (b * s + e) / c : 0;
  if (t < 0) { t = 0; s = a > 1e-9 ? clamp(-d / a, 0, 1) : 0; } else if (t > 1) { t = 1; s = a > 1e-9 ? clamp((b - d) / a, 0, 1) : 0; }
  const dx = wx + ux * s - vx * t, dy = wy + uy * s - vy * t, dz = wz + uz * s - vz * t; return [dx * dx + dy * dy + dz * dz, s];
}
/** الطلقة (o + u·s، s∈0..1، طولها L) ضد كرة: s عند الدخول أو -1 */
export function segSphere(ox, oy, oz, ux, uy, uz, cx, cy, cz, r) {
  const fx = ox - cx, fy = oy - cy, fz = oz - cz, a = ux * ux + uy * uy + uz * uz, b = fx * ux + fy * uy + fz * uz, c = fx * fx + fy * fy + fz * fz - r * r, disc = b * b - a * c;
  if (disc < 0 || a < 1e-12) return -1; const s = (-b - Math.sqrt(disc)) / a; return s >= 0 && s <= 1 ? s : c < 0 ? 0 : -1;
}
function segCap(ox, oy, oz, ux, uy, uz, L, ax, ay, az, bx, by, bz, r) {
  const [d2, s] = segSeg(ox, oy, oz, ux, uy, uz, ax, ay, az, bx - ax, by - ay, bz - az); if (d2 >= r * r) return -1;
  return Math.max(0, s - Math.sqrt(r * r - d2) / Math.max(L, 1e-6));
}
/**
 * يفحص الطلقة ضد جسم لاعب. q: {x,y,z,face,pose,mode,seat?}. يرجّع { s, region } (أقرب جزء) أو null.
 * الواگف 1.72 م، المنحني 1.15، المنبطح والواگع على الگاع، والسايق/الراكب نصّه الفوگاني بس.
 */
export function hitBody(q, ox, oy, oz, ux, uy, uz, L) {
  let best = -1, reg = null; const T = (s, r) => { if (s >= 0 && (best < 0 || s < best)) { best = s; reg = r; } };
  const x = q.x, y = q.y, z = q.z, pose = q.mode === 'down' ? 'prone' : q.mode === 'drive' || q.mode === 'ride' ? 'sit' : q.pose || 'stand';
  if (pose === 'prone') {
    const fx = Math.cos(q.face || 0), fz = Math.sin(q.face || 0);
    T(segSphere(ox, oy, oz, ux, uy, uz, x + fx * 0.78, y + 0.26, z + fz * 0.78, 0.14), 'head');
    T(segCap(ox, oy, oz, ux, uy, uz, L, x - fx * 0.05, y + 0.22, z - fz * 0.05, x + fx * 0.42, y + 0.24, z + fz * 0.42, 0.21), 'body');
    T(segCap(ox, oy, oz, ux, uy, uz, L, x - fx * 0.95, y + 0.14, z - fz * 0.95, x - fx * 0.1, y + 0.17, z - fz * 0.1, 0.16), 'limb');
  } else if (pose === 'sit') {
    const gy = q.seatY != null ? q.seatY : y;
    T(segSphere(ox, oy, oz, ux, uy, uz, x, gy + 0.98, z, 0.14), 'head');
    T(segCap(ox, oy, oz, ux, uy, uz, L, x, gy + 0.3, z, x, gy + 0.62, z, 0.24), 'body'); // (غطاء الكبسولة يوگف تحت الراس: الراسية تبقى راسية)
  } else {
    const cr = pose === 'crouch', lean = (q.lean || 0) * 0.32, lx = -Math.sin(q.face || 0) * lean, lz = Math.cos(q.face || 0) * lean;
    // الواگف 1.72 م: راس (مركزه 1.6)، جسم (كبسولة 0.95–1.27، غطاها يوگف تحت الراس)، رجلين (0.1–0.9)؛ والمنحني أوطى
    T(segSphere(ox, oy, oz, ux, uy, uz, x + lx, y + (cr ? 1.08 : 1.6), z + lz, 0.135), 'head');
    T(segCap(ox, oy, oz, ux, uy, uz, L, x + lx * 0.4, y + (cr ? 0.56 : 0.95), z + lz * 0.4, x + lx * 0.8, y + (cr ? 0.78 : 1.27), z + lz * 0.8, 0.24), 'body');
    T(segCap(ox, oy, oz, ux, uy, uz, L, x, y + 0.1, z, x, y + (cr ? 0.54 : 0.9), z, 0.18), 'limb');
  }
  return best >= 0 ? { s: best, region: reg } : null;
}
/** مركز كل جزء (لتصويب الآليين): [x, y, z] */
export function partCenter(q, region) {
  const pose = q.mode === 'down' ? 'prone' : q.mode === 'drive' || q.mode === 'ride' ? 'sit' : q.pose || 'stand';
  if (pose === 'prone') { const fx = Math.cos(q.face || 0), fz = Math.sin(q.face || 0), o = region === 'head' ? 0.78 : region === 'body' ? 0.2 : -0.5; return [q.x + fx * o, q.y + (region === 'limb' ? 0.15 : 0.24), q.z + fz * o]; }
  if (pose === 'sit') { const gy = q.seatY != null ? q.seatY : q.y; return [q.x, gy + (region === 'head' ? 0.98 : 0.48), q.z]; }
  const cr = pose === 'crouch'; return [q.x, q.y + (region === 'head' ? (cr ? 1.08 : 1.6) : region === 'body' ? (cr ? 0.68 : 1.12) : cr ? 0.35 : 0.5), q.z];
}
/** الطلقة ضد صندوق دوّار (حيطان، أثاث، سيارة): s عند الدخول أو -1. b: {x,z,c,s,hw,hd,y0,y1} */
export function segBox(ox, oy, oz, ux, uy, uz, b) {
  const rx = ox - b.x, rz = oz - b.z, lu = rx * b.c + rz * b.s, lv = -rx * b.s + rz * b.c, du = ux * b.c + uz * b.s, dv = -ux * b.s + uz * b.c;
  let t0 = 0, t1 = 1;
  for (const [o, d, lo, hi] of [[lu, du, -b.hw, b.hw], [lv, dv, -b.hd, b.hd], [oy, uy, b.y0, b.y1]]) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return -1; continue; }
    let a = (lo - o) / d, c = (hi - o) / d; if (a > c) { const tt = a; a = c; c = tt; }
    if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return -1;
  }
  return t0;
}
/** الطلقة ضد أسطوانة واكفة (جذع شجرة، صخرة، عمود): s أو -1 */
export function segCyl(ox, oy, oz, ux, uy, uz, cx, cz, r, y0, y1) {
  const fx = ox - cx, fz = oz - cz, a = ux * ux + uz * uz, b = fx * ux + fz * uz, c = fx * fx + fz * fz - r * r;
  let s; if (c <= 0) s = 0; else { if (a < 1e-12) return -1; const disc = b * b - a * c; if (disc < 0) return -1; s = (-b - Math.sqrt(disc)) / a; if (s < 0 || s > 1) return -1; }
  const y = oy + uy * s; return y >= y0 && y <= y1 ? s : -1;
}

// ================================================================ 🚗 المركبات
/** البجي (موجود)، البيكب، الستوتة، المشحوف، والزورق — الدم، الركّاب، السرعة للآلي، والقياس (للإصابة والدعس) */
export const VEH = {
  buggy: { id: 'buggy', name: 'البجي', icon: '🏎️', hp: 1000, seats: 2, vBot: 16.5, L: 3.4, W: 1.7, H: 1.1, land: true, noise: 80 },
  pickup: { id: 'pickup', name: 'البيكب', icon: '🛻', hp: 1600, seats: 4, vBot: 14.5, L: 5.0, W: 1.9, H: 1.35, land: true, noise: 80 },
  tuk: { id: 'tuk', name: 'الستوتة', icon: '🛺', hp: 650, seats: 2, vBot: 11, L: 2.9, W: 1.3, H: 1.2, land: true, noise: 60 },
  mash: { id: 'mash', name: 'المشحوف', icon: '🛶', hp: 380, seats: 2, vMax: 4.6, L: 4.6, W: 0.9, H: 0.5, water: true, noise: 0 },
  boat: { id: 'boat', name: 'الزورق', icon: '🚤', hp: 850, seats: 4, vMax: 17, L: 5.2, W: 1.9, H: 0.8, water: true, noise: 120 },
};
/** الدعس: الضرر حسب السرعة — فوك 50 كم/س يوگّع */
export function runOverDmg(v) { const kmh = Math.abs(v) * 3.6; if (kmh < 9) return 0; if (kmh > 50) return 150; return (kmh - 8) * 2.1; }
