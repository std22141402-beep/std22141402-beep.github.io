// ⛰️ نطّة — مخطّط «طريق جبل الهيبة» اللولبي + مكان «ساحة الچنار» (node tools/mountainRoad.mjs)
//
// مثل طرق الجبال الحقيقية: الطريق «يمشي ويّا خطوط الارتفاع» بانحدار ثابت ~8.5٪، فيلف الجبل لولب (~3 لفّات) من قدمه لحد القمة،
// يدخل بالوديان ويطلع على الأكتاف (مثل الطبيعة)، والأرض تنحفر بجهة الجبل وتنردم بجهة الوادي (مصطبة).
// الجزء التحتاني من «طريق القمة» القديم (برّا الجبل) يبقى مثل ما هو ويرتبط بالشبكة؛ نبدّل بس اللي جوّه الجبل.
// يكتب: src/world/roadNet.js (طريق القمة) و src/world/mountainPlan.js (مستوى القمة ومكان الساحة).
import { writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), W = join(here, '../src/world');
const log = (...a) => console.log('⛰️', ...a);

const SUMMIT_A = 874, GRADE = 0.092, RIN = 1300, HW = 4, PL_R = 27;
globalThis.NATTA_PLAN = true; // بلا طرق معبّدة (الأرض الطبيعية)
globalThis.NATTA_MPLAN = { summitA: SUMMIT_A, plaza: null };
const { buildGeo } = await import('../src/world/geo.js');
const { ROAD_NET } = await import('../src/world/roadNet.js');
const G = buildGeo(), M = G.M, SEA = G.SEA;
const nat = (x, z) => G.H(x, z) - SEA;
const smoothA = (x, z) => { let s = 0, n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { s += nat(x + i * 7, z + j * 7) * (i || j ? 1 : 2); n += i || j ? 1 : 2; } return s / n; };

// ---------------- الجزء القديم برّا الجبل
const ri = ROAD_NET.roads.findIndex((r) => r.cls === 'summit'), old = ROAD_NET.roads[ri];
const OP = []; for (let k = 0; k < old.pts.length; k += 3) OP.push({ x: old.pts[k], z: old.pts[k + 1], a: old.pts[k + 2] });
// (إذا شغّلناه مرة ثانية: الطريق يبدي من القمة؛ ندوّر أول نقطة برّا RIN بالترتيب من القمة لبرّه)
let i0 = OP.findIndex((p, i) => i > 0 && Math.hypot(p.x - M.x, p.z - M.z) >= RIN && OP.slice(i).every((q) => Math.hypot(q.x - M.x, q.z - M.z) >= RIN - 60));
if (i0 < 0) throw new Error('no outer part');
const tail = OP.slice(i0), S = tail[0];
log('old road', OP.length, 'pts; keep outer', tail.length, 'from', S.x.toFixed(0), S.z.toFixed(0), 'a', S.a.toFixed(1));

async function plan(G) {
const M = G.M, nat = (x, z) => G.H(x, z) - G.SEA;
const smoothA = (x, z) => { let s = 0, n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { s += nat(x + i * 7, z + j * 7) * (i || j ? 1 : 2); n += i || j ? 1 : 2; } return s / n; };
// ---------------- اللولب: نمشي 4 م كل خطوة، الارتفاع المطلوب يزيد 8.5٪، ونختار نص القطر اللي الأرض بيه بنفس الارتفاع
const dirOld = { x: S.x - tail[1].x, z: S.z - tail[1].z }; // صوب الجبل
let th = Math.atan2(S.z - M.z, S.x - M.x), r = Math.hypot(S.x - M.x, S.z - M.z);
const tang = -Math.sin(th) * dirOld.x + Math.cos(th) * dirOld.z, DIR = tang >= 0 ? 1 : -1;
let h = S.a; const way = [[S.x, S.z, S.a]], DS = 4;
for (let it = 0; it < 20000; it++) {
  th += (DIR * DS) / r;
  const want = Math.min(h + GRADE * DS, SUMMIT_A - 3), span = DS * 1.5;
  let best = r, be = 1e9;
  for (let rr = Math.max(M.RP + 8, r - span); rr <= r + span; rr += 0.5) { const e = Math.abs(smoothA(M.x + Math.cos(th) * rr, M.z + Math.sin(th) * rr) - want) + 0.002 * Math.abs(rr - r); if (e < be) { be = e; best = rr; } }
  r = best; const tA = smoothA(M.x + Math.cos(th) * r, M.z + Math.sin(th) * r); if (tA > h - 2.5) h = want;
  way.push([M.x + Math.cos(th) * r, M.z + Math.sin(th) * r, h]); // الأرض لحگت: نصعد. (إذا الأرض أوطى: الطريق يمشي مستوي لحد ما يلحگها — بلا ردم كبير)
  if (h >= SUMMIT_A - 3 || r < M.RP + 14) break;
}
log('spiral raw', way.length * DS, 'm, end r', r.toFixed(0), 'h', h.toFixed(0), 'turns', (Math.abs(th - Math.atan2(S.z - M.z, S.x - M.x)) / (2 * Math.PI)).toFixed(2));
// الدخول لساحة القمة: من آخر نقطة لحافة الساحة
{ const e = way[way.length - 1], a = Math.atan2(e[1] - M.z, e[0] - M.x), rr = Math.hypot(e[0] - M.x, e[1] - M.z);
  const n = 24; for (let k = 1; k <= n; k++) { const t = k / n, u = t * t * (3 - 2 * t), r2 = lerp(rr, M.RP - 2, u), a2 = a + DIR * 0.95 * t; way.push([M.x + Math.cos(a2) * r2, M.z + Math.sin(a2) * r2, lerp(h, SUMMIT_A, t)]); } }
function lerp(a, b, t) { return a + (b - a) * t; }
// ---------------- تنعيم (أقل نص قطر ~35 م) وإعادة تقسيم كل 5 م
let P = way.map(([x, z, a]) => ({ x, z, a }));
for (let pass = 0; pass < 22; pass++) { const Q = P.map((p) => ({ ...p })); for (let k = 2; k < P.length - 2; k++) { Q[k].x = P[k].x * 0.4 + (P[k - 1].x + P[k + 1].x) * 0.24 + (P[k - 2].x + P[k + 2].x) * 0.06; Q[k].z = P[k].z * 0.4 + (P[k - 1].z + P[k + 1].z) * 0.24 + (P[k - 2].z + P[k + 2].z) * 0.06; } P = Q; }
const res = [P[0]]; { let acc = 0; for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], l = Math.hypot(b.x - a.x, b.z - a.z); let d = 5 - acc; while (d <= l) { const t = d / l; res.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, a: a.a + (b.a - a.a) * t }); d += 5; } acc = l - (d - 5); } res.push(P[P.length - 1]); }
let L = 0; res.forEach((p, i) => { if (i) L += Math.hypot(p.x - res[i - 1].x, p.z - res[i - 1].z); p.s = L; });
// المقطع الطولي: انحدار ثابت من بداية الجبل لحد القمة، والآخر 40 م مستوي (مدخل الساحة)
// المقطع الطولي: ارتفاع اللولب (بيه المستوي إذا الأرض أوطى) مليّن ±40 م، وبحد انحدار 11٪، وآخره بالضبط مستوى الساحة
{ const A0 = res.map((p) => p.a); for (let k = 0; k < res.length; k++) { let s2 = 0, n2 = 0; for (let q = -8; q <= 8; q++) { const j = Math.min(res.length - 1, Math.max(0, k + q)); s2 += A0[j]; n2++; } res[k].a = s2 / n2; }
  res[0].a = S.a; res[res.length - 1].a = SUMMIT_A; for (let k = res.length - 2; k >= res.length - 9; k--) res[k].a = SUMMIT_A;
  for (let k = 1; k < res.length; k++) res[k].a = Math.min(res[k].a, res[k - 1].a + 0.11 * 5); for (let k = res.length - 2; k >= 0; k--) res[k].a = Math.max(res[k].a, res[k + 1].a - 0.11 * 5); }
const g = (SUMMIT_A - S.a) / L;
let cut = 0, fill = 0, rmin = 1e9; for (let k = 1; k < res.length - 1; k++) { const p = res[k], d = p.a - nat(p.x, p.z); if (d > fill) fill = d; if (-d > cut) cut = -d; const a = res[k - 1], b = res[k + 1], ux = p.x - a.x, uz = p.z - a.z, vx = b.x - p.x, vz = b.z - p.z, cr = Math.abs(ux * vz - uz * vx) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1); const R2 = cr > 1e-4 ? 5 / (2 * Math.asin(Math.min(1, cr)) || 1e-3) : 1e9; if (k > 3 && k < res.length - 6 && R2 < rmin) { rmin = R2; globalThis.RMK = `s${Math.round(p.s)} r${Math.round(Math.hypot(p.x - M.x, p.z - M.z))}`; } }
{ const rep = []; for (let k = 1; k < res.length - 1; k++) { const p = res[k], d = p.a - nat(p.x, p.z); if (Math.abs(d) > 18) rep.push(`s${Math.round(p.s)} r${Math.round(Math.hypot(p.x - M.x, p.z - M.z))} d${d.toFixed(0)}`); } log('big cut/fill', rep.length, rep.filter((_, i) => i % 6 === 0).slice(0, 30).join(' | ')); }
log('road', Math.round(L), 'm, grade', (g * 100).toFixed(1) + '%', 'max cut', cut.toFixed(1), 'max fill', fill.toFixed(1), 'min radius ~', rmin.toFixed(0), globalThis.RMK);

// ---------------- 🌳 ساحة الچنار: جنب الطريق (جهة الوادي) بالنص الثاني من الجبل، على كتف (أقل ردم)، ووجهها للبحر والخليج
let bestP = null;
for (let k = 8; k < res.length - 8; k++) {
  const p = res[k]; if (p.a < 360 || p.a > 680) continue;
  const a = res[k - 2], b = res[k + 2], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1; let nx = -tz / l, nz = tx / l;
  if (Math.hypot(p.x + nx - M.x, p.z + nz - M.z) < Math.hypot(p.x - M.x, p.z - M.z)) { nx = -nx; nz = -nz; } // برّه (جهة الوادي)
  const cx = p.x + nx * (HW + 3 + PL_R), cz = p.z + nz * (HW + 3 + PL_R);
  let fillSum = 0, worst = 0; for (let q = 0; q < 16; q++) { const an = (q / 16) * 2 * Math.PI; for (const rr of [0, PL_R * 0.5, PL_R]) { const d = p.a - nat(cx + Math.cos(an) * rr, cz + Math.sin(an) * rr); fillSum += Math.abs(d); worst = Math.max(worst, Math.abs(d)); } }
  const thc = Math.atan2(cz - M.z, cx - M.x), view = Math.cos(thc); // +x = الشمال (الخليج والفجر)
  const near = res.some((q) => Math.abs(q.s - p.s) > 150 && Math.hypot(q.x - cx, q.z - cz) < PL_R + 60); // لفّة ثانية قريبة؟
  const score = fillSum / 48 + worst * 0.5 - view * 3 - Math.min(p.a, 560) * 0.01 + (near ? 1e3 : 0);
  (globalThis.CANDS = globalThis.CANDS || []).push({ k, a: Math.round(p.a), worst: +worst.toFixed(1), mean: +(fillSum / 48).toFixed(1), score: +score.toFixed(1) });
  if (!bestP || score < bestP.score) bestP = { k, score, x: cx, z: cz, a: p.a, worst, face: Math.atan2(p.z - cz, p.x - cx) };
}
{ const c = (globalThis.CANDS || []).sort((a, b) => a.score - b.score); log('plaza cands', JSON.stringify(c.slice(0, 6))); }
log('plaza', bestP && `@${bestP.k} (${bestP.x.toFixed(0)}, ${bestP.z.toFixed(0)}) a=${bestP.a.toFixed(0)} worst fill ${bestP.worst.toFixed(1)}`);

globalThis.CANDS = [];
return { res, bestP, g, L };
}
let { res, bestP, g, L } = await plan(G);
// المرة الثانية: نخلي كتف طبيعي عريض (مصطبة) بمكان الساحة بنفس مستوى الطريق، ونعيد التخطيط عليه
globalThis.NATTA_MPLAN = { summitA: SUMMIT_A, plaza: null, bench: { x: +bestP.x.toFixed(1), z: +bestP.z.toFixed(1), a: +bestP.a.toFixed(2), r: 110 } };
const G2 = buildGeo(); ({ res, bestP, g, L } = await plan(G2));
// ---------------- نكتب
const outPts = []; const push = (x, z, a) => outPts.push(+x.toFixed(1), +z.toFixed(1), +a.toFixed(2));
for (let k = res.length - 1; k >= 0; k--) push(res[k].x, res[k].z, res[k].a); // من القمة لبرّه (مثل القديم)
for (let k = 1; k < tail.length; k++) push(tail[k].x, tail[k].z, tail[k].a);
ROAD_NET.roads[ri] = { ...old, pts: outPts };
const keepIn = (o) => !(o.road === ri && Math.hypot(o.x - M.x, o.z - M.z) < RIN);
ROAD_NET.welcome = ROAD_NET.welcome.filter(keepIn); ROAD_NET.culverts = ROAD_NET.culverts.filter(keepIn); ROAD_NET.signs = ROAD_NET.signs.filter((s) => Math.hypot(s.x - M.x, s.z - M.z) >= RIN);
const src = readFileSync(join(W, 'roadNet.js'), 'utf8'), head = src.slice(0, src.indexOf('export const ROAD_NET'));
writeFileSync(join(W, 'roadNet.js'), head + 'export const ROAD_NET = ' + JSON.stringify(ROAD_NET) + ';\n');
const planOut = { summitA: SUMMIT_A, bench: globalThis.NATTA_MPLAN.bench, grade: +g.toFixed(4), length: Math.round(L), plaza: bestP ? { x: +bestP.x.toFixed(1), z: +bestP.z.toFixed(1), a: +bestP.a.toFixed(2), r: PL_R, face: +bestP.face.toFixed(3), roadK: res.length - 1 - bestP.k } : null };
writeFileSync(join(W, 'mountainPlan.js'), '// ⛰️ خطة جبل الهيبة — ملف متولّد من natta/tools/mountainRoad.mjs (لا تعدّله باليد)\nexport const MOUNTAIN_PLAN = ' + JSON.stringify(planOut) + ';\n');
log('wrote roadNet.js + mountainPlan.js', JSON.stringify(planOut));
