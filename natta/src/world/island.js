// 🏝️ نطّة — الجزيرة: الساحل، الجبل الكبير بالنص، الجبال الصغيرة، الهضبة، التلال، الأنهار والشلال، البحيرة، الهور، جزيرة الطيور،
// المناطق وأسماؤها، الطرق الترابية، المباني ونقاط الاستراحة. بلا رسم وبلا DOM (نفس الملف يشتغل بالسيرفر).
// الإحداثيات بالأمتار: +x = الشمال، +z = الشرق. البحر عند y = SEA، فالارتفاع فوك البحر = y − SEA.
// قمة «جبل الهيبة» (مخروط الجبل القديم بطرقه وتحدياته) قاعدتها عند y = −14، يعني ~286 م فوك البحر، والقمة ~395 م.
import { clamp, lerp, smooth, rng, vnoise, fbm, angDiff } from '../lib3d.js';
import { segIndex, segDist, mkSeg, resample } from './geom2d.js';
import { createSafari } from './safari.js';
import { ROAD_NET } from './roadNet.js';
import { SPECIES, SPECIES_IDS, DENSITY as TREE_DENSITY } from './trees.js';
import { cellarRect } from './houses.js';

export const NATTA_ISLAND = {
  id: 'natta-island', name: 'جزيرة نطّة', half: 4330, seed: 7531, sea: -300,
  features: [{ type: 'mountain', id: 'M1', x: 0, z: 0 }, { type: 'valley', id: 'V1', x: -200, z: 1350 }],
  spawn: 'fajr',
};

const gauss = (d, w) => Math.exp(-(d * d) / (w * w));
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const smin = (a, b, k) => -smax(-a, -b, k);

export function buildIsland(def, M, valleyDef) {
  const SEA = def.sea ?? -300, HALF = def.half || 4330, MX = M.x, MZ = M.z, R = rng(def.seed || 7);
  const SHOULDER = 286; // ارتفاع مصطبة الغيم (قاعدة المخروط) فوك البحر
  const RING_R = (M.edge || 245) + 32, MTN_R = M.edge || 1240; // RING_R: نقاط بدايات الدروب القديمة (تنقص لقدم الجبل)
  /** نشيل من الخط كل اللي جوّه الجبل (نص قطر Rc)، ونحط نقطة على الحافة بداله */
  function clipOut(way, Rc) {
    const rr = (p) => Math.hypot(p[0] - MX, p[1] - MZ), out = [];
    for (let i = 0; i < way.length; i++) {
      const p = way[i], inside = rr(p) < Rc;
      if (!inside) { const q = way[i - 1]; if (q && rr(q) < Rc) { const t = (Rc - rr(q)) / Math.max(1e-6, rr(p) - rr(q)); out.push([lerp(q[0], p[0], t), lerp(q[1], p[1], t)]); } out.push(p); continue; }
      const q = way[i - 1]; if (q && rr(q) >= Rc) { const t = (rr(q) - Rc) / Math.max(1e-6, rr(q) - rr(p)); out.push([lerp(q[0], p[0], t), lerp(q[1], p[1], t)]); out.push(null); }
    }
    const runs = []; let cur = []; for (const p of out) { if (!p) { if (cur.length) runs.push(cur); cur = []; } else cur.push(p); } if (cur.length) runs.push(cur);
    runs.sort((a, b) => b.length - a.length); return runs[0] && runs[0].length >= 2 ? runs[0] : way;
  }

  // ================================================================ الساحل
  const BAY = 0; // خليج الفجر بالشمال
  function Rc(th) {
    let r = 3420 + 300 * Math.sin(3 * th + 0.7) + 220 * Math.sin(5 * th + 2.1) + 140 * Math.sin(9 * th + 4.0) + 70 * Math.sin(15 * th + 1.3);
    r -= 1650 * gauss(angDiff(th, BAY), 0.27);
    r += 260 * gauss(angDiff(th, -0.52), 0.10) + 220 * gauss(angDiff(th, 0.55), 0.09);
    r -= 380 * gauss(angDiff(th, -1.95), 0.22);
    r += 250 * gauss(angDiff(th, Math.PI), 0.15);
    return Math.min(r, HALF - 300);
  }
  /** المسافة لجوّه الجزيرة (موجب = يابسة) تقريباً بالأمتار، بساحل متعرج مو دائري */
  function coastS(x, z) {
    const wx = (fbm(x * 0.0011 + 3.1, z * 0.0011 - 1.7) - 0.5) * 520, wz = (fbm(x * 0.0011 - 4.3, z * 0.0011 + 2.2) - 0.5) * 520;
    const X = x + wx - MX, Z = z + wz - MZ;
    return Rc(Math.atan2(Z, X)) - Math.hypot(X, Z) + (fbm(x * 0.006, z * 0.006) - 0.5) * 60;
  }
  const CLIFFS = [{ a: 1.32, w: 0.26 }, { a: -0.84, w: 0.13 }, { a: -2.55, w: 0.2 }, { a: 2.3, w: 0.1 }];
  function cliffK(th, x, z) { let k = 0; for (const c of CLIFFS) k = Math.max(k, gauss(angDiff(th, c.a), c.w)); return smooth(0.35, 0.75, k * (0.75 + 0.5 * vnoise(x * 0.004, z * 0.004))); }

  // ================================================================ جبل الهيبة (الكتلة الكبيرة) والجبال الصغيرة
  const BANDS = [ // أحزمة صخر (جروف) بقطاعات: لازم تلف أو تلگه فتحة
    { a: 0.95, w: 0.45, r: 760, h: 16 }, { a: -2.2, w: 0.5, r: 900, h: 18 }, { a: 2.4, w: 0.35, r: 640, h: 14 },
    { a: -0.45, w: 0.3, r: 1200, h: 12 }, { a: 1.9, w: 0.4, r: 1300, h: 15 }, { a: -1.45, w: 0.35, r: 560, h: 13 },
  ];
  function massifA(x, z) {
    const dx = x - MX, dz = z - MZ, r = Math.hypot(dx, dz);
    const th = Math.atan2(dz, dx);
    let Rm = 2150 + 380 * Math.sin(3 * th + 0.4) + 260 * Math.sin(5 * th + 2.2) + 160 * Math.sin(8 * th + 1.1);
    Rm -= 700 * gauss(angDiff(th, BAY), 0.33);
    Rm *= 1 + (fbm(x * 0.0016 + 9, z * 0.0016) - 0.5) * 0.35;
    const t = clamp((r - 300) / (Rm - 300), 0, 1);
    let a = SHOULDER * (1 - t * t * (3 - 2 * t));
    a *= 1 + 0.1 * Math.sin(11 * th + r * 0.0035) * smooth(320, 700, r) * (1 - t);
    for (const b of BANDS) { const m = smooth(b.w, b.w * 0.55, Math.abs(angDiff(th, b.a))); if (m > 0) a -= b.h * m * smooth(b.r - 6, b.r + 6, r) * (1 - t * 0.6); }
    a += ((fbm(x * 0.004 + 2, z * 0.004 - 6) - 0.5) * 46 + (fbm(x * 0.02, z * 0.02) - 0.5) * 5) * smooth(300, 650, r);
    return M.A ? M.A(x, z, a) : a; // ⛰️ جبل الهيبة (mountain.js) يطلع من نص الكتلة ويندمج بيها
  }
  const PEAKS = [
    { id: 'falcons', x: 1900, z: 1900, h: 230, r: 820 }, // جبل الصقور
    { id: 'kohl', x: 1550, z: -1950, h: 185, r: 600, dark: true }, // جبل الكحل
    { id: 'fort', x: -2500, z: -2000, h: 58, r: 300 }, // تلة الحصن
  ];
  function peakA(p, x, z) {
    const d0 = Math.hypot(x - p.x, z - p.z); if (d0 > p.r * 1.3) return -1e9;
    const d = d0 * (1 + 0.28 * (fbm(x * 0.003 + p.x * 0.01, z * 0.003) - 0.5)), k = clamp(1 - d / p.r, 0, 1);
    return p.h * Math.pow(k, 1.6) * (0.85 + 0.3 * fbm(x * 0.01, z * 0.01)) * (1 + 0.12 * Math.sin(7 * Math.atan2(z - p.z, x - p.x) + d * 0.012) * k * smooth(0, 90, d0));
  }
  const HILLS = { x: -2000, z: 1400, r: 950, amp: 78 }; // تلال الزعتر
  const PLATEAU = { x: -1000, z: 2500, r: 520, top: 112, ramps: [-2.2, 2.6] }; // هضبة الخيّالة
  function plateauA(x, z) {
    const P = PLATEAU, d = Math.hypot(x - P.x, z - P.z); if (d > P.r + 420) return -1e9;
    const th = Math.atan2(z - P.z, x - P.x), rP = P.r * (1 + 0.18 * (vnoise(th * 2.2 + 11, 3.3) - 0.5));
    let ramp = 0; for (const a of P.ramps) ramp = Math.max(ramp, smooth(0.28, 0.12, Math.abs(angDiff(th, a))));
    const edge = smooth(rP + lerp(10, 300, ramp), rP - 26, d);
    return (P.top + (fbm(x * 0.004 + 2, z * 0.004) - 0.5) * 22 + (fbm(x * 0.02, z * 0.02) - 0.5) * 3) * edge;
  }
  let ISLET = null; // جزيرة الطيور والعتبة الرملية (تنحسب تحت بعد ما نلگه الساحل)

  function baseA(x, z) {
    const s = coastS(x, z), th = Math.atan2(z - MZ, x - MX), ck = cliffK(th, x, z);
    let a;
    // الشاطئ ينحدر بهدوء من الماي للرمل (بلا عتبة) — تمشي وتطلع بالبكي البرمائي من أي مكان؛ بس الجروف الصخرية تبقى حادة
    if (s < 0) a = Math.max(-38, s * lerp(0.035, 0.3, ck) - 0.4 * smooth(0, 7, -s));
    else a = 0.06 + 1.34 * smooth(0, 10, s) + Math.min(s, 1500) * 0.011 + (fbm(x * 0.0035 + 1, z * 0.0035 + 8) - 0.5) * 26 * smooth(40, 500, s) + (fbm(x * 0.03, z * 0.03) - 0.5) * 1.4 * smooth(0, 8, s) + ck * 26 * smooth(0, 28, s);
    const fade = smooth(-25, 160, s);
    if (fade > 0) {
      let m = massifA(x, z);
      for (const p of PEAKS) { const pa = peakA(p, x, z); if (pa > 0) m = lerp(m, smax(m, pa, 18), smooth(0, 15, pa)); }
      const hd = Math.hypot(x - HILLS.x, z - HILLS.z);
      if (hd < HILLS.r) a += HILLS.amp * smooth(HILLS.r, HILLS.r * 0.45, hd) * Math.pow(fbm(x * 0.0055 + 3, z * 0.0055 - 2), 1.5) * fade;
      const mm = m * fade; a = lerp(a, lerp(Math.max(a, mm), smax(a, mm, 14), smooth(0, 12, mm)), smooth(0, 2, mm)); // بلا عتبة بقاع البحر
      const pl = plateauA(x, z) * fade; if (pl > 0) a = lerp(a, lerp(Math.max(a, pl), smax(a, pl, 10), smooth(0, 10, pl)), smooth(0, 2, pl));
    }
    if (ISLET) {
      const d = Math.hypot(x - ISLET.x, z - ISLET.z);
      if (d < ISLET.r * 1.6) a = Math.max(a, 13 * Math.pow(clamp(1 - d / ISLET.r, 0, 1), 1.2) * (0.8 + 0.4 * fbm(x * 0.02, z * 0.02)) - 1.2);
      const q = segDist(ISLET.bar, x, z, _sd); if (q.d < 40) a = Math.max(a, -0.5 + (fbm(x * 0.02, z * 0.02) - 0.5) * 0.5 - smooth(18, 40, q.d) * 3);
    }
    if (SAFARI) a = SAFARI.terrain(x, z, a, s); // 🏁 كثبان سفاري اللؤلؤ ومسارها
    return a;
  }
  let SAFARI = null;
  const _sd = { d: 0, t: 0 };

  /** نلگه الساحل على اتجاه معيّن (نمشي من الجبل لبرّه) */
  function shoreAt(th, r0 = 600) {
    const c = Math.cos(th), s = Math.sin(th); let r = r0;
    while (r < HALF && coastS(MX + c * r, MZ + s * r) > 0) r += 12;
    return { r, x: MX + c * r, z: MZ + s * r, c, s };
  }
  SAFARI = createSafari({ shoreAt }); SAFARI.bake(coastS); // 🏁 الكثبان ورا شاطئ اللؤلؤ (لازم قبل أي ارتفاع)
  const at = (sh, back, side = 0) => ({ x: sh.x - sh.c * back - sh.s * side, z: sh.z - sh.s * back + sh.c * side });
  { // جزيرة الطيور: مقابل الساحل الجنوبي الشرقي، تمشي لها بالماي الضحل
    const th = 2.29, sh = shoreAt(th), ix = MX + Math.cos(th) * (sh.r + 330), iz = MZ + Math.sin(th) * (sh.r + 330);
    ISLET = { x: ix, z: iz, r: 170, bar: mkSeg({ x: sh.x - Math.cos(th) * 30, z: sh.z - Math.sin(th) * 30 }, { x: ix, z: iz }) };
  }

  // ================================================================ أماكن المعالم (تنحسب من الساحل الحقيقي)
  const shBay = shoreAt(BAY), FAJR = at(shBay, 230); // ساحة الفجر: يم الخليج والجبل وراها
  const shCapeW = shoreAt(-0.52), LIGHT = at(shCapeW, 45);
  const shMarsh = shoreAt(-1.94), MARSH = { ...at(shMarsh, 380), r: 640 };
  const shPearl = shoreAt(Math.PI), PEARL = at(shPearl, 70);
  const shGulls = shoreAt(1.32), GULLS = at(shoreAt(1.08), 60);
  const VAL = { x: valleyDef.x + 60, z: valleyDef.z, r: 210 }; // مصطبة وادي الغزلان
  const VILLAGE = { x: 1150, z: -820, r: 230 }, HUTS = { x: 560, z: -1580, r: 70 }, LAKE = { x: 900, z: -2350, r: 250 }, FORT = { x: -2500, z: -2000 };
  const GROVES = { x: FAJR.x - 300, z: 640, r: 340 }, WHEAT = { x: -1500, z: -1650, r: 520 };
  const SHADOWS = { x: 400, z: -1150, r: 950 }, OAKS = { x: -1700, z: -250, r: 750 };

  // ---------------- تسوية الأرض تحت المعالم (ساحة، مصاطب، قمم صغيرة)
  const FLATS = []; // { x, z, r, fall, a } : تسوية دائرية
  const pre = (x, z) => baseA(x, z);
  FLATS.push({ x: FAJR.x, z: FAJR.z, r: 52, fall: 40, a: Math.max(7, pre(FAJR.x, FAJR.z)) });
  FLATS.push({ x: VAL.x, z: VAL.z, r: VAL.r - 70, fall: 70, a: pre(VAL.x, VAL.z) });
  FLATS.push({ x: LIGHT.x, z: LIGHT.z, r: 26, fall: 25, a: Math.max(4, pre(LIGHT.x, LIGHT.z)) });
  FLATS.push({ x: HUTS.x, z: HUTS.z, r: HUTS.r, fall: 40, a: pre(HUTS.x, HUTS.z) });
  FLATS.push({ x: FORT.x, z: FORT.z, r: 34, fall: 30, a: pre(FORT.x, FORT.z) });
  function siteA(x, z, a) {
    for (const f of FLATS) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + f.fall) a = lerp(f.a, a, smooth(f.r, f.r + f.fall, d)); }
    const dv = Math.hypot(x - VILLAGE.x, z - VILLAGE.z); // مدرّجات القرية: درجات 3 م
    if (dv < VILLAGE.r + 60) { const s = a / 3, f = s - Math.floor(s), q = (Math.floor(s) + smooth(0.5, 1, f)) * 3; /* درجات أنعم: السيارة تصعدها */ a = lerp(q, a, smooth(VILLAGE.r, VILLAGE.r + 60, dv)); }
    return a;
  }

  // ================================================================ الطرق الترابية (تربط المناطق، وتتسوّى بيها الأرض)
  const ring = []; for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI * 2; ring.push([MX + Math.cos(a) * RING_R, MZ + Math.sin(a) * RING_R]); }
  const RG = (deg) => [MX + Math.cos(deg * Math.PI / 180) * RING_R, MZ + Math.sin(deg * Math.PI / 180) * RING_R];
  const P = (o) => [o.x, o.z];
  const ROAD_DEFS = [
    { name: 'طريق الفجر', hw: 1.9, way: [P(FAJR), [FAJR.x - 140, 220], [1520, 120], [1330, 260], [1150, 150], [980, 270], [820, 150], [660, 250], [520, 120], [400, 200], [300, 80], [195, 42]] },
    { name: 'درب الرطب', hw: 1.6, way: [P(FAJR), [FAJR.x - 60, 420], [GROVES.x, GROVES.z], [1500, 1100], [1650, 1450]] },
    { name: 'طريق القرية', hw: 1.8, way: [P(FAJR), [FAJR.x - 120, -200], [1450, -450], [VILLAGE.x + 60, VILLAGE.z + 120], [VILLAGE.x, VILLAGE.z], [VILLAGE.x + 250, -1050], [LIGHT.x - 300, LIGHT.z + 150], P(LIGHT)] },
    { name: 'درب البحيرة', hw: 1.4, way: [[VILLAGE.x, VILLAGE.z], [1180, -1350], [LAKE.x + 300, LAKE.z + 120], [LAKE.x + 200, LAKE.z + 300], [HUTS.x + 150, HUTS.z - 200], P(HUTS)] },
    { name: 'درب الحطّابين', hw: 1.4, way: [RG(266), [60, -650], [300, -1100], P(HUTS)] },
    { name: 'طريق الهور', hw: 1.6, way: [RG(225), [-600, -700], [-1000, -1200], [WHEAT.x, WHEAT.z], [MARSH.x - 150, MARSH.z + 350], P(MARSH)] },
    { name: 'درب الحصن', hw: 1.3, way: [[WHEAT.x, WHEAT.z], [-2050, -1830], P(FORT)] },
    { name: 'طريق البلوط', hw: 1.6, way: [RG(180), [-900, -100], [-1600, -250], [-2300, -200], [PEARL.x + 250, PEARL.z - 100], P(PEARL)] },
    { name: 'طريق الوادي', hw: 1.6, way: [RG(90), [-150, 700], [-250, 1100], [valleyDef.x - 75, valleyDef.z], [-700, 1500], [-1300, 1700], [-1800, 2150], [ISLET.bar.ax + 60, ISLET.bar.az - 60], [ISLET.bar.ax, ISLET.bar.az]] },
    { name: 'درب الهضبة', hw: 1.3, way: [[-1300, 1700], [-1000 + Math.cos(-2.2) * 900, 2500 + Math.sin(-2.2) * 900], [PLATEAU.x, PLATEAU.z]] },
    // 🟤 افرع ترابية إضافية (وبعضها طين): تلف حوالين الجبال والتلال وتربط المناطق بطرق غير الإسفلت
    { name: 'درب الصقور', hw: 1.6, way: [[1666, 640], [1450, 1100], [1350, 1600], [1300, 2100], [1450, 2600], [1567, 2932]] },
    { name: 'درب الكحل', hw: 1.5, way: [[1150, -820], [1300, -1250], [1250, -1700], [1100, -2000]] },
    { name: 'درب الظلال', hw: 1.5, way: [[400, -1150], [0, -1300], [-400, -1450], [-900, -1600], [-1500, -1650]], mud: [[1020, 1260]] }, // مخاضة نهر العنبر: طين
    { name: 'درب الزعتر', hw: 1.5, way: [[-2000, 1400], [-2200, 900], [-2100, 400], [-1900, 0], [-1700, -250]], mud: [[700, 860]] },
    { name: 'درب الطين', hw: 1.9, way: [[-881, -2000], [-600, -1950], [-350, -1800], [-200, -1550]], mud: [[0, 1e9]] }, // طريق طين بحافة الهور
    { name: 'درب الشلال', hw: 1.4, way: [RG(45), [480, 600], [700, 1150], [560, 1780], [650, 2400], [GULLS.x - 120, GULLS.z - 200], P(GULLS)] },
  ];
  // ================================================================ 🛣️ الطرق المعبّدة (مخطّطة مسبقاً بـ tools/plan-roads.mjs على الأرض الحقيقية)
  // كل طريق: نقاط كل 10 م بيها ارتفاع السطح بعد الحفر والردم → نليّنها كل 4 م. النوع حسب المنطقة:
  //   إسفلت (الدائري والفرعية)، بلاط متداخل (الساحة، القرية، المنارة، الشوارع)، حجر بازلت (الحصن، الحطّابين، الهضبة)، وجسر ترابي بالهور
  const PAVED = [], BRIDGES = [], CULVERTS = [], SIGNS = [], WELCOME = [];
  const pIdxR = segIndex(32);
  const STYLE_AT = (x, z, cls) => {
    const near = (p, r) => Math.hypot(x - p.x, z - p.z) < r;
    if (cls === 'street') return 'pavers';
    if (near(VILLAGE, VILLAGE.r + 40) || near(FAJR, 150) || near(LIGHT, 140)) return 'pavers';
    if (near(FORT, 230) || near(HUTS, 130) || near(PLATEAU, PLATEAU.r * 0.92)) return 'cobble';
    return 'asphalt';
  };
  if (!globalThis.NATTA_PLAN) {
    for (const rd of ROAD_NET.roads) {
      const way = []; for (let k = 0; k < rd.pts.length; k += 3) way.push([rd.pts[k], rd.pts[k + 1], rd.pts[k + 2]]);
      const pts = resample(way, 4, rd.closed);
      const road = { name: rd.name, cls: rd.cls, hw: rd.hw, closed: rd.closed, paved: true, pts };
      for (const p of pts) { p.style = STYLE_AT(p.x, p.z, rd.cls); p.causeway = Math.hypot(p.x - MARSH.x, p.z - MARSH.z) < MARSH.r * 0.75; }
      PAVED.push(road);
      const n = pts.length;
      for (let i = 0; i < (rd.closed ? n : n - 1); i++) pIdxR.add(mkSeg(pts[i], pts[(i + 1) % n], { road, i }), rd.hw + 18);
    }
    for (const b of ROAD_NET.bridges) { const road = PAVED[b.road]; BRIDGES.push({ ...b, hw: road.hw, c: b.dx, s: b.dz, y: b.deck, name: road.name }); }
    CULVERTS.push(...ROAD_NET.culverts.map((c) => ({ ...c, hw: PAVED[c.road].hw })));
    // لوحة الاتجاهات بالتقاطع: على الزاوية الفاضية (بنص أوسع فراغ بين الفروع)، مو بنص الشارع
    for (const sg of ROAD_NET.signs) {
      const an = sg.arms.map((a) => a.ang).sort((p, q) => p - q); let gap = -1, mid = 0;
      an.forEach((a0, i) => { const a1 = i === an.length - 1 ? an[0] + Math.PI * 2 : an[i + 1]; if (a1 - a0 > gap) { gap = a1 - a0; mid = (a0 + a1) / 2; } });
      if (an.length === 2 && gap > Math.PI * 1.6) mid += Math.PI; // فرعين متقابلين: نطلع على الجنب
      const off = 7.5; SIGNS.push({ ...sg, px: sg.x + Math.cos(mid) * off, pz: sg.z + Math.sin(mid) * off });
    }
    WELCOME.push(...ROAD_NET.welcome.map((w) => ({ ...w, px: w.x - w.dz * (w.hw + 2.2), pz: w.z + w.dx * (w.hw + 2.2) }))); // يمين الشارع، قبال الجاي
  }
  const inBridge = (x, z, extra = 0) => BRIDGES.find((b) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c + dz * b.s) < b.half + extra && Math.abs(-dx * b.s + dz * b.c) < b.hw + 3; });
  /** تحت الجسر: طول الفتحة (بلا 3 م من كل طرف) وعرض يغطي كتف الردم كله — حتى ما تصير حفرة جدرانها عمودية تحبس الماشي */
  const underBridge = (x, z) => BRIDGES.find((b) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c + dz * b.s) < b.half - 3 && Math.abs(-dx * b.s + dz * b.c) < b.hw + 22; });
  const _pq2 = { d: 0, t: 0 };
  /** أقرب طريق معبّد: المسافة، ارتفاع السطح، نص العرض، النوع */
  function nearPaved(x, z) {
    const l = pIdxR.at(x, z); if (!l) return null;
    let best = null, bd = 1e9, bt = 0;
    for (const sg of l) { segDist(sg, x, z, _pq2); if (_pq2.d < bd) { bd = _pq2.d; best = sg; bt = _pq2.t; } }
    if (!best) return null;
    return { d: bd, a: lerp(best.a.a, best.b.a, bt), hw: best.road.hw, road: best.road, style: best.a.style, causeway: best.a.causeway, i: best.i, t: bt };
  }
  const _pr = [], _pd = [], _pa = [], _pc = [], RANK = { hwy: 3, summit: 2, road: 2, street: 1 };
  /** الأرض تحت الطريق المعبّد وجنبه: السطح مستوي، والكتف (حفر أو ردم) ينزل/يصعد للأرض بميل ~1:1.3. التقاطعات تتمازج */
  function pavedA(x, z, a) {
    const l = pIdxR.at(x, z); if (!l) return a;
    // كل قطعة طريق قريبة تساهم (حتى دبابيس الشعر: الرجلين يتمازجون حسب القرب، بلا عتبة)
    let wsum = 0, asum = 0, wmax = 0; const cs = [0, 0, 0, 0], ca = [0, 0, 0, 0], cm = [0, 0, 0, 0];
    for (const sg of l) {
      segDist(sg, x, z, _pq2); const r = sg.road, d = _pq2.d, lv = lerp(sg.a.a, sg.b.a, _pq2.t), band = r.hw + 0.9, sh = Math.min(2.5 + 1.3 * Math.abs(lv - a), 16.5);
      if (d >= band + sh) continue;
      const near = 1 / ((d + 0.5) ** 4), w = 1 - smooth(band, band + sh, d); wsum += w * near; asum += w * near * lv; if (w > wmax) wmax = w;
      const c = 1 - smooth(band, band + 2.2, d); if (c <= 0) continue; // سطح الطريق + حافة ناعمة 2.2 م
      const rk = RANK[r.cls] || 1; cs[rk] += c * near; ca[rk] += c * near * lv; if (c > cm[rk]) cm[rk] = c;
    }
    if (!wsum || underBridge(x, z)) return a; // تحت الجسر: النهر يبقى، والردم يدخل 3 م تحت أطراف الجسر (بلا فجوة)، وعلى الجنبين مفتوح (مو حفرة)
    let h = lerp(a, asum / wsum, wmax);
    for (let rk = 1; rk <= 3; rk++) if (cs[rk]) h = lerp(h, ca[rk] / cs[rk], cm[rk]); // الأعلى درجة آخر واحد = يحكم بسطحه (التقاطع ما يتخسّف)
    return h;
  }


  // ================================================================ الطرق الترابية (تربط المناطق، وتتسوّى بيها الأرض) — اللي صار معبّد ينشال
  for (const rd of ROAD_DEFS) rd.way = clipOut(rd.way, MTN_R + 20); // ⛰️ الدروب الترابية توقف بقدم الجبل (فوك بس طريق القمة)
  const roads = [], rIdx = segIndex(48), rIdxAll = segIndex(48); // rIdxAll = كل الطرق الترابية قبل التقطيع (الأنهار تنحسب عليها، حتى تبقى نفس اللي خطّط عليها المخطّط)
  for (const rd of ROAD_DEFS) {
    const pts = resample(rd.way, 5);
    for (const p of pts) p.a0 = siteA(p.x, p.z, baseA(p.x, p.z));
    if (rd.mud) { let L = 0; pts.forEach((p, i) => { if (i) L += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); p.mud = rd.mud.some(([a0, a1]) => L >= a0 && L <= a1); }); }
    for (let i = 0; i < pts.length; i++) { let s = 0, n = 0; for (let k = -6; k <= 6; k++) { const q = pts[clamp(i + k, 0, pts.length - 1)]; s += q.a0; n++; } pts[i].a = Math.max(s / n, 0.6); }
    { const whole = { name: rd.name, hw: rd.hw, pts }; for (let i = 0; i < pts.length - 1; i++) rIdxAll.add(mkSeg(pts[i], pts[i + 1], { road: whole }), rd.hw + 8); }
    // نقطّعه: نشيل كل جزء قريب من طريق معبّد (صار مبلّط أو يعبره)
    const keep = pts.map((p) => { const q = nearPaved(p.x, p.z); return !(q && q.d < q.hw + 10); });
    let run = [];
    const flush = () => { if (run.length >= 8) { const road = { name: rd.name, hw: rd.hw, pts: run }; roads.push(road); for (let i = 0; i < run.length - 1; i++) rIdx.add(mkSeg(run[i], run[i + 1], { road }), rd.hw + 8); } run = []; };
    pts.forEach((p, i) => { if (keep[i]) run.push(p); else flush(); }); flush();
  }
  const _q = { d: 0, t: 0 };
  /** أقرب طريق ترابي: المسافة وارتفاع الطريق (فوك البحر) */
  function nearDirt(x, z) {
    const l = rIdx.at(x, z); if (!l) return null;
    let best = null, bd = 1e9, bt = 0;
    for (const s of l) { segDist(s, x, z, _q); if (_q.d < bd) { bd = _q.d; best = s; bt = _q.t; } }
    return best ? { d: bd, a: lerp(best.a.a, best.b.a, bt), hw: best.road.hw, road: best.road, mud: !!(bt < 0.5 ? best.a.mud : best.b.mud) } : null;
  }
  /** أقرب طريق (ترابي أو معبّد) */
  function nearRoad(x, z) { const a = nearDirt(x, z), b = nearPaved(x, z); if (!a) return b; if (!b) return a; return b.d - b.hw < a.d - a.hw ? b : a; }
  function roadA(x, z, a) { // الطرق الترابية: كل قطعة قريبة تتمازج حسب القرب (التقاطعات والكوعات بلا عتبة)
    const l = rIdx.at(x, z); if (!l) return a; let cs = 0, ca = 0, cm = 0;
    for (const sg of l) { segDist(sg, x, z, _q); const hw = sg.road.hw, c = 1 - smooth(hw + 0.3, hw + 6, _q.d); if (c <= 0) continue; const nr = c / ((_q.d + 0.5) ** 4); cs += nr; ca += nr * lerp(sg.a.a, sg.b.a, _q.t); if (c > cm) cm = c; }
    return cs ? lerp(a, ca / cs, cm) : a; }
  function roadAllA(x, z, a) { const l = rIdxAll.at(x, z); if (!l) return a; let best = null, bd = 1e9, bt = 0; for (const sg of l) { segDist(sg, x, z, _q); if (_q.d < bd) { bd = _q.d; best = sg; bt = _q.t; } } if (best && bd < best.road.hw + 6) a = lerp(lerp(best.a.a, best.b.a, bt), a, smooth(best.road.hw + 0.3, best.road.hw + 6, bd)); return a; }

  // ================================================================ الأنهار (من نبع بالجبل للبحر) والشلال
  const SCARP = { x: 590, z: 1950, nx: 0.17, nz: -0.985, len: 300, h: 16 }; // جرف شلال المرايا (عكس اتجاه الماي)
  const scarpA = () => 0; // الشلالات تطلع طبيعية من نزلات النهر نفسه
  const RIVER_DEFS = [
    { id: 'silver', name: 'نهر الفضة', w0: 2.4, w1: 8, depth: 1.5, way: [[520, 720], [640, 1050], [660, 1400], [600, 1750], [592, 1950], [620, 2300], [760, 2700], [900, 3100], [shGulls.x + shGulls.c * 150, shGulls.z + shGulls.s * 150]] },
    { id: 'anbar', name: 'نهر العنبر', w0: 2.2, w1: 7, depth: 1.4, way: [[-330, -650], [-470, -1000], [-640, -1450], [-800, -1900], [-960, -2300], [MARSH.x + 60, MARSH.z + 330], [MARSH.x, MARSH.z]] },
    { id: 'dates', name: 'ساقية الرطب', w0: 1.2, w1: 2.4, depth: 0.7, way: [[640, 320], [900, 480], [1250, 560], [GROVES.x + 100, GROVES.z - 40], [shBay.x + 60, 560]] },
  ];
  const rivers = [], wIdx = segIndex(64), falls = [];
  for (const rd of RIVER_DEFS) rd.way = clipOut(rd.way, MTN_R - 40); // الأنهار تنبع من قدم الجبل
  const preRiver = (x, z) => roadAllA(x, z, siteA(x, z, baseA(x, z) + scarpA(x, z)));
  for (const rd of RIVER_DEFS) {
    const pts = resample(rd.way, 8); let lv = 1e9;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], u = i / (pts.length - 1), g = preRiver(p.x, p.z);
      lv = Math.min(lv - 0.03, g - lerp(0.9, 0.5, u)); p.lv = Math.max(lv, rd.id === 'anbar' ? 0.3 : 0.05); p.w = lerp(rd.w0, rd.w1, Math.pow(u, 0.8));
      if (i && pts[i - 1].lv - p.lv > 2.5) falls.push({ river: rd.id, x: (p.x + pts[i - 1].x) / 2, z: (p.z + pts[i - 1].z) / 2, top: pts[i - 1].lv, bot: p.lv, w: p.w, dx: p.x - pts[i - 1].x, dz: p.z - pts[i - 1].z });
    }
    const river = { ...rd, pts };
    rivers.push(river);
    for (let i = 0; i < pts.length - 1; i++) wIdx.add(mkSeg(pts[i], pts[i + 1], { river }), pts[i].w + 70);
  }
  /** أقرب نهر: المسافة الجانبية، مستوى الماي (فوك البحر)، والعرض */
  function nearRiver(x, z) {
    const l = wIdx.at(x, z); if (!l) return null;
    let best = null, bd = 1e9, bt = 0;
    for (const s of l) { segDist(s, x, z, _q); if (_q.d < bd) { bd = _q.d; best = s; bt = _q.t; } }
    if (!best) return null;
    return { d: bd, lv: lerp(best.a.lv, best.b.lv, bt), w: lerp(best.a.w, best.b.w, bt), river: best.river, dx: best.dx, dz: best.dz };
  }
  function riverA(x, z, a) {
    const q = nearRiver(x, z); if (!q) return a;
    if (q.d < q.w) { const ford = nearDirt(x, z), dep = ford && ford.d < ford.hw + 3 ? 0.35 : q.river.depth; a = Math.min(a, q.lv - 0.12 - dep * (1 - (q.d / q.w) ** 2)); }
    else a = Math.min(a, smin(q.lv + 0.25 + (q.d - q.w) * 0.42, a, 1.5));
    return a;
  }

  // ================================================================ البحيرة والهور
  const bigFall = falls.filter((f) => f.river === 'silver').sort((a, b) => (b.top - b.bot) - (a.top - a.bot))[0];
  const FALLS = bigFall ? { x: bigFall.x, z: bigFall.z } : { x: SCARP.x, z: SCARP.z };
  const lakeLv = siteA(LAKE.x, LAKE.z, baseA(LAKE.x, LAKE.z)) - 2.5;
  const LAKES = [{ id: 'moon', name: 'بحيرة القمر', x: LAKE.x, z: LAKE.z, r: LAKE.r, lv: lakeLv }];
  const lakeR = (L, x, z) => L.r * (1 + 0.2 * (vnoise(Math.atan2(z - L.z, x - L.x) * 2.4 + 5, 1.1) - 0.5));
  const MARSH_LV = 0.3;
  function waterA(x, z, a) {
    for (const L of LAKES) {
      const d = Math.hypot(x - L.x, z - L.z); if (d > L.r * 1.25 + 160) continue;
      const rL = lakeR(L, x, z);
      if (d < rL) a = Math.min(a, L.lv - 0.2 - 3.6 * (1 - (d / rL) ** 2)); else a = Math.min(a, smin(L.lv - 0.2 + 0.55 * smooth(0, 5, d - rL) + (d - rL) * 0.18, a, 1.5)); // ضفّة بلا عتبة
    }
    const dm = Math.hypot(x - MARSH.x, z - MARSH.z);
    if (dm < MARSH.r) { const tgt = 0.22 + (fbm(x * 0.022 + 4, z * 0.022) - 0.47) * 2.4; a = lerp(tgt, a, smooth(MARSH.r * 0.55, MARSH.r, dm)); }
    return a;
  }

  // ================================================================ المباني: ساحة الفجر، القرية، الأكواخ، الهور، المنارة، الحصن، الشاطئ، البحيرة
  const sites = []; let KHAN_AT = null, TERR_AT = null, STATION_AT = null; // { kind, x, z, rot, w, d, h, ... } (الارتفاع ينحسب بالجغرافيا)
  const pads = [], pIdx = segIndex(32); // تسوية مستطيلة تحت كل بناية
  const addSite = (s, pad = true) => { sites.push(s); if (pad && s.w) { const p = { x: s.x, z: s.z, c: Math.cos(s.rot || 0), s: Math.sin(s.rot || 0), hw: s.w / 2 + 0.6, hd: s.d / 2 + 0.6, a: null }; pads.push(p); s.pad = p; pIdx.add(mkSeg(p, p), Math.hypot(p.hw, p.hd) + 4.5); } /* القطر: الزوايا تتمازج هم */ return s; };
  const preAll = (x, z) => pavedA(x, z, waterA(x, z, riverA(x, z, roadA(x, z, siteA(x, z, baseA(x, z) + scarpA(x, z))))));
  const freeOf = (x, z, r) => { const rd = nearRoad(x, z); if (rd && rd.d < rd.hw + r) return false; const rv = nearRiver(x, z); if (rv && rv.d < rv.w + r + 4) return false; return !sites.some((s) => Math.hypot(s.x - x, s.z - z) < r + Math.max(s.w || 2, s.d || 2) * 0.6); };
  { // 🌅 ساحة الفجر: نافورة، نخل، سوق، چايخانة، لوحة الطلبات، لافتة، بوابة صوب الجبل، رصيف ومشاحيف
    const F = FAJR, rot = 0, L = (u, v) => ({ x: F.x + u, z: F.z + v });
    addSite({ kind: 'square', ...L(0, 0), rot, w: 64, d: 96, h: 0 }, false);
    addSite({ kind: 'fountain', ...L(0, 0), rot, r: 3.4 }, false);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.2; addSite({ kind: 'palm', ...L(Math.cos(a) * 15, Math.sin(a) * 15), s: 0.95 + (k % 3) * 0.08 }, false); }
    for (let k = 0; k < 5; k++) addSite({ kind: 'stall', ...L(-18 + k * 9, -38), rot: Math.PI / 2, w: 3.2, d: 2.4, h: 2.6, tint: k });
    addSite({ kind: 'teahouse', ...L(-20, 30), rot: Math.atan2(-30, 20), w: 6, d: 10, h: 3.3 }); // تواجه النافورة
    // 🔧 كراج الفجر: يم الساحة من الغرب، بابه صوب الساحة، وقدّامه ساحة كونكريت ومضخة بانزين. جوّه بكي صحراوي
    addSite({ kind: 'garage', ...L(4, -80), rot: Math.PI / 2, w: 10.4, d: 8.4, h: 4.6 });
    addSite({ kind: 'apron', ...L(4, -68.8), rot: Math.PI / 2, w: 12, d: 9, h: 0 });
    addSite({ kind: 'fuel', ...L(-2.4, -70.5), rot: Math.PI / 2, w: 0.8, d: 0.55, h: 1.9 }); // 📜 لوحة الطلبات: بمحور الساحة (البوابة ← النافورة ← اللوحة) وظهرها للخليج
    addSite({ kind: 'signpost', ...L(-26, 8), rot: 0 }, false);
    addSite({ kind: 'gate', ...L(-31, 0), rot: 0, w: 1.2, d: 9, h: 5.2 }, false);
    for (const [u, v] of [[-30, -46], [-30, 46], [30, -46], [30, 46], [0, -46], [0, 46], [-30, 22], [-30, -22]]) addSite({ kind: 'lamp', ...L(u, v) }, false);
    addSite({ kind: 'pier', x: shBay.x + shBay.c * 6, z: shBay.z - 40 + shBay.s * 6, rot: Math.atan2(shBay.s, shBay.c), w: 46, d: 3, h: 0 }, false); // رصيف يدخل بالخليج
    for (let k = 0; k < 3; k++) addSite({ kind: 'boat', x: shBay.x + 10 + k * 7, z: shBay.z - 30 + k * 9, rot: 0.4 + k * 0.5 }, false);
  }
  { // 🏘️ قرية الطين: بيوت طين على المدرّجات، تواجه الوادي
    const V0 = VILLAGE;
    for (let tries = 0, n = 0; n < 22 && tries < 900; tries++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * (V0.r - 25), x = V0.x + Math.cos(a) * r, z = V0.z + Math.sin(a) * r;
      if (!freeOf(x, z, 9)) continue;
      const g = (dx, dz) => preAll(x + dx, z + dz), sx = g(4, 0) - g(-4, 0), sz = g(0, 4) - g(0, -4), rot = Math.atan2(-sz, -sx) + Math.round(R() * 2 - 1) * 0.05;
      // 🏠 بيت حوش عراقي (houses.js): غرف ورا وجنب، حوش بالنص، درج للسطح — بوابته صوب الوادي
      addSite({ kind: 'house', x, z, rot, w: 12.8 + R() * 1.4, d: 12 + R() * 1.5, h: 3.2, floors: 1, tint: R() }); n++;
    }
    addSite({ kind: 'well', x: V0.x + 6, z: V0.z + 4, r: 1.1 }, false);
  }
  { // 🛖 أكواخ الحطّابين: أكواخ خشب حول فسحة، كومة جذوع، نار
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.4, x = HUTS.x + Math.cos(a) * 24, z = HUTS.z + Math.sin(a) * 24; addSite({ kind: 'hut', x, z, rot: a + Math.PI, w: 4, d: 5, h: 2.4 }); }
    addSite({ kind: 'logs', x: HUTS.x + 6, z: HUTS.z - 5, rot: 0.6, w: 4.5, d: 1.8, h: 1.2 });
    addSite({ kind: 'campfire', x: HUTS.x, z: HUTS.z }, false);
  }
  { // 🛶 هور العنبر: مضيف القصب على جزرة، بيوت قصب، مشاحيف
    const mx = MARSH.x + 40, mz = MARSH.z + 120; FLATS.push({ x: mx, z: mz, r: 26, fall: 14, a: 1.1 });
    addSite({ kind: 'mudhif', x: mx, z: mz, rot: 0.3, w: 6.5, d: 20, h: 5.8 });
    for (let k = 0; k < 4; k++) { const a = 1.2 + k * 1.3, x = mx + Math.cos(a) * 22, z = mz + Math.sin(a) * 22; FLATS.push({ x, z, r: 6, fall: 8, a: 0.9 }); addSite({ kind: 'reedhut', x, z, rot: a, w: 3.2, d: 6, h: 3 }); }
    for (let k = 0; k < 3; k++) addSite({ kind: 'canoe', x: mx - 30 + k * 9, z: mz - 20 - k * 6, rot: 1 + k * 0.7, float: true }, false);
  }
  { // 🗼 منارة الصيادين
    addSite({ kind: 'lighthouse', x: LIGHT.x, z: LIGHT.z, rot: 0, w: 6, d: 6, h: 19 });
    addSite({ kind: 'house', x: LIGHT.x - 16, z: LIGHT.z + 4, rot: 0.3, w: 6, d: 7, h: 3, floors: 1, tint: 0.8, white: true });
    for (let k = 0; k < 2; k++) addSite({ kind: 'boat', x: shCapeW.x + 18 + k * 8, z: shCapeW.z + 30 + k * 12, rot: 1.6 + k * 0.4 }, false);
  }
  { // 🏰 أطلال الحصن: سور مربع بأبراج، مكسّر
    const F = FORT, S2 = 17;
    for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) addSite({ kind: 'ftower', x: F.x + cx * S2, z: F.z + cz * S2, r: 3.2, w: 6.4, d: 6.4, rot: Math.atan2(-cz, -cx), h: 6 + R() * 3 }, false); // (الباب صوب ساحة الحصن)
    const walls = [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]];
    walls.forEach(([[ax, az], [bx, bz]], i) => {
      const x0 = F.x + ax * S2, z0 = F.z + az * S2, x1 = F.x + bx * S2, z1 = F.z + bz * S2;
      for (const [t0, t1] of i === 2 ? [[0.1, 0.38], [0.62, 0.9]] : [[0.12, 0.88]]) { const xa = lerp(x0, x1, t0), za = lerp(z0, z1, t0), xb = lerp(x0, x1, t1), zb = lerp(z0, z1, t1); addSite({ kind: 'fwall', x: (xa + xb) / 2, z: (za + zb) / 2, rot: Math.atan2(zb - za, xb - xa), w: Math.hypot(xb - xa, zb - za), d: 1.3, h: 3 + R() * 2.2 }, false); }
    });
  }
  { // 🐚 شاطئ اللؤلؤ و🌙 البحيرة: أكواخ صيادين ومشاحيف
    addSite({ kind: 'reedhut', x: PEARL.x + 30, z: PEARL.z - 20, rot: 0.5, w: 3.2, d: 6, h: 3 });
    for (let k = 0; k < 3; k++) addSite({ kind: 'boat', x: shPearl.x + 8, z: shPearl.z - 25 + k * 14, rot: k * 0.6 }, false);
    const la = Math.atan2(90, 240), dl = { x: LAKE.x + Math.cos(la) * (LAKE.r - 8), z: LAKE.z + Math.sin(la) * (LAKE.r - 8) }; addSite({ kind: 'pier', x: dl.x, z: dl.z, rot: la + Math.PI, w: 26, d: 2.4, h: 0, lake: true }, false); // رصيف يدخل بالبحيرة
  }
  { // 🪨 قرية المدرّجات (هورامان): بيوت حجر على سفح جبل الهيبة يم ساحة الچنار — بوابها صوب النازل، ودرج حجر على جنب كل بيت لسطحه،
    // وإذا الأرض ورا البيت بمستوى السطح: جسر خشب من السطح للدرب اللي فوك (سطح كل بيت ساحة للي فوكه)
    const P = M.plaza; if (P) { const got = [];
      for (let k = 0; k < 900 && got.length < 20; k++) {
        const a = k * 2.39996, r = 38 + (k % 37) * 2.6, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
        if (Math.hypot(x - P.x, z - P.z) < P.r + 14 || got.some((g) => Math.hypot(g.x - x, g.z - z) < 14)) continue;
        if (!freeOf(x, z, 9)) continue;
        const g = (dx, dz) => preAll(x + dx, z + dz), sx = g(4, 0) - g(-4, 0), sz = g(0, 4) - g(0, -4), sl = Math.hypot(sx, sz) / 8;
        if (sl < 0.12 || sl > 0.55) continue;
        const rot = Math.atan2(-sz, -sx), c = Math.cos(rot), sn = Math.sin(rot), w = 6.4 + ((k * 7) % 10) / 10, d = 6 + ((k * 3) % 8) / 10;
        // ما تعبر صخرة أو جرف: الأرض حول البيت ما تختلف أكثر من 4.5 م
        let lo = 1e9, hi = -1e9; for (const [u, v] of [[w / 2, d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]]) { const q = g(u * c - v * sn, u * sn + v * c); lo = Math.min(lo, q); hi = Math.max(hi, q); }
        if (hi - lo > 4.5) continue;
        const back = g(-(w / 2 + 4.4) * c, -(w / 2 + 4.4) * sn) - g(0, 0), h = Math.max(2.7, Math.min(3.5, back));
        addSite({ kind: 'stone', x, z, rot, w, d, h, bridge: back > 2.2 && back < 4.2, tint: (k % 5) / 5 }); got.push({ x, z });
      }
      if (got.length) { const cx = got.reduce((s2, q) => s2 + q.x, 0) / got.length, cz = got.reduce((s2, q) => s2 + q.z, 0) / got.length; TERR_AT = { x: cx, z: cz, r: Math.max(...got.map((q) => Math.hypot(q.x - cx, q.z - cz))) + 20, n: got.length }; }
    }
  }
  { // 🌴 بساتين نخل بأسوار طين (30–40 م) وباب بنص كل جهة — ساتر لحد الصدر (1.25 م): منحني تختفي، واگف تشوف وترمي من فوكه
    const ptOK = (x, z) => { const rd = nearRoad(x, z); if (rd && rd.d < rd.hw + 3) return false; const pv = nearPaved(x, z); if (pv && pv.d < pv.hw + 3) return false; const rv = nearRiver(x, z); if (rv && rv.d < rv.w + 3) return false; return preAll(x, z) > 1.2; };
    let n = 0;
    for (let k = 0; k < 500 && n < 7; k++) {
      const a = k * 2.39996, r = Math.sqrt((k % 50) / 50) * (GROVES.r - 40), cx = GROVES.x + Math.cos(a) * r, cz = GROVES.z + Math.sin(a) * r;
      const W2 = 15 + (k % 5) * 1.5, D2 = 13 + (k % 4) * 1.5, rot = (k % 7) * 0.22, c = Math.cos(rot), sn = Math.sin(rot);
      if (!freeOf(cx, cz, Math.hypot(W2, D2) + 4)) continue;
      let ok = true, lo = 1e9, hi = -1e9; const y0 = preAll(cx, cz);
      for (let i = -4; i <= 4 && ok; i++) for (const [u, v] of [[W2, (i / 4) * D2], [-W2, (i / 4) * D2], [(i / 4) * W2, D2], [(i / 4) * W2, -D2]]) { const x = cx + u * c - v * sn, z = cz + u * sn + v * c; if (!ptOK(x, z)) { ok = false; break; } const q = preAll(x, z); lo = Math.min(lo, q); hi = Math.max(hi, q); }
      if (!ok || hi - lo > 1.2 || Math.abs(y0 - (lo + hi) / 2) > 0.7) continue;
      addSite({ kind: 'orchard', x: cx, z: cz, rot, w: 2 * W2, d: 2 * D2, h: 1.25, sag: (hi - lo) / 2 + 0.3 }, false); n++;
    }
  }
  { // ⛽ محطة وقود على طريق معبّد: دكان صغير يندخل، ومظلة على مضختين (سواتر)
    let best = null;
    for (const rd of PAVED) for (let i = 8; i < rd.pts.length - 8; i += 6) { const p0 = rd.pts[i], p1 = rd.pts[i + 1]; if (p0.style !== 'asphalt') continue;
      const tx = p1.x - p0.x, tz = p1.z - p0.z, L = Math.hypot(tx, tz) || 1, nx = -tz / L, nz = tx / L;
      for (const sd of [1, -1]) { const x = p0.x + nx * sd * 20, z = p0.z + nz * sd * 20;
        if (Math.hypot(x - FAJR.x, z - FAJR.z) < 900 || Math.hypot(x - MX, z - MZ) < MTN_R + 120 || coastS(x, z) < 120 || (KHAN_AT && Math.hypot(x - KHAN_AT.x, z - KHAN_AT.z) < 700)) continue;
        if (!freeOf(x, z, 16)) continue; let lo = 1e9, hi = -1e9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = preAll(x + a * 9, z + b * 9); lo = Math.min(lo, q); hi = Math.max(hi, q); }
        if (lo < 2 || hi - lo > 2.5) continue; const score = hi - lo; if (!best || score < best.score) best = { x, z, score, rot: Math.atan2(-nz * sd, -nx * sd), road: rd.name }; } }
    if (best) { const { x, z, rot } = best, c = Math.cos(rot), sn = Math.sin(rot), W = (u, v) => ({ x: x + u * c - v * sn, z: z + u * sn + v * c }); STATION_AT = { x, z, rot, road: best.road };
      FLATS.push({ x: x + 4 * c, z: z + 4 * sn, r: 13, fall: 10, a: preAll(x, z) });
      addSite({ kind: 'station', x, z, rot, w: 7, d: 5.4, h: 3.2 });
      addSite({ kind: 'canopy', ...W(8.5, 0), rot, w: 8, d: 10, h: 4.6 }, false);
      for (const sv of [-1, 1]) { addSite({ kind: 'pump', ...W(8.5, sv * 2), rot, w: 0.6, d: 0.55, h: 1.9 }, false); for (const su of [-1, 1]) addSite({ kind: 'pillar', ...W(8.5 + su * 3.4, sv * 4.3), rot, w: 0.35, d: 0.35, h: 4.6 }, false); } }
  }
  { // 🐪 خان الطريق: أرض مستوية بين 75 و140 م عن طريق، بعيدة عن باقي المناطق، والبوابة صوب الطريق
    const far = [[FAJR, 650], [VILLAGE, VILLAGE.r + 450], [HUTS, 450], [LIGHT, 550], [FORT, 550], [LAKE, LAKE.r + 350], [MARSH, MARSH.r + 300], [PEARL, 550], [SAFARI.center, 650], [VAL, 500], [GROVES, GROVES.r + 250], [WHEAT, WHEAT.r + 200], [PLATEAU, PLATEAU.r + 200], [SHADOWS, SHADOWS.r * 0.95], [OAKS, OAKS.r * 0.95], [GULLS, 500], [FALLS, 450], [{ x: 1900, z: 1900 }, 800], [{ x: 1550, z: -1950 }, 600]];
    const segs = []; for (const rd of roads) for (let i = 1; i < rd.pts.length; i++) segs.push([rd.pts[i - 1], rd.pts[i]]);
    const roadPt = (x, z) => { let best = null, bd = 1e9; for (const [a, b] of segs) { const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2)), px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; best = { x: px, z: pz, d }; } } return best; };
    let best = null;
    for (let x = -HALF + 400; x < HALF - 400; x += 60) for (let z = -HALF + 400; z < HALF - 400; z += 60) {
      if (Math.hypot(x - MX, z - MZ) < MTN_R + 260 || coastS(x, z) < 260) continue;
      if (far.some(([q, r]) => Math.hypot(x - q.x, z - q.z) < r)) continue;
      let lo = 1e9, hi = -1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = preAll(x + i * 28, z + j * 28); lo = Math.min(lo, a); hi = Math.max(hi, a); }
      if (lo < 3 || hi - lo > 7) continue;
      const rp = roadPt(x, z); if (!rp || rp.d < 75 || rp.d > 140) continue;
      const score = hi - lo + Math.abs(rp.d - 95) * 0.04; if (!best || score < best.score) best = { x, z, score, rp };
    }
    if (best) { const { x, z, rp } = best; KHAN_AT = { x, z, rot: Math.atan2(rp.z - z, rp.x - x) }; FLATS.push({ x, z, r: 33, fall: 32, a: preAll(x, z) });
      addSite({ kind: 'khan', x, z, rot: Math.atan2(rp.z - z, rp.x - x), w: 40, d: 40, h: 7.2 });
      addSite({ kind: 'well', x: x + Math.cos(Math.atan2(rp.z - z, rp.x - x) + 0.6) * 30, z: z + Math.sin(Math.atan2(rp.z - z, rp.x - x) + 0.6) * 30, r: 1.1 }, false); }
  }
  { // 🌴 بيوت متفرقة (حسب دراسة البنايات): مزارع بالبساتين والحقول والبرّية — بيت حوش، وأحياناً بيت صغير أو اثنين يمّه. بكل الجزيرة إلا الجبل والغابات والهور
    const away = [...(KHAN_AT ? [[KHAN_AT, 160]] : []), [FAJR, 320], [VILLAGE, VILLAGE.r + 200], [HUTS, 240], [LIGHT, 220], [FORT, 220], [LAKE, LAKE.r + 90], [MARSH, MARSH.r + 60], [PEARL, 200], [SAFARI.center, 380], [VAL, 300]]; // (الوادي محفور بعدين: بلا بيوت بيه)
    const woods = [[SHADOWS, 0.72], [OAKS, 0.72]];
    const slopeOK = (x, z, e) => { const c = preAll(x, z); if (c < 1.6) return false; for (const [dx, dz] of [[e, 0], [-e, 0], [0, e], [0, -e], [e, e], [-e, -e], [e, -e], [-e, e]]) { const q = preAll(x + dx, z + dz); if (q < 1.2 || Math.abs(q - c) > e * 0.16) return false; } return true; };
    const okAt = (x, z, w) => { if (Math.abs(x) > HALF - 140 || Math.abs(z) > HALF - 140 || coastS(x, z) < 90) return false;
      if (Math.hypot(x - MX, z - MZ) < MTN_R + 90) return false;
      for (const [q, r] of away) if (Math.hypot(x - q.x, z - q.z) < r) return false;
      for (const [q, k] of woods) if (Math.hypot(x - q.x, z - q.z) < q.r * k) return false;
      if (SAFARI.fieldK(x, z, 1) > 0.05) return false;
      return freeOf(x, z, w) && slopeOK(x, z, w * 0.75); };
    const farms = [], STEP = 360;
    for (let gx = -HALF + 220; gx < HALF - 150; gx += STEP) for (let gz = -HALF + 220; gz < HALF - 150; gz += STEP) {
      for (let t = 0; t < 6; t++) {
        const x = gx + (R() - 0.5) * STEP * 0.8, z = gz + (R() - 0.5) * STEP * 0.8;
        if (farms.some((f) => Math.hypot(f.x - x, f.z - z) < 250) || !okAt(x, z, 10)) continue;
        const g = (dx, dz) => preAll(x + dx, z + dz), sx = g(5, 0) - g(-5, 0), sz = g(0, 5) - g(0, -5), rot = Math.atan2(-sz, -sx); // البوابة صوب النازل
        addSite({ kind: 'house', x, z, rot, w: 12.8 + R() * 1.2, d: 12 + R() * 1.4, h: 3.2, floors: 1, tint: R(), farm: true }); farms.push({ x, z });
        const extra = R() < 0.35 ? (R() < 0.3 ? 2 : 1) : 0; // بيت صغير يمّه (بيت الفلاح الثاني، أو مخزن)
        for (let k = 0, tries = 0; k < extra && tries < 12; tries++) { const a = rot + (R() < 0.5 ? 1 : -1) * (1.2 + R() * 0.6) + (k ? Math.PI : 0), r = 20 + R() * 8, hx = x + Math.cos(a) * r, hz = z + Math.sin(a) * r;
          if (!okAt(hx, hz, 7)) continue; addSite({ kind: 'house', x: hx, z: hz, rot: rot + Math.round(R() * 2 - 1) * Math.PI / 2, w: 7 + R() * 1.6, d: 8 + R() * 1.4, h: 3, floors: 1, tint: R(), farm: true }); k++; }
        break;
      }
    }
  }
  { // 🏗️ بنايات المناطق (المرحلة 2): شناشيل ودكاكين بكبنك بالفجر، إسطبل وبيت السايس بالهضبة، بيت فلاح وبيادر وسايلو بالحنطة،
    // بيوت صيادين ومخزن شباك وكوخ على ركائز بالشاطئ والبحيرة، منشرة عند الحطّابين، وبرج الصقّار بجبل الصقور
    const fit = (cx, cz, r0, r1, w, d, o = {}) => { const tol = o.tol ?? 1.4, ph = o.ph || 0;
      for (let k = 0; k < 1800; k++) { const a = ph + k * 2.39996, r = r0 + (r1 - r0) * ((k * 0.618034) % 1), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (!freeOf(x, z, Math.hypot(w, d) / 2 + (o.gap ?? 3))) continue; if (o.ok && !o.ok(x, z)) continue;
        const tx = o.tx ?? cx, tz = o.tz ?? cz, rot = Math.atan2(tz - z, tx - x) + (o.away ? Math.PI : 0), c = Math.cos(rot), sn = Math.sin(rot);
        let lo = 1e9, hi = -1e9, wet = false; for (const [u, v] of [[0, 0], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [-w / 2, -d / 2], [w / 2, 0], [-w / 2, 0], [0, d / 2], [0, -d / 2]]) { const px = x + u * c - v * sn, pz = z + u * sn + v * c, q = preAll(px, pz); lo = Math.min(lo, q); hi = Math.max(hi, q); if (water(px, pz, SEA + q + 0.05)) wet = true; }
        if (wet || lo < (o.minA ?? 1.2) || hi - lo > tol) continue;
        return { x, z, rot }; }
      return null; };
    const put = (q, s2) => q ? addSite({ ...s2, x: q.x, z: q.z, rot: q.rot }) : null;
    // 🌅 الفجر: 5 بيوت شناشيل و4 دكاكين حوالين الساحة، وجهها للنافورة
    for (let i = 0; i < 5; i++) put(fit(FAJR.x, FAJR.z, 60, 86, 7, 9, { tol: 1.8, ph: i * 1.3 }), { kind: 'shan', w: 7, d: 9, h: 6.2, tint: i / 5 });
    for (let i = 0; i < 4; i++) put(fit(FAJR.x, FAJR.z, 56, 82, 4, 5, { tol: 1.4, ph: 0.6 + i * 1.1 }), { kind: 'shop', w: 4, d: 5, h: 3, tint: i });
    // 🐎 الهضبة: إسطبل وبيت السايس يمّه
    { const q = put(fit(PLATEAU.x, PLATEAU.z, 30, 200, 14, 7, { tol: 1.6 }), { kind: 'stable', w: 14, d: 7, h: 3 });
      if (q) put(fit(q.x, q.z, 14, 30, 7.5, 6.5, { tol: 1.4 }), { kind: 'house', w: 7.5, d: 6.5, h: 3.2, tint: 0.3, groom: true }); }
    // 🌾 الحنطة: بيت الفلاح (حوش)، سايلو، وبيادر
    { const q = put(fit(WHEAT.x, WHEAT.z, 30, 260, 13, 12.5, { tol: 1.4 }), { kind: 'house', w: 13, d: 12.5, h: 3.2, tint: 0.6, farmer: true });
      if (q) { put(fit(q.x, q.z, 15, 32, 6.4, 6.4, { tol: 1.2 }), { kind: 'ftower', silo: true, r: 3.2, w: 6.4, d: 6.4, h: 12 });
        for (let i = 0; i < 5; i++) put(fit(q.x, q.z, 14, 46, 3.4, 3.4, { tol: 0.9, gap: 2, ph: i }), { kind: 'heap', w: 3.4, d: 3.4, h: 1.8 }); } }
    // 🐚 الشاطئ والبحيرة: بيوت صيادين، مخزن شباك، وكوخ على ركائز
    for (let i = 0; i < 3; i++) put(fit(PEARL.x, PEARL.z, 30, 170, 7.5, 6.5, { tol: 1.4, ph: i * 2 }), { kind: 'house', w: 7.5, d: 6.5, h: 3.2, tint: 0.8, fisher: true });
    put(fit(PEARL.x, PEARL.z, 25, 120, 4, 5, { tol: 1.2, ph: 0.7 }), { kind: 'hut', w: 4, d: 5, h: 2.4, nets: true });
    for (let i = 0; i < 2; i++) put(fit(LAKE.x, LAKE.z, LAKE.r + 18, LAKE.r + 70, 7.5, 6.5, { tol: 1.4, ph: i * 2.5 }), { kind: 'house', w: 7.5, d: 6.5, h: 3.2, tint: 0.8, fisher: true });
    put(fit(LAKE.x, LAKE.z, LAKE.r + 6, LAKE.r + 30, 9.5, 6, { tol: 1.6, ph: 1.0 }), { kind: 'stilt', w: 9.5, d: 6, h: 4.4 });
    // 🪚 الحطّابين: منشرة
    put(fit(HUTS.x, HUTS.z, 36, 75, 9, 6, { tol: 1.4 }), { kind: 'saw', w: 9, d: 6, h: 3.4 });
    // 🦅 جبل الصقور: برج الصقّار (يطل على السفوح)
    put(fit(1900, 1900, 40, 520, 6.4, 6.4, { tol: 2.6, gap: 4, minA: 20 }), { kind: 'ftower', falcon: true, r: 3.2, w: 6.4, d: 6.4, h: 9 });
  }
  // ارتفاع كل تسوية = ارتفاع الأرض بنصها
  for (const p of pads) p.a = preAll(p.x, p.z);
  // 🕳️ السرداب: ~30% من بيوت الحوش (ثابت بالمكان)، الگاع تنحفر تحت غرفة النوم (الفيزياء بس؛ الرسم يبقى مسطّح ويخرم الفتحة)
  for (const st of sites) if (st.kind === 'house' && st.w >= 10 && st.d >= 10 && st.pad) { const h = Math.abs(Math.sin(st.x * 12.9898 + st.z * 78.233) * 43758.5453) % 1; if (h < 0.3) { st.cellar = true; st.pad.pit = cellarRect(st); } }
  { const gp = sites.find((st) => st.kind === 'garage').pad; for (const st of sites) if (st.kind === 'apron' || st.kind === 'fuel') st.pad.a = gp.a; } // الكراج وساحته بمستوى واحد (بلا عتبة للسيارة)
  const _pq = { d: 0, t: 0 };
  function padA(x, z, a, raw) {
    const l = pIdx.at(x, z); if (!l) return a;
    for (const sg of l) {
      const p = sg.a, dx = x - p.x, dz = z - p.z, su = dx * p.c + dz * p.s, sv = -dx * p.s + dz * p.c, u = Math.abs(su), v = Math.abs(sv);
      const e = Math.max(u - p.hw, v - p.hd, 0); if (e < 4) a = lerp(p.a, a, smooth(0, 4, e));
      if (!raw && p.pit && e === 0 && Math.abs(su - p.pit.u) < p.pit.hw && Math.abs(sv - p.pit.v) < p.pit.hd) return p.a - p.pit.depth; // 🕳️ گاع السرداب
    }
    return a;
  }

  // ================================================================ الارتفاع النهائي (y بالعالم)
  function A(x, z, raw) { return padA(x, z, pavedA(x, z, waterA(x, z, riverA(x, z, roadA(x, z, siteA(x, z, baseA(x, z) + scarpA(x, z)))))), raw); }
  const H = (x, z) => SEA + A(x, z), Hraw = (x, z) => SEA + A(x, z, true); // Hraw: بلا حفرة السرداب (للرسم)

  /** الماي بهالمكان: بحر، بحيرة، هور، نهر (y = مستوى السطح بالعالم) */
  function water(x, z, y) {
    for (const L of LAKES) { const d = Math.hypot(x - L.x, z - L.z); if (d < L.r * 1.3 + 30 && y < SEA + L.lv + 0.2) return { kind: 'lake', level: SEA + L.lv }; } // نفس سطح الماي المرسوم بالضبط (وين ما الأرض أوطى منه = ماي)
    if (Math.hypot(x - MARSH.x, z - MARSH.z) < MARSH.r && y < SEA + MARSH_LV + 0.15) return { kind: 'marsh', level: SEA + MARSH_LV };
    const q = nearRiver(x, z); if (q && q.d < q.w + 0.75 && y < SEA + q.lv + 0.25) return { kind: 'river', level: SEA + q.lv, dx: q.dx, dz: q.dz }; // نفس عرض شريط الماي المرسوم
    if (y < SEA + 0.1) return { kind: 'sea', level: SEA };
    return null;
  }

  // ================================================================ الغطاء النباتي: كثافة ونوع حسب المكان (القرار بالجغرافيا)
  const ZONEW = (z0, x, z) => smooth(z0.r, z0.r * 0.6, Math.hypot(x - z0.x, z - z0.z));
  /** يرجّع { t: احتمال شجرة، pine/oak/palm/olive أوزان، b: احتمال شجيرة، rock، reed } */
  let zmap = null; const zoneById = (id) => { if (!zmap) zmap = Object.fromEntries(ZONES.map((q) => [q.id, q])); return zmap[id]; };
  function flora(x, z, a, s, sl) {
    const o = { t: 0, pine: 0, oak: 0, palm: 0, olive: 0, b: 0.04, rock: 0, reed: 0 }; for (const id of SPECIES_IDS) o[id] = 0;
    if (a < 0.35) { if (Math.hypot(x - MARSH.x, z - MARSH.z) < MARSH.r && a > -0.6) o.reed = 0.75; return o; }
    const patch = fbm(x * 0.0032 + 5, z * 0.0032 - 3), forest = smooth(0.44, 0.62, patch);
    const hi = smooth(90, 200, a);
    o.t = forest * lerp(0.55, 0.75, hi) + 0.03;
    o.pine = 0.25 + hi * 0.7; o.oak = 1 - o.pine;
    if (a < 25) { o.olive = 0.3; o.palm = smooth(25, 6, a) * 0.6; o.t *= 0.6; }
    const sh = ZONEW(SHADOWS, x, z); if (sh > 0) { o.t = lerp(o.t, 0.9, sh); o.pine = lerp(o.pine, 0.85, sh); o.oak = 1 - o.pine; o.palm = o.olive = 0; }
    const ok = ZONEW(OAKS, x, z); if (ok > 0) { o.t = lerp(o.t, 0.82, ok); o.oak = lerp(o.oak, 0.95, ok); o.pine = 1 - o.oak; o.palm *= 1 - ok; o.olive *= 1 - ok; }
    const gr = ZONEW(GROVES, x, z); if (gr > 0) { o.t = lerp(o.t, 0.8, gr); o.palm = lerp(o.palm, 1, gr); o.pine *= 1 - gr; o.oak *= 1 - gr; o.olive *= 1 - gr; }
    const wh = ZONEW(WHEAT, x, z); if (wh > 0) { o.t *= 1 - wh * 0.97; o.b *= 1 - wh; }
    const vi = ZONEW(VILLAGE, x, z); if (vi > 0) { o.t = lerp(o.t, 0.14, vi); o.olive = lerp(o.olive, 0.6, vi); o.palm = lerp(o.palm, 0.4, vi); o.pine *= 1 - vi; o.oak *= 1 - vi; }
    const hl = smooth(HILLS.r, HILLS.r * 0.5, Math.hypot(x - HILLS.x, z - HILLS.z)); if (hl > 0) { o.t *= 1 - hl * 0.8; o.b = lerp(o.b, 0.3, hl); }
    const pd = Math.hypot(x - PLATEAU.x, z - PLATEAU.z); if (pd < PLATEAU.r) { o.t = 0.05; o.oak = 1; o.pine = 0; }
    // 🍒🍊🌺 بساتين الأنواع الجديدة (من trees.js): بقع بستان بمناطقها، وشجرات متفرّقة بالبرّية الواطية
    if (a < 160) { const orch = smooth(0.38, 0.6, fbm(x * 0.006 - 11, z * 0.006 + 7)); let K = 0;
      for (const id of SPECIES_IDS) { const sp = SPECIES[id]; let k = sp.wild * smooth(160, 40, a); for (const zid in sp.zones) { const Z = zoneById(zid); if (Z) k = Math.max(k, ZONEW(Z, x, z) * sp.zones[zid] * orch * 2.4); } k *= TREE_DENSITY; if (k > 0) { o[id] = k * 6; K = Math.max(K, k); } }
      if (K > 0) { o.t = Math.max(o.t, Math.min(0.5, K * 1.3)); } }
    if (s < 110 && a < 5) { o.t = 0.05; o.palm = 1; o.oak = o.pine = o.olive = 0; o.b = 0.03; }
    if (a > 330) o.t *= 0.5;
    { // ⛰️ جبل الهيبة: أحزمة نبات حسب الارتفاع (مثل جبال زاگروس): بلوط مفتوح تحت، صنوبر بالنص، مرج جبلي فوك 720 م، وصخر بالقمة
      const mr = Math.hypot(x - MX, z - MZ);
      if (mr < MTN_R) {
        const k = smooth(MTN_R, MTN_R - 220, mr), pat = smooth(0.34, 0.58, fbm(x * 0.0045 + 13, z * 0.0045 - 5));
        const oakK = smooth(520, 360, a), pineK = smooth(300, 470, a) * smooth(820, 680, a);
        o.t = lerp(o.t, (0.22 + 0.62 * pat) * smooth(835, 700, a), k);
        o.oak = lerp(o.oak, oakK, k); o.pine = lerp(o.pine, pineK + 0.15, k); o.olive *= 1 - k; o.palm *= 1 - k;
        if ('cherry' in o) o.cherry = lerp(o.cherry, 0.16 * smooth(650, 470, a) * smooth(230, 330, a), k); // كرز بري
        if ('pomegranate' in o) o.pomegranate = lerp(o.pomegranate, 0.1 * smooth(430, 300, a), k); // رمان بري بالوديان الواطية
        if ('orange' in o) o.orange *= 1 - k;
        if ('chenar' in o) o.chenar = lerp(o.chenar, 0.09 * smooth(360, 240, a), k);
        o.b = lerp(o.b, 0.07 + 0.05 * smooth(650, 780, a), k); o.rock = lerp(o.rock, 0.03 + smooth(700, 860, a) * 0.14, k);
      }
    }
    if (sl > 0.75) { o.t *= 0.4; o.rock = smooth(0.75, 1.1, sl) * 0.35; }
    o.rock += 0.006;
    const q = nearRoad(x, z); if (q && q.d < q.hw + (q.road.paved ? 5 : 2.2)) o.t = o.b = o.rock = 0; // الطريق المعبّد إله كتف نظيف
    const fk = SAFARI.fieldK(x, z, s); if (fk > 0.1) { o.t = 0; o.rock = 0; o.b = 0.025 * (1 - fk); o.pine = o.oak = o.olive = 0; } // كثبان: بس شويّة حشيش رملي
    const rv = nearRiver(x, z); if (rv && rv.d < rv.w + 1.5) { o.t = o.rock = 0; if (rv.d > rv.w - 0.5) o.reed = 0.3; }
    else if (rv && rv.d < rv.w + 26 && 'chenar' in o) { const kc = smooth(rv.w + 26, rv.w + 6, rv.d); o.chenar = Math.max(o.chenar, 0.55 * kc); o.t = Math.max(o.t, 0.3 * kc); } // 🍁 الچنار يحب ضفاف الأنهار
    return o;
  }
  /** هل المكان محجوز لبناية أو ساحة (بلا شجر) */
  function reserved(x, z) {
    if (Math.hypot(x - FAJR.x, z - FAJR.z) < 62) return true;
    if (Math.hypot(x - MX, z - MZ) < (M.RP || 22) + 6) return true; // ساحة القمة
    if (M.plaza && Math.hypot(x - M.plaza.x, z - M.plaza.z) < M.plaza.r + 3) return true; // ساحة الچنار (شجرها محطوط باليد)
    { const q = SAFARI.nearTrack(x, z); if (q && q.d < SAFARI.hw + 3.5) return true; } // مسار السفاري وأعلامه
    { const pk = SAFARI.park, dx = x - pk.x, dz = z - pk.z, c = Math.cos(pk.rot), sn = Math.sin(pk.rot); if (Math.abs(dx * c + dz * sn) < pk.w / 2 + 4 && Math.abs(-dx * sn + dz * c) < pk.d / 2 + 4) return true; }
    if (GARAGE && Math.hypot(x - GARAGE.x - GARAGE.fx * 6, z - GARAGE.z - GARAGE.fz * 6) < 17) return true; // فسحة الكراج
    for (const r of rest) if (Math.hypot(x - r.fx, z - r.fz) < 7) return true; // حوالين نار الاستراحة
    if (TASKS && taskNear(x, z, 4.5)) return true; // فسحة حوالين أغراض الطلبات
    if (Math.hypot(x - HUTS.x, z - HUTS.z) < HUTS.r - 8) return true;
    if (Math.hypot(x - FORT.x, z - FORT.z) < 26) return true;
    if (Math.hypot(x - LIGHT.x, z - LIGHT.z) < 30) return true;
    const l = pIdx.at(x, z); if (l) for (const sg of l) { const p = sg.a, dx = x - p.x, dz = z - p.z; if (Math.abs(dx * p.c + dz * p.s) < p.hw + 2.5 && Math.abs(-dx * p.s + dz * p.c) < p.hd + 2.5) return true; }
    for (const s of sites) if ((s.kind === 'fountain' || s.kind === 'ftower') && Math.hypot(x - s.x, z - s.z) < (s.r || 2) + 2) return true;
    return false;
  }

  // ================================================================ المناطق وأسماؤها (كل منطقة إلها استراحة 🔥)
  const ZONES = [
    { id: 'summit', name: 'قمة الهيبة', icon: '🏔️', x: MX, z: MZ, r: (M.RP || 22) + 40, sub: '880 م فوك البحر' },
    ...(M.plaza ? [{ id: 'chenar', name: 'ساحة الچنار', icon: '🌳', x: M.plaza.x, z: M.plaza.z, r: M.plaza.r + 45, sub: 'چايخانة تحت ضلال الچنار' }] : []),
    { id: 'mount', name: 'جبل الهيبة', icon: '⛰️', x: MX, z: MZ, r: 1300, sub: 'قلب الجزيرة' },
    { id: 'fajr', name: 'ساحة الفجر', icon: '🌅', x: FAJR.x, z: FAJR.z, r: 110, sub: 'سوق وچايخانة يم الخليج' },
    { id: 'bay', name: 'خليج الفجر', icon: '⛵', x: shBay.x + 200, z: shBay.z, r: 520 },
    { id: 'groves', name: 'بساتين الرطب', icon: '🌴', x: GROVES.x, z: GROVES.z, r: GROVES.r },
    { id: 'village', name: 'قرية الطين', icon: '🏘️', x: VILLAGE.x, z: VILLAGE.z, r: VILLAGE.r + 30 },
    { id: 'light', name: 'منارة الصيادين', icon: '🗼', x: LIGHT.x, z: LIGHT.z, r: 200 },
    { id: 'kohl', name: 'جبل الكحل', icon: '🗻', x: 1550, z: -1950, r: 560 },
    { id: 'lake', name: 'بحيرة القمر', icon: '🌙', x: LAKE.x, z: LAKE.z, r: LAKE.r + 140 },
    { id: 'huts', name: 'أكواخ الحطّابين', icon: '🪓', x: HUTS.x, z: HUTS.z, r: 120 },
    { id: 'shadows', name: 'غابة الظلال', icon: '🌲', x: SHADOWS.x, z: SHADOWS.z, r: SHADOWS.r },
    { id: 'marsh', name: 'هور العنبر', icon: '🛶', x: MARSH.x, z: MARSH.z, r: MARSH.r },
    { id: 'mudhif', name: 'مضيف القصب', icon: '🛖', x: MARSH.x + 40, z: MARSH.z + 120, r: 60 },
    { id: 'wheat', name: 'سهل السنابل', icon: '🌾', x: WHEAT.x, z: WHEAT.z, r: WHEAT.r },
    { id: 'fort', name: 'أطلال الحصن', icon: '🏰', x: FORT.x, z: FORT.z, r: 260 },
    { id: 'oaks', name: 'غابة البلوط', icon: '🌳', x: OAKS.x, z: OAKS.z, r: OAKS.r },
    { id: 'pearl', name: 'شاطئ اللؤلؤ', icon: '🐚', x: PEARL.x, z: PEARL.z, r: 420 },
    { id: 'safari', name: 'سفاري اللؤلؤ', icon: '🏁', x: SAFARI.center.x, z: SAFARI.center.z, r: 300, sub: 'كثبان وقفزات ومسار ~1 كم' },
    { id: 'thyme', name: 'تلال الزعتر', icon: '🌿', x: HILLS.x, z: HILLS.z, r: HILLS.r },
    { id: 'plateau', name: 'هضبة الخيّالة', icon: '🐎', x: PLATEAU.x, z: PLATEAU.z, r: PLATEAU.r + 40 },
    { id: 'birds', name: 'جزيرة الطيور', icon: '🕊️', x: ISLET.x, z: ISLET.z, r: ISLET.r + 80 },
    { id: 'gulls', name: 'جرف النوارس', icon: '🪶', x: GULLS.x, z: GULLS.z, r: 380 },
    { id: 'falls', name: 'شلال المرايا', icon: '💦', x: FALLS.x, z: FALLS.z, r: 130 },
    { id: 'falcons', name: 'جبل الصقور', icon: '🦅', x: 1900, z: 1900, r: 760 },
    { id: 'valley', name: 'وادي الغزلان', icon: '🦌', x: VAL.x, z: VAL.z, r: VAL.r },
    ...(TERR_AT ? [{ id: 'terraces', name: 'قرية المدرّجات', icon: '🪨', x: TERR_AT.x, z: TERR_AT.z, r: TERR_AT.r, sub: 'بيوت حجر مدرّجة: سطح كل بيت ساحة للي فوكه' }] : []),
    ...(STATION_AT ? [{ id: 'station', name: 'محطة الوقود', icon: '⛽', x: STATION_AT.x, z: STATION_AT.z, r: 45, sub: STATION_AT.road }] : []),
    ...(KHAN_AT ? [{ id: 'khan', name: 'خان الطريق', icon: '🐪', x: KHAN_AT.x, z: KHAN_AT.z, r: 110, sub: 'خان قوافل بطابقين حوالين حوش' }] : []),
  ];
  ZONES.sort((a, b) => a.r - b.r);
  function zoneAt(x, z) {
    for (const zz of ZONES) {
      const d = Math.hypot(x - zz.x, z - zz.z);
      if (zz.ring ? d < zz.r && d > zz.ring : d < zz.r) return zz;
    }
    const q = nearRiver(x, z); if (q && q.d < q.w + 30) return { id: q.river.id, name: q.river.name, icon: '💧', river: true };
    if (coastS(x, z) < 0) return { id: 'sea', name: 'البحر', icon: '🌊' };
    if (coastS(x, z) < 160) return { id: 'coast', name: 'الساحل', icon: '🏖️' };
    return { id: 'wild', name: 'البرّية', icon: '🍃' };
  }
  // نقاط الاستراحة (نار مخيّم) بكل منطقة: بمكان مفتوح يم الطريق
  const REST_AT = { fajr: [FAJR.x - 22, FAJR.z - 16], village: [VILLAGE.x + 14, VILLAGE.z + 10], light: [LIGHT.x - 24, LIGHT.z - 12], lake: [LAKE.x + 290, LAKE.z + 60], huts: [HUTS.x - 6, HUTS.z + 8], mudhif: [MARSH.x + 40, MARSH.z + 146], wheat: [WHEAT.x + 10, WHEAT.z + 14], fort: [FORT.x + 26, FORT.z + 4], oaks: [-1600, -238], pearl: [PEARL.x + 40, PEARL.z + 10], thyme: [-1300, 1712], plateau: [PLATEAU.x + 10, PLATEAU.z], birds: [ISLET.x, ISLET.z], gulls: [GULLS.x - 40, GULLS.z - 30], falls: [FALLS.x - 30, FALLS.z - 20], falcons: [1650, 1460], kohl: [1300, -1500], groves: [GROVES.x, GROVES.z + 14], ...(KHAN_AT ? { khan: [KHAN_AT.x + Math.cos(KHAN_AT.rot + 0.5) * 34, KHAN_AT.z + Math.sin(KHAN_AT.rot + 0.5) * 34] } : {}) };
  const rest = [];
  for (const zz of ZONES) { const p = REST_AT[zz.id]; if (!p) continue; const face = Math.atan2(MZ - p[1], MX - p[0]); rest.push({ id: 'z_' + zz.id, x: p[0] - Math.cos(face) * 3.4, z: p[1] - Math.sin(face) * 3.4, fx: p[0], fz: p[1], name: zz.name, icon: zz.icon, face, flag: false, fire: true }); } // تصحى يم النار وإنت تباوع للجبل
  rest.sort((a, b) => (b.id === 'z_fajr') - (a.id === 'z_fajr')); // ساحة الفجر أول وحدة (البداية)
  { const f = rest[0]; Object.assign(f, { x: FAJR.x + 18.5, z: FAJR.z, face: 0, start: true }); } // تبدي بنص الساحة قبال لوحة الطلبات، والجبل وراك

  // ================================================================ 📜 طلبات أبو جاسم: كل غرض بمنطقته (أماكن ثابتة بأرض تنمشي)
  const TR = rng((def.seed || 7) * 31 + 5), TAU2 = Math.PI * 2;
  const slopeAt = (x, z) => Math.hypot(A(x + 1, z) - A(x - 1, z), A(x, z + 1) - A(x, z - 1)) / 2;
  const landOK = (x, z) => { const a = A(x, z); if (a < 0.6 || coastS(x, z) < 12) return false; if (water(x, z, SEA + a + 0.05)) return false; const q = nearRoad(x, z); if (q && q.d < q.hw + 3) return false; const rv = nearRiver(x, z); if (rv && rv.d < rv.w + 6) return false; return !sites.some((st) => Math.hypot(st.x - x, st.z - z) < 12); };
  function spots(cx, cz, rad, n, gap, ok) { const out = []; for (let k = 0; k < 6000 && out.length < n; k++) { const a = TR() * TAU2, r = Math.sqrt(TR()) * rad, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (!ok(x, z) || out.some((q) => Math.hypot(q.x - x, q.z - z) < gap)) continue; out.push({ x, z }); } return out; }
  function peakTop(p) { let b = { x: p.x, z: p.z, a: -1e9 }; for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) { const x = p.x + i * 6, z = p.z + j * 6, a = A(x, z); if (a > b.a) b = { x, z, a }; } return { x: b.x, z: b.z }; }
  const THYME = { x: -1650, z: 1560 };
  const TASKS = []; // (طلبات القصة انشالت: اللعبة بس عقد اليوم)
  for (const t of TASKS) for (const it of t.items) it.y = H(it.x, it.z);
  const taskNear = (x, z, r) => TASKS.some((t) => t.items.some((it) => Math.hypot(x - it.x, z - it.z) < r));
  const gs = sites.find((st) => st.kind === 'garage'), ap = sites.find((st) => st.kind === 'apron');
  const GARAGE = { x: gs.x, z: gs.z, rot: gs.rot, w: gs.w, d: gs.d, fx: Math.cos(gs.rot), fz: Math.sin(gs.rot), apron: { x: ap.x, z: ap.z, rot: ap.rot, w: ap.w, d: ap.d }, car: { x: gs.x - Math.cos(gs.rot) * 0.6, z: gs.z - Math.sin(gs.rot) * 0.6, yaw: gs.rot } };
  /** أرضية كونكريت (الكراج وساحته) */
  const paved = (x, z) => [gs, ap].some((q) => { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.rot), sn = Math.sin(q.rot); return Math.abs(dx * c + dz * sn) < q.w / 2 + 0.3 && Math.abs(-dx * sn + dz * c) < q.d / 2 + 0.3; });

  const BEASTS = [ // حيوانات برية بمناطقها: ذيابة بغابة الظلال، وخنازير بغابة البلوط وتلال الزعتر
    ...[[300, -1300], [650, -1050], [180, -1720]].map(([x, z]) => ({ kind: 'wolf', x, z })),
    ...[[-1600, -420], [-1900, -120], [-1480, -720], [-1900, 1300], [-2250, 1620]].map(([x, z]) => ({ kind: 'boar', x, z })),
  ];
  return {
    areas: { HILLS, WHEAT, SHADOWS, OAKS, GROVES, VILLAGE, THYME, MARSH, LAKE }, // 🌿 للحشيش والزهور
    SEA, HALF, SHOULDER, beasts: BEASTS, H, Hraw, A, baseA, coastS, Rc, rivers, falls, lakes: LAKES, marsh: { ...MARSH, lv: MARSH_LV }, roads, sites, zones: ZONES, zoneAt, rest,
    safari: SAFARI, pavedCarve: pavedA, pavedRoads: PAVED, bridges: BRIDGES, culverts: CULVERTS, signs: SIGNS, welcome: WELCOME, nearPaved, nearDirt, inBridge, nearRoad, nearRiver, water, flora, reserved, tasks: TASKS, garage: GARAGE, paved, peaks: PEAKS, plateau: PLATEAU, islet: ISLET, fajr: FAJR, shBay, valley: VAL, scarp: SCARP, fallsAt: FALLS,
  };
}
