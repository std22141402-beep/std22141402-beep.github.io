/**
 * ⚔️ «سباق أبو جاسم» — جولة تنافسية لـ 100 لاعب (اللاعب + 99 آلي) على نفس الجزيرة
 *
 * الحلقة: ساحة السماء (انتظار) ← القفز ← الجمع والصيد ← 🎆 الشعلات (من الدقيقة 16) ← ⛰️ الرسو على القمة (36:00) ← النهاية (20:00)
 * - العقد: 6 أغراض للكل. الأسطوري 3 قطع بس ⇒ بس 3 فرق تگدر تكمّل وترجع للسما.
 * - 🩸 الدم 100 (ما يرجع وحده)، دروع وعلاج وطاقة، 4 أسلحة بطلقة حقيقية. الفردي: الدم صفر = طرد. الفرق: وگعة ونزيف وإنعاش وإجهاز.
 * - الطرد: أغراض العقد كلها + نص العلاج تطيح بكيس، ترجع لساحة السما وتنط من جديد (30 ث وتطول) لحد الدقيقة 30.
 * - الشعلة: الجزيرة تجاوب شعلة وحدة بالمرة (الأقرب أول) ← سلّة ← أول 8 ث من الصعود الحبل مفتوح للكل ← على 25 م الحبل يطرد اللي فريقه ناقص.
 * - منو يصعد: يقرره اللعب نفسه — القاعدة بس إن اللي بالشعاع وياهم العقد كامل. الآليين: اللي شايل قطع يصعد، وقسم من الفرق كلهم يصعدون (طبعهم).
 * - الطلب الخاص، العاصفة (العجاجة)، النقاط والفلوس حسب المساهمة، والإعلانات بلا أسماء.
 *
 * كل شي هنا حتمي (seed) حتى الفحوصات تعيد نفس الجولة.
 */
import { makeContract, spawnContract, byId as ORD, TIERS, CATALOG } from './orders.js';
import { toWorld } from './houses.js';
import { GUNS, AMMO, HEALS, ARMOR, BLOOD, VEH, PRIMARY, GRAV, rawDamage, armorCut, enRegen, healOK, bestHeal, applyHeal, makeKit, normKit, ammoCap, NADES, NADE_IDS, NADE_V, limOf, nadeCount, CASH, SHOP_BY, hitBody, partCenter, segBox, segCyl, segSphere, matPass, dropAt, runOverDmg } from './combat.js';

const BEAM_R = 3.4; // نص قطر الشعاع على الأرض
export const MT = {
  ZBL: [6, 9, 12], // 🧺 الزبيل: سعته من قطع العقد (3 مستويات — الأكبر تلگاه بالدواليب والصناديق)
  LOBBY: 60, JUMP_END: 150, FLARES: 960, DOCK: 2160, END: 2400, // ⏱️ جولة 40 دقيقة: ~13 دقيقة جمع قبل الشعلات (والأغراض متفرّقة)، ورسو القمة بالدقيقة 36
  HIT: 18, HIT_CD: 0.7, HIT_R: 2.4, // 👊 اللكمة (إذا خلص الرصاص) والعصا
  HEAR: 80, // 🔊 صوت الرمي والسيارات ينسمع (وينشاف بالشاشة) ضمن 80 م
  FAR: 600, // 🤖 معارك الآليين البعيدة عنك أكثر من 600 م تنحسب بالنتيجة كل ثانيتين (بلا رصاص فعلي)
  WAIT: 45, LOWER: 9, LIFT: 16, GRAB: 8, KICK_H: 25,
  POT: [10000, 6000, 3500], FLOOR: 0.1, AFK: 180,
  PTS: [1, 3, 6, 10],
  SPECIAL_AT: [1080, 1380], SPECIAL_DUR: 240, SPECIAL_PRIZE: 1000,
  // 🔒 سد الثغرات (الدراسة: قسم «الثغرات»)
  WAIT_MAX: 60, FLARE_CD: 90, // (2) الجزيرة ما تنحجز أكثر من دقيقة، والشعلة الفاشلة تنتظر دقيقة ونص
  GUARD_R: 9, GUARD_KICK: 5, // (6) الحرس يطلّع اللي عقده ناقص بعد 5 ث
  END_GRACE: 20, // (7) اللي بنص الشعاع يلحگ يوصل (الصعود 16 ث + هامش)
  OUT_BASE: 30, OUT_STEP: 15, OUT_MAX: 90, OUT_DECAY: 300, TEAM_OUT: 75, FREE_OUT_END: 1800, // (8) الرجعة: 30 ث وكل طرد +15 (أقصاها 90)، كل 5 دقايق بلا طرد تنزل خطوة، الفريق كله انطرد ⇒ سوة بعد 75 ث، وبعد الدقيقة 30 ماكو
  BEAM_CLEAR: 300, // (5) محد ينزل بالمظلة ضمن 300 م من شعاع شغّال
  AFK_DROP: 120, // (9) الغائب تطيح أغراضه
  LOST_BAG: 60, // (10) الكيس الضايع يرجع لمنطقته
  STEAL: [1, 2], // (11) أخذ الكيس: فريقك ثانية، الغريب ثانيتين
  LAND_PROT: 5, // (14) حماية الهبوط
  CAR_HIT_V: 3, // (1) السايق ينضرب إذا السيارة شبه واكفة
  // 💰💣 المرحلة 4: الاقتصاد والقنابل والإشارات
  STALLS: ['fajr', 'village', 'mudhif', 'light', 'huts', 'fort', 'bay', 'plateau', 'groves', 'oaks', 'wheat', 'lake'], STALL_N: 8, STALL_R: 3.4, // 🏪 8 بسطات لأبو جاسم معلّمة عالخريطة
  DROPS: [720, 1200], DROP_H: 220, DROP_FALL: 32, // 📦 صندوقين إمداد (الدقيقة 12 و20) ينزلون بمظلة ~32 ث، ويبينون للكل
  WANTED: 180, KITE_CD: 180, KITE_R: 250, KITE_T: 10, SELFREV: 8, // 🎯 المطلوب 3 دقايق، 🪁 الطيارة تكشف 250 م لـ 10 ث (مرة كل 3 دقايق للفريق)، 💉 الإنعاش الذاتي 8 ث
  LOOT_N: 1700, LOOT_R: 1.4, LOOT_CELL: 32, // 🎁 نقاط غنائم متفرّقة (تنلقط تلقائياً لمن تمر عليها)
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
      const mk = (o) => { const V = VEH[o.kind]; return { i: cars.length, v: 0, driver: -1, linked: false, pass: [], hp: V.hp, dead: false, burnT: 0, gy: o.y, ...o }; };
      const gc = sim.car; cars.push(mk({ kind: 'buggy', x: gc.home.x, z: gc.home.z, yaw: gc.home.yaw, y: G.H(gc.home.x, gc.home.z), linked: true }));
      const VIL = new Set(['fajr', 'village', 'huts', 'mudhif', 'marsh', 'pearl', 'light', 'lake']); // 🛺 الستوتة بالقرى والدروب الضيقة
      for (let k = 0; cars.length < 30 && k < 400; k++) { const z = G.I.zones.find((q) => q.id === hubs[k % hubs.length]); if (!z) continue; const a = RR() * 6.28, r = 30 + RR() * Math.min(160, z.r * 0.4), x = z.x + Math.cos(a) * r, zz = z.z + Math.sin(a) * r, y = G.H(x, zz);
        if (y - G.SEA < 0.8 || G.water(x, zz, y + 0.05) || G.slope(x, zz) > 0.22 || G.I.reserved(x, zz) || cars.some((c) => Math.hypot(c.x - x, c.z - zz) < 60)) continue;
        const kr = RR(), kind = VIL.has(z.id) ? (kr < 0.55 ? 'tuk' : kr < 0.8 ? 'pickup' : 'buggy') : kr < 0.15 ? 'tuk' : kr < 0.55 ? 'pickup' : 'buggy';
        cars.push(mk({ kind, x, z: zz, yaw: RR() * 6.28, y })); }
      // 🛶 المشاحيف بالهور والبحيرة، و🚤 الزوارق عالبحر (يم الخليج واللؤلؤ والمنارة): ماي غميج وجنبه گاع تركب منها
      const deepAt = (x, zz) => { const g = G.H(x, zz), w = G.water(x, zz, g + 0.05); return w && (w.kind === 'sea' || w.kind === 'lake' || w.kind === 'marsh') && w.level - g > 0.7 ? w : null; };
      const landNear = (x, zz) => { for (let a = 0; a < 6.28; a += 0.4) for (const r of [3, 5, 8]) { const sx = x + Math.cos(a) * r, sz = zz + Math.sin(a) * r, g = G.H(sx, sz); if (!G.water(sx, sz, g + 0.05) && g > G.SEA + 0.25) return a; } return null; };
      for (const [zid, kind, n] of [['marsh', 'mash', 4], ['lake', 'mash', 2], ['bay', 'boat', 2], ['pearl', 'boat', 2], ['light', 'boat', 1]]) { const z = G.I.zones.find((q) => q.id === zid); if (!z) continue; let got = 0;
        for (let k = 0; got < n && k < 900; k++) { const a = RR() * 6.28, r = RR() * z.r * 1.1, x = z.x + Math.cos(a) * r, zz = z.z + Math.sin(a) * r, w = deepAt(x, zz); if (!w) continue; const la = landNear(x, zz); if (la == null || cars.some((c) => Math.hypot(c.x - x, c.z - zz) < 40)) continue;
          cars.push(mk({ kind, x, z: zz, yaw: la + Math.PI / 2, y: w.level, gy: w.level, water: w.kind })); got++; } } }
    sim.parkCar(cars[0].x, cars[0].z, cars[0].yaw);
    const P = [], RK = rng(seed ^ 0x6b17); // (عدّة الآليين من رقم عشوائي مستقل: ما تغيّر باقي الجولة)
    const teams = [];
    for (let t = 0; t < nT; t++) teams.push({ i: t, members: [], won: 0, flare: null, ride: R() < 0.4 ? 'all' : 'carrier', bonus: 0, color: `hsl(${Math.round((t * 137.5) % 360)},70%,55%)` });
    teams[0].ride = 'carrier';
    for (let i = 0; i < nT * size; i++) {
      const t = Math.floor(i / size), bot = i !== 0;
      const sp = SKY.spawn, a = R() * Math.PI * 2, rr = 14 + R() * 50;
      const p = { i, team: t, bot, name: bot ? NAMES[i % NAMES.length] + (i >= NAMES.length ? ' ' + (Math.floor(i / NAMES.length) + 1) : '') : 'إنت', skin: SKINS[Math.floor(R() * SKINS.length)],
        mode: 'sky', lx: bot ? Math.cos(a) * rr : sp.x, lz: bot ? Math.sin(a) * rr : sp.z, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, face: R() * 6.28, speed: 0, air: false,
        hitT: 99, knocks: 0, outT: 0, rootT: 0, bag: {}, pts: 0, lastAct: 0, tools: [], tool: 0, cd: 0, chan: null, rider: false,
        skill: 0.45 + R() * 0.55, aggro: 0.15 + R() * 0.6, jumpAt: MT.LOBBY + 4 + R() * 70, ai: { st: 'sky', t: 0, think: R() * 0.5, wp: null, foe: -1, want: -1, foeVisT: -99 }, stats: { picks: 0, steals: 0, knocks: 0, kills: 0, dmg: 0, revives: 0, carried: 0, cash: 0, spent: 0, nades: 0 } };
      // 🔫 العدّة: سلاحين رئيسيين + مسدس (الآلي حسب شخصيته: العدواني رشاشة وهجومية، والحذر الماهر قناص وهجومية)
      const kit = bot ? botKit(p, RK) : normKit(o.kit);
      Object.assign(p, makeKit(kit), { kit, nadeSel: kit.nades[0], cash: 0, cook: null, blindT: 0, selfRev: 0, selfRevT: -1, wanted: null, hp: BLOOD.HP, en: 0, cur: 0, fireT: 0, relT: 0, swapT: 0, spray: 0, healing: null, bleed: 0, bleedRate: 0, reviving: -1, revT: 0, drag: -1, shotT: -99, outStep: 0, lastOut: -999 });
      P.push(p); teams[t].members.push(i);
    }
    X = { myBoat: -1, seed, R, mode: o.mode || 'solo', size, t: 0, c, items, crates, cars, bags: [], P, teams, winners: [], flares: [], shots: [], fx: [], feed: [], why: {}, aim: new Array(P.length).fill(0), basket: null, dock: false,
      night: !!o.night, weather: o.weather || 'clear', storm: { x: M.x + (R() - 0.5) * 300, z: M.z + (R() - 0.5) * 300, r: 9999 }, special: null, specialAt: lerp(MT.SPECIAL_AT[0], MT.SPECIAL_AT[1], R()),
      smokes: [], traps: [], pings: [], over: false, result: null, phase: 'lobby', said: {}, legendKnown: new Set(),
      nades: [], fires: [], drops: [], dropN: 0, kites: [], stalls: [], loot: [], lootG: new Map() };
    X.stalls = placeStalls(seed); placeLoot(seed); // 🏪 البسطات و🎁 الغنائم
    // نخلي محاكاة العالم تعرف: عقد الجولة يحل محل عقد اليوم
    S.contract = { day: 0, c, items, got: Object.fromEntries(c.orders.map((q) => [q.id, 0])), delivered: false, pay: { base: 0, bonus: 0, total: MT.POT[0] }, match: true };
    S.flare = null; SKY.live.on = false; S.match = api; S.chan = null; S.track = null; if (G.wetState) G.wetState.wet = X.weather === 'rain';
    sim.enterSky(); if (sim.setTools) sim.setTools({ ...(S.tools || {}), rope: true, boots: true }); // بالسباق: حبل التسلّق والجزمة للكل (الجبل يتصعد من كل الجهات)
    emit(['mStart', X.mode, X.size, nT]);
    ann('⚔️', `سباق أبو جاسم بدا! ${nT} ${X.size === 1 ? 'لاعب' : 'فريق'} — اقرا العقد 📜، والقفز ينفتح بعد دقيقة`, 'gold');
    return X;
  }

  /** 🤖 عدّة الآلي حسب طبعه: العدواني قريب (رشاشة/شوزن + هجومية)، الماهر الحذر بعيد (قناص/نصف آلية + هجومية)، والباقي خليط */
  const BOT_KITS = { rush: [['ump', 'm416'], ['vector', 'akm'], ['s12k', 'm416'], ['s1897', 'akm'], ['ump', 'akm'], ['vector', 'm416']], snipe: [['kar', 'm416'], ['m24', 'akm'], ['sks', 'ump'], ['mini14', 'm416'], ['slr', 'vector'], ['kar', 'akm']], mid: [['m416', 'kar'], ['akm', 'ump'], ['m416', 'mini14'], ['akm', 's1897'], ['m416', 'vector'], ['akm', 'sks'], ['m416', 'ump']] };
  function botKit(p, R) { const pool = p.aggro > 0.55 ? BOT_KITS.rush : p.skill >= 0.7 && p.aggro < 0.45 ? BOT_KITS.snipe : BOT_KITS.mid, r = R(); return normKit({ prim: pool[Math.floor(R() * pool.length)], nades: r < 0.45 ? ['frag', 'smoke'] : r < 0.7 ? ['frag', 'frag'] : r < 0.88 ? ['frag', 'molo'] : ['smoke', 'stun'] }); }
  /** 🏪 بسطات أبو جاسم: 8 بأرض مستوية يابسة بقلب مناطق معروفة (معلّمة عالخريطة) */
  function placeStalls(seed) {
    const RS = rng(seed ^ 0x57a1), out = [];
    for (const id of MT.STALLS) { if (out.length >= MT.STALL_N) break; const z = G.I.zones.find((q) => q.id === id); if (!z) continue;
      for (let k = 0; k < 160; k++) { const a = RS() * 6.28, r = Math.sqrt(RS()) * Math.min(90, z.r * 0.5) * (1 + k / 80), x = z.x + Math.cos(a) * r, zz = z.z + Math.sin(a) * r, y = G.H(x, zz);
        if (y - G.SEA < 0.8 || G.water(x, zz, y + 0.05) || G.slope(x, zz) > 0.25 || G.I.reserved(x, zz) || G.houseAt(x, zz, 3)) continue;
        const [cx, cz] = G.collide(x, zz, 2.2); if (Math.hypot(cx - x, cz - zz) > 0.01 || (G.reachable && !G.reachable(x, zz))) continue;
        out.push({ i: out.length, id: z.id, name: z.name, x, z: zz, y, rot: RS() * 6.28 }); break; } }
    return out;
  }
  /** 🎁 نقاط الغنائم: يم البيوت (3 لكل بيت) والباقي متفرّق (أكثرها بالمناطق) — رصاص، علاج، قنابل، فلوس، ونادراً درع */
  function placeLoot(seed) {
    const RL = rng(seed ^ 0x1007), L = X.loot, ok = (x, z) => { const y = G.H(x, z); if (y - G.SEA < 0.6 || G.water(x, z, y + 0.05) || G.slope(x, z) > 0.7 || G.I.reserved(x, z) || G.houseAt(x, z, 1.0)) return null; const [cx, cz] = G.collide(x, z, 0.5); return Math.hypot(cx - x, cz - z) > 0.01 ? null : y; };
    const add = (x, z) => { const y = ok(x, z); if (y == null) return; const r = RL(), H = RL(), N = RL();
      const it = r < 0.38 ? { k: 'ammo' } : r < 0.71 ? { k: 'heal', h: H < 0.5 ? 'band' : H < 0.7 ? 'drink' : H < 0.85 ? 'kit' : H < 0.95 ? 'pill' : 'med' } : r < 0.85 ? { k: 'nade', n: N < 0.4 ? 'frag' : N < 0.7 ? 'smoke' : N < 0.85 ? 'stun' : 'molo' } : r < 0.96 ? { k: 'cash', v: 50 + Math.round(RL() * 10) * 10 } : { k: 'armor', a: H < 0.5 ? 'helm' : 'vest' };
      const o = { i: L.length, x, y, z, taken: false, ...it }; L.push(o); const key = Math.floor(x / MT.LOOT_CELL) + ',' + Math.floor(z / MT.LOOT_CELL); let c = X.lootG.get(key); if (!c) X.lootG.set(key, (c = [])); c.push(o); };
    for (const st of G.I.sites) { if (!st.layout || L.length >= MT.LOOT_N * 0.45) continue; const R0 = Math.max(st.layout.W, st.layout.D) / 2 + 2; for (let k = 0; k < 3; k++) { const a = RL() * 6.28, r = R0 + RL() * 5; add(st.x + Math.cos(a) * r, st.z + Math.sin(a) * r); } }
    const zs = G.I.zones.filter((z) => z.r > 30);
    for (let k = 0; k < MT.LOOT_N * 3 && L.length < MT.LOOT_N; k++) { if (RL() < 0.6 && zs.length) { const z = zs[Math.floor(RL() * zs.length)], a = RL() * 6.28, r = Math.sqrt(RL()) * z.r; add(z.x + Math.cos(a) * r, z.z + Math.sin(a) * r); } else add((RL() - 0.5) * G.HALF * 1.8, (RL() - 0.5) * G.HALF * 1.8); }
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
  /** 🌾 كثافة الحشيش الطويل تحت اللاعب: محفوظة ونعيد حسابها بس إذا تحرّك نص متر (چانت تنحسب لكل آلي يفتّش × كل لاعب) */
  const tgAt = (q) => { if (q._tgx === undefined || Math.abs(q.x - q._tgx) + Math.abs(q.z - q._tgz) > 0.5) { q._tgx = q.x; q._tgz = q.z; q._tg = G.tallGrassAt ? G.tallGrassAt(q.x, q.z) : 0; } return q._tg; };
  const hid = (q, d) => d > 6.5 && (q.speed || 0) < 3.8 && tgAt(q) > 0.5;
  const enemies = (p) => X.P.filter((q) => q.team !== p.team && ground(q) && q.mode !== 'down');
  const phaseOf = (t) => (t < MT.LOBBY ? 'lobby' : t < MT.JUMP_END ? 'jump' : t < MT.FLARES ? 'collect' : t < MT.DOCK ? 'flares' : t < MT.END ? 'dock' : 'end');
  const PHASE_NAME = { lobby: '☁️ ساحة السماء', jump: '🪂 القفز', collect: '🔎 الجمع والصيد', flares: '🎆 الشعلات', dock: '⛰️ الرسو على القمة', end: '🏁 النهاية' };
  /** 💬 رسائل الزملاء الآليين (لفريق اللاعب بس، مو كثير) */
  function chat(p, text) { if (!p.bot || p.team !== 0 || X.t - (p.chatT || -99) < 6) return; p.chatT = X.t; emit(['mChat', p.i, text]); }
  /** 📍 علامات الفريق وأوامره والعبارات السريعة — الزملاء الآليين يستجيبون (وكل واحد يرد بكلمة) */
  const PING = {
    item: ['🎒', 'جاي آخذه!'], enemy: ['⚠️', 'شفته! جاي أساعدك'], place: ['📍', 'تمام، رايح هناك'],
    come: ['📣', 'جاي وراك! 🏃'], hold: ['🏰', 'ماشي، أحمي هنا'], guard: ['🛡️', 'دا أحميك!'], carry: ['🟡', 'خذ، إنت شيل!'], flare: ['🎆', 'أطلّعها!'], cancel: ['✋', 'تمام، رجعت لشغلي'],
    retreat: ['🏃', 'انسحبنا!'], push: ['⚔️', 'يلا نهجم!'], heal: ['🩹', 'جايك بعلاج!'], ammo: ['🔸', 'جايك برصاص!'], ok: ['👍', '👍'],
  };
  /** kind = نوع العلامة/الأمر، at = نقطة (من مؤشر الشاشة) — بلاها گدّامك 12 م */
  function ping(kind, at = null) {
    if (!X || !PING[kind]) return false; const p = X.P[0], fwd = kind === 'enemy' || kind === 'item' || kind === 'place' ? 12 : 0, fx = at ? at.x : p.x + Math.cos(p.face) * fwd, fz = at ? at.z : p.z + Math.sin(p.face) * fwd;
    X.pings = X.pings.filter((q) => X.t - q.t < 20); if (kind !== 'cancel' && kind !== 'ok') X.pings.push({ kind, icon: PING[kind][0], x: fx, z: fz, y: at && at.y != null ? at.y : G.H(fx, fz), t: X.t });
    const mates = X.teams[0].members.map((i) => X.P[i]).filter((q) => q.bot && q.mode !== 'out' && q.mode !== 'won' && q.mode !== 'sky');
    let who = mates; // (العلاج والرصاص والـ👍: يرد واحد بس — الأقرب اللي عنده)
    if (kind === 'heal') who = mates.filter((q) => q.mode === 'walk' && ((q.heals.kit || 0) + (q.heals.med || 0) > 0 || (q.heals.band || 0) > 2)).sort((a, b) => D(a, p) - D(b, p)).slice(0, 1);
    if (kind === 'ammo') { const W = gunOf(p), k = W && W.ammo; who = mates.filter((q) => q.mode === 'walk' && k && (q.ammo[k] || 0) > 30).sort((a, b) => D(a, p) - D(b, p)).slice(0, 1); }
    if (kind === 'ok') who = mates.slice(0, 1);
    for (const q of mates) { if (kind === 'cancel') { q.ai.order = null; continue; } if (!who.includes(q)) continue;
      q.ai.order = { kind, x: fx, z: fz, until: X.t + (kind === 'guard' || kind === 'come' || kind === 'hold' ? 60 : kind === 'retreat' ? 15 : kind === 'ok' ? 0 : 25) }; q.chatT = -99; chat(q, PING[kind][1]); }
    if ((kind === 'heal' || kind === 'ammo') && !who.length && mates.length) { const q = mates[0]; q.chatT = -99; chat(q, kind === 'heal' ? 'ما عندي علاج زايد 😕' : 'رصاصي مو نفس عيارك 😕'); }
    if (kind === 'cancel' && mates.length) { mates[0].chatT = -99; chat(mates[0], PING.cancel[1]); }
    emit(['mPing', kind]); return true;
  }
  /** 🎯 علامة ذكية: وين ما يأشر مؤشر الشاشة — عدو، أو غرض/كيس/صندوق/غنيمة/إمداد، أو مكان */
  function smartPing() {
    if (!X) return null; const p = X.P[0], A = aimPoint(p, 600); if (!A) return ping('place') && 'place';
    if (A.q && A.q.team !== p.team) { ping('enemy', A); return 'enemy'; }
    const near5 = (o) => Math.hypot(o.x - A.x, o.z - A.z) < 5;
    if (X.items.some((it) => !it.taken && near5(it)) || X.bags.some(near5) || X.crates.some((c) => !c.taken && near5(c)) || X.drops.some((d) => !d.open && near5(d)) || lootNear(A.x, A.z, 3).length) { ping('item', A); return 'item'; }
    ping('place', A); return 'place';
  }
  /** 💵 فلوس الجولة (تصرفها ببسطات أبو جاسم) */
  function addCash(p, n, why) { if (!p || !(n > 0)) return; n = Math.round(n); p.cash = (p.cash || 0) + n; p.stats.cash += n; if (!p.bot) emit(['mCash', n, why, p.cash]); }
  function addPts(p, n, why) { p.pts += n; if (!p.bot && n > 0) emit(['mPts', n, why]); }
  function act(p) { p.lastAct = X.t; }

  /** مزامنة اللاعب (المحاكاة تمشي البطل) */
  function syncPlayer() {
    const p = X.P[0], h = S.hero; if (!h) return;
    p.pose = h.mode === 'walk' ? h.pose || 'stand' : 'stand'; p.lean = h.mode === 'walk' ? h.lean || 0 : 0;
    const m = h.mode;
    const old = p.mode;
    const mm = m === 'sky' ? 'sky' : m === 'skyfall' ? 'fall' : m === 'glide' ? 'glide' : m === 'basket' ? 'rope' : m === 'drive' || m === 'getin' || m === 'getout' || m === 'boat' ? 'drive' : m === 'ride' ? 'ride' : 'walk';
    if (m === 'drive' || m === 'getin' || m === 'getout') p.seatY = h.y + 0.45; else if (m === 'boat') p.seatY = h.y + 0.05;
    if (p.mode === 'out' && p.rejumpOK && m !== 'sky') { p.mode = mm; p.rejumpOK = false; p.outT = 0; } // نط من جديد بعد الطرد
    else if (p.mode === 'down' || p.mode === 'out' || p.mode === 'won' || (p.mode === 'ride' && m === 'ride')) { /* يقررها match */ }
    else p.mode = mm;
    if ((old === 'fall' || old === 'glide') && p.mode === 'walk') p.landT = MT.LAND_PROT; // (14) حماية الهبوط
    p.x = h.x; p.y = h.y; p.z = h.z; p.vx = h.vx || 0; p.vz = h.vz || 0; p.face = h.face; p.speed = h.speed || 0; p.lx = h.lx; p.lz = h.lz;
    if (p.speed > 0.6 || old !== p.mode || (S.inputT != null && S.t - S.inputT < 1)) act(p); // يتحرك، أو يلمس الشاشة (يباوع، يدوّر)
  }

  // ================================================================ الأغراض والأكياس
  function addToBag(p, id, n = 1) { p.bag[id] = (p.bag[id] || 0) + n; }
  /** التقاط غرض عقد (اللاعب عبر التفتيش بالمحاكاة، والآلي هنا) */
  function pickItem(p, it) {
    if (it.taken || space(p) <= 0) return false; it.taken = true; addToBag(p, it.order); p.stats.picks++; addPts(p, MT.PTS[it.tier], 'pick'); addCash(p, CASH.pick[it.tier], 'pick'); act(p);
    chat(p, `لگيت ${ORD[it.order].icon}!`);
    if (it.tier === 3) ann('🟡', `${ORD[it.order].icon} قطعة أسطورية انلگت! (${countLegendLeft()} باقية بالجزيرة)`, 'gold');
    afterBagChange(p); return true;
  }
  const countLegendLeft = () => X.items.filter((it) => it.tier === 3 && !it.taken).length;
  /** وگعة: يطيح نص الأغراض (الأندر أول) بكيس عالأرض */
  function dropBag(p, all = false, loot = null) {
    const list = []; for (const [k, n] of Object.entries(p.bag)) for (let j = 0; j < n; j++) list.push(k);
    const hasLoot = loot && (Object.keys(loot.heals || {}).length || loot.helm || loot.vest);
    if (!list.length && !hasLoot) return null;
    for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(X.R() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; } // نص الأغراض عشوائي (مو الأندر أول — أعدل)
    const nDrop = all ? list.length : Math.max(1, Math.floor(list.length / 3)), out = {}; // الوگعة: ثلث الأغراض (غرض واحد على الأقل)، والطرد: كلها
    for (const k of list.slice(0, nDrop)) { out[k] = (out[k] || 0) + 1; p.bag[k]--; if (!p.bag[k]) delete p.bag[k]; }
    const gy = p.y != null && Math.abs(p.y - G.H(p.x, p.z)) < 6 ? p.y : G.H(p.x, p.z); const b = { x: p.x + (X.R() - 0.5), z: p.z + (X.R() - 0.5), y: Math.max(gy, G.SEA), items: out, from: p.team, t: X.t, loot: hasLoot ? loot : null };
    X.bags.push(b);
    if (Object.keys(out).some((k) => ORD[k].tier === 3)) ann('⚡', `${Object.keys(out).filter((k) => ORD[k].tier === 3).map((k) => ORD[k].icon).join('')} قطعة أسطورية طاحت بالگاع!`, 'red');
    afterBagChange(p); return b;
  }
  function takeBag(p, b) {
    const i = X.bags.indexOf(b); if (i >= 0 && !b.loot && !Object.keys(b.items).length) { X.bags.splice(i, 1); return false; }
    if (i < 0 || (space(p) <= 0 && !b.loot)) return false;
    let legend = false, room = space(p); const taken = {};
    for (const [k, n0] of Object.entries(b.items).sort((x, y) => ORD[y[0]].tier - ORD[x[0]].tier)) { if (room <= 0) break; const n = Math.min(n0, room); room -= n; taken[k] = n; b.items[k] -= n; if (!b.items[k]) delete b.items[k]; } // 🧺 قد ما يوسع زبيلك (الأندر أول)
    const got = b.loot ? lootTake(p, b.loot) : ''; if (b.loot && !Object.keys(b.loot.heals).length && !b.loot.helm && !b.loot.vest) b.loot = null;
    if (got && !p.bot) emit(['mLoot', got]);
    if (!Object.keys(b.items).length && !b.loot) X.bags.splice(i, 1);
    for (const [k, n] of Object.entries(taken)) { addToBag(p, k, n); const pt = MT.PTS[ORD[k].tier] * n; if (b.from !== p.team) { addPts(p, Math.round(pt * 1.5), 'steal'); addCash(p, CASH.pick[ORD[k].tier] * n * CASH.stealK, 'steal'); p.stats.steals += n; } if (ORD[k].tier === 3 && b.from !== p.team) legend = true; }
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
  /** واگف على رجليه (أو بسيارة/حبل/مظلة): هذا اللي يحسب «آخر واحد واقف» بالفريق */
  const standing = (q) => q.mode === 'walk' || q.mode === 'drive' || q.mode === 'ride' || q.mode === 'rope' || q.mode === 'fall' || q.mode === 'glide';
  /** حرس أبو جاسم يم الشعاع الواگف: محد ينضرب جوّه (والناقص ينطرد بعد 5 ث) */
  const guarded = (b) => { const B = X.basket; return !!(B && (B.st === 'wait' || B.st === 'lower') && D(b, B) < MT.GUARD_R && Math.abs(b.y - B.gy) < 4); };
  /** 👊 ضربة باليد/العصا/المقلاع/الفخ: نفس فحوصات الصراع القديمة، والضرر يروح للدم (السترة تخففه) */
  function hit(a, b, dmg, kind = 'hit') {
    if (!b || b.mode !== 'walk' && b.mode !== 'rope' && b.mode !== 'drive' && b.mode !== 'down') return false;
    if (b.mode === 'drive' && carSpeed(b) > MT.CAR_HIT_V) return false; // (1) السايق ينضرب إذا السيارة واكفة أو بطيئة
    if (landSafe(b) || (a && landSafe(a))) return false;
    if (kind === 'hit' && a && Math.abs(a.y - b.y) > 2.2) return false; // ما توصل بإيدك لواحد فوك نخلة أو سطح
    if (guarded(b)) { if (!a.bot || !b.bot) emit(['mGuarded', a.i, b.i]); return false; } // 🛡️ حرس أبو جاسم
    const shield = b.tools.includes('shield') ? TOOLS.shield.block : 0;
    const { dmg: d } = b.mode === 'down' ? { dmg } : armorCut(b, 'body', dmg * (1 - shield)); act(a);
    hurt(b, d, a, { kind, region: 'body' });
    if (b.i === 0 && S.hero.mode === 'palm') sim.palmDrop(true); // 🌴 انضربت فوك النخلة: تنزلق
    return true;
  }
  /**
   * 🩸 الضرر الصافي (بعد الدرع) على اللاعب. الواگع ينقص من دم النزيف (بلا درع).
   * أي ضربة توگّف العلاج والإنعاش واخذ الكيس، وتعلّم الفريق منو ضربهم (حتى يردّون).
   */
  function hurt(b, amt, a, info = {}) {
    if (!b || !(amt > 0) || b.mode === 'out' || b.mode === 'sky' || b.mode === 'won') return false; // (ضرر مو رقم: نتجاهله)
    if (a) { a.stats.dmg += amt; act(a); }
    b.hitT = 0; b.lastHitBy = a ? a.i : -1; b.healing = null; b.chan = null;
    if (b.reviving >= 0) { b.reviving = -1; b.revT = 0; if (!b.bot) emit(['mReviveStop']); } // أي ضربة على المنعش توگّفه
    if (a && a.team !== b.team) { const T = X.teams[b.team]; T.threat = { i: a.i, t: X.t, x: a.x, z: a.z }; }
    const down = b.mode === 'down';
    if (down) b.bleed -= amt; else b.hp = Math.max(0, b.hp - amt);
    emit(['mDmg', a ? a.i : -1, b.i, Math.round(amt), info.region || 'body', info.kind || 'gun', down, info.broke || null, a ? Math.round(a.x) : 0, a ? Math.round(a.z) : 0]);
    if (down && b.bleed <= 0) eliminate(b, a, info);
    else if (!down && b.hp <= 0) knock(b, a, info);
    return true;
  }
  /** الدم صفر: بالفردي طرد فوري، وبالفرق وگعة (تزحف وتنزف، وصاحبك يگدر ينعشك) */
  function knock(b, a, info = {}) {
    if (b.mode === 'drive') ejectDriver(b);
    if (b.mode === 'ride') unride(b);
    b.chan = null; b.healing = null; b.relT = 0; b.reviving = -1; b.drag = -1; if (b.ai && b.ai.foe >= 0) setFoe(b, null); dropCook(b); wantedFail(b);
    if (b.mode === 'rope') { // من الحبل: يطيح بالمظلة، وأغراضه تطيح تحته (ويبقى بيه شوية دم)
      b.rider = false; b.hp = 10; dropBag(b, true); setMode(b, 'glide'); emit(['mRopeFall', b.i]); if (a) a.stats.knocks++; return; }
    if (X.size === 1) { eliminate(b, a, info); return; }
    if (a) { a.stats.knocks++; if (a.team !== b.team) addCash(a, CASH.knock, 'knock'); const car = carrierOf(a.team); if (car && car !== a && D(car, b) < 25) { addPts(a, 2, 'defend'); addCash(a, CASH.protect, 'protect'); } }
    const n = Math.min(BLOOD.BLEED.length - 1, b.knocks); b.knocks++;
    b.bleed = 100; b.bleedRate = 100 / BLOOD.BLEED[n]; b.hp = 0; b.pose = 'prone';
    setMode(b, 'down'); emit(['mDown', b.i, a ? a.i : -1, info.w || null, info.region === 'head']); chat(b, 'وگعت! أنعشوني 😵');
    for (const q of X.P) if (q.drag === b.i) q.drag = -1;
    wipeCheck(b.team);
  }
  /** آخر واحد واقف بالفريق وگع ⇒ كل الواگعين ينطردون فوراً */
  function wipeCheck(t) {
    const T = X.teams[t]; if (T.won) return;
    const mem = T.members.map((i) => X.P[i]); if (mem.some(standing) || !mem.some((q) => q.mode === 'down')) return;
    for (const q of mem) if (q.mode === 'down') eliminate(q, q.lastHitBy >= 0 ? X.P[q.lastHitBy] : null, { wipe: true });
  }
  /** ☁️ الطرد: أغراض العقد كلها + نص العلاج (والدرع مستوى 2 فما فوك) تطيح بكيس، والسلاح يبقى. ترجع لساحة السما */
  function eliminate(b, a, info = {}) {
    if (b.mode === 'drive') ejectDriver(b); if (b.mode === 'ride') unride(b);
    const loot = { heals: {} }; for (const [k, n] of Object.entries(b.heals)) { const h = Math.floor(n / 2); if (h) { loot.heals[k] = h; b.heals[k] -= h; if (!b.heals[k]) delete b.heals[k]; } }
    if (b.helm && b.helm.l >= 2) { loot.helm = b.helm; b.helm = null; } if (b.vest && b.vest.l >= 2) { loot.vest = b.vest; b.vest = null; }
    for (const [k, n] of Object.entries(b.nades || {})) { const h = Math.floor(n / 2); if (h) { (loot.nades = loot.nades || {})[k] = h; b.nades[k] -= h; } } // 💣 نص القنابل هم
    dropCook(b); wantedFail(b); b.selfRevT = -1;
    dropBag(b, true, loot);
    b.healing = null; b.reviving = -1; b.drag = -1; b.chan = null; b.hp = 0; b.bleed = 0; if (b.ai && b.ai.foe >= 0) setFoe(b, null);
    for (const q of X.P) { if (q.drag === b.i) q.drag = -1; if (q.reviving === b.i) { q.reviving = -1; q.revT = 0; } }
    const dec = Math.floor((X.t - b.lastOut) / MT.OUT_DECAY); b.outStep = Math.max(0, b.outStep - dec) + 1; b.lastOut = X.t; b.outs = (b.outs || 0) + 1;
    setMode(b, 'out'); b.outT = outDelay(b);
    if (a && a.team !== b.team) { a.en = Math.min(100, a.en + BLOOD.KILL_EN); a.stats.kills++; addCash(a, CASH.out, 'out'); }
    const killer = a && a.team !== b.team ? a : null;
    X.feed.push({ t: X.t, a: killer ? killer.i : -1, b: b.i, w: info.w || (info.bleed ? 'bleed' : info.kind || null), head: info.region === 'head' }); if (X.feed.length > 12) X.feed.shift();
    emit(['mOut', b.i, killer ? killer.i : -1, info.w || null, info.region === 'head']);
    const T = X.teams[b.team];
    if (X.t < MT.FREE_OUT_END && T.members.every((i) => X.P[i].mode === 'out')) { for (const i of T.members) X.P[i].outT = MT.TEAM_OUT; if (b.team === 0) ann('☁️', `فريقكم كله انطرد — ترجعون سوة بعد ${MT.TEAM_OUT} ثانية`, 'red'); }
    else if (!b.bot) ann('☁️', isFinite(b.outT) ? `انطردت… رجعت لساحة السما. تنط من جديد بعد ${b.outT} ثانية` : 'انطردت… وفات وقت الرجعة (الدقيقة 30). تفرّج على جماعتك وأشّر إلهم ☁️', 'red');
    wipeCheck(b.team);
  }
  /** (11) اللاعب ياخذ الكيس: يوگف يمّه ثانية (فريقه) أو ثانيتين (غريب)؛ الحركة أو الضربة تلغيه */
  function humanChan(p, dt) {
    const ch = p.chan; if (!ch || ch.kind !== 'bag') return; const h = S.hero;
    if (!X.bags.includes(ch.b) || p.mode !== 'walk' || h.air || D(p, ch.b) > 2.8 || (h.speed || 0) > 1.2) { p.chan = null; emit(['chanStop']); return; }
    ch.t += dt; if (ch.t >= ch.dur) { p.chan = null; takeBag(p, ch.b); }
  }
  /** (8) الرجعة: 30 ث أول مرة، وكل طرد +15 (أقصاها 90)، وكل 5 دقايق بلا طرد تنزل خطوة؛ بعد الدقيقة 30 ماكو رجعة مجانية */
  function outDelay(b) { if (X.t >= MT.FREE_OUT_END) return Infinity; return Math.min(MT.OUT_MAX, MT.OUT_BASE + MT.OUT_STEP * (Math.max(1, b.outStep) - 1)); }
  /** يرجع ينط بنفس العدّة: الدم كامل، ودرع المستوى 1 إذا ضاع، والعلاج والرصاص ما ينزلون عن عدّة البداية */
  function respawnKit(p) {
    if (p.nextKit) { p.kit = p.nextKit; p.nextKit = null; const K0 = makeKit(p.kit); p.guns = K0.guns; p.ammo = K0.ammo; p.nades = K0.nades; p.cur = 0; p.nadeSel = p.kit.nades[0]; if (!p.bot) emit(['mKitOn']); } // 🎒 بدّل عدّته وهو برّه
    const K = makeKit(p.kit); p.cook = null; p.blindT = 0; p.selfRevT = -1;
    for (const [k, n] of Object.entries(K.nades)) p.nades[k] = Math.max(p.nades[k] || 0, n); p.hp = BLOOD.HP; p.en = 0; p.knocks = 0; p.bleed = 0; p.healing = null; if (p.bot) p.pose = 'stand'; p.relT = 0; p.swapT = 0; p.drag = -1; p.reviving = -1;
    if (!p.helm) p.helm = K.helm; if (!p.vest) p.vest = K.vest;
    for (const [k, n] of Object.entries(K.heals)) p.heals[k] = Math.max(p.heals[k] || 0, n);
    for (const [k, n] of Object.entries(K.ammo)) p.ammo[k] = Math.max(p.ammo[k] || 0, n);
    for (const g of p.guns) g.mag = GUNS[g.id].mag;
  }
  /** ينزّل السايق من سيارته (وگعة، أو دخل حرس الشعاع بالسيارة) */
  function ejectDriver(p) {
    if (p.bot) { const c = X.cars[p.car]; if (c) { c.driver = -1; c.v = 0; for (const j of c.pass.slice()) unride(X.P[j]); const s = Math.sin(c.yaw), co = Math.cos(c.yaw); p.x = c.x - s * 1.6; p.z = c.z + co * 1.6; p.y = G.H(p.x, p.z); emit(['mCarOut', p.i, c.i]); } p.car = -1; p.mode = 'walk'; if (p.ai) p.ai.carTo = null; return; }
    if (S.boat) sim.leaveBoat(); else if (sim.kickOut) sim.kickOut(); p.mode = 'walk';
  }
  function setMode(p, m) {
    p.mode = m;
    if (!p.bot) { const h = S.hero; if (m === 'down') { if (S.boat) sim.leaveBoat(); else if (h.mode === 'drive' || h.mode === 'getin' || h.mode === 'getout') sim.kickOut(); if (h.mode === 'ride') h.mode = 'walk'; h.mode = 'down'; h.vx = h.vz = 0; h.pose = 'prone'; } else if (m === 'walk' && h.mode === 'down') { h.mode = 'walk'; h.pose = 'crouch'; } else if (m === 'out') { sim.enterSky(); p.mode = 'out'; } else if (m === 'glide') { Object.assign(h, { mode: 'glide', skyGlide: true, chute: 0.3, air: true, vy: -2 }); } }
  }
  /** ضربة (عصا/إيد): أقرب عدو گدّامك */
  function attack(p, toolId = null) {
    if (p.cd > 0 || (p.mode !== 'walk' && p.mode !== 'rope') || p.rootT > 0 || landSafe(p) || (p.chan && p.chan.kind === 'bag')) return false; // (11) وهو ياخذ الكيس ما يضرب
    const T = toolId ? TOOLS[toolId] : null, range = T && T.range ? T.range : MT.HIT_R, dmg = T && T.dmg ? T.dmg : MT.HIT;
    let best = null, bd = 1e9;
    for (const q of X.P) {
      const qDrive = q.mode === 'drive' && carSpeed(q) <= MT.CAR_HIT_V; // (1) السايق بسيارة واكفة ينضرب
      if (q.team === p.team || (q.mode !== 'walk' && q.mode !== 'rope' && q.mode !== 'down' && !qDrive)) continue; if ((p.mode === 'rope') !== (q.mode === 'rope')) continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z, (q.y - p.y) * 0.6); if (d > range || d >= bd) continue; // (المسافة أول: فحص النظر غالي)
      const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(q.z - p.z, q.x - p.x) - p.face), Math.cos(Math.atan2(q.z - p.z, q.x - p.x) - p.face)));
      if (ang > (range > 5 ? (p.bot ? 0.45 : 0.6) : (p.bot ? 1.1 : 1.5)) && d > 1.2) continue;
      if (landSafe(q) || (p.mode !== 'rope' && !los(p, q))) continue; // (14) و(13)
      bd = d; best = q;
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
  function inSmoke(x, z) { return X.smokes.some((s) => Math.hypot(s.x - x, s.z - z) < (s.r || TOOLS.smoke.r) * (s.dur ? Math.min(1, (s.dur - s.t) / 1.5 + 0.3) : 1)); } // (قنبلة الدخان تكبر بأول ثانية ونص)

  // ================================================================ 🔫 الرمي: الطلقة خط محسوب (سرعة + جاذبية)، يعبر القصب والخشب وينقص، ويوگف بالطين والطابوق والحجر والجذع
  const gunOf = (p) => (p.guns && p.guns[p.cur] ? GUNS[p.guns[p.cur].id] : null);
  const slotOf = (p) => p.guns[p.cur];
  const carOf = (p) => (p.mode === 'drive' ? (p.bot ? p.car : S.boat ? X.myBoat : (X.cars.find((c) => c.linked && !VEH[c.kind].water) || {}).i) : p.mode === 'ride' ? p.ride : -1);
  const SEATS = { buggy: [[-0.36, -0.22], [-0.36, 0.22]], pickup: [[0.45, -0.42], [0.45, 0.42], [-1.35, -0.45], [-1.35, 0.45]], tuk: [[0.55, 0], [-0.55, 0]], mash: [[0.9, 0], [-1.0, 0]], boat: [[0.6, -0.38], [0.6, 0.38], [-1.0, -0.42], [-1.0, 0.42]] };
  function seatOf(c, k) { const [u, v] = SEATS[c.kind][Math.min(k, SEATS[c.kind].length - 1)], cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); return { x: c.x + cs * u - sn * v, z: c.z + sn * u + cs * v, y: c.gy + (VEH[c.kind].water ? 0.12 : 0.5) }; }
  /** فوّهة السلاح: كتف يمين، بارتفاع الوضعية */
  function muzzle(p) {
    const f = p.face || 0, cx = Math.cos(f), sz = Math.sin(f), sit = p.mode === 'ride' || p.mode === 'drive', pose = p.mode === 'down' ? 'prone' : p.pose || 'stand';
    const y = sit ? (p.seatY != null ? p.seatY : p.y) + 0.95 : p.y + (pose === 'prone' ? 0.3 : pose === 'crouch' ? 0.98 : 1.42), fw = pose === 'prone' && !sit ? 0.95 : 0.42;
    return [p.x + cx * fw - sz * 0.16, y, p.z + sz * fw + cx * 0.16];
  }
  /** يطلق طلقة وحدة باتجاه (موحّد) */
  function shoot(p, dx, dy, dz, far = false) {
    const W = gunOf(p), s = slotOf(p); s.mag--; p.fireT += W.rof; p.shotT = X.t; p.spray = Math.min(1, p.spray + (W.auto ? 0.12 : 0.35)); p.healing = null; p.noiseT = 2; p.hidden = false; p.lastAct = X.t;
    if (p.reviving >= 0) { p.reviving = -1; p.revT = 0; }
    if (far) return;
    const [x, y, z] = muzzle(p), B = X.basket, inB = !!(B && B.st === 'lift' && Math.hypot(x - B.x, z - B.z) < BEAM_R + 0.5), car = carOf(p), n = W.pellets || 1;
    for (let k = 0; k < n; k++) { const [ex, ey, ez] = n > 1 ? spreadDir(dx, dy, dz, W.cone) : [dx, dy, dz]; // (الشوزن: 9 شظايا بمخروط)
      X.shots.push({ x, y, z, vx: ex * W.v, vy: ey * W.v, vz: ez * W.v, w: W.id, by: p.i, team: p.team, k: 1, d: 0, life: 0, pen: null, npen: 0, car, inB, x0: x, y0: y, z0: z }); }
    emit(['mFire', p.i, W.id, x, y, z]);
  }
  function fx(x, y, z, k) { const h = S.hero; if (h && Math.abs(x - h.x) + Math.abs(z - h.z) > 700) return; X.fx.push({ x, y, z, k, t: X.t }); if (X.fx.length > 80) X.fx.splice(0, X.fx.length - 80); }
  const ROOF = { part: 'roof' };
  const BX = { x: 0, z: 0, c: 1, s: 0, hw: 0, hd: 0, y0: 0, y1: 0 };
  let TS = 0;
  const targetable = (q) => q.mode === 'walk' || q.mode === 'down' || q.mode === 'drive' || q.mode === 'ride' || q.mode === 'rope' || q.mode === 'glide';
  /**
   * أقرب شي تضربه الطلقة على القطعة (x0→x1): الأرض، الماي، سقف/أرضية بيت، حايط/أثاث/جذع/صخرة، سيارة، لاعب، أو الشعاع.
   * sight = فحص نظر (الآليين): أي عائق يسد (حتى القصب)، والماي واللاعبين والسيارات ما يسدون.
   */
  function castSeg(x0, y0, z0, x1, y1, z1, by, b, skipCar, sight = false) {
    const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0, L = Math.hypot(ux, uy, uz); if (L < 1e-6) return null;
    let bs = 2, hit = null; const set = (s, kind, o, reg) => { if (s >= 0 && s < bs) { bs = s; hit = { s, kind, o, region: reg, L }; } };
    { // 1) الأرض (كاش متر) والماي، والسقوف والأرضيات جوّه البيوت
      const n = Math.max(2, Math.ceil(L / (L > 80 ? 3 : 1.6))); let ps = 0, py = y0;
      for (let k = 1; k <= n; k++) { const s = k / n, x = x0 + ux * s, y = y0 + uy * s, z = z0 + uz * s; let g = Hq2(x, z); if (y < g + 0.35) g = Hq(x, z); // (الخشن يگول قريب من الأرض: نتأكد بكاش المتر)
        if (y < g) { if (sight) return { s, kind: 'ground', L }; let lo = ps, hi = s; for (let it = 0; it < 5; it++) { const m = (lo + hi) / 2; if (y0 + uy * m < G.H(x0 + ux * m, z0 + uz * m)) hi = m; else lo = m; } set(hi, 'ground'); break; }
        if (!sight && y - g < 2.4 && (k & 1 || k === n)) { const w = G.water(x, z, y); if (w && y < w.level) { set(s, 'water', w.level); break; } } // (الماي: كل نقطتين)
        if (y - g < 14 && G.houseAt(x, z, 0.3) && G.platBlock(x, z, py, y)) { if (sight) return { s, kind: 'coll', o: ROOF, L }; set(s, 'coll', ROOF); break; }
        ps = s; py = y; } }
    if (!sight) { // 2) المركبات
      const mx = x0 + ux * 0.5, mz = z0 + uz * 0.5;
      for (const c of X.cars) { if (c.i === skipCar) continue; const V = VEH[c.kind]; if (Math.abs(c.x - mx) > L / 2 + V.L || Math.abs(c.z - mz) > L / 2 + V.L) continue;
        BX.x = c.x; BX.z = c.z; BX.c = Math.cos(c.yaw); BX.s = Math.sin(c.yaw); BX.hw = V.L / 2; BX.hd = V.W / 2; BX.y0 = c.gy + (V.water ? -0.3 : 0.3); BX.y1 = c.gy + V.H; set(segBox(x0, y0, z0, ux, uy, uz, BX), 'car', c); }
      // 3) اللاعبين
      for (const q of X.P) { if (q.i === by || !targetable(q)) continue; if (Math.abs(q.x - mx) > L / 2 + 2 || Math.abs(q.z - mz) > L / 2 + 2 || Math.abs(q.y + 0.8 - (y0 + uy * 0.5)) > Math.abs(uy) / 2 + 3) continue;
        const r = hitBody(q, x0, y0, z0, ux, uy, uz, L); if (r) set(r.s, 'player', q, r.region); }
      // 4) الشعاع وهو يصعد: الطلقة من برّه ما تدخل جوّه
      const B = X.basket; if (B && B.st === 'lift' && !(b && b.inB)) set(segCyl(x0, y0, z0, ux, uy, uz, B.x, B.z, BEAM_R, B.gy - 2, B.gy + 400), 'beam');
    }
    { // 5) العوائق: شبكة 4 م على طول الطلقة (+ الشجر البعيد اللي مو مفعّل)
      const st = ++TS, m = Math.max(1, Math.ceil(L / 7)); // (شبكة 4 م وننظر 3×3 خلايا: نقطة كل 7 م تكفي)
      const visit = (c) => { if (c._ts === st || (sight && hit)) return; c._ts = st; if (c.carOnly || (c.door && c.door.open) || (b && b.pen && b.pen.includes(c))) return;
        let s;
        if (c.box) { const yb = c.y0 != null ? c.y0 : Hq(c.x, c.z); BX.x = c.x; BX.z = c.z; BX.c = c.c; BX.s = c.s; BX.hw = c.hw; BX.hd = c.hd; BX.y0 = yb - (c.y0 != null ? 0 : 0.3); BX.y1 = c.y0 != null ? c.y0 + c.h : yb + (c.h || (c.tall ? 3 : 1.2)); s = segBox(x0, y0, z0, ux, uy, uz, BX); }
        else { const gy = c.y0 != null ? c.y0 : Hq(c.x, c.z); s = segCyl(x0, y0, z0, ux, uy, uz, c.x, c.z, c.r, gy - 0.6, c.y0 != null ? c.y0 + (c.h || 1) : gy + (c.tree ? 7.5 : c.tall ? 4 : 1.3)); }
        if (s >= 0 && s < bs) set(s, 'coll', c); };
      for (let k = 0; k <= m && !(sight && hit); k++) { const s = Math.min(1, k / m); G.cgrid.each(x0 + ux * s, z0 + uz * s, 1, visit); }
      const h = S.hero; if (h && Math.hypot(x0 + ux * 0.5 - h.x, z0 + uz * 0.5 - h.z) > 150) { const VC = G.VC, mm = Math.max(1, Math.ceil(L / 16)); let lk = '';
        for (let k = 0; k <= mm; k++) { const s = Math.min(1, k / mm), ci = Math.floor((x0 + ux * s) / VC), cj = Math.floor((z0 + uz * s) / VC), key = ci + ',' + cj; if (key === lk) continue; lk = key; for (const c of G.vegCell(ci, cj).colls) visit(c); } }
    }
    return hit;
  }
  /** خط نظر (الآليين والمساعدة): بلا لاعبين ولا سيارات، وكل عائق يسد */
  const losFast = (ax, ay, az, bx, by2, bz) => !castSeg(ax, ay, az, bx, by2, bz, -1, null, -1, true);
  /** الطلقة تمشي قطعة: تضرب، أو تعبر (قصب/خشب: تنقص)، أو تكمل */
  function traceSeg(b, x1, y1, z1) {
    for (let g = 0; g < 4; g++) {
      const x0 = b.x, y0 = b.y, z0 = b.z, h = castSeg(x0, y0, z0, x1, y1, z1, b.by, b, b.car);
      if (!h) { b.d += Math.hypot(x1 - x0, y1 - y0, z1 - z0); b.x = x1; b.y = y1; b.z = z1; return true; }
      const s = h.s, hx = x0 + (x1 - x0) * s, hy = y0 + (y1 - y0) * s, hz = z0 + (z1 - z0) * s; b.d += h.L * s;
      if (h.kind === 'player') { bulletHit(b, h.o, h.region, hx, hy, hz); return false; }
      if (h.kind === 'car') { const a = X.P[b.by]; if (a) carDamage(h.o, GUNS[b.w].dmg * b.k, a); fx(hx, hy, hz, 'spark'); return false; }
      if (h.kind === 'water') { fx(hx, typeof h.o === 'number' ? h.o : hy, hz, 'splash'); return false; }
      if (h.kind === 'ground' || h.kind === 'beam') { fx(hx, hy, hz, h.kind === 'beam' ? 'beam' : 'dust'); return false; }
      const c = h.o, k = c === ROOF || c.tree ? 0 : matPass(c.part);
      fx(hx, hy, hz, c.tree ? 'wood' : !k ? 'dust' : k <= 0.5 ? 'reed' : 'wood');
      if (!k || b.npen >= 3) return false;
      b.k *= k; b.npen++; (b.pen || (b.pen = [])).push(c);
      const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), e = 0.03 / Math.max(L, 1e-3); b.x = hx + (x1 - x0) * e; b.y = hy + (y1 - y0) * e; b.z = hz + (z1 - z0) * e;
    }
    return false;
  }
  /** كل الطلقات: خطوات (الطلقة تنزل بالجاذبية)، وتنمسح بعد مداها أو 3 ث */
  function stepShots(dt) {
    for (let k = X.shots.length - 1; k >= 0; k--) {
      const b = X.shots[k], W = GUNS[b.w]; let alive = true;
      const nvy = b.vy - GRAV * dt; alive = traceSeg(b, b.x + b.vx * dt, b.y + (b.vy + nvy) * 0.5 * dt, b.z + b.vz * dt); b.vy = nvy; b.life += dt;
      if (alive && b.by !== 0 && (b.rel = (b.rel || 0) - dt) <= 0) { b.rel = 0.25; alive = shotMatters(b, W); } // (طلقة آلي طايشة بعيدة عنك وما گدّامها أحد: تنشال — توفير)
      if (!alive || b.d > W.max * 1.3 || b.life > 3 || b.y < G.SEA - 80) { X.shots[k] = X.shots[X.shots.length - 1]; X.shots.pop(); }
    }
  }
  /** طلقة الآلي تهم؟ قريبة منك (تشوف وين تضرب) أو گدّامها لاعب ضمن مداها */
  function shotMatters(b, W) {
    const hu = X.P[0]; if (Math.abs(b.x - hu.x) < 220 && Math.abs(b.z - hu.z) < 220) return true;
    const hv = Math.hypot(b.vx, b.vz) || 1, dx = b.vx / hv, dz = b.vz / hv, rem = Math.min(W.max * 1.3 - b.d, hv * (3 - b.life)) + 3;
    for (const p of X.P) { if (p.mode === 'out' || p.mode === 'sky' || p.mode === 'won') continue; const vx = p.x - b.x, vz = p.z - b.z, t = vx * dx + vz * dz; if (t < -3 || t > rem) continue; if (Math.abs(vx * dz - vz * dx) < 30) return true; }
    return false;
  }
  /** الطلقة صابت لاعب: الضرر حسب السلاح والجزء والمسافة واللي عبرته، والدرع يخففه */
  function bulletHit(b, q, region, hx, hy, hz) {
    const a = X.P[b.by]; if (!a) return;
    if (landSafe(q) || guarded(q)) { fx(hx, hy, hz, 'spark'); if (guarded(q) && (!a.bot || !q.bot)) emit(['mGuarded', a.i, q.i]); return; }
    fx(hx, hy, hz, q.team === a.team ? 'dust' : 'blood'); if (q.team === a.team) return; // (بلا نار صديقة: الطلقة توگف بجسم صاحبك)
    gunDamage(a, q, rawDamage(GUNS[b.w], region, b.d) * b.k, region, b.w);
  }
  function gunDamage(a, q, raw, region, wid) {
    if (q.mode === 'down') return hurt(q, raw, a, { w: wid, region, kind: 'gun' });
    const { dmg, broke } = armorCut(q, region, raw); return hurt(q, dmg, a, { w: wid, region, broke, kind: 'gun' });
  }
  // ---------------- الوقت والتعبئة والتبديل والعلاج (للكل)
  function gunTick(p, dt) {
    p.fireT = Math.max(p.fireT - dt, -0.034); p.spray = Math.max(0, p.spray - dt * 1.6); p.swapT = Math.max(0, p.swapT - dt);
    if (p.relT > 0) { p.relT -= dt; if (p.relT <= 0) { p.relT = 0; finishReload(p); } }
    if (p.healing) { const Hh = p.healing; if (p.mode !== 'walk' && p.mode !== 'ride') p.healing = null; else { Hh.t += dt; if (Hh.t >= Hh.dur) { applyHeal(p, Hh.id); p.healing = null; emit(['mHealed', p.i, Hh.id]); } } }
    if (p.en > 0) { if (p.mode !== 'down' && p.mode !== 'out' && p.mode !== 'sky') p.hp = Math.min(BLOOD.HP, p.hp + enRegen(p.en) * dt); p.en = Math.max(0, p.en - BLOOD.EN_DECAY * dt); }
  }
  function startReload(p) { const W = gunOf(p), s = W && slotOf(p); if (!W || p.relT > 0 || s.mag >= W.mag || !(p.ammo[W.ammo] > 0) || p.mode === 'down') return false; p.relT = W.reload; p.healing = null; if (!p.bot) emit(['mReload', W.id]); return true; }
  function finishReload(p) { const W = gunOf(p); if (!W) return; const s = slotOf(p), n = Math.min(W.mag - s.mag, p.ammo[W.ammo] || 0); s.mag += n; p.ammo[W.ammo] -= n; }
  function swapGun(p, k) { if (k === p.cur || !p.guns[k] || p.mode === 'down') return false; p.cur = k; p.relT = 0; p.swapT = 0.55; p.spray = 0; if (!p.bot) emit(['mSwap', p.guns[k].id]); return true; }
  function startHeal(p, id) { if ((p.mode !== 'walk' && p.mode !== 'ride') || (p.chan && p.chan.kind === 'bag')) return false; id = id || bestHeal(p); if (!id || !healOK(p, id)) return false; if (p.healing && p.healing.id === id) return true; p.healing = { id, t: 0, dur: HEALS[id].t }; p.relT = 0; if (!p.bot) emit(['mHealStart', id]); return true; }
  const lightGun = (p) => p.guns.findIndex((g) => GUNS[g.id].cls === 'smg') >= 0 ? p.guns.findIndex((g) => GUNS[g.id].cls === 'smg') : p.guns.findIndex((g) => GUNS[g.id].cls === 'pistol');

  // ---------------- 🧍 اللاعب: التصويب من الكاميرا (مؤشر الشاشة)، والطلقة من الفوّهة لنقطة المؤشر
  const HI = { o: null, d: null, trig: false, taps: 0, tapT: 0, auto: false };
  function spreadDir(dx, dy, dz, cone) {
    if (cone <= 0) return [dx, dy, dz];
    let ax = -dz, az = dx, al = Math.hypot(ax, az); if (al < 1e-6) { ax = 1; az = 0; al = 1; } ax /= al; az /= al; // يمين
    const bx = dy * az, by = dz * ax - dx * az, bz = -dy * ax, a = X.R() * 6.2832, r = cone * Math.sqrt(X.R());
    const ca = Math.cos(a) * r, sa = Math.sin(a) * r; let x = dx + ax * ca + bx * sa, y = dy + by * sa, z = dz + az * ca + bz * sa; const L = Math.hypot(x, y, z); return [x / L, y / L, z / L];
  }
  /** نقطة المؤشر بالعالم (أول شي يصيبه خط الكاميرا) */
  function aimPoint(p, R = 1200) {
    if (!HI.o) return null; const o = HI.o, d = HI.d, h = castSeg(o[0], o[1], o[2], o[0] + d[0] * R, o[1] + d[1] * R, o[2] + d[2] * R, p.i, null, carOf(p));
    const t = h ? h.s * R : R; return { x: o[0] + d[0] * t, y: o[1] + d[1] * t, z: o[2] + d[2] * t, t, q: h && h.kind === 'player' ? h.o : null, region: h && h.region };
  }
  function humanDir(p, W) {
    const [mx, my, mz] = muzzle(p); let dx = Math.cos(p.face), dy = 0, dz = Math.sin(p.face);
    const A = aimPoint(p); if (A) { let vx = A.x - mx, vy = A.y - my, vz = A.z - mz; const L = Math.hypot(vx, vy, vz), d = HI.d; if (L < 1.2 || vx * d[0] + vy * d[1] + vz * d[2] < 0) { dx = d[0]; dy = d[1]; dz = d[2]; } else { dx = vx / L; dy = vy / L; dz = vz / L; } }
    const h = S.hero, mv = (h.speed || 0) > 3 ? 2.2 : (h.speed || 0) > 0.5 ? 1.4 : 1, pk = p.pose === 'crouch' ? 0.8 : p.pose === 'prone' ? 0.6 : 1, ads = !!S.ads;
    return spreadDir(dx, dy, dz, ((ads ? W.ads : W.hip) * mv * pk + p.spray * W.bloom * (ads ? 0.5 : 1)) * (p.mode === 'ride' ? 1.5 : 1));
  }
  function humanGun(p, dt) {
    gunTick(p, dt); const W = gunOf(p); if (!W) return; const h = S.hero;
    if (X.t - HI.tapT > 0.3) HI.taps = 0;
    const lightOK = W.cls === 'smg' || W.cls === 'pistol';
    const ok = (p.mode === 'walk' && h.mode === 'walk' && !h.swim) || ((p.mode === 'ride' || p.mode === 'rope') && lightOK);
    if ((p.mode === 'ride' || p.mode === 'rope') && !lightOK && p.swapT <= 0) { const k = lightGun(p); if (k >= 0) swapGun(p, k); }
    let want = W.auto ? HI.trig || HI.auto : HI.taps > 0 || (HI.auto && W.cls !== 'sr');
    if (!want) return;
    if (!ok || landSafe(p) || (p.chan && p.chan.kind === 'bag') || p.relT > 0 || p.swapT > 0) { if (!W.auto) HI.taps = 0; return; }
    const s = slotOf(p); if (s.mag <= 0) { HI.taps = 0; if (!startReload(p)) emit(['mNoAmmo', W.id]); return; }
    if (p.fireT > 0) return;
    while (p.fireT <= 0 && s.mag > 0) { const d = humanDir(p, W); shoot(p, d[0], d[1], d[2]); if (!W.auto) { HI.taps = 0; break; } }
    if (s.mag <= 0) startReload(p); // التعبئة تلقائية لمن يخلص المخزن
  }

  // ---------------- 🤖 الآلي: يشوف بس اللي ينشاف، يسمع ضمن 80 م، ويرمي بنموذج الدقة (يغلط مثل البشر)
  const alive = (q) => q && q.mode !== 'out' && q.mode !== 'sky' && q.mode !== 'won';
  const nearBeam = (q) => { const B = X.basket; if (B && D(q, B) < 60) return true; return X.teams.some((T) => T.flare && Math.hypot(T.flare.x - q.x, T.flare.z - q.z) < 60); };
  function setFoe(p, q) { const A = p.ai; if (A.foe >= 0 && X.aim[A.foe] > 0) X.aim[A.foe]--; A.foe = q ? q.i : -1; if (q) { X.aim[q.i] = (X.aim[q.i] || 0) + 1; A.shots = 0; A.spotT = X.t; A.burst = 0; A.readyT = X.t + lerp(0.9, 0.35, p.skill) * (0.85 + X.R() * 0.3) + Math.min(0.5, D(p, q) / 600); A.foeVisT = X.t; } }
  function senseR(p) { let r = 60; for (const g of p.guns) { const c = GUNS[g.id].cls; r = Math.max(r, c === 'sr' ? (p.skill >= 0.7 ? 400 : 170) : c === 'dmr' ? (p.skill >= 0.6 ? 320 : 200) : c === 'ar' || c === 'lmg' ? 230 : c === 'smg' ? 130 : c === 'sg' ? 70 : 60); } return r; }
  /** متى يرمي (الدراسة): انرمى عليه أو على صاحبه، الهدف شايل شي نحتاجه، تنافس على غرض/كيس/صندوق، يم شعلة/شعاع/القمة، وغير هيج حسب شخصيته */
  function wantFight(p, q, d) {
    const A = p.ai, T = X.teams[p.team];
    if (q.mode === 'down') return d < 45 && p.aggro > 0.4 && 'down'; // إجهاز
    const loaded = bagCount(p) >= 3 || teamComplete(p.team);
    if (p.lastHitBy === q.i && p.hitT < 12 && !(loaded && p.aggro < 0.5 && d > 12)) return 'hit'; // (الشايل أغراض والحذر: ينسحب بدل ما يرد من بعيد)
    if (T.threat && T.threat.i === q.i && X.t - T.threat.t < 12 && d < 60) return 'team'; // ضرب صاحبي (قريب)
    if (A.want === q.i && X.t - (A.wantT ?? X.t) < 25) return 'want';
    if (nearBeam(p) || (X.dock && Math.hypot(p.x - M.x, p.z - M.z) < 320)) return 'beam';
    if (loaded) return false; // 🎒 شايل أغراض كثيرة (أو فريقه كامل): ما يدوّر عركات — بس يرد ويحمي
    if (A.calmUntil > X.t && d > 15) return false;
    // شايل شي نحتاجه وشايفه: لمعة الأسطوري (لحد 40 م) أو دائرة عين أبو جاسم
    if (p.aggro > 0.3 && Object.keys(q.bag).length && ((d < 40 && Object.keys(q.bag).some((k) => ORD[k].tier === 3)) || (X.marks || []).some((m) => m.i === q.i) || (X.eye && X.eye.marks.some((m) => m.i === q.i)))) { const h = teamHave(p.team); if (Object.keys(q.bag).some((k) => k in h && h[k] < need().find((o) => o.id === k).need)) return 'legend'; }
    if (q.wanted && p.aggro > 0.3 && d < 300) return 'wanted'; // 🎯 المطلوب: جائزته تغري
    if (p.aggro > 0.35) for (const o of [A.item, A.bag, A.crate]) if (o && !o.taken && D(p, o) < 35 && D(q, o) < 18 && (o === A.bag || o.tier >= 1 || p.aggro > 0.55)) return 'contest'; // (على شي نادر، أو كيس، أو إذا طبعه عدواني)
    if (nearBeam(p) || (X.dock && Math.hypot(p.x - M.x, p.z - M.z) < 320)) return 'beam';
    return p.aggro > 0.72 && d < 25 && p.hp > 70 && 'pers'; // العدواني يبدي (لحد 30 م ودمه زين)، والباقين يتجنبون إلا إذا انضربوا أو تنافسوا
  }
  function botScan(p) {
    const A = p.ai, R = senseR(p), ey = p.y + (p.pose === 'crouch' ? 0.95 : p.pose === 'prone' ? 0.35 : 1.45);
    const cur = A.foe >= 0 ? X.P[A.foe] : null;
    if (cur && (!alive(cur) || !targetable(cur))) setFoe(p, null);
    const cands = []; let heard = null;
    for (const q of X.P) { if (q.team === p.team || !targetable(q)) continue; const dx = q.x - p.x, dz = q.z - p.z; if (Math.abs(dx) > R || Math.abs(dz) > R) continue; const d = Math.hypot(dx, dz); if (d > R) continue;
      if (q.mode === 'glide' && d > 110) continue; if (q.mode === 'rope' && p.mode !== 'rope') continue;
      if (X.t - q.shotT < 2 && d < MT.HEAR && (!heard || d < heard[0])) heard = [d, q]; // 🔊 سمع الرمي
      if ((q.hidden && d > 6.5) || inSmoke(q.x, q.z) || inSmoke(p.x, p.z)) continue;
      cands.push([q === cur ? -1 : d, q]); }
    cands.sort((a, b) => a[0] - b[0]);
    let found = null, checks = 0;
    for (const [d0, q] of cands) { if (checks >= 3) break; const d = d0 < 0 ? D(p, q) : d0;
      if (q !== cur && !wantFight(p, q, d)) continue;
      if (q !== cur && (X.aim[q.i] || 0) >= 3 && !nearBeam(q)) continue; // أقصى 3 آليين على نفس الهدف (برّه الشعاع والشعلة)
      checks++; const c = partCenter(q, 'body'); if (!losFast(p.x, ey, p.z, c[0], c[1], c[2])) continue;
      found = q; break; }
    if (found) { if (found !== cur) { setFoe(p, found); const why = wantFight(p, found, D(p, found)) || 'cur'; X.why[why] = (X.why[why] || 0) + 1; } A.foeVisT = X.t; A.foeX = found.x; A.foeZ = found.z; }
    else if (cur && X.t - A.foeVisT > 4) setFoe(p, null);
    if (!found && heard && !cur && p.aggro > 0.45 && wantFight(p, heard[1], heard[0])) { A.want = heard[1].i; A.wantT = X.t; A.heard = { x: heard[1].x, z: heard[1].z, t: X.t }; }
  }
  /** السلاح حسب المسافة: قريب رشاشة، وسط هجومية، بعيد قناص (للماهر) */
  function pickGun(p, d) {
    const has = (c) => p.guns.findIndex((g) => GUNS[g.id].cls === c && (g.mag > 0 || p.ammo[GUNS[g.id].ammo] > 0) && d <= GUNS[g.id].max * (c === 'sg' ? 0.6 : 1));
    const order = d < 12 ? ['sg', 'smg', 'ar', 'lmg', 'pistol', 'dmr', 'sr'] : d < 25 ? ['smg', 'sg', 'ar', 'lmg', 'pistol', 'dmr', 'sr'] : d < 95 ? ['ar', 'lmg', 'smg', 'dmr', 'sr', 'pistol'] : (p.skill >= 0.7 || d < 160) ? ['sr', 'dmr', 'ar', 'lmg', 'smg', 'pistol'] : ['dmr', 'ar', 'lmg', 'sr', 'smg', 'pistol'];
    for (const c of order) { const k = has(c); if (k >= 0) return k; } return p.cur;
  }
  /** احتمال الإصابة (الدراسة): أساسه 25–55% حسب المهارة، ينزل للنص بآخر المدى، ×0.7 الهدف يتحرك، ×0.5 أول طلقتين */
  function hitChance(p, q, d, W) {
    const moving = Math.hypot(q.vx || 0, q.vz || 0) > 1.2 || (q.speed || 0) > 1.2;
    return lerp(0.25, 0.55, p.skill) * (1 - 0.5 * clamp(d / (W.cls === 'sr' ? 400 : W.cls === 'dmr' ? 350 : W.max), 0, 1)) * (moving ? 0.7 : 1) * (p.ai.shots < 2 ? 0.5 : 1) * ((p.speed || 0) > 1.5 ? 0.85 : 1) * (q.mode === 'down' ? 1.2 : 1);
  }
  const pickRegion = (p) => { const r = X.R(); return r < lerp(0.05, 0.15, p.skill) ? 'head' : r < 0.76 ? 'body' : 'limb'; };
  function botShot(p, q, d, W) {
    const A = p.ai, hitIt = X.R() < hitChance(p, q, d, W); A.shots++;
    p.face = Math.atan2(q.z - p.z, q.x - p.x);
    const [mx, my, mz] = muzzle(p); let [tx, ty, tz] = partCenter(q, hitIt ? pickRegion(p) : 'body');
    const tf = d / W.v; tx += (q.vx || 0) * tf; tz += (q.vz || 0) * tf; ty += dropAt(W.v, d); // يسبق الهدف ويرفع للنزول
    if (!hitIt) { const a = X.R() * 6.2832, m = 0.6 + X.R() * 1.1, nx = -(tz - mz), nz = tx - mx, nl = Math.hypot(nx, nz) || 1; tx += (nx / nl) * Math.cos(a) * m; tz += (nz / nl) * Math.cos(a) * m; ty += Math.sin(a) * m * 0.7; }
    const dx = tx - mx, dy = ty - my, dz = tz - mz, L = Math.hypot(dx, dy, dz); shoot(p, dx / L, dy / L, dz / L);
  }
  /** 🤖 معركة بعيدة عنك (+600 م): نتيجتها كل ثانيتين بنفس نموذج الدقة، بلا رصاص فعلي */
  function farVolley(p, q, d, W) {
    const A = p.ai; if (X.t < (A.farNext || 0)) return; A.farNext = X.t + 2;
    const s = slotOf(p), cad = W.auto ? W.rof + lerp(1.1, 0.45, p.skill) / 4 : Math.max(W.rof, W.cls === 'sr' ? 2.4 : W.cls === 'dmr' ? 0.7 : 0.4); let n = Math.min(s.mag, Math.max(1, Math.round(2 / cad)));
    for (; n > 0 && alive(q) && targetable(q); n--) { shoot(p, 0, 0, 0, true); if (X.R() < hitChance(p, q, d, W) * 0.6) { /* ×0.6: بالمعركة الحقيقية قسم من الطلقات يصيب السواتر والحركة */ const reg = pickRegion(p); gunDamage(p, q, rawDamage(W, reg, d) * (W.pellets ? W.pellets * 0.5 : 1), reg, W.id); } A.shots++; }
    p.fireT = W.rof;
  }
  function botGun(p, dt) {
    gunTick(p, dt); const A = p.ai;
    if ((A.scanT = (A.scanT || 0) - dt) <= 0) { A.scanT = lerp(0.55, 0.3, p.skill) + X.R() * 0.15; botScan(p); }
    const q = A.foe >= 0 ? X.P[A.foe] : null, W0 = gunOf(p);
    if (!q) { // ما أكو عدو: يعبّي، ويتعالج إذا دمه واطي والمكان أمان
      if (W0 && slotOf(p).mag < W0.mag * 0.5 && !p.healing) startReload(p); // (ما يگطع علاجه بالتعبئة)
      const safe = X.t - (A.foeVisT || -99) > 2.5 && p.hitT > 2.5;
      if (!p.healing && p.relT <= 0 && p.mode === 'walk' && safe) { if (p.hp < 50) startHeal(p); else if (p.hp < 85 && p.en < 30 && (p.heals.drink || p.heals.pill) && p.hitT > 5) startHeal(p, p.heals.drink ? 'drink' : 'pill'); }
      return; }
    if (X.t - A.foeVisT > 0.7) { if (X.t - A.foeVisT < 5) botNade(p, q); return; } // ما يشوفه هسه (مختبي ورا ساتر: يمكن يذبّ رمانة)
    if (p.blindT > X.t) return; // ⚡ معمي
    if (X.t - A.foeVisT < 0.4 && botNade(p, q)) return;
    if (p.healing && p.hp > 20) p.healing = null;
    if (p.mode === 'walk' && p.speed < 0.5 && !p.chan) p.face = Math.atan2(q.z - p.z, q.x - p.x);
    if (X.t < A.readyT || p.relT > 0 || p.swapT > 0 || p.healing || landSafe(p) || p.mode === 'drive' || (p.chan && p.chan.kind === 'bag')) return;
    const d = Math.hypot(q.x - p.x, q.z - p.z, (q.y - p.y) * 0.5);
    const lightOnly = p.mode === 'ride' || p.mode === 'rope';
    const k = lightOnly ? lightGun(p) : pickGun(p, d); if (k >= 0 && k !== p.cur) { swapGun(p, k); return; }
    const W = gunOf(p), s = slotOf(p); if (!W) return;
    if (s.mag <= 0) { if (!startReload(p)) { const j = p.guns.findIndex((g, i) => i !== p.cur && (g.mag > 0 || p.ammo[GUNS[g.id].ammo] > 0)); if (j >= 0) swapGun(p, j); } return; }
    if (((W.cls === 'sr' || W.cls === 'dmr') && d > 160 && p.skill < 0.7) || d > (W.cls === 'sr' ? 400 : W.cls === 'dmr' ? 350 : W.max)) return; // القنص لحد 400 م بس للماهر
    if (X.t < (A.pauseT || 0) || p.fireT > 0) return;
    const hu = X.P[0];
    if (D(p, hu) > MT.FAR && D(q, hu) > MT.FAR) { farVolley(p, q, d, W); return; }
    botShot(p, q, d, W);
    if (W.auto) { A.burst = (A.burst || 0) - 1; if (A.burst <= 0) { A.burst = d < 25 ? 4 + Math.floor(X.R() * 5) : d < 70 ? 3 + Math.floor(X.R() * 3) : 1 + Math.floor(X.R() * 2); A.pauseT = X.t + lerp(1.1, 0.45, p.skill) * (d > 60 ? 1.6 : 1) + X.R() * 0.3; } }
    else A.pauseT = X.t + (W.cls === 'sr' ? lerp(1.0, 0.35, p.skill) : W.cls === 'dmr' ? lerp(0.7, 0.25, p.skill) : W.cls === 'sg' ? lerp(0.45, 0.15, p.skill) : lerp(0.4, 0.14, p.skill));
  }
  /** وين يوگف بالعركة: مسافة تناسب سلاحه، يتحرك جنب لجنب، ويروح للساتر لمن ينضرب */
  function fightWp(p, q) {
    const A = p.ai, d = D(p, q) || 1, W = gunOf(p) || GUNS.pistol;
    if (A.cover && A.coverUntil > X.t) return A.cover;
    const [lo, hi] = W.cls === 'smg' ? [6, 28] : W.cls === 'sg' ? [2, 11] : W.cls === 'ar' || W.cls === 'lmg' ? [12, 75] : W.cls === 'dmr' ? [40, 200] : W.cls === 'sr' ? [50, 260] : [4, 18], ux = (q.x - p.x) / d, uz = (q.z - p.z) / d;
    if (q.mode === 'down' && d > 3) return { x: q.x - ux * 2, z: q.z - uz * 2 };
    if (d > hi) { const go = Math.min(60, d - hi * 0.8); p.pose = 'stand'; return { x: p.x + ux * go, z: p.z + uz * go }; }
    if (d < lo && p.aggro < 0.7) { p.pose = 'stand'; return { x: p.x - ux * 6, z: p.z - uz * 6 }; }
    if (!A.strafeT || X.t > A.strafeT) { A.strafeT = X.t + 1.2 + X.R() * 1.6; const r = X.R(); A.strafe = r < 0.3 ? 0 : r < 0.65 ? -1 : 1; }
    if (A.strafe === 0) { p.pose = (W.cls === 'sr' || W.cls === 'dmr') && d > 120 ? 'prone' : d > 30 && p.skill > 0.55 ? 'crouch' : 'stand'; return null; }
    p.pose = 'stand'; const s = A.strafe * (3 + X.R() * 3); return { x: p.x - uz * s, z: p.z + ux * s };
  }
  /** ساتر من الضارب: نقطة قريبة الخط بينها وبينه مسدود */
  function coverSpot(p, a) {
    const a0 = Math.atan2(p.z - a.z, p.x - a.x);
    for (const r of [4, 7, 10]) for (const da of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) { const x = p.x + Math.cos(a0 + da) * r, z = p.z + Math.sin(a0 + da) * r, g = botGround(x, z, p.y);
      if (Math.abs(g - p.y) > 2.5 || G.water(x, z, g + 0.05) || G.houseAt(x, z, 0.2)) continue;
      if (!losFast(a.x, a.y + 1.4, a.z, x, g + 1.1, z)) return { x, z, cover: true }; }
    return null;
  }

  // ---------------- 🤝 الإنعاش والسحب والزحف
  function reviveTick(p, dt) {
    if (p.reviving < 0) return; const q = X.P[p.reviving];
    if (!q || q.mode !== 'down' || p.mode !== 'walk' || D(p, q) > 2.6 || (!p.bot && (S.hero.speed || 0) > 1.2)) { p.reviving = -1; p.revT = 0; if (!p.bot) emit(['mReviveStop']); return; }
    q.revByT = X.t; p.revT += dt; p.speed = 0;
    if (p.revT >= BLOOD.REVIVE) { p.reviving = -1; p.revT = 0; q.hp = BLOOD.REVIVE_HP; q.bleed = 0; setMode(q, 'walk'); q.pose = 'crouch'; addPts(p, 1, 'revive'); addCash(p, CASH.revive, 'revive'); p.stats.revives++; emit(['mRevived', q.i, p.i]); chat(q, 'شكراً! 💪'); }
  }
  function startRevive(p, q) { if (!q || q.mode !== 'down' || q.team !== p.team || D(p, q) > 2.6 || p.mode !== 'walk') return false; p.reviving = q.i; p.revT = 0; p.drag = -1; p.healing = null; if (!p.bot) emit(['mReviveStart', q.i]); return true; }
  function dragTick(p) {
    if (p.drag < 0) return; const q = X.P[p.drag];
    if (!q || q.mode !== 'down' || p.mode !== 'walk' || D(p, q) > 4) { p.drag = -1; return; }
    const f = p.face || 0; let tx = p.x - Math.cos(f) * 1.1, tz = p.z - Math.sin(f) * 1.1; [tx, tz] = G.collide(tx, tz, 0.3, HOUSEP, p.y, 0.6);
    q.x = tx; q.z = tz; q.y = Math.max(botGround(tx, tz, p.y + 0.5), G.SEA - 0.9); q.face = Math.atan2(p.z - q.z, p.x - q.x);
    if (!q.bot) { const h = S.hero; h.x = q.x; h.z = q.z; h.y = q.y; }
  }
  /** الآلي الواگع يزحف يم أقرب صاحب واگف */
  function botDown(p, dt) {
    if (p.selfRev && p.selfRevT < 0 && p.hitT > 2 && !X.teams[p.team].members.some((i) => i !== p.i && X.P[i].mode === 'walk' && D(X.P[i], p) < 40)) p.selfRevT = 0; // 💉 ماكو أحد يلحگني: أنعش نفسي
    if (p.selfRevT >= 0) { p.speed = 0; return; }
    if (X.P.some((q) => q.drag === p.i)) return; let best = null, bd = 80;
    for (const i of X.teams[p.team].members) { const q = X.P[i]; if (q === p || q.mode !== 'walk') continue; const d = D(p, q); if (d < bd) { bd = d; best = q; } }
    if (!best || bd < 1.6) { p.speed = 0; return; }
    const sp = BLOOD.CRAWL, dx = best.x - p.x, dz = best.z - p.z, d = Math.hypot(dx, dz);
    let [x, z] = G.collide(p.x + (dx / d) * sp * dt, p.z + (dz / d) * sp * dt, 0.35, HOUSEP, p.y, 0.6); const ny = botGround(x, z, p.y + 0.3);
    if (Math.abs(ny - p.y) < 0.6 && !G.water(x, z, ny + 0.05)) { p.x = x; p.z = z; p.y = ny; p.face = Math.atan2(dz, dx); p.speed = sp; p.vx = (dx / d) * sp; p.vz = (dz / d) * sp; }
  }

  // ---------------- 🚗 المركبات: دم وتحترگ وتنفجر، السايق والركّاب ينضربون، والدعس
  function carDamage(c, amt, a) {
    if (c.dead || c.burnT > 0 || !(amt > 0)) return; c.hp -= amt; c.lastBy = a ? a.i : -1;
    if (c.hp <= 0) { c.hp = 0; c.burnT = 3.5; emit(['mCarFire', c.i]);
      if (c.driver >= 0 && X.P[c.driver] && X.P[c.driver].bot) ejectDriver(X.P[c.driver]);
      for (const j of c.pass.slice()) if (X.P[j].bot) unride(X.P[j]); }
  }
  function explode(c) {
    c.dead = true; c.burnT = 0; c.v = 0; const a = c.lastBy >= 0 ? X.P[c.lastBy] : null; fx(c.x, c.gy + 0.8, c.z, 'boom'); emit(['mBoom', c.x, c.gy, c.z, c.i]);
    const inside = new Set([...c.pass]); if (c.driver >= 0) inside.add(c.driver); if (c.linked && ((!VEH[c.kind].water && (S.hero.mode === 'drive' || S.hero.mode === 'getin' || S.hero.mode === 'getout')) || (VEH[c.kind].water && S.boat))) inside.add(0);
    if (c.driver >= 0 && X.P[c.driver]) ejectDriver(X.P[c.driver]); for (const j of c.pass.slice()) unride(X.P[j]);
    if (c.linked) { if (VEH[c.kind].water) { if (S.boat && X.myBoat === c.i) sim.leaveBoat(true); X.myBoat = -1; } else { if (S.hero.mode === 'drive' || S.hero.mode === 'getin' || S.hero.mode === 'getout') sim.kickOut(); sim.hideCar(); } c.linked = false; }
    for (const q of X.P) { if (!targetable(q)) continue; const d = Math.hypot(q.x - c.x, q.z - c.z, (q.y - c.gy) * 0.7); if (d > 7 && !inside.has(q.i)) continue;
      const dmg = inside.has(q.i) ? 140 : 130 * (1 - d / 7); if (q.mode === 'down') hurt(q, dmg, a, { kind: 'boom' }); else { const r = armorCut(q, 'body', dmg); hurt(q, r.dmg, a, { kind: 'boom', broke: r.broke }); } }
  }
  /** الدعس: المركبة تضرب حسب سرعتها، فوك 50 كم/س توگّع (ما تدعس صاحبك) */
  function runOvers() {
    for (const c of X.cars) { if (c.dead || VEH[c.kind].water) continue; const v = c.linked ? (sim.car ? sim.car.vf : 0) : c.v, drv = c.linked ? (S.hero.mode === 'drive' ? 0 : -1) : c.driver; if (drv < 0 || Math.abs(v) < 2.5) continue;
      const V = VEH[c.kind], cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), dp = X.P[drv];
      for (const q of X.P) { if (q.i === drv || q.team === dp.team || (q.mode !== 'walk' && q.mode !== 'down') || landSafe(q)) continue; const dx = q.x - c.x, dz = q.z - c.z; if (dx * dx + dz * dz > 20) continue;
        const lu = dx * cs + dz * sn, lv = -dx * sn + dz * cs; if (Math.abs(lu) > V.L / 2 + 0.35 || Math.abs(lv) > V.W / 2 + 0.35 || Math.abs(q.y - c.gy) > 1.6 || (q.runT || 0) > X.t) continue;
        q.runT = X.t + 1; const dmg = runOverDmg(v); if (!dmg) continue; const side = lv >= 0 ? 1 : -1;
        q.x += -sn * side * 1.3; q.z += cs * side * 1.3; if (!q.bot) { const h = S.hero; h.x = q.x; h.z = q.z; h.stun = Math.max(h.stun || 0, 0.6); }
        carDamage(c, 12, dp); fx(q.x, q.y + 1, q.z, 'blood');
        if (dmg >= 150) { if (q.mode === 'down') eliminate(q, dp, { kind: 'car' }); else { q.hp = 0; hurt(q, 1, dp, { kind: 'car' }); if (q.mode === 'walk') knock(q, dp, { kind: 'car' }); } }
        else if (q.mode === 'down') hurt(q, dmg, dp, { kind: 'car' }); else { const r = armorCut(q, 'body', dmg); hurt(q, r.dmg, dp, { kind: 'car' }); } } }
  }
  function stepCars(dt) {
    for (const lc of X.cars) { if (!lc.linked) continue; if (VEH[lc.kind].water) { const B = S.boat; if (B && X.myBoat === lc.i) { lc.x = B.x; lc.z = B.z; lc.yaw = B.yaw; lc.gy = B.y; lc.v = B.v; } } else { const pc = sim.car; lc.x = pc.x; lc.z = pc.z; lc.yaw = pc.yaw; lc.y = pc.y; lc.gy = pc.y - 0.52; lc.v = pc.vf; } }
    for (const c of X.cars) { if (c.burnT > 0) { c.burnT -= dt; c.v *= Math.pow(0.2, dt); if (c.burnT <= 0) explode(c); } if (!c.linked && !VEH[c.kind].water && c.driver < 0 && !c.dead) c.gy = c.y; }
    // الركّاب: بمقاعدهم
    for (const c of X.cars) for (let k = 0; k < c.pass.length; k++) { const q = X.P[c.pass[k]], s = seatOf(c, k + 1); q.x = s.x; q.z = s.z; q.y = s.y - 0.45; q.seatY = s.y; q.vx = Math.cos(c.yaw) * (c.v || 0); q.vz = Math.sin(c.yaw) * (c.v || 0); if (!q.bot) { const h = S.hero; h.x = s.x; h.z = s.z; h.y = q.y; h.vx = q.vx; h.vz = q.vz; if (h.mode === 'ride' && !(q.ai && q.ai.foe >= 0)) h.face = c.yaw; } }
    // 🤖 الزملاء الآليين يركبون ويّاك (إذا سيارتك واكفة وهمّه يمّك)، وينزلون لمن تنزل
    const lc = X.cars.find((c) => c.linked && !VEH[c.kind].water), drv = lc && S.hero.mode === 'drive';
    if (lc) { if (drv && Math.abs(sim.car.vf) < 1.5) for (const i of X.teams[0].members) { const q = X.P[i]; if (!q.bot || q.mode !== 'walk' || q.chan || q.reviving >= 0 || lc.pass.length >= VEH[lc.kind].seats - 1 || D(q, lc) > 9) continue; const g = q.ai.goal; if (g === 'fight' || g === 'basket' || g === 'item' || g === 'bag' || g === 'revive') continue; q.mode = 'ride'; q.ride = lc.i; lc.pass.push(q.i); emit(['mCarBoard', q.i, lc.i]); }
      if (!drv) for (const j of lc.pass.slice()) if (X.P[j].bot) unride(X.P[j]); }
  }
  function unride(q) {
    const c = X.cars[q.ride]; if (c) { const k = c.pass.indexOf(q.i); if (k >= 0) c.pass.splice(k, 1); const s = Math.sin(c.yaw), co = Math.cos(c.yaw), sd = k % 2 ? 1 : -1; let x = c.x - s * sd * 1.8, z = c.z + co * sd * 1.8; [x, z] = G.collide(x, z, 0.4, HOUSEP, null); q.x = x; q.z = z; q.y = G.H(x, z); }
    q.ride = -1; q.mode = 'walk'; q.seatY = null; if (!q.bot) { const h = S.hero; Object.assign(h, { mode: 'walk', x: q.x, z: q.z, y: q.y, vx: 0, vz: 0, air: false }); emit(['mUnride']); }
  }
  // ---------------- 🎁 الغنائم: الصناديق تعطي رصاص وعلاج وأحياناً درع مستوى 2، والكيس ينطيك اللي بيه
  function lootTake(p, L) {
    const out = [], cap = ammoCap(p);
    for (const [k, n] of Object.entries(L.heals || {})) { const m = Math.min(n, Math.max(0, limOf(p, k) - (p.heals[k] || 0))); if (!m) continue; p.heals[k] = (p.heals[k] || 0) + m; out.push(HEALS[k].icon + (m > 1 ? '×' + m : '')); if (n > m) L.heals[k] = n - m; else delete L.heals[k]; } // 🧺 حدود الزبيل
    for (const slot of ['helm', 'vest']) { const a = L[slot]; if (!a) continue; const cur = p[slot]; if (!cur || a.l > cur.l || (a.l === cur.l && a.d > cur.d)) { p[slot] = a; L[slot] = cur && cur.l >= 2 ? cur : null; out.push((slot === 'helm' ? '🪖' : '🦺') + a.l); } }
    for (const [k, n] of Object.entries(L.ammo || {})) { const m = Math.min(n, Math.max(0, (cap[k] || 0) - (p.ammo[k] || 0))); if (!m) continue; p.ammo[k] = (p.ammo[k] || 0) + m; out.push('🔸' + AMMO[k].name + '×' + m); if (n > m) L.ammo[k] = n - m; else delete L.ammo[k]; } // (لحد مخزونك المليان)
    for (const [k, n] of Object.entries(L.nades || {})) { const m = Math.min(n, Math.max(0, limOf(p, 'nades') - nadeCount(p))); if (!m) continue; p.nades[k] = (p.nades[k] || 0) + m; if (!p.nades[p.nadeSel]) p.nadeSel = k; out.push(NADES[k].icon + (m > 1 ? '×' + m : '')); if (n > m) L.nades[k] = n - m; else delete L.nades[k]; }
    if (L.cash > 0) { addCash(p, L.cash, 'loot'); out.push('💵' + L.cash); L.cash = 0; }
    return out.join(' ');
  }
  function crateLoot(p, c) {
    if (!c.loot) { const R = X.R, L = { heals: {}, ammo: {} }; // الصندوق ينحسب أول مرة ينفتح (حسب عدّة اللي فتحه)
      for (const [a, n] of Object.entries(ammoCap(p))) L.ammo[a] = n; // 🔸 الصندوق يملّي رصاصك
      if (R() < 0.35) L.nades = { [NADE_IDS[Math.floor(R() * NADE_IDS.length)]]: 1 }; if (R() < 0.25) L.cash = 50 + Math.round(R() * 10) * 10;
      const hk = R() < 0.45 ? 'band' : R() < 0.6 ? 'kit' : R() < 0.75 ? 'drink' : R() < 0.9 ? 'pill' : 'med'; L.heals[hk] = hk === 'band' ? 2 + Math.floor(R() * 2) : 1;
      if (R() < (c.house ? 0.22 : 0.14)) L.helm = { l: 2, d: ARMOR.helm[2] }; if (R() < (c.house ? 0.22 : 0.14)) L.vest = { l: 2, d: ARMOR.vest[2] };
      c.loot = L; }
    return lootTake(p, c.loot);
  }

  // ================================================================ 💣 القنابل: رمية بقوس (جاذبية وارتداد)، الرمانة تبدي من تسحب الحلقة
  /** نقطة الرمية (يد اللاعب) حسب وضعيته */
  function handPos(p) { const f = p.face || 0, pose = p.pose || 'stand'; return [p.x + Math.cos(f) * 0.35, p.y + (pose === 'prone' ? 0.45 : pose === 'crouch' ? 1.1 : 1.65), p.z + Math.sin(f) * 0.35]; }
  /** سرعة الرمية من اتجاه التصويب: ترتفع شوية فوك خط المؤشر (المنبطح يذب أقرب) */
  function throwVel(p, d) {
    const hor = Math.hypot(d[0], d[2]) || 1, pitch = clamp(Math.atan2(d[1], hor) + 0.2, -0.7, 1.25), yaw = Math.atan2(d[2], d[0]), v = NADE_V * (p.pose === 'prone' ? 0.55 : p.pose === 'crouch' ? 0.85 : 1);
    return [Math.cos(yaw) * Math.cos(pitch) * v + (p.vx || 0) * 0.4, Math.sin(pitch) * v, Math.sin(yaw) * Math.cos(pitch) * v + (p.vz || 0) * 0.4];
  }
  function throwNade(p, type, v, fuse) {
    if (!(p.nades[type] > 0) || !X) return false; p.nades[type]--; if (!p.nades[type]) delete p.nades[type];
    const [x, y, z] = handPos(p); X.nades.push({ type, x, y, z, vx: v[0], vy: v[1], vz: v[2], fuse: fuse != null ? fuse : NADES[type].fuse, by: p.i, team: p.team, t: 0, rest: false, n: 0 });
    p.cook = null; p.throwT = X.t; p.noiseT = 1; p.hidden = false; p.healing = null; p.stats.nades++; act(p);
    if (!p.nades[p.nadeSel]) p.nadeSel = NADE_IDS.find((k) => p.nades[k] > 0) || p.nadeSel;
    emit(['mThrow', p.i, type, x, y, z]); return true;
  }
  /** وگع أو انطرد وهو ساحب الحلقة: الرمانة تطيح يمّه */
  function dropCook(p) { const c = p.cook; if (!c) return; p.cook = null; const T = NADES[c.type]; if (!T.fuse) return; throwNade(p, c.type, [0, 0.5, 0], Math.max(0.05, T.fuse - (X.t - c.t0))); }
  /** خطوة جسم رمية: يرجع ضربة (إذا صاب شي) */
  function nadeMove(n, dt) {
    const nvy = n.vy - GRAV * dt, x1 = n.x + n.vx * dt, y1 = n.y + (n.vy + nvy) * 0.5 * dt, z1 = n.z + n.vz * dt; n.vy = nvy;
    const h = castSeg(n.x, n.y, n.z, x1, y1, z1, n.by, null, -1);
    if (!h) { n.x = x1; n.y = y1; n.z = z1; return null; }
    const s = Math.max(0, h.s - 0.04 / Math.max(h.L, 1e-3)); n.x += (x1 - n.x) * s; n.y += (y1 - n.y) * s; n.z += (z1 - n.z) * s; return h;
  }
  function stepNades(dt) {
    // 🫴 الرمانة بإيدك: إذا ما ذبيتها بوقتها تنفجر بيك
    for (const p of X.P) { const c = p.cook; if (!c) continue; const T = NADES[c.type]; if (p.mode !== 'walk' && p.mode !== 'ride') { dropCook(p); continue; } if (T.fuse && X.t - c.t0 >= T.fuse) { p.cook = null; p.nades[c.type]--; if (!p.nades[c.type]) delete p.nades[c.type]; const [x, y, z] = handPos(p); if (!p.bot) emit(['mCookBoom', c.type]); detonate({ type: c.type, x, y, z, by: p.i, team: p.team }); } }
    for (let k = X.nades.length - 1; k >= 0; k--) {
      const n = X.nades[k]; n.t += dt; n.fuse -= dt; let gone = false;
      if (!n.rest) for (let sub = 0; sub < 2 && !n.rest && !gone; sub++) {
        const h = nadeMove(n, dt / 2); if (!h) continue; n.n++;
        if (n.type === 'molo') { ignite(n, h); gone = true; break; } // 🔥 المولوتوف ينكسر بأول شي يصيبه
        if (h.kind === 'water') { n.rest = true; n.wet = true; n.y = (typeof h.o === 'number' ? h.o : n.y) - 0.25; emit(['mNadeSplash', n.x, n.y, n.z]); break; } // (مستوى الماي بـ h.o)
        if (h.kind === 'ground' || (h.kind === 'coll' && h.o === ROOF)) { const up = n.vy < 0; n.vy = up ? Math.abs(n.vy) * 0.28 : -Math.abs(n.vy) * 0.28; n.vx *= 0.42; n.vz *= 0.42; if (up && Math.abs(n.vy) < 1.2 && Math.hypot(n.vx, n.vz) < 2) { n.rest = true; n.vx = n.vz = n.vy = 0; n.y += 0.04; } }
        else { n.vx *= -0.35; n.vz *= -0.35; n.vy *= 0.5; } // حايط/شجرة/سيارة/لاعب: ترتد لورا
        if (n.n > 10) { n.rest = true; n.y = Math.max(n.y, Hq(n.x, n.z) + 0.05); }
      }
      if (!gone && n.y < G.SEA - 40) gone = true;
      if (!gone && n.type === 'frag' && n.fuse < 2.6 && !n.warned && (n.rest || n.vy < 0)) { n.warned = true; nadeAlarm(n); } // 🏃 الآليين اللي يمّها ينهزمون (إذا انتبهوا)
      if (!gone && n.fuse <= 0 && n.type !== 'molo') { detonate(n); gone = true; }
      if (gone) { X.nades[k] = X.nades[X.nades.length - 1]; X.nades.pop(); }
    }
    stepFires(dt);
  }
  function nadeAlarm(n) { for (const q of X.P) { if (!q.bot || q.mode !== 'walk' || Math.hypot(q.x - n.x, q.z - n.z) > NADES.frag.r + 1 || Math.abs(q.y - n.y) > 4) continue; if (X.R() > 0.45 + q.skill * 0.6) continue; q.ai.nadeRun = { x: n.x, z: n.z, until: X.t + n.fuse + 0.4 }; q.ai.think = 0; q.chan = null; q.healing = null; if (q.reviving >= 0) { q.reviving = -1; q.revT = 0; } } }
  /** 💥 الانفجار/التأثير */
  function detonate(n) {
    const T = NADES[n.type], a = X.P[n.by] || null; if (!T) return;
    if (n.type === 'frag') {
      fx(n.x, n.y + 0.3, n.z, 'boom'); emit(['mNade', 'frag', n.x, n.y, n.z, n.wet ? 1 : 0]);
      const R0 = n.wet ? T.r * 0.5 : T.r;
      for (const q of X.P) { if (!targetable(q) || (q.team === n.team && q.i !== n.by) || landSafe(q) || guarded(q)) continue; // (بلا نار صديقة — بس اللي ذبها ينضرب؛ وحرس الشعاع وحماية الهبوط يحمون)
        const cy = q.mode === 'down' || q.pose === 'prone' ? q.y + 0.3 : q.y + 0.9, d = Math.hypot(q.x - n.x, cy - (n.y + 0.2), q.z - n.z); if (!(d <= R0)) continue;
        if (q.mode === 'drive' || q.mode === 'ride') continue; // (جوّه السيارة: السيارة تاكل الضربة)
        if (d > 0.8 && !losFast(n.x, n.y + 0.35, n.z, q.x, cy, q.z)) continue; // 🧱 الساتر يحمي
        const raw = (d <= T.kill ? T.dmg : T.dmg * Math.pow((R0 - d) / (R0 - T.kill), 1.5)) * (n.wet ? 0.5 : 1), src = q.i === n.by ? null : a;
        if (q.mode === 'down') hurt(q, raw, src, { kind: 'nade', w: 'frag' }); else { const r = armorCut(q, 'body', raw); hurt(q, r.dmg, src, { kind: 'nade', w: 'frag', broke: r.broke }); } }
      for (const c of X.cars) { if (c.dead) continue; const d = Math.hypot(c.x - n.x, c.z - n.z, (c.gy + 0.8 - n.y) * 0.7); if (d < R0) carDamage(c, 160 * (1 - d / R0), a); }
      for (const q of X.P) if (q.mode === 'drive' || q.mode === 'ride') { const c = X.cars[q.mode === 'ride' ? q.ride : carOf(q)]; if (c && Math.hypot(c.x - n.x, c.z - n.z) < 2.5) hurt(q, armorCut(q, 'body', 30).dmg, q.i === n.by ? null : a, { kind: 'nade', w: 'frag' }); }
    } else if (n.type === 'smoke') {
      X.smokes.push({ x: n.x, z: n.z, y: n.wet ? n.y + 0.2 : n.y, t: T.dur, r: T.r, dur: T.dur, nade: true }); emit(['mNade', 'smoke', n.x, n.y, n.z]);
    } else if (n.type === 'stun') {
      fx(n.x, n.y + 0.4, n.z, 'bang'); emit(['mNade', 'stun', n.x, n.y, n.z]);
      for (const q of X.P) { if ((q.mode !== 'walk' && q.mode !== 'down' && q.mode !== 'ride' && q.mode !== 'rope') || guarded(q)) continue; const d = Math.hypot(q.x - n.x, q.y + 1.4 - n.y, q.z - n.z); if (!(d <= T.r)) continue;
        if (d > 1 && !losFast(n.x, n.y + 0.3, n.z, q.x, q.y + 1.4, q.z)) continue;
        const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(n.z - q.z, n.x - q.x) - q.face), Math.cos(Math.atan2(n.z - q.z, n.x - q.x) - q.face))), face = ang < 0.9 ? 1 : ang < 1.8 ? 0.6 : 0.3;
        const dur = T.blind * face * (d < 5 ? 1 : lerp(1, 0.4, (d - 5) / (T.r - 5))); if (dur < 0.4) continue;
        q.blindT = Math.max(q.blindT || 0, X.t + dur); if (q.chan && q.chan.kind !== 'bag') q.chan = null;
        if (q.bot) { q.ai.readyT = Math.max(q.ai.readyT || 0, X.t + dur + 0.3); q.ai.scanT = dur; } else emit(['mBlind', dur]); }
    } else if (n.type === 'molo') ignite(n, null);
  }
  /** 🔥 المولوتوف: نار على الأرض 10 ث (بالماي تنطفي) */
  function ignite(n, h) {
    if (h && h.kind === 'water') { emit(['mNadeSplash', n.x, n.y, n.z]); fx(n.x, n.y, n.z, 'splash'); return; }
    const onRoof = h && h.kind === 'coll' && h.o === ROOF, y = onRoof ? n.y : Math.max(Hq(n.x, n.z), n.y - 2.5), T = NADES.molo;
    X.fires.push({ x: n.x, y, z: n.z, r: T.r, t: T.dur, by: n.by, team: n.team }); emit(['mNade', 'molo', n.x, y, n.z]);
  }
  const inFire = (p) => X.fires.find((f) => Math.hypot(p.x - f.x, p.z - f.z) < f.r + 0.3 && Math.abs(p.y - f.y) < 2);
  function stepFires(dt) {
    if (!X.fires.length) return;
    for (const f of X.fires) f.t -= dt; X.fires = X.fires.filter((f) => f.t > 0);
    for (const p of X.P) { if (p.mode !== 'walk' && p.mode !== 'down') continue; const f = inFire(p); if (!f || (p.team === f.team && p.i !== f.by) || guarded(p) || landSafe(p)) continue;
      p.burn = (p.burn || 0) + NADES.molo.dps * dt; if (p.burn >= 4) { const a = p.i === f.by ? null : X.P[f.by]; hurt(p, p.burn, a, { kind: 'fire', w: 'molo' }); p.burn = 0; } // (النار ما يحميك منها درع)
      if (p.bot && p.mode === 'walk' && !(p.ai.fireRun && X.t < p.ai.fireRun.until)) { p.ai.fireRun = { x: f.x, z: f.z, until: X.t + 2.5, r: f.r }; p.ai.think = 0; p.chan = null; p.healing = null; } }
  }
  /** قوس الرمية (للرسم): النقاط لحد أول شي يصيبه، أو 3 ث */
  function nadeArc(p, d) {
    const v = throwVel(p, d), [x, y, z] = handPos(p), n = { x, y, z, vx: v[0], vy: v[1], vz: v[2], by: p.i }, pts = [[x, y, z]];
    for (let k = 0; k < 45; k++) { const h = nadeMove(n, 0.066); pts.push([n.x, n.y, n.z]); if (h) return { pts, hit: [n.x, n.y, n.z], kind: h.kind }; }
    return { pts, hit: null };
  }
  /** 🤖 الآلي يذب: رمانة على اللي مختبي ورا ساتر، مولوتوف على اللي مكمّن، وصاعقة قبل الهجمة */
  function botNade(p, q) {
    const A = p.ai; if (!q || X.t < (A.nadeT || 0) || p.mode !== 'walk' || p.healing || p.relT > 0 || p.blindT > X.t || landSafe(p) || nadeCount(p) <= 0) return false;
    A.nadeT = X.t + 3 + X.R() * 4;
    if (guarded(q)) return false; // (يم الشعاع الحرس يمنع)
    const hidden = X.t - A.foeVisT > 0.7, tx = hidden && A.foeX != null ? A.foeX : q.x, tz = hidden && A.foeZ != null ? A.foeZ : q.z, d = Math.hypot(tx - p.x, tz - p.z), still = (q.speed || 0) < 0.6;
    let type = null;
    if (p.nades.frag && d > 8 && d < 32 && (hidden || (still && d < 24)) && X.R() < 0.4 + p.skill * 0.35) type = 'frag';
    else if (p.nades.molo && d > 7 && d < 28 && still && X.R() < 0.45) type = 'molo';
    else if (p.nades.stun && !hidden && d > 5 && d < 16 && p.aggro > 0.55 && X.R() < 0.3) type = 'stun';
    if (!type) return false;
    return botThrowAt(p, type, tx, tz, q.y);
  }
  /** يرمي على نقطة: يحسب زاوية القوس (الواطي)، بغلطة حسب مهارته، والرمانة يطبخها حتى تنفجر قريب من وصولها */
  function botThrowAt(p, type, tx, tz, ty = null) {
    const e = (1 - p.skill) * 3.2 + 0.4, a = X.R() * 6.28; tx += Math.cos(a) * e * X.R(); tz += Math.sin(a) * e * X.R();
    const [hx, hy, hz] = handPos(p), R = Math.hypot(tx - hx, tz - hz), hgt = (ty != null ? ty : Hq(tx, tz)) - hy, v = NADE_V, g = GRAV;
    const disc = v ** 4 - g * (g * R * R + 2 * hgt * v * v), th = disc >= 0 ? Math.atan((v * v - Math.sqrt(disc)) / (g * R)) : Math.PI / 4, yaw = Math.atan2(tz - hz, tx - hx);
    p.face = yaw; const T = NADES[type], flight = R / Math.max(1, v * Math.cos(th));
    const fuse = T.fuse ? Math.min(T.fuse, Math.max(flight + 0.15, flight + lerp(1.8, 0.5, p.skill))) : 0;
    return throwNade(p, type, [Math.cos(yaw) * Math.cos(th) * v, Math.sin(th) * v, Math.sin(yaw) * Math.cos(th) * v], fuse);
  }

  // ================================================================ 🎁 الغنائم المتفرّقة (تنلقط تلقائياً)
  function lootNear(x, z, r) { const out = [], C = MT.LOOT_CELL, ci = Math.floor(x / C), cj = Math.floor(z / C); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = X.lootG.get((ci + i) + ',' + (cj + j)); if (c) for (const o of c) if (!o.taken && Math.abs(o.x - x) < r && Math.abs(o.z - z) < r && Math.hypot(o.x - x, o.z - z) < r) out.push(o); } return out; }
  /** محتوى النقطة لهاللاعب (الرصاص حسب عياراته) */
  function lootBundle(p, o) {
    if (o.k === 'ammo') { const L = { ammo: {} }; for (const [k, n] of Object.entries(ammoCap(p))) L.ammo[k] = Math.ceil(n / 2); return L; }
    if (o.k === 'heal') return { heals: { [o.h]: o.h === 'band' ? 3 : 1 } };
    if (o.k === 'nade') return { nades: { [o.n]: 1 } };
    if (o.k === 'cash') return { cash: o.v };
    return { [o.a]: { l: 2, d: ARMOR[o.a][2] } };
  }
  function lootTick(p) {
    if (p.mode !== 'walk' || p.swim) return;
    for (const o of lootNear(p.x, p.z, MT.LOOT_R)) { if (Math.abs(o.y - p.y) > 1.6) continue; const got = lootTake(p, lootBundle(p, o)); if (!got) continue; o.taken = true; if (!p.bot) emit(['mLoot', got, o.k]); act(p); }
  }

  // ================================================================ 🏪 بسطات أبو جاسم والفلوس
  const stallNear = (p, r = MT.STALL_R + 1.6) => X.stalls.find((st) => D(p, st) < r && Math.abs(p.y - st.y) < 3);
  const teamAwm = (t) => X.teams[t].members.some((i) => X.P[i].guns.some((g) => g.id === 'awm'));
  /** يعطيه سلاح (الأفعى/أبو صحن) مكان سلاحه الرئيسي اللي بإيده (أو الأول) */
  function giveGun(p, id, rounds) {
    const W = GUNS[id], k = GUNS[p.guns[p.cur].id].cls !== 'pistol' ? p.cur : 0, old = p.guns[k].id; p.guns[k] = { id, mag: W.mag, scope: W.scope };
    p.ammo[W.ammo] = Math.min(ammoCap(p)[W.ammo], (p.ammo[W.ammo] || 0) + rounds); p.cur = k; p.relT = 0; p.swapT = 0.6; p.spray = 0; if (!p.bot) emit(['mSwap', id]); return old;
  }
  /** شنو يصير لمن تشتري (true = تم، أو سبب الرفض) */
  function buyApply(p, id) {
    const T = X.teams[p.team];
    switch (id) {
      case 'ammo': { let n = 0; for (const [k, c] of Object.entries(ammoCap(p))) { const m = Math.max(0, c - (p.ammo[k] || 0)); p.ammo[k] = (p.ammo[k] || 0) + m; n += m; } return n > 0 || 'full'; }
      case 'helm2': case 'helm3': case 'vest2': case 'vest3': { const slot = id.slice(0, 4), l = +id[4], cur = p[slot]; if (cur && (cur.l > l || (cur.l === l && cur.d >= ARMOR[slot][l]))) return 'have'; p[slot] = { l, d: ARMOR[slot][l] }; return true; }
      case 'awm': if (teamAwm(p.team)) return 'teamawm'; giveGun(p, 'awm', 10); return true;
      case 'dp28': if (p.guns.some((g) => g.id === 'dp28')) return 'have'; giveGun(p, 'dp28', 94); return true;
      case 'med': case 'kit': case 'pill': if ((p.heals[id] || 0) >= limOf(p, id)) return 'full'; p.heals[id] = (p.heals[id] || 0) + 1; return true;
      case 'frag': case 'smoke': case 'stun': case 'molo': if (nadeCount(p) >= limOf(p, 'nades')) return 'full'; p.nades[id] = (p.nades[id] || 0) + 1; if (!p.nades[p.nadeSel]) p.nadeSel = id; return true;
      case 'kite': if (X.t < (T.kiteCD || 0)) return 'cd'; T.kiteCD = X.t + MT.KITE_CD; kite(p); return true;
      case 'buyback': { if (X.t >= MT.DOCK) return 'late'; const m = T.members.map((i) => X.P[i]).filter((q) => q !== p && q.mode === 'out' && !q.rejumpOK && q.outT > 0).sort((a, b) => b.outT - a.outT)[0]; if (!m) return 'none';
        m.outT = 0; ann('🪂', `${X.size > 1 && p.team === 0 ? m.name + ' رجع' : 'لاعب رجع'} للمعركة بفلوس جماعته!`, 'info'); if (m.team === 0) emit(['mBuyback', m.i]); return true; }
      case 'selfrev': if (X.size === 1) return 'solo'; if (p.selfRev) return 'have'; p.selfRev = 1; return true;
      case 'wanted': { if (p.wanted) return 'have'; if (X.t > MT.DOCK - MT.WANTED) return 'late'; if (T.members.some((i) => X.P[i].wanted)) return 'team';
        p.wanted = { until: X.t + MT.WANTED, t0: X.t }; ann('🎯', `واحد طلب «المطلوب»! مكشوف للكل ${MT.WANTED / 60} دقايق — إذا صمد ياخذ ${CASH.wanted} ويرجّع جماعته`, 'red'); emit(['mWanted', p.i, true]); return true; }
    }
    return 'bad';
  }
  /** 🛒 تشتري: لازم تكون يم بسطة وعندك الفلوس */
  function buy(p, id, st = null) {
    const q = SHOP_BY[id]; if (!X || !q || p.mode !== 'walk') return 'bad'; st = st || stallNear(p); if (!st) return 'far';
    if ((p.cash || 0) < q.price) return 'cash';
    const r = buyApply(p, id); if (r !== true) { if (!p.bot) emit(['mBuyFail', id, r]); return r; }
    p.cash -= q.price; p.stats.spent += q.price; act(p); if (!p.bot) emit(['mBuy', id, q.price, p.cash]); return true;
  }
  /** 🪁 الطيارة الكشّافة: الأعداء ضمن 250 م يبينون لفريقك 10 ث */
  function kite(p) {
    const k = { team: p.team, by: p.i, x: p.x, z: p.z, until: X.t + MT.KITE_T, marks: [] }; X.kites.push(k); kiteUpdate(k);
    if (p.team === 0) { emit(['mKite', k.marks.length]); ann('🪁', `الطيارة طارت: ${k.marks.length} عدو انكشفوا ضمن ${MT.KITE_R} م`, 'gold'); }
    for (const i of X.teams[p.team].members) { const q = X.P[i]; if (!q.bot || q.aggro < 0.45) continue; const m = k.marks.map((mk) => X.P[mk.i]).sort((a, b) => D(q, a) - D(q, b))[0]; if (m) { q.ai.want = m.i; q.ai.wantT = X.t; q.ai.heard = { x: m.x, z: m.z, t: X.t }; } }
  }
  function kiteUpdate(k) { k.marks = X.P.filter((q) => q.team !== k.team && (q.mode === 'walk' || q.mode === 'drive' || q.mode === 'ride' || q.mode === 'down') && Math.hypot(q.x - k.x, q.z - k.z) < MT.KITE_R).map((q) => ({ i: q.i, x: q.x, z: q.z })); }
  /** 🎯 المطلوب وگع/انطرد: فشل */
  function wantedFail(b) { if (!b.wanted) return; b.wanted = null; emit(['mWanted', b.i, false]); if (b.team === 0) ann('🎯', 'المطلوب وگع… راحت الجائزة', 'red'); }
  /** 💉 الإنعاش الذاتي (8 ث، أي ضربة توگفه) */
  function selfRevTick(p, dt) {
    if (p.selfRevT < 0) return; if (p.mode !== 'down' || !p.selfRev) { p.selfRevT = -1; return; }
    if (p.hitT < 0.05) { p.selfRevT = -1; if (!p.bot) emit(['mSelfRevStop']); return; }
    p.revByT = X.t; p.selfRevT += dt;
    if (p.selfRevT >= MT.SELFREV) { p.selfRevT = -1; p.selfRev = 0; p.hp = BLOOD.REVIVE_HP; p.bleed = 0; setMode(p, 'walk'); p.pose = 'crouch'; emit(['mRevived', p.i, p.i]); chat(p, 'گمت وحدي 💉'); }
  }
  // ---------------- 📦 صناديق الإمداد
  function spawnDrop() {
    const r = Math.min(Math.max(150, X.storm.r * 0.55), 900), s = safeSpot(X.storm.x, X.storm.z, r) || safeSpot(M.x, M.z, 600); if (!s) return null;
    const gy = G.H(s.x, s.z), kind = X.R() < 0.5 ? 'lvl3' : 'awm', d = { i: X.drops.length, x: s.x, z: s.z, gy, y: gy + MT.DROP_H, landed: false, open: false, kind, t: X.t };
    X.drops.push(d); emit(['mDrop', d.x, d.z, kind]); ann('📦', `صندوق إمداد نازل بالمظلة! (${kind === 'lvl3' ? 'درع مستوى 3 كامل' : '🐍 الأفعى'}) — شوفه عالخريطة، والكل يشوفه`, 'gold'); return d;
  }
  function stepDrops(dt) {
    if (X.dropN < MT.DROPS.length && X.t >= MT.DROPS[X.dropN]) { X.dropN++; spawnDrop(); }
    for (const d of X.drops) if (!d.landed) { d.y -= (MT.DROP_H / MT.DROP_FALL) * dt; if (d.y <= d.gy) { d.y = d.gy; d.landed = true; emit(['mDropLand', d.i, d.x, d.z]); } }
  }
  function openDrop(p, d) {
    if (!d || d.open || !d.landed) return false; d.open = true; let got = '';
    if (d.kind === 'lvl3') { p.helm = { l: 3, d: ARMOR.helm[3] }; p.vest = { l: 3, d: ARMOR.vest[3] }; p.heals.med = Math.min(limOf(p, 'med'), (p.heals.med || 0) + 1); got = '🪖3 🦺3 🏥'; }
    else { giveGun(p, 'awm', 15); got = '🐍 الأفعى + 15 طلقة'; }
    act(p); if (!p.bot) emit(['mLoot', got, 'drop']); ann('📦', `صندوق الإمداد انفتح! (${d.kind === 'lvl3' ? 'الدرع' : 'الأفعى'} راح)`, 'info'); return true;
  }
  /** 🤖 شنو يشتري الآلي (بالترتيب) */
  function botShopList(p) {
    const c = p.cash || 0, out = [], cap = ammoCap(p), T = X.teams[p.team];
    if (Object.entries(cap).some(([k, n]) => (p.ammo[k] || 0) < n * 0.4)) out.push('ammo');
    const outMate = T.members.map((i) => X.P[i]).find((q) => q !== p && q.mode === 'out' && !q.rejumpOK && q.outT > 35); let m = c;
    const add = (id) => { const pr = SHOP_BY[id].price; if (m >= pr) { out.push(id); m -= pr; } };
    if (outMate && X.t < MT.DOCK) add('buyback');
    if (!p.vest || p.vest.l < 3) { if (m >= 1600) add('vest3'); else if (!p.vest || p.vest.l < 2) add('vest2'); }
    if (!p.helm || p.helm.l < 3) { if (m >= 1600) add('helm3'); else if (!p.helm || p.helm.l < 2) add('helm2'); }
    if ((p.heals.kit || 0) < 1) add('kit'); if ((p.heals.med || 0) < 1 && m > 900) add('med');
    if (nadeCount(p) < 2) add(p.nades.frag ? 'smoke' : 'frag');
    if (p.skill >= 0.7 && p.aggro < 0.5 && !teamAwm(p.team) && m >= 2500) add('awm');
    if (X.size > 1 && !p.selfRev && m >= 2200) add('selfrev');
    if (p.aggro > 0.6 && m >= 1800 && X.t >= (T.kiteCD || 0) && X.t > MT.JUMP_END + 300) add('kite');
    return out;
  }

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
      const helpers = X.stalls.length ? X.stalls.map((st) => ({ id: st.id, name: st.name, x: st.x, z: st.z, y: st.y, st: st.i })) : HELPERS.map((id) => G.I.zones.find((z) => z.id === id)).filter(Boolean).map((z) => { let x = z.x, zz = z.z; for (let k = 0; k < 30 && (G.H(x, zz) - G.SEA < 1 || G.I.reserved(x, zz)); k++) { x = z.x + (X.R() - 0.5) * 80; zz = z.z + (X.R() - 0.5) * 80; } return { id: z.id, name: z.name, x, z: zz, y: G.H(x, zz) }; });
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
        p.bag[SP.id]--; if (!p.bag[SP.id]) delete p.bag[SP.id]; X.teams[p.team].bonus += MT.SPECIAL_PRIZE; addPts(p, 8, 'special'); { const mem = X.teams[p.team].members; for (const i of mem) addCash(X.P[i], CASH.special / mem.length, 'special'); } SP.done = true; X.specialDone = true;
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
    // 💣🔥 رمانة يمّه أو واگف بالنار: يهزم أول شي
    for (const R0 of [A.nadeRun, A.fireRun]) { if (!R0 || X.t >= R0.until) continue; let dx = p.x - R0.x, dz = p.z - R0.z, d = Math.hypot(dx, dz); if (d > (R0.r || NADES.frag.r) + 2) continue; if (d < 0.3) { const a = p.face + Math.PI + (X.R() - 0.5); dx = Math.cos(a); dz = Math.sin(a); d = 1; } /* (واگف بنصها بالضبط: يطلع لورا) */ A.goal = 'evade'; A.cover = null; A.wp = { x: R0.x + (dx / d) * ((R0.r || NADES.frag.r) + 4), z: R0.z + (dz / d) * ((R0.r || NADES.frag.r) + 4) }; p.pose = 'stand'; return; }
    // 🔸 خلص رصاصه كله: يترك العركة (إلا إذا العدو لازگ بيه) ويروح لأقرب رصاص — غنيمة، صندوق، أو بسطة (ببلاش)
    if (!p.guns.some((g) => g.mag > 0 || (p.ammo[GUNS[g.id].ammo] || 0) > 0)) { const q0 = A.foe >= 0 ? X.P[A.foe] : null;
      if (!(q0 && D(p, q0) < 6)) { const o = lootNear(p.x, p.z, 60).filter((q) => q.k === 'ammo').sort((a, b) => D(p, a) - D(p, b))[0], c = X.crates.filter((q) => !q.taken && !q.high && D(p, q) < 80).sort((a, b) => D(p, a) - D(p, b))[0], st = X.stalls.reduce((a, b) => (!a || D(p, b) < D(p, a) ? b : a), null);
        if (q0) setFoe(p, null);
        if (o && (!c || D(p, o) < D(p, c))) { A.goal = 'loot'; A.loot = o; A.wp = { x: o.x, z: o.z, r: 0.6 }; return; }
        if (c) { A.goal = 'crate'; A.crate = c; A.wp = { x: c.x, z: c.z }; return; }
        if (st && D(p, st) < 500) { A.goal = 'shop'; A.stall = st; A.shopT = -99; A.wp = { x: st.x + Math.cos(p.i) * 1.6, z: st.z + Math.sin(p.i) * 1.6, r: 1.2 }; return; } } }
    if (A.wp && A.wp.detour && A.wp.t != null && X.t - A.wp.t < 2.6 && D(p, A.wp) > 1.5 && A.goal !== 'fight' && A.goal !== 'evade') return; // خلّيه يكمّل اللفّة حول الجرف
    // 📍 علامة/أمر من اللاعب (زميل)
    if (A.order && X.t < A.order.until && !T.won) { const O = A.order, me = X.P[0];
      if (p.healing && p.hp > 40) p.healing = null;
      if (O.kind === 'hold' || O.kind === 'place') { const e = X.P.find((q) => q.team !== p.team && q.mode === 'walk' && Math.hypot(q.x - O.x, q.z - O.z) < 14); if (e) { A.goal = 'fight'; A.target = e.i; A.want = e.i; A.wantT = X.t; A.wp = { x: e.x, z: e.z }; A.fightT = 0; return; } A.goal = 'guard'; A.wp = { x: O.x + Math.cos(p.i * 2.1) * (O.kind === 'hold' ? 5 : 2.5), z: O.z + Math.sin(p.i * 2.1) * (O.kind === 'hold' ? 5 : 2.5) }; return; }
      if (O.kind === 'carry') { if (bagCount(p) && me.mode === 'walk' && space(me) > 0) { A.goal = 'give'; A.target = 0; A.wp = { x: me.x, z: me.z }; return; } A.order = { ...O, kind: 'come' }; return; }
      if (O.kind === 'flare') { A.order = null; if (teamComplete(p.team) && carrierOf(p.team) === p) { if (!fire(p)) chat(p, X.t < MT.FLARES ? 'الشعلات بعدها مسكّرة ⏳' : 'ما گدرت أطلّعها هنا 😕'); } else { p.chatT = -99; chat(p, teamComplete(p.team) ? 'الحامل غيري — هو يطلّعها' : 'عقدنا بعده ناقص 😕'); } }
      if (O.kind === 'retreat') { const e = X.P.filter((q) => q.team !== p.team && q.mode === 'walk' && D(q, me) < 120).sort((a, b) => D(me, a) - D(me, b))[0]; if (p.ai.foe >= 0) setFoe(p, null); if (e) { const dx = me.x - e.x, dz = me.z - e.z, d = Math.hypot(dx, dz) || 1; A.goal = 'evade'; A.wp = { x: me.x + (dx / d) * 25 + Math.cos(p.i) * 3, z: me.z + (dz / d) * 25 + Math.sin(p.i) * 3 }; return; } A.goal = 'guard'; A.wp = { x: me.x + Math.cos(p.i) * 3, z: me.z + Math.sin(p.i) * 3 }; return; }
      if (O.kind === 'push') { const e = X.P.filter((q) => q.team !== p.team && (q.mode === 'walk' || q.mode === 'down') && D(q, me) < 120).sort((a, b) => D(me, a) - D(me, b))[0]; if (e) { A.goal = 'fight'; A.target = e.i; A.want = e.i; A.wantT = X.t; A.wp = { x: e.x, z: e.z }; A.fightT = 0; A.calmUntil = 0; return; } A.order = { ...O, kind: 'come' }; return; }
      if (O.kind === 'heal' || O.kind === 'ammo') { if (me.mode !== 'walk' && me.mode !== 'down') { A.order = null; } else { A.goal = 'help'; A.target = 0; A.wp = { x: me.x, z: me.z }; return; } }
      if (O.kind === 'come') { A.goal = 'guard'; A.wp = { x: me.x + Math.cos(p.i) * 3, z: me.z + Math.sin(p.i) * 3 }; return; }
      if (O.kind === 'guard') { const e = X.P.find((q) => q.team !== p.team && q.mode === 'walk' && D(q, me) < 12); if (e) { A.goal = 'fight'; A.target = e.i; A.want = e.i; A.wantT = X.t; A.wp = { x: e.x, z: e.z }; A.fightT = 0; return; } A.goal = 'guard'; A.wp = { x: me.x + Math.cos(p.i * 2.1) * 5, z: me.z + Math.sin(p.i * 2.1) * 5 }; return; }
      if (O.kind === 'enemy') { const e = X.P.filter((q) => q.team !== p.team && q.mode === 'walk' && Math.hypot(q.x - O.x, q.z - O.z) < 30).sort((a, b) => D(p, a) - D(p, b))[0]; if (e) { A.goal = 'fight'; A.target = e.i; A.want = e.i; A.wantT = X.t; A.wp = { x: e.x, z: e.z }; A.fightT = 0; return; } A.goal = 'guard'; A.wp = { x: O.x, z: O.z }; return; }
      if (O.kind === 'item') { const it = X.items.find((q) => !q.taken && Math.hypot(q.x - O.x, q.z - O.z) < 30); const b = X.bags.find((q) => Math.hypot(q.x - O.x, q.z - O.z) < 30); if (it) { A.goal = 'item'; A.item = it; A.wp = { x: it.x, z: it.z }; return; } if (b) { A.goal = 'bag'; A.bag = b; A.wp = { x: b.x, z: b.z }; return; } A.order = null; } }
    // 🎆 الحامل وفريقه كامل: يطلق الشعلة أول ما ينفتح وقتها (حتى وسط العركة، إلا إذا عدو لازگ بيه 15 م)
    if (X.t >= MT.FLARES && !T.flare && !T.won && !X.dock && teamComplete(p.team) && carrierOf(p.team) === p && X.t - (T.flareTry || -99) > 3 && (need().every((q) => (p.bag[q.id] || 0) >= q.need) || T.members.every((i) => i === p.i || !bagCount(X.P[i]) || X.P[i].mode === 'out' || D(X.P[i], p) < 60))) { T.flareTry = X.t; const e = enemies(p).filter((q) => D(p, q) < 15); if (!e.length || p.hitT > 6) { fire(p); A.goal = 'hold'; A.wp = null; return; } }
    // ⚔️ عدو مكشوف (يرمي عليه): العركة أول — إلا الحامل اللي داخل الشعاع
    if (A.foe >= 0 && X.t - A.foeVisT < 3 && p.hp < 35 && p.hitT < 3 && !(A.coverUntil > X.t)) { const c = coverSpot(p, X.P[A.foe]); if (c) { A.cover = c; A.coverUntil = X.t + 6; A.goal = 'evade'; A.wp = c; return; } } // دمه واطي: ينسحب لساتر ويتعالج
    if (p.hitT < 1 && p.lastHitBy >= 0 && A.foe < 0 && (bagCount(p) >= 3 || teamComplete(p.team)) && !(A.coverUntil > X.t)) { const c = coverSpot(p, X.P[p.lastHitBy]); if (c) { A.cover = c; A.coverUntil = X.t + 5; A.goal = 'evade'; A.wp = c; return; } } // 🎒 الشايل انضرب من بعيد: للساتر
    if (A.foe >= 0 && X.t - A.foeVisT < 3) { const q = X.P[A.foe], B1 = X.basket; const critical = B1 && B1.team === p.team && (A.goal === 'basket' || A.goal === 'hold') && D(p, B1) < 40;
      if (q && alive(q) && !critical) { if (p.hitT < 0.6 && (p.hp < 60 || (X.aim[p.i] || 0) >= 2) && !(A.coverUntil > X.t) && p.lastHitBy >= 0) { const c = coverSpot(p, X.P[p.lastHitBy]); if (c) { A.cover = c; A.coverUntil = X.t + 4 + X.R() * 2; } }
        A.goal = 'fight'; A.target = q.i; A.wp = fightWp(p, q); A.fightT = 0; return; } }
    if (A.goal === 'fight') p.pose = 'stand';
    // 🤝 صاحبي واگع قريب والمكان أمان: أنعشه (وإذا مو أمان وعندي دخان: أدخّن عليه)
    { let mate = null, md = 160; for (const i of X.teams[p.team].members) { const q = X.P[i]; if (q === p || q.mode !== 'down') continue; const d = D(p, q), left = q.bleed / Math.max(q.bleedRate, 0.01); if (d < md && d / 5.5 < left - 7) { md = d; mate = q; } } // يلحگ قبل ما ينزف
      if (mate && !(teamComplete(p.team) && carrierOf(p.team) === p)) { const foeNear = X.P.some((q) => q.team !== p.team && (q.mode === 'walk' || q.mode === 'drive') && D(q, mate) < 45 && X.t - q.shotT < 4);
        if (!foeNear || p.aggro < 0.5) { if (foeNear && md < 18 && p.nades.smoke && X.t - (p.throwT || -99) > 8) botThrowAt(p, 'smoke', mate.x, mate.z); else if (foeNear && p.tools.includes('smoke') && md < 12) { const k = p.tools.indexOf('smoke'), f0 = p.face; p.face = Math.atan2(mate.z - p.z, mate.x - p.x); p.tool = k; useTool(p); p.face = f0; } /* 🌫️ يدخّن على صاحبه قبل لا ينعشه */ A.goal = 'revive'; A.target = mate.i; A.wp = { x: mate.x, z: mate.z, r: 1.4 }; return; } } }
    // 0) فريقي أطلق شعلة: الكل يتجمّع يمّها (حتى بالعاصفة)، الحامل يثبت، والباقين يحرسون ويركبون حسب اختيار الفريق
    { const B0 = X.basket, mineB = B0 && B0.team === p.team && B0.st !== 'retract', F = T.flare;
      if ((F || mineB) && !T.won) {
        // كيس طاح منّا قريب: نرجّعه أول شي
        { let bb = null, bd = 60; for (const b of X.bags) { const d = D(p, b); if (A.ban && A.ban.get(b) > X.t) continue; if (d < bd && space(p) > 0 && Object.keys(b.items).length && (b.from === p.team || !teamComplete(p.team))) { bd = d; bb = b; } } if (bb && !teamComplete(p.team)) { A.goal = 'bag'; A.bag = bb; A.wp = { x: bb.x, z: bb.z }; return; } }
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
    // 5أ) دمي واطي: انسحب من العراك لساتر
    if (p.hp < 40 && p.hitT < 4 && p.lastHitBy >= 0) { const q = X.P[p.lastHitBy]; if (q) { const c = coverSpot(p, q); A.goal = 'evade'; A.wp = c || { x: p.x + (p.x - q.x) * 3, z: p.z + (p.z - q.z) * 3 }; return; } }
    // 5ب) فريقي قريب يكمّل (ناقصه غرض واحد): الحامل يتجنّب الأعداء
    if (car === p && bagCount(p) >= 3) { const e = enemies(p).filter((q) => D(p, q) < 30).sort((a, b) => D(p, a) - D(p, b))[0]; if (e && p.hitT > 2) { A.goal = 'evade'; A.wp = { x: p.x + (p.x - e.x) * 3, z: p.z + (p.z - e.z) * 3 }; return; } }
    // 6) سرقة: عدو قريب شايل أغراض نحتاجها
    const have = teamHave(p.team), needIds = new Set(need().filter((q) => have[q.id] < q.need).map((q) => q.id));
    const sense = (X.night ? 0.7 : 1) * (X.weather === 'fog' && p.y > M.HS - 200 ? 0.6 : 1);
    if (p.aggro > 0.3) {
      let tgt = null, td = 22 * sense * (0.6 + p.aggro);
      for (const q of X.P) { if (q.team === p.team || q.mode !== 'walk' || inSmoke(q.x, q.z)) continue; const d = D(p, q); if (d > (q.noiseT > 0 ? Math.max(td, 30) : td) || (q.hidden && d > 6)) continue; /* 🌾 منحني/منبطح بالحشيش أو القصب ما ينشاف (إلا إذا ركض بالقصب: صوته) */ const prize = Object.keys(q.bag).filter((k) => needIds.has(k)).reduce((m, k) => Math.max(m, ORD[k].tier + 1), 0); const revenge = p.lastHitBy === q.i && p.hitT < 6; if (!revenge && (prize < 3 || (prize < 4 && p.aggro < 0.45) || X.t < (A.calmUntil || 0))) continue; if (q.sneak && d > 7) continue; if (hid(q, d)) continue; td = d; tgt = q; }
      if (tgt) { A.goal = 'fight'; A.target = tgt.i; A.wp = { x: tgt.x, z: tgt.z }; if (p.aggro > 0.55) { A.want = tgt.i; A.wantT = X.t; } return; } // (السرقة: العدواني يرمي، والباقين يقربون بس)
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
    { let bc = null, bd = 50; for (const c of X.crates) { if (c.taken || c.high) continue; const low = Object.values(p.heals).reduce((a, b) => a + b, 0) < 2 || p.guns.slice(0, 2).every((g) => (p.ammo[GUNS[g.id].ammo] || 0) < 30), want = low || (c.zbl ? c.zbl > (p.zbl || 1) : p.tools.length < 3); if (!want) continue; const d = D(p, c) * (c.zbl ? (space(p) <= 2 ? 0.3 : 0.6) : 1); if (d < bd) { bd = d; bc = c; } } if (bc) { A.goal = 'crate'; A.crate = bc; A.wp = { x: bc.x, z: bc.z }; return; } }
    // 9ب) 📦 صندوق إمداد قريب نازل/نزل: العدواني والماهر يروحله (ساحة عركة)
    { const dr = X.drops.find((d) => !d.open && (d.landed || d.y - d.gy < 70) && D(p, d) < 250 + p.aggro * 450 + p.skill * 150); if (dr && (p.aggro > 0.4 || p.skill > 0.65) && bagCount(p) < 3) { A.goal = 'supply'; A.drop = dr; A.wp = { x: dr.x + Math.cos(p.i) * 1.2, z: dr.z + Math.sin(p.i) * 1.2 }; return; } }
    // 9ج) 🏪 فلوس بجيبي (أو رصاصي ناقص) وبسطة قريبة: أتسوّگ
    if (X.t - (A.shopT || -99) > 60) { const L = botShopList(p); if (L.length) { const st = X.stalls.reduce((a, b) => (!a || D(p, b) < D(p, a) ? b : a), null), d = st ? D(p, st) : 1e9; if (st && d < (L.length > 1 || L[0] !== 'ammo' ? 320 : 160)) { A.goal = 'shop'; A.stall = st; A.wp = { x: st.x + Math.cos(p.i) * 1.6, z: st.z + Math.sin(p.i) * 1.6, r: 1.2 }; return; } } }
    // 9د) 🎁 رصاصي أو علاجي واطي: أقرب غنيمة (40 م)
    { const cap = ammoCap(p), lowA = Object.entries(cap).some(([k, n]) => (p.ammo[k] || 0) < n * 0.3), lowH = Object.values(p.heals).reduce((a, b) => a + b, 0) < 3;
      if ((lowA || lowH) && X.t - (A.lootT || -99) > 4) { A.lootT = X.t; const o = lootNear(p.x, p.z, 40).filter((q) => (lowA && q.k === 'ammo') || (lowH && q.k === 'heal')).sort((a, b) => D(p, a) - D(p, b))[0]; if (o) { A.goal = 'loot'; A.loot = o; A.wp = { x: o.x, z: o.z, r: 0.6 }; return; } } }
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
  // ⚡ (تحديث) الكاش صار جدول ثابت الحجم بدل Map: الـ Map چان يكبر لـ 400 ألف ويتصفّر مرة وحدة ⇒ خطوة تقطّع (20–30 ملي ث) لمن يرجع يحسب كلشي، وياكل ذاكرة هواية بالآيفون
  function gridCache(bits, S) {
    const N = 1 << bits, K = new Int32Array(N).fill(-2147483648), V = new Float32Array(N), sh = 32 - bits;
    const c = (a, b) => { const key = (a & 0xffff) | (b << 16), ix = (Math.imul(a, 0x9E3779B1) ^ Math.imul(b, 0x85EBCA77)) >>> sh; if (K[ix] === key) return V[ix]; const h = G.H(a * S, b * S); K[ix] = key; V[ix] = h; return h; };
    return (x, z) => { const fx = x / S, fz = z / S, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; const h00 = c(i, j), h10 = c(i + 1, j), h01 = c(i, j + 1), h11 = c(i + 1, j + 1); return (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v; };
  }
  const Hq = gridCache(19, 1.0); // (512 ألف خانة ≈ 4 ميغا)
  // 🔫 كاش أخشن (2 م) لفحص الطلقة بالأرض: الطلقة الطايرة 600 م فوك أرض جديدة كانت تحسب آلاف النقاط (قفزات 20 ملي ث)، والتأكيد بالارتفاع الحقيقي
  const Hq2 = gridCache(18, 2.0);
  let BGC = false; // (الآلي اللي نحرّكه هسه بعيد عن الكاميرا؟)
  function botGround(x, z, y) {
    const cel = G.cellarAt(x, z, null), h = cel || G.houseAt(x, z, 1.5) ? G.H(x, z) : BGC ? Hq2(x, z) : Hq(x, z); /* (الآلي البعيد عنك: شبكة 2 م تكفي) */ if (y == null || !cel) return h; // (جوّه وحوالين البنايات: بالضبط)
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
  /** 🤝 الزميل يعطيك علاج أو رصاص (لمن تطلب) */
  function helpGive(p, me, kind) {
    if (kind === 'heal') { const id = (p.heals.kit || 0) > 0 ? 'kit' : (p.heals.med || 0) > 0 ? 'med' : (p.heals.band || 0) > 2 ? 'band' : null; if (!id) return; const n = id === 'band' ? Math.min(3, p.heals.band - 2) : 1, m = Math.min(n, Math.max(0, limOf(me, id) - (me.heals[id] || 0))); if (!m) { chat(p, 'زبيلك مليان علاج 😅'); return; } p.heals[id] -= m; if (!p.heals[id]) delete p.heals[id]; me.heals[id] = (me.heals[id] || 0) + m; emit(['mGift', p.i, me.i, HEALS[id].icon + (m > 1 ? '×' + m : '')]); chat(p, `خذ ${HEALS[id].icon}`); return; }
    const W = me.guns[me.cur] && GUNS[me.guns[me.cur].id], k = W && W.ammo; if (!k) return; const cap = ammoCap(me), m = Math.min(Math.floor((p.ammo[k] || 0) / 2), Math.max(0, (cap[k] || 0) - (me.ammo[k] || 0))); if (!m) { chat(p, 'رصاصك مليان 😅'); return; }
    p.ammo[k] -= m; me.ammo[k] = (me.ammo[k] || 0) + m; emit(['mGift', p.i, me.i, '🔸' + AMMO[k].name + '×' + m]); chat(p, `خذ 🔸×${m}`);
  }
  function botAct(p, dt) {
    { const me = X.P[0], cam = me.mode === 'out' || me.mode === 'sky' ? null : me; BGC = !cam || Math.abs(p.x - cam.x) + Math.abs(p.z - cam.z) > 350; }
    const A = p.ai;
    if (p.mode === 'walk') {
      if (A.goal !== 'fight' && p.pose !== 'stand') p.pose = 'stand'; // (الگعدة والنومة بس بالعركة: بعد الوگعة والإنعاش والرجعة يوگف)
      // تنفيذ الهدف القريب
      if (A.goal === 'item' && A.item && !A.item.taken && D(p, A.item) < 2.2) { if (!p.chan) p.chan = { kind: 'item', it: A.item, t: 0, dur: TIERS[A.item.tier].chan }; }
      else if (A.goal === 'bag' && A.bag && X.bags.includes(A.bag) && D(p, A.bag) < 2.2) { if (!p.chan) p.chan = { kind: 'bag', b: A.bag, t: 0, dur: A.bag.from === p.team ? MT.STEAL[0] : MT.STEAL[1] }; } // (11)
      else if (A.goal === 'spec' && A.item && !A.item.taken && D(p, A.item) < 2.2) { if (!p.chan) p.chan = { kind: 'spec', it: A.item, t: 0, dur: 1.5 }; }
      else if (A.goal === 'crate' && A.crate && !A.crate.taken && D(p, A.crate) < 2.2) { A.crate.taken = true; crateLoot(p, A.crate); if (A.crate.zbl) p.zbl = Math.max(p.zbl || 1, A.crate.zbl); else if (p.tools.length < 3) p.tools.push(A.crate.tool); A.goal = null; }
      else if (A.goal === 'shop' && A.stall && D(p, A.stall) < MT.STALL_R + 1) { A.shopT = X.t; let n = 0; for (const id of botShopList(p)) if (buy(p, id, A.stall) === true) n++; if (n) chat(p, 'تسوّگت من أبو جاسم 🛒'); A.goal = null; }
      else if (A.goal === 'supply' && A.drop) { if (A.drop.open) A.goal = null; else if (A.drop.landed && D(p, A.drop) < 2.4) { openDrop(p, A.drop); chat(p, 'أخذت صندوق الإمداد 📦'); A.goal = null; } }
      else if (A.goal === 'loot' && A.loot) { if (A.loot.taken || D(p, A.loot) < 0.5) A.goal = null; }
      else if (A.goal === 'help') { const me = X.P[A.target], O = A.order; if (!me || !O || (me.mode !== 'walk' && me.mode !== 'down')) A.goal = null; else if (D(p, me) < 2.6) { helpGive(p, me, O.kind); A.order = null; A.goal = null; } else A.wp = { x: me.x, z: me.z, r: 1.6 }; }
      else if (A.goal === 'give') { const c = X.P[A.target]; if (c && D(p, c) < 2.4) { give(p, c); A.goal = null; } else if (c) A.wp = { x: c.x, z: c.z }; }
      else if (A.goal === 'fight') { const q = X.P[A.target]; A.fightT = (A.fightT || 0) + dt; // ⚔️ العركة بالسلاح: يوگف بمسافة تناسبه ويتحرك (الرمي بـ botGun)
        if (!q || !alive(q) || !targetable(q) || (A.foe !== q.i && A.fightT > 6) || A.fightT > 30) { A.goal = null; A.fightT = 0; A.want = -1; p.pose = 'stand'; A.calmUntil = X.t + 25 + X.R() * 25; }
        else { A.fwT = (A.fwT || 0) - dt; if (A.fwT <= 0) { A.fwT = 0.6; const w = fightWp(p, q); A.wp = w || { x: p.x, z: p.z }; }
          if (!p.guns.some((g) => g.mag > 0 || p.ammo[GUNS[g.id].ammo] > 0)) { A.wp = { x: q.x, z: q.z }; if (D(p, q) < MT.HIT_R * 0.9 && p.cd <= 0) { p.face = Math.atan2(q.z - p.z, q.x - p.x); attack(p, p.tools.includes('stick') ? 'stick' : null); } } } } // بلا رصاص: لكمة/عصا
      else if (A.goal === 'revive') { const q = X.P[A.target]; if (!q || q.mode !== 'down') A.goal = null; else { A.wp = { x: q.x, z: q.z, r: 1.4 }; if (D(p, q) < 1.9 && p.reviving < 0) startRevive(p, q); } }
      else if (A.goal === 'basket') { if (X.basket && D(p, X.basket) < 3) board(p); }
      // 🛻 مشوار بعيد (+600 م) وبكب فاضي قريب (100 م): اركبه
      if (!p.chan && A.wp && D(p, A.wp) > 500 && A.goal !== 'fight' && A.goal !== 'basket') { let bc = null, bd = D(p, A.wp) > 1200 ? 420 : 220; for (const c of X.cars) { if (c.driver >= 0 || c.linked || c.dead || c.burnT > 0 || VEH[c.kind].water || c.pass.length) continue; const d = D(p, c); if (d < bd) { bd = d; bc = c; } } if (bc) { if (bd < 3) { bc.driver = p.i; p.car = bc.i; p.mode = 'drive'; p.ai.drive = { wp: A.wp, stuck: 0 }; emit(['mCarIn', p.i, bc.i]); return; } A.carTo = bc; } else A.carTo = null; }
      // الحركة
      if (p.chan) { p.chan.t += dt; p.speed = 0; if (p.chan.t >= p.chan.dur) { const ch = p.chan; p.chan = null; if (ch.kind === 'item') pickItem(p, ch.it); else if (ch.kind === 'spec' && !ch.it.taken) { ch.it.taken = true; addToBag(p, ch.it.order); act(p); } else if (ch.kind === 'bag' && X.bags.includes(ch.b) && !takeBag(p, ch.b)) { A.ban = A.ban || new Map(); A.ban.set(ch.b, X.t + 150); } A.goal = null; } return; }
      if (p.rootT > 0 || p.healing || p.reviving >= 0) { p.speed = 0; return; } // (العلاج والإنعاش: واگف)
      if (A.pathWait) { p.speed = 0; return; }
      if (watchdog(p)) return;
      if (A.carTo && (!A.wp || D(p, A.wp) < 350 || D(p, A.carTo) > D(p, A.wp))) A.carTo = null; // الهدف صار قريب: انسى السيارة
      let w = A.carTo && !A.carTo.linked && A.carTo.driver < 0 ? A.carTo : A.wp; if (!w) { p.speed = 0; return; }
      // 🧭 طريق محسوب (لمن الخط المستقيم يعلگ بجرف): يمشي نقطة نقطة
      const PA = A.path; if (PA && w === A.wp && !w.detour) { if (Math.hypot(w.x - PA.to.x, w.z - PA.to.z) > 4 || PA.i >= PA.pts.length) A.path = null; else { while (PA.i < PA.pts.length - 1 && Math.hypot(PA.pts[PA.i].x - p.x, PA.pts[PA.i].z - p.z) < 2.5) PA.i++; w = PA.pts[PA.i]; if (PA.i === PA.pts.length - 1 && Math.hypot(w.x - p.x, w.z - p.z) < 2.5) A.path = null; } }
      if (w.house && Math.hypot(w.x - p.x, w.z - p.z) < (w.r || 1.0)) { if (w.next && w.next.length) { const q = w.next[0]; A.wp = { x: q.x, z: q.z, r: q.r, detour: true, house: true, next: w.next.slice(1), t: X.t, g: w.g }; } else { A.wp = A.trueWp || null; A.trueWp = null; } w = A.wp; if (!w) { p.speed = 0; return; } } // 🏠 النقطة الجاية من اللفّة، وبالأخير يرجع لهدفه
      if (!w.house && G.cellarAt(p.x, p.z, p.y) && houseDetour(p, w)) { p.speed = 0; return; } // 🕳️ وگع بالسرداب: يطلع من الدرج أول
      const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz); if (d < (w.r ? Math.min(0.8, w.r * 0.6) : 0.8)) { p.speed = 0; if (A.goal !== 'hold' && A.goal !== 'guard') A.wp = null; return; }
      let sp = (A.goal === 'fight' || A.goal === 'basket' || A.goal === 'storm' || A.goal === 'evade' || A.goal === 'special' || A.goal === 'help' || A.goal === 'supply' ? 6.3 : 5.9) * lerp(0.9, 1.0, p.skill); // نفس سرعة ركض اللاعب (6.3)
      if (outStorm(p)) sp *= 0.65; if (p.tools.includes('shield')) sp *= 1 - TOOLS.shield.slow; if (p.en > 60) sp *= 1.06; if (p.pose === 'crouch') sp *= 0.45; else if (p.pose === 'prone') sp *= 0.15;
      const nx = p.x + (dx / d) * sp * dt, nz = p.z + (dz / d) * sp * dt, ny = botGround(nx, nz, p.y), sl = G.cellarAt(p.x, p.z, null) ? 0 : (ny - botGround(p.x, p.z)) / Math.max(1e-3, sp * dt); // (درج السرداب مو جرف)
      const climb = A.goal === 'unstuck' && (A.unstuckN || 0) >= 2; // علگ مرتين بنفس المكان: يتسلّق بالحبل (مثل اللاعب)
      if ((sl > 1.4 && !(climb && sl < 8)) || (sl < -1.8 && !climb)) { // جرف (أو هاوية لتحت): يدوّر أقرب اتجاه ينمشي (أقرب ما يكون للهدف) ويلف من جنبه
        A.stuck = (A.stuck || 0) + 1;
        { const tw = A.wp && !A.wp.detour ? A.wp : A.trueWp; A.trueWp = tw;
          if (tw && A.stuck >= 2 && !A.path && !A.pathWait && X.t >= (A.pathRetry || 0) && !X.pathJob) { // نطلب طريق (طلب واحد بالمرة للكل)
            X.pathJob = { i: p.i, to: { x: tw.x, z: tw.z }, gen: findPath(p.x, p.z, tw.x, tw.z) }; A.pathWait = true; A.wp = tw; A.think = 3; p.speed = 0; return; } } const a0 = Math.atan2(dz, dx), sg = X.R() < 0.5 ? 1 : -1; let a = a0 + sg * (0.9 + X.R() * 0.8), L = 45;
        for (const o of [0.45, 0.8, 1.15, 1.5, 1.9, 2.4, 2.9]) { let hit = false; for (const s2 of [sg, -sg]) { const b = a0 + o * s2; const HD = G.houseAt(p.x, p.z, 16) || G.cellarAt(p.x, p.z, null) ? G.H : Hq; /* (حوالين البيوت والسرداب: الارتفاع بالضبط) */ let ok = true, hy = HD(p.x, p.z); for (let r = 2; r <= 14; r += 2) { const qy = HD(p.x + Math.cos(b) * r, p.z + Math.sin(b) * r); if (qy - hy > 2.4 || qy < G.SEA - 0.5) { ok = false; break; } hy = qy; } if (ok) { a = b; L = 16; hit = true; break; } } if (hit) break; }
        A.wp = { x: p.x + Math.cos(a) * L, z: p.z + Math.sin(a) * L, detour: true, t: X.t, g: A.goal }; A.think = L < 20 ? 1.6 : 2.5; p.speed = 0; return; }
      const wet = ny < G.SEA + 0.1; const k = wet ? 0.4 : sl > 1.4 ? 0.25 : sl > 0.5 ? 0.6 : 1; // التسلّق بالحبل بطيء
      { const ix = p.x + ((dx / d) * sp * dt) * k, iz = p.z + ((dz / d) * sp * dt) * k; let [qx, qz] = G.collide(ix, iz, 0.4, HOUSEP, p.y, 1.7); // 🏠 حيطان البيوت تصد الآلي مثل اللاعب
        if (!w.house && inHatch(qx, qz, p.y)) { qx = p.x; qz = p.z; } // 🕳️ ما يوگع بفتحة السرداب (إلا إذا طالع/نازل بالسلسلة)
        if (Math.hypot(qx - ix, qz - iz) > 0.01) { const dn = doorNear(p, 1.5); if (dn && !dn.d.open) { A.doorT = (A.doorT || 0) + dt; if (A.doorT > 0.35) { dn.d.open = true; A.doorT = 0; emit(['mDoor', true, dn.x, dn.z, p.i]); } p.speed = 0; return; } } // 🚪 باب مسدود: يفتحه (ياخذ لحظة)
        if (Math.hypot(qx - ix, qz - iz) > 0.01) { A.wallT = (A.wallT || 0) + dt; if (A.wallT > 0.25) { A.wallT = 0; if (houseDetour(p, w)) { p.speed = 0; return; } } } else A.wallT = 0;
        p.x = qx; p.z = qz; }
      p.y = Math.max(botGround(p.x, p.z, p.y), wet ? G.SEA - 0.9 : -1e9); p.swim = wet;
      p.face = A.foe >= 0 && X.t - A.foeVisT < 1 ? Math.atan2(X.P[A.foe].z - p.z, X.P[A.foe].x - p.x) : Math.atan2(dz, dx); p.speed = sp * k; p.vx = (dx / d) * p.speed; p.vz = (dz / d) * p.speed;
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
    const out = () => { for (const j of c.pass.slice()) unride(X.P[j]); p.seatY = null; c.driver = -1; c.v = 0; p.mode = 'walk'; p.car = -1; const s = Math.sin(c.yaw), co = Math.cos(c.yaw); p.x = c.x - s * 1.6; p.z = c.z + co * 1.6; p.y = G.H(p.x, p.z); A.carTo = null; emit(['mCarOut', p.i, c.i]); };
    if (!w || D(c, w) < 45 || c.dead || c.burnT > 0) { out(); return; }
    const want = Math.atan2(w.z - c.z, w.x - c.x), da = Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw));
    c.yaw += clamp(da, -1.1 * dt, 1.1 * dt);
    const ahead = 6 + c.v * 0.6, ax = c.x + Math.cos(c.yaw) * ahead, az = c.z + Math.sin(c.yaw) * ahead, ay = Hq(ax, az), sl = (ay - c.y) / ahead;
    const blocked = ay < G.SEA + 0.4 || G.water(ax, az, ay + 0.05) || Math.abs(sl) > 0.55;
    const vmax = blocked ? 0 : (X.weather === 'rain' ? 11 : VEH[c.kind].vBot) * (1 - clamp(Math.abs(sl) * 1.3, 0, 0.7)) * (Math.abs(da) > 0.8 ? 0.45 : 1) * (outStorm(p) ? 0.7 : 1);
    c.v += clamp(vmax - c.v, -9 * dt, 3.2 * dt);
    if (blocked && c.v < 0.5) { A.drive.stuck = (A.drive.stuck || 0) + dt; if (A.drive.stuck > 1.5) { out(); return; } } else A.drive.stuck = 0;
    c.x += Math.cos(c.yaw) * c.v * dt; c.z += Math.sin(c.yaw) * c.v * dt; c.y = G.H(c.x, c.z);
    c.gy = c.y; { const st = seatOf(c, 0); p.x = st.x; p.z = st.z; p.seatY = st.y; } p.y = c.y + 0.6; p.face = c.yaw; p.speed = c.v; p.vx = Math.cos(c.yaw) * c.v; p.vz = Math.sin(c.yaw) * c.v; act(p); if (c.v > 1) addPts(p, 0.5 * c.v * dt / 1000, 'drive');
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
    X.lootT = (X.lootT || 0) + dt; X.lootTk = X.lootT >= 0.25; if (X.lootTk) X.lootT = 0;
    for (const p of X.P) {
      { const pose = p.pose || 'stand'; p.noiseT = Math.max(0, (p.noiseT || 0) - dt); p.reedT = (p.reedT || 0) - dt; // (الحشيش والقصب يكلفون: الواگف ما يحتاج فحص اختباء، وصوت القصب كل 0.4 ث)
        if (p.speed > 4 && p.reedT <= 0) { p.reedT = 0.4; if (G.reedK && G.reedK(p.x, p.z) > 0.4) p.noiseT = 2; }
        const tg = pose !== 'stand' ? tgAt(p) : 0; p.hidden = pose !== 'stand' && (pose === 'prone' ? tg > 0.12 : tg > 0.45) && !(p.noiseT > 0); }
      p.cd = Math.max(0, p.cd - dt); p.hitT += dt; p.rootT = Math.max(0, p.rootT - dt); if (p.landT) p.landT = Math.max(0, p.landT - dt); if (p.scopeT) p.scopeT = Math.max(0, p.scopeT - dt);
      if (p.mode === 'walk' && outStorm(p) && p.hp > 25) p.hp = Math.max(25, p.hp - 2 * dt); // 🌪️ العجاجة تتعب (ما تقتل)
      if (p.mode === 'down') { if (X.t - (p.revByT || -9) > 0.15) { p.bleed -= p.bleedRate * dt; if (p.bleed <= 0) { eliminate(p, p.lastHitBy >= 0 ? X.P[p.lastHitBy] : null, { bleed: true }); continue; } } } // 🩸 ينزف (يوگف وقت الإنعاش)
      if (p.mode === 'out') { p.outT -= dt; if (p.outT <= 0 && p.bot) { respawnKit(p); botJump(p); } else if (p.outT <= 0 && !p.bot && !p.rejumpOK) { p.rejumpOK = true; respawnKit(p); emit(['mRejump']); } }
      reviveTick(p, dt); dragTick(p); if (p.mode === 'down') selfRevTick(p, dt);
      if (X.lootTk && p.mode === 'walk') lootTick(p); // 🎁 تلقط اللي تمر عليه
      if (!p.bot) { humanChan(p, dt); humanGun(p, dt); continue; }
      if (p.mode === 'walk' || p.mode === 'ride' || p.mode === 'rope') botGun(p, dt); else if (p.mode === 'down') { gunTick(p, dt); botDown(p, dt); continue; }
      if (p.mode === 'ride') continue;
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
    stepShots(dt); stepNades(dt); stepDrops(dt);
    stepCars(dt); runOvers();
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
      if (!waiting && !p.bot && X.t - p.lastAct > MT.AFK_DROP) { const b = dropBag(p, true); if (b) { b.afk = true; ann('🎒', 'لاعب وگف عن اللعب… أغراضه طاحت بالگاع', 'info'); } p.lastAct = X.t; }
    }
    { const dead = (b) => b.gone || (!b.loot && !Object.keys(b.items).length); if (X.bags.some(dead)) X.bags = X.bags.filter((b) => !dead(b)); } // (كيس فاضي: يختفي)
    for (const b of X.bags) {
      const gy = G.H(b.x, b.z), bad = gy - G.SEA < 0.3 || G.water(b.x, b.z, gy + 0.05) || G.slope(b.x, b.z) > 1.0;
      b.lostT = bad ? (b.lostT || 0) + DT : 0;
      if (b.lostT >= MT.LOST_BAG && !Object.keys(b.items).length) { b.gone = true; continue; } // كيس بيه علاج/درع بس وطاح بالماي: يضيع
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
    // 🎯 المطلوب: صمد 3 دقايق ⇒ 1500 وجماعته المطرودين يرجعون
    for (const p of X.P) { const w = p.wanted; if (!w) continue; if (X.t >= w.until) { p.wanted = null; addCash(p, CASH.wanted, 'wanted'); emit(['mWanted', p.i, false, true]); let n = 0; for (const i of X.teams[p.team].members) { const q = X.P[i]; if (q.mode === 'out' && !q.rejumpOK) { q.outT = 0; n++; } } ann('🎯', `المطلوب صمد! أخذ ${CASH.wanted}${n ? ` ورجّع ${n} من جماعته` : ''}`, 'gold'); } }
    const wanted = X.P.filter((p) => p.wanted && (p.mode === 'walk' || p.mode === 'drive' || p.mode === 'ride' || p.mode === 'down')).map((p) => ({ i: p.i, x: p.x, z: p.z, team: p.team, wanted: true }));
    X.kites = X.kites.filter((k) => X.t < k.until); for (const k of X.kites) kiteUpdate(k);
    X.marks = [...(X.eye ? X.eye.marks : []), ...X.exposed.filter((m) => !(X.eye && X.eye.marks.some((e) => e.i === m.i))), ...wanted.filter((m) => !(X.eye && X.eye.marks.some((e) => e.i === m.i)) && !X.exposed.some((e) => e.i === m.i))];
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
    if (p.mode === 'down' && p.selfRev && p.selfRevT < 0) return { id: 'mselfrev', label: '💉 أنعش نفسك (8 ث — أي ضربة توگفه)', r: 0 };
    if (p.mode === 'down' && p.selfRevT >= 0) return { id: 'mwait', label: `💉 دا تنعش نفسك… ${Math.min(99, Math.round((p.selfRevT / MT.SELFREV) * 100))}%`, r: 0 };
    if (p.mode === 'down') return { id: 'mwait', label: `😵 واگع — تنزف ${Math.max(0, Math.ceil(p.bleed / Math.max(p.bleedRate, 0.01)))} ث${X.t - (p.revByT || -9) < 0.3 ? ' · دا ينعشوك 🤝' : ' · ازحف يم جماعتك'}`, r: 0 };
    if (h.mode === 'boat') { const c = X.cars[X.myBoat]; return { id: 'mboatout', label: `🚶 انزل من ${c ? VEH[c.kind].name : 'الزورق'}`, r: 0 }; }
    if (p.mode === 'ride') { const c = X.cars[p.ride]; return { id: 'munride', label: `🚪 انزل من ${c ? VEH[c.kind].name : 'السيارة'}`, r: 0 }; }
    if (p.reviving >= 0) return { id: 'mrevwait', label: `🤝 دا تنعش ${X.P[p.reviving].name}… ${Math.min(99, Math.round((p.revT / BLOOD.REVIVE) * 100))}%`, r: 0 };
    if (p.drag >= 0) return { id: 'mdrop', label: `🫳 اترك ${X.P[p.drag].name} (تنعشه هنا)`, r: 0 };
    if (h.mode !== 'walk' || h.air) return null;
    if (p.chan && p.chan.kind === 'bag') return { id: 'mbagwait', label: `🎒 دا تاخذ الكيس… ${Math.min(99, Math.round((p.chan.t / p.chan.dur) * 100))}%`, r: 0 };
    const B = X.basket;
    if (B && !p.rider && D(p, B) < 3.4 && Math.abs(p.y - B.by) < 3 && (B.st === 'wait' || (B.st === 'lift' && B.t < MT.GRAB))) return { id: 'mboard', label: B.st === 'lift' ? '✨ ادخل الشعاع قبل لا يسكّر!' : '✨ ادخل الشعاع', r: 3.4 };
    if (p.rider && B && B.st === 'wait') return { id: 'munboard', label: `✨ بالشعاع… ${teamComplete(0, true) ? 'الجزيرة تسحبك بعد ثواني' : 'عقدكم ناقص!'}`, r: 0 };
    let best = null, bd = 1e9;
    for (const b of X.bags) { const d = D(p, b); if (d < 2.6 && d < bd) { bd = d; const lt = b.loot ? [...Object.keys(b.loot.heals || {}).map((k) => HEALS[k].icon), b.loot.helm ? '🪖' + b.loot.helm.l : '', b.loot.vest ? '🦺' + b.loot.vest.l : ''].filter(Boolean).join('') : ''; best = { id: 'mbag', label: `🎒 خذ الكيس (${[Object.entries(b.items).map(([k, n]) => ORD[k].icon + (n > 1 ? n : '')).join(' '), lt].filter(Boolean).join(' ')})`, r: 2.6, b }; } }
    for (const q of X.P) { if (q === p || q.team !== 0) continue; const d = D(p, q); if (d > 2.6 || d > bd) continue;
      if (q.mode === 'down') { const hot = X.P.some((e) => e.team !== 0 && X.t - e.shotT < 3 && D(e, q) < MT.HEAR); bd = d; best = hot ? { id: 'mdrag', label: `🫳 اسحب ${q.name} ورا ساتر (العدو يرمي!)`, r: 2.6, q } : { id: 'mrevive', label: `🤝 أنعش ${q.name} (6 ث)`, r: 2.6, q }; }
      else if (q.mode === 'walk' && bagCount(p)) { bd = d; best = { id: 'mgive', label: `🎒 أعطِ أغراضك لـ ${q.name}`, r: 2.6, q }; }
      else if (q.mode === 'walk' && bagCount(q)) { bd = d; best = { id: 'mtake', label: `🎒 خذ أغراض ${q.name}`, r: 2.6, q }; } }
    if (X.special && !X.special.done) for (const it of X.special.items) { if (it.taken) continue; const d = D(p, it); if (d < 2.4 && d < bd) { bd = d; best = { id: 'mspec', label: `🎯 خذ ${ORD[X.special.id].icon} (الطلب الخاص)`, r: 2.4, it }; } }
    for (const st of X.stalls) { const d = D(p, st); if (d < MT.STALL_R && d < bd && Math.abs(p.y - st.y) < 3) { bd = d; best = { id: 'mshop', label: `🏪 بسطة أبو جاسم — تسوّگ (💵 ${p.cash || 0})`, r: MT.STALL_R, st }; } }
    for (const dr of X.drops) { if (!dr.landed || dr.open) continue; const d = D(p, dr); if (d < 2.6 && d < bd) { bd = d; best = { id: 'msupply', label: `📦 افتح صندوق الإمداد (${dr.kind === 'lvl3' ? '🪖3 🦺3' : '🐍 الأفعى'})`, r: 2.6, dr }; } }
    for (const c of X.cars) { if (c.linked || c.dead || c.burnT > 0) continue; const V = VEH[c.kind], d = D(p, c); if (d > (V.water ? 4.2 : 3.6) || d > bd || Math.abs(p.y - c.gy) > 3) continue;
      if (c.driver < 0 && !c.pass.length && X.myBoat !== c.i) { bd = d; best = { id: V.water ? 'mboat' : 'mcar', label: `${V.icon} اركب ${V.name}${V.water ? (c.kind === 'mash' ? ' (هادئ)' : ' (سريع وصوته عالي)') : ''}`, r: 3.6, c }; }
      else if (c.driver >= 0 && X.P[c.driver].team === 0 && c.pass.length < V.seats - 1 && Math.abs(c.v) < 3) { bd = d; best = { id: 'mride', label: `${V.icon} اركب ويّا ${X.P[c.driver].name} (ترمي من الشباك)`, r: 3.6, c }; } }
    for (const c of X.crates) { if (c.taken || (c.house && Math.abs(p.y - c.y) > 1.5)) continue; const d = D(p, c); if (d < 2.4 && d < bd) { bd = d; best = { id: 'mcrate', label: `${c.cellar ? '🕳️ من صندوق السرداب:' : c.house === 'cupboard' ? '🗄️ من الدولاب:' : c.house === 'chest' ? '🧳 من الصندوق:' : '🧰'} فتّش (رصاص وعلاج${c.zbl && c.zbl > (p.zbl || 1) ? ` + 🧺 زبيل ${MT.ZBL[c.zbl - 1]}` : !c.zbl && p.tools.length < 3 ? ` + ${TOOLS[c.tool].icon}` : ''})`, r: 2.4, c }; } }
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
    if (id === 'mwait' || id === 'munboard' || id === 'mbagwait' || id === 'mrevwait') return true;
    if (id === 'munride') { if (p.mode === 'ride') { unride(p); act(p); } return true; }
    if (id === 'mboatout') { const c = X.cars[X.myBoat]; const ok = sim.leaveBoat(); if (ok && c) { c.v = 0; X.myBoat = -1; c.linked = false; } act(p); return ok; }
    if (id === 'mdrop') { p.drag = -1; return true; }
    if (id === 'mselfrev') { if (p.mode !== 'down' || !p.selfRev || p.selfRevT >= 0) return false; p.selfRevT = 0; act(p); emit(['mSelfRev']); return true; }
    const n = near(); if (!n || n.id !== id) return false;
    if (id === 'mbag') { p.chan = { kind: 'bag', b: n.b, t: 0, dur: n.b.from === p.team ? MT.STEAL[0] : MT.STEAL[1] }; emit(['mBagChan', p.chan.dur]); return true; } // (11) ياخذ وقت
    if (id === 'mgive') return give(p, n.q);
    if (id === 'mtake') return give(n.q, p);
    if (id === 'mrevive') { act(p); return startRevive(p, n.q); }
    if (id === 'mdrag') { if (n.q.mode !== 'down') return false; p.drag = n.q.i; p.reviving = -1; act(p); emit(['mDrag', n.q.i]); return true; }
    if (id === 'mride') { const c = n.c; if (c.pass.length >= VEH[c.kind].seats - 1) return false; p.mode = 'ride'; p.ride = c.i; c.pass.push(0); Object.assign(S.hero, { mode: 'ride', vx: 0, vz: 0, vy: 0, air: false, pose: 'stand', lean: 0 }); const k = lightGun(p); if (k >= 0 && !['smg', 'pistol'].includes(GUNS[p.guns[p.cur].id].cls)) swapGun(p, k); act(p); emit(['mRide', c.i]); return true; }
    if (id === 'mboat') { const c = n.c; if (!sim.useBoat(c)) return false; X.myBoat = c.i; c.linked = true; act(p); return true; }
    if (id === 'mspec') { n.it.taken = true; addToBag(p, n.it.order); act(p); emit(['mSpecGot']); return true; }
    if (id === 'mcar') { // السيارة الفيزيائية تنتقل لمكان هالبكب (والبكب القديم يرجع يتوقف بمكانها)
      const old = X.cars.find((c) => c.linked && !VEH[c.kind].water); if (old) { const pc = sim.car; Object.assign(old, { x: pc.x, z: pc.z, yaw: pc.yaw, y: G.H(pc.x, pc.z), gy: G.H(pc.x, pc.z), linked: false, v: 0 }); }
      n.c.linked = true; sim.useCarAt(n.c.x, n.c.z, n.c.yaw, n.c.kind); act(p); return true; }
    if (id === 'mpalm') { const ok = sim.climbPalm(n.pm); if (ok) act(p); return ok; }
    if (id === 'mcable') { const ok = sim.rideCable(n.li, n.dir); if (ok) act(p); return ok; }
    if (id === 'mdoor') { const { d, x, z } = n.dn; if (d.open && X.P.some((q) => (q.mode === 'walk' || q.mode === 'down') && Math.hypot(q.x - x, q.z - z) < 0.75)) { emit(['mDoorBlocked']); return false; } d.open = !d.open; emit(['mDoor', d.open, x, z]); act(p); return true; }
    if (id === 'mshop') { emit(['mShop', n.st.i]); act(p); return true; }
    if (id === 'msupply') return openDrop(p, n.dr);
    if (id === 'mcrate') { n.c.taken = true; const got = crateLoot(p, n.c); if (got) emit(['mLoot', got]); if (n.c.zbl) { if (n.c.zbl > (p.zbl || 1)) { p.zbl = n.c.zbl; emit(['mZbl', MT.ZBL[p.zbl - 1]]); } } else if (p.tools.length < 3) { p.tools.push(n.c.tool); emit(['mTool', n.c.tool]); } act(p); return true; }
    return false;
  }
  function objective() {
    const p = X.P[0], T = X.teams[0], h = S.hero;
    if (X.over) return '🏁 خلصت الجولة';
    if (T.won) return `🏆 فريقك رجع للسما (المركز ${T.won})! تفرّج على الباقين ☁️`;
    if (p.mode === 'out') return p.rejumpOK ? '☁️ تگدر تنط من جديد — امشِ لمنصة 🪂' : isFinite(p.outT) ? `☁️ انطردت… تنط من جديد بعد ${Math.ceil(p.outT)} ث` : '☁️ فات وقت الرجعة — تفرّج على جماعتك، وإذا فازوا تفوز وياهم';
    if (p.mode === 'down') return `😵 واگع وتنزف (${Math.max(0, Math.ceil(p.bleed / Math.max(p.bleedRate, 0.01)))} ث) — ازحف لساتر، وصاحبك ينعشك`;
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
    // 🔫 تحكم اللاعب: الزناد (ضغط مستمر للآلي، ونقرة للمفرد)، التصويب من الكاميرا، التعبئة، التبديل، العلاج، المنظار، الرمي التلقائي
    setAim: (o, d) => { HI.o = o; HI.d = d; }, trigger: (on) => { HI.trig = !!on; if (on) { HI.taps++; HI.tapT = X ? X.t : 0; } }, autoFire: (on) => { HI.auto = !!on; },
    reload: () => !!X && startReload(X.P[0]), swap: (k) => !!X && swapGun(X.P[0], k != null ? k : (X.P[0].cur + 1) % X.P[0].guns.length),
    heal: (id) => !!X && startHeal(X.P[0], id), cancelHeal: () => { if (X) X.P[0].healing = null; },
    setScope: (k, id) => { if (X && X.P[0].guns[k]) X.P[0].guns[k].scope = id; }, gun: () => X && gunOf(X.P[0]), slot: () => X && slotOf(X.P[0]),
    aimAt: (o, d, R) => { if (!X) return null; HI.o = o; HI.d = d; return aimPoint(X.P[0], R); }, losFast, castSeg: (...a) => castSeg(...a),
    // 💣 القنابل: تختار النوع، تضغط = تسحب الحلقة (الرمانة تبدي تحسب)، تشيل = ترمي باتجاه المؤشر، أو تلغي وترجّع الحلقة
    nadeSel: (id) => { if (!X || !NADES[id]) return false; const p = X.P[0]; if (!(p.nades[id] > 0) || p.cook) return false; p.nadeSel = id; return true; },
    nadeHold: (on) => { if (!X) return false; const p = X.P[0], h = S.hero;
      if (on) { if (p.cook || !(p.nades[p.nadeSel] > 0) || (p.mode !== 'walk' && p.mode !== 'ride') || (h.mode !== 'walk' && h.mode !== 'ride') || h.swim || landSafe(p) || (p.chan && p.chan.kind === 'bag')) return false; p.cook = { type: p.nadeSel, t0: X.t }; p.healing = null; p.relT = 0; emit(['mCook', p.nadeSel]); return true; }
      if (!p.cook) return false; const d = HI.d || [Math.cos(p.face), 0, Math.sin(p.face)], T = NADES[p.cook.type]; return throwNade(p, p.cook.type, throwVel(p, d), T.fuse ? Math.max(0.05, T.fuse - (X.t - p.cook.t0)) : 0); },
    nadeCancel: () => { if (!X || !X.P[0].cook) return false; X.P[0].cook = null; emit(['mCookOff']); return true; },
    nadeArc: () => { if (!X || !X.P[0].cook) return null; const p = X.P[0]; return nadeArc(p, HI.d || [Math.cos(p.face), 0, Math.sin(p.face)]); },
    cookLeft: () => { const c = X && X.P[0].cook; if (!c) return null; const T = NADES[c.type]; return T.fuse ? Math.max(0, T.fuse - (X.t - c.t0)) : -1; },
    // 🏪 البسطات والعدّة والإشارات
    buy: (id) => (X ? buy(X.P[0], id) : 'bad'), shopNear: () => !!(X && stallNear(X.P[0])), stallOf: () => X && stallNear(X.P[0]),
    setKit: (k) => { if (!X) return null; const p = X.P[0], K = normKit(k); p.nextKit = K; if (p.mode === 'sky' && X.t < MT.LOBBY + 1) { p.nextKit = null; p.kit = K; const K0 = makeKit(K); p.guns = K0.guns; p.ammo = K0.ammo; p.nades = K0.nades; p.cur = 0; p.nadeSel = K.nades[0]; return 'now'; } return 'next'; },
    smartPing, PING, aimNow: () => (X ? aimPoint(X.P[0], 600) : null),
    test: { throwNade, detonate, throwVel, botNade, botThrowAt, buy, buyApply, spawnDrop, openDrop, lootNear, lootTick, kite, addCash, botShopList, helpGive, stepNades: (dt) => stepNades(dt),
      stepShots: (dt) => stepShots(dt), botScan: (p) => botScan(p), startHeal, crateLoot, explode, runOvers, botGun: (p, dt) => botGun(p, dt), muzzle,
      /** مسار طلقة فوري (بلا جاذبية): كل شي تعبره أو يوگفها، والضرر اللي يبقى */
      path: (x0, y0, z0, x1, y1, z1, w = 'm416') => { const b = { x: x0, y: y0, z: z0, by: -1, pen: null, npen: 0, k: 1, d: 0, car: -1, w, inB: false }, out = [];
        for (let g = 0; g < 6; g++) { const h = castSeg(b.x, b.y, b.z, x1, y1, z1, -1, b, -1); if (!h) break; const c = h.o, k = h.kind !== 'coll' ? 0 : c === ROOF || c.tree ? 0 : matPass(c.part);
          out.push({ kind: h.kind, part: h.kind === 'coll' ? (c === ROOF ? 'roof' : c.tree ? 'tree' : c.part || 'rock') : h.kind === 'player' ? 'p' + h.o.i : h.kind, k, region: h.region });
          if (!k) break; b.k *= k; (b.pen || (b.pen = [])).push(c); const s2 = h.s + 0.03 / h.L; b.x += (x1 - b.x) * s2; b.y += (y1 - b.y) * s2; b.z += (z1 - b.z) * s2; }
        return { hits: out, k: b.k }; },
      hurt: (b, amt, a) => hurt(b, amt, a), knock: (b, a) => knock(b, a), eliminate: (b, a) => eliminate(b, a), carDamage: (c, n, a) => carDamage(c, n, a), shoot, botShot, hitChance, fightWp, coverSpot, gunDamage, wantFight, startRevive, setFoe, unride },
    end: () => X && finish('quit'), stop: () => { X = null; S.match = null; S.flare = null; SKY.live.on = false; if (G.wetState) G.wetState.wet = false; },
  };
  return api;
}
