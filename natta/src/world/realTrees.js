// 🌳 أشجار البرّية الواقعية (بلوط، زيتون، صنوبر) — بنفس طريقة الكرز والبرتقال والرمان:
// أغصان حقيقية متفرعة بقشرة ملونة، وورق/إبر حقيقية الحجم كثيفة بعناقيد، ومقاسات طبيعية.
// q=1: التفصيل الكامل (قريب < 38 م)، q=0: نفس الأغصان بورق أقل وأكبر (38–75 م).
import { BufferGeometry, Float32BufferAttribute, CatmullRomCurve3, Vector3, Quaternion, Matrix4, Color, IcosahedronGeometry, LatheGeometry, Vector2, CylinderGeometry } from 'three';
import { paint, canvasTex } from '../lib3d.js';

const Y = new Vector3(0, 1, 0);
const rngs = (seed) => { let s = seed, s2 = seed * 7 + 3; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }, rnd2 = () => { s2 = (s2 * 48271) % 2147483647; return (s2 - 1) / 2147483646; }; return [rnd, (a, b) => a + (b - a) * rnd(), rnd2, (a, b) => a + (b - a) * rnd2()]; };
const V = (x, y, z) => new Vector3(x, y, z);

// 🍃 أطلس الورق: رسمة أغصان صغيرة حقيقية (ورق بلوط مسنن، ورق زيتون ضيق، إبر صنوبر) على «بطاقات» —
// كل بطاقة تحمل 10–20 ورقة بحجمها الحقيقي، فالتاج يطلع كثيف جداً وخفيف على الجهاز (مثل ألعاب ببجي).
// الرسمة رمادية واللون يجي من الشجرة نفسها. الزاوية البيضاء للقشرة.
const T3 = 1 / 3; // الأطلس 2048×1536: ثلث صفوف (فوك: البلوط والزيتون وكتلها، النص: الصنوبر وكتله، تحت: الچنار)
export const REG = { oak: [0, 2 * T3, 0.25, T3], olive: [0.25, 2 * T3, 0.25, T3], pine: [0, T3, 0.25, T3], oak2: [0.25, T3, 0.125, T3],
  clumpB: [0.5, 2 * T3, 0.25, T3], clumpO: [0.75, 2 * T3, 0.25, T3], clumpP: [0.5, T3, 0.25, T3], clumpS: [0.75, T3, 0.25, T3],
  chenar: [0, 0, 0.25, T3], clumpC: [0.25, 0, 0.25, T3] };
const WHITE_UV = [0.44, 0.42];
export function leafAtlas() {
  return canvasTex(2048, 1536, (x) => {
    let s = 12345; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
    x.fillStyle = '#fff'; x.fillRect(768, 768, 256, 256);
    const leafPath = (len, wid, f) => { x.beginPath(); x.moveTo(0, 0); for (let i = 1; i <= 24; i++) { const t = i / 24; x.lineTo(f(t) * wid, -len * t); } for (let i = 23; i >= 1; i--) { const t = i / 24; x.lineTo(-f(t) * wid * (1 + 0.04 * Math.sin(i * 2.1)), -len * t); } x.closePath(); };
    const sprig = (ox, oy, W, H, n, len, wid, f, ang, silver, teeth) => { // غصين بوسط المربع من تحت لفوك وورق متناوب
      x.save(); x.translate(ox + W / 2, oy + H - 6); x.strokeStyle = g(95); x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(W * 0.04, -H * 0.5, -W * 0.02, -H * 0.86); x.stroke();
      for (let i = 0; i < n; i++) { const t = 0.08 + 0.8 * (i / (n - 1)), side = i % 2 ? 1 : -1, px = Math.sin(t * 3) * W * 0.02, py = -H * 0.86 * t, a = side * (ang + r() * 0.35) * (1 - t * 0.35), L = len * (0.75 + r() * 0.35) * (1 - t * 0.25);
        x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = g(silver && r() < 0.45 ? 250 : 178 + r() * 60);
        leafPath(L, wid * (0.85 + r() * 0.3), teeth ? (tt) => f(tt) * (1 + 0.16 * Math.abs(Math.sin(tt * Math.PI * teeth))) : f); x.fill();
        x.strokeStyle = g(120); x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -L * 0.95); x.stroke();
        if (teeth) { x.lineWidth = 0.8; for (let k = 1; k < 6; k++) { const yy = -L * k / 6; x.beginPath(); x.moveTo(0, yy); x.lineTo(wid * 0.7, yy - L * 0.08); x.moveTo(0, yy); x.lineTo(-wid * 0.7, yy - L * 0.08); x.stroke(); } }
        x.restore(); }
      x.save(); x.translate(-W * 0.02, -H * 0.86); for (let k = 0; k < 3; k++) { x.save(); x.rotate((k - 1) * 0.5); x.fillStyle = g(205 + r() * 40); leafPath(len * 0.8, wid * 0.9, f); x.fill(); x.restore(); } x.restore(); x.restore(); };
    const oakF = (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.75), oliveF = (t) => Math.pow(Math.sin(Math.PI * t), 0.7);
    sprig(0, 0, 512, 512, 15, 150, 42, oakF, 0.85, false, 5.5);
    sprig(512, 512, 256, 512, 9, 140, 40, oakF, 0.8, false, 5.5);
    sprig(512, 0, 512, 512, 24, 125, 13, oliveF, 0.6, true, 0);
    // إبر الصنوبر: غصين بالنص وإبر بخصل ثنائية طالعة لقدّام ولجوانب
    x.save(); x.translate(256, 1018); x.strokeStyle = g(90); x.lineWidth = 6; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -470); x.stroke();
    for (let i = 0; i < 520; i++) { const t = Math.pow(r(), 0.8), py = -470 * t, sd = r() < 0.5 ? -1 : 1, a = sd * (0.35 + r() * 0.9) * (1 - t * 0.4), L = (150 + r() * 70) * (1 - t * 0.3);
      x.strokeStyle = g(150 + r() * 105); x.lineWidth = 2 + r() * 1.2; x.beginPath(); x.moveTo(0, py); x.lineTo(Math.sin(a) * L, py - Math.cos(a) * L); x.stroke(); }
    x.restore();
    // 🌳 كتل ورق كاملة للأشجار البعيدة: مئات الأوراق الصغيرة بكتلة غير منتظمة، والضوء مطبوخ (فوك فاتح، تحت غامق) — الوسط مليان حتى ما يخف من بعيد
    // 🍁 ورقة الچنار: كفّية بخمس فصوص عميقة (مثل اليد المفتوحة)
    const palm = (L) => { x.beginPath(); x.moveTo(0, 0); for (let i = 0; i <= 40; i++) { const th = -1.45 + (i / 40) * 2.9, rr = L * (0.4 + 0.6 * Math.pow(Math.abs(Math.cos(th * 5)), 1.6)) * (1 - 0.3 * (th / 1.45) ** 2); x.lineTo(Math.sin(th) * rr, -Math.cos(th) * rr - L * 0.12); } x.closePath(); };
    const clump = (ox, oy, S, n, len, wid, f, silver, rx, ry, pal) => {
      const cx = ox + S / 2, cy = oy + S / 2, rr = (a) => (0.8 + 0.13 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 5 + 2) + 0.06 * Math.sin(a * 9 + ox) + 0.04 * Math.sin(a * 17));
      x.save(); x.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * 6.2832, k = rr(a) * 0.78; x.lineTo(cx + Math.cos(a) * S * rx * k, cy + Math.sin(a) * S * ry * k); } x.fillStyle = g(92); x.fill();
      for (let i = 0; i < n; i++) { const a = r() * 6.2832, d = Math.sqrt(r()) * rr(a) * (i > n * 0.85 ? 1.14 : 0.92), px = cx + Math.cos(a) * S * rx * d, py = cy + Math.sin(a) * S * ry * d,
          sh = 165 + 90 * (0.45 - ((py - cy) / (S * ry)) * 0.55 - ((px - cx) / (S * rx)) * 0.2) * (0.6 + 0.4 * d) + (r() - 0.5) * 50;
        x.save(); x.translate(px, py); x.rotate(a + Math.PI / 2 + (r() - 0.5) * 2.2); x.fillStyle = g(Math.max(70, Math.min(255, silver && r() < 0.35 ? sh + 50 : sh)));
        const L = len * (0.7 + r() * 0.6); if (pal) { palm(L); x.fill(); x.restore(); continue; } x.beginPath(); x.moveTo(0, 0); for (let j = 1; j <= 8; j++) { const t = j / 8; x.lineTo(f(t) * wid, -L * t); } for (let j = 7; j >= 1; j--) { const t = j / 8; x.lineTo(-f(t) * wid, -L * t); } x.closePath(); x.fill(); x.restore(); }
      x.restore(); };
    clump(1024, 0, 512, 2600, 34, 11, oakF, false, 0.47, 0.44);
    clump(1536, 0, 512, 3200, 30, 5, oliveF, true, 0.47, 0.42);
    clump(1536, 512, 512, 3600, 22, 7, oakF, false, 0.47, 0.44);
    // 🍁 الچنار: غصين بورق كفّي كبير (10–18 سم) وكرات بذور معلّقة، وكتلة ورق كاملة للبعيد
    x.save(); x.translate(256, 1530); x.strokeStyle = g(95); x.lineWidth = 6; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(20, -260, -6, -440); x.stroke();
    for (let i = 0; i < 11; i++) { const t = 0.12 + 0.82 * (i / 10), sd = i % 2 ? 1 : -1, py = -440 * t, px = Math.sin(t * 3) * 12, a = sd * (0.7 + r() * 0.4) * (1 - t * 0.3), L = (120 + r() * 50) * (1 - t * 0.2);
      x.save(); x.translate(px, py); x.strokeStyle = g(110); x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.sin(a) * L * 0.35, -Math.cos(a) * L * 0.35); x.stroke();
      x.translate(Math.sin(a) * L * 0.35, -Math.cos(a) * L * 0.35); x.rotate(a); x.fillStyle = g(175 + r() * 70); palm(L * 0.8); x.fill();
      x.strokeStyle = g(130); x.lineWidth = 1.4; for (const th of [-1.26, -0.63, 0, 0.63, 1.26]) { x.beginPath(); x.moveTo(0, -L * 0.1); x.lineTo(Math.sin(th) * L * 0.62, -Math.cos(th) * L * 0.62 - L * 0.1); x.stroke(); } x.restore(); }
    for (const [bx, by] of [[-60, -170], [70, -300]]) { x.strokeStyle = g(90); x.lineWidth = 2; x.beginPath(); x.moveTo(bx * 0.2, by); x.lineTo(bx, by + 70); x.stroke(); x.fillStyle = g(120); x.beginPath(); x.arc(bx, by + 82, 13, 0, 6.2832); x.fill(); }
    x.restore();
    clump(512, 1024, 512, 2100, 42, 0, null, false, 0.47, 0.44, true);
    // كتلة إبر صنوبر (عريضة وواطية مثل طبقة فرع)
    { const ox = 1024, oy = 512, S = 512, cx = ox + S / 2, cy = oy + S / 2; x.save(); x.beginPath(); x.ellipse(cx, cy + 10, S * 0.4, S * 0.2, 0, 0, 6.2832); x.fillStyle = g(85); x.fill();
      for (let i = 0; i < 4200; i++) { const a = r() * 6.2832, d = Math.sqrt(r()), px = cx + Math.cos(a) * S * 0.46 * d, py = cy + Math.sin(a) * S * 0.26 * d * (1 - 0.15 * Math.abs(Math.cos(a))) + 10,
          sh = 140 + 100 * (0.4 - ((py - cy) / (S * 0.26)) * 0.6) + (r() - 0.5) * 60, an = (r() - 0.5) * 1.6 + (px < cx ? -0.5 : 0.5), L = 14 + r() * 22;
        x.strokeStyle = g(Math.max(60, Math.min(250, sh))); x.lineWidth = 2.2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.sin(an) * L, py - Math.cos(an) * L * 0.8); x.stroke(); }
      x.restore(); }
  });
}
// بطاقة ورق: مطوية شوية من النص (شكل V) حتى يبين لها حجم من كل زاوية
function card(out, p, dir, side, L, W, reg, cc, fold) {
  const n = dir.clone().cross(side).normalize(), hw = W / 2, b = p.clone().addScaledVector(dir, -0.06 * L), t = b.clone().addScaledVector(dir, L), lift = n.clone().multiplyScalar(fold * W);
  const l0 = b.clone().addScaledVector(side, -hw).add(lift), l1 = t.clone().addScaledVector(side, -hw).add(lift), r0 = b.clone().addScaledVector(side, hw).add(lift), r1 = t.clone().addScaledVector(side, hw).add(lift);
  const [u0, v0, du, dv] = reg, U = (x, y) => [u0 + x * du, v0 + y * dv];
  const V4 = fold ? [[l0, U(0, 0)], [b, U(0.5, 0)], [t, U(0.5, 1)], [l0, U(0, 0)], [t, U(0.5, 1)], [l1, U(0, 1)], [b, U(0.5, 0)], [r0, U(1, 0)], [r1, U(1, 1)], [b, U(0.5, 0)], [r1, U(1, 1)], [t, U(0.5, 1)]] : [[l0, U(0, 0)], [r0, U(1, 0)], [r1, U(1, 1)], [l0, U(0, 0)], [r1, U(1, 1)], [l1, U(0, 1)]]; // من بعيد: بطاقة مسطحة (مثلثين)
  for (const [pp, uv] of V4) {
    out.P.push(pp.x, pp.y, pp.z); out.UV.push(uv[0], uv[1]); const k = uv[1] < v0 + dv * 0.5 ? 0.85 : 1.05; out.C.push(cc.r * k, cc.g * k, cc.b * k); }
}
function mergeUV(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), T = new Float32Array(n * 2); let o = 0;
  for (const g of list) { if (!g.attributes.normal) g.computeVertexNormals(); const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3);
    if (g.attributes.uv && g.userData.leafUV) T.set(g.attributes.uv.array, o * 2); else for (let i = 0; i < c; i++) { T[(o + i) * 2] = WHITE_UV[0]; T[(o + i) * 2 + 1] = WHITE_UV[1]; } o += c; }
  const m = new BufferGeometry(); m.setAttribute('position', new Float32BufferAttribute(P, 3)); m.setAttribute('normal', new Float32BufferAttribute(N, 3)); m.setAttribute('color', new Float32BufferAttribute(C, 3)); m.setAttribute('uv', new Float32BufferAttribute(T, 2)); m.computeBoundingSphere(); return m;
}

function tubeGeo(pts, r0, r1, seg, rad, tw, fl, flare, barkCol) {
  const c = new CatmullRomCurve3(pts), fr = c.computeFrenetFrames(seg, false), P = [], C = [], I = [], cc = new Color();
  for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPointAt(t), r_ = (r0 + (r1 - r0) * t) * (1 + 0.08 * Math.sin(t * 9 + tw)) * (1 + flare * Math.pow(1 - t, 6));
    for (let j = 0; j <= rad; j++) { const a = (j / rad) * 6.2832 + tw * t, r = r_ * (1 + fl * Math.cos(a * 3 + t * 4) + fl * 0.5 * Math.sin(a * 7 - t * 3)), n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
      P.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); barkCol(cc, p.y, a, t); C.push(cc.r, cc.g, cc.b); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('color', new Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  return [g.toNonIndexed(), c];
}
// تاج ناعم: نوجّه ضوء الورق لبرّه من مركز التاج حتى يبين التاج مدوّر وطبيعي مو مكسّر
function foliage(F, cy, k = 1.1) {
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(F.P, 3)); g.setAttribute('color', new Float32BufferAttribute(F.C, 3)); g.setAttribute('uv', new Float32BufferAttribute(F.UV, 2)); g.userData.leafUV = true; g.computeVertexNormals();
  const p = g.attributes.position, nm = g.attributes.normal, v = new Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), (p.getY(i) - cy) * k, p.getZ(i)).normalize(); nm.setXYZ(i, nm.getX(i) * 0.25 + v.x * 0.75, nm.getY(i) * 0.25 + v.y * 0.75 + 0.15, nm.getZ(i) * 0.25 + v.z * 0.75); }
  return g;
}

// ================================================================ 🍂 شجرة عريضة الورق (عامة)
function broadleaf(P, seed, q) {
  const [, R, , R2] = rngs(seed), parts = [], F = { P: [], C: [], UV: [] }, G = P.G;
  const hi = q >= 1, kids = P.kids, LEN = P.LEN.map((l) => l * G), SEG = P.SEG, RAD = hi ? P.RAD1 : P.RAD0, LNr = hi ? P.LN1 : P.LN0, LSZ = hi ? P.LS1 : P.LS0, last = kids.length - 1;
    const extras = [];
  function leaf(p, d, phi, sz, nw) {
    const u = d.clone().cross(Y); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); const v = d.clone().cross(u), ld = d.clone().multiplyScalar(0.55).addScaledVector(u, Math.cos(phi) * 0.8).addScaledVector(v, Math.sin(phi) * 0.8); ld.y += P.leafUp || 0; ld.normalize();
    let side = ld.clone().cross(V(R2(-1, 1), R2(-1, 1), R2(-1, 1))); if (side.lengthSq() < 0.01) side = ld.clone().cross(Y); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize();
    const L = sz * R2(0.8, 1.2); card(F, p, ld, side, L, L * P.cardW, REG[P.reg2 && R2(0, 1) < 0.35 ? P.reg2 : P.reg], P.leafCol(new Color(), R2, nw), hi ? 0.16 : 0);
  }
  function branch(st, d, dep, r) {
    const len = LEN[dep] * R(0.85, 1.15), n = SEG[dep], p = st.clone(), dd = d.clone(), pts = [st.clone()], [ylo, yhi] = P.drift[dep];
    for (let i = 0; i < n; i++) { dd.x += R(-P.jit, P.jit); dd.z += R(-P.jit, P.jit); dd.y += R(ylo, yhi); dd.normalize(); p.addScaledVector(dd, len / n); pts.push(p.clone()); }
    const tw = R(0, 6); let c;
    if (!hi && dep >= last - 1) c = new CatmullRomCurve3(pts); // من بعيد: الأغصان الرفيعة ما تبين
    else { const [g, cc] = tubeGeo(pts, r, r * (dep ? 0.5 : P.trunkTop || 0.75), n * (dep > 2 ? 1 : dep === 2 ? 2 : 3), RAD[dep], tw, dep < 2 ? P.gnarl : 0, dep === 0 ? P.flare : 0, (c2, y, a, t) => P.bark(c2, y, a, dep, t)); parts.push(g); c = cc; }
    if (dep >= 1) for (let i = 0, ph = R2(0, 6); i < LNr[dep]; i++) { const t = R2(dep === 1 ? 0.55 : 0.15, 1), q2 = c.getPointAt(t), tg = c.getTangentAt(t); leaf(q2, tg, ph, LSZ, false); leaf(q2, tg, ph + Math.PI, LSZ, false); ph += 1.57; }
    if (dep >= last - 1) { const e = pts[n], tg = c.getTangentAt(1); for (let i = 0; i < (hi ? 2 : 1); i++) leaf(e, tg, i * 3.1, LSZ * 0.85, true); if (dep === last) extras.push({ p: e.clone(), d: tg.clone(), c }); }
    for (let k = 0; k < kids[dep]; k++) {
      if (dep === 0) { const a = (k / kids[0]) * 6.2832 + R(-0.4, 0.4), t = R(P.split[0], P.split[1]), o = R(P.spread[0], P.spread[1]); branch(c.getPointAt(t), V(Math.cos(a) * o, 1, Math.sin(a) * o).normalize(), 1, P.scaffR * R(0.85, 1.1)); continue; }
      const t = R(0.3, 0.97), q2 = c.getPointAt(t), tg = c.getTangentAt(t), nd = tg.clone().multiplyScalar(P.follow).add(V(R(-1, 1), R(-0.4, 0.6) + P.kidUp[dep], R(-1, 1)).multiplyScalar(0.8)); nd.y = Math.max(nd.y, P.minY); branch(q2, nd.normalize(), dep + 1, r * (1 - 0.45 * t) * 0.6);
    }
  }
  branch(V(0, 0, 0), V(R(-P.lean, P.lean), 1, R(-P.lean, P.lean)).normalize(), 0, P.trunkR);
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + R(-0.2, 0.2), rr = P.trunkR, pt = [V(Math.cos(a) * rr * 0.5, rr, Math.sin(a) * rr * 0.5), V(Math.cos(a) * rr * 1.5, rr * 0.25, Math.sin(a) * rr * 1.5), V(Math.cos(a) * rr * 2.8, -rr * 0.3, Math.sin(a) * rr * 2.8)]; parts.push(tubeGeo(pt, rr * 0.5, rr * 0.12, 3, 5, R(0, 3), 0, 0, (c2, y, a2, t) => P.bark(c2, y, a2, 0, t))[0]); }
  let cy = 0; for (let i = 1; i < F.P.length; i += 3) cy += F.P[i]; cy /= Math.max(1, F.P.length / 3);
  parts.push(foliage(F, cy));
  if (hi && P.fruit) P.fruit(extras, parts, R2);
  return mergeUV(parts);
}

// 🌳 البلوط (بلوط كردستان): جذع ~60 سم وطوله ~3 م، تاج عريض ~10 م، ارتفاع ~10 م، ورق بيضوي مسنن 7–12 سم أخضر غامق لامع
const OAK = {
  G: 1.2, kids: [4, 5, 4, 3, 0], LEN: [2.7, 3.3, 2.1, 1.05, 0.48], SEG: [6, 6, 5, 3, 3], RAD0: [7, 4, 3, 3, 3], RAD1: [12, 8, 5, 4, 3],
  LN0: [0, 0, 2, 2, 1], LN1: [0, 0, 4, 5, 3], LS0: 1.1, LS1: 0.62, cardW: 1.0, reg: 'oak', reg2: 'oak2', leafUp: 0.12,
  drift: [[0, 0.1], [-0.05, 0.08], [-0.08, 0.06], [-0.12, 0.05], [-0.14, 0.04]], jit: 0.22, follow: 0.6, kidUp: [0, 0.4, 0.2, 0.08, 0], minY: -0.1,
  trunkR: 0.3, trunkTop: 0.7, lean: 0.1, gnarl: 0.06, flare: 0.4, split: [0.78, 1], spread: [0.75, 1.25], scaffR: 0.16,
  bark: (c, y, a, dep) => { if (dep >= 3) return c.set('#5A4636').lerp(new Color('#7A6450'), (Math.sin(a * 4 + y * 9) * 0.5 + 0.5) * 0.4);
    c.set(dep ? '#6A5C4E' : '#5E5246'); const n = Math.sin(a * 11 + Math.sin(y * 7) * 1.4) * Math.sin(y * 5 + a * 2); if (n > 0.35) c.lerp(new Color('#2E2620'), 0.6); else if (n < -0.5) c.lerp(new Color('#8E8274'), 0.4); return c; },
  leafCol: (c, R2, nw) => nw && R2(0, 1) < 0.3 ? c.setHSL(R2(0.18, 0.22), R2(0.5, 0.62), R2(0.4, 0.48)) : c.setHSL(R2(0.24, 0.3), R2(0.42, 0.6), R2(0.22, 0.34)),
  fruit: (ex, parts, R2) => { const ag = new LatheGeometry([[0, 0], [0.6, 0.25], [0.5, 0.6], [0.4, 1.0], [0, 1.4]].map((a) => new Vector2(a[0], a[1])), 5); // 🌰 البلوط (~3 سم)
    for (const e of ex.filter(() => R2(0, 1) < 0.15)) { const g = ag.clone(), M = new Matrix4().compose(e.p, new Quaternion().setFromUnitVectors(Y, V(R2(-0.4, 0.4), -1, R2(-0.4, 0.4)).normalize()), V(0.018, 0.018, 0.018)); g.applyMatrix4(M); parts.push(paint(g, (c, x, y, z, i) => c.set(i < 30 ? '#6B5A3A' : '#8A7A3A'))); } },
};
// 🫒 الزيتون: جذع قصير ملتوي مجوف ~1.3 م، تاج مدوّر ~6 م، ورق رمحي ضيق 5–8 سم أخضر رمادي ووجهه الثاني فضي، وزيتون صغير
const OLIVE = {
  G: 1.25, kids: [4, 4, 4, 3, 0], LEN: [1.35, 2.1, 1.45, 0.8, 0.42], SEG: [6, 6, 5, 3, 3], RAD0: [7, 4, 3, 3, 3], RAD1: [12, 8, 5, 4, 3],
  LN0: [0, 0, 2, 2, 1], LN1: [0, 0, 4, 6, 4], LS0: 0.85, LS1: 0.44, cardW: 0.9, reg: 'olive', leafUp: 0.02,
  drift: [[-0.05, 0.12], [-0.06, 0.1], [-0.1, 0.06], [-0.18, 0.04], [-0.2, 0.02]], jit: 0.3, follow: 0.55, kidUp: [0, 0.2, 0.08, -0.05, 0], minY: -0.35,
  trunkR: 0.24, trunkTop: 0.7, lean: 0.25, gnarl: 0.18, flare: 0.5, split: [0.65, 1], spread: [0.7, 1.3], scaffR: 0.12,
  bark: (c, y, a, dep) => { if (dep >= 3) return c.set('#6E6A58').lerp(new Color('#8C8872'), (Math.sin(a * 4 + y * 9) * 0.5 + 0.5) * 0.4);
    c.set('#7E7666'); const n = Math.sin(a * 5 + y * 6 + Math.sin(y * 13) * 1.2) * Math.sin(a * 3 - y * 4); if (n > 0.4) c.lerp(new Color('#3A352C'), 0.6); else if (n < -0.4) c.lerp(new Color('#A8A290'), 0.5); return c; },
  leafCol: (c, R2) => c.setHSL(R2(0.19, 0.24), R2(0.16, 0.28), R2(0.4, 0.5)),
  fruit: (ex, parts, R2) => { for (const e of ex.filter(() => R2(0, 1) < 0.35)) { const g = new IcosahedronGeometry(1, 0); g.scale(0.009, 0.012, 0.009); g.translate(e.p.x + R2(-0.03, 0.03), e.p.y - 0.03, e.p.z + R2(-0.03, 0.03)); parts.push(paint(g, R2(0, 1) < 0.5 ? '#2A2230' : '#6E7A2E')); } },
};
// 🍁 الچنار (Platanus orientalis): جذع قصير غليظ ~1.2 م يتفرّع واطي لأفرع كبيرة، تاج عريض مدوّر ~20 م وطول ~20 م يضلّل الساحات،
// وقشرة تتقشّر بقع (كريمي ورمادي وزيتوني)، وورق كفّي كبير، وكرات بذور معلّقة
const CHENAR = {
  G: 1.33, kids: [5, 4, 4, 3, 0], LEN: [3.4, 7.2, 4.6, 2.4, 1.1], SEG: [6, 7, 5, 3, 3], RAD0: [9, 6, 3, 3, 3], RAD1: [12, 8, 5, 3, 3],
  LN0: [0, 0, 2, 2, 1], LN1: [0, 0, 3, 4, 3], LS0: 1.55, LS1: 0.9, cardW: 1.0, reg: 'chenar', leafUp: 0.08,
  drift: [[0, 0.08], [-0.02, 0.08], [-0.06, 0.06], [-0.12, 0.04], [-0.14, 0.03]], jit: 0.2, follow: 0.62, kidUp: [0, 0.42, 0.18, 0.05, 0], minY: -0.15,
  trunkR: 0.6, trunkTop: 0.68, lean: 0.06, gnarl: 0.07, flare: 0.65, split: [0.72, 1], spread: [0.7, 1.15], scaffR: 0.33,
  bark: (c, y, a, dep) => { if (dep >= 3) return c.set('#7D6E58'); const n = Math.sin(a * 4 + y * 1.3 + Math.sin(y * 2.7 + a) * 1.5) * Math.sin(a * 7 - y * 2.1 + 1);
    c.set('#CFC6AC'); if (n > 0.32) c.lerp(new Color('#8C8A6A'), 0.75); else if (n < -0.38) c.lerp(new Color('#B39A74'), 0.6); else if (Math.abs(n) < 0.06) c.lerp(new Color('#6E6656'), 0.5); return c; },
  leafCol: (c, R2, nw) => nw && R2(0, 1) < 0.3 ? c.setHSL(R2(0.2, 0.24), R2(0.5, 0.6), R2(0.42, 0.5)) : c.setHSL(R2(0.24, 0.29), R2(0.42, 0.58), R2(0.27, 0.38)),
  fruit: (ex, parts, R2) => { for (const e of ex.filter(() => R2(0, 1) < 0.12)) { const g = new IcosahedronGeometry(1, 1); g.scale(0.014, 0.014, 0.014); g.translate(e.p.x, e.p.y - 0.12, e.p.z); parts.push(paint(g, '#7A5A36')); } },
};
export const chenarTree = (seed, q) => broadleaf(CHENAR, seed, q);
export const oakTree = (seed, q) => broadleaf(OAK, seed, q);
export const oliveTree = (seed, q) => broadleaf(OLIVE, seed, q);

// ================================================================ 🌲 الصنوبر (الصنوبر البروتي — جبال العراق)
// جذع مستقيم ~60 سم بقشرة محمرة صفايح، طول ~16 م، فروع بحلقات كل ~75 سم (تقصر لفوك = تاج مخروطي ~6.5 م)،
// وإبر حقيقية 10–15 سم بخصل كثيفة على الفروع والأطراف، وكوز صنوبر بني.
export function pineTree(seed, q) {
  const [, R, , R2] = rngs(seed), hi = q >= 1, parts = [], F = { P: [], C: [], UV: [] }, H = 16, col = new Color();
  const bark = (c, y, a, top) => { c.set(top ? '#8A5A3A' : '#6A4A36'); const n = Math.sin(a * 6 + Math.floor(y * 3) * 1.7) * Math.sin(y * 9 + a); if (n > 0.3) c.lerp(new Color('#3A2A20'), 0.55); else if (n < -0.55) c.lerp(new Color('#A07050'), 0.45); return c; };
  { const pts = []; for (let i = 0; i <= 8; i++) pts.push(V(Math.sin(i * 1.3 + seed) * 0.08, (i / 8) * H, Math.cos(i * 0.9 + seed) * 0.08)); parts.push(tubeGeo(pts, 0.3, 0.04, 16, hi ? 12 : 8, 0, 0.04, 0.35, (c, y, a) => bark(c, y, a, y > H * 0.6))[0]); }
  const CLn = hi ? 0.62 : 0.95;
  function tuft(p, d) { // بطاقة إبر (ومن قريب بطاقتين متصالبتين) على طول الغصن
    const dir = d.clone(); dir.y += 0.18; dir.normalize(); let side = dir.clone().cross(Y); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize();
    const roll = R2(-0.6, 0.6), up = dir.clone().cross(side).normalize(), cc = new Color().setHSL(R2(0.29, 0.36), R2(0.32, 0.5), R2(0.24, 0.34)), L = CLn * R2(0.8, 1.15);
    side.multiplyScalar(Math.cos(roll)).addScaledVector(up, Math.sin(roll)).normalize(); card(F, p, dir, side, L, L * 0.9, REG.pine, cc, hi ? 0.12 : 0);
    if (hi) { const s2 = dir.clone().cross(side).normalize(); card(F, p, dir, s2, L * 0.85, L * 0.75, REG.pine, cc.clone().multiplyScalar(0.92), 0.1); }
  }
  const cones = [];
  for (let y = 3.6, w = 0; y < H - 0.4; y += R(0.62, 0.85), w++) {
    const k = (y - 3.6) / (H - 4), nb = 4 + (R(0, 1) < 0.5 ? 1 : 0), Lb = 2.9 * Math.pow(1 - k, 0.85) + 0.35, elev = -0.18 + 0.55 * k;
    for (let b = 0; b < nb; b++) {
      const a = (b / nb) * 6.2832 + w * 0.7 + R(-0.3, 0.3), d = V(Math.cos(a), elev + R(-0.1, 0.1), Math.sin(a)).normalize(), st = V(Math.sin(y * 1.3 / H * 8 + seed) * 0.08, y, Math.cos(y * 0.9 / H * 8 + seed) * 0.08), pts = [st.clone()], p = st.clone(), dd = d.clone();
      for (let i = 0; i < 4; i++) { dd.y += R(-0.06, 0.02) - (i > 1 ? 0.05 * (1 - k) : 0); dd.x += R(-0.1, 0.1); dd.z += R(-0.1, 0.1); dd.normalize(); p.addScaledVector(dd, Lb / 4); pts.push(p.clone()); }
      const [g, c] = tubeGeo(pts, 0.06 * (0.5 + Lb / 3.6), 0.012, hi ? 6 : 3, hi ? 5 : 3, 0, 0, 0, (cc, yy, aa) => bark(cc, yy, aa, true)); parts.push(g);
      const nT = hi ? Math.round(3 + Lb * 2.2) : Math.round(1 + Lb); for (let i = 0; i < nT; i++) { const t = R2(0.35, 1); tuft(c.getPointAt(t), c.getTangentAt(t)); }
      tuft(pts[4], c.getTangentAt(1));
      const nk = Math.max(1, Math.round(Lb * 1.4)); // فريعات جانبية
      for (let j = 0; j < nk; j++) { const t = R(0.3, 0.9), sp = c.getPointAt(t), tg = c.getTangentAt(t), sd = tg.clone().multiplyScalar(0.6).add(V(R(-1, 1), R(-0.2, 0.4), R(-1, 1)).multiplyScalar(0.7)).normalize(), l2 = Lb * R(0.25, 0.4), q2 = [sp.clone(), sp.clone().addScaledVector(sd, l2 * 0.5), sp.clone().addScaledVector(sd, l2).add(V(0, -0.04, 0))];
        const c2 = hi ? (() => { const [g2, cc] = tubeGeo(q2, 0.014, 0.006, 3, 3, 0, 0, 0, (cc2, yy, aa) => bark(cc2, yy, aa, true)); parts.push(g2); return cc; })() : new CatmullRomCurve3(q2);
        const n2 = hi ? 2 : 1; for (let i = 0; i < n2; i++) { const t2 = R2(0.3, 1); tuft(c2.getPointAt(t2), c2.getTangentAt(t2)); } tuft(q2[2], c2.getTangentAt(1)); }
      if (hi && R2(0, 1) < 0.3) cones.push({ p: c.getPointAt(R2(0.5, 0.9)) });
    }
  }
  const tipPts = [V(0, H - 0.5, 0), V(0, H + 0.4, 0)]; for (let i = 0; i < (hi ? 6 : 2); i++) tuft(tipPts[i % 2].clone().add(V(0, i * 0.1, 0)), V(R2(-0.3, 0.3), 1, R2(-0.3, 0.3)).normalize());
  parts.push(foliage(F, H * 0.6, 0.6));
  if (hi) { const cg = new LatheGeometry([[0, 0], [0.3, 0.1], [0.45, 0.4], [0.4, 0.7], [0.22, 0.95], [0, 1]].map((a) => new Vector2(a[0], a[1])), 6); // 🌰 كوز الصنوبر ~8 سم
    for (const k of cones) { const g = cg.clone(); g.applyMatrix4(new Matrix4().compose(k.p.clone().add(V(0, -0.02, 0)), new Quaternion().setFromUnitVectors(Y, V(R2(-0.3, 0.3), -1, R2(-0.3, 0.3)).normalize()), V(0.09, 0.09, 0.09))); parts.push(paint(g, (c, x, y) => c.set('#7A5232').lerp(col.set('#A87A4A'), Math.sin(y * 300) * 0.5 + 0.5))); } }
  return mergeUV(parts);
}

// ================================================================ 🌫️ شكل بعيد ناعم (أكثر من 75 م): تاج متكتّل بألوان ورق متبقعة وضوء ناعم
export function blobCrown(rad, cx, cy, cz, sx, sy, sz, dark, light, seed, dots, detail = 1) {
  const g = new IcosahedronGeometry(1, detail), p = g.attributes.position, nm = new Float32Array(p.count * 3), cl = new Float32Array(p.count * 3), c = new Color(), cd = new Color(dark), cL = new Color(light), v = new Vector3();
  const nz = (x, y, z) => Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 0.7) * Math.sin(z * 3.3 + seed * 1.3) + 0.5 * Math.sin(x * 7.3 + z * 5.1 + seed);
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)); const k = 1 + 0.18 * nz(v.x * 1.6, v.y * 1.6, v.z * 1.6); nm[i * 3] = v.x; nm[i * 3 + 1] = v.y * 0.8 + 0.2; nm[i * 3 + 2] = v.z;
    p.setXYZ(i, cx + v.x * rad * sx * k, cy + v.y * rad * sy * k, cz + v.z * rad * sz * k); c.copy(cd).lerp(cL, Math.min(1, Math.max(0, 0.35 + v.y * 0.35 + 0.25 * nz(v.x * 4, v.y * 4, v.z * 4))));
    if (dots && Math.sin(v.x * 23 + v.z * 17 + v.y * 13 + seed) > 0.9) c.set(dots); cl[i * 3] = c.r; cl[i * 3 + 1] = c.g; cl[i * 3 + 2] = c.b; }
  g.setAttribute('normal', new Float32BufferAttribute(nm, 3)); g.setAttribute('color', new Float32BufferAttribute(cl, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); g.normalizeNormals(); return g;
}

// 🌿 شجيرة (للاختباء): قبة ورق كثيفة ~1.4 م (بعد التكبير ×1.7) على سيقان قصيرة
export function bushTree(seed = 5) {
  const [, R, , R2] = rngs(seed), F = { P: [], C: [], UV: [] }, parts = [];
  const bark = (c) => c.set('#5A4A38');
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + R(-0.3, 0.3), o = R(0.15, 0.4); parts.push(tubeGeo([V(0, 0, 0), V(Math.cos(a) * o * 0.5, 0.25, Math.sin(a) * o * 0.5), V(Math.cos(a) * o, 0.55, Math.sin(a) * o)], 0.03, 0.01, 3, 3, 0, 0, 0, bark)[0]); }
  for (let i = 0; i < 84; i++) { const u = R2(0, 6.2832), v = Math.acos(R2(-0.15, 1)), r = R2(0.25, 0.62), d = V(Math.sin(v) * Math.cos(u), Math.cos(v) * 0.85 + 0.1, Math.sin(v) * Math.sin(u)).normalize(), p = V(d.x * r * 0.8, 0.12 + Math.max(0, d.y) * r * 0.9 + 0.12, d.z * r * 0.8);
    let side = d.clone().cross(V(R2(-1, 1), R2(-1, 1), R2(-1, 1))); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize(); const L = R2(0.38, 0.54), c = new Color().setHSL(R2(0.22, 0.3), R2(0.4, 0.6), R2(0.22, 0.34));
    card(F, p, d, side, L, L * 0.95, REG[R2(0, 1) < 0.5 ? 'oak2' : 'oak'], c, 0.15); }
  parts.push(foliage(F, 0.35, 1.2));
  return mergeUV(parts);
}


// ================================================================ 🌲 الأشجار البعيدة (أكثر من 75 م): نفس الشجرة الحقيقية مبسطة —
// جذع وفروع، وتاج من «كتل ورق» مرسومة (مو كرة ملساء) فتبين شجرة حقيقية من أي زاوية، وبحدود ~40–70 مثلث بس.
function quad(F, c, ax, ay, W, H, reg, col, nrm) { // بطاقة مركزها c ومحاورها ax (عرض) و ay (طول)
  const [u0, v0, du, dv] = reg, P = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  for (const [a, b] of P) { const p = c.clone().addScaledVector(ax, a * W).addScaledVector(ay, b * H); F.P.push(p.x, p.y, p.z); F.UV.push(u0 + (a + 0.5) * du, v0 + (b + 0.5) * dv); F.C.push(col.r, col.g, col.b); const n = nrm(p); F.N.push(n.x, n.y, n.z); }
}
function prism(parts, a, b, r0, r1, col) { const d = b.clone().sub(a), L = d.length(), g = new CylinderGeometry(r1, r0, L, 5, 1, true); g.translate(0, L / 2, 0); g.applyMatrix4(new Matrix4().compose(a, new Quaternion().setFromUnitVectors(Y, d.normalize()), V(1, 1, 1))); parts.push(paint(g, col)); }
function finishMid(F, parts) { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(F.P, 3)); g.setAttribute('normal', new Float32BufferAttribute(F.N, 3)); g.setAttribute('color', new Float32BufferAttribute(F.C, 3)); g.setAttribute('uv', new Float32BufferAttribute(F.UV, 2)); g.userData.leafUV = true; parts.push(g); return mergeUV(parts); }
export function midTree(o, seed = 3) {
  const [, R] = rngs(seed), parts = [], F = { P: [], C: [], UV: [], N: [] }, col = new Color(o.leaf).multiplyScalar(1.55), bark = o.bark;
  const top = V(R(-0.15, 0.15), o.trunk, R(-0.15, 0.15)); prism(parts, V(0, 0, 0), top, o.tr[1], o.tr[0], bark);
  for (let i = 0; i < (o.limbs ?? 3); i++) { const a = i * 2.1 + R(-0.4, 0.4); prism(parts, top, V(Math.cos(a) * o.rx * 0.5, o.cy + R(-0.2, 0.3) * o.ry, Math.sin(a) * o.rz * 0.5), o.tr[0] * 0.75, o.tr[0] * 0.25, bark); }
  const C = V(0, o.cy, 0), nrm = (p) => { const n = p.clone().sub(C); n.y = n.y / o.ry * o.rx + o.rx * 0.25; return n.normalize(); }, reg = REG[o.reg];
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI + R(-0.2, 0.2); quad(F, C.clone(), V(Math.cos(a), 0, Math.sin(a)), Y, o.rx * 1.6, o.ry * 1.7, reg, col.clone().multiplyScalar(0.85), nrm); } // 3 كتل متصالبة بالنص = الشكل من كل جهة
  { const ax = V(1, 0, 0), az = V(0, 0, 1); quad(F, C.clone().add(V(0, o.ry * 0.35, 0)), ax, az, o.rx * 1.5, o.rz * 1.5, reg, col.clone().multiplyScalar(1.1), nrm); } // فوك (من الطيارة)
  for (let i = 0; i < (o.n ?? 12); i++) { const a = (i / (o.n ?? 12)) * 6.2832 * 2.618 + R(-0.4, 0.4), y = R(-0.45, 0.85), d = V(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)), c = C.clone().add(V(d.x * o.rx * 0.68, d.y * o.ry * 0.7, d.z * o.rz * 0.68)); // فصوص التاج بارزة = حافة غير منتظمة
    const t = V(-Math.sin(a), 0, Math.cos(a)), up = d.clone().cross(t).normalize(), k = R(0.65, 0.95) * Math.min(o.rx, o.ry * 1.3); quad(F, c, t, up.y < 0 ? up.negate() : up, k * 1.25, k * 1.15, reg, col.clone().multiplyScalar(0.85 + 0.25 * (y + 0.55)), nrm); }
  if (o.fruit) { const fc = new Color(o.fruit), w = Y; for (let i = 0; i < 9; i++) { const a = R(0, 6.2832), y = R(-0.3, 0.7), d = V(Math.cos(a), y, Math.sin(a)).normalize(), c = C.clone().add(V(d.x * o.rx * 0.95, d.y * o.ry * 0.9, d.z * o.rz * 0.95)); quad(F, c, V(-Math.sin(a), 0, Math.cos(a)), w, 0.22, 0.22, [WHITE_UV[0], WHITE_UV[1], 0, 0], fc, nrm); } }
  return finishMid(F, parts);
}
export function midPine(seed = 3, H = 16) {
  const [, R] = rngs(seed), parts = [], F = { P: [], C: [], UV: [], N: [] }; prism(parts, V(0, 0, 0), V(0, H, 0), 0.3, 0.05, '#5A3E2C');
  const reg = REG.clumpP, cy = H * 0.6, nrm = (p) => V(p.x, (p.y - cy) * 0.5 + 1.2, p.z).normalize();
  for (let y = 3.8, w = 0; y < H - 1; y += 1.35, w++) { const k = (y - 3.6) / (H - 4), rr = 2.9 * Math.pow(1 - k, 0.85) + 0.5, col = new Color().setHSL(0.33, 0.42, 0.3 + 0.08 * k);
    for (let b = 0; b < 3; b++) { const a = (b / 3) * 6.2832 + w * 1.1 + R(-0.3, 0.3), d = V(Math.cos(a), 0, Math.sin(a)); quad(F, V(d.x * rr * 0.5, y - 0.1, d.z * rr * 0.5), d, V(0, 1, 0), rr * 1.35, rr * 0.8, reg, col, nrm); quad(F, V(d.x * rr * 0.5, y, d.z * rr * 0.5), d, V(-d.z, 0, d.x), rr * 1.35, rr * 0.75, reg, col.clone().multiplyScalar(1.1), nrm); } }
  for (let i = 0; i < 2; i++) quad(F, V(0, H - 0.6, 0), V(Math.cos(i * 1.57), 0, Math.sin(i * 1.57)), Y, 1.2, 2.2, REG.clumpS, new Color().setHSL(0.33, 0.4, 0.36), nrm);
  return finishMid(F, parts);
}

// شكل البعيد جداً (أكثر من 480 م): 3 كتل ورق متصالبة (اللون والحجم من كل نوع)
export function farCards() {
  const F = { P: [], C: [], UV: [], N: [] }, w = new Color('#ffffff'), nrm = (p) => V(p.x, 0.9, p.z).normalize();
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; quad(F, V(0, 0.5, 0), V(Math.cos(a), 0, Math.sin(a)), Y, 1.15, 1.1, REG.clumpS, w, nrm); }
  return finishMid(F, []);
}
