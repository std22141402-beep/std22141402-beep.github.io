// 🌺 شجرة الرمان الواقعية (على شكل صورتك، ومقاساتها حقيقية):
// جذع واحد غليظ (~30 سم) فاتح رمادي مصفر خشن ملتوي لحد ~1.2 م، يتفرع لـ3 أفرع رئيسية مايلة لفوك وبرّه (شكل مزهرية)،
// وبعدها أغصان رفيعة طويلة واقفة لفوك كثيفة بالورق. الورق صغير بيضوي 4–8 سم، أخضر غامق والجديد أخضر مصفر وأطراف محمرة.
// رمان حقيقي (قطر 8–11 سم) معلّق بأطراف الأغصان: قسم مصفر برتقالي (بعده يستوي) وقسم أحمر مستوي، بتاج كأس (6 سبلات).
// زهر برتقالي أحمر (~4 سم) وبراعم. الارتفاع ~4–4.5 م والعرض ~4 م.
import { BufferGeometry, Float32BufferAttribute, CatmullRomCurve3, Vector3, Vector2, Quaternion, Matrix4, Color, SphereGeometry, CylinderGeometry, ConeGeometry, LatheGeometry } from 'three';
import { merge, paint } from '../lib3d.js';

const Y = new Vector3(0, 1, 0);
export function pomegranateTree(seed = 11, q = 1) {
  let s = seed, s2 = seed * 7 + 3; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }, R = (a, b) => a + (b - a) * rnd();
  const rnd2 = () => { s2 = (s2 * 48271) % 2147483647; return (s2 - 1) / 2147483646; }, R2 = (a, b) => a + (b - a) * rnd2(); /* الورق والثمر: حتى القريب والبعيد نفس الأغصان */
  const V = (x, y, z) => new Vector3(x, y, z), parts = [], col = new Color();
  const G = 1.18;
  // القشرة: الجذع والأفرع الكبيرة فاتحة رمادية مصفرة بشقوق طولية ليفية، والأغصان الصغيرة بنية محمرة
  const barkCol = (c, y, a, dep) => { if (dep >= 3) return c.set('#6E4E36').lerp(col.set('#8C6A48'), (Math.sin(a * 4 + y * 9) * 0.5 + 0.5) * 0.4);
    if (dep === 2) c.set('#8A7A66'); else c.set('#A89880'); const n = Math.sin(a * 9 + y * 3.5 + Math.sin(y * 11) * 0.8) * Math.sin(a * 4 - y * 6);
    if (n > 0.4) c.lerp(col.set('#5E5242'), 0.6); else if (n < -0.45) c.lerp(col.set('#CFC3AC'), 0.45); return c; };
  function tube(pts, r0, r1, seg, rad, tw, fl, dep) {
    const c = new CatmullRomCurve3(pts), fr = c.computeFrenetFrames(seg, false), P = [], C = [], I = [], cc = new Color();
    for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPointAt(t), r_ = (r0 + (r1 - r0) * t) * (1 + 0.08 * Math.sin(t * 9 + tw)) * (dep === 0 ? 1 + 0.35 * Math.pow(1 - t, 6) : 1);
      for (let j = 0; j <= rad; j++) { const a = (j / rad) * 6.2832 + tw * t, r = r_ * (1 + fl * Math.cos(a * 3 + t * 4) + fl * 0.5 * Math.sin(a * 7)), n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
        P.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); barkCol(cc, p.y, a, dep); C.push(cc.r, cc.g, cc.b); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('color', new Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    parts.push(g.toNonIndexed()); return c;
  }
  // الورقة: بيضوية متطاولة (عرضها ~ثلث طولها)، مطوية من العرق الوسطي ومقوسة — مثلثين بس (عرق فاتح)
  const Mx = new Matrix4(), Qa = new Quaternion(), Qb = new Quaternion(), vv = new Vector3(), LP = [], LC = [];
  const LV = [[0, 0, 0], [-0.19, 0.42, 0.1], [0, 1, 0.2], [0.19, 0.42, 0.1], [0, 0.42, 0.03]];
  const CL = q >= 1 ? 4 : 1; /* الورق يطلع عناقيد صغيرة على المهاميز */
  function leaf(p, d, phi, sz, nw, cl = CL) {
    const u = d.clone().cross(Y); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); const v = d.clone().cross(u), ld = d.clone().multiplyScalar(0.55).addScaledVector(u, Math.cos(phi) * 0.8).addScaledVector(v, Math.sin(phi) * 0.8); ld.y += 0.05; ld.normalize();
    Qa.setFromUnitVectors(Y, ld); Qb.setFromAxisAngle(Y, R2(0, 6.28)); Qa.multiply(Qb); const k = sz * R2(0.75, 1.3); Mx.compose(p, Qa, V(k, k, k));
    const h = R2(), base = new Color(); if (nw && h < 0.25) base.setHSL(R2(0.02, 0.06), R2(0.45, 0.6), R2(0.3, 0.38)); else if (nw || h < 0.1) base.setHSL(R2(0.16, 0.2), R2(0.55, 0.7), R2(0.34, 0.42)); else base.setHSL(R2(0.24, 0.3), R2(0.5, 0.7), R2(0.14, 0.24));
    const rib = base.clone().lerp(col.set('#B8D47A'), 0.22), pt = LV.map(([x, y, z]) => vv.set(x, y, z).applyMatrix4(Mx).toArray());
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) for (const i of [a, b, c]) { LP.push(...pt[i]); const cc = i === 1 || i === 3 ? base : rib; LC.push(cc.r, cc.g, cc.b); }
    if (cl > 1) leaf(p.clone().addScaledVector(d, 0.02), d, phi + R2(0.5, 1.1), sz * 0.85, nw, cl - 1);
  }
  // الهيكل: جذع ← 3 أفرع رئيسية ← 5 ← 4 ← 3 أغصان رفيعة (ورق متقابل زوج زوج)
  const spots = [], TH = [], kids = [3, 5, 4, 3, 0], LNr = q >= 2 ? [0, 3, 10, 16, 14] : q >= 1 ? [0, 4, 12, 22, 18] : [0, 2, 6, 9, 6];
  const LEN = [1.2, 1.35, 1.0, 0.62, 0.34].map((l) => l * G), SEG = [6, 5, 4, 3, 3], RAD = q >= 1 ? [12, 8, 5, 4, 3] : [8, 5, 4, 3, 3], LSZ = q >= 1 ? 0.065 : 0.2; /* الورقة ~4.5–8 سم (البعيد أكبر شوية حتى يبقى مليان) */
  function branch(st, d, dep, r) {
    const len = LEN[dep] * R(0.85, 1.15), n = SEG[dep], p = st.clone(), dd = d.clone(), pts = [st.clone()];
    for (let i = 0; i < n; i++) { dd.x += R(-0.22, 0.22); dd.z += R(-0.22, 0.22); dd.y += dep === 0 ? R(0, 0.12) : dep >= 3 ? R(-0.12, 0.06) : R(-0.04, 0.1); dd.normalize(); p.addScaledVector(dd, len / n); pts.push(p.clone()); }
    const tw = R(0, 6), skip = q < 1 && dep === 4, c = skip ? new CatmullRomCurve3(pts) : tube(pts, r, r * (dep ? 0.5 : 0.8), n * (dep > 2 ? (q >= 1 ? 2 : 1) : 3), RAD[dep], tw, dep < 2 ? 0.07 : 0, dep);
    if (dep >= 1) for (let i = 0, ph = R2(0, 6); i < LNr[dep]; i++) { const t = R2(dep === 1 ? 0.5 : 0.15, 1), q2 = c.getPointAt(t), tg = c.getTangentAt(t); leaf(q2, tg, ph, LSZ); leaf(q2, tg, ph + Math.PI, LSZ); ph += 1.57; }
    if (dep >= 3) { const e = pts[n], tg = c.getTangentAt(1); for (let i = 0; i < (q >= 1 ? 2 : 1); i++) leaf(e, tg, i * 3.1, LSZ * 0.8, 1); spots.push({ p: e.clone(), d: tg.clone(), m: c.getPointAt(0.6) }); }
    if (dep >= 3 && q >= 1) for (let i = 0; i < 2; i++) { const t = R2(0.2, 0.9), q2 = c.getPointAt(t), tg = c.getTangentAt(t), o = tg.clone().multiplyScalar(0.4).add(V(R2(-1, 1), R2(-0.3, 0.6), R2(-1, 1))).normalize(), k = R2(0.6, 1); Qa.setFromUnitVectors(Y, o); TH.push(new Matrix4().compose(q2.clone().addScaledVector(o, 0.03 * k), Qa.clone(), V(k, k, k))); }
    for (let k = 0; k < kids[dep]; k++) {
      if (dep === 0) { const a = k * 2.094 + R(-0.35, 0.35), t = R(0.86, 1), nd = V(Math.cos(a) * R(0.9, 1.2), 1, Math.sin(a) * R(0.9, 1.2)).normalize(); branch(c.getPointAt(t), nd, 1, 0.085); continue; } // الأفرع الرئيسية: مزهرية
      const t = R(0.3, 0.97), q2 = c.getPointAt(t), tg = c.getTangentAt(t), nd = tg.clone().multiplyScalar(0.7).add(V(R(-1, 1), R(-0.2, 0.8) + 0.35, R(-1, 1)).multiplyScalar(0.75)); nd.y = Math.max(nd.y, 0.05); branch(q2, nd.normalize(), dep + 1, r * (1 - 0.45 * t) * 0.6);
    }
  }
  branch(V(0, 0, 0), V(R(-0.12, 0.12), 1, R(-0.12, 0.12)).normalize(), 0, 0.15); // الجذع (قطره ~30 سم)
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + R(-0.2, 0.2), pt = [V(Math.cos(a) * 0.08, 0.14, Math.sin(a) * 0.08), V(Math.cos(a) * 0.22, 0.04, Math.sin(a) * 0.22), V(Math.cos(a) * 0.42, -0.04, Math.sin(a) * 0.42)]; tube(pt, 0.08, 0.02, 3, 5, R(0, 3), 0, 1); } // قاعدة الجذع
  if (q >= 1) for (const m of TH) { const g = new ConeGeometry(0.008, 0.06, 3, 1, true); g.applyMatrix4(m); parts.push(paint(g, '#6E4E36')); } // 🌵 الأشواك
  { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(LP, 3)); g.setAttribute('color', new Float32BufferAttribute(LC, 3)); g.computeVertexNormals();
    const p = g.attributes.position, nm = g.attributes.normal; for (let i = 0; i < p.count; i++) { vv.set(p.getX(i), (p.getY(i) - 2.9) * 1.1, p.getZ(i)).normalize(); nm.setXYZ(i, nm.getX(i) * 0.35 + vv.x * 0.65, nm.getY(i) * 0.35 + vv.y * 0.65 + 0.2, nm.getZ(i) * 0.35 + vv.z * 0.65); }
    parts.push(g); }
  const pick = (n, md, test) => { const o = [], a = spots.filter(test).sort(() => rnd2() - 0.5); for (const q2 of a) { if (o.length >= n) break; if (o.every((z) => z.p.distanceTo(q2.p) > md)) o.push(q2); } return o; };
  // 🍎 الرمان: شبه سداسي، معلّق بطرف الغصن والتاج لتحت/برّه — قطر 8–11 سم
  const fruitGeo = (() => { const fg = new SphereGeometry(1, q >= 1 ? 14 : 6, q >= 1 ? 10 : 4), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) { let x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i); let k = 1 + 0.08 * y - 0.12 * Math.max(0, -y) * 0.8; k *= 1 + 0.035 * Math.cos(6 * Math.atan2(z, x)) * (1 - y * y); if (y > 0.9) k *= 1 - (y - 0.9) * 2.2; y = y * 0.92 + (y > 0.9 ? (y - 0.9) * 0.3 : 0); fp.setXYZ(i, x * k, y, z * k); }
    fg.computeVertexNormals(); return fg.toNonIndexed(); })();
  const fr = pick(12, 0.55, (z) => z.p.y > 1.6 && z.p.y < 4.2 * G);
  fr.forEach((sp, i) => {
    const dc = V(R2(-1, 1), R2(-1.2, 0.1), R2(-1, 1)).normalize().addScaledVector(sp.d, 0.3).normalize(), r = R2(0.04, 0.055), rp = i % 2 ? R2(0.65, 1) : R2(0, 0.3); // نص الرمان بعده مصفر (مثل صورتك) ونص أحمر مستوي
    Qa.setFromUnitVectors(Y, dc); const M = new Matrix4().compose(sp.p.clone().addScaledVector(dc, 1.12 * r), Qa, V(r, r, r)), crown = rp > 0.5 ? '#7A2418' : '#9A6A22';
    const b = fruitGeo.clone(); const lp = b.attributes.position.clone(); b.applyMatrix4(M); parts.push(paint(b, (c, x, y, z, idx) => { const px = lp.getX(idx), py = lp.getY(idx), pz = lp.getZ(idx), n = 0.5 + 0.5 * Math.sin(px * 4.3 + py * 3.1) * Math.cos(pz * 5.2 + py * 2), t = Math.min(1, Math.max(0, (n - 0.35) * 1.6)) * (0.4 + 0.4 * Math.max(0, px * 0.7 + py * 0.5 + 0.2));
      c.setRGB(0.52 + 0.4 * t, 0.03 + 0.22 * t, 0.05 + 0.03 * t); col.setRGB(0.86 - 0.04 * t, 0.62 - 0.26 * t, 0.16 + 0.02 * t); c.lerp(col, 1 - rp); }));
    if (q < 1) return; // من بعيد: الثمرة بس
    const ne = new CylinderGeometry(0.15, 0.24, 0.16, 8, 1, true); ne.translate(0, 1.0, 0); ne.applyMatrix4(M); parts.push(paint(ne, crown));
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.2832 + 0.3, cn = new ConeGeometry(0.07, 0.3, 4); cn.rotateX(Math.sin(a) * 0.4); cn.rotateZ(-Math.cos(a) * 0.4); cn.translate(Math.cos(a) * 0.13, 1.17, Math.sin(a) * 0.13); cn.applyMatrix4(M); parts.push(paint(cn, crown)); }
    const st = new CylinderGeometry(0.05, 0.07, 1.32, 4, 1, true); st.translate(0, -1.56, 0); st.applyMatrix4(M); parts.push(paint(st, '#5A3A22'));
  });
  // 🌺 الزهر (~4 سم) والبراعم: قليلة بأطراف الأغصان
  if (q >= 1) {
    const calG = new LatheGeometry([[0, 0], [0.035, 0], [0.05, 0.08], [0.07, 0.18], [0.1, 0.26], [0.115, 0.3], [0.08, 0.31], [0, 0.3]].map((a) => new Vector2(a[0], a[1])), 6);
    const fl = (sp, bud) => { const dc = sp.d.clone().add(V(0, 0.5, 0)).normalize(); Qa.setFromUnitVectors(Y, dc); const M = new Matrix4().compose(sp.p, Qa, V(0.15, 0.15, 0.15)); /* ×0.15 = الحجم الحقيقي */
      const cg = calG.clone(); cg.applyMatrix4(M); parts.push(paint(cg, '#D0371C'));
      if (bud) { const b = new SphereGeometry(0.1, 6, 5); b.scale(1, 1.2, 1); b.translate(0, 0.36, 0); b.applyMatrix4(M); parts.push(paint(b, '#E2481C')); return; }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832, c = new ConeGeometry(0.04, 0.12, 4); c.translate(Math.cos(a) * 0.09, 0.34, Math.sin(a) * 0.09); c.applyMatrix4(M); parts.push(paint(c, '#D0371C')); }
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.2832 + R2(0, 0.5), pg = new SphereGeometry(0.1, 5, 3), pp = pg.attributes.position; for (let j = 0; j < pp.count; j++) pp.setXYZ(j, pp.getX(j) + R2(-0.02, 0.02), pp.getY(j) * 0.16 + R2(-0.025, 0.025), pp.getZ(j) * 1.5 + R2(-0.02, 0.02)); pg.computeVertexNormals();
        pg.rotateX(-0.7); pg.rotateY(-a + Math.PI / 2); pg.translate(Math.cos(a) * 0.11, 0.36, Math.sin(a) * 0.11); pg.applyMatrix4(M); parts.push(paint(pg, '#F0521F')); }
      for (let i = 0; i < 8; i++) { const a = R2(0, 6.28), h = R2(0.06, 0.12), m = new CylinderGeometry(0.004, 0.004, h, 3, 1, true); m.rotateX(Math.sin(a) * 0.4); m.rotateZ(-Math.cos(a) * 0.4); m.translate(Math.cos(a) * 0.04, 0.34 + h / 2, Math.sin(a) * 0.04); m.applyMatrix4(M); parts.push(paint(m, '#F2C230')); } };
    pick(6, 0.5, (z) => z.p.y > 1.5 && !fr.includes(z)).forEach((z) => fl(z, false));
    pick(6, 0.45, (z) => z.p.y > 1.5 && !fr.includes(z)).forEach((z) => fl(z, true));
  }
  return merge(parts);
}
