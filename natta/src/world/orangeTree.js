// 🍊 شجرة البرتقال الواقعية (منقولة من نموذجك بنفس التفصيل، ومقاساتها حقيقية):
// دائمة الخضرة بتاج مدوّر كثيف ~5 م ارتفاع و~4.5 م عرض، جذع رمادي بني قصير بأشواك على الأغصان، ورق بيضوي لامع أخضر غامق
// بعنق مجنّح وعرق وسطي فاتح، برتقال حقيقي (قطر 11–14 سم) بقشرة منقّطة وكأس أخضر وعنق، بعضه أخضر مصفر ما مستوي،
// وزهر أبيض بخمس بتلات وأسدية صفرة، وبراعم. الجذور طالعة من الأرض.
import { BufferGeometry, Float32BufferAttribute, CatmullRomCurve3, Vector3, Quaternion, Matrix4, Color, SphereGeometry, CylinderGeometry, ConeGeometry } from 'three';
import { merge, paint } from '../lib3d.js';

const Y = new Vector3(0, 1, 0);
export function orangeTree(seed = 11, q = 1) {
  let s = seed, s2 = seed * 7 + 3; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }, R = (a, b) => a + (b - a) * rnd();
  const rnd2 = () => { s2 = (s2 * 48271) % 2147483647; return (s2 - 1) / 2147483646; }, R2 = (a, b) => a + (b - a) * rnd2(); // الورق والثمر (حتى القريب والبعيد نفس الأغصان)
  const V = (x, y, z) => new Vector3(x, y, z), parts = [], col = new Color();
  const G = 1.15, GT = 2.3; // 📏 مقياس الأغصان حتى الشجرة تطلع بطولها الحقيقي (~5 م) — الورق والثمر بحجمهم الحقيقي ما يتكبّرون
  const barkCol = (c, y, a, twig) => { const n = Math.sin(a * 5 + y * 23) * 0.5 + 0.5; c.set(twig ? '#5E6236' : '#4F4136'); c.lerp(col.set(twig ? '#7C7D46' : '#6F5E4E'), n * 0.45); if (Math.sin(a * 13 + y * 3) > 0.8) c.lerp(col.set('#2E241C'), 0.35); return c; };
  function tube(pts, r0, r1, seg, rad, tw, fl, twig) {
    const c = new CatmullRomCurve3(pts), fr = c.computeFrenetFrames(seg, false), P = [], C = [], I = [], cc = new Color();
    for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPointAt(t), r_ = (r0 + (r1 - r0) * t) * (1 + 0.1 * Math.sin(t * 8 + tw));
      for (let j = 0; j <= rad; j++) { const a = (j / rad) * 6.2832 + tw * t, r = r_ * (1 + fl * Math.cos(a * 3)), n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
        P.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); barkCol(cc, p.y, a, twig); C.push(cc.r, cc.g, cc.b); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('color', new Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    parts.push(g.toNonIndexed()); return c;
  }
  // الورقة (من نموذجك): عنق مجنّح ضيق، نصل بيضوي ينطوي من الوسط، لامع أخضر غامق وعرق وسطي فاتح
  const ROWS = q >= 2 ? 3 : q >= 1 ? 2 : 1, leafRows = []; for (let r = 0; r <= ROWS; r++) { const t = r / ROWS, u = Math.max(0, (t - 0.17) / 0.83), w = t < 0.17 ? 0.03 + t * 0.1 : 0.2 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.75) + 0.02; leafRows.push([[-w, t, w * 0.5 + t * t * 0.2], [0, t, t * t * 0.2], [w, t, w * 0.5 + t * t * 0.2]]); }
  const Mx = new Matrix4(), Qa = new Quaternion(), Qb = new Quaternion(), vv = new Vector3(), LP = [], LC = [];
  function leaf(p, d, phi, sz, nw) {
    const u = d.clone().cross(Y); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); const v = d.clone().cross(u), ld = d.clone().multiplyScalar(0.45).addScaledVector(u, Math.cos(phi) * 0.85).addScaledVector(v, Math.sin(phi) * 0.85); ld.y -= 0.12; ld.normalize();
    Qa.setFromUnitVectors(Y, ld); Qb.setFromAxisAngle(Y, R2(0, 6.28)); Qa.multiply(Qb); const k = sz * R2(0.75, 1.25); Mx.compose(p, Qa, V(k, k, k));
    const base = new Color().setHSL(nw ? R2(0.17, 0.22) : R2(0.22, 0.3), R2(0.45, 0.7), nw ? R2(0.42, 0.52) : R2(0.17, 0.27)), rib = base.clone().lerp(col.set('#B4D27A'), 0.5);
    const pts = leafRows.map((row) => row.map(([x, y, z]) => vv.set(x, y, z).applyMatrix4(Mx).toArray()));
    for (let r = 0; r < ROWS; r++) for (let j = 0; j < 2; j++) {
      const a = pts[r][j], b = pts[r][j + 1], c = pts[r + 1][j], d2 = pts[r + 1][j + 1];
      for (const tri of [[[a, j], [c, j], [b, j + 1]], [[b, j + 1], [c, j], [d2, j + 1]]]) for (const [pp, jj] of tri) { LP.push(...pp); const cc = jj === 1 ? rib : base; LC.push(cc.r, cc.g, cc.b); }
    }
  }
  // الأغصان (7 → 4 → 4) والورق: نفس توزيع نموذجك، بعدد أقل شوية حتى تشتغل البساتين على التلفون
  // q: 2 = قريب كلش (تفصيل نموذجك)، 0 = من بعيد (نفس الشكل، ورق أقل وأكبر شوية)
  const spots = [], TH = [], kids = [7, 4, 3, 0], LNr = q >= 2 ? [0, 8, 16, 26] : q >= 1 ? [0, 6, 10, 14] : [0, 2, 4, 5], LEN = [1 * GT, 1.75 * G, 1.05 * G, 0.6 * G], SEG = [5, 4, 4, 3], RAD = q >= 2 ? [12, 7, 5, 3] : q >= 1 ? [8, 5, 3, 3] : [7, 4, 3, 3], LSZ = q >= 2 ? 0.17 : q >= 1 ? 0.2 : 0.27;
  function branch(st, d, dep, r) {
    const len = LEN[dep] * R(0.85, 1.15), n = SEG[dep], p = st.clone(), dd = d.clone(), pts = [st.clone()];
    for (let i = 0; i < n; i++) { dd.x += R(-0.2, 0.2); dd.z += R(-0.2, 0.2); dd.y += dep > 1 ? R(-0.2, 0) : dep ? R(-0.1, 0) : R(-0.01, 0.04); dd.normalize(); p.addScaledVector(dd, len / n); pts.push(p.clone()); }
    const tw = R(0, 3), c = q < 1 && dep === 3 ? new CatmullRomCurve3(pts) : tube(pts, r, r * 0.55, n * (dep > 1 ? (q >= 1 ? 2 : 1) : 3), RAD[dep], tw, dep ? 0 : 0.04, dep > 1);
    if (dep >= 1) for (let i = 0, ph = R2(0, 6); i < LNr[dep]; i++) { const t = R2(0.08, 1), q2 = c.getPointAt(t), tg = c.getTangentAt(t); leaf(q2, tg, ph, LSZ); ph += 2.4; }
    if (dep >= 2) { const e = pts[n], tg = c.getTangentAt(1); for (let i = 0; i < (q >= 2 ? 3 : 1); i++) leaf(e, tg, i * 2.1, LSZ * 0.92, 1); spots.push({ p: e.clone(), d: tg.clone() }); }
    if (dep === 1 || dep === 2) for (let i = 0; i < 2; i++) { const t = R2(0.2, 0.95), q2 = c.getPointAt(t), tg = c.getTangentAt(t), o = tg.clone().multiplyScalar(0.4).add(V(R2(-1, 1), R2(-0.3, 0.6), R2(-1, 1))).normalize(), k = R2(0.9, 1.4); Qa.setFromUnitVectors(Y, o); TH.push(new Matrix4().compose(q2.clone().addScaledVector(o, 0.04 * k), Qa.clone(), V(k, k, k))); }
    for (let k = 0; k < kids[dep]; k++) { const t = dep ? R(0.3, 0.95) : R(0.8, 1), q2 = c.getPointAt(t), tg = c.getTangentAt(t), a = (k / 7) * 6.28 + R(-0.2, 0.2);
      const nd = dep ? tg.clone().multiplyScalar(0.6).add(V(R(-1, 1), R(-0.5, 0.9) + 0.15, R(-1, 1)).multiplyScalar(0.9)) : k ? V(Math.cos(a) * 0.9, R(0.6, 1.1), Math.sin(a) * 0.9) : V(R(-0.2, 0.2), 1, R(-0.2, 0.2));
      nd.y = Math.max(nd.y, -0.25); branch(q2, nd.normalize(), dep + 1, r * (1 - 0.5 * t) * (dep ? 0.62 : 0.8)); }
  }
  branch(V(0, 0, 0), V(0.04, 1, 0.03).normalize(), 0, 0.22 * 1.15);
  // 🌵 الأشواك على الأغصان
  if (q >= 1) for (const m of TH) { const g = new ConeGeometry(0.012, 0.1, 3, 1, true); g.applyMatrix4(m); parts.push(paint(g, '#7C7D46')); }
  // الجذور
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(-0.2, 0.2), pt = [V(Math.cos(a) * 0.1, 0.18, Math.sin(a) * 0.1), V(Math.cos(a) * 0.3, 0.07, Math.sin(a) * 0.3), V(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6), V(Math.cos(a) * 0.85, -0.05, Math.sin(a) * 0.85)]; tube(pt, 0.11, 0.025, 5, 5, R(0, 3), 0, false); }
  { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(LP, 3)); g.setAttribute('color', new Float32BufferAttribute(LC, 3)); g.computeVertexNormals();
    let cy = 0; const p = g.attributes.position; for (let i = 0; i < p.count; i++) cy += p.getY(i); cy /= Math.max(1, p.count);
    const nm = g.attributes.normal; for (let i = 0; i < p.count; i++) { vv.set(p.getX(i), (p.getY(i) - cy) * 1.2, p.getZ(i)).normalize(); nm.setXYZ(i, nm.getX(i) * 0.35 + vv.x * 0.65, nm.getY(i) * 0.35 + vv.y * 0.65 + 0.2, nm.getZ(i) * 0.35 + vv.z * 0.65); } // تاج مدوّر: إضاءة ناعمة
    parts.push(g); }
  // 🍊 البرتقال بحجمه الحقيقي: كرة (قطر 11–14 سم) بقشرة منقّطة بغدد زيت، كأس أخضر و5 سبلات، عنق، وسُرّة — 1 من 6 أخضر مصفر
  const pick = (n, md, test) => { const o = [], a = spots.filter(test).sort(() => rnd() - 0.5); for (const q2 of a) { if (o.length >= n) break; if (o.every((z) => z.p.distanceTo(q2.p) > md)) o.push(q2); } return o; };
  const PEEL = [['#F2840F', '#C4620A', '#FFB449'], ['#EE7609', '#B85808', '#FFA63A'], ['#A9B630', '#7C8A1D', '#D4D96B']];
  const hS = new Vector3(), qF = new Quaternion();
  const fr0 = pick(q >= 1 ? 36 : 24, 0.38, (z) => z.p.y > 1 && z.p.y < 3.9 * G && Math.hypot(z.p.x, z.p.z) > 1);
  fr0.forEach((sp, i) => {
    const hd = V(R(-0.35, 0.35), -1, R(-0.35, 0.35)).normalize(), r = R(0.055, 0.07), P = PEEL[i % 6 === 0 ? 2 : i % 2], c0 = new Color(P[0]), c1 = new Color(P[1]), c2 = new Color(P[2]);
    qF.setFromUnitVectors(Y, hd.clone().negate()); const ctr = sp.p.clone().addScaledVector(hd, 1.19 * r), M = new Matrix4().compose(ctr, qF, hS.set(r, r, r));
    const b = new SphereGeometry(1, q >= 2 ? 14 : q >= 1 ? 9 : 6, q >= 2 ? 10 : q >= 1 ? 6 : 4); b.scale(1, 0.96, 1); b.applyMatrix4(M);
    parts.push(paint(b, (c, x, y, z) => { const n = Math.sin(x * 900 + y * 700) * Math.sin(z * 800 - x * 300); c.copy(c0); if (n > 0.55) c.lerp(c1, 0.6); else if (n < -0.6) c.lerp(c2, 0.5); }));
    const cal = new CylinderGeometry(0.09, 0.24, 0.07, 5); cal.translate(0, 0.97, 0); cal.applyMatrix4(M); parts.push(paint(cal, '#5C8A2C'));
    if (q >= 1) for (let k = 0; k < 5; k++) { const a = k * 1.2566, l = new SphereGeometry(0.11, 5, 3); l.scale(1.5, 0.25, 0.6); l.rotateY(-a); l.translate(Math.cos(a) * 0.2, 0.95, Math.sin(a) * 0.2); l.applyMatrix4(M); parts.push(paint(l, '#5C8A2C')); }
    const st = new CylinderGeometry(0.03, 0.045, 0.22 + 1.19 * 0.6, 4, 1, true); st.translate(0, 1.08 + 0.3, 0); st.applyMatrix4(M); parts.push(paint(st, '#5C8A2C'));
  });
  // 🌼 زهر أبيض (5 بتلات وأسدية صفرة) وبراعم
  const flo = (sp, sz, bud) => { const dc = sp.d.clone().add(V(0, 0.6, 0)).normalize(); qF.setFromUnitVectors(Y, dc); const M = new Matrix4().compose(sp.p, qF, hS.set(sz, sz, sz));
    if (bud) { const b = new SphereGeometry(0.035, 6, 4); b.scale(1, 1.4, 1); b.translate(0, 0.04, 0); b.applyMatrix4(M); parts.push(paint(b, '#E8F0D0')); }
    else { for (let i = 0; i < 5; i++) { const pg = new SphereGeometry(0.03, 6, 3); pg.scale(1.7, 0.25, 1); pg.rotateZ(0.3); pg.translate(0.03, 0, 0); pg.rotateY(i * 1.2566); pg.applyMatrix4(M); parts.push(paint(pg, '#FFFCF0')); }
      for (let i = 0; i < 6; i++) { const a = R(0, 6.28), hh = R(0.03, 0.05), m = new CylinderGeometry(0.004, 0.004, hh, 3, 1, true); m.rotateX(Math.sin(a) * 0.5); m.rotateZ(-Math.cos(a) * 0.5); m.translate(Math.cos(a) * 0.02, hh / 2 + 0.01, Math.sin(a) * 0.02); m.applyMatrix4(M); parts.push(paint(m, '#F3C21F')); } }
    const cup = new CylinderGeometry(0.03, 0.012, 0.02, 5); cup.applyMatrix4(M); parts.push(paint(cup, '#5C8A2C')); };
  const rest = spots.filter((z) => !fr0.includes(z));
  const fl = rest.filter((z) => z.p.y > 1.2).sort(() => rnd() - 0.5);
  if (q >= 1) { fl.slice(0, 22).forEach((z) => flo(z, R(0.9, 1.2), false)); fl.slice(22, 34).forEach((z) => flo(z, 1, true)); }
  for (const g of parts) if (!g.attributes.color) paint(g, '#4F4136');
  return merge(parts);
}
