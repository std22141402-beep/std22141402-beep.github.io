// 🌺 شجرة الرمان الواقعية (منقولة من نموذجك بنفس التفصيل، ومقاساتها حقيقية):
// شجيرة متعددة السيقان (3 سيقان + خلفتين) ~4.5 م ارتفاع و~4 م عرض، قشرة رمادية مخددة ملتوية، أغصان شائكة،
// ورق رمحي لامع متقابل (3–8 سم) والجديد محمر، رمان حقيقي (قطر 8–11 سم) شبه سداسي بتاج كأس (6 سبلات) وخدود صفرة،
// زهر برتقالي أحمر (~4 سم) بكأس سميك و7 بتلات مجعدة وأسدية صفرة، وبراعم. الجذور طالعة من الأرض.
import { BufferGeometry, Float32BufferAttribute, CatmullRomCurve3, Vector3, Vector2, Quaternion, Matrix4, Color, SphereGeometry, CylinderGeometry, ConeGeometry, LatheGeometry } from 'three';
import { merge, paint } from '../lib3d.js';

const Y = new Vector3(0, 1, 0);
export function pomegranateTree(seed = 11, q = 1) {
  let s = seed, s2 = seed * 7 + 3; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }, R = (a, b) => a + (b - a) * rnd();
  const rnd2 = () => { s2 = (s2 * 48271) % 2147483647; return (s2 - 1) / 2147483646; }, R2 = (a, b) => a + (b - a) * rnd2(); // الورق والثمر (حتى القريب والبعيد نفس الأغصان)
  const V = (x, y, z) => new Vector3(x, y, z), parts = [], col = new Color();
  const G = 1.12; // 📏 حتى تطلع بطولها الحقيقي (~4.5 م) — الورق والثمر والزهر بحجمهم الحقيقي
  const barkCol = (c, y, a, twig) => { if (twig) return c.set('#7E4A32').lerp(col.set('#9A6046'), (Math.sin(a * 4 + y * 9) * 0.5 + 0.5) * 0.4);
    c.set('#5E5045'); const n = Math.sin(a * 6 + y * 17) * Math.sin(a * 3 - y * 7); if (n > 0.45) c.lerp(col.set('#2F271F'), 0.55); else if (n < -0.5) c.lerp(col.set('#8A7C70'), 0.35); return c; }; // قشرة مخددة
  function tube(pts, r0, r1, seg, rad, tw, fl, twig) {
    const c = new CatmullRomCurve3(pts), fr = c.computeFrenetFrames(seg, false), P = [], C = [], I = [], cc = new Color();
    for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPointAt(t), r_ = (r0 + (r1 - r0) * t) * (1 + 0.1 * Math.sin(t * 8 + tw));
      for (let j = 0; j <= rad; j++) { const a = (j / rad) * 6.2832 + tw * t, r = r_ * (1 + fl * Math.cos(a * 3)), n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
        P.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); barkCol(cc, p.y, a, twig); C.push(cc.r, cc.g, cc.b); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('color', new Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    parts.push(g.toNonIndexed()); return c;
  }
  // الورقة: رمحية (أعرض بالنص، مدببة)، تنطوي من الوسط وتنحني، عرق وسطي فاتح
  const ROWS = q >= 2 ? 4 : 2, leafRows = []; for (let r = 0; r <= ROWS; r++) { const t = ROWS === 2 ? [0, 0.38, 1][r] : r / ROWS, w = r === 0 || r === ROWS ? 0 : 0.17 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.8); /* رأس وقاعدة مدببة */ leafRows.push([[-w, t, w * 0.6 + t * t * 0.22], [0, t, t * t * 0.22], [w, t, w * 0.6 + t * t * 0.22]]); }
  const Mx = new Matrix4(), Qa = new Quaternion(), Qb = new Quaternion(), vv = new Vector3(), LP = [], LC = [];
  const CL = q >= 1 ? 2 : 1; // الورق يطلع عناقيد صغيرة على المهاميز (مثل الرمان الحقيقي)
  function leaf(p, d, phi, sz, nw, cl = CL) {
    const u = d.clone().cross(Y); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); const v = d.clone().cross(u), ld = d.clone().multiplyScalar(0.45).addScaledVector(u, Math.cos(phi) * 0.85).addScaledVector(v, Math.sin(phi) * 0.85); ld.y -= 0.12; ld.normalize();
    Qa.setFromUnitVectors(Y, ld); Qb.setFromAxisAngle(Y, R2(0, 6.28)); Qa.multiply(Qb); const k = sz * R2(0.75, 1.3); Mx.compose(p, Qa, V(k, k, k));
    const base = new Color().setHSL(nw ? R2(0.04, 0.1) : R2(0.2, 0.3), R2(0.5, 0.75), nw ? R2(0.38, 0.48) : R2(0.26, 0.38)), rib = base.clone().lerp(col.set('#D8EBA0'), 0.45);
    const pts = leafRows.map((row) => row.map(([x, y, z]) => vv.set(x, y, z).applyMatrix4(Mx).toArray()));
    for (let r = 0; r < ROWS; r++) for (let j = 0; j < 2; j++) {
      const a = pts[r][j], b = pts[r][j + 1], c = pts[r + 1][j], d2 = pts[r + 1][j + 1];
      for (const tri of r === 0 ? [[[b, j + 1], [c, j], [d2, j + 1]]] : r === ROWS - 1 ? [[[a, j], [c, j], [b, j + 1]]] : [[[a, j], [c, j], [b, j + 1]], [[b, j + 1], [c, j], [d2, j + 1]]]) for (const [pp, jj] of tri) { LP.push(...pp); const cc = jj === 1 ? rib : base; LC.push(cc.r, cc.g, cc.b); }
    }
    if (cl > 1) leaf(p.clone().addScaledVector(d, 0.025), d, phi + R2(0.35, 0.65), sz * 0.85, nw, cl - 1);
  }
  // الأغصان: 3 سيقان من الأرض (4 → 3 → 3) + خلفتين، وورق متقابل (زوج زوج)
  const spots = [], TH = [], kids = [4, 3, 3, 0], LNr = q >= 2 ? [0, 4, 14, 36] : q >= 1 ? [0, 5, 14, 24] : [0, 2, 6, 10], LEN = [2.3, 1.4, 0.85, 0.5].map((l) => l * G), SEG = [7, 4, 4, 3], RAD = q >= 1 ? [10, 6, 4, 3] : [7, 4, 3, 3], LSZ = q >= 1 ? 0.075 : 0.15; // البعيد (أكثر من 38 م) ورقه أكبر شوية حتى يبقى التاج مليان // الورقة ~5–9 سم
  function branch(st, d, dep, r) {
    const len = LEN[dep] * R(0.85, 1.15), n = SEG[dep], p = st.clone(), dd = d.clone(), pts = [st.clone()];
    for (let i = 0; i < n; i++) { dd.x += R(-0.28, 0.28); dd.z += R(-0.28, 0.28); dd.y += dep > 1 ? R(-0.22, 0.02) : dep ? R(-0.1, 0.07) : R(-0.02, 0.09); dd.normalize(); p.addScaledVector(dd, len / n); pts.push(p.clone()); }
    const tw = dep ? R(0, 6) : R(2, 5), c = q < 1 && dep === 3 ? new CatmullRomCurve3(pts) : tube(pts, r, r * 0.5, n * (dep > 1 ? (q >= 1 ? 2 : 1) : 3), RAD[dep], tw, dep ? 0 : 0.1, dep > 1);
    if (dep >= 1) for (let i = 0, ph = R2(0, 6); i < LNr[dep]; i++) { const t = R2(0.12, 1), q2 = c.getPointAt(t), tg = c.getTangentAt(t); leaf(q2, tg, ph, LSZ); leaf(q2, tg, ph + Math.PI, LSZ); ph += 1.57; }
    if (dep >= 2) { const e = pts[n], tg = c.getTangentAt(1); for (let i = 0; i < (q >= 1 ? 3 : 1); i++) leaf(e, tg, i * 2.1, LSZ * 0.95, 1); spots.push({ p: e.clone(), d: tg.clone() }); }
    if (dep >= 2) for (let i = 0; i < 3; i++) { const t = i < 2 ? R2(0.2, 0.95) : 1, q2 = c.getPointAt(t), tg = c.getTangentAt(t), o = i < 2 ? tg.clone().multiplyScalar(0.4).add(V(R2(-1, 1), R2(-0.3, 0.6), R2(-1, 1))).normalize() : tg.clone(), k = i < 2 ? R2(0.7, 1.1) : R2(1.1, 1.7); Qa.setFromUnitVectors(Y, o); TH.push(new Matrix4().compose(q2.clone().addScaledVector(o, 0.04 * k), Qa.clone(), V(k, k, k))); }
    for (let k = 0; k < kids[dep]; k++) { const t = R(0.3, 0.95), q2 = c.getPointAt(t), tg = c.getTangentAt(t), nd = tg.clone().multiplyScalar(0.6).add(V(R(-1, 1), R(-0.5, 0.9) + (dep ? 0.15 : 0.3), R(-1, 1)).multiplyScalar(0.9)); nd.y = Math.max(nd.y, -0.2); branch(q2, nd.normalize(), dep + 1, r * (1 - 0.5 * t) * 0.62); }
  }
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + R(-0.3, 0.3); branch(V(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12), V(Math.cos(a) * 0.38, 1, Math.sin(a) * 0.38).normalize(), 0, 0.17 - i * 0.01); }
  for (let i = 0; i < 2; i++) { const a = R(0, 6.28); branch(V(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5), V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(), 1, 0.05); }
  if (q >= 1) for (const m of TH) { const g = new ConeGeometry(0.012, 0.09, 3, 1, true); g.applyMatrix4(m); parts.push(paint(g, '#7E4A32')); } // 🌵 الأشواك
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(-0.2, 0.2), pt = [V(Math.cos(a) * 0.1, 0.18, Math.sin(a) * 0.1), V(Math.cos(a) * 0.3, 0.07, Math.sin(a) * 0.3), V(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6), V(Math.cos(a) * 0.85, -0.05, Math.sin(a) * 0.85)]; tube(pt, 0.09, 0.02, 5, 5, R(0, 3), 0, false); }
  { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(LP, 3)); g.setAttribute('color', new Float32BufferAttribute(LC, 3)); g.computeVertexNormals();
    let cy = 0; const p = g.attributes.position; for (let i = 0; i < p.count; i++) cy += p.getY(i); cy /= Math.max(1, p.count);
    const nm = g.attributes.normal; for (let i = 0; i < p.count; i++) { vv.set(p.getX(i), (p.getY(i) - cy) * 1.2, p.getZ(i)).normalize(); nm.setXYZ(i, nm.getX(i) * 0.35 + vv.x * 0.65, nm.getY(i) * 0.35 + vv.y * 0.65 + 0.2, nm.getZ(i) * 0.35 + vv.z * 0.65); }
    parts.push(g); }
  const pick = (n, md, test) => { const o = [], a = spots.filter(test).sort(() => rnd2() - 0.5); for (const q2 of a) { if (o.length >= n) break; if (o.every((z) => z.p.distanceTo(q2.p) > md)) o.push(q2); } return o; };
  // 🍎 الرمان: شبه سداسي، أحمر غامق وخدود صفرة/وردية، تاج كأس (رقبة + 6 سبلات)، وعنق — قطر 8–11 سم (حقيقي)
  const fruitGeo = (() => { const fg = new SphereGeometry(1, q >= 1 ? 14 : 6, q >= 1 ? 10 : 4), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) { let x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i); let k = 1 + 0.08 * y - 0.12 * Math.max(0, -y) * 0.8; k *= 1 + 0.035 * Math.cos(6 * Math.atan2(z, x)) * (1 - y * y); if (y > 0.9) k *= 1 - (y - 0.9) * 2.2; y = y * 0.92 + (y > 0.9 ? (y - 0.9) * 0.3 : 0); fp.setXYZ(i, x * k, y, z * k); }
    fg.computeVertexNormals(); return fg.toNonIndexed(); })();
  const TINTS = ['#FFFFFF', '#FFD9C4', '#FFECCC'].map((c) => new Color(c));
  const fr = pick(14, 0.6, (z) => z.p.y > 1.5 && z.p.y < 3.7 * G);
  fr.forEach((sp, i) => {
    const dc = V(R2(-1, 1), R2(-0.1, 1), R2(-1, 1)).normalize().addScaledVector(sp.d, 0.8).normalize(), r = R2(0.04, 0.055), tint = TINTS[i % 3];
    Qa.setFromUnitVectors(Y, dc); const M = new Matrix4().compose(sp.p.clone().addScaledVector(dc, 1.12 * r), Qa, V(r, r, r));
    const b = fruitGeo.clone(); const lp = b.attributes.position.clone(); b.applyMatrix4(M); parts.push(paint(b, (c, x, y, z, idx) => { const px = lp.getX(idx), py = lp.getY(idx), pz = lp.getZ(idx), n = 0.5 + 0.5 * Math.sin(px * 4.3 + py * 3.1) * Math.cos(pz * 5.2 + py * 2), t = Math.min(1, Math.max(0, (n - 0.35) * 1.6)) * (0.4 + 0.4 * Math.max(0, px * 0.7 + py * 0.5 + 0.2)); c.setRGB(0.52 + 0.4 * t, 0.03 + 0.22 * t, 0.05 + 0.03 * t).multiply(tint); }));
    if (q < 1) return; // من بعيد: الثمرة بس
    const ne = new CylinderGeometry(0.15, 0.24, 0.16, 8, 1, true); ne.translate(0, 1.0, 0); ne.applyMatrix4(M); parts.push(paint(ne, '#7A2418'));
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.2832 + 0.3, cn = new ConeGeometry(0.07, 0.3, 4); cn.rotateX(Math.sin(a) * 0.4); cn.rotateZ(-Math.cos(a) * 0.4); cn.translate(Math.cos(a) * 0.13, 1.17, Math.sin(a) * 0.13); cn.applyMatrix4(M); parts.push(paint(cn, '#7A2418')); }
    const st = new CylinderGeometry(0.05, 0.07, 1.12 + 0.2, 4, 1, true); st.translate(0, -1.0 - 0.56, 0); st.applyMatrix4(M); parts.push(paint(st, '#5A3A22'));
  });
  // 🌺 الزهر (~4 سم): كأس لحمي برتقالي أحمر + 6 أسنان، 7 بتلات مجعدة، أسدية صفرة — وبراعم
  if (q >= 1) {
    const calG = new LatheGeometry([[0, 0], [0.035, 0], [0.05, 0.08], [0.07, 0.18], [0.1, 0.26], [0.115, 0.3], [0.08, 0.31], [0, 0.3]].map((a) => new Vector2(a[0], a[1])), 6);
    const fl = (sp, bud) => { const dc = sp.d.clone().add(V(0, bud ? 0.4 : 0.5, 0)).normalize(); Qa.setFromUnitVectors(Y, dc); const M = new Matrix4().compose(sp.p, Qa, V(0.15, 0.15, 0.15)); // ×0.15 = الحجم الحقيقي
      const cg = calG.clone(); cg.applyMatrix4(M); parts.push(paint(cg, '#D0371C'));
      if (bud) { const b = new SphereGeometry(0.1, 6, 5); b.scale(1, 1.2, 1); b.translate(0, 0.36, 0); b.applyMatrix4(M); parts.push(paint(b, '#F0521F')); return; }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832, c = new ConeGeometry(0.04, 0.12, 4); c.translate(Math.cos(a) * 0.09, 0.34, Math.sin(a) * 0.09); c.applyMatrix4(M); parts.push(paint(c, '#D0371C')); }
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.2832 + R2(0, 0.5), pg = new SphereGeometry(0.1, 5, 3), pp = pg.attributes.position; for (let j = 0; j < pp.count; j++) pp.setXYZ(j, pp.getX(j) + R2(-0.02, 0.02), pp.getY(j) * 0.16 + R2(-0.025, 0.025), pp.getZ(j) * 1.5 + R2(-0.02, 0.02)); pg.computeVertexNormals();
        pg.rotateX(-0.7); pg.rotateY(-a + Math.PI / 2); pg.translate(Math.cos(a) * 0.11, 0.36, Math.sin(a) * 0.11); pg.applyMatrix4(M); parts.push(paint(pg, '#F0521F')); }
      for (let i = 0; i < 8; i++) { const a = R2(0, 6.28), h = R2(0.06, 0.12), m = new CylinderGeometry(0.004, 0.004, h, 3, 1, true); m.rotateX(Math.sin(a) * 0.4); m.rotateZ(-Math.cos(a) * 0.4); m.translate(Math.cos(a) * 0.04, 0.34 + h / 2, Math.sin(a) * 0.04); m.applyMatrix4(M); parts.push(paint(m, '#F2C230')); } };
    pick(14, 0.5, (z) => z.p.y > 1.3 && !fr.includes(z)).forEach((z) => fl(z, false));
    pick(7, 0.45, (z) => z.p.y > 1.3 && !fr.includes(z)).forEach((z) => fl(z, true));
  }
  return merge(parts);
}
