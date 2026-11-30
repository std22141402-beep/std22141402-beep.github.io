// 🍒 شجرة الكرز الواقعية (منقولة من نموذجك ومخففة للعبة): جذع وأغصان أنابيب منحنية بقشرة بنية محمرة وعدسات أفقية،
// جذور طالعة، ورق متبادل بيضوي مسنن (عنق + نصل مطوي شوية) بدرجات خضر، وعناقيد كرز (2–3 حبات) على أعناق خضر طويلة.
// الفصل: صيف (ثمر، بلا زهر). كله لون رؤوس (vertexColors) حتى يتجمع بشكل واحد ويتكرر بالبساتين بسرعة.
import { BufferGeometry, Float32BufferAttribute, CatmullRomCurve3, Vector3, Quaternion, Matrix4, Color, SphereGeometry, CylinderGeometry, Euler } from 'three';
import { merge, paint } from '../lib3d.js';

const Y = new Vector3(0, 1, 0);
export function cherryTree(seed = 11, q = 1) {
  let s = seed, s2 = seed * 7 + 3; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }, R = (a, b) => a + (b - a) * rnd();
  const rnd2 = () => { s2 = (s2 * 48271) % 2147483647; return (s2 - 1) / 2147483646; }, R2 = (a, b) => a + (b - a) * rnd2(); // الورق والثمر (حتى القريب والبعيد نفس الأغصان)
  const V = (x, y, z) => new Vector3(x, y, z), parts = [], col = new Color();
  // القشرة: بني محمر وعليه عدسات أفقية فاتحة (حلقات لون)، والأغصان الصغيرة أحمر أفتح
  const barkCol = (c, y, a, twig) => { const len = Math.sin(y * 19 + a * 2) > 0.86, band = Math.sin(y * 7.3) > 0.93; c.set(twig ? '#7E3F2C' : '#5A2F22'); if (len) c.lerp(col.set('#C9A58A'), twig ? 0.25 : 0.45); else if (band) c.lerp(col.set('#9C7564'), 0.3); return c; };
  function tube(pts, r0, r1, seg, rad, tw, fl, twig) {
    const c = new CatmullRomCurve3(pts), fr = c.computeFrenetFrames(seg, false), P = [], C = [], I = [], cc = new Color();
    for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPointAt(t), r_ = (r0 + (r1 - r0) * t) * (1 + 0.1 * Math.sin(t * 8 + tw));
      for (let j = 0; j <= rad; j++) { const a = (j / rad) * 6.2832 + tw * t, r = r_ * (1 + fl * Math.cos(a * 3)), n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
        P.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); barkCol(cc, p.y + n.y * r, a, twig); C.push(cc.r, cc.g, cc.b); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('color', new Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    parts.push(g.toNonIndexed()); return c;
  }
  // الورقة: عنق رفيع (بيه لون محمر) + نصل بيضوي ينطوي من الوسط وينحني للراس
  const ROWS = q >= 2 ? 5 : q >= 1 ? 3 : 1;
  const leafBase = (() => { const P = []; for (let r = 0; r <= ROWS; r++) { const t = r / ROWS, u = Math.max(0, (t - 0.22) / 0.78), w = t < 0.22 ? 0.014 : 0.19 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 1.1) + 0.01; P.push([[-w, t, w * 0.45 + t * t * 0.35], [0, t, t * t * 0.35], [w, t, w * 0.45 + t * t * 0.35]]); } return P; })();
  const Mx = new Matrix4(), Qa = new Quaternion(), Qb = new Quaternion(), vv = new Vector3(), LP = [], LC = [], LN = [];
  function leaf(p, d, phi, sz, nw) {
    const u = d.clone().cross(Y); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); const v = d.clone().cross(u), ld = d.clone().multiplyScalar(0.4).addScaledVector(u, Math.cos(phi) * 0.85).addScaledVector(v, Math.sin(phi) * 0.85); ld.y -= 0.3; ld.normalize();
    Qa.setFromUnitVectors(Y, ld); Qb.setFromAxisAngle(Y, R2(0, 6.28)); Qa.multiply(Qb); const k = sz * R2(0.75, 1.25); Mx.compose(p, Qa, V(k, k, k));
    const base = new Color().setHSL(nw ? R2(0.19, 0.24) : R2(0.24, 0.31), R2(0.4, 0.65), nw ? R2(0.5, 0.6) : R2(0.3, 0.42)), mid = base.clone().offsetHSL(0, 0, 0.08), pet = new Color('#8E3A26');
    const pts = leafBase.map((row) => row.map(([x, y, z]) => vv.set(x, y, z).applyMatrix4(Mx).toArray()));
    const pc = (r, j) => (r === 0 ? pet : j === 1 ? mid : base);
    for (let r = 0; r < ROWS; r++) for (let j = 0; j < 2; j++) {
      const a = pts[r][j], b = pts[r][j + 1], c = pts[r + 1][j], d2 = pts[r + 1][j + 1];
      for (const tri of [[[a, r, j], [c, r + 1, j], [b, r, j + 1]], [[b, r, j + 1], [c, r + 1, j], [d2, r + 1, j + 1]]]) for (const [pp, rr, jj] of tri) { LP.push(...pp); const cc = pc(rr, jj); LC.push(cc.r, cc.g, cc.b); }
    }
  }
  // الأغصان: نفس شجرة نموذجك (6 → 4 → 3)، والورق أقل عدد وأكبر شوية حتى تبقى خفيفة
  const spots = [], kids = [6, 4, 3, 0], LNr = q >= 2 ? [0, 10, 22, 34] : q >= 1 ? [0, 8, 16, 24] : [0, 4, 7, 9], LEN = [1.9, 1.9, 1.15, 0.65].map((l) => l * 1.08), LSZ = q >= 1 ? 0.15 : 0.2; // الورقة بالعنق ~13–17 سم (حقيقية)
  const SEG = [6, 4, 4, 3], RAD = q >= 2 ? [12, 7, 5, 4] : q >= 1 ? [9, 6, 4, 3] : [7, 5, 3, 3];
  function branch(st, d, dep, r) {
    const len = LEN[dep] * R(0.85, 1.12), n = SEG[dep], p = st.clone(), dd = d.clone(), pts = [st.clone()];
    for (let i = 0; i < n; i++) { dd.x += R(-0.18, 0.18); dd.z += R(-0.18, 0.18); dd.y += dep > 1 ? R(-0.18, 0.04) : dep ? R(-0.08, 0.06) : R(-0.01, 0.05); dd.normalize(); p.addScaledVector(dd, len / n); pts.push(p.clone()); }
    const tw = R(0, 3), c = q < 1 && dep === 3 ? new CatmullRomCurve3(pts) : tube(pts, r, r * 0.55, n * (dep > 1 ? (q >= 1 ? 2 : 1) : 3), RAD[dep], tw, dep ? 0 : 0.03, dep > 1);
    if (dep >= 1) for (let i = 0, ph = R2(0, 6); i < LNr[dep]; i++) { const t = R2(0.08, 1), q2 = c.getPointAt(t), tg = c.getTangentAt(t); leaf(q2, tg, ph, LSZ); ph += 2.4; }
    if (dep >= 2) { const e = pts[n], tg = c.getTangentAt(1); for (let i = 0; i < (q >= 1 ? 3 : 1); i++) leaf(e, tg, i * 2.1, LSZ * 0.9, 1); spots.push({ p: e.clone(), d: tg.clone() }); for (let i = 0; i < 2; i++) { const t = R(0.3, 0.95); spots.push({ p: c.getPointAt(t), d: c.getTangentAt(t) }); } }
    for (let k = 0; k < kids[dep]; k++) { const t = dep ? R(0.3, 0.95) : R(0.7, 1), q2 = c.getPointAt(t), tg = c.getTangentAt(t), a = (k / 6) * 6.28 + R(-0.3, 0.3);
      const nd = dep ? tg.clone().multiplyScalar(0.6).add(V(R(-1, 1), R(-0.4, 0.9) + 0.2, R(-1, 1)).multiplyScalar(0.85)) : k ? V(Math.cos(a) * 0.55, R(0.9, 1.3), Math.sin(a) * 0.55) : V(R(-0.15, 0.15), 1, R(-0.15, 0.15));
      nd.y = Math.max(nd.y, -0.1); branch(q2, nd.normalize(), dep + 1, r * (1 - 0.5 * t) * (dep ? 0.62 : 0.8)); }
  }
  branch(V(0, 0, 0), V(0.03, 1, 0.02).normalize(), 0, 0.16); // قطر الجذع ~32 سم
  // الجذور طالعة من الأرض
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(-0.2, 0.2), pt = [V(Math.cos(a) * 0.1, 0.18, Math.sin(a) * 0.1), V(Math.cos(a) * 0.3, 0.07, Math.sin(a) * 0.3), V(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6), V(Math.cos(a) * 0.85, -0.05, Math.sin(a) * 0.85)]; tube(pt, 0.11, 0.025, 5, 5, R(0, 3), 0, false); }
  { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(LP, 3)); g.setAttribute('color', new Float32BufferAttribute(LC, 3)); g.computeVertexNormals();
    // الورق: النورمال يميل لبرّا التاج (إضاءة ناعمة مثل الورق الحقيقي)
    const p = g.attributes.position, nm = g.attributes.normal; for (let i = 0; i < p.count; i++) { vv.set(p.getX(i), p.getY(i) - 3.2, p.getZ(i)).normalize(); nm.setXYZ(i, nm.getX(i) * 0.4 + vv.x * 0.6, nm.getY(i) * 0.4 + vv.y * 0.6 + 0.25, nm.getZ(i) * 0.4 + vv.z * 0.6); }
    parts.push(g); }
  // 🍒 الكرز: حبات حمرة غامقة/فاتحة/نص مستوية، كل عنقود 2–3 حبات على أعناق خضر 10 سم (أكبر شوية من الحقيقي حتى تبين)
  const pick = (n, md, test) => { const o = [], a = spots.filter(test).sort(() => rnd() - 0.5); for (const q2 of a) { if (o.length >= n) break; if (o.every((z) => z.p.distanceTo(q2.p) > md)) o.push(q2); } return o; };
  const COLS = ['#47020A', '#8C0812', '#BF4710'], CK = 0.42, qq = new Quaternion(), mm = new Matrix4(); // 🍒 حبة الكرز ~2.4 سم قطر وعنقها ~4 سم (حقيقية)
  const berry = () => { const sg = new SphereGeometry(1, q >= 2 ? 10 : q >= 1 ? 6 : 5, q >= 2 ? 7 : q >= 1 ? 4 : 3), p = sg.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.08 * y; x *= k * 0.95; z *= k; y -= 0.2 * Math.exp(-(x * x + z * z) * 12) * (y > 0 ? 1 : 0); y *= 0.95; p.setXYZ(i, x, y, z); } sg.computeVertexNormals(); return sg; };
  for (const sp of pick(q >= 2 ? 90 : q >= 1 ? 70 : 20, 0.42, (z) => z.p.y > 1.8 && Math.hypot(z.p.x, z.p.z) > 0.7)) {
    const v = rnd() < 0.6 ? 0 : rnd() < 0.75 ? 1 : 2;
    for (let i = 0, n = q < 1 ? 2 : rnd() < 0.5 ? 4 : 3; i < n; i++) {
      qq.setFromEuler(new Euler(R(0.3, 1), R(0, 6.28), 0, 'YXZ')); const k = R(0.9, 1.15) * CK; mm.compose(sp.p, qq, V(k, k, k));
      const b = berry(); b.applyMatrix4(new Matrix4().compose(V(0, -0.13, 0), new Quaternion(), V(0.03, 0.03, 0.03))); b.applyMatrix4(mm); parts.push(paint(b, (c, x, y, z) => c.set(COLS[v]).offsetHSL(0, 0, (y - sp.p.y) * 2)));
      const st = new CylinderGeometry(0.0045, 0.0062, 0.1, 3, 1, true); st.translate(0, -0.05, 0); st.applyMatrix4(mm); parts.push(paint(st, '#2E4A0D'));
    }
  }
  for (const g of parts) if (!g.attributes.color) paint(g, '#5A2F22');
  return merge(parts);
}
