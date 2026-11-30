// 🏔️ نطّة — مخطّط «طريق القمة» على مخروط الجبل (يشتغل من plan-roads.mjs)
//
// مثل طرق الجبال الحقيقية (منعطفات «دبّوس الشعر»): شبكة 2.5 م فوك المخروط، A* ويّا الاتجاه بحد انحدار ~11٪،
// ويبتعد عن كل دروب المشي والمتاهة والوديان والحبال المنزلقة؛ ويعبر «درب السفح» (A) مرة وحدة بس، بمستواه بالضبط.
// يبدي من باب ساحة القمة (ROAD_A) وينزل لحد مصطبة الغيم (برّا قاعدة المخروط)، ومن هناك المخطّط الكبير يوصله للشبكة.
import { resample } from '../src/world/geom2d.js';

export async function planCone(G, log = () => {}) {
  const M = G.M, I = G.I, SEA = G.SEA, PL = M.plaza;
  const C = +(process.env.CC || 5), R0 = M.edge + 40, NG = Math.ceil((2 * R0) / C);
  const X = (i) => M.x - R0 + (i + 0.5) * C, Z = (j) => M.z - R0 + (j + 0.5) * C;
  const idx = (i, j) => i * NG + j, toI = (x) => Math.max(0, Math.min(NG - 1, Math.floor((x - M.x + R0) / C))), toJ = (z) => Math.max(0, Math.min(NG - 1, Math.floor((z - M.z + R0) / C)));
  const HW = 4, GM = 0.11;
  const T = new Float32Array(NG * NG), F = new Uint8Array(NG * NG); // F: 1 ممنوع، 2 عبور درب السفح
  for (let i = 0; i < NG; i++) for (let j = 0; j < NG; j++) {
    const x = X(i), z = Z(j), r = Math.hypot(x - M.x, z - M.z), k = idx(i, j);
    T[k] = r < M.foot ? M.prof(r) : r < M.edge ? M.prof(r) + (G.H(x, z) - M.prof(r)) * ((r - M.foot) / (M.edge - M.foot)) : G.H(x, z); // سطح التصميم: شكل المخروط بلا أحزمة الصخر (الطريق يحفر بيها)
    if (r > R0 - 4 || r < M.RP + 1.5) F[k] = 1;
    if (M.inMaze(x, z) || M.inMaze(x + 6, z) || M.inMaze(x - 6, z) || M.inMaze(x, z + 6) || M.inMaze(x, z - 6)) F[k] = 1;
    for (const g of M.gullies) { if (r < g.r0 - 6 || r > g.r1 + 6) continue; let da = Math.atan2(z - M.z, x - M.x) - g.a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) * r < g.w * 1.25 + HW) F[k] = 1; }
  }
  // دروب المشي: ممنوع جنبها (عرض الطريق + هامش)، إلا درب السفح (A) نسمح نعبره بكلفة عالية
  const mark = (x, z, rad, v) => { for (let i = toI(x - rad); i <= toI(x + rad); i++) for (let j = toJ(z - rad); j <= toJ(z + rad); j++) { if (Math.hypot(X(i) - x, Z(j) - z) > rad) continue; const k = idx(i, j); if (v === 1 || F[k] !== 1) F[k] = v; } };
  for (const p of M.ALL) {
    const crossOK = p.seg === M.A && p.kind === 'trail' && p.k > 20 && p.k < M.A.pts.length - 20;
    mark(p.x, p.z, p.hw + HW + 2.5, crossOK ? 2 : 1);
  }
  for (const c of M.coll) if (!c.wall) mark(c.x, c.z, (c.r || 0.5) + HW + 1, 1);
  for (const zp of G.zips) { mark(zp.S.x, zp.S.z, 9, 1); mark(zp.stand.x, zp.stand.z, 6, 1); }
  for (const r of M.rest) if (!r.plaza) mark(r.x, r.z, 6, 1);
  for (const lg of M.logs) mark(lg.x, lg.z, 5, 1);
  // ارتفاع مليّن ±5 م (السطح يتليّن بالحفر والردم)
  const TS = new Float32Array(NG * NG); { const tmp = new Float32Array(NG * NG), R = 2;
    for (let i = 0; i < NG; i++) for (let j = 0; j < NG; j++) { let s = 0, n = 0; for (let d = -R; d <= R; d++) { const jj = j + d; if (jj >= 0 && jj < NG) { s += T[idx(i, jj)]; n++; } } tmp[idx(i, j)] = s / n; }
    for (let i = 0; i < NG; i++) for (let j = 0; j < NG; j++) { let s = 0, n = 0; for (let d = -R; d <= R; d++) { const ii = i + d; if (ii >= 0 && ii < NG) { s += tmp[idx(ii, j)]; n++; } } TS[idx(i, j)] = s / n; } }
  // ---------------- الجزء الفوكاني: «دبابيس شعر» مصمّمة بالمخروط الحاد (بين درب الزكزاك والوادي): أرجل على أقواس يكبر نص قطرها
  // شوية، ومنعطفات نصف دائرة (نص قطر 6.5 م) بالطرفين. الأرض تنحفر وتنردم تحتها (مصاطب مثل طرق الجبال الحقيقية)
  const D2 = Math.PI / 180, TH0 = 188 * D2, TH1 = 279 * D2, LEGS = [33, 46.5, 60, 73.5, 87, 100.5], HP = 7.5, KG = 0.0;
  const serp = []; const pp = (r, th) => serp.push([M.x + Math.cos(th) * r, M.z + Math.sin(th) * r]);
  { const ra0 = PL.ROAD_A, dth0 = 9 / LEGS[0]; for (let m = 0; m <= 8; m++) { const t = (m / 8) * Math.PI / 2; pp(M.RP + 0.5 + (LEGS[0] - M.RP - 0.5) * Math.sin(t), ra0 + (1 - Math.cos(t)) * dth0); } // من باب الساحة: لفّة ناعمة صوب أول رجل
    let th = ra0 + dth0, dir = 1;
    for (let k = 0; k < LEGS.length; k++) {
      const r0 = LEGS[k], tEnd = dir > 0 ? TH1 : TH0, n = Math.max(2, Math.ceil(Math.abs(tEnd - th) * r0 / 3));
      for (let m = 0; m <= n; m++) { const t = th + ((tEnd - th) * m) / n; pp(r0 + KG * Math.abs(t - th) * r0, t); }
      th = tEnd; const rEnd = r0 + KG * Math.abs(tEnd - (k === 0 ? ra0 : dir > 0 ? TH0 : TH1)) * r0;
      if (k === LEGS.length - 1) break;
      const r1 = LEGS[k + 1], rc = (rEnd + r1) / 2, hr = (r1 - rEnd) / 2; // منعطف: نص دائرة تطلع برّا الطرف بنص قطرها
      for (let m = 1; m < 12; m++) { const ph = (Math.PI * m) / 12, rr = rc - Math.cos(ph) * hr, dth = (Math.sin(ph) * HP) / rr * dir; pp(rr, th + dth); }
      dir = -dir;
    } }
  log('summit serpentine', serp.length, 'pts, ends at', (Math.hypot(serp[serp.length - 1][0] - M.x, serp[serp.length - 1][1] - M.z)).toFixed(0), 'm');
  // الأرجل محجوزة (الجزء التحتاني ما يعبرها)
  for (let k = 0; k < serp.length - 6; k++) mark(serp[k][0], serp[k][1], HW * 2 + 4, 1);
  // ---------------- الجزء الثاني: لولب ينزل مع خطوط الارتفاع حوالين الجبل (عكس عقارب الساعة)، بين حلقة درب الزكزاك ودرب السفح،
  // ثم يطلع برّا من الشمال الغربي (ما يعبر أي درب مشي) ويكمّل لولب لحد مصطبة الغيم
  const Ar = (th) => { // نص قطر درب السفح (A) بهالزاوية (أو 1e9 إذا ماكو)
    let b = 1e9; for (const p of M.A.pts) { let da = Math.atan2(p.z - M.z, p.x - M.x) - th; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 0.03) b = Math.min(b, Math.hypot(p.x - M.x, p.z - M.z)); } return b; };
  const hAt = (r, th) => { if (r < M.foot) return M.prof(r); let s2 = 0, n2 = 0; for (let q = -2; q <= 2; q++) { const t2 = th + (q * 6) / r; s2 += G.H(M.x + Math.cos(t2) * r, M.z + Math.sin(t2) * r); n2++; } return s2 / n2; };
  const okAt = (x, z) => F[idx(toI(x), toJ(z))] !== 1;
  function spiral(r0, th0, h0, dirTh, grade, rMinF, rMaxF, stop) {
    const out = []; let r = r0, th = th0, h = h0;
    for (let it = 0; it < 4000; it++) {
      const ds = 2; th += (dirTh * ds) / r; const want = h - grade * ds;
      // أحسن نص قطر: الأرض بمستوى «want» (ضمن الحدود ولا يرجع لجوّه)
      let best = r, be = 1e9; const lo = Math.max(r - 0.3, rMinF(th)), hi = Math.min(r + 1.2, rMaxF(th));
      for (let rr = lo; rr <= hi; rr += 0.05) { const e = Math.abs(hAt(rr, th) - want) + 0.01 * (hi - rr); if (e < be) { be = e; best = rr; } }
      r = Math.max(lo, Math.min(hi, best)); h = Math.max(want, hAt(r, th) - 3); // إذا ما لگه أوطى: يمشي شبه مستوي
      out.push([M.x + Math.cos(th) * r, M.z + Math.sin(th) * r]);
      if (stop(r, th)) break;
    }
    return { out, r, th, h };
  }
  const E0 = serp[serp.length - 1]; let r1 = Math.hypot(E0[0] - M.x, E0[1] - M.z), th1 = Math.atan2(E0[1] - M.z, E0[0] - M.x); if (th1 < 0) th1 += 2 * Math.PI;
  const g101 = M.gullies[1], g58 = M.gullies[2], g118 = M.gullies[0], DEG = Math.PI / 180;
  const minR1 = (th) => { let m = 0; for (const g of [g101, g58]) { let da = th - g.a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 0.5) m = Math.max(m, g.r1 + 12); } return m; };
  const maxR1 = (th) => { let m = Ar(th) - 38; let da = th - g118.a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 0.35) m = Math.min(m, g118.r0 - 14); return Math.max(m, 60); };
  const sp1 = spiral(r1, th1, M.prof(r1), -1, 0.085, minR1, maxR1, (r, th) => { let a = th / DEG; return a < -28; });
  const maze0 = 203 * DEG, maze1 = 296 * DEG;
  const minR2 = (th) => { let a = ((th / DEG) % 360 + 360) % 360; return a > 195 && a < 300 ? 122 * M.S + 40 : 0; };
  const sp2 = spiral(sp1.r, sp1.th, sp1.h, -1, 0.095, minR2, () => M.edge + 30, (r) => r > M.edge + 18);
  log('summit spirals', sp1.out.length * 2, 'm +', sp2.out.length * 2, 'm, foot r', sp2.r.toFixed(0), 'θ', ((sp2.th / DEG) % 360).toFixed(0));
  let way = serp.concat(sp1.out, sp2.out);
  for (const [x, z] of way) if (!okAt(x, z)) { /* تشخيص */ }
  const bad = way.filter(([x, z], k) => k > serp.length && !okAt(x, z)).length; log('summit road blocked pts', bad);
  const simp = (P, tol) => { const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const rec = (i0, i1) => { let md = 0, mi = -1; const [ax, az] = P[i0], [bx, bz] = P[i1], L = Math.hypot(bx - ax, bz - az) || 1; for (let i = i0 + 1; i < i1; i++) { const d = Math.abs((P[i][0] - ax) * (bz - az) - (P[i][1] - az) * (bx - ax)) / L; if (d > md) { md = d; mi = i; } } if (md > tol && mi > 0) { keep[mi] = 1; rec(i0, mi); rec(mi, i1); } }; rec(0, P.length - 1); return P.filter((_, i) => keep[i]); };
  way = simp(way, 0.6);
  const pts = resample(way, 5, false, true);
  // نقاط ثابتة بالمقطع الطولي: باب الساحة (مستوى الساحة)، وعبور درب السفح (مستوى الدرب بالضبط)
  const fix = [];
  for (let k = 0; k < 3; k++) fix.push({ i: k, a: M.HS - SEA });
  let cross = null;
  pts.forEach((p, i) => { const q = M.nearest(p.x, p.z, null, 3); if (q && q.p.seg === M.A && q.d < q.p.hw + 1 && (!cross || q.d < cross.d)) cross = { i, d: q.d, a: q.y - SEA }; });
  if (cross) { for (let m = -1; m <= 1; m++) if (pts[cross.i + m]) fix.push({ i: cross.i + m, a: cross.a }); }
  const foot = pts[pts.length - 1];
  let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
  log('summit cone road', Math.round(L), 'm, crossing', cross ? `@${cross.i} a=${cross.a.toFixed(1)}` : 'none', 'foot', foot.x.toFixed(0), foot.z.toFixed(0));
  return { pts, fix, foot, cross };
}
