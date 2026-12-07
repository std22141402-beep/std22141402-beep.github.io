/**
 * ⚔️ «سباق أبو جاسم» — جولة تنافسية لـ 100 لاعب (اللاعب + 99 آلي) على نفس الجزيرة
 *
 * الحلقة: ساحة السماء (انتظار) ← القفز ← الجمع والصيد ← 🎆 الشعلات (من الدقيقة 16) ← ⛰️ الرسو على القمة (36:00) ← النهاية (20:00)
 * - العقد: 6 أغراض للكل. الأسطوري 3 قطع بس ⇒ بس 3 فرق تگدر تكمّل وترجع للسما.
 * - الصراع بلا سلاح: شريط توازن، وگعة تطيّح نص الأغراض بكيس، إنعاش، و3 وگعات ⇒ ترجع لساحة السماء وتنط من جديد بعد 40 ث.
 * - الشعلة: الجزيرة تجاوب شعلة وحدة بالمرة (الأقرب أول) ← سلّة ← أول 8 ث من الصعود الحبل مفتوح للكل ← على 25 م الحبل يطرد اللي فريقه ناقص.
 * - منو يصعد: يقرره اللعب نفسه — القاعدة بس إن اللي بالشعاع وياهم العقد كامل. الآليين: اللي شايل قطع يصعد، وقسم من الفرق كلهم يصعدون (طبعهم).
 * - الطلب الخاص، العاصفة (العجاجة)، النقاط والفلوس حسب المساهمة، والإعلانات بلا أسماء.
 *
 * كل شي هنا حتمي (seed) حتى الفحوصات تعيد نفس الجولة.
 */
import { makeContract, spawnContract, byId as ORD, TIERS, CATALOG } from './orders.js';
import { toWorld } from './houses.js';

const BEAM_R = 3.4; // نص قطر الشعاع على الأرض
export const MT = {
  ZBL: [6, 9, 12], // 🧺 الزبيل: سعته من قطع العقد (3 مستويات — الأكبر تلگاه بالدواليب والصناديق)
  LOBBY: 60, JUMP_END: 150, FLARES: 960, DOCK: 2160, END: 2400, // ⏱️ جولة 40 دقيقة: ~13 دقيقة جمع قبل الشعلات (والأغراض متفرّقة)، ورسو القمة بالدقيقة 36
  BAL: 100, REGEN: 10, REGEN_DELAY: 3.5, DOWN: 6, REVIVE: 3, OUT: 40, KNOCKS: 3,
  HIT: 18, HIT_CD: 0.7, HIT_R: 2.4,
  WAIT: 45, LOWER: 9, LIFT: 16, GRAB: 8, KICK_H: 25,
  POT: [10000, 6000, 3500], FLOOR: 0.1, AFK: 180,
  PTS: [1, 3, 6, 10],
  SPECIAL_AT: [1080, 1380], SPECIAL_DUR: 240, SPECIAL_PRIZE: 1000,
  // 🔒 سد الثغرات (الدراسة: قسم «الثغرات»)
  WAIT_MAX: 60, FLARE_CD: 90, // (2) الجزيرة ما تنحجز أكثر من دقيقة، والشعلة الفاشلة تنتظر دقيقة ونص
  GUARD_R: 9, GUARD_KICK: 5, // (6) الحرس يطلّع اللي عقده ناقص بعد 5 ث
  END_GRACE: 20, // (7) اللي بنص الشعاع يلحگ يوصل (الصعود 16 ث + هامش)
  OUT_STEPS: [40, 60, 90, 120], FREE_OUT_END: 1800, // (8) الرجعة تطول، وتوگف بالدقيقة 30
  BEAM_CLEAR: 300, // (5) محد ينزل بالمظلة ضمن 300 م من شعاع شغّال
  AFK_DROP: 120, // (9) الغائب تطيح أغراضه
  LOST_BAG: 60, // (10) الكيس الضايع يرجع لمنطقته
  STEAL: [1, 2], // (11) أخذ الكيس: فريقك ثانية، الغريب ثانيتين
  LAND_PROT: 5, // (14) حماية الهبوط
  CAR_HIT_V: 3, // (1) السايق ينضرب إذا السيارة شبه واكفة
};
/** أدوات الصراع (تنلگى بصناديق 🧰 بالجزيرة، كل لاعب يشيل 3) */
export const TOOLS = {
  stick: { icon: '🪵', name: 'عصا', dmg: 30, range: 2.6, cd: 0.6 },
  sling: { icon: '🎯', name: 'مقلاع', dmg: 18, range: 26, cd: 1.6 },
  net: { icon: '🕸️', name: 'شبكة', root: 3, range: 9, cd: 1, uses: 1 },
  smoke: { icon: '🌫️', name: 'عجاجة يدوية', dur: 10, r: 9, cd: 1, uses: 1 },
  trap: { icon: '🪤', name: 'فخ', root: 2.5, cd: 1, uses: 1 },
  scope: { icon: '🔭', name: 'منظار', dur: 8, r: 420, cd: 20 },
  shield: { icon: '🛡️', name: 'درع خشبي', block: 0.5, slow: 0.1 },
};
export const TOOL_IDS = Object.keys(TOOLS);
const NAMES = ['أبو حيدر', 'سجاد', 'مرتضى', 'زهراء', 'علي', 'نور', 'حسين', 'مريم', 'كرار', 'فاطمة', 'منتظر', 'رقية', 'عباس', 'زينب', 'مصطفى', 'هدى', 'حمودي', 'سارة', 'يوسف', 'آية', 'أحمد', 'رسل', 'محمد', 'تبارك', 'حسن', 'غدير', 'جعفر', 'بنين', 'ليث', 'دعاء', 'ذو الفقار', 'إسراء', 'أمير', 'شهد', 'باقر', 'نبأ', 'سيف', 'ملاك', 'عمار', 'رحاب', 'قاسم', 'دانية', 'وسام', 'تقى', 'صادق', 'هبة', 'ياسر', 'نرجس', 'جواد', 'بتول'];
const SKINS = ['green', 'orange', 'ninja', 'alien', 'explorer', 'ghost', 'king', 'rainbow'];
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * 🧭 قاعدة الوصول (محلية): المكان ينوصل مشي إذا منه نگدر نطلع لمسافة 54 م بخطوات ما يزيد ميلها عن 1.0
 * (نفس حد الماشي بلا جزمة) — يعني مو رف محبوس بين جروف. المستوي الواضح ينحسب فوراً بلا بحث.
 */
export function makeReach(G) {
  const STEP = 3, RMAX = 54, N = Math.ceil(RMAX / STEP) + 1, W = 2 * N + 1;
  const seen = new Uint8Array(W * W), hs = new Float32Array(W * W), q = new Int32Array(W * W);
  return function reachable(x, z) {
    const y0 = G.H(x, z); let flat = G.slope(x, z) < 0.3;
    if (flat) for (let k = 0; k < 8 && flat; k++) { const a = k * Math.PI / 4; if (Math.abs(G.H(x + Math.cos(a) * 6, z + Math.sin(a) * 6) - y0) > 3) flat = false; }
    if (flat) return true;
    seen.fill(0); let h = 0, t = 0; const c0 = N * W + N; seen[c0] = 1; hs[c0] = y0; q[t++] = c0;
    while (h < t) { const c = q[h++], ci = c % W - N, cj = Math.floor(c / W) - N;
      if (Math.hypot(ci, cj) * STEP >= RMAX - STEP) return true;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = ci + di, nj = cj + dj; if (Math.abs(ni) > N || Math.abs(nj) > N) continue; const nc = (nj + N) * W + (ni + N); if (seen[nc]) continue;
        const ny = Math.max(G.H(x + ni * STEP, z + nj * STEP), G.SEA - 0.9); if (Math.abs(ny - hs[c]) > STEP * 1.0) continue; seen[nc] = 1; hs[nc] = ny; q[t++] = nc; } }
    return false;
  };
}

export function createMatch(G, sim) {
  if (!G.reachable) G.reachable = makeReach(G);
  const S = sim.S, SKY = G.SKY, M = G.M;
  let ev = [];
  const emit = (e) => ev.push(e);
  const ann = (icon, text, kind = 'info') => emit(['mAnn', icon, text, kind]);
  let X = null; // الجولة الحالية

  // ================================================================ البداية
  function start(o = {}) {
    const seed = (o.seed != null ? o.seed : (Math.random() * 4294967295)) >>> 0, R = rng(seed);
    const size = o.mode === 'duo' ? 2 : o.mode === 'squad' ? 4 : 1, nT = Math.floor(100 / size);
    const c0 = [3000, 3600, 4400, 0].reduce((cc, k) => cc || makeContract(o.day || seed, G.I.zones, { ...(o.live || {}), compact: k || undefined }), null); // عقد الجولة: متفرّق بس ينگطع بـ 20 دقيقة
    // جولة 40 دقيقة: العادي 2–3، النادر 2، الملحمي والأسطوري قطعة — يحتاج بحث وتخطيط، بس يلحگ بالوقت
    const c = { ...c0, orders: c0.orders.map((q) => ({ ...q, need: ORD[q.id].tier === 0 ? 3 : ORD[q.id].tier === 1 ? 2 : 1 })) };
    // الندرة تحدد الكمية بالجزيرة: العادي يكفي ~10 فرق، النادر ~6، الملحمي 5 قطع، الأسطوري 3 قطع بس
    // الوفرة: العادي يكفي كل الفرق تقريباً، النادر ~نصهم، الملحمي 5 قطع، الأسطوري 3 بس ⇒ الصراع على الأندر
    const nT0 = Math.floor(100 / size), copies = (ord, need) => (ord.tier === 3 ? 3 : ord.tier === 2 ? Math.min(14, Math.ceil(nT0 * 0.5)) : need * Math.min(26, nT0)); // الأسطوري وحده النادر الحقيقي (3 قطع = 3 فايزين)
    const items = spawnContract(G, c, seed, copies, 0.85, null, 9, false, (x, z) => G.reachable(x, z) && !G.houseAt(x, z, 1.5)); // متفرّقة بكل مناطق الطلب: يحتاج بحث وتخطيط // بقلب المنطقة الأساسية لكل طلب (بؤر صراع، والعقد يبقى متقارب)
    // 🧰 صناديق أدوات متفرّقة
    const crates = []; { const RR = rng(seed ^ 0x5bd1); for (let k = 0; k < 140 && crates.length < 90; k++) { const x = (RR() - 0.5) * (G.HALF * 1.7), z = (RR() - 0.5) * (G.HALF * 1.7), y = G.H(x, z); if (y - G.SEA < 0.6 || G.water(x, z, y + 0.05) || G.slope(x, z) > 0.6 || G.I.reserved(x, z) || G.houseAt(x, z, 1.5)) continue; { const [cx2, cz2] = G.collide(x, z, 0.9); if (Math.hypot(cx2 - x, cz2 - z) > 0.01) continue; const vc = G.vegCell(Math.floor(x / G.VC), Math.floor(z / G.VC)); if (vc.colls.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1.1)) continue; } /* ما يتداخل ويّا شجرة أو بناية */ { const zb = RR(); crates.push({ x, y, z, tool: TOOL_IDS[Math.floor(RR() * TOOL_IDS.length)], taken: false, zbl: zb < 0.08 ? (zb < 0.02 ? 3 : 2) : 0 }); } } }
    { // 🏠 البيوت: الأبواب (قسم مسدود، والبوابة أغلب الأحيان مفتوحة)، ودولاب أو صندوق بيه عدّة (30%) — تفتّشه وانت جوّه الغرفة
      const RH = rng(seed ^ 0x40d5);
      for (const st of G.I.sites) { if (!st.layout) continue; const L = st.layout, c = Math.cos(st.rot || 0), sn = Math.sin(st.rot || 0);
        for (const d of L.doors) d.open = d.noLeaf || RH() < (d.win ? 0.7 : d.kep ? 0.5 : d.gate ? 0.7 : 0.4); // (الكبنك أغلبه مفتوح؛ كبنك الدكان نص بنص)
        for (const b of L.boxes) { if (b.part !== 'cupboard' && b.part !== 'chest') continue; const cel = b.y0 < -1; if (RH() > (cel ? 1 : b.y0 > 1.5 ? 0.6 : 0.3)) continue; // صندوق المنارة فوك: أغلب الأحيان بيه؛ صندوق السرداب: دايماً
          const rm = L.rooms.find((r) => Math.abs(b.u - r.u) < r.w / 2 + 0.2 && Math.abs(b.v - r.v) < r.d / 2 + 0.2) || { u: 0, v: 0 };
          let u = b.u, v = b.v; if (b.w < b.d) u += Math.sign(rm.u - b.u || 1) * (b.w / 2 + 0.55); else v += Math.sign(rm.v - b.v || 1) * (b.d / 2 + 0.55);
          crates.push({ x: st.x + u * c - v * sn, y: st.y + b.y0, z: st.z + u * sn + v * c, tool: TOOL_IDS[Math.floor(RH() * TOOL_IDS.length)], taken: false, house: b.part, high: b.y0 > 1.5 || cel, cellar: cel, zbl: (() => { const z = RH(); return cel ? (z < 0.5 ? 3 : 0) : z < 0.2 ? (z < 0.05 ? 3 : 2) : 0; })() }); } } } // 🕳️ صندوق السرداب: نص المرات زبيل كبير (12)، والآلي ما يعرف بيه
    // 🛻 30 بكب بالمناطق الحيوية (البكب الأول = سيارة الكراج الفيزيائية)
    const cars = []; { const RR = rng(seed ^ 0xca75), hubs0 = ['fajr', 'village', 'mudhif', 'huts', 'light', 'groves', 'safari', 'fort', 'wheat', 'bay', 'plateau', 'lake', 'pearl', 'oaks', 'thyme', 'valley', 'falls', 'marsh', 'kohl', 'shadows'];
      const hubs = [...c.orders.flatMap((q) => ORD[q.id].zones), ...hubs0]; // بكبات أكثر يم مناطق العقد
      const gc = sim.car; cars.push({ i: 0, x: gc.home.x, z: gc.home.z, yaw: gc.home.yaw, y: G.H(gc.home.x, gc.home.z), v: 0, driver: -1, linked: true });
      for (let k = 0; cars.length < 30 && k < 400; k++) { const z = G.I.zones.find((q) => q.id === hubs[k % hubs.length]); if (!z) continue; const a = RR() * 6.28, r = 30 + RR() * Math.min(160, z.r * 0.4), x = z.x + Math.cos(a) * r, zz = z.z + Math.sin(a) * r, y = G.H(x, zz);
        if (y - G.SEA < 0.8 || G.water(x, zz, y + 0.05) || G.slope(x, zz) > 0.22 || G.I.reserved(x, zz) || cars.some((c) => Math.hypot(c.x - x, c.z - zz) < 60)) continue;
        cars.push({ i: cars.length, x, z: zz, yaw: RR() * 6.28, y, v: 0, driver: -1, linked: false }); } }
    sim.parkCar(cars[0].x, cars[0].z, cars[0].yaw);
    const P = [];
    const teams = [];
    for (let t = 0; t < nT; t++) teams.push({ i: t, members: [], won: 0, flare: null, ride: R() < 0.4 ? 'all' : 'carrier', bonus: 0, color: `hsl(${Math.round((t * 137.5) % 360)},70%,55%)` });
    teams[0].ride = 'carrier';
    for (let i = 0; i < nT * size; i++) {
      const t = Math.floor(i / size), bot = i !== 0;
      const sp = SKY.spawn, a = R() * Math.PI * 2, rr = 14 + R() * 50;
      const p = { i, team: t, bot, name: bot ? NAMES[i % NAMES.length] + (i >= NAMES.length ? ' ' + (Math.floor(i / NAMES.length) + 1) : '') : 'إنت', skin: SKINS[Math.floor(R() * SKINS.length)],
        mode: 'sky', lx: bot ? Math.cos(a) * rr : sp.x, lz: bot ? Math.sin(a) * rr : sp.z, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, face: R() * 6.28, speed: 0, air: false,
        bal: MT.BAL, hitT: 99, knocks: 0, downT: 0, outT: 0, rootT: 0, bag: {}, pts: 0, lastAct: 0, tools: [], tool: 0, cd: 0, chan: null, rider: false,
        skill: 0.45 + R() * 0.55, aggro: 0.15 + R() * 0.6, jumpAt: MT.LOBBY + 4 + R() * 70, ai: { st: 'sky', t: 0, think: R() * 0.5, wp: null }, stats: { picks: 0, steals: 0, knocks: 0, revives: 0, carried: 0 } };
      P.push(p); teams[t].members.push(i);
    }
    X = { seed, R, mode: o.mode || 'solo', size, t: 0, c, items, crates, cars, bags: [], P, teams, winners: [], flares: [], basket: null, dock: false,
      night: !!o.night, weather: o.weather || 'clear', storm: { x: M.x + (R() - 0.5) * 300, z: M.z + (R() - 0.5) * 300, r: 9999 }, special: null, specialAt: lerp(MT.SPECIAL_AT[0], MT.SPECIAL_AT[1], R()),
      smokes: [], traps: [], pings: [], over: false, result: null, phase: 'lobby', said: {}, legendKnown: new Set() };
    // نخلي محاكاة العالم تعرف: عقد الجولة يحل محل عقد اليوم
    S.contract = { day: 0, c, items, got: Object.fromEntries(c.orders.map((q) => [q.id, 0])), delivered: false, pay: { base: 0, bonus: 0, total: MT.POT[0] }, match: true };
    S.flare = null; SKY.live.on = false; S.match = api; S.chan = null; S.track = null; if (G.wetState) G.wetState.wet = X.weather === 'rain';
    sim.enterSky(); if (sim.setTools) sim.setTools({ ...(S.tools || {}), rope: true, boots: true }); // بالسباق: حبل التسلّق والجزمة للكل (الجبل يتصعد من كل الجهات)
    emit(['mStart', X.mode, X.size, nT]);
    ann('⚔️', `سباق أبو جاسم بدا! ${nT} ${X.size === 1 ? 'لاعب' : 'فريق'} — اقرا العقد 📜، والقفز ينفتح بعد دقيقة`, 'gold');
    return X;
  }

  // ================================================================ أدوات مساعدة
  const team = (p) => X.teams[p.team];
  const need = () => X.c.orders;
  const teamHave = (t, onlyRiders = false) => { const o = {}; for (const q of need()) o[q.id] = 0; for (const i of X.teams[t].members) { const p = X.P[i]; if (onlyRiders && !p.rider) continue; if (p.mode === 'out') continue; for (const k in p.bag) if (k in o) o[k] += p.bag[k]; } return o; };
  const teamComplete = (t, onlyRiders = false) => { const h = teamHave(t, onlyRiders); return need().every((q) => h[q.id] >= q.need); };
  const bagCount = (p) => Object.values(p.bag).reduce((a, b) => a + b, 0);
  const cap = (p) => MT.ZBL[Math.max(0, Math.min(2, (p.zbl || 1) - 1))], space = (p) => Math.max(0, cap(p) - bagCount(p));
  const carrierOf = (t) => { let best = null, bv = -1; for (const i of X.teams[t].members) { const p = X.P[i]; if (p.mode === 'out' || p.mode === 'won') continue; const v = Object.entries(p.bag).reduce((s, [k, n]) => s + (ORD[k] ? TIERS[ORD[k].tier].unit * n : 0), 0) + (p.bot ? 0 : 0.5); if (v > bv) { bv = v; best = p; } } return best; };
  const ground = (p) => p.mode === 'walk' || p.mode === 'down';
  /** 🌾 مختبي بالحشيش الطويل (واكف أو يمشي بهدوء): ما ينشاف إلا من قريب */
  const hid = (q, d) => d > 6.5 && (q.speed || 0) < 3.8 && G.tallGrassAt && G.tallGrassAt(q.x, q.z) > 0.5;
  const enemies = (p) => X.P.filter((q) => q.team !== p.team && ground(q) && q.mode !== 'down');
  const phaseOf = (t) => (t < MT.LOBBY ? 'lobby' : t < MT.JUMP_END ? 'jump' : t < MT.FLARES ? 'collect' : t < MT.DOCK ? 'flares' : t < MT.END ? 'dock' : 'end');
  const PHASE_NAME = { lobby: '☁️ ساحة السماء', jump: '🪂 القفز', collect: '🔎 الجمع والصيد', flares: '🎆 الشعلات', dock: '⛰️ الرسو على القمة', end: '🏁 النهاية' };
  /** 💬 رسائل الزملاء الآليين (لفريق اللاعب بس، مو كثير) */
  function chat(p, text) { if (!p.bot || p.team !== 0 || X.t - (p.chatT || -99) < 6) return; p.chatT = X.t; emit(['mChat', p.i, text]); }
  /** 📍 علامات الفريق: غرض / عدو / تعالوا / احموني — الزملاء الآليين يستجيبون */
  const PING = { item: ['🎒', 'جاي آخذه!'], enemy: ['⚠️', 'شفته! جاي أساعدك'], come: ['📣', 'جاي! 🏃'], guard: ['🛡️', 'دا أحميك!'] };
  function ping(kind) {
    if (!X || !PING[kind]) return false; const p = X.P[0], fx = p.x + Math.cos(p.face) * (kind === 'enemy' || kind === 'item' ? 12 : 0), fz = p.z + Math.sin(p.face) * (kind === 'enemy' || kind === 'item' ? 12 : 0);
    X.pings = X.pings.filter((q) => X.t - q.t < 20); X.pings.push({ kind, icon: PING[kind][0], x: fx, z: fz, y: G.H(fx, fz), t: X.t });
    for (const i of X.teams[0].members) { const q = X.P[i]; if (!q.bot || q.mode === 'out' || q.mode === 'won') continue; q.ai.order = { kind, x: fx, z: fz, until: X.t + (kind === 'guard' || kind === 'come' ? 45 : 20) }; q.chatT = -99; chat(q, PING[kind][1]); }
    emit(['mPing', kind]); return true;
  }
  function addPts(p, n, why) { p.pts += n; if (!p.bot && n > 0) emit(['mPts', n, why]); }
  function act(p) { p.lastAct = X.t; }

  /** مزامنة اللاعب (المحاكاة تمشي البطل) */
  function syncPlayer() {
    const p = X.P[0], h = S.hero; if (!h) return;
    p.pose = h.mode === 'walk' ? h.pose || 'stand' : 'stand'; p.lean = h.mode === 'walk' ? h.lean || 0 : 0;
    const m = h.mode;
    const old = p.mode;
    const mm = m === 'sky' ? 'sky' : m === 'skyfall' ? 'fall' : m === 'glide' ? 'glide' : m === 'basket' ? 'rope' : m === 'drive' || m === 'getin' || m === 'getout' ? 'drive' : 'walk';
    if (p.mode === 'out' && p.rejumpOK && m !== 'sky') { p.mode = mm; p.rejumpOK = false; p.outT = 0; } // نط من جديد بعد الطرد
    else if (p.mode === 'down' || p.mode === 'out' || p.mode === 'won') { /* يقررها match */ }
    else p.mode = mm;
    if ((old === 'fall' || old === 'glide') && p.mode === 'walk') p.landT = MT.LAND_PROT; // (14) حماية الهبوط
    p.x = h.x; p.y = h.y; p.z = h.z; p.vx = h.vx || 0; p.vz = h.vz || 0; p.face = h.face; p.speed = h.speed || 0; p.lx = h.lx; p.lz = h.lz;
    if (p.speed > 0.6 || old !== p.mode || (S.inputT != null && S.t - S.inputT < 1)) act(p); // يتحرك، أو يلمس الشاشة (يباوع، يدوّر)
  }

  // ================================================================ الأغراض والأكياس
  function addToBag(p, id, n = 1) { p.bag[id] = (p.bag[id] || 0) + n; }
  /** التقاط غرض عقد (اللاعب عبر التفتيش بالمحاكاة، والآلي هنا) */
  function pickItem(p, it) {
    if (it.taken || space(p) <= 0) return false; it.taken = true; addToBag(p, it.order); p.stats.picks++; addPts(p, MT.PTS[it.tier], 'pick'); act(p);
    chat(p, `لگيت ${ORD[it.order].icon}!`);
    if (it.tier === 3) ann('🟡', `${ORD[it.order].icon} قطعة أسطورية انلگت! (${countLegendLeft()} باقية بالجزيرة)`, 'gold');
    afterBagChange(p); return true;
  }
  const countLegendLeft = () => X.items.filter((it) => it.tier === 3 && !it.taken).length;
  /** وگعة: يطيح نص الأغراض (الأندر أول) بكيس عالأرض */
  function dropBag(p, all = false) {
    const list = []; for (const [k, n] of Object.entries(p.bag)) for (let j = 0; j < n; j++) list.push(k);
    if (!list.length) return null;
    for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(X.R() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; } // نص الأغراض عشوائي (مو الأندر أول — أعدل)
    const nDrop = all ? list.length : Math.max(1, Math.floor(list.length / 3)), out = {}; // الوگعة: ثلث الأغراض (غرض واحد على الأقل)، والطرد: كلها
    for (const k of list.slice(0, nDrop)) { out[k] = (out[k] || 0) + 1; p.bag[k]--; if (!p.bag[k]) delete p.bag[k]; }
    const gy = G.H(p.x, p.z); const b = { x: p.x + (X.R() - 0.5), z: p.z + (X.R() - 0.5), y: Math.max(gy, G.SEA), items: out, from: p.team, t: X.t };
    X.bags.push(b);
    if (Object.keys(out).some((k) => ORD[k].tier === 3)) ann('⚡', `${Object.keys(out).filter((k) => ORD[k].tier === 3).map((k) => ORD[k].icon).join('')} قطعة أسطورية طاحت بالگاع!`, 'red');
    afterBagChange(p); return b;
  }
  function takeBag(p, b) {
    const i = X.bags.indexOf(b); if (i < 0 || space(p) <= 0) return false;
    let legend = false, room = space(p); const taken = {};
    for (const [k, n0] of Object.entries(b.items).sort((x, y) => ORD[y[0]].tier - ORD[x[0]].tier)) { if (room <= 0) break; const n = Math.min(n0, room); room -= n; taken[k] = n; b.items[k] -= n; if (!b.items[k]) delete b.items[k]; } // 🧺 قد ما يوسع زبيلك (الأندر أول)
    if (!Object.keys(b.items).length) X.bags.splice(i, 1);
    for (const [k, n] of Object.entries(taken)) { addToBag(p, k, n); const pt = MT.PTS[ORD[k].tier] * n; if (b.from !== p.team) { addPts(p, Math.round(pt * 1.5), 'steal'); p.stats.steals += n; } if (ORD[k].tier === 3 && b.from !== p.team) legend = true; }
    if (legend) ann('⚡', 'قطعة أسطورية غيّرت إيد!', 'red');
    if (p.bot && b.from !== p.team) p.ai.calmUntil = X.t + 25;
    act(p); afterBagChange(p); return true;
  }
  /** يعطي كل أغراضه لزميل (الحامل) */
  function give(from, to) {
    if (!from || !to || from.team !== to.team || from === to) return false; let n = 0, room = space(to);
    for (const [k, c] of Object.entries(from.bag).sort((x, y) => ORD[y[0]].tier - ORD[x[0]].tier)) { if (room <= 0) break; const m = Math.min(c, room); room -= m; addToBag(to, k, m); n += m; from.bag[k] -= m; if (!from.bag[k]) delete from.bag[k]; } // 🧺 قد ما يوسع زبيله
    if (n) { emit(['mGive', from.i, to.i, n]); afterBagChange(to); } return n > 0;
  }
  function afterBagChange(p) {
    const t = X.teams[p.team];
    if (!t.won && !t.fullSaid && teamComplete(p.team)) { t.fullSaid = true; ann('📦', 'فريق جمع عقد أبو جاسم كامل! (منو؟ محد يدري…)', 'gold'); if (p.team === 0) emit(['mFull']); }
    if (t.fullSaid && !teamComplete(p.team)) t.fullSaid = false;
    // واجهة اللوحة: عدّاد فريق اللاعب
    if (p.team === 0) { const h = teamHave(0); for (const k in S.contract.got) S.contract.got[k] = Math.min(h[k] || 0, need().find((q) => q.id === k).need); }
  }

  // ================================================================ 🤼 الصراع
  /** سرعة سيارة السايق (الآلي من بكبه، واللاعب من البكي الفيزيائي) */
  const carSpeed = (b) => (b.bot ? (X.cars[b.car] ? Math.abs(X.cars[b.car].v) : 0) : Math.abs((sim.car && sim.car.vf) || S.hero.speed || 0));
  /** (13) خط النظر: الأرض والجذوع والبنايات تسد الضربة (للإنسان والآلي) */
  const LEGACY = (o) => o.y0 == null, HOUSEP = (o) => o.y0 != null;
  function los(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 3.2 && Math.abs(b.y - a.y) < 1.5) return true; // الضرب بالإيد/العصا: قريب، ما يحتاج فحص (إلا إذا واحد فوك الثاني: سقف/سرداب)
    const ya = a.y + EYE[a.pose || 'stand'], yb = b.y + BODY[b.pose || 'stand'], n = Math.ceil(d / 1.2);
    if (a.lean) { const L = a.lean * 0.5; a = { x: a.x - Math.sin(a.face) * L, z: a.z + Math.cos(a.face) * L, y: a.y }; return los2(a, b, ya, yb); } // ↔️ الميلان: تطلّ من ورا الساتر
    return los2(a, b, ya, yb);
  }
  const EYE = { stand: 1.3, crouch: 0.85, prone: 0.3 }, BODY = { stand: 1.1, crouch: 0.75, prone: 0.25 };
  function los2(a, b, ya, yb) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), n = Math.ceil(d / 1.2);
    for (let k = 1; k < n; k++) { const t = k / n, x = a.x + dx * t, z = a.z + dz * t, y = ya + (yb - ya) * t;
      if (G.H(x, z) > y - 0.2) return false;
      { const [cx, cz] = G.collide(x, z, 0.05, LEGACY); if (Math.hypot(cx - x, cz - z) > 0.01 && G.H(x, z) + 2.5 > y) return false; }
    }
    // 🏠 حيطان البيت والأبواب رقيقة (10–30 سم): نفحصها بخطوة 8 سم بس بالمقطع اللي يعبر بيت — الشباك والباب المفتوح يبيّنون
    const m = Math.ceil(d / 0.08);
    for (let k = 1; k < m; k++) { const t = k / m, x = a.x + dx * t, z = a.z + dz * t; if (!G.houseAt(x, z, 0.3)) { k += 5; continue; } const y = ya + (yb - ya) * t;
      const [cx, cz] = G.collide(x, z, 0.03, HOUSEP, y - 0.1, 0.2); if (Math.hypot(cx - x, cz - z) > 0.005) return false;
      if (G.platBlock(x, z, ya + (yb - ya) * (k - 1) / m, y)) return false; } // 🧱 السطح وأرضية الغرفة (سقف السرداب) يسدّون النظر
    return true;
  }
  const landSafe = (p) => (p.landT || 0) > 0; // (14) نازل هسه: محمي وما يضرب
  function hit(a, b, dmg, kind = 'hit') {
    if (!b || b.mode !== 'walk' && b.mode !== 'rope' && b.mode !== 'drive') return false;
    if (b.mode === 'drive' && carSpeed(b) > MT.CAR_HIT_V) return false; // (1) السايق ينضرب إذا السيارة واكفة أو بطيئة
    if (landSafe(b) || (a && landSafe(a))) return false;
    if (kind === 'hit' && a && Math.abs(a.y - b.y) > 2.2) return false; // ما توصل بإيدك لواحد فوك نخلة أو سطح
    { const B = X.basket; if (B && (B.st === 'wait' || B.st === 'lower') && D(b, B) < MT.GUARD_R && Math.abs(b.y - B.gy) < 4) { if (!a.bot || !b.bot) emit(['mGuarded', a.i, b.i]); return false; } } // 🛡️ حرس أبو جاسم: يم الشعاع ممنوع الضرب (والناقص ينطرد بعد 5 ث)
    const shield = b.tools.includes('shield') ? TOOLS.shield.block : 0;
    b.bal -= dmg * (1 - shield); b.hitT = 0; b.lastHitBy = a.i; act(a);
    emit(['mHit', a.i, b.i, kind, Math.round(b.bal)]);
    if (b.bal <= 0) knock(b, a);
    if (b.i === 0 && S.hero.mode === 'palm') sim.palmDrop(true); // 🌴 انضربت فوك النخلة: تنزلق
    return true;
  }
  function knock(b, a) {
    if (b.mode === 'drive') ejectDriver(b); // (1) السايق الموگوع يطيح من السيارة
    b.bal = 0; b.knocks++; b.chan = null; if (a) { a.stats.knocks++; const car = carrierOf(a.team); if (car && car !== a && D(car, b) < 25) addPts(a, 2, 'defend'); }
    if (b.mode === 'rope') { // من الحبل: يطيح بالمظلة، وأغراضه تطيح تحته
      b.rider = false; dropBag(b, true); setMode(b, 'glide'); emit(['mRopeFall', b.i]); return;
    }
    const bag = dropBag(b);
    if (b.knocks >= MT.KNOCKS) { if (bagCount(b)) dropBag(b, true); setMode(b, 'out'); b.outs = (b.outs || 0) + 1; b.outT = outDelay(b); emit(['mOut', b.i, a ? a.i : -1]);
      if (!b.bot) ann('☁️', isFinite(b.outT) ? `وگعت 3 مرات… رجعت لساحة السماء. تنط من جديد بعد ${b.outT} ثانية` : 'وگعت 3 مرات… وفات وقت الرجعة (الدقيقة 30). تفرّج على جماعتك ☁️', 'red'); return; }
    setMode(b, 'down'); b.downT = MT.DOWN; emit(['mDown', b.i, a ? a.i : -1, !!bag]); chat(b, 'وگعت! گوموني 😵');
  }
  /** (11) اللاعب ياخذ الكيس: يوگف يمّه ثانية (فريقه) أو ثانيتين (غريب)؛ الحركة أو الضربة تلغيه */
  function humanChan(p, dt) {
    const ch = p.chan; if (!ch || ch.kind !== 'bag') return; const h = S.hero;
    if (!X.bags.includes(ch.b) || p.mode !== 'walk' || h.air || D(p, ch.b) > 2.8 || (h.speed || 0) > 1.2) { p.chan = null; emit(['chanStop']); return; }
    ch.t += dt; if (ch.t >= ch.dur) { p.chan = null; takeBag(p, ch.b); }
  }
  /** (8) وقت الرجعة يطول ويّا كل طردة (40، 60، 90، 120 ث)، وبعد الدقيقة 30 ماكو رجعة مجانية */
  function outDelay(b) { if (X.t >= MT.FREE_OUT_END) return Infinity; const s = MT.OUT_STEPS; return s[Math.min(s.length - 1, (b.outs || 1) - 1)]; }
  /** ينزّل السايق من سيارته (وگعة، أو دخل حرس الشعاع بالسيارة) */
  function ejectDriver(p) {
    if (p.bot) { const c = X.cars[p.car]; if (c) { c.driver = -1; c.v = 0; const s = Math.sin(c.yaw), co = Math.cos(c.yaw); p.x = c.x - s * 1.6; p.z = c.z + co * 1.6; p.y = G.H(p.x, p.z); emit(['mCarOut', p.i, c.i]); } p.car = -1; p.mode = 'walk'; if (p.ai) p.ai.carTo = null; return; }
    if (sim.kickOut) sim.kickOut(); p.mode = 'walk';
  }
  function setMode(p, m) {
    p.mode = m;
    if (!p.bot) { const h = S.hero; if (m === 'down') { h.mode = 'down'; h.vx = h.vz = 0; } else if (m === 'walk' && h.mode === 'down') { h.mode = 'walk'; } else if (m === 'out') { sim.enterSky(); p.mode = 'out'; } else if (m === 'glide') { Object.assign(h, { mode: 'glide', skyGlide: true, chute: 0.3, air: true, vy: -2 }); } }
  }
  /** ضربة (عصا/إيد): أقرب عدو گدّامك */
  function attack(p, toolId = null) {
    if (p.cd > 0 || (p.mode !== 'walk' && p.mode !== 'rope') || p.rootT > 0 || landSafe(p) || (p.chan && p.chan.kind === 'bag')) return false; // (11) وهو ياخذ الكيس ما يضرب
    const T = toolId ? TOOLS[toolId] : null, range = T && T.range ? T.range : MT.HIT_R, dmg = T && T.dmg ? T.dmg : MT.HIT;
    let best = null, bd = 1e9;
    for (const q of X.P) {
      const qDrive = q.mode === 'drive' && carSpeed(q) <= MT.CAR_HIT_V; // (1) السايق بسيارة واكفة ينضرب
      if (q.team === p.team || (q.mode !== 'walk' && q.mode !== 'rope' && !qDrive)) continue; if ((p.mode === 'rope') !== (q.mode === 'rope')) continue;
      if (landSafe(q) || (p.mode !== 'rope' && !los(p, q))) continue; // (14) و(13)
      const d = Math.hypot(q.x - p.x, q.z - p.z, (q.y - p.y) * 0.6); if (d > range) continue;
      const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(q.z - p.z, q.x - p.x) - p.face), Math.cos(Math.atan2(q.z - p.z, q.x - p.x) - p.face)));
      if (ang > (range > 5 ? (p.bot ? 0.45 : 0.6) : (p.bot ? 1.1 : 1.5)) && d > 1.2) continue; if (d < bd) { bd = d; best = q; }
    }
    p.cd = T && T.cd ? T.cd : MT.HIT_CD;
    emit(['mSwing', p.i, toolId || 'hand']);
    if (!best) return false;
    if (best.chan) best.chan = null;
    return hit(p, best, dmg * (p.bot ? lerp(0.75, 1, p.skill) : 1), toolId || 'hand');
  }
  /** أداة (غير الضرب) */
  function useTool(p) {
    const id = p.tools[p.tool]; if (!id) return false; const T = TOOLS[id]; if (p.cd > 0 || p.mode !== 'walk') return false;
    let ok = false;
    if (id === 'stick' || id === 'sling') ok = attack(p, id) || true;
    else if (id === 'net') { const t = nearestEnemy(p, T.range, true); if (t) { t.rootT = T.root; t.chan = null; emit(['mNet', p.i, t.i]); ok = true; } else ok = false; }
    else if (id === 'smoke') { X.smokes.push({ x: p.x + Math.cos(p.face) * 3, z: p.z + Math.sin(p.face) * 3, y: p.y, t: T.dur }); emit(['mSmoke', p.i]); ok = true; }
    else if (id === 'trap') { X.traps.push({ x: p.x - Math.cos(p.face) * 1.5, z: p.z - Math.sin(p.face) * 1.5, y: p.y, team: p.team, by: p.i }); emit(['mTrap', p.i]); ok = true; }
    else if (id === 'scope') { p.scopeT = T.dur; emit(['mScope', p.i]); ok = true; }
    else if (id === 'shield') { emit(['mShield', p.i]); ok = false; }
    if (ok) { p.cd = T.cd || 1; act(p); if (T.uses) { p.tools.splice(p.tool, 1); p.tool = 0; } }
    return ok;
  }
  function nearestEnemy(p, r, front = false) { let best = null, bd = r; for (const q of X.P) { if (q.team === p.team || q.mode !== 'walk') continue; const d = D(p, q); if (d > bd || (q.hidden && d > 6)) continue; if (front) { const a = Math.atan2(q.z - p.z, q.x - p.x) - p.face; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.7) continue; } if (landSafe(q) || !los(p, q)) continue; bd = d; best = q; } return best; }
  function inSmoke(x, z) { return X.smokes.some((s) => Math.hypot(s.x - x, s.z - z) < TOOLS.smoke.r); }

  // ================================================================ 🎆 الشعلات والسلّة
  function fire(p) {
    const t = X.teams[p.team];
    if (X.t < MT.FLARES) { if (!p.bot) emit(['mLocked', Math.ceil(MT.FLARES - X.t)]); return false; }
    if (t.won || t.flare || !teamComplete(p.team) || p.mode !== 'walk') return false;
    if (X.dock) { if (!p.bot) emit(['mDockHint']); return false; }
    if (X.t < (t.flareCD || 0)) { if (!p.bot) emit(['mFlareCD', Math.ceil(t.flareCD - X.t)]); return false; } // (2) بعد شعلة فاشلة: دقيقة ونص
    const spot = flareSpot(p.x, p.z); if (!spot) { if (!p.bot) emit(['mFlareBad']); return false; } // (4) لازم أرض مستوية ينوصلها
    const f = { team: p.team, x: spot.x, z: spot.z, gy: G.H(spot.x, spot.z), t: X.t, by: p.i };
    X.flares.push(f); t.flare = f; act(p); chat(p, 'أطلقت الشعلة 🎆 تعالوا يمّي!');
    emit(['mFlare', p.team, f.x, f.z]); ann('🎆', 'شعلة ذهبية انطلقت! الجزيرة العايمة راح تجاوبها…', 'gold');
    return true;
  }
  /** (4) مكان الشعلة: أرض يابسة مستوية (مو ماي ولا جرف)، أقرب وحدة ضمن 30 م، وإلا ترفض */
  function flatOK(x, z) {
    const y = G.H(x, z); if (y - G.SEA < 0.4 || G.water(x, z, y + 0.05)) return false;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, qx = x + Math.cos(a) * BEAM_R, qz = z + Math.sin(a) * BEAM_R, qy = G.H(qx, qz); if (Math.abs(qy - y) > 1.2 || G.water(qx, qz, qy + 0.05)) return false; }
    const [cx, cz] = G.collide(x, z, BEAM_R * 0.6); return Math.hypot(cx - x, cz - z) < 0.01;
  }
  function flareSpot(x, z) {
    if (flatOK(x, z)) return { x, z };
    for (let r = 3; r <= 30; r += 3) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + r, qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r; if (flatOK(qx, qz)) return { x: qx, z: qz }; }
    return null;
  }
  function hoverYAt(x, z) { let m = G.SEA; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) m = Math.max(m, G.H(x + i * 42, z + j * 42)); return m + SKY.BOTTOM + 230; }
  /** الجزيرة: تجاوب الشعلة الأقرب، أو ترسي عالقمة بالختام، أو ترجع لمسارها */
  function stepIsland(dt) {
    const L = SKY.live; if (!L.on) { const p = SKY.pos(S.t); Object.assign(L, { on: true, x: p.x, z: p.z, y: p.y, vx: p.vx, vz: p.vz, vy: 0 }); }
    let B = X.basket;
    if (!B) {
      if (X.dock) { B = X.basket = { st: 'coming', x: M.x + Math.cos(0.9) * 6, z: M.z + Math.sin(0.9) * 6, gy: M.HS, hoverY: M.HS + SKY.BOTTOM + 34, by: 0, t: 0, team: -1, dock: true, riders: [] }; B.v = clamp(Math.hypot(L.x - B.x, L.z - B.z) / 60, 8, 40) + 3; emit(['mDock']); ann('⛰️', 'الجزيرة العايمة راح ترسي على قمة السحاب! آخر سلّة هناك', 'gold'); }
      else if (X.flares.length) { X.flares.sort((a, b) => a.t - b.t); /* (3) الأول بالشعلة هو الأول بالدور */ const f = X.flares.shift(); B = X.basket = { st: 'coming', x: f.x, z: f.z, gy: f.gy, hoverY: hoverYAt(f.x, f.z), by: 0, t: 0, team: f.team, riders: [] }; B.v = clamp(Math.hypot(L.x - B.x, L.z - B.z) / 60, 8, 40) + 3; emit(['mComing', f.team]); }
    }
    const busy = !!B && B.st !== 'retract';
    const home = SKY.pos(S.t), tx = busy ? B.x : home.x, tz = busy ? B.z : home.z;
    const dx = tx - L.x, dz = tz - L.z, d = Math.hypot(dx, dz) || 1e-6, v = Math.min(busy ? B.v : 14, d * 0.5), k = 1 - Math.exp(-dt * 1.2);
    L.vx += ((dx / d) * v - L.vx) * k; L.vz += ((dz / d) * v - L.vz) * k; L.x += L.vx * dt; L.z += L.vz * dt;
    const wy = busy ? (d < 2200 ? B.hoverY : SKY.Y) : SKY.Y, dy = wy - L.y; L.vy += (clamp(dy * 0.45, -50, 26) - L.vy) * (1 - Math.exp(-dt * 1.2)); L.y += L.vy * dt;
    // نخلي رسم السلّة (viewSky) يقرا نفس الشكل
    S.flare = B ? { st: B.st === 'coming' ? 'coming' : B.st, x: B.x, z: B.z, gy: B.gy, by: B.by, t: B.t } : null;
    if (!B) return;
    B.t += dt; const top = L.y - SKY.BOTTOM;
    if (B.st === 'coming') { if (d < 14 && Math.abs(L.y - B.hoverY) < 6) { B.st = 'lower'; B.t = 0; B.by = top; emit(['mBasketDown', B.team]); } return; }
    if (B.st === 'lower') { B.by = lerp(top, B.gy, smooth(0, MT.LOWER, B.t)); if (B.t >= MT.LOWER) { B.st = 'wait'; B.t = 0; B.by = B.gy; emit(['mBasketLand', B.team]); } return; }
    if (!B.dock && B.team >= 0 && (B.st === 'coming' || B.st === 'wait' || B.st === 'lower')) { // فريق الشعلة خسر أغراضه: تنلغي (والشعلة ترجعله لمن يكمّل)
      if (!teamComplete(B.team)) { B.lost = (B.lost || 0) + dt; if (B.lost > 25) { const T = X.teams[B.team]; T.flare = null; T.flareCD = X.t + MT.FLARE_CD; for (const p of X.P) if (p.rider) release(p); emit(['mFlareLost', B.team]); if (B.st === 'coming') { X.basket = null; } else { B.st = 'retract'; B.t = 0; } return; } } else B.lost = 0;
    }
    if ((B.st === 'wait' || (B.st === 'lift' && B.t < MT.GRAB)) && !B.kicked) for (const p of X.P) if (!p.rider && p.mode === 'walk' && D(p, B) < BEAM_R && Math.abs(p.y - B.gy) < 3) board(p); // ✨ الشعاع يسحب اللي يوكف بيه (بلا زر)
    if (B.st === 'wait' || B.st === 'lower') guardZone(B, dt);
    if (B.st === 'wait') {
      B.by = B.gy;
      const riders = X.P.filter((p) => p.rider);
      const near60 = (t) => { const o = {}; for (const q of need()) o[q.id] = 0; for (const i of X.teams[t].members) { const m = X.P[i]; if (m.mode === 'out' || !(m.rider || (m.mode !== 'glide' && m.mode !== 'fall' && D(m, B) < 60))) continue; for (const k in m.bag) if (k in o) o[k] += m.bag[k]; } return need().every((q) => o[q.id] >= q.need); };
      const ready = riders.length && riders.some((p) => near60(p.team));
      const enRoute = !B.dock && B.team >= 0 && X.teams[B.team].members.some((i) => { const q = X.P[i]; return !q.rider && bagCount(q) && (q.mode === 'walk' || q.mode === 'drive' || q.mode === 'down') && D(q, B) < 1500 && D(q, B) > 60; });
      if ((ready && B.t > (B.readyT = B.readyT || B.t) + 3 && !(enRoute && !teamComplete(B.team, true) && B.t < 120)) || (!B.dock && B.t > (enRoute ? MT.WAIT_MAX : MT.WAIT))) {
        for (const p of riders) if (D(p, B) > 5) release(p);
        // الجماعة اللي يحمون الحامل (60 م) يناولونه أغراضهم وقت الصعود — هو بس يصعد، أو يصعدون وياه حسب اختيارهم
        for (const rd of X.P.filter((q) => q.rider)) for (const i of X.teams[rd.team].members) { const m = X.P[i]; if (m !== rd && !m.rider && m.mode !== 'out' && D(m, B) < 60 && bagCount(m)) give(m, rd); }
        if (!B.dock && !X.P.some((p) => p.rider && teamComplete(p.team, true))) for (const p of X.P) if (p.rider) release(p); // ماكو عقد كامل بالسلّة: ما تصعد على الفاضي
        if (!X.P.some((p) => p.rider)) { B.st = 'retract'; B.t = 0; const t = X.teams[B.team]; if (t && !t.won) { t.flare = null; t.flareCD = X.t + MT.FLARE_CD; } emit(['mBasketGone', B.team]); return; }
        const rd = X.P.filter((p) => p.rider); B.st = 'lift'; B.t = 0; B.kicked = false; emit(['mLift', rd.map((p) => p.i)]);
        for (const p of rd) { setRope(p, true); }
      }
      if (B.st === 'wait') holdRiders(B, B.gy, dt);
      return;
    }
    if (B.st === 'lift') {
      { const u = clamp(B.t / MT.LIFT, 0, 1); B.by = lerp(B.gy, top, u * u * (3 - 2 * u)); } // ✨ يرتفع بهدوء ويسرع بالنص ويهدّي قبل ما يدخل
      holdRiders(B, B.by, dt);
      if (!B.kicked && B.by - B.gy > MT.KICK_H) { // 🪢 الحبل يطرد اللي فريقه ناقص
        B.kicked = true; const ok = new Set(); for (const t of X.teams) if (teamComplete(t.i, true)) ok.add(t.i);
        for (const p of X.P) if (p.rider && !ok.has(p.team)) { p.rider = false; setMode(p, 'glide'); emit(['mKicked', p.i]); }
      }
      if (B.by >= top - 0.5) arriveTop(B);
      return;
    }
    if (B.st === 'retract') { B.by = lerp(B.gy, top, smooth(0, MT.LOWER, B.t)); if (B.t >= MT.LOWER) X.basket = null; }
  }
  /** (6) حرس أبو جاسم: اللي عقده ناقص ما يحتمي بالحرس أكثر من 5 ث — بعدها يندفع لبرّا. والسيارة ما تدخل الحرس (1) */
  function guardZone(B, dt) {
    for (const p of X.P) {
      if (p.rider || p.mode === 'out' || p.mode === 'won' || p.mode === 'sky') { p.guardT = 0; continue; }
      const d = D(p, B), inG = d < MT.GUARD_R && Math.abs(p.y - B.gy) < 4;
      if (inG && p.mode === 'drive') { ejectDriver(p); if (!p.bot) emit(['mGuardCar']); }
      if (!inG || (p.mode !== 'walk' && p.mode !== 'down') || p.team === B.team || teamComplete(p.team)) { p.guardT = 0; continue; }
      p.guardT = (p.guardT || 0) + dt;
      if (p.guardT >= MT.GUARD_KICK) {
        const a = d > 0.3 ? Math.atan2(p.z - B.z, p.x - B.x) : X.R() * 6.28, r = MT.GUARD_R + 2.5, nx = B.x + Math.cos(a) * r, nz = B.z + Math.sin(a) * r;
        p.x = nx; p.z = nz; p.y = G.H(nx, nz); p.guardT = 0; p.chan = null;
        if (!p.bot) { const h = S.hero; h.x = nx; h.z = nz; h.y = p.y; h.vx = h.vz = 0; emit(['mGuardKick']); }
      }
    }
  }
  function setRope(p, on) { p.rider = on; if (on) { p.mode = 'rope'; if (!p.bot) { S.hero.mode = 'basket'; S.hero.air = true; } } }
  /** الشعاع يفلت اللي ماسكه (ينزل على رجليه بهدوء) */
  function release(p) { p.rider = false; p.beamT = 0; if (p.mode === 'rope') { p.mode = 'walk'; if (!p.bot) Object.assign(S.hero, { mode: 'walk', air: true, vy: 0, vx: 0, vz: 0 }); } }
  /** ✨ اللي بالشعاع: ينسحبون للنص، يرتفعون شوية عن الأرض، ويدورون ببطء (base = مستوى الشعاع) */
  function holdRiders(B, base, dt) {
    const rd = X.P.filter((q) => q.rider), spin = X.t * 0.7;
    rd.forEach((p, k) => {
      p.beamT = (p.beamT || 0) + dt; const cap = smooth(0, 1.6, p.beamT); // أول ما يمسكك: ينسحب للنص خلال ثانية ونص
      const a = spin + (k / Math.max(1, rd.length)) * 6.2832, rr = rd.length > 1 ? 1.2 : 0, tx = B.x + Math.cos(a) * rr, tz = B.z + Math.sin(a) * rr, kk = 1 - Math.exp(-dt * 3.5 * (0.3 + cap));
      p.x += (tx - p.x) * kk; p.z += (tz - p.z) * kk; p.y = base + 0.25 + 1.0 * cap + Math.sin(X.t * 2.1 + k) * 0.15 * cap; p.face = spin * 0.8 + k;
      if (!p.bot) Object.assign(S.hero, { x: p.x, z: p.z, y: p.y, vx: 0, vy: 0, vz: 0, face: p.face });
    });
  }
  /** ☁️ وصلوا فوك: كل فريق كامل بالسلّة يفوز بترتيبه، والباقي ينزل */
  function arriveTop(B) {
    const riders = X.P.filter((p) => p.rider), byTeam = {};
    for (const p of riders) (byTeam[p.team] = byTeam[p.team] || []).push(p);
    for (const [t, list] of Object.entries(byTeam)) {
      const T = X.teams[+t];
      if (!T.won && teamComplete(+t, true) && X.winners.length < 3) {
        X.winners.push(+t); T.won = X.winners.length; T.wonAt = X.t; T.flare = null;
        // الحامل/الراكبين ياخذون نقاط التوصيل، والأغراض تنسلّم
        for (const p of list) { const v = Object.entries(p.bag).reduce((s, [k, n]) => s + MT.PTS[ORD[k].tier] * n, 0); addPts(p, Math.round(v * 0.5), 'deliver'); p.stats.carried += bagCount(p); }
        for (const i of T.members) { const p = X.P[i]; p.bag = {}; p.rider = false; p.mode = 'won'; if (!p.bot) { sim.enterSky(); } }
        emit(['mWin', +t, T.won, list.map((p) => p.i)]);
        ann('🏆', `${['أول', 'ثاني', 'ثالث'][T.won - 1]} فريق رجع للسما وسلّم لأبو جاسم! ${X.winners.length < 3 ? `باقي ${3 - X.winners.length}` : 'خلصت الأماكن'}`, 'gold');
      } else for (const p of list) { p.rider = false; setMode(p, 'glide'); }
    }
    X.basket = X.dock ? { ...B, st: 'lower', t: 0, by: SKY.live.y - SKY.BOTTOM, riders: [], readyT: 0 } : null;
    if (!X.dock) { B.st = 'retract'; }
    if (X.winners.length >= 3) finish('three');
  }
  /** ركوب السلّة (أي واحد قريب؛ أول 8 ث من الصعود الحبل مفتوح للكل — عراك) */
  function board(p) {
    const B = X.basket; if (!B || p.mode !== 'walk' || p.rootT > 0) return false;
    if (D(p, B) > 3.4 || Math.abs(p.y - B.by) > 3) return false;
    if ((B.st === 'wait' && (B.dock || p.team === B.team)) || (B.st === 'lift' && B.t < MT.GRAB && B.by - B.gy < 6)) { // بالانتظار: بس أصحاب الشعلة (وبالختام أي واحد)؛ وأول 8 ث من الصعود الحبل مفتوح للكل
      if (B.st === 'lift') { setRope(p, true); emit(['mGrab', p.i]); } else { setRope(p, true); if (!p.bot) emit(['mBoard']); } p.beamT = 0;
      act(p); return true;
    }
    return false;
  }

  // ================================================================ 🎯 الطلب الخاص
  const HELPERS = ['fajr', 'village', 'mudhif', 'light'];
  function stepSpecial(dt) {
    if (!X.special && X.t >= X.specialAt && !X.specialDone) {
      const pool = CATALOG.filter((o) => o.tier >= 1 && o.tier <= 2 && !X.c.orders.some((q) => q.id === o.id) && ['fish', 'shore', 'nest', 'dig'].includes(o.how));
      const o = pool[Math.floor(X.R() * pool.length)];
      const helpers = HELPERS.map((id) => G.I.zones.find((z) => z.id === id)).filter(Boolean).map((z) => { let x = z.x, zz = z.z; for (let k = 0; k < 30 && (G.H(x, zz) - G.SEA < 1 || G.I.reserved(x, zz)); k++) { x = z.x + (X.R() - 0.5) * 80; zz = z.z + (X.R() - 0.5) * 80; } return { id: z.id, name: z.name, x, z: zz, y: G.H(x, zz) }; });
      // 3 قطع، كل وحدة على بعد 150–450 م من بسطة (يلحگها اللي قريب بـ 3 دقايق)
      const nearZ = helpers.slice(0, 3).map((hp) => { const a = X.R() * 6.28, r = 150 + X.R() * 300; return { x: hp.x + Math.cos(a) * r, z: hp.z + Math.sin(a) * r, r: 120 }; });
      const items = spawnContract(G, { orders: [{ id: o.id, need: 1 }] }, X.seed ^ 0x77, () => 3, 1, nearZ, 22, false, (x, z) => G.reachable(x, z) && !G.houseAt(x, z, 1.5));
      X.special = { id: o.id, items, helpers, end: X.t + MT.SPECIAL_DUR, done: false };
      emit(['mSpecial', o.id]); ann('🎯', `طلب خاص من أبو جاسم: اللي يجيب ${o.icon} ${o.name} لأي بسطة من بسطاتي خلال ${MT.SPECIAL_DUR / 60} دقايق ياخذ ${MT.SPECIAL_PRIZE} فوگ الجائزة!`, 'gold');
    }
    const SP = X.special; if (!SP || SP.done) return;
    if (X.t > SP.end) { SP.done = true; X.specialDone = true; emit(['mSpecialEnd', -1]); ann('🎯', 'خلص وقت الطلب الخاص… محد لحگ', 'info'); X.special = null; return; }
    for (const p of X.P) {
      if (p.mode !== 'walk' || !(p.bag[SP.id] > 0)) continue;
      for (const hp of SP.helpers) if (Math.hypot(p.x - hp.x, p.z - hp.z) < 4) {
        p.bag[SP.id]--; if (!p.bag[SP.id]) delete p.bag[SP.id]; X.teams[p.team].bonus += MT.SPECIAL_PRIZE; addPts(p, 8, 'special'); SP.done = true; X.specialDone = true;
        emit(['mSpecialEnd', p.team, p.i]); ann('🎯', `فريق سلّم الطلب الخاص لبسطة ${hp.name}! +${MT.SPECIAL_PRIZE}`, 'gold'); X.special = null; return;
      }
    }
  }

  // ================================================================ 🌪️ العجاجة
  function stormR(t) {
    const st = [[0, 6500], [MT.FLARES, 6500], [1300, 3000], [1550, 3000], [1800, 1800], [1950, 1800], [2120, 900], [2250, 900], [2360, 360], [2400, 360]];
    for (let i = 1; i < st.length; i++) if (t <= st[i][0]) { const [t0, r0] = st[i - 1], [t1, r1] = st[i]; return lerp(r0, r1, smooth(t0, t1, t)); }
    return 360;
  }
  const outStorm = (p) => Math.hypot(p.x - X.storm.x, p.z - X.storm.z) > X.storm.r;

  // ================================================================ 🤖 الآليين
  const ZONE = (id) => G.I.zones.find((z) => z.id === id);
  function botThink(p) {
    const A = p.ai, T = X.teams[p.team];
    if (p.mode !== 'walk') return;
    if (A.wp && A.wp.detour && A.wp.t != null && X.t - A.wp.t < 2.6 && D(p, A.wp) > 1.5 && A.goal !== 'fight' && A.goal !== 'evade') return; // خلّيه يكمّل اللفّة حول الجرف
    // 📍 علامة من اللاعب (زميل)
    if (A.order && X.t < A.order.until && !T.won) { const O = A.order, me = X.P[0];
      if (O.kind === 'come') { A.goal = 'guard'; A.wp = { x: me.x + Math.cos(p.i) * 3, z: me.z + Math.sin(p.i) * 3 }; return; }
      if (O.kind === 'guard') { const e = X.P.find((q) => q.team !== p.team && q.mode === 'walk' && D(q, me) < 12); if (e) { A.goal = 'fight'; A.target = e.i; A.wp = { x: e.x, z: e.z }; A.fightT = 0; return; } A.goal = 'guard'; A.wp = { x: me.x + Math.cos(p.i * 2.1) * 5, z: me.z + Math.sin(p.i * 2.1) * 5 }; return; }
      if (O.kind === 'enemy') { const e = X.P.filter((q) => q.team !== p.team && q.mode === 'walk' && Math.hypot(q.x - O.x, q.z - O.z) < 30).sort((a, b) => D(p, a) - D(p, b))[0]; if (e) { A.goal = 'fight'; A.target = e.i; A.wp = { x: e.x, z: e.z }; A.fightT = 0; return; } A.goal = 'guard'; A.wp = { x: O.x, z: O.z }; return; }
      if (O.kind === 'item') { const it = X.items.find((q) => !q.taken && Math.hypot(q.x - O.x, q.z - O.z) < 30); const b = X.bags.find((q) => Math.hypot(q.x - O.x, q.z - O.z) < 30); if (it) { A.goal = 'item'; A.item = it; A.wp = { x: it.x, z: it.z }; return; } if (b) { A.goal = 'bag'; A.bag = b; A.wp = { x: b.x, z: b.z }; return; } A.order = null; } }
    // 0) فريقي أطلق شعلة: الكل يتجمّع يمّها (حتى بالعاصفة)، الحامل يثبت، والباقين يحرسون ويركبون حسب اختيار الفريق
    { const B0 = X.basket, mineB = B0 && B0.team === p.team && B0.st !== 'retract', F = T.flare;
      if ((F || mineB) && !T.won) {
        // كيس طاح منّا قريب: نرجّعه أول شي
        { let bb = null, bd = 60; for (const b of X.bags) { const d = D(p, b); if (d < bd && (b.from === p.team || Object.keys(b.items).some((k) => !teamComplete(p.team) && ORD[k]))) { bd = d; bb = b; } } if (bb && !teamComplete(p.team)) { A.goal = 'bag'; A.bag = bb; A.wp = { x: bb.x, z: bb.z }; return; } }
        // الحامل انضرب: يبتعد شوية عن الضارب (وبعدين يرجع)
        { const car1 = carrierOf(p.team); if (car1 === p && p.hitT < 2 && p.lastHitBy != null) { const q = X.P[p.lastHitBy]; if (q && D(p, q) < 6) { A.goal = 'evade'; A.wp = { x: p.x + (p.x - q.x) * 2.5, z: p.z + (p.z - q.z) * 2.5 }; return; } } }
        const fx = mineB ? B0.x : F.x, fz = mineB ? B0.z : F.z, car0 = carrierOf(p.team);
        if (mineB && (B0.st === 'wait' || (B0.st === 'lift' && B0.t < MT.GRAB)) && (car0 === p || bagCount(p) > 0 || T.ride === 'all' || !teamComplete(p.team, true))) { A.goal = 'basket'; A.wp = { x: B0.x, z: B0.z }; return; }
        if (car0 !== p && bagCount(p) && car0 && space(car0) > 0) { A.goal = 'give'; A.target = car0.i; A.wp = { x: car0.x, z: car0.z }; return; }
        const e = X.P.find((q) => q.team !== p.team && q.mode === 'walk' && car0 && D(q, car0) < 9);
        if (e && car0 !== p) { A.goal = 'fight'; A.target = e.i; A.wp = { x: e.x, z: e.z }; A.fightT = 0; return; }
        A.goal = car0 === p ? 'hold' : 'guard'; A.wp = car0 === p ? { x: fx, z: fz } : { x: fx + Math.cos(p.i * 1.7) * 6, z: fz + Math.sin(p.i * 1.7) * 6 }; return;
      } }
    // 2) سلّة قريبة: اركب إذا فريقي كامل (الحامل دائماً، والباقين حسب اختيار الفريق)، أو اتعلّگ وعارك إذا عدواني
    const B = X.basket;
    if (B && (B.st === 'wait' || (B.st === 'lift' && B.t < MT.GRAB)) && D(p, B) < 140) {
      const mine = teamComplete(p.team) && !T.won, car = carrierOf(p.team);
      const iRide = mine && (car === p || bagCount(p) > 0 || T.ride === 'all'); // 🧺 كل واحد شايل قطع عقد يصعد (الزبيل ما يوسع كلشي)
      if (iRide || (!mine && p.aggro > 0.6 && X.P.some((q) => q.rider && q.team !== p.team))) { A.goal = 'basket'; A.wp = { x: B.x, z: B.z }; return; }
      if (mine && T.ride === 'carrier' && !bagCount(p)) { A.goal = 'guard'; A.wp = { x: B.x + Math.cos(p.i) * 8, z: B.z + Math.sin(p.i) * 8 }; return; }
    }
    // 3) الختام: الحامل يطلع للقمة، وإذا كلهم يصعدون يطلعون وياه؛ والباقين يحرسونه بالطريق
    if (X.dock && teamComplete(p.team) && !T.won) { const car = carrierOf(p.team); if (car !== p && bagCount(p) && space(car) > 0 && D(p, car) < 2000) { A.goal = 'give'; A.target = car.i; A.wp = { x: car.x, z: car.z }; return; } if (car === p || bagCount(p) > 0 || T.ride === 'all') { A.goal = 'dock'; A.wp = { x: M.x + Math.cos(0.9) * 6, z: M.z + Math.sin(0.9) * 6 }; return; } A.goal = 'guard'; A.wp = { x: car.x + Math.cos(p.i) * 7, z: car.z + Math.sin(p.i) * 7 }; return; }
    // 4) فريقي كامل: اعطِ للحامل، والحامل يطلق شعلة؛ والباقين يحرسونه
    if (teamComplete(p.team) && !T.won) {
      const car = carrierOf(p.team);
      if (car !== p && bagCount(p) && space(car) > 0) { A.goal = 'give'; A.target = car.i; A.wp = { x: car.x, z: car.z }; return; }
      if (car !== p && bagCount(p)) { A.goal = 'guard'; A.wp = { x: car.x + Math.cos(p.i * 1.7) * 5, z: car.z + Math.sin(p.i * 1.7) * 5 }; return; } // زبيل الحامل مليان: أمشي وياه وأصعد وياه

      if (car === p) {
        // الحامل يطلق الشعلة أول ما ينفتح وقتها (إلا إذا عدو لازگ بيه 15 م: يبتعد أول)، والزملاء يتجمّعون يمّها
        const spread = T.members.some((i) => i !== p.i && bagCount(X.P[i]) && D(X.P[i], p) > 350 && X.P[i].mode !== 'out');
        if (!spread) T.waitSince = null; else if (T.waitSince == null) T.waitSince = X.t;
        if (spread && X.t - T.waitSince < 150 && !T.flare) { // زملائي بعاد وبيهم أغراض: نلتقي بالنص قبل الشعلة (وهمّه جايين يمّي) — بحدود دقيقتين ونص
          const f = T.members.map((i) => X.P[i]).filter((q) => q !== p && bagCount(q) && q.mode !== 'out').sort((a, b) => D(p, b) - D(p, a))[0];
          if (f && D(p, f) > 120) { A.goal = 'meet'; A.wp = { x: (p.x + f.x) / 2, z: (p.z + f.z) / 2 }; return; }
          A.goal = 'hold'; A.wp = null; return; }
        const solo = need().every((q) => (p.bag[q.id] || 0) >= q.need), gathered = solo || T.members.every((i) => i === p.i || !bagCount(X.P[i]) || X.P[i].mode === 'out' || D(X.P[i], p) < 60);
        if (gathered) T.gatherSince = null;
        if (!gathered && !T.flare && X.t - (T.gatherSince || (T.gatherSince = X.t)) < 120) { A.goal = 'hold'; A.wp = null; return; } // الشعلة بعد ما الأغراض كلها تتجمّع بإيدي (أو قريبة)، حتى الطردة ما تخرّبها
        if (X.t >= MT.FLARES && !T.flare && !X.dock) { const e = enemies(p).filter((q) => D(p, q) < 15).sort((a, b) => D(p, a) - D(p, b))[0]; if (!e || p.hitT > 6) { fire(p); A.goal = 'hold'; A.wp = null; return; } A.goal = 'evade'; A.wp = { x: p.x + (p.x - e.x) * 3, z: p.z + (p.z - e.z) * 3 }; return; }
        A.goal = 'hold'; A.wp = T.flare ? { x: T.flare.x, z: T.flare.z } : null; return;
      }
      A.goal = 'guard'; A.wp = { x: car.x + Math.cos(p.i * 1.7) * 7, z: car.z + Math.sin(p.i * 1.7) * 7 }; return;
    }
    // 1) العاصفة
    const busyRare = ((A.goal === 'item' || A.goal === 'bag') && ((A.item && !A.item.taken && D(p, A.item) < 700) || (A.bag && X.bags.includes(A.bag)))) || (A.goal === 'search' && A.wp && D(p, A.wp) < 900 && X.t < MT.DOCK + 60) || (p.mode === 'drive');
    if (outStorm(p) && !busyRare && Math.hypot(p.x - X.storm.x, p.z - X.storm.z) > X.storm.r + 60) { A.goal = 'storm'; A.wp = { x: X.storm.x + (X.R() - 0.5) * X.storm.r * 0.5, z: X.storm.z + (X.R() - 0.5) * X.storm.r * 0.5 }; return; }
    // 5) فريقي مو كامل، بس عندي أغراض وزميلي الحامل قريب: أعطيه (نجمع عند الحامل)
    const car = carrierOf(p.team);
    if (car && car !== p && bagCount(p) >= 2 && space(car) > 0 && D(p, car) < 60) { A.goal = 'give'; A.target = car.i; A.wp = { x: car.x, z: car.z }; return; }
    // 5ج) بيدي قطعة أسطورية والحامل غيري: أوصلها إله (أغلى شي بالعقد، ما نخليه يتمشى وحده)
    if (car && car !== p && D(p, car) < 2600 && X.t > MT.JUMP_END + 60 && Object.keys(p.bag).some((k) => ORD[k].tier === 3) && space(car) > 0) { A.goal = 'give'; A.target = car.i; A.wp = { x: car.x, z: car.z }; return; }
    // 🎯 الطلب الخاص: إذا عندي القطعة وصّلها لأقرب بسطة، وإذا قريبة مني (350 م) روح خذها
    const SP = X.special;
    if (SP && !SP.done) {
      if (p.bag[SP.id]) { const hp = SP.helpers.reduce((a, b) => (D(p, a) < D(p, b) ? a : b)); A.goal = 'special'; A.wp = { x: hp.x, z: hp.z }; return; }
      let si = null, sd = 350 * (0.5 + p.aggro); for (const it of SP.items) { if (it.taken) continue; const d = D(p, it); if (d < sd) { sd = d; si = it; } }
      if (si) { A.goal = 'spec'; A.item = si; A.wp = { x: si.x, z: si.z }; return; }
    }
    // 5أ) توازني واطي: انسحب من العراك
    if (p.bal < 40 && p.hitT < 4 && p.lastHitBy != null) { const q = X.P[p.lastHitBy]; if (q) { A.goal = 'evade'; A.wp = { x: p.x + (p.x - q.x) * 3, z: p.z + (p.z - q.z) * 3 }; return; } }
    // 5ب) فريقي قريب يكمّل (ناقصه غرض واحد): الحامل يتجنّب الأعداء
    if (car === p && bagCount(p) >= 3) { const e = enemies(p).filter((q) => D(p, q) < 30).sort((a, b) => D(p, a) - D(p, b))[0]; if (e && p.hitT > 2) { A.goal = 'evade'; A.wp = { x: p.x + (p.x - e.x) * 3, z: p.z + (p.z - e.z) * 3 }; return; } }
    // 6) سرقة: عدو قريب شايل أغراض نحتاجها
    const have = teamHave(p.team), needIds = new Set(need().filter((q) => have[q.id] < q.need).map((q) => q.id));
    const sense = (X.night ? 0.7 : 1) * (X.weather === 'fog' && p.y > M.HS - 200 ? 0.6 : 1);
    if (p.aggro > 0.3) {
      let tgt = null, td = 22 * sense * (0.6 + p.aggro);
      for (const q of X.P) { if (q.team === p.team || q.mode !== 'walk' || inSmoke(q.x, q.z)) continue; const d = D(p, q); if (d > (q.noiseT > 0 ? Math.max(td, 30) : td) || (q.hidden && d > 6)) continue; /* 🌾 منحني/منبطح بالحشيش أو القصب ما ينشاف (إلا إذا ركض بالقصب: صوته) */ const prize = Object.keys(q.bag).filter((k) => needIds.has(k)).reduce((m, k) => Math.max(m, ORD[k].tier + 1), 0); const revenge = p.lastHitBy === q.i && p.hitT < 6; if (!revenge && (prize < 3 || (prize < 4 && p.aggro < 0.45) || X.t < (A.calmUntil || 0))) continue; if (q.sneak && d > 7) continue; if (hid(q, d)) continue; td = d; tgt = q; }
      if (tgt) { A.goal = 'fight'; A.target = tgt.i; A.wp = { x: tgt.x, z: tgt.z }; return; }
    }
    // 6ب) 🧺 زبيلي مليان: أعطي زميل بزبيله مكان (القريب)، أو أدوّر زبيل أكبر قريب، وإلا أحرس الحامل
    if (space(p) <= 0) { const mate = T.members.map((i) => X.P[i]).filter((q) => q !== p && q.mode === 'walk' && space(q) > 0 && D(p, q) < 900).sort((a, b) => D(p, a) - D(p, b))[0];
      const zc = X.crates.filter((c) => !c.taken && !c.high && c.zbl > (p.zbl || 1) && D(p, c) < 150).sort((a, b) => D(p, a) - D(p, b))[0];
      if (zc) { A.goal = 'crate'; A.crate = zc; A.wp = { x: zc.x, z: zc.z }; return; }
      if (mate) { A.goal = 'give'; A.target = mate.i; A.wp = { x: mate.x, z: mate.z }; return; } }
    // 7) كيس بالگاع بيه شي نحتاجه
    { let bb = null, bd = 60 * sense; for (const b of X.bags) { const d = D(p, b); if (A.ban && A.ban.get(b) > X.t) continue; if (d < bd && Object.keys(b.items).some((k) => needIds.has(k))) { bd = d; bb = b; } } if (bb) { A.goal = 'bag'; A.bag = bb; A.wp = { x: bb.x, z: bb.z }; return; } }
    // 8) غرض نحتاجه وأشوفه (قريب، أو يلمع من بعيد)
    { let bi = null, bd = 1e9; for (const it of X.items) { if (it.taken || !needIds.has(it.order) || (A.ban && A.ban.get(it) > X.t)) continue; const d = D(p, it), see = [36, 48, 70, 120][it.tier] * sense * lerp(0.8, 1.2, p.skill) * (1 + smooth(300, 720, X.t) * 0.5); /* التلميحات تدق ويّا الوقت */ if (d < see && d < bd) { bd = d; bi = it; } } if (bi) { A.goal = 'item'; A.item = bi; A.wp = { x: bi.x, z: bi.z }; return; } }
    // 8ب) طلب ماكو منه شي بالجزيرة (انلگى كله): الحل الوحيد السرقة — دوّر على حامليه (الكيس على ظهرهم يبين من 120 م)
    { const gone = [...needIds].filter((id) => !X.items.some((it) => it.order === id && !it.taken) && !X.bags.some((b) => b.items[id]));
      const goneNL = gone.filter((id) => ORD[id].tier < 3);
      const nearDone = needIds.size <= gone.length + 1; // الصيد يستاهل بس إذا فريقي قريب يكمّل
      if (X.marks && X.marks.length && gone.length && nearDone && p.aggro > 0.25) { let bm = null, bd = 1500; for (const m of X.marks) { if (m.team === p.team) continue; const q = X.P[m.i]; if (!gone.some((id) => q.bag[id])) continue; const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < bd) { bd = d; bm = m; } } if (bm) { A.goal = 'hunt'; A.target = bm.i; A.wp = { x: bm.x, z: bm.z }; return; } }
      if (A.goal === 'hunt' && A.wp && D(p, A.wp) > 25 && X.t - (A.huntT || X.t) < 60) return;
      if ((goneNL.length && (nearDone || p.aggro > 0.7)) || (gone.length && (nearDone || p.aggro > 0.85))) { let tgt = null, td = (goneNL.length ? 90 : 70) * sense * (X.night ? 1.6 : 1); /* الأسطوري يلمع على ظهر حامله */ for (const q of X.P) { if (q.team === p.team || q.mode !== 'walk' || inSmoke(q.x, q.z)) continue; const d = D(p, q); if (hid(q, d)) continue; if (d < td && gone.some((id) => q.bag[id])) { td = d; tgt = q; } } if (tgt) { A.goal = 'fight'; A.target = tgt.i; A.wp = { x: tgt.x, z: tgt.z }; A.fightT = 0; return; } } }
    // 9) صندوق أدوات قريب
    { let bc = null, bd = 50; for (const c of X.crates) { if (c.taken || c.high) continue; const want = c.zbl ? c.zbl > (p.zbl || 1) : p.tools.length < 3; if (!want) continue; const d = D(p, c) * (c.zbl ? (space(p) <= 2 ? 0.3 : 0.6) : 1); if (d < bd) { bd = d; bc = c; } } if (bc) { A.goal = 'crate'; A.crate = bc; A.wp = { x: bc.x, z: bc.z }; return; } }
    // 10) خطة الفريق: كل طلب ناقص ينعطى للعضو الأقرب لمنطقته (الأندر أول)، وكل عضو يمشي طابوره؛ وإذا خلص يساعد بالباقي
    const gone = (id) => !X.items.some((it) => it.order === id && !it.taken) && !X.bags.some((b) => b.items[id]);
    const list = [...needIds].filter((id) => !gone(id)); if (!list.length) { A.goal = 'roam'; A.wp = { x: X.storm.x + (X.R() - 0.5) * 400, z: X.storm.z + (X.R() - 0.5) * 400 }; return; }
    const oid = planFor(p, list), o = ORD[oid];
    if (!A.wp || A.goal !== 'search' || A.oid !== oid || D(p, A.wp) < 6 || A.stuck > 2) {
      const z = ZONE(o.zones[0]); A.n = (A.n || 0) + 1; A.stuck = 0;
      // البحث: نقطة بقلب المنطقة (وين الأغراض)، والآلي الشاطر يقرّب من مكانها
      const its = X.items.filter((it) => it.order === oid && !it.taken), hint = its.length && X.R() < 0.3 + p.skill * 0.4 + smooth(420, 1300, X.t) * 0.5 ? its.reduce((a, b) => (D(p, a) < D(p, b) ? a : b)) : null;
      const rr = hint ? 40 : Math.min(z.r * 0.5, 350), cx = hint ? hint.x : z.x, cz = hint ? hint.z : z.z, a = X.R() * 6.28, r = Math.sqrt(X.R()) * rr;
      A.wp = { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r }; A.goal = 'search'; A.oid = oid;
    }
  }
  /** توزيع الطلبات على الفريق (يتحدّث كل ما يتغيّر الناقص) */
  function planFor(p, list) {
    const T = X.teams[p.team], key = list.slice().sort().join(',');
    if (T.planKey !== key || !T.plan) {
      T.planKey = key; T.plan = {};
      const mem = T.members.map((i) => X.P[i]).filter((q) => q.bot && (q.mode === 'walk' || q.mode === 'glide' || q.mode === 'fall' || q.mode === 'drive')), load = new Map(mem.map((q) => [q.i, 0]));
      const ords = list.slice().sort((a, b) => ORD[b].tier - ORD[a].tier);
      for (const id of ords) { const z = ZONE(ORD[id].zones[0]); let best = null, bv = 1e18; for (const q of mem) { const v = (z ? Math.hypot(z.x - q.x, z.z - q.z) : 0) + load.get(q.i) * 900; if (v < bv) { bv = v; best = q; } } if (best) { (T.plan[best.i] = T.plan[best.i] || []).push(id); load.set(best.i, load.get(best.i) + 1); } }
    }
    const mine = (T.plan[p.i] || []).filter((id) => list.includes(id));
    if (mine.length) { let bd = 1e9, pick = mine[0]; for (const id of mine) { const z = ZONE(ORD[id].zones[0]); const d = z ? Math.hypot(z.x - p.x, z.z - p.z) : 0; if (d < bd) { bd = d; pick = id; } } return pick; }
    // خلّص طابوره: يساعد بأبعد طلب عن زملائه (الأندر أول)
    let bd = 1e9, pick = list[0]; for (const id of list) { const z = ZONE(ORD[id].zones[0]); const d = z ? Math.hypot(z.x - p.x, z.z - p.z) : 0; if (d < bd) { bd = d; pick = id; } } return pick;
  }
  /** 🕳️ گاع الآلي: مثل G.H، بس فوك السرداب يمشي على أرضية الغرفة، وبالفتحة على الدرج */
  // ⚡ ارتفاع الگاع للآلي من شبكة 1 م محفوظة (G.H غالي؛ 100 آلي × 3 مرات بكل خطوة) — بالبيوت اللي بيها سرداب نحسبه بالضبط
  const HQ = new Map(), HQS = 1.0;
  function Hq(x, z) { const fx = x / HQS, fz = z / HQS, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const c = (a, b) => { const k = (a + 40000) * 80000 + (b + 40000); let h = HQ.get(k); if (h === undefined) { if (HQ.size > 400000) HQ.clear(); h = G.H(a * HQS, b * HQS); HQ.set(k, h); } return h; };
    const h00 = c(i, j), h10 = c(i + 1, j), h01 = c(i, j + 1), h11 = c(i + 1, j + 1); return (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v; }
  function botGround(x, z, y) {
    const cel = G.cellarAt(x, z, null), h = cel || G.houseAt(x, z, 1.5) ? G.H(x, z) : Hq(x, z); if (y == null || !cel) return h; // (جوّه وحوالين البنايات: بالضبط)
    const st = cel.st, yy = Math.min(y, st.y + 0.3); if (yy > st.y - 0.6 && !cel.hatch) return st.y;
    const pl = G.platAt(x, z, yy + 0.4); return pl && (pl.step || pl.floor) && pl.y < st.y + 0.01 && pl.y > h ? pl.y : h;
  }
  /** 🕳️ فتحة السرداب (والآلي فوك بأرضية الغرفة): يعاملها مثل حايط حتى ما يوگع بيها */
  function inHatch(x, z, y) { const cn = G.cellarAt(x, z, null); return !!(cn && cn.hatch && y > cn.st.y - 0.6); }
  /** 🏠 مكان النقطة بالبيت: 'out' برّا، 'yard' الحوش، أو رقم الغرفة */
  function houseZone(st, q) { const L = st.layout; if (Math.abs(q.u) >= L.W / 2 || Math.abs(q.v) >= L.D / 2) return 'out'; for (let i = 0; i < L.rooms.length; i++) { const r = L.rooms[i]; if (Math.abs(q.u - r.u) < r.w / 2 + 0.15 && Math.abs(q.v - r.v) < r.d / 2 + 0.15) return i; } return 'yard'; }
  /** باب الغرفة (الداخل والطالع للحوش)، أو null إذا الغرفة بلا باب */
  function roomDoor(st, i, near = null) { const L = st.layout, r = L.rooms[i]; let best = null, bd = 0.8;
    for (const d of L.doors) { if (d.y) continue; const du = Math.abs(Math.abs(d.u - r.u) - r.w / 2), dv = Math.abs(Math.abs(d.v - r.v) - r.d / 2), on = (du < 0.5 && Math.abs(d.v - r.v) < r.d / 2) || (dv < 0.5 && Math.abs(d.u - r.u) < r.w / 2); if (!on) continue;
      const e = Math.min(du, dv) + (near ? Math.min(60, Math.hypot(d.u - near.u, d.v - near.v)) * 0.001 : 0); if (e < bd) { bd = e; best = d; } } // (بابين: الأقرب للهدف)
    if (!best) return null; const nu = best.nu || 0, nv = best.nv || 0, sgn = Math.sign((best.u - r.u) * nu + (best.v - r.v) * nv) || 1; // اتجاه الطلعة من الغرفة
    const ext = Math.abs(best.u) >= L.W / 2 - 0.4 || Math.abs(best.v) >= L.D / 2 - 0.4; // الباب على برّا البناية (كوخ، مضيف، منارة) مو على الحوش
    return { inn: { u: best.u - nu * sgn * 1.0, v: best.v - nv * sgn * 1.0 }, out: { u: best.u + nu * sgn * (ext ? 1.8 : 1.1), v: best.v + nv * sgn * (ext ? 1.8 : 1.1) }, ext }; }
  /** 🏠 الآلي لزگ بحايط بيت: يطلع من الغرفة لبابها، ومن الحوش للبوابة، وبرّا يلف من الزوايا (أقصر لفّة) — سلسلة نقاط يمشيها وحدة وحدة */
  function houseDetour(p, w) {
    const A = p.ai, st = G.houseAt(p.x, p.z, 1.2) || G.houseAt(w.x, w.z, 0); if (!st) return false;
    const L = st.layout || { W: st.w, D: st.d, doors: [], rooms: [] }, gate = L.doors.find((q) => q.gate) || L.doors[0], c = Math.cos(st.rot || 0), sn = Math.sin(st.rot || 0), hw = L.W / 2, hd = L.D / 2; // (سور/مضخة بلا داخل: بس لفّة)
    const loc = (q) => { const dx = q.x - st.x, dz = q.z - st.z; return { u: dx * c + dz * sn, v: -dx * sn + dz * c }; };
    const tw = A.wp && !A.wp.detour ? A.wp : A.trueWp || w; A.trueWp = tw;
    { const cel = G.cellarAt(p.x, p.z, p.y); if (cel) { const cl = cel.cl, seq = []; // (رجل الدرج بالضبط: حتى يصعد من گدّامه مو من جنبه؛ واللي ورا الدرج أو بجنبه يلف من الممر الغربي)
      if (cel.v > cl.foot.v) { if (cel.v > cl.h1 - 0.3) seq.push({ u: cl.lane, v: cel.v, r: 0.5 }); seq.push({ u: cl.lane, v: cl.bot.v, r: 0.6 }); }
      seq.push({ ...cl.bot, r: 0.9 }, { ...cl.foot, r: 0.3 }, { ...cl.top, r: 0.8 }); const pts = seq.map((q) => ({ ...toWorld(st, q.u, q.v), r: q.r })); // 🕳️ بالسرداب: للدرج ويصعد
      A.wp = { x: pts[0].x, z: pts[0].z, r: pts[0].r, detour: true, house: true, next: pts.slice(1), t: X.t, g: A.goal }; A.think = Math.max(A.think || 0, 1.2); return true; } }
    const me = loc(p), tg = loc(tw), zm = st.layout ? houseZone(st, me) : 'out', zt = st.layout ? houseZone(st, tg) : 'out';
    const cut = (a, b) => { const ex = hw + 0.15, ez = hd + 0.15; let t0 = 0, t1 = 1; const du = b.u - a.u, dv = b.v - a.v; // المقطع يعبر البيت؟ (slab)
      for (const [o, d, e] of [[a.u, du, ex], [a.v, dv, ez]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(o) >= e) return false; continue; } let s0 = (-e - o) / d, s1 = (e - o) / d; if (s0 > s1) [s0, s1] = [s1, s0]; t0 = Math.max(t0, s0); t1 = Math.min(t1, s1); if (t0 >= t1) return false; } return true; };
    const K = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => ({ u: a * (hw + 2.2), v: b * (hd + 2.2) })), dd = (a, b) => Math.hypot(a.u - b.u, a.v - b.v);
    const around = (P, T) => { if (!cut(P, T)) return []; let best = null, bc = 1e9; // أقصر لفّة بالزوايا (مع أو ضد عقرب الساعة)
      for (let i = 0; i < 4; i++) { if (cut(P, K[i])) continue; for (const dir of [1, 3]) { const seq = [K[i]]; let cost = dd(P, K[i]), j = i;
        for (let n = 0; n < 4 && cut(K[j], T); n++) { const nj = (j + dir) % 4; cost += dd(K[j], K[nj]); j = nj; seq.push(K[j]); }
        if (cut(K[j], T)) continue; cost += dd(K[j], T); if (cost < bc) { bc = cost; best = seq; } } }
      return best || [K.slice().sort((a, b) => dd(P, a) + dd(a, T) - dd(P, b) - dd(b, T))[0]]; };
    const exts = L.doors.filter((d) => !d.y && (Math.abs(d.u) >= hw - 0.4 || Math.abs(d.v) >= hd - 0.4)); // بوابات على برّا: نختار الأقرب للطريق (البستان إله أربعة)
    const gBest = exts.length > 1 ? exts.slice().sort((a, b) => Math.hypot(a.u - me.u, a.v - me.v) + Math.hypot(a.u - tg.u, a.v - tg.v) - Math.hypot(b.u - me.u, b.v - me.v) - Math.hypot(b.u - tg.u, b.v - tg.v))[0] : gate;
    const g0 = gBest || { u: hw, v: 0, nu: 1, nv: 0 }, gn = [g0.nu || 0, g0.nv || 0], gs = Math.sign(g0.u * gn[0] + g0.v * gn[1]) || 1;
    const gOut = { u: g0.u + gn[0] * gs * 1.8, v: g0.v + gn[1] * gs * 1.8 }, gIn = { u: g0.u - gn[0] * gs * (g0.din || 1.4), v: g0.v - gn[1] * gs * (g0.din || 1.4) }; // (din: عمق ممر البوابة — الخان)
    { const cl = st.layout && st.layout.cellar; // 🕳️ فتحة السرداب بالنص: يلف من ممرها الغربي (يم المحجر) بدل ما يعبرها
      if (cl && p.y > st.y - 0.6 && zm === zt) { const Hh = cl.hatch, e0 = Hh.hw + 0.55, e1 = Hh.hd + 0.6; let t0 = 0, t1 = 1, hit = true;
        for (const [o, d, e] of [[me.u - Hh.u, tg.u - me.u, e0], [me.v - Hh.v, tg.v - me.v, e1]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(o) >= e) hit = false; continue; } let s0 = (-e - o) / d, s1 = (e - o) / d; if (s0 > s1) [s0, s1] = [s1, s0]; t0 = Math.max(t0, s0); t1 = Math.min(t1, s1); if (t0 >= t1) hit = false; }
        if (hit) { const top = { u: cl.lane - 0.15, v: Hh.v + Hh.hd + 0.65 }, bot = { u: cl.lane - 0.15, v: Hh.v - Hh.hd - 0.65 }, seq2 = me.v > Hh.v ? [top, bot] : [bot, top];
          if (Math.abs(me.u - top.u) < 0.4) seq2.shift(); const pts = seq2.map((q) => ({ ...toWorld(st, q.u, q.v), r: 0.5 }));
          A.wp = { x: pts[0].x, z: pts[0].z, r: 0.5, detour: true, house: true, next: pts.slice(1), t: X.t, g: A.goal }; A.think = Math.max(A.think || 0, 1.0); return true; } } }
    const open = st.kind === 'saw' || st.kind === 'stilt'; // مفتوحة من كل الجهات: بس يلف من جنب العمود/المنضدة
    if (open || (zm === zt && zm !== 'out')) { // نفس المكان جوّه: أثاث (كاونتر، منضدة) يسد الطريق ⇒ يلف من جنبه
      const dx = tw.x - p.x, dz = tw.z - p.z, L0 = Math.hypot(dx, dz) || 1, ux = dx / L0, uz = dz / L0;
      const clear = (a, b) => { const Lb = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(Lb / 0.25); for (let k = 1; k <= n; k++) { if ((1 - k / n) * Lb < 0.6) break; /* (آخر نص متر: الهدف ممكن لاصگ بالأثاث) */ const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, q = G.collide(x, z, 0.4, HOUSEP, p.y, 1.7); if (Math.hypot(q[0] - x, q[1] - z) > 0.01 || inHatch(x, z, p.y)) return false; } return true; };
      for (const off of [1.0, -1.0, 1.7, -1.7, 2.5, -2.5]) for (const fw of [0.5, 1.3, 0, -0.6]) { const q = { x: p.x - uz * off + ux * fw, z: p.z + ux * off + uz * fw };
        if ((!open && !G.houseAt(q.x, q.z, 0)) || !clear(p, q) || !clear(q, tw)) continue; A.wp = { x: q.x, z: q.z, r: 0.5, detour: true, house: true, next: [], t: X.t, g: A.goal }; A.think = Math.max(A.think || 0, 1.0); return true; }
      return false; }
    const seq = []; let cur = zm, from = me;
    if (typeof zm === 'number') { const rd = roomDoor(st, zm, tg); if (!rd) return false; seq.push(rd.inn, rd.out); cur = rd.ext ? 'out' : 'yard'; from = rd.out; } // من الغرفة لبابها
    const rt = typeof zt === 'number' ? roomDoor(st, zt, me) : null, need = rt ? (rt.ext ? 'out' : 'yard') : zt, goal = rt ? rt.out : tg;
    if (cur === 'out' && need === 'out') seq.push(...around(from, goal));
    else if (cur === 'out' && need === 'yard') seq.push(...around(from, gOut), gOut, gIn); // من برّا للحوش
    else if (cur === 'yard' && need === 'out') seq.push(gIn, gOut, ...around(gOut, goal)); // من الحوش لبرّا
    if (rt) seq.push(rt.out, rt.inn); // من الحوش/برّا للغرفة
    while (seq.length && dd(seq[0], me) < 1.0) seq.shift();
    if (!seq.length) return false;
    const pts = seq.map((q) => toWorld(st, q.u, q.v));
    A.wp = { x: pts[0].x, z: pts[0].z, detour: true, house: true, next: pts.slice(1), t: X.t, g: A.goal }; A.think = Math.max(A.think || 0, 1.2); return true;
  }
  /** 🏠 الآلي محصور جوّه بيت (غرفة بلا باب، أو وگع جوّه حايط): يطلع من الشباك لبرّا البوابة */
  function houseRescue(p) {
    const st = G.houseAt(p.x, p.z, 0.6); if (!st || !st.layout) return false; const L = st.layout, g = L.doors.find((q) => q.gate) || L.doors[0];
    const gn = [g.nu || 0, g.nv || 0], gs = Math.sign(g.u * gn[0] + g.v * gn[1]) || 1, o = toWorld(st, g.u + gn[0] * gs * 1.8, g.v + gn[1] * gs * 1.8); p.x = o.x; p.z = o.z; p.y = G.H(o.x, o.z); p.ai.wp = null; p.ai.path = null; p.ai.trueWp = null; return true;
  }
  function botAct(p, dt) {
    const A = p.ai;
    if (p.mode === 'walk') {
      // تنفيذ الهدف القريب
      if (A.goal === 'item' && A.item && !A.item.taken && D(p, A.item) < 2.2) { if (!p.chan) p.chan = { kind: 'item', it: A.item, t: 0, dur: TIERS[A.item.tier].chan }; }
      else if (A.goal === 'bag' && A.bag && X.bags.includes(A.bag) && D(p, A.bag) < 2.2) { if (!p.chan) p.chan = { kind: 'bag', b: A.bag, t: 0, dur: A.bag.from === p.team ? MT.STEAL[0] : MT.STEAL[1] }; } // (11)
      else if (A.goal === 'spec' && A.item && !A.item.taken && D(p, A.item) < 2.2) { if (!p.chan) p.chan = { kind: 'spec', it: A.item, t: 0, dur: 1.5 }; }
      else if (A.goal === 'crate' && A.crate && !A.crate.taken && D(p, A.crate) < 2.2) { A.crate.taken = true; if (A.crate.zbl) p.zbl = Math.max(p.zbl || 1, A.crate.zbl); else if (p.tools.length < 3) p.tools.push(A.crate.tool); A.goal = null; }
      else if (A.goal === 'give') { const c = X.P[A.target]; if (c && D(p, c) < 2.4) { give(p, c); A.goal = null; } else if (c) A.wp = { x: c.x, z: c.z }; }
      else if (A.goal === 'fight') { const q = X.P[A.target]; A.fightT = (A.fightT || 0) + dt; if (!q || q.mode !== 'walk' || A.fightT > 12) { A.goal = null; A.fightT = 0; A.calmUntil = X.t + 20 + X.R() * 25; } else { A.wp = { x: q.x, z: q.z }; const d = D(p, q); p.face = Math.atan2(q.z - p.z, q.x - p.x); if (d < MT.HIT_R * 0.9 && p.cd <= 0 && X.R() < 0.6 + p.skill * 0.4) attack(p, p.tools.includes('stick') ? 'stick' : null); else if (d > 8 && d < 24 && p.tools.includes('sling') && p.cd <= 0 && X.R() < 0.02) attack(p, 'sling'); else if (d < 8 && p.tools.includes('net') && p.cd <= 0 && X.R() < 0.01) { p.tool = p.tools.indexOf('net'); useTool(p); } } }
      else if (A.goal === 'basket') { if (X.basket && D(p, X.basket) < 3) board(p); }
      // دفاع: إذا انضربت هسه، رد الضربة
      if (p.hitT < 1.5 && p.lastHitBy != null && p.bal >= 40) { const q = X.P[p.lastHitBy]; if (q && q.mode === 'walk' && D(p, q) < MT.HIT_R && p.cd <= 0 && X.R() < 0.5) { p.face = Math.atan2(q.z - p.z, q.x - p.x); attack(p); } }
      // 🛻 مشوار بعيد (+600 م) وبكب فاضي قريب (100 م): اركبه
      if (!p.chan && A.wp && D(p, A.wp) > 500 && A.goal !== 'fight' && A.goal !== 'basket') { let bc = null, bd = D(p, A.wp) > 1200 ? 420 : 220; for (const c of X.cars) { if (c.driver >= 0 || c.linked || c.dead) continue; const d = D(p, c); if (d < bd) { bd = d; bc = c; } } if (bc) { if (bd < 3) { bc.driver = p.i; p.car = bc.i; p.mode = 'drive'; p.ai.drive = { wp: A.wp, stuck: 0 }; emit(['mCarIn', p.i, bc.i]); return; } A.carTo = bc; } else A.carTo = null; }
      // الحركة
      if (p.chan) { p.chan.t += dt; p.speed = 0; if (p.chan.t >= p.chan.dur) { const ch = p.chan; p.chan = null; if (ch.kind === 'item') pickItem(p, ch.it); else if (ch.kind === 'spec' && !ch.it.taken) { ch.it.taken = true; addToBag(p, ch.it.order); act(p); } else if (ch.kind === 'bag' && X.bags.includes(ch.b)) takeBag(p, ch.b); A.goal = null; } return; }
      if (p.rootT > 0) { p.speed = 0; return; }
      if (A.pathWait) { p.speed = 0; return; }
      if (watchdog(p)) return;
      if (A.carTo && (!A.wp || D(p, A.wp) < 350 || D(p, A.carTo) > D(p, A.wp))) A.carTo = null; // الهدف صار قريب: انسى السيارة
      let w = A.carTo && !A.carTo.linked && A.carTo.driver < 0 ? A.carTo : A.wp; if (!w) { p.speed = 0; return; }
      // 🧭 طريق محسوب (لمن الخط المستقيم يعلگ بجرف): يمشي نقطة نقطة
      const PA = A.path; if (PA && w === A.wp && !w.detour) { if (Math.hypot(w.x - PA.to.x, w.z - PA.to.z) > 4 || PA.i >= PA.pts.length) A.path = null; else { while (PA.i < PA.pts.length - 1 && Math.hypot(PA.pts[PA.i].x - p.x, PA.pts[PA.i].z - p.z) < 2.5) PA.i++; w = PA.pts[PA.i]; if (PA.i === PA.pts.length - 1 && Math.hypot(w.x - p.x, w.z - p.z) < 2.5) A.path = null; } }
      if (w.house && Math.hypot(w.x - p.x, w.z - p.z) < (w.r || 1.0)) { if (w.next && w.next.length) { const q = w.next[0]; A.wp = { x: q.x, z: q.z, r: q.r, detour: true, house: true, next: w.next.slice(1), t: X.t, g: w.g }; } else { A.wp = A.trueWp || null; A.trueWp = null; } w = A.wp; if (!w) { p.speed = 0; return; } } // 🏠 النقطة الجاية من اللفّة، وبالأخير يرجع لهدفه
      if (!w.house && G.cellarAt(p.x, p.z, p.y) && houseDetour(p, w)) { p.speed = 0; return; } // 🕳️ وگع بالسرداب: يطلع من الدرج أول
      const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz); if (d < (w.r ? Math.min(0.8, w.r * 0.6) : 0.8)) { p.speed = 0; if (A.goal !== 'hold' && A.goal !== 'guard') A.wp = null; return; }
      let sp = (A.goal === 'fight' || A.goal === 'basket' || A.goal === 'storm' || A.goal === 'evade' || A.goal === 'special' ? 6.3 : 5.9) * lerp(0.9, 1.0, p.skill); // نفس سرعة ركض اللاعب (6.3)
      if (outStorm(p)) sp *= 0.65; if (p.tools.includes('shield')) sp *= 1 - TOOLS.shield.slow;
      const nx = p.x + (dx / d) * sp * dt, nz = p.z + (dz / d) * sp * dt, ny = botGround(nx, nz, p.y), sl = G.cellarAt(p.x, p.z, null) ? 0 : (ny - botGround(p.x, p.z)) / Math.max(1e-3, sp * dt); // (درج السرداب مو جرف)
      const climb = A.goal === 'unstuck' && (A.unstuckN || 0) >= 2; // علگ مرتين بنفس المكان: يتسلّق بالحبل (مثل اللاعب)
      if ((sl > 1.4 && !(climb && sl < 8)) || (sl < -1.8 && !climb)) { // جرف (أو هاوية لتحت): يدوّر أقرب اتجاه ينمشي (أقرب ما يكون للهدف) ويلف من جنبه
        A.stuck = (A.stuck || 0) + 1;
        { const tw = A.wp && !A.wp.detour ? A.wp : A.trueWp; A.trueWp = tw;
          if (tw && A.stuck >= 2 && !A.path && !A.pathWait && X.t >= (A.pathRetry || 0) && !X.pathJob) { // نطلب طريق (طلب واحد بالمرة للكل)
            X.pathJob = { i: p.i, to: { x: tw.x, z: tw.z }, gen: findPath(p.x, p.z, tw.x, tw.z) }; A.pathWait = true; A.wp = tw; A.think = 3; p.speed = 0; return; } } const a0 = Math.atan2(dz, dx), sg = X.R() < 0.5 ? 1 : -1; let a = a0 + sg * (0.9 + X.R() * 0.8), L = 45;
        for (const o of [0.45, 0.8, 1.15, 1.5, 1.9, 2.4, 2.9]) { let hit = false; for (const s2 of [sg, -sg]) { const b = a0 + o * s2; let ok = true, hy = G.H(p.x, p.z); for (let r = 2; r <= 14; r += 2) { const qy = G.H(p.x + Math.cos(b) * r, p.z + Math.sin(b) * r); if (qy - hy > 2.4 || qy < G.SEA - 0.5) { ok = false; break; } hy = qy; } if (ok) { a = b; L = 16; hit = true; break; } } if (hit) break; }
        A.wp = { x: p.x + Math.cos(a) * L, z: p.z + Math.sin(a) * L, detour: true, t: X.t, g: A.goal }; A.think = L < 20 ? 1.6 : 2.5; p.speed = 0; return; }
      const wet = ny < G.SEA + 0.1; const k = wet ? 0.4 : sl > 1.4 ? 0.25 : sl > 0.5 ? 0.6 : 1; // التسلّق بالحبل بطيء
      { const ix = p.x + ((dx / d) * sp * dt) * k, iz = p.z + ((dz / d) * sp * dt) * k; let [qx, qz] = G.collide(ix, iz, 0.4, HOUSEP, p.y, 1.7); // 🏠 حيطان البيوت تصد الآلي مثل اللاعب
        if (!w.house && inHatch(qx, qz, p.y)) { qx = p.x; qz = p.z; } // 🕳️ ما يوگع بفتحة السرداب (إلا إذا طالع/نازل بالسلسلة)
        if (Math.hypot(qx - ix, qz - iz) > 0.01) { const dn = doorNear(p, 1.5); if (dn && !dn.d.open) { A.doorT = (A.doorT || 0) + dt; if (A.doorT > 0.35) { dn.d.open = true; A.doorT = 0; emit(['mDoor', true, dn.x, dn.z, p.i]); } p.speed = 0; return; } } // 🚪 باب مسدود: يفتحه (ياخذ لحظة)
        if (Math.hypot(qx - ix, qz - iz) > 0.01) { A.wallT = (A.wallT || 0) + dt; if (A.wallT > 0.25) { A.wallT = 0; if (houseDetour(p, w)) { p.speed = 0; return; } } } else A.wallT = 0;
        p.x = qx; p.z = qz; }
      p.y = Math.max(botGround(p.x, p.z, p.y), wet ? G.SEA - 0.9 : -1e9); p.swim = wet;
      p.face = Math.atan2(dz, dx); p.speed = sp * k; p.vx = (dx / d) * p.speed; p.vz = (dz / d) * p.speed;
      if (p.speed > 0.5) act(p);
    }
  }
  /**
   * 🧭 A* على شبكة 8 م (ارتفاعاتها تنحفظ وتنعاد بين الطلبات)، بنافذة حول البداية والهدف.
   * الخطوة تنمشي إذا ميلها ≤ 1.2 (مثل الآلي)، والماي ينمشي بس أغلى. ينحسب على دفعات (400 خطوة بكل إطار) حتى ما يثگل.
   */
  const PF = { C: 8, MAX: 130, SLICE: 400, ITER: 6000 };
  let PFH = null, PFN = 0, PFO = 0;
  function pfHeight(i, j) { // كاش ارتفاعات الجزيرة كلها على 8 م (يتعبّى بس وين نحتاج)
    if (!PFH) { PFN = Math.ceil((2 * G.HALF) / PF.C) + 1; PFO = -G.HALF; PFH = new Float32Array(PFN * PFN).fill(NaN); }
    if (i < 0 || j < 0 || i >= PFN || j >= PFN) return 1e9; const k = j * PFN + i; let h = PFH[k];
    if (Number.isNaN(h)) { h = Math.max(G.H(PFO + i * PF.C, PFO + j * PF.C), G.SEA - 0.9); PFH[k] = h; } return h;
  }
  function* findPath(sx, sz, tx, tz) {
    const C = PF.C, far = Math.hypot(tx - sx, tz - sz); if (far > 700) { const k = 650 / far; tx = sx + (tx - sx) * k; tz = sz + (tz - sz) * k; } // البعيد: نمشي لنقطة بالطريق
    pfHeight(0, 0);
    const gi = (x) => Math.round((x - PFO) / C), i0 = Math.max(0, Math.min(gi(sx), gi(tx)) - 15), j0 = Math.max(0, Math.min(gi(sz), gi(tz)) - 15);
    const nx = Math.min(PF.MAX, Math.max(gi(sx), gi(tx)) + 16 - i0), nz = Math.min(PF.MAX, Math.max(gi(sz), gi(tz)) + 16 - j0), N = nx * nz;
    const g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const loc = (x, z) => { const i = gi(x) - i0, j = gi(z) - j0; return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
    const s = loc(sx, sz), t = loc(tx, tz); if (s < 0 || t < 0) return null;
    const ti = t % nx, tj = Math.floor(t / nx), hh = (c) => Math.hypot(c % nx - ti, Math.floor(c / nx) - tj) * C, Hc = (c) => pfHeight(i0 + (c % nx), j0 + Math.floor(c / nx));
    const heap = [], push = (c, f) => { heap.push([f, c]); let k = heap.length - 1; while (k > 0) { const pk = (k - 1) >> 1; if (heap[pk][0] <= heap[k][0]) break; [heap[pk], heap[k]] = [heap[k], heap[pk]]; k = pk; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
    g[s] = 0; push(s, hh(s)); let it = 0, best = s, bh = hh(s);
    const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    while (heap.length && it < PF.ITER) {
      if (++it % PF.SLICE === 0) yield null;
      const c = pop(); if (closed[c]) continue; closed[c] = 1; if (c === t) { best = t; break; }
      const hc = hh(c); if (hc < bh) { bh = hc; best = c; }
      const ci = c % nx, cj = Math.floor(c / nx), yc = Hc(c);
      for (const [di, dj, L] of D8) { const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue; const n = nj * nx + ni; if (closed[n]) continue;
        const yn = Hc(n), dh = Math.abs(yn - yc); if (dh > C * L * 1.2) continue;
        const wet = yn < G.SEA + 0.1, ng = g[c] + (C * L + dh * 2) * (wet ? 3 : 1); if (ng < g[n]) { g[n] = ng; from[n] = c; push(n, ng + hh(n)); } } }
    if (best !== t && bh > 16) return null; // ما وصلنا قريب من الهدف
    const cells = []; for (let c = best; c >= 0; c = from[c]) cells.push(c); cells.reverse();
    const pts = []; for (let k = 1; k < cells.length; k += 2) { const c = cells[k]; pts.push({ x: PFO + (i0 + (c % nx)) * C, z: PFO + (j0 + Math.floor(c / nx)) * C }); }
    pts.push({ x: tx, z: tz }); return pts;
  }
  /** يشغّل طلب طريق واحد بالمرة على دفعات (يرجّع true إذا خلص) */
  function stepPathJob() {
    const J = X.pathJob; if (!J) return;
    const p = X.P[J.i], A = p.ai; let r; try { r = J.gen.next(); } catch (e) { r = { done: true, value: null }; }
    if (!r.done) return;
    X.pathJob = null; A.pathWait = false; const pts = r.value;
    if (pts && p.mode === 'walk') { A.path = { pts, i: 0, to: J.to }; A.stuck = 0; X.pathN = (X.pathN || 0) + 1; return; }
    A.pathRetry = X.t + 20; X.pathFail = (X.pathFail || 0) + 1;
    const tgt = A.goal === 'item' || A.goal === 'spec' ? A.item : A.goal === 'bag' ? A.bag : null; // ما ينوصل من هنا: يترك الهدف
    if (tgt) { A.ban = A.ban || new Map(); A.ban.set(tgt, X.t + 150); if (A.goal === 'item') tgt.hard = (tgt.hard || 0) + 1; A.goal = null; A.wp = null; A.think = 0; }
  }
  /** 🐕 حارس العلگة: آلي يريد يتحرك وما تقدّم 4 م خلال 15 ث ⇒ يترك الهدف (ويسجّل القطعة صعبة)، ويطلع من المكان */
  function watchdog(p) {
    const A = p.ai, want = A.wp && !['hold', 'guard'].includes(A.goal);
    if (!want) { A.wd = null; return false; }
    if (!A.wd) { A.wd = { t: X.t, x: p.x, z: p.z }; return false; }
    if (X.t - A.wd.t < 15) return false;
    const moved = Math.hypot(p.x - A.wd.x, p.z - A.wd.z); A.wd = { t: X.t, x: p.x, z: p.z };
    if (moved >= 4) return false;
    A.ban = A.ban || new Map(); const tgt = A.goal === 'item' || A.goal === 'spec' ? A.item : A.goal === 'bag' ? A.bag : null;
    if (tgt) { A.ban.set(tgt, X.t + 150); if (A.goal === 'item') tgt.hard = (tgt.hard || 0) + 1; }
    X.stuckN = (X.stuckN || 0) + 1;
    if (houseRescue(p)) { A.goal = null; A.think = 0; return false; } // علگ جوّه بيت
    // يطلع: نقطة بعيدة 40 م باتجاه ينمشي (أقرب للمنطقة المفتوحة)
    let best = null; for (let k = 0; k < 16; k++) { const a = X.R() * 6.28, r = 25 + X.R() * 30, qx = p.x + Math.cos(a) * r, qz = p.z + Math.sin(a) * r, y = G.H(qx, qz); if (y - G.SEA < 0.4) continue; const sl = Math.abs(y - p.y) / r; if (!best || sl < best.sl) best = { x: qx, z: qz, sl }; }
    A.unstuckN = A.lastStuck && Math.hypot(A.lastStuck.x - p.x, A.lastStuck.z - p.z) < 25 ? (A.unstuckN || 0) + 1 : 1; A.lastStuck = { x: p.x, z: p.z };
    if (A.unstuckN >= 2) { let hi = null; for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, qx = p.x + Math.cos(a) * 28, qz = p.z + Math.sin(a) * 28, y = G.H(qx, qz); if (y - G.SEA > 0.4 && (!hi || y > hi.y)) hi = { x: qx, z: qz, y }; } if (hi) best = hi; } // من الحفرة: لأعلى نقطة حواليه
    A.goal = 'unstuck'; A.item = null; A.bag = null; A.wp = best ? { x: best.x, z: best.z } : null; A.think = 9; A.stuck = 0; p.chan = null;
    return false;
  }
  /** 🛻 سياقة الآلي (مبسّطة: يلف باتجاه الهدف، يسرّع لـ 60 كم/س، يبطّئ بالمنحدر، ويوگف قبل الماي) */
  function botDrive(p, dt) {
    const c = X.cars[p.car], A = p.ai; if (A.wp && (!A.drive.wp || D(A.wp, A.drive.wp) > 250)) A.drive.wp = { x: A.wp.x, z: A.wp.z }; const w = A.drive.wp;
    const out = () => { c.driver = -1; c.v = 0; p.mode = 'walk'; p.car = -1; const s = Math.sin(c.yaw), co = Math.cos(c.yaw); p.x = c.x - s * 1.6; p.z = c.z + co * 1.6; p.y = G.H(p.x, p.z); A.carTo = null; emit(['mCarOut', p.i, c.i]); };
    if (!w || D(c, w) < 45 || p.bal <= 0) { out(); return; }
    const want = Math.atan2(w.z - c.z, w.x - c.x), da = Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw));
    c.yaw += clamp(da, -1.1 * dt, 1.1 * dt);
    const ahead = 6 + c.v * 0.6, ax = c.x + Math.cos(c.yaw) * ahead, az = c.z + Math.sin(c.yaw) * ahead, ay = G.H(ax, az), sl = (ay - c.y) / ahead;
    const blocked = ay < G.SEA + 0.4 || G.water(ax, az, ay + 0.05) || Math.abs(sl) > 0.55;
    const vmax = blocked ? 0 : (X.weather === 'rain' ? 11 : 16.5) * (1 - clamp(Math.abs(sl) * 1.3, 0, 0.7)) * (Math.abs(da) > 0.8 ? 0.45 : 1) * (outStorm(p) ? 0.7 : 1);
    c.v += clamp(vmax - c.v, -9 * dt, 3.2 * dt);
    if (blocked && c.v < 0.5) { A.drive.stuck = (A.drive.stuck || 0) + dt; if (A.drive.stuck > 1.5) { out(); return; } } else A.drive.stuck = 0;
    c.x += Math.cos(c.yaw) * c.v * dt; c.z += Math.sin(c.yaw) * c.v * dt; c.y = G.H(c.x, c.z);
    p.x = c.x; p.z = c.z; p.y = c.y + 0.6; p.face = c.yaw; p.speed = c.v; act(p); if (c.v > 1) addPts(p, 0.5 * c.v * dt / 1000, 'drive');
  }
  /** قفز ونزول الآلي (مبسّط: سقوط حر ← مظلة باتجاه منطقة البداية) */
  function botAir(p, dt) {
    const gy = Math.max(botGround(p.x, p.z, p.y), G.SEA), agl = p.y - gy;
    const w = p.ai.land; const dx = w ? w.x - p.x : 0, dz = w ? w.z - p.z : 0, d = Math.hypot(dx, dz) || 1;
    if (p.mode === 'fall') { const hs = Math.min(26, d / 2); p.vx = lerp(p.vx, (dx / d) * hs, dt); p.vz = lerp(p.vz, (dz / d) * hs, dt); p.vy = Math.max(-50, p.vy - 9.8 * dt); if (agl < 160 + p.i % 40) { p.mode = 'glide'; p.chute = 1; emit(['mChute', p.i]); } }
    else { const hs = d > 30 ? 15 : d / 2; p.vx = lerp(p.vx, (dx / d) * hs, dt * 1.5); p.vz = lerp(p.vz, (dz / d) * hs, dt * 1.5); p.vy = lerp(p.vy, -3.6, dt * 2); }
    p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.face = Math.atan2(p.vz, p.vx); p.speed = Math.hypot(p.vx, p.vz);
    if (p.y <= gy + 0.05) { p.y = gy; p.mode = 'walk'; p.chute = 0; p.vx = p.vz = p.vy = 0; p.ai.goal = null; p.ai.wp = null; p.landT = MT.LAND_PROT; { const st = G.houseAt(p.x, p.z, 0.3); if (st && st.layout) { const q = G.collide(p.x, p.z, 0.4, HOUSEP, p.y, 1.7), cc = Math.cos(st.rot), ss = Math.sin(st.rot), u = (p.x - st.x) * cc + (p.z - st.z) * ss, v = -(p.x - st.x) * ss + (p.z - st.z) * cc, z = houseZone(st, { u, v }); if (Math.hypot(q[0] - p.x, q[1] - p.z) > 0.01 || (typeof z === 'number' && !roomDoor(st, z))) houseRescue(p); } } } // نزل فوك حايط أو بغرفة مسدودة: يطلع
  }
  function botJump(p) {
    const L = SKY.now(S.t); const pa = SKY.PADS[p.i % SKY.PADS.length];
    p.x = L.x + Math.cos(pa) * (SKY.R + SKY.PAD_L + 1); p.z = L.z + Math.sin(pa) * (SKY.R + SKY.PAD_L + 1); p.y = L.y; p.mode = 'fall'; p.vx = L.vx || 0; p.vz = L.vz || 0; p.vy = 0;
    // وين ينزل: منطقة طلب يحتاجه فريقه (أعضاء الفريق يتقاربون)
    // وين ينزل: الفرق تتوزّع على مناطق الطلبات (الأندر يجذب أكثر — بؤر صراع)، وأعضاء الفريق سوة
    const T = X.teams[p.team], k = X.size === 1 ? p.i : T.i, slot = [5, 4, 3, 2, 5, 1, 0, 4, 3, 5][k % 10], ord = ORD[need()[slot % need().length].id], z = ZONE(ord.zones[0]);
    const a = X.R() * 6.28, r = (X.size === 1 ? 0.6 : 0.25) * Math.min(z.r, 500) * Math.sqrt(X.R());
    p.ai.land = { x: z.x + Math.cos(a) * r + (T.members.indexOf(p.i)) * 12, z: z.z + Math.sin(a) * r };
  }

  // ================================================================ الخطوة
  function step(dt) {
    if (!X || X.over) { const o = ev; ev = []; return o; }
    X.t += dt; const t = X.t;
    const ph = phaseOf(t); if (ph !== X.phase) { X.phase = ph; emit(['mPhase', ph, PHASE_NAME[ph]]);
      if (ph === 'jump') ann('🪂', 'القفز انفتح! امشِ لمنصة ونط — بعد دقيقة ونص الكل ينطرد', 'gold');
      if (ph === 'collect') ann('🔎', `الكل نزل! اجمعوا العقد… الشعلات تنفتح بالدقيقة ${MT.FLARES / 60}`, 'info');
      if (ph === 'flares') ann('🎆', 'الشعلات انفتحت! اللي عقده كامل يطلق شعلته — والعجاجة بدت تضيّق', 'gold');
      if (ph === 'dock') X.dock = true; }
    const lifting = X.basket && X.basket.st === 'lift' && X.P.some((p) => p.rider); // (7) اللي بنص الشعاع يلحگ يوصل
    if (t >= MT.END && !(lifting && t < MT.END + MT.END_GRACE)) { finish('time'); const o = ev; ev = []; return o; }
    X.storm.r = stormR(t);
    // 👁️ عين أبو جاسم: من وقت الشعلات، كل 90 ث يكشف حاملي الملحمي والأسطوري (12 ث) للكل — حتى الصيد ما يوگف
    if (t >= MT.FLARES && t >= (X.eyeNext || MT.FLARES)) { X.eyeNext = t + 90; X.eye = { until: t + 12, marks: X.P.filter((p) => (p.mode === 'walk' || p.mode === 'drive') && Object.keys(p.bag).some((k) => ORD[k].tier >= 2)).map((p) => ({ i: p.i, x: p.x, z: p.z, legend: Object.keys(p.bag).some((k) => ORD[k].tier === 3), team: p.team })) }; emit(['mEye', X.eye.marks.length]); if (X.eye.marks.length) ann('👁️', `عين أبو جاسم: ${X.eye.marks.length} حامل أغراض نادرة انكشفوا عالخريطة!`, 'red'); }
    if (X.eye && t > X.eye.until) X.eye = null;
    syncPlayer();
    { const lc = X.cars.find((c) => c.linked), pc = sim.car; if (lc) { lc.x = pc.x; lc.z = pc.z; lc.yaw = pc.yaw; lc.y = pc.y; } }
    const pl = X.P[0];
    // انتهاء نافذة القفز: اللي باقي فوك ينطرد
    if (t >= MT.JUMP_END && pl.mode === 'sky' && !X.forced) { X.forced = true; emit(['mForceJump']); sim.forceJump && sim.forceJump(); }
    for (const p of X.P) {
      { const pose = p.pose || 'stand'; p.noiseT = Math.max(0, (p.noiseT || 0) - dt); p.reedT = (p.reedT || 0) - dt; // (الحشيش والقصب يكلفون: الواگف ما يحتاج فحص اختباء، وصوت القصب كل 0.4 ث)
        if (p.speed > 4 && p.reedT <= 0) { p.reedT = 0.4; if (G.reedK && G.reedK(p.x, p.z) > 0.4) p.noiseT = 2; }
        const tg = pose !== 'stand' && G.tallGrassAt ? G.tallGrassAt(p.x, p.z) : 0; p.hidden = pose !== 'stand' && (pose === 'prone' ? tg > 0.12 : tg > 0.45) && !(p.noiseT > 0); }
      p.cd = Math.max(0, p.cd - dt); p.hitT += dt; p.rootT = Math.max(0, p.rootT - dt); if (p.landT) p.landT = Math.max(0, p.landT - dt); if (p.scopeT) p.scopeT = Math.max(0, p.scopeT - dt);
      if ((p.mode === 'walk' || p.mode === 'rope') && p.hitT > MT.REGEN_DELAY) p.bal = Math.min(MT.BAL, p.bal + MT.REGEN * dt);
      if (p.mode === 'walk' && outStorm(p)) p.bal = Math.max(25, p.bal - 3 * dt); // العجاجة تتعب (ما تقتل)
      if (p.mode === 'down') { p.downT -= dt; const mate = X.P.find((q) => q !== p && q.team === p.team && q.mode === 'walk' && D(q, p) < 2.5); if (mate) { p.revT = (p.revT || 0) + dt; if (p.revT >= MT.REVIVE) { p.downT = 0; addPts(mate, 1, 'revive'); mate.stats.revives++; } } if (p.downT <= 0) { p.revT = 0; p.bal = 45; setMode(p, 'walk'); } }
      if (p.mode === 'out') { p.outT -= dt; if (p.outT <= 0 && p.bot) { p.knocks = 0; p.bal = MT.BAL; botJump(p); } else if (p.outT <= 0 && !p.bot && !p.rejumpOK) { p.rejumpOK = true; p.knocks = 0; p.bal = MT.BAL; emit(['mRejump']); } }
      if (!p.bot) { humanChan(p, dt); continue; }
      if (p.mode === 'sky') { const L = SKY.now(S.t); p.x = L.x + p.lx; p.z = L.z + p.lz; p.y = L.y; if (t >= Math.max(MT.LOBBY, p.jumpAt) || t >= MT.JUMP_END) botJump(p); continue; }
      if (p.mode === 'won') { const L = SKY.now(S.t); if (p.lx == null || Math.hypot(p.lx, p.lz) > SKY.R) { const a = X.R() * 6.28; p.lx = Math.cos(a) * 20; p.lz = Math.sin(a) * 20; } p.x = L.x + p.lx; p.z = L.z + p.lz; p.y = L.y; continue; }
      if (p.mode === 'fall' || p.mode === 'glide') { botAir(p, dt); continue; }
      if (p.mode === 'rope') continue;
      if (p.mode === 'drive' && p.car >= 0) { p.ai.think -= dt; if (p.ai.think <= 0) { p.ai.think = 1.5; const m = p.mode; p.mode = 'walk'; botThink(p); p.mode = m; if (p.ai.goal === 'fight' || p.ai.goal === 'evade') p.ai.wp = p.ai.drive.wp; } botDrive(p, dt); continue; }
      if (p.mode === 'walk') { p.ai.think -= dt; if (p.ai.think <= 0) { p.ai.think = lerp(0.9, 0.35, p.skill) + X.R() * 0.3; botThink(p); } botAct(p, dt); }
    }
    // فخاخ ودخان
    for (const s of X.smokes) s.t -= dt; X.smokes = X.smokes.filter((s) => s.t > 0);
    for (const tr of X.traps) for (const p of X.P) if (!tr.done && p.team !== tr.team && p.mode === 'walk' && Math.hypot(p.x - tr.x, p.z - tr.z) < 1.1) { tr.done = true; p.rootT = TOOLS.trap.root; p.chan = null; hit(X.P[tr.by], p, 15, 'trap'); emit(['mTrapHit', p.i]); }
    X.traps = X.traps.filter((tr) => !tr.done);
    // عراك الحبل: الآليين على الحبل يضربون أعداءهم اللي وياهم
    if (X.basket && X.basket.st === 'lift') for (const p of X.P) if (p.bot && p.rider && p.cd <= 0) { const e = X.P.find((q) => q.rider && q.team !== p.team); if (e && X.R() < 0.3 + p.skill * 0.3) { p.face = Math.atan2(e.z - p.z, e.x - p.x); hit(p, e, MT.HIT * 0.9, 'rope'); p.cd = MT.HIT_CD; } }
    stepPathJob();
    stepIsland(dt);
    beamWind(dt);
    stepSpecial(dt);
    stepItems(dt);
    // مكافأة الإعلانات الخاصة
    if (!X.said.legend && t > 300 && countLegendLeft() === 0) { X.said.legend = true; ann('🟡', 'كل القطع الأسطورية انلگت! هسه بس بالسرقة…', 'red'); }
    const o = ev; ev = []; return o;
  }

  /** (5) ريح الشعاع: اللي نازل بالمظلة ما يگدر ينزل ضمن 300 م من شعاع شغّال (الموت ما ينقلك للمعركة) */
  function beamWind(dt) {
    const B = X.basket; if (!B || B.dock || (B.st !== 'lower' && B.st !== 'wait' && B.st !== 'lift')) return;
    for (const p of X.P) {
      if (p.mode !== 'fall' && p.mode !== 'glide') continue;
      const d = D(p, B); if (d >= MT.BEAM_CLEAR) continue;
      const a = d > 0.5 ? Math.atan2(p.z - B.z, p.x - B.x) : p.i, push = Math.min(MT.BEAM_CLEAR - d, 22 * dt);
      if (p.bot) { p.x += Math.cos(a) * push; p.z += Math.sin(a) * push; if (p.ai.land && Math.hypot(p.ai.land.x - B.x, p.ai.land.z - B.z) < MT.BEAM_CLEAR + 20) p.ai.land = { x: B.x + Math.cos(a) * (MT.BEAM_CLEAR + 40), z: B.z + Math.sin(a) * (MT.BEAM_CLEAR + 40) }; }
      else { const h = S.hero; h.x += Math.cos(a) * push; h.z += Math.sin(a) * push; if (!X.windSaid || X.t - X.windSaid > 8) { X.windSaid = X.t; emit(['mBeamWind']); } }
    }
  }
  /** (9) (10) (12) الأغراض: الغائب تطيح أغراضه، الكيس الضايع يرجع لمنطقته، وحامل الأسطوري الزايد مكشوف دائماً */
  function stepItems(dt) {
    X.itemT = (X.itemT || 0) + dt; if (X.itemT < 1) return; const DT = X.itemT; X.itemT = 0;
    const B = X.basket;
    for (const p of X.P) {
      if (p.mode !== 'walk' || !bagCount(p)) continue;
      const T = X.teams[p.team], waiting = ((T.flare || (B && B.team === p.team)) && !T.won) || (p.bot && ['hold', 'guard', 'meet'].includes(p.ai.goal)); // ينتظر الشعاع أو يحرس: مو غائب
      if (!waiting && X.t - p.lastAct > MT.AFK_DROP) { const b = dropBag(p, true); if (b) { b.afk = true; ann('🎒', 'لاعب وگف عن اللعب… أغراضه طاحت بالگاع', 'info'); } p.lastAct = X.t; }
    }
    for (const b of X.bags) {
      const gy = G.H(b.x, b.z), bad = gy - G.SEA < 0.3 || G.water(b.x, b.z, gy + 0.05) || G.slope(b.x, b.z) > 1.0;
      b.lostT = bad ? (b.lostT || 0) + DT : 0;
      if (b.lostT >= MT.LOST_BAG) { // يرجع لمنطقة أندر غرض بيه
        const k = Object.keys(b.items).sort((u, v) => ORD[v].tier - ORD[u].tier)[0], z = ZONE(ORD[k].zones[0]);
        const s = z ? safeSpot(z.x, z.z, Math.min(z.r, 120)) : null;
        if (s) { b.x = s.x; b.z = s.z; b.y = G.H(s.x, s.z); b.lostT = 0; b.t = X.t; emit(['mBagBack', k]); ann('🕊️', `طير أبو جاسم رجّع ${Object.keys(b.items).map((q) => ORD[q].icon).join('')} لـ${z.name}`, 'gold'); }
      }
    }
    // 🕊️ قطعة عقد حاول يوصلها أكثر من واحد وعلگوا: طير أبو جاسم ينقلها لأقرب مكان ينوصل بمنطقتها
    for (const it of X.items) { if (it.taken || (it.hard || 0) < 2) continue; const z = ZONE(ORD[it.order].zones[0]), s = safeSpot(z ? z.x : it.x, z ? z.z : it.z, z ? Math.min(z.r, 150) : 60);
      it.hard = 0; if (!s) continue; it.x = s.x; it.z = s.z; it.y = G.H(s.x, s.z); X.moved = (X.moved || 0) + 1; emit(['mItemMoved', it.order]); if (it.tier >= 2) ann('🕊️', `طير أبو جاسم نقل ${ORD[it.order].icon} لمكان ينوصل`, 'gold'); }
    // (12) فريق شايل أسطوري أكثر من حاجته: الحامل مكشوف للكل
    const legendNeed = need().filter((q) => ORD[q.id].tier === 3).reduce((s, q) => s + q.need, 0);
    X.exposed = [];
    if (legendNeed) for (const T of X.teams) { if (T.won) continue; let n = 0; const hold = []; for (const i of T.members) { const p = X.P[i]; if (p.mode === 'out') continue; const c = Object.entries(p.bag).reduce((s, [k, v]) => s + (ORD[k].tier === 3 ? v : 0), 0); if (c) { n += c; hold.push(p); } }
      if (n > legendNeed) for (const p of hold) X.exposed.push({ i: p.i, x: p.x, z: p.z, legend: true, team: p.team, extra: true }); }
    X.marks = [...(X.eye ? X.eye.marks : []), ...X.exposed.filter((m) => !(X.eye && X.eye.marks.some((e) => e.i === m.i)))];
  }
  /** أرض يابسة مستوية ينوصلها (للكيس الراجع وقطع العقد المنقولة) */
  function safeSpot(x, z, r) {
    for (let k = 0; k < 120; k++) { const a = X.R() * 6.28, rr = Math.sqrt(X.R()) * r * (1 + k / 60), qx = x + Math.cos(a) * rr, qz = z + Math.sin(a) * rr, y = G.H(qx, qz);
      if (y - G.SEA < 0.6 || G.water(qx, qz, y + 0.05) || G.slope(qx, qz) > 0.45 || G.I.reserved(qx, qz) || G.houseAt(qx, qz, 1.5)) continue;
      const [cx, cz] = G.collide(qx, qz, 0.8); if (Math.hypot(cx - qx, cz - qz) > 0.01) continue;
      if (!G.reachable || G.reachable(qx, qz)) return { x: qx, z: qz }; }
    return null;
  }

  // ================================================================ 💰 النهاية والفلوس
  function finish(why) {
    if (X.over) return; X.over = true;
    // الترتيب: الفايزين حسب وصولهم، والباقين حسب قيمة الأغراض بيدهم
    const val = (t) => { const h = teamHave(t.i); return need().reduce((s, q) => s + Math.min(h[q.id], q.need) * TIERS[ORD[q.id].tier].unit, 0); };
    const order = [...X.teams].sort((a, b) => (a.won || 99) - (b.won || 99) || val(b) - val(a));
    const res = order.map((T, rank) => {
      const pot = T.won ? MT.POT[T.won - 1] : 0, mem = T.members.map((i) => X.P[i]);
      const active = mem.filter((p) => X.t - p.lastAct < MT.AFK || p.pts > 0 || T.won), totalPts = mem.reduce((s, p) => s + (active.includes(p) ? p.pts : 0), 0) || 1;
      const floor = MT.FLOOR * pot, rest = pot - floor * active.length;
      const shares = mem.map((p) => { const a = active.includes(p); let c = 0; if (pot) c = a ? floor + rest * (p.pts / totalPts) : 0; else c = a ? Math.min(600, 50 + 20 * p.pts) : 0; c += T.bonus ? (a ? T.bonus * ((p.pts + 1) / (totalPts + mem.length)) : 0) : 0; return { i: p.i, name: p.name, pts: p.pts, coins: Math.round(c), afk: !a, stats: p.stats }; });
      return { team: T.i, rank: rank + 1, won: T.won, value: val(T), pot, bonus: T.bonus, shares };
    });
    X.result = { why, t: Math.round(X.t), winners: X.winners.slice(), teams: res, mine: res.find((r) => r.team === 0) };
    emit(['mEnd', why]);
  }

  // ================================================================ واجهة المحاكاة (اللاعب)
  /** 🚪 أقرب باب لـ p (بنفس طابق البيت) */
  function doorNear(p, r) { const st = G.houseAt(p.x, p.z, 2.5); if (!st || !st.layout) return null; const c = Math.cos(st.rot || 0), sn = Math.sin(st.rot || 0); let best = null, bd = r;
    for (const d of st.layout.doors) { if (d.noLeaf || Math.abs(p.y - st.y - (d.y || 0)) > 1.2) continue; const x = st.x + d.lu * c - d.lv * sn, z = st.z + d.lu * sn + d.lv * c, dd = Math.hypot(p.x - x, p.z - z); if (dd < bd) { bd = dd; best = { d, x, z, st }; } } return best; }
  /** 🌴 أقرب نخلة (جذعها) ضمن r — نفس شكل الرسم: palmGeo ارتفاعه 5.75 × 2.4 × الحجم، ومايل 1.1 لجهة ry */
  const PALM_SITES = G.I.sites.filter((q) => q.kind === 'palm');
  function palmNear(p, r) { let best = null, bd = r; const look = (it, s, ry, y) => { const d = Math.hypot(it.x - p.x, it.z - p.z); if (d >= bd || Math.abs(p.y - y) > 1.2) return; bd = d; best = { x: it.x, z: it.z, y, s, ry }; };
    for (const q of PALM_SITES) look(q, q.s || 1, 0, q.y);
    const VC = G.VC, ci = Math.floor(p.x / VC), cj = Math.floor(p.z / VC); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = G.vegCell(ci + i, cj + j); for (const it of c.items) if (it.t === 'palm') look(it, it.s, it.ry || 0, it.y); }
    if (!best) return null; const H = 5.75 * 2.4 * best.s, h = H - 1.7, f = h / H, lx = 1.1 * 2.4 * best.s * Math.pow(f, 1.6), c = Math.cos(best.ry), sn = Math.sin(best.ry);
    const tx = best.x + lx * c, tz = best.z - lx * sn, ax = p.x - best.x, az = p.z - best.z, al = Math.hypot(ax, az) || 1; // الكتف لاصگ بالجذع من جهتك
    return { ...best, h: h - (p.y - best.y), tx: tx + (ax / al) * 0.38, tz: tz + (az / al) * 0.38 }; }
  function near() {
    const p = X && X.P[0], h = S.hero; if (!X || X.over || !p) return null;
    if (p.mode === 'down') return { id: 'mwait', label: `😵 مدوّخ… ${Math.ceil(p.downT)} ث`, r: 0 };
    if (h.mode !== 'walk' || h.air) return null;
    if (p.chan && p.chan.kind === 'bag') return { id: 'mbagwait', label: `🎒 دا تاخذ الكيس… ${Math.min(99, Math.round((p.chan.t / p.chan.dur) * 100))}%`, r: 0 };
    const B = X.basket;
    if (B && !p.rider && D(p, B) < 3.4 && Math.abs(p.y - B.by) < 3 && (B.st === 'wait' || (B.st === 'lift' && B.t < MT.GRAB))) return { id: 'mboard', label: B.st === 'lift' ? '✨ ادخل الشعاع قبل لا يسكّر!' : '✨ ادخل الشعاع', r: 3.4 };
    if (p.rider && B && B.st === 'wait') return { id: 'munboard', label: `✨ بالشعاع… ${teamComplete(0, true) ? 'الجزيرة تسحبك بعد ثواني' : 'عقدكم ناقص!'}`, r: 0 };
    let best = null, bd = 1e9;
    for (const b of X.bags) { const d = D(p, b); if (d < 2.6 && d < bd) { bd = d; best = { id: 'mbag', label: `🎒 خذ الكيس (${Object.entries(b.items).map(([k, n]) => ORD[k].icon + (n > 1 ? n : '')).join(' ')})`, r: 2.6, b }; } }
    for (const q of X.P) { if (q === p || q.team !== 0) continue; const d = D(p, q); if (d > 2.6 || d > bd) continue;
      if (q.mode === 'down') { bd = d; best = { id: 'mrevive', label: `🤝 گوّم ${q.name}`, r: 2.6 }; }
      else if (q.mode === 'walk' && bagCount(p)) { bd = d; best = { id: 'mgive', label: `🎒 أعطِ أغراضك لـ ${q.name}`, r: 2.6, q }; }
      else if (q.mode === 'walk' && bagCount(q)) { bd = d; best = { id: 'mtake', label: `🎒 خذ أغراض ${q.name}`, r: 2.6, q }; } }
    if (X.special && !X.special.done) for (const it of X.special.items) { if (it.taken) continue; const d = D(p, it); if (d < 2.4 && d < bd) { bd = d; best = { id: 'mspec', label: `🎯 خذ ${ORD[X.special.id].icon} (الطلب الخاص)`, r: 2.4, it }; } }
    for (const c of X.cars) { if (c.linked || c.driver >= 0 || c.dead) continue; const d = D(p, c); if (d < 3.6 && d < bd) { bd = d; best = { id: 'mcar', label: '🛻 اركب البكب', r: 3.6, c }; } }
    for (const c of X.crates) { if (c.taken || (c.zbl ? c.zbl <= (p.zbl || 1) : p.tools.length >= 3) || (c.house && Math.abs(p.y - c.y) > 1.5)) continue; const d = D(p, c); if (d < 2.4 && d < bd) { bd = d; best = { id: 'mcrate', label: `${c.cellar ? '🕳️ من صندوق السرداب:' : c.house === 'cupboard' ? '🗄️ من الدولاب:' : c.house === 'chest' ? '🧳 من الصندوق:' : '🧰'} خذ ${c.zbl ? `🧺 زبيل أكبر (${MT.ZBL[c.zbl - 1]} قطع)` : `${TOOLS[c.tool].icon} ${TOOLS[c.tool].name}`}`, r: 2.4, c }; } }
    if (!best) { const dn = doorNear(p, 1.7); if (dn) best = { id: 'mdoor', label: dn.d.kep ? (dn.d.open ? '🏪 نزّل كبنك الدكان' : '🏪 ارفع كبنك الدكان') : dn.d.win ? (dn.d.open ? '🪟 سد الكبنك' : '🪟 افتح الكبنك') : dn.d.open ? '🚪 سد الباب' : '🚪 افتح الباب', r: 1.7, dn }; }
    if (!best && h.mode === 'walk' && (h.pose || 'stand') === 'stand') { const pm = palmNear(p, 1.3); if (pm) best = { id: 'mpalm', label: '🌴 اصعد النخلة (5 ث)', r: 1.3, pm }; }
    if (!best && h.mode === 'walk' && G.CABLE) { let bd = 2.6; G.CABLE.legs.forEach((lg, li) => lg.ends.forEach((e, k) => { const d = Math.hypot(p.x - e.x, p.z - e.z); if (Math.abs(p.y - e.y) > 1.5 || d > bd) return; bd = d; // 🚡 أقرب كابينة واكفة بالمحطة
      best = { id: 'mcable', label: `🚡 اركب ${lg.names[k]} (${Math.round(lg.L / lg.v)} ث، مكشوف)`, r: 2.6, li, dir: k === 0 ? 1 : -1 }; })); }
    const T = X.teams[0];
    if (!best && teamComplete(0) && !T.won && !T.flare && !X.dock) best = { id: 'flare', label: X.t < MT.FLARES ? `🎆 الشعلة تنفتح بعد ${Math.ceil(MT.FLARES - X.t)} ث` : '🎆 أطلق الشعلة الذهبية', r: 0 };
    return best;
  }
  function interact(id) {
    if (!X || X.over) return false; const p = X.P[0];
    if (id === 'mboard') return board(p);
    if (id === 'mwait' || id === 'munboard' || id === 'mbagwait') return true;
    const n = near(); if (!n || n.id !== id) return false;
    if (id === 'mbag') { p.chan = { kind: 'bag', b: n.b, t: 0, dur: n.b.from === p.team ? MT.STEAL[0] : MT.STEAL[1] }; emit(['mBagChan', p.chan.dur]); return true; } // (11) ياخذ وقت
    if (id === 'mgive') return give(p, n.q);
    if (id === 'mtake') return give(n.q, p);
    if (id === 'mrevive') { const q = X.P.find((qq) => qq.team === 0 && qq.mode === 'down' && D(qq, p) < 2.6); if (q) { q.revT = MT.REVIVE; } return !!q; }
    if (id === 'mspec') { n.it.taken = true; addToBag(p, n.it.order); act(p); emit(['mSpecGot']); return true; }
    if (id === 'mcar') { // السيارة الفيزيائية تنتقل لمكان هالبكب (والبكب القديم يرجع يتوقف بمكانها)
      const old = X.cars.find((c) => c.linked); if (old) { const pc = sim.car; Object.assign(old, { x: pc.x, z: pc.z, yaw: pc.yaw, y: G.H(pc.x, pc.z), linked: false }); }
      n.c.linked = true; sim.useCarAt(n.c.x, n.c.z, n.c.yaw); act(p); return true; }
    if (id === 'mpalm') { const ok = sim.climbPalm(n.pm); if (ok) act(p); return ok; }
    if (id === 'mcable') { const ok = sim.rideCable(n.li, n.dir); if (ok) act(p); return ok; }
    if (id === 'mdoor') { const { d, x, z } = n.dn; if (d.open && X.P.some((q) => (q.mode === 'walk' || q.mode === 'down') && Math.hypot(q.x - x, q.z - z) < 0.75)) { emit(['mDoorBlocked']); return false; } d.open = !d.open; emit(['mDoor', d.open, x, z]); act(p); return true; }
    if (id === 'mcrate') { n.c.taken = true; if (n.c.zbl) { p.zbl = Math.max(p.zbl || 1, n.c.zbl); emit(['mZbl', MT.ZBL[p.zbl - 1]]); } else { p.tools.push(n.c.tool); emit(['mTool', n.c.tool]); } act(p); return true; }
    return false;
  }
  function objective() {
    const p = X.P[0], T = X.teams[0], h = S.hero;
    if (X.over) return '🏁 خلصت الجولة';
    if (T.won) return `🏆 فريقك رجع للسما (المركز ${T.won})! تفرّج على الباقين ☁️`;
    if (p.mode === 'out') return p.rejumpOK ? '☁️ تگدر تنط من جديد — امشِ لمنصة 🪂' : isFinite(p.outT) ? `☁️ وگعت 3 مرات… تنط من جديد بعد ${Math.ceil(p.outT)} ث` : '☁️ فات وقت الرجعة — تفرّج على جماعتك، وإذا فازوا تفوز وياهم';
    if (p.mode === 'down') return `😵 مدوّخ ${Math.ceil(p.downT)} ث — زميلك يگدر يگوّمك`;
    if (X.t < MT.LOBBY) return `📜 اقرا العقد بلوحة أبو جاسم — القفز بعد ${Math.ceil(MT.LOBBY - X.t)} ث`;
    if (h.mode === 'sky') return `🪂 نط من منصة! (الكل ينطرد بعد ${Math.max(0, Math.ceil(MT.JUMP_END - X.t))} ث)`;
    const B = X.basket;
    if (p.rider) return '✨ الجزيرة دا تسحبك بالشعاع… اللي عقده ناقص يطيح!';
    if (teamComplete(0)) {
      if (X.dock) return '⛰️ العقد كامل! الجزيرة راسية فوك القمة — اطلع ووگف بالشعاع ✨';
      if (T.flare) return B && B.team === 0 ? (B.st === 'wait' ? `✨ الشعاع نزل! اللي يوگف بيه لازم يكون وياهم العقد كامل` : '☁️ الجزيرة جاية لشعلتكم — احموا الحامل!') : '🎆 شعلتكم بالطابور… الجزيرة تجاوب شعلة وحدة بالمرة';
      return X.t < MT.FLARES ? `📦 العقد كامل! الشعلات تنفتح بعد ${Math.ceil(MT.FLARES - X.t)} ث — اختبوا واحموا الأغراض` : '🎆 العقد كامل! أطلق الشعلة الذهبية';
    }
    if (outStorm(p)) return '🌪️ إنت بالعجاجة! ارجع للنص';
    const have = teamHave(0), miss = need().filter((q) => have[q.id] < q.need);
    const sp = X.special; if (sp && p.bag[sp.id]) return `🎯 وصّل ${ORD[sp.id].icon} لأقرب بسطة لأبو جاسم! (${Math.ceil(sp.end - X.t)} ث)`;
    return `🔎 ناقصكم: ${miss.map((q) => ORD[q.id].icon + (q.need - have[q.id] > 1 ? '×' + (q.need - have[q.id]) : '')).join(' ')}`;
  }
  const api = {
    get X() { return X; }, start, step, sync: () => { if (X && !X.over) syncPlayer(); }, near, interact, doorNear: (p) => doorNear(p, 1.7), objective, attack: () => X && attack(X.P[0]), useTool: () => X && useTool(X.P[0]),
    ping, nextTool: () => { if (!X) return; const p = X.P[0]; if (p.tools.length) p.tool = (p.tool + 1) % p.tools.length; },
    fire: () => X && fire(X.P[0]), board: () => X && board(X.P[0]),
    playerTeamReady: () => !!X && teamComplete(0) && !X.teams[0].won,
    onPick: (it) => X && pickItem(X.P[0], it), jumpLocked: () => !!X && (X.t < MT.LOBBY || (X.P[0].mode === 'out' && !X.P[0].rejumpOK) || X.teams[0].won > 0),
    teamHave, teamComplete, carrierOf, phaseOf, PHASE_NAME, bagCount, stormR,
    end: () => X && finish('quit'), stop: () => { X = null; S.match = null; S.flare = null; SKY.live.on = false; if (G.wetState) G.wetState.wet = false; },
  };
  return api;
}
