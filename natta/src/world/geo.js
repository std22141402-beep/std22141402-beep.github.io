// 🌍 نطّة — جغرافيا العالم المفتوح: الأرض، الطرق، الجسور، الحجار، العوائق، الماي، ونقاط الاستراحة.
// بدون رسم وبدون DOM: نفس الملف يشتغل بالمتصفح وبالسيرفر (للأونلاين بالمستقبل).
// العالم يتبنى من «تعريف خريطة» (mapdef): كل جبل أو وادي «معلم» بمكانه، فتضيف معالم جديدة بدون ما تغيّر المحرك.
import { Vector3, CatmullRomCurve3 } from 'three';
import { TAU, clamp, lerp, smooth, rng, hash2, vnoise, fbm, angDiff } from '../lib3d.js';
import { buildIsland, NATTA_ISLAND } from './island.js';
import { SPECIES, SPECIES_IDS } from './trees.js';

const D2R = Math.PI / 180;
const gk = (cx, cz) => cx * 100003 + cz;

/** شبكة مكانية بسيطة (خلايا مربعة) حتى البحث عن القريب يكون سريع */
function makeGrid(cell) {
  const m = new Map();
  return {
    cell,
    add(o, x = o.x, z = o.z) { const k = gk(Math.floor(x / cell), Math.floor(z / cell)); let l = m.get(k); if (!l) { l = []; m.set(k, l); } l.push(o); },
    remove(o, x = o.x, z = o.z) { const l = m.get(gk(Math.floor(x / cell), Math.floor(z / cell))); if (l) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } },
    addArea(o, x0, z0, x1, z1) { for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) { const k = gk(i, j); let l = m.get(k); if (!l) { l = []; m.set(k, l); } l.push(o); } },
    each(x, z, reach, f) { const cx = Math.floor(x / cell), cz = Math.floor(z / cell); for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) { const l = m.get(gk(cx + i, cz + j)); if (l) for (const o of l) if (f(o) === true) return true; } return false; },
  };
}

// ======================================================================= ⛰️ معلم: جبل الغابة
function buildMountain(def, R) {
  const MX = def.x || 0, MZ = def.z || 0;
  // ⛰️ الجبل مكبّر ×S بالعرض والطول (نفس انحدار الدروب)، وساحة القمة أوسع بكثير (RP)
  const S = def.scale || 1.8, B0 = -14, Y = (y) => B0 + S * (y - B0);
  const RP = 27, HS = Y(95), DECK_A = 0; // نص قطر ساحة القمة (~2300 م²) وارتفاعها، والإطلالة باتجاه الوادي (+x)
  const RP0 = RP / S;
  const P2 = (r, a) => [MX + Math.cos(a * D2R) * r, MZ + Math.sin(a * D2R) * r];
  const rad = (x, z) => Math.hypot(x - MX, z - MZ), ang = (x, z) => Math.atan2(z - MZ, x - MX);
  function prof(r) { // كتف تحتاني، مصطبة غابة (72–120 م ×S)، ومخروط فوكاني لحد القمة
    const u = r / S;
    if (r <= RP + 1) return HS;
    const up = 40 + 55 * Math.pow(1 - clamp((u - RP0 - 0.6) / (72 - RP0 - 0.6), 0, 1), 1.12);
    const ter = 36 + 4 * (1 - clamp((u - 72) / 48, 0, 1));
    const low = 36 * Math.pow(1 - clamp((u - 120) / 60, 0, 1), 1.25) - smooth(180, 230, u) * 14;
    return Y(lerp(lerp(up, ter, smooth(68, 76, u)), low, smooth(116, 124, u)));
  }
  const gullies = [
    { a: 118.5 * D2R, r0: 108 * S, r1: 190 * S, w: 7.5 * S, depth: 17 * S }, // وادي الجسر الأول (عميق: الوكعة منه خطرة)
    { a: 101 * D2R, r0: 22 * S, r1: 64 * S, w: 6 * S, depth: 15 * S }, // وادي الجسر الثاني
    { a: 58 * D2R, r0: 26 * S, r1: 72 * S, w: 4.5 * S, depth: 1.6, water: true }, // الساقية
  ];
  const Hbase = (x, z) => {
    const r = rad(x, z), u = r / S, lx = (x - MX) / S + MX, lz = (z - MZ) / S + MZ;
    let h = prof(r) + (fbm(lx * 0.028 + 5, lz * 0.028) - 0.5) * 9 * S * smooth(RP + 6, RP + 26, r) * (1 - smooth(200, 260, u) * 0.5) - 3 * smooth(RP + 0.5, RP + 6, r); // الساحة تبرز فوك الراس مثل منصة
    // حزامين صخر حوالين المخروط: الطريق بس يعبرهم (حتى الطلعة يبقى إلها معنى ويه الحرية)
    h += 5 * S * smooth(49.5, 47.6, u) * smooth(28, 42, u);
    h += 4 * S * smooth(27.2, 25.3, u) * smooth(15.5, 21, u);
    return h;
  };
  const Hnat = (x, z) => {
    const r = rad(x, z);
    let h = Hbase(x, z);
    for (const g of gullies) {
      if (r <= g.r0 || r >= g.r1) continue;
      const lat = Math.abs(angDiff(g.a, ang(x, z))) * r;
      if (lat < g.w) h -= g.depth * smooth(g.w, g.w * 0.25, lat) * smooth(g.r0, g.r0 + 4, r) * smooth(g.r1, g.r1 - 4, r);
    }
    return h;
  };
  // ---------------- شبكة الطرق: نقاط كل 0.8 م بالضبط، بيها الارتفاع ونص العرض والنوع
  const segs = [];
  function addPath(way, opts = {}) {
    const pts = way.map(([r, a]) => { const [x, z] = P2(r, a); return new Vector3(x, 0, z); });
    const curve = new CatmullRomCurve3(pts, false, 'centripetal');
    const L = curve.getLength(), n = Math.max(2, Math.ceil(L / 0.8)), out = [];
    for (let k = 0; k <= n; k++) { const t = curve.getUtoTmapping(k / n), p = curve.getPoint(t); out.push([p.x, p.z, Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)))]); }
    const seg = { id: segs.length, kind: opts.kind || 'trail', pts: out.map(([x, z, wi]) => ({ x, z, wi, y: 0, hw: opts.hw || 1.35, kind: (opts.kinds && opts.kinds[wi]) || opts.kind || 'trail' })) };
    const raw = seg.pts.map((p) => Hbase(p.x, p.z));
    seg.pts.forEach((p, i) => { let s = 0, c = 0; for (let k = -22; k <= 22; k++) { s += raw[clamp(i + k, 0, raw.length - 1)]; c++; } p.y = s / c; });
    if (opts.y0 != null || opts.y1 != null) {
      const m = seg.pts.length - 1, a = opts.y0 != null ? opts.y0 - seg.pts[0].y : 0, b = opts.y1 != null ? opts.y1 - seg.pts[m].y : 0;
      seg.pts.forEach((p, i) => { p.y += lerp(a, b, i / (m || 1)); });
    }
    for (const p of seg.pts) if (p.kind === 'ledge') p.hw = 0.72; else if (p.kind === 'bridge') p.hw = 0.62; else if (p.kind === 'stones') p.hw = 0.6;
    segs.push(seg); return seg;
  }
  const sc = (w) => w.map(([r, a]) => [r * S, a]);
  const A = addPath(sc([[166, 12], [160, 40], [153, 68], [146, 94], [142.5, 114.6], [140, 122.4], [134, 146], [127, 172], [121, 194], [117, 206]]), { kinds: { 4: 'bridge' } });
  // غابة المتاهة: شبكة 4×7، متاهة ثابتة (ممر صح وطرق مسدودة وحلقتين)
  const MR = [110, 98, 86, 74].map((r) => r * S), MA = [212, 224, 236, 248, 260, 272, 284];
  const cellP = (i, j) => P2(MR[i], MA[j]);
  const cellY = (i, j) => { const [x, z] = cellP(i, j); let s = 0; for (let k = 0; k < 9; k++) s += Hbase(x + Math.cos(k) * 4, z + Math.sin(k) * 4); return s / 9; };
  const mazeEdges = [], seen = new Set(), mr = rng(77), key = (i, j) => i * 10 + j;
  (function dfs(i, j) {
    seen.add(key(i, j));
    const nb = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && a < 4 && b >= 0 && b < 7 && !seen.has(key(a, b)));
    for (let k = nb.length - 1; k > 0; k--) { const q = Math.floor(mr() * (k + 1)); [nb[k], nb[q]] = [nb[q], nb[k]]; }
    for (const [a, b] of nb) if (!seen.has(key(a, b))) { mazeEdges.push([[i, j], [a, b]]); dfs(a, b); }
  })(0, 0);
  mazeEdges.push([[1, 2], [1, 3]], [[2, 4], [3, 4]]);
  const uniq = new Map(); for (const e of mazeEdges) { const k1 = key(...e[0]) * 100 + key(...e[1]), k2 = key(...e[1]) * 100 + key(...e[0]); if (!uniq.has(k1) && !uniq.has(k2)) uniq.set(k1, e); }
  const MAZ = [], mazeDeg = new Map();
  for (const [[i, j], [a, b]] of uniq.values()) {
    const [x0, z0] = cellP(i, j), [x1, z1] = cellP(a, b), mx = (x0 + x1) / 2 + (mr() - 0.5) * 3, mz = (z0 + z1) / 2 + (mr() - 0.5) * 3;
    const toRA = (x, z) => [rad(x, z), ((ang(x, z) / D2R) + 360) % 360];
    const s = addPath([toRA(x0, z0), toRA(mx, mz), toRA(x1, z1)], { kind: 'maze', hw: 1.25, y0: cellY(i, j), y1: cellY(a, b) });
    s.cells = [[i, j], [a, b]]; MAZ.push(s);
    for (const c of s.cells) mazeDeg.set(key(...c), (mazeDeg.get(key(...c)) || 0) + 1);
  }
  const entrySeg = addPath([[117 * S, 206], [113 * S, 209], [MR[0], MA[0]]], { kind: 'maze', hw: 1.3, y0: A.pts[A.pts.length - 1].y, y1: cellY(0, 0) });
  const exitSeg = addPath([[MR[3], MA[6]], [70 * S, 287], [66 * S, 292]], { kind: 'maze', hw: 1.3, y0: cellY(3, 6) });
  const Cw = [[66, 292], [62, 306], [58, 334], [54, 308], [50, 336], [46, 309], [43, 330], [41, 344], [40, 0], [39.3, 16], [38.6, 30], [37.5, 42], [36.6, 53], [35.8, 63], [34.4, 75], [32.4, 86], [31.2, 92], [29.6, 110.5], [27.4, 122], [24, 138], [20, 154]].map(([r, a]) => [r * S, a]).concat([[RP + 0.4, 168]]);
  const C2 = addPath(Cw, { y0: exitSeg.pts[exitSeg.pts.length - 1].y, kinds: { 7: 'ledge', 8: 'ledge', 9: 'ledge', 12: 'stones', 16: 'bridge' } });
  { // آخر الطريق يوصل بالضبط لمستوى الساحة، والشديد يصير درج حجر
    const P = C2.pts; let d = 0;
    for (let k = P.length - 1; k >= 0; k--) { if (k < P.length - 1) d += Math.hypot(P[k + 1].x - P[k].x, P[k + 1].z - P[k].z); P[k].y = Math.max(P[k].y, HS - d * 0.42); if (d > 60 * S) break; }
    P[P.length - 1].y = HS;
    for (let k = Math.max(1, P.length - 80); k < P.length; k++) { const g = (P[k].y - P[k - 1].y) / (Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z) || 1); if (g > 0.24 && P[k].kind === 'trail') { P[k].kind = 'stairs'; P[k].hw = 1.25; } }
  }
  // الجسور: خط مستقيم بين الطرفين + ترخية، وألواح ناقصة متباعدة
  const bridges = [];
  for (const seg of [A, C2]) {
    let i = 0;
    while (i < seg.pts.length) {
      if (seg.pts[i].kind !== 'bridge') { i++; continue; }
      let j = i; while (j + 1 < seg.pts.length && seg.pts[j + 1].kind === 'bridge') j++;
      const a = seg.pts[Math.max(0, i - 1)], b = seg.pts[Math.min(seg.pts.length - 1, j + 1)], n = j - i + 1;
      const gaps = n > 10 ? [Math.floor(n * 0.3), Math.floor(n * 0.7)] : [Math.floor(n / 2)];
      for (let k = i; k <= j; k++) { const t = (k - i + 1) / (n + 1), p = seg.pts[k]; p.y = lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * 0.7; p.gap = gaps.includes(k - i); }
      bridges.push({ seg, i, j, a, b }); i = j + 1;
    }
  }
  const stones = [];
  for (let k = 0; k < C2.pts.length; k++) {
    const p = C2.pts[k]; if (p.kind !== 'stones') continue;
    if (!stones.length || Math.hypot(p.x - stones[stones.length - 1].x, p.z - stones[stones.length - 1].z) > 2.25) {
      const q = C2.pts[Math.min(k + 1, C2.pts.length - 1)], off = (R() - 0.5) * 0.5, nx = -(q.z - p.z), nz = q.x - p.x, l = Math.hypot(nx, nz) || 1;
      stones.push({ x: p.x + (nx / l) * off, z: p.z + (nz / l) * off, y: p.y + 0.05, r: 0.72 });
    }
  }
  const ALL = []; for (const s of segs) s.pts.forEach((p, k) => { p.seg = s; p.k = k; ALL.push(p); });
  const tgrid = makeGrid(4); for (const p of ALL) tgrid.add(p);
  /** أقرب نقطة طريق، ويفضّل نفس المستوى (حتى ما يخلط بين لفّات الزكزاك) */
  function nearest(x, z, yRef, reach = 1) {
    let best = null, bd = Infinity;
    tgrid.each(x, z, reach, (p) => { const d2 = (p.x - x) ** 2 + (p.z - z) ** 2 + (yRef != null ? Math.max(0, Math.abs(p.y - yRef) - 1.2) ** 2 * 9 : 0); if (d2 < bd) { bd = d2; best = p; } });
    if (!best) return null;
    const s = best.seg.pts, q = s[Math.min(best.k + 1, s.length - 1)], o = s[Math.max(best.k - 1, 0)];
    let d = Math.hypot(x - best.x, z - best.z), y = best.y, tx = q.x - o.x, tz = q.z - o.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    for (const [a, b] of [[o, best], [best, q]]) {
      const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz || 1, k = clamp(((x - a.x) * vx + (z - a.z) * vz) / L2, 0, 1);
      const dd = Math.hypot(x - (a.x + vx * k), z - (a.z + vz * k)); if (dd < d) { d = dd; y = lerp(a.y, b.y, k); }
    }
    return { p: best, d, y, tx, tz, side: (x - best.x) * -tz + (z - best.z) * tx };
  }
  /** الأرض ويه الطرق محفورة بجنب الجبل */
  let carve = null; // 🏔️ طريق القمة (يتحط بعد ما تنبني الجزيرة): يحفر بالأرض الطبيعية، والدروب تبقى فوكه بمستواها
  function H(x, z) {
    const r = rad(x, z);
    const h0 = carve ? carve(x, z, Hnat(x, z)) : Hnat(x, z);
    if (r < RP + 1.5) return lerp(h0, HS, smooth(RP + 1.5, RP + 0.3, r));
    if (r > 200 * S) return h0;
    let h = h0;
    const q = nearest(x, z, null, 2);
    if (q && q.d < q.p.hw + 3.2) {
      const k = q.p.kind;
      if (k === 'bridge') { /* الوادي يبقى تحت الجسر */ }
      else if (k === 'stones') h = Math.min(h, q.y - 0.55);
      else {
        h = lerp(h, q.y - 0.04, smooth(q.p.hw + 3.2, q.p.hw + 0.5, q.d));
        if (k === 'ledge') { const dOut = q.d - q.p.hw; if (dOut > 0) { if (r > rad(q.p.x, q.p.z)) h = Math.min(h, q.y - smooth(0, 2.2, dOut) * 11 * S); else h = Math.max(h, q.y + smooth(0.3, 2.4, dOut) * 4.5 * S); } }
      }
    }
    return h;
  }
  // ---------------- نقاط الاستراحة قبل كل تحدي
  const rest = [];
  const firstKind = (seg, kind) => seg.pts.findIndex((p) => p.kind === kind);
  const cpAt = (seg, k, name) => { const p = seg.pts[clamp(k, 0, seg.pts.length - 1)], q = seg.pts[clamp(k + 6, 0, seg.pts.length - 1)]; const c = { id: 'cp' + rest.length, x: p.x, z: p.z, y: p.y, name, face: Math.atan2(q.z - p.z, q.x - p.x), flag: true }; rest.push(c); return c; };
  cpAt(A, 3, 'سفح الجبل'); cpAt(A, firstKind(A, 'bridge') - 7, 'قبل الجسر'); cpAt(A, A.pts.length - 2, 'باب غابة المتاهة');
  cpAt(C2, 4, 'طلعة الزكزاك'); cpAt(C2, firstKind(C2, 'ledge') - 6, 'قبل حافة الجرف'); cpAt(C2, firstKind(C2, 'stones') - 5, 'قبل الساقية'); cpAt(C2, firstKind(C2, 'bridge') - 6, 'قبل الجسر الثاني');
  const lastP = C2.pts[C2.pts.length - 1], ENTRY_A = ang(lastP.x, lastP.z);
  rest.push({ id: 'summit', x: MX - 3, z: MZ + 3, y: HS, name: 'ساحة القمة', face: 0, flag: false, plaza: true });
  // ---------------- لافتات المتاهة (بس على الطريق الصح، وبعض المفترقات بلا لافتة) وجذوع النهايات المسدودة
  const signs = [], logs = [];
  {
    const adj = new Map(); for (const s of MAZ) { const [u, v] = s.cells.map((c) => key(...c)); for (const [a, b] of [[u, v], [v, u]]) { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); } }
    const start = key(0, 0), goal = key(3, 6), prev = new Map([[start, -1]]), qq = [start], next = new Map();
    while (qq.length) { const u = qq.shift(); if (u === goal) break; for (const v of adj.get(u) || []) if (!prev.has(v)) { prev.set(v, u); qq.push(v); } }
    for (let v = goal; prev.get(v) !== -1 && prev.has(v); v = prev.get(v)) next.set(prev.get(v), v);
    let n = 0;
    for (const [u, v] of next) {
      if ((mazeDeg.get(u) || 0) < 3 || n++ % 3 === 2) continue;
      const [x0, z0] = cellP(Math.floor(u / 10), u % 10), [x1, z1] = cellP(Math.floor(v / 10), v % 10), a = Math.atan2(z1 - z0, x1 - x0);
      const sx = x0 + Math.cos(a + 0.9) * 1.9, sz = z0 + Math.sin(a + 0.9) * 1.9;
      signs.push({ x: sx, z: sz, a, text: '⬅ للقمة' });
    }
    for (const [k, deg] of mazeDeg) { if (deg !== 1 || k === start || k === goal) continue; const [x, z] = cellP(Math.floor(k / 10), k % 10); logs.push({ x, z, a: R() * TAU }); }
  }
  // ---------------- العملات: على الطريق، وكنز بنهايات المتاهة المسدودة
  const coins = [];
  for (const s of [A, C2]) for (let k = 8; k < s.pts.length - 4; k += 17) { const p = s.pts[k]; if (p.kind === 'trail') coins.push({ x: p.x, y: p.y + 0.9, z: p.z }); }
  for (const lg of logs) { const q = nearest(lg.x, lg.z, null, 2); if (!q) continue; for (let i = 0; i < 4; i++) { const pp = q.p.seg.pts[clamp((q.p.k + (i - 1.5) * 2) | 0, 0, q.p.seg.pts.length - 1)]; coins.push({ x: pp.x, y: pp.y + 0.9, z: pp.z }); } }
  // ---------------- بيوت الحيوانات
  const homeAt = (seg, k) => { const p = seg.pts[clamp(k, 0, seg.pts.length - 1)]; return { x: p.x, z: p.z, y: p.y }; };
  const kA = Math.floor(A.pts.length * 0.22), kL = firstKind(C2, 'ledge');
  const beasts = [
    { kind: 'wolf', home: homeAt(A, kA) }, { kind: 'wolf', home: homeAt(A, kA + 4), ox: 1.5 },
    { kind: 'wolf', home: homeAt(C2, kL - 26) }, { kind: 'wolf', home: homeAt(C2, kL - 22), ox: 1.2 },
    { kind: 'boar', home: homeAt(MAZ[Math.floor(MAZ.length * 0.4)], 10) }, { kind: 'boar', home: homeAt(MAZ[Math.floor(MAZ.length * 0.75)], 10) },
  ];
  // ---------------- الساحة: فعاليات، ناس، وعوائق
  // ---------------- 🏔️ ساحة القمة الكبيرة: نافورة بالنص وحلقة ورد، بازار أبو جاسم (شرق)، چايخانة وناسها (غرب)، جرس عند وصول الدرب،
  // علم، إطلالة وتلسكوب صوب الوادي (شمال)، فوانيس وحبال ضوايات، صنوبر، ومدخل طريق السيارات وموقف (جنوب غرب)
  const pz = (a, r) => [MX + Math.cos(a * D2R) * r, MZ + Math.sin(a * D2R) * r];
  const ROAD_A = 222 * D2R, kioskA = 300, PR = { kiosk: 18.6, bell: 15.5, flag: 21.5, bench: 10.6, bed: 6.6, lamp: 21.8, pine: 24.4, fountain: 3.6 };
  const [kx, kz] = pz(kioskA, PR.kiosk);
  const meet = pz(288, 13.6), bell = pz(142, PR.bell), flag = pz(334, PR.flag);
  const plaza = {
    x: MX, z: MZ, RP, HS, DECK_A, ENTRY_A, ROAD_A, kioskA, kiosk: [kx, kz], meet, bell, flag, R: PR,
    benches: [24, 112, 158, 196, 252, 336], beds: [0, 45, 90, 135, 180, 225, 270, 315], lamps: [30, 75, 118, 165, 200, 244, 282, 320], pines: [48, 100, 150, 186, 258, 314],
    guests: [
      { a: 296, r: 14.9, look: meet, kind: 'tea' }, { a: 281, r: 14.9, look: meet, kind: 'tea' }, { a: 289, r: 11.9, look: meet, kind: 'tea' },
      { a: 307, r: 15.6, look: [kx, kz], kind: 'stand' }, { a: 352, r: 23.8, look: pz(352, 80), kind: 'view' }, { a: 8, r: 24, look: pz(8, 80), kind: 'view' },
    ],
    parking: { a: 222, r: 20.5, n: 3 },
    scope: [MX + RP + 3.9, MZ],
    inter: [
      { id: 'tea', x: kx - Math.cos(kioskA * D2R) * 2.1, z: kz - Math.sin(kioskA * D2R) * 2.1, r: 2.3, label: '☕ اشرب شاي' },
      { id: 'chat', x: meet[0], z: meet[1], r: 2.2, label: '🗣️ سولف وياهم' },
      { id: 'bell', x: MX + (bell[0] - MX) * 0.9, z: MZ + (bell[1] - MZ) * 0.9, r: 2.2, label: '🔔 دك الجرس' },
      { id: 'scope', x: MX + RP + 3.1, z: MZ, r: 1.8, label: '🔭 باوع بالتلسكوب' },
      { id: 'fountain', x: MX, z: MZ, r: PR.fountain + 1.2, label: '🪙 ارمِ عملة بالنافورة' },
    ],
  };
  const coll = [];
  coll.push({ x: MX, z: MZ, r: PR.fountain, tall: 1 });
  for (const k of [-1.1, 0, 1.1]) coll.push({ x: kx + Math.cos(kioskA * D2R + Math.PI / 2) * k, z: kz + Math.sin(kioskA * D2R + Math.PI / 2) * k, r: 1.05 });
  { const btx = -Math.sin(142 * D2R), btz = Math.cos(142 * D2R); coll.push({ x: bell[0] + btx * 0.9, z: bell[1] + btz * 0.9, r: 0.25 }, { x: bell[0] - btx * 0.9, z: bell[1] - btz * 0.9, r: 0.25 }); }
  coll.push({ x: flag[0], z: flag[1], r: 0.3 });
  for (const d of plaza.beds) { const [x, z] = pz(d, PR.bed); coll.push({ x, z, r: 0.95 }); }
  for (const d of plaza.benches) { const [x, z] = pz(d, PR.bench), tx = -Math.sin(d * D2R), tz = Math.cos(d * D2R); coll.push({ x, z, r: 0.75 }, { x: x + tx * 0.8, z: z + tz * 0.8, r: 0.5 }, { x: x - tx * 0.8, z: z - tz * 0.8, r: 0.5 }); }
  for (const g of plaza.guests) { const [x, z] = pz(g.a, g.r); coll.push({ x, z, r: 0.42 }); }
  for (const d of plaza.pines) { const [x, z] = pz(d, PR.pine); coll.push({ x, z, r: 0.5, tall: 1 }); }
  for (const d of plaza.lamps) { const [x, z] = pz(d, PR.lamp); coll.push({ x, z, r: 0.18 }); }
  { // عوائق اللمسات: أعمدة مظلة المجلس، أعمدة خيمة البازار وشوالات البهارات، أعمدة قوس المدخل، الرجم، وأحواض السرو
    const at = (a, r, u, v) => { const [x, z] = pz(a, r), ry = -a * D2R; return [x + Math.cos(ry) * u + Math.sin(ry) * v, z - Math.sin(ry) * u + Math.cos(ry) * v]; };
    for (const [u, v] of [[-2.8, -1.9], [-2.8, 1.9], [2.8, -1.9], [2.8, 1.9]]) { const [x, z] = at(288, 13.6, u, v); coll.push({ x, z, r: 0.18 }); }
    { const ry = -84 * D2R + Math.PI / 2; const [tx, tz] = pz(84, 23.2); for (const [u, v] of [[-3.5, -2.4], [3.5, -2.4], [-3.5, 2.4], [3.5, 2.4], [0, -2.5], [0, 2.5]]) coll.push({ x: tx + Math.cos(ry) * u + Math.sin(ry) * v, z: tz - Math.sin(ry) * u + Math.cos(ry) * v, r: 0.16 }); }
    for (let k = 0; k < 6; k++) { const [x, z] = at(84, 23.2, -3.6, -(-2.6 + k * 1.05)); coll.push({ x, z, r: 0.36 }); }
    { const ra = ROAD_A, tx = -Math.sin(ra), tz = Math.cos(ra); for (const sd of [-1, 1]) coll.push({ x: MX + Math.cos(ra) * (RP - 0.2) + tx * sd * 5.2, z: MZ + Math.sin(ra) * (RP - 0.2) + tz * sd * 5.2, r: 0.6, tall: 1 }); }
    { const [x, z] = pz(348, RP - 2.6); coll.push({ x, z, r: 0.65 }); }
    for (const [a, r] of [[160, RP - 2.2], [176, RP - 2.2], [-9, RP - 1.8], [9, RP - 1.8]]) { const [x, z] = pz(a, r); coll.push({ x, z, r: 0.55 }); }
  }
  // سور الساحة (حجر واطي متصل): فتحات بس للدرب، والإطلالة، وطريق السيارات
  const wallN = Math.round((TAU * RP) / 1.45);
  plaza.wallN = wallN;
  for (let i = 0; i < wallN; i++) { const a = (i / wallN) * TAU; if (Math.abs(angDiff(a, ENTRY_A)) < 0.1 || Math.abs(angDiff(a, DECK_A)) < 0.09 || Math.abs(angDiff(a, ROAD_A)) < 0.19) continue; coll.push({ x: MX + Math.cos(a) * (RP - 0.1), z: MZ + Math.sin(a) * (RP - 0.1), r: 0.62, wall: 1 }); }
  // صخور جدار حافة الجرف
  const ledgeRocks = [];
  for (const p of ALL) if (p.kind === 'ledge' && p.k % 2 === 0) {
    const q = p.seg.pts[Math.min(p.k + 1, p.seg.pts.length - 1)], o = p.seg.pts[Math.max(p.k - 1, 0)], tx = q.x - o.x, tz = q.z - o.z, l = Math.hypot(tx, tz) || 1;
    let nx = -tz / l, nz = tx / l; if (rad(p.x + nx, p.z + nz) > rad(p.x, p.z)) { nx = -nx; nz = -nz; }
    const sz = 0.9 + hash2(p.k, 1) * 0.8;
    ledgeRocks.push({ p, nx, nz, sz });
    coll.push({ x: p.x + nx * (p.hw + sz), z: p.z + nz * (p.hw + sz), r: sz * 0.8, tall: 1 });
  }
  for (const lg of logs) coll.push({ x: lg.x, z: lg.z, r: 0.9 });
  const stream = gullies[2];
  const inMaze = (x, z) => { const r = rad(x, z), a = ((ang(x, z) / D2R) + 360) % 360; return r > 66 * S && r < 122 * S && a > 203 && a < 293; };
  return {
    id: def.id || 'M1', x: MX, z: MZ, RP, HS, DECK_A, ENTRY_A, rad, ang, P2, prof, gullies, stream, Hbase, Hnat, H, segs, ALL, A, C2, MAZ, entrySeg, exitSeg, cellP, key,
    nearest, bridges, stones, rest, signs, logs, coins, beasts, plaza, coll, ledgeRocks, inMaze, foot: 200 * S, edge: 245 * S, S, B0, setCarve: (f) => { carve = f; },
  };
}

// ======================================================================= 🏞️ معلم: وادي الغزلان (دونم: 120 × 22 م، والجوانب 21 م)
function buildValley(def) {
  const VX = def.x, VZ = def.z || 0, VF = def.floor ?? -35, VL = 120, FLOOR = 11;
  const riverZ = (lx) => 2.6 * Math.sin(lx * 0.055 + 0.6) + 1.5 * Math.sin(lx * 0.13 + 2.1) - 0.6;
  const CAMPS = [[17, 1], [45, -1], [76, 1], [103, -1]].map(([x, side]) => ({ x, z: clamp(riverZ(x) + side * 6.4, -8.2, 8.2), side, rot: side > 0 ? Math.PI : 0, base: 0 }));
  /** ارتفاع محلي (القاع = 0). المدخل من الغرب منحدر يطلع للسهل، والشرق مسدود */
  function H0(x, z) {
    const az = Math.abs(z);
    let h = (fbm(x * 0.09 + 3.1, z * 0.09) - 0.5) * 0.55;
    const rz = z - riverZ(clamp(x, -10, VL + 10));
    h -= Math.exp(-(rz * rz) / 1.3) * 0.75 * smooth(-12, -2, x);
    const t = clamp((az - (FLOOR - 1)) / 21, 0, 1);
    h += 21 * t * t + smooth(30, 50, az) * 7;
    h += (fbm(x * 0.07 + (z > 0 ? 9 : 2), az * 0.09) - 0.5) * 5 * smooth(FLOOR + 1, FLOOR + 9, az);
    if (x < 2) h = Math.max(h, 21 * Math.pow(clamp((2 - x) / 62, 0, 1), 0.9)); // منحدر المدخل
    if (x > VL - 2) { const ex = (x - VL + 2) / 30; h += 20 * Math.min(1, ex) ** 2 + smooth(1, 2.5, ex) * 6; }
    h += smooth(46, 70, az) * 45 + smooth(-62, -90, x) * 45 + smooth(VL + 35, VL + 70, x) * 45; // برّة الوادي: السهل ياخذ مكانه
    return h;
  }
  for (const c of CAMPS) c.base = H0(c.x, c.z) + 0.05;
  const toL = (x, z) => [x - VX, z - VZ];
  function Hv(x, z) {
    const lx = x - VX, lz = z - VZ;
    if (lx < -95 || lx > VL + 75 || Math.abs(lz) > 72) return Infinity;
    let h = H0(lx, lz);
    for (const c of CAMPS) { const dx = lx - c.x, dz = lz - c.z; if (dx * dx + dz * dz < 49) h = lerp(h, c.base, smooth(7, 4.5, Math.hypot(dx, dz))); }
    return VF + h;
  }
  const waterLevel = (lx) => VF + H0(lx, riverZ(lx)) + 0.42;
  const onFloor = (lx, lz) => lx > 1.5 && lx < VL - 1.5 && Math.abs(lz) < FLOOR - 1.2;
  const rest = [{ id: 'valley', x: VX + 4, z: VZ + riverZ(4) + 3.2, y: VF + H0(4, riverZ(4) + 3.2), name: 'مدخل الوادي', face: 0, flag: false }];
  for (const r of rest) r.y = Hv(r.x, r.z);
  return { id: def.id || 'V1', x: VX, z: VZ, VF, VL, FLOOR, riverZ, CAMPS, H0, Hv, toL, waterLevel, onFloor, rest };
}

// ======================================================================= 🌍 العالم
export const NATTA_MAP = NATTA_ISLAND;

export function buildGeo(map = NATTA_ISLAND) {
  const R = rng(map.seed || 1);
  const HALF = map.half || 500;
  const M = buildMountain(map.features.find((f) => f.type === 'mountain'), R);
  const vdef = map.features.find((f) => f.type === 'valley');
  const I = buildIsland(map, M, vdef); // 🏝️ الجزيرة: الساحل والجبال والأنهار والمناطق والطرق والمباني
  const SEA = I.SEA;
  M.setCarve((x, z, h) => SEA + I.pavedCarve(x, z, h - SEA));
  const V = buildValley({ ...vdef, floor: SEA + I.A(I.valley.x, I.valley.z) - 21 }); // الوادي محفور بمصطبته على كتف الجبل
  const plains = (x, z) => I.H(x, z); // برّة المخروط: أرض الجزيرة
  function H(x, z) {
    const r = M.rad(x, z);
    let h;
    if (r < M.edge) { // المخروط: الأرض الطبيعية محفورة لطريق القمة، والدروب فوكها
      const hm = M.H(x, z);
      h = r > M.foot ? lerp(hm, plains(x, z), smooth(M.foot, M.edge, r)) : hm;
    } else h = plains(x, z);
    const v = V.Hv(x, z); if (v < h) { const pv = I.nearPaved(x, z); h = pv && pv.d < pv.hw + 6 ? lerp(h, v, smooth(pv.hw + 1.5, pv.hw + 6, pv.d)) : v; } // الوادي ما يحفر تحت الطريق المعبّد
    return h;
  }
  const slope = (x, z) => Math.hypot(H(x + 0.4, z) - H(x - 0.4, z), H(x, z + 0.4) - H(x, z - 0.4)) / 0.8;

  // ---------------- العوائق (دواير) بشبكة مكانية
  const cgrid = makeGrid(4), colliders = [];
  const addColl = (c) => { colliders.push(c); cgrid.add(c); return c; };
  for (const c of M.coll) addColl(c);

  // ---------------- الغطاء النباتي (مشترك: المحاكاة تحتاج الجذوع، والرسم يحتاج الأماكن)
  const veg = { pineA: [], pineB: [], oak: [], hedge: [], bush: [], rock: [], palm: [[], [], []], fruit: [[], [], []], boulder: [], vbush: [], vrock: [], rim: [] };
  const clearOfTrail = (x, z, extra) => { if (M.rad(x, z) < M.RP + 3) return false; const q = M.nearest(x, z, null, 2); if (q && q.d < q.p.hw + extra) return false; for (const c of M.rest) if (Math.hypot(x - c.x, z - c.z) < 4.6) return false; return true; };
  // سياج المتاهة: شجيرات كثيفة ما تنعبر (والممرات بس مفتوحة)، وشجر عالي فوكها
  for (let x = -125 * M.S; x <= 125 * M.S; x += 1.25) for (let z = -125 * M.S; z <= 125 * M.S; z += 1.25) {
    const jx = M.x + x + (R() - 0.5) * 0.4, jz = M.z + z + (R() - 0.5) * 0.4;
    if (!M.inMaze(jx, jz) || !clearOfTrail(jx, jz, 0.75)) continue;
    const y = H(jx, jz);
    veg.hedge.push({ x: jx, y: y - 0.1, z: jz, ry: R() * TAU, s: 0.95 + R() * 0.45 });
    addColl({ x: jx, z: jz, r: 0.62, hedge: 1 });
    if (R() < 0.16 && clearOfTrail(jx, jz, 2.2)) { const it = { x: jx, y: y - 0.15, z: jz, ry: R() * TAU, s: 0.85 + R() * 0.4 }; (R() < 0.5 ? veg.pineA : veg.oak).push(it); }
  }
  // الوادي: نخل، شجر فاكهة، شجيرات، صخور (بإحداثيات محلية ← العالم)
  {
    const vr = rng(20261123), W = (lx, lz) => [V.x + lx, V.z + lz];
    const nearCamp = (x, z, r) => V.CAMPS.some((c) => Math.hypot(x - c.x, z - c.z) < r);
    const occupied = (x, z, r) => Math.abs(z - V.riverZ(x)) < 1.7 + r || nearCamp(x, z, 6.8 + r);
    const floorSpot = (minAz = 0, maxAz = V.FLOOR - 0.6, x0 = -1, x1 = V.VL + 1) => ({ x: x0 + vr() * (x1 - x0), z: (vr() < 0.5 ? -1 : 1) * (minAz + vr() * (maxAz - minAz)) });
    const vslope = (lx, lz) => slope(V.x + lx, V.z + lz);
    const spots = [];
    for (const side of [-1, 1]) for (let x = -2; x < V.VL + 2; x += 5 + vr() * 5) { const z = V.riverZ(x) + side * (2.3 + vr() * 1.8); if (!nearCamp(x, z, 7.5) && Math.abs(z) < V.FLOOR) spots.push({ x, z }); }
    for (let i = 0; i < 16; i++) { const s = floorSpot(2, V.FLOOR - 1); if (!occupied(s.x, s.z, 0.6)) spots.push(s); }
    spots.forEach((s, i) => { const [x, z] = W(s.x, s.z); addColl({ x, z, r: 0.38, tall: 1, tree: 1 }); veg.palm[i % 3].push({ x, y: H(x, z) - 0.05, z, ry: vr() * TAU, s: 0.85 + vr() * 0.4 }); });
    for (let gi = 0; gi < 3; gi++) for (let tries = 0, n = 0; n < 9 && tries < 400; tries++) {
      const s = floorSpot(1.5, V.FLOOR - 0.5); const [x, z] = W(s.x, s.z);
      if (occupied(s.x, s.z, 1.4) || cgrid.each(x, z, 1, (c) => Math.hypot(c.x - x, c.z - z) < 3)) continue;
      addColl({ x, z, r: 0.35, tall: 1, tree: 1 }); veg.fruit[gi].push({ x, y: H(x, z) - 0.05, z, ry: vr() * TAU, s: 0.75 + vr() * 0.45 }); n++;
    }
    for (let tries = 0; veg.vbush.length < 130 && tries < 3000; tries++) { const s = floorSpot(0, V.FLOOR + 4); if (occupied(s.x, s.z, 0.5) || vslope(s.x, s.z) > 0.7) continue; const [x, z] = W(s.x, s.z); veg.vbush.push({ x, y: H(x, z), z, ry: vr() * TAU, s: 0.5 + vr() * 0.8 }); }
    for (let tries = 0; veg.vrock.length < 90 && tries < 2000; tries++) { const s = floorSpot(0, V.FLOOR); if (nearCamp(s.x, s.z, 6) || Math.abs(s.z - V.riverZ(s.x)) < 1.1) continue; const k = 0.35 + vr() * 0.8, [x, z] = W(s.x, s.z); if (k > 0.8) addColl({ x, z, r: 0.3 * k }); veg.vrock.push({ x, y: H(x, z) + 0.04, z, rx: vr() * 3, ry: vr() * 3, rz: vr() * 3, s3: [k, k * (0.6 + vr() * 0.4), k * (0.8 + vr() * 0.4)] }); }
    for (let i = 0; i < 230; i++) { const lx = -14 + vr() * (V.VL + 30), az = V.FLOOR + 1 + vr() * 26, lz = (vr() < 0.5 ? -1 : 1) * az, k = 0.8 + vr() * 3.2, [x, z] = W(lx, lz); veg.boulder.push({ x, y: H(x, z) - k * 0.42, z, rx: vr() * 3, ry: vr() * 3, rz: vr() * 3, s3: [k, k * (0.5 + vr() * 0.4), k * (0.8 + vr() * 0.5)] }); }
    for (let i = 0; i < 26; i++) { const s = floorSpot(V.FLOOR - 3, V.FLOOR + 1); if (nearCamp(s.x, s.z, 7)) continue; const k = 1.3 + vr() * 1.6, [x, z] = W(s.x, s.z); addColl({ x, z, r: 0.45 * k }); veg.boulder.push({ x, y: H(x, z) - 0.15, z, rx: vr() * 3, ry: vr() * 3, rz: vr() * 3, s3: [k, k * 0.7, k] }); }
    for (let i = 0; i < 140; i++) { const lx = -40 + vr() * (V.VL + 80), az = 26 + vr() * 40, lz = (vr() < 0.5 ? -1 : 1) * az; if (vnoise(lx * 0.06, lz * 0.06) < 0.4) continue; const [x, z] = W(lx, lz); veg.rim.push({ x, y: H(x, z) - 0.2, z, ry: vr() * TAU, s: 1 + vr() * 1.3 }); }
  }
  // ---------------- كثافة الغابة (تبطّي المشي)
  const dgrid = new Map();
  const dAdd = (c, k1) => { const k = gk(Math.floor(c.x / 6), Math.floor(c.z / 6)); dgrid.set(k, (dgrid.get(k) || 0) + k1); };
  for (const c of colliders) if (c.tree) dAdd(c, 1);

  // ---------------- 🏠 المباني: عوائق مستطيلة (تدور ويه البناية) ودائرية، والأرصفة سطوح تمشي عليها
  const plats = [], platGrid = makeGrid(16);
  const addBox = (b) => { b.box = true; b.c = Math.cos(b.rot || 0); b.s = Math.sin(b.rot || 0); const rr = Math.hypot(b.hw, b.hd); colliders.push(b); cgrid.addArea(b, b.x - rr, b.z - rr, b.x + rr, b.z + rr); return b; };
  for (const st of I.sites) {
    st.y = I.H(st.x, st.z);
    const k = st.kind, rot = st.rot || 0;
    if (['house', 'hut', 'reedhut', 'mudhif', 'teahouse', 'stall', 'board', 'logs', 'fwall'].includes(k)) addBox({ x: st.x, z: st.z, hw: st.w / 2, hd: st.d / 2, rot, tall: 1, h: st.h, site: st });
    else if (k === 'garage') { // حيطان من ثلاث جهات (الباب مفتوح صوب الساحة)، والمنضدة والتايرات لاصگة بالحيط
      const c = Math.cos(rot), s = Math.sin(rot), W = (u, v, hw, hd) => addBox({ x: st.x + u * c - v * s, z: st.z + u * s + v * c, hw, hd, rot, tall: 1, h: st.h, site: st });
      W(-st.w / 2 + 0.14, 0, 0.14, st.d / 2); W(0, -st.d / 2 + 0.14, st.w / 2, 0.14); W(0, st.d / 2 - 0.14, st.w / 2, 0.14);
      W(-1.2, -st.d / 2 + 0.55, 2.3, 0.42); W(-3.9, st.d / 2 - 0.62, 0.7, 0.5); W(2.6, st.d / 2 - 0.45, 0.9, 0.3);
    } else if (k === 'fuel') addBox({ x: st.x, z: st.z, hw: st.w / 2, hd: st.d / 2, rot, tall: 1, h: st.h, site: st });
    else if (k === 'lighthouse') addColl({ x: st.x, z: st.z, r: 3.1, tall: 1 });
    else if (k === 'fountain') addColl({ x: st.x, z: st.z, r: st.r });
    else if (k === 'well' || k === 'ftower') addColl({ x: st.x, z: st.z, r: st.r, tall: k === 'ftower' ? 1 : 0 });
    else if (k === 'lamp' || k === 'signpost') addColl({ x: st.x, z: st.z, r: 0.14 });
    else if (k === 'palm') addColl({ x: st.x, z: st.z, r: 0.3, tall: 1, tree: 1 });
    else if (k === 'gate') for (const sd of [-1, 1]) addColl({ x: st.x - Math.sin(rot) * sd * 4.6, z: st.z + Math.cos(rot) * sd * 4.6, r: 0.55, tall: 1 });
    else if (k === 'pier') { const lake = st.lake ? I.lakes[0] : null, y = lake ? SEA + lake.lv + 0.55 : SEA + 0.95; const pl = { x: st.x, z: st.z, c: Math.cos(rot), s: Math.sin(rot), hw: st.w / 2, hd: st.d / 2, y }; st.y = y; plats.push(pl); const ext = Math.max(st.w, st.d) / 2 + 1; platGrid.addArea(pl, st.x - ext, st.z - ext, st.x + ext, st.z + ext); }
  }
  // 🌉 جسور الطرق المعبّدة: سطح مستوي فوك النهر (والنهر يمشي جوّه)، وسياج على الجنبين
  for (const br of I.bridges) {
    const y = SEA + br.y, pl = { x: br.x, z: br.z, c: br.c, s: br.s, hw: br.half + 1.5, hd: br.hw + 0.55, y, bridge: true }; plats.push(pl); const ext = br.half + br.hw + 2; platGrid.addArea(pl, br.x - ext, br.z - ext, br.x + ext, br.z + ext);
    for (const sd of [-1, 1]) addBox({ x: br.x - br.s * sd * (br.hw + 0.75), z: br.z + br.c * sd * (br.hw + 0.75), hw: br.half - 0.5, hd: 0.14, rot: Math.atan2(br.s, br.c), h: 1.1 });
  }
  // 🏁 السفاري: جدار التايرات وأعمدة قوس البداية (الأعلام مرنة: تنطوي، ما توكّف)
  { const SF = I.safari; for (const t of SF.furn.tires) addColl({ x: t.x, z: t.z, r: 0.5 }); const g0 = SF.furn.gates[0]; for (const sd of [-1, 1]) addColl({ x: g0.x - g0.dz * sd * (SF.hw + 1.4), z: g0.z + g0.dx * sd * (SF.hw + 1.4), r: 0.45, tall: 1 }); }
  // 🪧 لوحات الطرق: عمود رفيع
  for (const sg of I.signs) addColl({ x: sg.px, z: sg.pz, r: 0.14 });
  for (const w of I.welcome) for (const sd of [-1, 1]) addColl({ x: w.px - w.dz * sd * 1.2, z: w.pz + w.dx * sd * 1.2, r: 0.1 }); // عمودين على عرض اللوحة
  /** نطلّع الأرصفة: إذا داخل الرصيف يرجّع ارتفاعه */
  function platAt(x, z) { let hit = null; platGrid.each(x, z, 0, (p) => { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx * p.c + dz * p.s) < p.hw + 0.05 && Math.abs(-dx * p.s + dz * p.c) < p.hd) hit = p; }); return hit; }

  // ---------------- 🌲 الغطاء النباتي: يتولد قطعة قطعة (32 م) حوالين اللاعب، ونفسه دايماً (بذرة ثابتة)، بمقاسات حقيقية
  const VC = 32, vcells = new Map(), vseed = (map.seed || 1) * 2654435761;
  const inValleyBox = (x, z) => { const lx = x - V.x, lz = z - V.z; return lx > -66 && lx < V.VL + 30 && Math.abs(lz) < 46; };
  const coverNear2 = (x, z) => { for (const c of cover) if (Math.abs(c.x - x) < 4.5 && Math.abs(c.z - z) < 4.5) return true; return false; };
  function vegCell(ci, cj) {
    const key = gk(ci, cj); let c = vcells.get(key); if (c) return c;
    c = { ci, cj, x: (ci + 0.5) * VC, z: (cj + 0.5) * VC, items: [], colls: [], on: false };
    const r = rng(((ci * 73856093) ^ (cj * 19349663) ^ vseed) >>> 0);
    const x0 = ci * VC, z0 = cj * VC;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = x0 + (i + 0.5) * 8 + (r() - 0.5) * 5, z = z0 + (j + 0.5) * 8 + (r() - 0.5) * 5, roll = r(), sp = r(), sc = r(), ry = r() * TAU;
      if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20 || inValleyBox(x, z)) continue;
      const mr = M.rad(x, z);
      if (mr < M.edge + 5) { if (mr < M.RP + 3 || M.inMaze(x, z) || !clearOfTrail(x, z, 1.4) || bridgeAt(x, z)) continue; }
      if (I.reserved(x, z) || underZip(x, z) || coverNear2(x, z)) continue; // (ما يتداخل ويّا صخور الكمائن)
      const y = H(x, z), a = y - SEA;
      { const rk = reedK(x, z); if (rk > 0.4) { if (roll < 0.35 + rk) c.items.push({ t: 'reed', x, y: y - 0.1, z, s: 0.75 + rk * 0.35, ry }); continue; } } // 🌾 بقع القصب (للبعيد)
      if (a < 0.35) continue;
      const sl = Math.hypot(H(x + 1.5, z) - y, H(x, z + 1.5) - y) / 1.5;
      const fl = I.flora(x, z, a, I.coastS(x, z), sl);
      if (mr < M.edge + 5 && y > M.B0 + 74 * M.S) fl.t *= 0.35; // راس المخروط صخري
      fl.t *= fl.t > 0.6 ? 0.2 : 0.15; fl.b *= 0.6; // 🌳 شجر أقل بكثير (حتى الغابات): السيارة تمشي براحة، والحشيش والزهور تملّي المكان
      if (M.rad(x, z) < M.edge + 300) fl.t *= 0.55; // سفوح الجبل: مفتوحة للتسلّق والكمائن
      if (roll < fl.t && (c.nTree || 0) < 3 && !c.colls.some((o) => o.tree && Math.hypot(o.x - x, o.z - z) < 9)) { // بالخلية (32 م) 3 شجرات بالأكثر، وبيناتهن 9 م
        c.nTree = (c.nTree || 0) + 1;
        let w = fl.pine + fl.oak + fl.palm + fl.olive; for (const id of SPECIES_IDS) w += fl[id] || 0; w = w || 1; let u = sp * w, t = 'olive';
        if ((u -= fl.pine) < 0) t = 'pine'; else if ((u -= fl.oak) < 0) t = 'oak'; else if ((u -= fl.palm) < 0) t = 'palm'; else if ((u -= fl.olive) < 0) t = 'olive'; else for (const id of SPECIES_IDS) if ((u -= fl[id] || 0) < 0) { t = id; break; }
        const SPc = SPECIES[t], s = SPc ? (0.85 + sc * 0.35) * SPc.scale : t === 'pine' ? 0.85 + sc * 0.4 : t === 'oak' ? 0.8 + sc * 0.4 : t === 'palm' ? 0.85 + sc * 0.35 : 0.8 + sc * 0.5;
        c.items.push({ t, x, y: y - 0.12, z, s, ry });
        c.colls.push({ x, z, r: (SPc ? SPc.coll : t === 'pine' ? 0.34 : t === 'oak' ? 0.45 : t === 'palm' ? 0.28 : 0.3) * s, tall: 1, tree: 1 });
      } else if (roll < fl.t + fl.b) c.items.push({ t: 'bush', x, y, z, s: 0.7 + sc * 0.9, ry });
      else if (roll < fl.t + fl.b + fl.rock) {
        const big = sc > 0.7, k = big ? 1.6 + sp * 2.4 : 0.5 + sp * 0.9;
        c.items.push({ t: big ? 'boulder' : 'rock', x, y: y - k * 0.25, z, s: k, ry, rx: sp * 3, rz: sc * 3 });
        if (k > 1.1) c.colls.push({ x, z, r: k * 0.5 });
      }
    }
    vcells.set(key, c); return c;
  }
  /** ممر بلا شجر تحت الحبال المنزلقة (وين الحبل واطي) */
  function underZip(x, z) {
    if (typeof zips === 'undefined') return false;
    for (const zp of zips) for (const g of zp.segs) {
      const dx = g.B.x - g.A.x, dz = g.B.z - g.A.z, l2 = dx * dx + dz * dz, t = clamp(((x - g.A.x) * dx + (z - g.A.z) * dz) / l2, 0, 1);
      if (Math.hypot(x - g.A.x - dx * t, z - g.A.z - dz * t) < 7) { const cy = lerp(g.A.y, g.B.y, t) - g.sag * 4 * t * (1 - t); if (cy - H(x, z) < 28) return true; }
    }
    return false;
  }

  // ================================================================ 🌿🌼 المرج: حشيش قصير وطويل وزهور برية (طبيعية، حسب المكان)
  // الحشيش القصير يغطي المراعي، والطويل (80–140 سم) ببقع طبيعية — بالتلال وسفوح الجبل وحوالين الصخور: تختبي بيه للكمين.
  // الزهور ببقع من نفس النوع (مثل الطبيعة): كل نوع بموطنه (ارتفاع، قرب ماي، تلال، ساحل، حقول).
  const AR = I.areas, MC = 16, mcells = new Map();
  const zoneW = (Z, x, z) => (Z ? smooth(Z.r, Z.r * 0.6, Math.hypot(x - Z.x, z - Z.z)) : 0);
  const coverNear = (x, z) => { for (const c of cover) if (Math.abs(c.x - x) < 9 && Math.abs(c.z - z) < 9) return true; return false; };
  /** 🌾 كثافة الحشيش الطويل هنا (0..1) — نفسها للرسم وللاختباء */
  function tallK(x, z) {
    const a = H(x, z) - SEA; if (a < 0.6) return 0;
    let k = smooth(0.53, 0.66, fbm(x * 0.011 + 31, z * 0.011 - 17));
    k = Math.max(k, zoneW(AR.HILLS, x, z) * smooth(0.42, 0.56, fbm(x * 0.017 - 5, z * 0.017 + 9)));
    const mr = M.rad(x, z); if (mr > M.foot - 40 && mr < M.edge + 260) k = Math.max(k, smooth(0.45, 0.58, fbm(x * 0.02 + 3, z * 0.02 + 8)) * 0.95); // سفوح الجبل: كمائن
    k = Math.max(k, zoneW(AR.WHEAT, x, z)); // سهل السنابل
    k *= 1 - zoneW(AR.VILLAGE, x, z) * 0.9; k *= 1 - smooth(0.6, 0.85, forestAt(x, z)) * 0.7;
    return k;
  }
  /** 🌾 كثافة القصب هنا (0..1): بالماي الضحل وحوافه فقط — مثل الطبيعة
   *  • هور العنبر: جزر قصب كثيفة وبيناتها ممرات ماي مفتوحة (للمشحوف)، ويخف لحافة الهور.
   *  • ضفاف الأنهار: شريط متقطّع من حافة الماي لـ~5 م على اليابسة (مو بكل الضفة).
   *  • بحيرة القمر: حزام قصب على الشاطئ الضحل بفتحات. */
  function reedK(x, z) {
    const a = H(x, z) - SEA; if (a < -1) return 0;
    let k = 0; const MS = I.marsh, dm = Math.hypot(x - MS.x, z - MS.z);
    if (dm < MS.r) { const ad = a - MS.lv; if (ad > -0.75 && ad < 1.4) k = smooth(0.42, 0.5, fbm(x * 0.011 + 5, z * 0.011 - 3)) * smooth(MS.r, MS.r * 0.82, dm) * smooth(1.4, 0.7, ad) * smooth(-0.75, -0.45, ad); }
    const rv = I.nearRiver(x, z); if (rv) { const e = rv.d - rv.w, ad = a - rv.lv; if (e > -0.9 && e < 6 && ad > -0.7 && ad < 1.8) k = Math.max(k, smooth(-0.9, -0.3, e) * smooth(6, 2.5, e) * smooth(0.33, 0.43, fbm(x * 0.028 + 11, z * 0.028 - 7)) * smooth(1.8, 1.1, ad)); }
    for (const L of I.lakes) { const d = Math.hypot(x - L.x, z - L.z); if (d < L.r * 1.3) { const ad = a - L.lv; if (ad > -0.7 && ad < 1.2) k = Math.max(k, smooth(0.38, 0.48, fbm(x * 0.022 - 3, z * 0.022 + 6)) * smooth(-0.7, -0.4, ad) * smooth(1.2, 0.6, ad) * 0.95); } }
    return k;
  }
  function blockedReed(x, z, y) {
    if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20 || inValleyBox(x, z) || I.reserved(x, z) || bridgeAt(x, z)) return true;
    const rd = I.nearRoad(x, z); if (rd && rd.d < rd.hw + 1.2) return true;
    const pl = platAt(x, z); if (pl && pl.y > y - 0.3) return true;
    return false;
  }
  function blockedMeadow(x, z, y) {
    if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20 || inValleyBox(x, z)) return true;
    const mr = M.rad(x, z); if (mr < M.edge + 5) { if (mr < M.RP + 2 || M.inMaze(x, z) || !clearOfTrail(x, z, 0.5)) return true; }
    if (I.reserved(x, z)) return true;
    const rd = I.nearRoad(x, z); if (rd && rd.d < rd.hw + (rd.road && rd.road.paved ? 1.1 : 0.35)) return true;
    const rv = I.nearRiver(x, z); if (rv && rv.d < rv.w + 0.4) return true;
    if (I.safari.fieldK(x, z, I.coastS(x, z)) > 0.15) return true;
    const pl = platAt(x, z); if (pl && pl.y > y - 0.3) return true;
    return false;
  }
  // الزهور: [النوع، شرط الموطن]
  const FLOWER_HABITAT = [
    ['poppy', (e) => e.a < 150 && e.forest < 0.5 ? 1 : 0], // خشخاش أحمر: حقول ومراعي واطية
    ['anemone', (e) => e.a < 200 && e.forest < 0.7 ? 0.9 : 0], // شقائق النعمان
    ['chamomile', (e) => e.a < 130 ? 1 : 0], // بابونج
    ['daisy', (e) => e.a < 110 ? 0.8 : 0], // أقحوان أصفر (ترنجان)
    ['mustard', (e) => e.a < 120 && e.forest < 0.3 ? 0.7 : 0], // خردل بري أصفر
    ['cornflower', (e) => e.wheat > 0.2 || (e.a < 90 && e.forest < 0.3) ? 0.8 : 0], // قنطريون أزرق
    ['saffron', (e) => e.a > 30 && e.a < 280 ? 1 + e.hills : 0], // زعفران
    ['tulip', (e) => e.a > 110 && e.a < 460 ? 1 + e.mount : 0], // توليب جبلي أحمر
    ['iris', (e) => e.wet > 0 ? 1.6 * e.wet : 0], // سوسن قرب الماي
    ['thyme', (e) => e.thyme + e.hills * 0.6 + (e.sl > 0.35 && e.a > 40 ? 0.4 : 0)], // زعتر بري
    ['narcissus', (e) => e.coast ? 1.3 : 0], // نرجس ساحلي
  ];
  function meadowCell(ci, cj) {
    const key = gk(ci, cj); let c = mcells.get(key); if (c) return c;
    c = { items: [] }; const r = rng(((ci * 92837111) ^ (cj * 689287499) ^ (vseed + 77)) >>> 0), x0 = ci * MC, z0 = cj * MC;
    const cx = x0 + MC / 2, cz = z0 + MC / 2, ya = H(cx, cz), a = ya - SEA;
    // 🌾 القصب: كتل كثيفة (~كتلة لكل 1.6 م²) حسب الموطن
    const rk = Math.max(reedK(cx, cz), reedK(x0 + 2, z0 + 2), reedK(x0 + MC - 2, z0 + 2), reedK(x0 + 2, z0 + MC - 2), reedK(x0 + MC - 2, z0 + MC - 2));
    if (rk > 0.12) for (let k = 0; k < 160; k++) { const x = x0 + r() * MC, z = z0 + r() * MC, kk = reedK(x, z), u = r(); if (kk < 0.25 || u > kk * 1.2) continue; const y = H(x, z); if (blockedReed(x, z, y)) continue; c.items.push({ t: 'qR', x, y: y - 0.1, z, s: (0.82 + r() * 0.3) * (0.75 + 0.25 * kk), ry: r() * TAU }); }
    if (a < 0.4) { mcells.set(key, c); return c; }
    const s = I.coastS(cx, cz), sl0 = slope(cx, cz), fl = I.flora(cx, cz, a, s, sl0), forest = Math.min(1, fl.t / 0.8);
    const coast = s < 110 && a < 6, wheat = zoneW(AR.WHEAT, cx, cz), hills = zoneW(AR.HILLS, cx, cz);
    const meadow = smooth(0.3, 0.6, fbm(cx * 0.006 - 13, cz * 0.006 + 4)) * 0.6 + 0.4;
    let shortN = Math.round((coast ? 10 : 150 * meadow * (1 - forest * 0.55)) * (a > 380 ? 0.35 : 1) * (sl0 > 0.8 ? 0.4 : 1));
    // بقع الزهور: نوع واحد بالبقعة (يتبدّل بالمسافة)
    const rv = I.nearRiver(cx, cz), wet = Math.max(rv ? smooth(rv.w + 30, rv.w + 2, rv.d) : 0, zoneW(AR.MARSH, cx, cz) * 0.8, zoneW({ x: AR.LAKE.x, z: AR.LAKE.z, r: AR.LAKE.r + 60 }, cx, cz) * 0.7);
    const env = { a, forest, wheat, hills, coast, wet, sl: sl0, thyme: Math.hypot(cx - AR.THYME.x, cz - AR.THYME.z) < 320 ? 1.6 : 0, mount: M.rad(cx, cz) < M.edge + 300 ? 1 : 0 };
    const patch = smooth(0.5, 0.66, fbm(cx * 0.018 + 77, cz * 0.018 - 41)) * (1 - forest * 0.6);
    let flower = null, fN = 0;
    if (patch > 0.05) { const opts = FLOWER_HABITAT.map(([id, f]) => [id, f(env)]).filter((o) => o[1] > 0); if (opts.length) { const tot = opts.reduce((q, o) => q + o[1], 0); let u = vnoise(Math.floor(cx / 48) * 1.7 + 3.1, Math.floor(cz / 48) * 1.3 - 7.7) * tot; for (const o of opts) { if ((u -= o[1]) <= 0) { flower = o[0]; break; } } flower = flower || opts[0][0]; fN = Math.round(patch * 34); } }
    const TT = 64, tries = shortN + TT + fN;
    for (let k = 0; k < tries; k++) {
      const x = x0 + r() * MC, z = z0 + r() * MC, y = H(x, z), sc = r(), ry = r() * TAU;
      if (y - SEA < 0.45 || blockedMeadow(x, z, y)) continue;
      const sl = slope(x, z); if (sl > 1.15) continue;
      if (k < shortN) { c.items.push({ t: coast ? 'gD' : 'gS', x, y: y - 0.03, z, s: 0.75 + sc * 0.6, ry }); continue; }
      if (k < shortN + TT) { if (coast) continue; const tk = tallK(x, z); if (tk > 0.5 && r() < Math.min(1, (tk - 0.4) * 1.6) || (coverNear(x, z) && r() < 0.5)) c.items.push({ t: wheat > 0.5 ? 'gW' : 'gT', x, y: y - 0.05, z, s: 0.8 + sc * 0.45, ry }); continue; }
      if (flower) c.items.push({ t: 'f_' + flower, x, y: y - 0.02, z, s: 0.8 + sc * 0.45, ry });
    }
    mcells.set(key, c); if (mcells.size > 6000) { let n = 0; for (const kk of mcells.keys()) { mcells.delete(kk); if (++n > 2500) break; } }
    return c;
  }
  const tallGrassAt = (x, z) => { const q = reedK(x, z); if (q > 0.45) return 0.6 + q * 0.4; /* بالقصب تختفي */ const k = tallK(x, z); return k > 0.5 && !blockedMeadow(x, z, H(x, z)) ? k : 0; };
  let vegAt = null;
  /** نفعّل عوائق الشجر حوالين نقطة (وننطّي البعيدة)، ونمسح الذاكرة البعيدة كلش */
  function ensureVeg(x, z, rad = 170) {
    if (vegAt && Math.hypot(x - vegAt[0], z - vegAt[1]) < 12) return; vegAt = [x, z];
    const ci0 = Math.floor((x - rad) / VC), ci1 = Math.floor((x + rad) / VC), cj0 = Math.floor((z - rad) / VC), cj1 = Math.floor((z + rad) / VC);
    for (let i = ci0; i <= ci1; i++) for (let j = cj0; j <= cj1; j++) {
      const c = vegCell(i, j); if (c.on) continue; c.on = true;
      for (const k of c.colls) { colliders.push(k); cgrid.add(k); if (k.tree) dAdd(k, 1); }
    }
    for (const c of vcells.values()) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (c.on && d > rad + 80) { c.on = false; for (const k of c.colls) { cgrid.remove(k); if (k.tree) dAdd(k, -1); } }
      if (!c.on && d > 1900) vcells.delete(gk(c.ci, c.cj));
    }
  }
  const forestAt = (x, z) => (dgrid.get(gk(Math.floor(x / 6), Math.floor(z / 6))) || 0) / 3; // غابة مفتوحة (ببجي): الشجر بعيد عن بعضه

  // ---------------- المنصّات: الجسور والحجار وسطيحة الإطلالة
  const bgrid = makeGrid(4); for (const b of M.bridges) for (let k = b.i; k <= b.j; k++) bgrid.add(b.seg.pts[k]);
  function bridgeAt(x, z) {
    let best = null, bd = Infinity;
    bgrid.each(x, z, 1, (p) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p; } });
    if (!best || bd > 2.5) return null;
    const s = best.seg.pts, q = s[Math.min(best.k + 1, s.length - 1)], o = s[Math.max(best.k - 1, 0)];
    let tx = q.x - o.x, tz = q.z - o.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const al = (x - best.x) * tx + (z - best.z) * tz, lat = Math.abs((x - best.x) * -tz + (z - best.z) * tx);
    if (lat > best.hw + 0.05) return { off: true, p: best, tx, tz, lat };
    const nb = s[clamp(best.k + (al > 0 ? 1 : -1), 0, s.length - 1)];
    if (nb.kind !== 'bridge' && Math.abs(al) > 0.35) return null; // برّة طرف الجسر
    if (best.gap && Math.abs(al) < 0.32) return { hole: true, p: best, tx, tz, lat };
    return { y: lerp(best.y, nb.y, clamp(Math.abs(al) / 0.8, 0, 1)), p: best, tx, tz, lat };
  }
  const deck = { x0: M.x + M.RP - 1, x1: M.x + M.RP + 4.35, z0: M.z - 1.65, z1: M.z + 1.65, y: M.HS + 0.09 };
  /** أعلى سطح تكدر توكف عليه تحت (أو قريب من) ارتفاعك: الأرض أو جسر أو حجرة أو السطيحة */
  function surfaceAt(x, z, yRef, air) {
    let y = H(x, z), kind = null, plat = null;
    const up = (yRef == null ? Infinity : yRef + 0.7);
    if (yRef != null && M.rad(x, z) < M.foot) { // الطريق سطح بمستواه (حتى بالزكزاك ما يختلط طريق بطريق)
      const q = M.nearest(x, z, yRef, 1);
      if (q && q.d <= q.p.hw + 0.25 && q.p.kind !== 'bridge' && q.p.kind !== 'stones' && q.y - 0.04 <= up && Math.abs(q.y - 0.04 - y) < 7) { y = q.y - 0.04; kind = 'path'; }
    }
    const b = bridgeAt(x, z); if (b && b.y != null && b.y <= up && b.y > y - 0.01) { y = b.y; kind = 'bridge'; plat = b; }
    for (const s of M.stones) { const d = Math.hypot(x - s.x, z - s.z); if (d < s.r + (air ? 0.5 : 0) && s.y <= up && s.y > y) { y = s.y; kind = 'stone'; plat = s; } }
    if (x > deck.x0 && x < deck.x1 && z > deck.z0 && z < deck.z1 && deck.y <= up && deck.y >= y - 0.2) { y = deck.y; kind = 'deck'; }
    const pl = platAt(x, z); if (pl && pl.y <= up && pl.y > y) { y = pl.y; kind = 'pier'; } // رصيف خشب (غير سطيحة التلسكوب)
    return { y, kind, plat, b };
  }
  /** نوع الأرض (للصوت والسرعة) */
  const WET = { wet: false }; // 🌧️ المطر (السباق): التراب والحشيش يصيرن طين يعلّگ السيارات
  function groundKind(x, z, y) {
    const r = M.rad(x, z);
    if (r < M.RP + 0.5 && Math.abs(y - M.HS) < 0.6) return 'plaza';
    if (r < M.edge) { const pv = I.nearPaved(x, z); if (pv && pv.d < pv.hw + 0.35 && Math.abs(pv.a + SEA - y) < 1.2) return pv.style; }
    if (r < M.foot) { const q = M.nearest(x, z, y, 1); if (q && q.d < q.p.hw) return q.p.kind === 'stones' ? 'trail' : q.p.kind; }
    const [lx, lz] = V.toL(x, z); if (lx > -2 && lx < V.VL + 2 && Math.abs(lz) < V.FLOOR + 1) return 'grass';
    if (r > M.edge) {
      const a = y - SEA, pv = I.nearPaved(x, z);
      if (pv && pv.d < pv.hw + 0.35 && Math.abs(pv.a + SEA - y) < 1.2) return pv.style; // إسفلت / بلاط / حجر
      const pl = platAt(x, z); if (pl && pl.bridge && Math.abs(pl.y - y) < 0.6) return 'asphalt';
      const rd = I.nearDirt(x, z);
      if (rd && rd.d < rd.hw + (rd.mud ? 1.2 : 0.3)) return rd.mud ? 'mud' : 'trail';
      if (Math.hypot(x - I.fajr.x, z - I.fajr.z) < 50 || I.paved(x, z)) return 'plaza';
      const cs = I.coastS(x, z), sk = I.safari.kindAt(x, z, cs); if (sk) return sk; // 🏁 مسار السفاري (رمل مرصوص) والكثبان (رمل طري)
      if (a < 3.5 && cs < 150) return 'sand';
    }
    if (slope(x, z) > 0.85) return 'rock';
    return forestAt(x, z) > 0.55 ? 'forest' : 'grass';
  }
  /** الماي: الساقية بالجبل (تسحبك)، ونهر الوادي (تخوض بيه) */
  function water(x, z, y) {
    const [lx, lz] = V.toL(x, z);
    if (lx > -6 && lx < V.VL + 6 && Math.abs(lz - V.riverZ(lx)) < 0.95) { const lv = V.waterLevel(lx); if (y < lv + 0.3) return { kind: 'river', level: lv }; }
    const g = M.stream, r = M.rad(x, z);
    if (r > M.edge) return I.water(x, z, y);
    if (r > g.r0 + 1 && r < g.r1 - 1) { const lat = Math.abs(angDiff(g.a, M.ang(x, z))) * r; if (lat < 2.1) { const lv = M.Hnat(x, z) + 0.5; if (y < lv + 0.25) return { kind: 'torrent', level: lv, dx: Math.cos(g.a), dz: Math.sin(g.a) }; } }
    return null;
  }
  /** نطلّع الدايرة من العوائق (يرجّع الموقع الجديد) */
  let cstamp = 0;
  const CAR_F = () => true; // فلتر خاص بالسيارة (يشوف البوابات)
  function collide(x, z, r, filter) {
    for (let it = 0; it < 2; it++) {
      const st = ++cstamp;
      cgrid.each(x, z, 1, (c) => {
        if (c._st === st) return; c._st = st;
        if (c.carOnly && (filter !== CAR_F || c.open)) return; // بوابة طريق القمة: للسيارة بس، ولمن تنفتح ما تصد
        if (filter && filter !== CAR_F && !filter(c)) return;
        if (c.box) { // مستطيل دوّار: نطلع لأقرب وجه
          const dx = x - c.x, dz = z - c.z; let u = dx * c.c + dz * c.s, v = -dx * c.s + dz * c.c;
          const eu = u - clamp(u, -c.hw, c.hw), ev = v - clamp(v, -c.hd, c.hd), d2 = eu * eu + ev * ev;
          if (d2 >= r * r) return;
          if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; u += eu * k; v += ev * k; }
          else { const pu = c.hw - Math.abs(u), pv = c.hd - Math.abs(v); if (pu < pv) u = (u < 0 ? -1 : 1) * (c.hw + r); else v = (v < 0 ? -1 : 1) * (c.hd + r); }
          x = c.x + u * c.c - v * c.s; z = c.z + u * c.s + v * c.c; return;
        }
        const dx = x - c.x, dz = z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-8) { const d = Math.sqrt(d2), k = (rr - d) / d; x += dx * k; z += dz * k; }
      });
    }
    return [clamp(x, -HALF + 3, HALF - 3), clamp(z, -HALF + 3, HALF - 3)];
  }
  const tallNear = (x, z, f) => cgrid.each(x, z, 1, (c) => c.tall && f(c));
  const restPoints = [...I.rest.map((p) => ({ ...p, y: H(p.x, p.z) })), ...M.rest, ...V.rest]; // أول وحدة = ساحة الفجر (البداية)

  // ---------------- 🚡 حبال منزلقة من قمة السحاب (نزول بس: الطلعة تبقى التحدي)
  const D2R2 = Math.PI / 180, zoneXZ = (id) => { const z = I.zones.find((q) => q.id === id); return [z.x, z.z]; };
  const ZIP_DEFS = [
    { id: 'fajr', name: 'حبل الفجر', icon: '🌅', a: 20, to: [I.fajr.x - 330, I.fajr.z + 110] },
    { id: 'valley', name: 'حبل الوادي', icon: '🦌', a: 128, to: [V.x - 120, V.z - 60] },
    { id: 'huts', name: 'حبل الحطّابين', icon: '🪓', a: 270, to: (([x, z]) => [x + 70, z + 40])(zoneXZ('huts')) },
  ];
  const zips = ZIP_DEFS.map((d, i) => {
    const a = d.a * D2R2, S0 = { x: M.x + Math.cos(a) * (M.RP + 1.6), y: M.HS + 4.6, z: M.z + Math.sin(a) * (M.RP + 1.6) };
    const ex = d.to[0], ez = d.to[1], E = { x: ex, y: H(ex, ez) + 4.4, z: ez };
    // الحبل يتقسّم لأجزاء: إذا قرّب من الأرض نحط برج 12 م (مثل الحبال الطويلة الحقيقية)
    const pts = [S0, E], spanAt = (A, B, t, sag) => ({ x: lerp(A.x, B.x, t), y: lerp(A.y, B.y, t) - sag * 4 * t * (1 - t), z: lerp(A.z, B.z, t) });
    for (let it = 0; it < 6; it++) {
      let worst = null;
      for (let k = 0; k < pts.length - 1; k++) { const A = pts[k], B = pts[k + 1], L = Math.hypot(B.x - A.x, B.z - A.z), sag = L * 0.01; for (let q = 1; q < 40; q++) { const t = q / 40, p = spanAt(A, B, t, sag), c = p.y - 3.4 - H(p.x, p.z); if (!worst || c < worst.c) worst = { c, k, t, p }; } }
      if (worst.c > 0) break;
      const T = { x: worst.p.x, z: worst.p.z, tower: true }; T.y = H(T.x, T.z) + 12;
      pts.splice(worst.k + 1, 0, T);
    }
    const segs = []; let L = 0;
    for (let k = 0; k < pts.length - 1; k++) { const A = pts[k], B = pts[k + 1], l = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z); segs.push({ A, B, s0: L, l, sag: Math.hypot(B.x - A.x, B.z - A.z) * 0.01 }); L += l; }
    const ux = (E.x - S0.x) / Math.hypot(E.x - S0.x, E.z - S0.z), uz = (E.z - S0.z) / Math.hypot(E.x - S0.x, E.z - S0.z);
    const z = { i, ...d, S: S0, E, pts, segs, L, ux, uz, stand: { x: M.x + Math.cos(a) * (M.RP - 1.9), z: M.z + Math.sin(a) * (M.RP - 1.9) }, end: { x: ex - ux * 2.5, z: ez - uz * 2.5 } };
    z.at = (s) => { s = clamp(s, 0, L); let g = segs[segs.length - 1]; for (const q of segs) if (s <= q.s0 + q.l) { g = q; break; } const t = clamp((s - g.s0) / g.l, 0, 1), p = spanAt(g.A, g.B, t, g.sag); p.t = s / L; return p; };
    let clear = 1e9; for (let k = 1; k < 200; k++) { const p = z.at((k / 200) * L); clear = Math.min(clear, p.y - 2.2 - H(p.x, p.z)); } z.clear = clear;
    return z;
  });

  // ---------------- 🧗 نقاط تسلّق بالحبل: على الجروف (أحزمة الصخر بالمخروط، جروف الجبل، حافة الهضبة)
  const anchors = [];
  function findCliff(cx, cz, th, r0, r1) { // نمشي من برّه (r1) لجوّه (r0) ونلگه أشد نزلة
    const c = Math.cos(th), sn = Math.sin(th); let best = null, bs = 0;
    for (let r = r1; r > r0; r -= 1) { const h1 = H(cx + c * r, cz + sn * r), h0 = H(cx + c * (r - 1), cz + sn * (r - 1)), g = h0 - h1; if (g > bs) { bs = g; best = r; } }
    if (!best || bs < 0.9) return null;
    let rb = best + 1; while (rb < r1 && H(cx + c * rb, cz + sn * rb) - H(cx + c * (rb + 1), cz + sn * (rb + 1)) > 0.55) rb++;
    let rt = best - 1; while (rt > r0 && H(cx + c * (rt - 1), cz + sn * (rt - 1)) - H(cx + c * rt, cz + sn * rt) > 0.55) rt--;
    rb += 1.6; rt -= 1.8;
    const bot = { x: cx + c * rb, z: cz + sn * rb }, top = { x: cx + c * rt, z: cz + sn * rt };
    bot.y = H(bot.x, bot.z); top.y = H(top.x, top.z);
    if (top.y - bot.y < 2.4 || slope(top.x, top.z) > 1.0 || slope(bot.x, bot.z) > 1.0) return null;
    { const pv = I.nearPaved(bot.x, bot.z), pt = I.nearPaved(top.x, top.z); if ((pv && pv.d < pv.hw + 6) || (pt && pt.d < pt.hw + 6)) return null; }
    if (M.rad(bot.x, bot.z) < M.edge + 5 && (!clearOfTrail(bot.x, bot.z, 1) || !clearOfTrail(top.x, top.z, 1))) return null;
    return { bot, top, h: top.y - bot.y };
  }
  const tryAnchor = (cx, cz, deg, r0, r1, name) => { const q = findCliff(cx, cz, deg * D2R2, r0, r1); if (q) anchors.push({ i: anchors.length, name, ...q }); };
  for (const d of [35, 140, 215, 320, 250]) tryAnchor(M.x, M.z, d, 43 * M.S, 54 * M.S, 'حزام الصخر');
  for (const d of [70, 190, 300, 250]) tryAnchor(M.x, M.z, d, 21 * M.S, 31 * M.S, 'الحزام العالي');
  // ⛰️ الجبل يتصعد من كل الجهات: حبال إضافية بالحزامين كل 30° تقريباً (إذا اكو جرف يناسب)
  { const near = (d, r) => anchors.some((a) => Math.abs(((Math.atan2(a.bot.z - M.z, a.bot.x - M.x) / D2R2 - d + 540) % 360) - 180) < 14 && Math.abs(M.rad(a.bot.x, a.bot.z) - r) < 25 * M.S);
    for (let d = 0; d < 360; d += 30) { if (!near(d, 48 * M.S)) tryAnchor(M.x, M.z, d + 7, 41 * M.S, 56 * M.S, 'حزام الصخر'); if (!near(d + 15, 26 * M.S)) tryAnchor(M.x, M.z, d + 15, 20 * M.S, 33 * M.S, 'الحزام العالي'); } }
  for (const b of [[0.95, 760], [-2.2, 900], [2.4, 640], [-0.45, 1200], [1.9, 1300], [-1.45, 560]]) tryAnchor(M.x, M.z, b[0] / D2R2, b[1] - 30, b[1] + 30, 'جرف الجبل');
  { const P = I.plateau; for (const d of [-60, 30, 150, 210]) tryAnchor(P.x, P.z, d, P.r - 140, P.r + 150, 'جرف الهضبة'); }
  // ---------------- 🪨 غطاء السفوح جنب طريق القمة: صخور وشجيرات وأطلال على 8–26 م من الطريق (للكمين والاختباء — والطريق نفسه مكشوف)
  const cover = [];
  { const road = I.pavedRoads.find((r) => r.cls === 'summit'), CR = rng(0xC0E7);
    if (road) for (let i = 6; i < road.pts.length - 6; i += 9) { const p = road.pts[i], a = road.pts[i - 1], b = road.pts[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      if (M.rad(p.x, p.z) < M.RP + 12) continue;
      for (const sd of [-1, 1]) { if (CR() < 0.35) continue; const off = road.hw + 8 + CR() * 18, cx = p.x + nx * sd * off, cz = p.z + nz * sd * off;
        if (slope(cx, cz) > 1.1 || I.nearPaved(cx, cz) && I.nearPaved(cx, cz).d < I.nearPaved(cx, cz).hw + 5 || cover.some((c) => Math.hypot(c.x - cx, c.z - cz) < 14)) continue;
        const kind = CR() < 0.5 ? 'rocks' : CR() < 0.7 ? 'ruin' : 'bush', y = H(cx, cz), rot = CR() * 6.28;
        cover.push({ x: cx, z: cz, y, kind, rot, s: 0.9 + CR() * 0.5 }); if (kind !== 'bush') addColl({ x: cx, z: cz, r: 1.6 }); } } }
  // ---------------- 🚧 بوابة طريق القمة: تحت دبابيس الشعر (أول نقطة بالطريق برّا 112 م من النص). المخروط فوكها أشد من أي بكي،
  // فهي الطريق الوحيد للسيارة: تنفتح بس للي جايب طلب كامل لأبو جاسم (أو الغزال وياه)
  let gate = null;
  { const road = I.pavedRoads.find((r) => r.cls === 'summit');
    if (road) { const P = road.pts; let i = P.findIndex((p) => M.rad(p.x, p.z) > 112); if (i > 2) { i += 3; const p = P[i], a = P[i - 1], b = P[i + 1], l = Math.hypot(a.x - b.x, a.z - b.z) || 1, dx = (a.x - b.x) / l, dz = (a.z - b.z) / l;
      gate = { x: p.x, z: p.z, y: SEA + p.a, dx, dz, hw: road.hw, i, open: false, arm: 0 }; // (dx,dz) = لفوك صوب القمة
      gate.coll = addColl({ x: p.x, z: p.z, box: 1, c: -dz, s: dx, hw: road.hw + 1.6, hd: 0.35, carOnly: 1, open: false });
      for (const sd of [-1, 1]) addColl({ x: p.x - dz * sd * (road.hw + 1.1), z: p.z + dx * sd * (road.hw + 1.1), r: 0.55 }); // عمودين البوابة
      const kx = p.x - dz * (road.hw + 3.6), kz = p.z + dx * (road.hw + 3.6); gate.booth = { x: kx, z: kz }; addColl({ x: kx, z: kz, box: 1, c: dx, s: dz, hw: 1.2, hd: 1.2 }); } } }
  // ================================================================ 🏝️☁️ ساحة السماء: جزيرة عايمة عالية جداً (1750 م فوك البحر) ترفعها محرّكات،
  // تلف ببطء فوك الجزيرة. اللاعب يبدي منها (ساحة انتظار تساع 100+ شخص)، ينط من منصة ويفتح المظلة وينزل وين ما يريد — وما يرجع لها أبد
  const SKY = (() => {
    const R = 78, PADS = [0, 60, 120, 180, 240, 300].map((d) => (d + 15) * D2R), PAD_W = 4.2, PAD_L = 11, Y = SEA + 1750, ORB = 640, PERIOD = 1500; // تلف فوك نص الجزيرة (~2.7 م/ث)
    const items = [], col = [];
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    // الجناح الوسطاني: قبة على 8 أعمدة، وبالنص طاولة خريطة الجزيرة
    for (let k = 0; k < 8; k++) { const [x, z] = at((k / 8) * TAU, 8.5); col.push({ x, z, r: 0.55 }); }
    items.push({ t: 'pavilion', x: 0, z: 0 }); col.push({ x: 0, z: 0, r: 2.1 });
    // 📜 لوحة طلبات أبو جاسم: قبال مكان الوصول، وجهها للبرّا
    const BA = 45 * D2R, BR = 16; const board = { x: Math.cos(BA) * BR, z: Math.sin(BA) * BR, rot: BA, fx: Math.cos(BA), fz: Math.sin(BA), a: BA };
    items.push({ t: 'board', ...board }); for (const u of [-1.6, 0, 1.6]) col.push({ x: board.x - board.fz * u - board.fx * 0.2, z: board.z + board.fx * u - board.fz * 0.2, r: 0.95 });
    const spawn = { x: Math.cos(BA) * (BR + 4.6), z: Math.sin(BA) * (BR + 4.6), face: BA + Math.PI };
    // ممرات من النص للمنصات، وبين الممرات: حدائق، نخل، مصاطب انتظار، فوانيس
    PADS.forEach((pa, i) => {
      const mid = pa + Math.PI / 6;
      const [gx, gz] = at(mid, 50); items.push({ t: 'garden', x: gx, z: gz, a: mid }); col.push({ x: gx, z: gz, r: 5.2 });
      for (const off of [-0.17, 0.17]) { const [px, pz] = at(mid + off, 33); items.push({ t: 'palm', x: px, z: pz }); col.push({ x: px, z: pz, r: 0.95 }); }
      for (const off of [-0.32, 0, 0.32]) { if (Math.abs(angDiff(mid + off, BA)) < 0.05) continue; const [bx, bz] = at(mid + off, 22); items.push({ t: 'bench', x: bx, z: bz, a: mid + off }); col.push({ x: bx, z: bz, r: 0.8 }); }
      for (const off of [-0.11, 0.11]) { const [lx, lz] = at(pa + off, 66); items.push({ t: 'lamp', x: lx, z: lz }); col.push({ x: lx, z: lz, r: 0.2 }); }
      items.push({ t: 'pad', a: pa, i });
    });
    { const a = 165 * D2R, [x, z] = at(a, 63); items.push({ t: 'cafe', x, z, a }); col.push({ x, z, r: 3.2 }); // كشك قهوة وشاي (بين ممرّين، مو عليهن)
      for (let k = 0; k < 3; k++) { const b = a + (k - 1) * 0.12, [tx, tz] = at(b, 57.5); col.push({ x: tx, z: tz, r: 0.75 }); } }
    // ناس ينتظرون (لاعبين): مجاميع صغيرة
    const rr = rng(4242), people = [];
    const onPath = (x, z) => PADS.some((pa) => { const u = x * Math.cos(pa) + z * Math.sin(pa), v = -x * Math.sin(pa) + z * Math.cos(pa); return u > 0 && Math.abs(v) < 3.6; });
    for (let g = 0; g < 16; g++) { const a = rr() * TAU, r = 14 + rr() * 50, [cx, cz] = at(a, r); if (r < 13.5 || onPath(cx, cz) || Math.hypot(cx - spawn.x, cz - spawn.z) < 6 || col.some((c) => Math.hypot(c.x - cx, c.z - cz) < c.r + 2.5)) continue; const n = 2 + Math.floor(rr() * 3);
      for (let k = 0; k < n; k++) { const b = (k / n) * TAU + rr(), x = cx + Math.cos(b) * 1.1, z = cz + Math.sin(b) * 1.1; people.push({ x, z, face: Math.atan2(cz - z, cx - x), act: Math.floor(rr() * 4), seed: rr() }); col.push({ x, z, r: 0.42 }); } }
    // ارتفاع الأرضية: الجناح بدرجتين (0.3 ثم 0.6)، ولسان المنصة فوك العشب بشوية
    const floorAt = (x, z) => { const r = Math.hypot(x, z); return r < 10.5 ? 0.6 : r < 11.6 ? 0.3 : r > R - 1 ? 0.03 : 0; };
    const pos = (t) => { const w = (t / PERIOD) * TAU; return { x: Math.cos(w) * ORB, z: Math.sin(w) * ORB, y: Y + Math.sin(t * 0.15) * 0.6, vx: -Math.sin(w) * ORB * (TAU / PERIOD), vz: Math.cos(w) * ORB * (TAU / PERIOD) }; };
    // للكاميرا: شنو يغطّي (سعف النخل، الشجر، قبة الجناح، اللوحة، الكشك) — دوائر بارتفاع
    const tall = [];
    for (const it of items) {
      if (it.t === 'palm') tall.push({ x: it.x, z: it.z, r: 3.4, y0: 3.2, y1: 10.5 });
      else if (it.t === 'garden') tall.push({ x: it.x, z: it.z, r: 3.6, y0: 1.2, y1: 7.5 });
      else if (it.t === 'board') tall.push({ x: it.x, z: it.z, r: 2.5, y0: 0, y1: 4.9 });
      else if (it.t === 'cafe') tall.push({ x: it.x, z: it.z, r: 3, y0: 0, y1: 3.1 });
      else if (it.t === 'pavilion') tall.push({ x: 0, z: 0, r: 9.9, y0: 6.8, y1: 13.8 });
    }
    // 🎆 «الرجعة للسما»: لمن تنطلق شعلة، المحاكاة تقود الجزيرة بنفسها (live)؛ وإلا تمشي بمسارها الهادي (pos)
    const live = { on: false, x: 0, z: 0, y: Y, vx: 0, vz: 0, vy: 0 }, BOTTOM = 101; // راس الصخرة تحتها بـ 101 م (منه يتدلّى حبل السلّة)
    const now = (t) => (live.on ? live : pos(t));
    return { R, PADS, PAD_W, PAD_L, Y, ORB, PERIOD, items, col, people, pos, now, live, BOTTOM, floorAt, board, spawn, tall };
  })();
  return {
    SKY, gate, CAR_F,
    map, HALF, M, V, H, slope, plains, surfaceAt, groundKind: (x, z, y) => { const k = groundKind(x, z, y); return WET.wet && (k === 'grass' || k === 'trail' || k === 'track' || k === 'forest' || k === 'dune' || k === 'sand') ? 'mud' : k; }, wetState: WET, water, collide, colliders, addColl, removeColl: (c) => { cgrid.remove(c); const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); }, tallNear, cgrid,
    veg, reedK, forestAt, restPoints, bridgeAt, deck, I, SEA, VC, vegCell, ensureVeg, platAt, zoneAt: I.zoneAt, zips, anchors, cover, meadowCell, MC, tallGrassAt,
  };
}
