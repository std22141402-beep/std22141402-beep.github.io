// ⛰️ رسم «ساحة الچنار» و«قمة الهيبة» ولوحات طريق الجبل (البيانات من mountainSites.js)
import { Group, Mesh, BoxGeometry, CylinderGeometry, CircleGeometry, PlaneGeometry, DodecahedronGeometry, IcosahedronGeometry, TorusGeometry, LatheGeometry, SphereGeometry,
  Vector2, MeshLambertMaterial, MeshPhongMaterial, MeshBasicMaterial, DoubleSide, Sprite, SpriteMaterial, AdditiveBlending, Points, PointsMaterial, BufferGeometry, BufferAttribute } from 'three';
import { TAU, rng, paint, tf, merge, mix, canvasTex, makeMan, glowTexture, hash2 } from '../lib3d.js';

const FONT = '-apple-system, "Geeza Pro", "SF Arabic", sans-serif';
const stoneC = (c, x, y, z, k = 0) => mix(c, '#A89C86', '#D3C8B2', (hash2(Math.floor(x * 1.7 + k), Math.floor(y * 2.3) + Math.floor(z * 1.7)) * 0.8 + 0.1));
function textTex(lines, w, h, bg, fg = '#FFF8E8', border = '#F4E3B5') {
  return canvasTex(w, h, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = border; c.lineWidth = Math.max(6, H / 22); c.strokeRect(c.lineWidth / 2 + 4, c.lineWidth / 2 + 4, W - c.lineWidth - 8, H - c.lineWidth - 8);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl';
    lines.forEach((t, i) => { const fs = i === 0 ? H / (lines.length > 1 ? 2.6 : 1.9) : H / 4.6; c.font = `800 ${fs}px ${FONT}`; c.fillText(t, W / 2, H * (lines.length > 1 ? (i === 0 ? 0.38 : 0.76) : 0.52)); }); });
}
export function createMountainView({ scene, G }) {
  const M = G.M, SITES = M.sites, H = G.H, SEA = G.SEA, R0 = rng(4747);
  const vc = new MeshLambertMaterial({ vertexColors: true }), vc2 = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const groups = [], anim = { flags: [], drops: null, glows: [] };
  const glowTex = glowTexture();
  const addG = (g, x, z, far) => { scene.add(g); groups.push({ g, x, z, far }); };
  const sign2 = (tex, w, h) => { const m = new MeshLambertMaterial({ map: tex, side: DoubleSide }); return new Mesh(new PlaneGeometry(w, h), m); };

  // ================================================================ 🌳 ساحة الچنار
  const L = SITES && SITES.plaza;
  if (L) {
    const grp = new Group(); grp.position.set(L.x, L.y, L.z); const P = [], P2 = [];
    const lx = (p) => p.x - L.x, lz = (p) => p.z - L.z;
    // البلاط: حجر جيري غير منتظم (صفوف دايرية) بفواصل
    const floorTex = canvasTex(1024, 1024, (c, W, Hh) => { c.fillStyle = '#8F8676'; c.fillRect(0, 0, W, Hh); const r = rng(77), cx = W / 2, cy = Hh / 2;
      for (let ring = 0; ring < 17; ring++) { const r0 = ring * 30, r1 = r0 + 30, n = Math.max(5, Math.round((TAU * (r0 + 15)) / 46)); for (let k = 0; k < n; k++) { const a0 = (k / n) * TAU + ring * 0.37, a1 = ((k + 1) / n) * TAU + ring * 0.37;
        c.fillStyle = `hsl(${36 + r() * 10}, ${14 + r() * 12}%, ${62 + r() * 16}%)`; c.beginPath(); c.arc(cx, cy, r1 - 2.5, a0 + 0.02, a1 - 0.02); c.arc(cx, cy, Math.max(0, r0 + 2.5), a1 - 0.02, a0 + 0.02, true); c.closePath(); c.fill(); } }
      for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${60 + r() * 40},${55 + r() * 30},${40 + r() * 30},0.18)`; c.fillRect(r() * W, r() * Hh, 2 + r() * 4, 2 + r() * 4); } });
    const floor = new Mesh(new CircleGeometry(L.r - 0.1, 72), new MeshLambertMaterial({ map: floorTex })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.035; floor.receiveShadow = true; grp.add(floor);
    // السور الحجري الواطي (إطلالة) بغطاء حجر
    for (const w of L.wall) { const ry = -w.a - L.face + Math.PI / 2; const ang = Math.atan2(w.z - L.z, w.x - L.x); P.push(tf(paint(new BoxGeometry(0.55, 0.82, 1.38), (c, x, y, z) => stoneC(c, x + w.x, y, z + w.z)), lx(w), 0.41, lz(w), 0, -ang, 0), tf(paint(new BoxGeometry(0.7, 0.12, 1.42), '#CFC4AE'), lx(w), 0.88, lz(w), 0, -ang, 0)); }
    // 🫖 الچايخانة: حجر، سقف خشب بظلة قدّامية على أعمدة، تخت وسجاد، وسماور
    { const t = L.tea, g2 = new Group(); g2.position.set(lx(t), 0, lz(t)); g2.rotation.y = -t.rot; const Q = []; // محلي: +x = صوب نص الساحة
      Q.push(tf(paint(new BoxGeometry(t.d, t.h, t.w), (c, x, y, z) => stoneC(c, x, y, z, 3)), -0.6, t.h / 2, 0));
      Q.push(tf(paint(new BoxGeometry(t.d + 3.8, 0.22, t.w + 1.2), (c, x, y, z) => c.set(Math.floor((z + 9) * 2.2) % 2 ? '#7A5232' : '#8C6440')), 1.1, t.h + 0.12, 0, 0, 0, -0.05)); // سقف بميل للقدّام
      for (const sz of [-1, 1]) Q.push(tf(paint(new CylinderGeometry(0.11, 0.13, t.h, 8), '#6B4A2E'), t.d / 2 + 2.4, t.h / 2, sz * (t.w / 2 - 0.2)));
      Q.push(tf(paint(new BoxGeometry(0.06, 2.1, 1.3), '#3F2615'), t.d / 2 - 0.58, 1.05, 0)); // الباب
      for (const sz of [-1, 1]) Q.push(tf(paint(new BoxGeometry(0.06, 0.9, 1.0), '#2B3A44'), t.d / 2 - 0.58, 1.75, sz * 2.3));
      Q.push(tf(paint(new BoxGeometry(0.7, 1.05, 2.4), '#8C6440'), t.d / 2 + 0.2, 0.52, -1.9), tf(paint(new BoxGeometry(0.78, 0.06, 2.5), '#5A3A22'), t.d / 2 + 0.2, 1.07, -1.9)); // الدچة
      { const sam = new LatheGeometry([[0.001, 0], [0.18, 0], [0.2, 0.05], [0.16, 0.12], [0.2, 0.42], [0.14, 0.5], [0.06, 0.56], [0.08, 0.62], [0.001, 0.66]].map((a) => new Vector2(a[0], a[1])), 12); Q.push(tf(paint(sam, '#C9A13B'), t.d / 2 + 0.2, 1.1, -2.6)); } // سماور
      for (const sz of [-1, 1]) { Q.push(tf(paint(new BoxGeometry(1.9, 0.42, 1.0), '#7A5232'), t.d / 2 + 1.7, 0.21, sz * 1.9), tf(paint(new BoxGeometry(1.95, 0.08, 1.05), (c, x, y, z) => c.set((Math.floor((x + 3) * 6) + Math.floor((z + 3) * 6)) % 2 ? '#8E1B26' : '#1F2F5C')), t.d / 2 + 1.7, 0.45, sz * 1.9)); } // تخوت بسجاد
      const m = new Mesh(merge(Q), vc); m.castShadow = true; m.receiveShadow = true; g2.add(m);
      const sg = sign2(textTex(['☕ چايخانة الچنار'], 512, 128, '#5C3A1A'), 2.6, 0.62); sg.position.set(t.d / 2 + 2.45, t.h - 0.35, 0); sg.rotation.y = Math.PI / 2; g2.add(sg);
      grp.add(g2);
      const seller = makeMan({ thobe: '#EDE3CF', shmagh: '#FFFFFF' }); seller.root.position.set(lx(t) + Math.cos(t.rot) * (t.d / 2 - 0.4), 0, lz(t) + Math.sin(t.rot) * (t.d / 2 - 0.4)); seller.root.rotation.y = Math.PI / 2 - t.rot; grp.add(seller.root); }
    for (const [i, g] of L.guests.entries()) { const m = makeMan({ thobe: ['#F2EEE4', '#D9D2C3', '#EDE3CF'][i % 3], shmagh: ['#C8102E', '#FFFFFF', '#1E1E1E'][i % 3] }); const yaw = Math.atan2(L.tea.x - g.x, L.tea.z - g.z); m.root.position.set(lx(g), 0, lz(g)); m.root.rotation.y = yaw; grp.add(m.root); }
    // 💧 عين الماي: حوض حجر مدوّر، عمود بحنفية، وماي
    { const f = L.fountain, ring = new LatheGeometry([[f.r - 0.35, 0], [f.r, 0], [f.r + 0.05, 0.55], [f.r - 0.05, 0.62], [f.r - 0.38, 0.6], [f.r - 0.4, 0.1]].map((a) => new Vector2(a[0], a[1])), 32);
      P.push(tf(paint(ring, (c, x, y, z) => stoneC(c, x, y, z, 7)), lx(f), 0, lz(f)), tf(paint(new CylinderGeometry(0.32, 0.42, 1.5, 10), (c, x, y, z) => stoneC(c, x, y * 2, z, 9)), lx(f), 0.75, lz(f)), tf(paint(new CylinderGeometry(0.04, 0.04, 0.4, 6), '#B8863B'), lx(f) + 0.3, 1.3, lz(f), 0, 0, Math.PI / 2));
      const w = new Mesh(new CircleGeometry(f.r - 0.37, 40), new MeshPhongMaterial({ color: '#5DB4D8', specular: '#FFFFFF', shininess: 140, transparent: true, opacity: 0.85 })); w.rotation.x = -Math.PI / 2; w.position.set(lx(f), 0.5, lz(f)); grp.add(w);
      const dn = 60, dg = new BufferGeometry(); dg.setAttribute('position', new BufferAttribute(new Float32Array(dn * 3), 3)); const dp = new Points(dg, new PointsMaterial({ size: 0.07, color: '#E6F6FF', transparent: true, opacity: 0.85, depthWrite: false })); dp.frustumCulled = false; dp.position.set(lx(f) + 0.5, 1.3, lz(f)); grp.add(dp); anim.drops = dp; }
    // المصاطب الخشب
    for (const b of L.benches) { const ry = -b.rot + Math.PI / 2, cx = lx(b), cz = lz(b); for (const v of [-0.17, 0, 0.17]) P.push(tf(paint(new BoxGeometry(1.9, 0.05, 0.13), '#8A5A32'), cx, 0.46, cz, 0, ry, 0, 1, 1, 1));
      P.push(tf(paint(new BoxGeometry(1.9, 0.4, 0.06), '#7A4E2A'), cx - Math.sin(-ry) * 0.24, 0.74, cz - Math.cos(-ry) * 0.24, 0, ry, 0)); for (const u of [-0.8, 0.8]) P.push(tf(paint(new BoxGeometry(0.08, 0.46, 0.5), '#2E2E2E'), cx + Math.cos(-ry) * u, 0.23, cz - Math.sin(-ry) * u, 0, ry, 0)); }
    // الفوانيس (تضوي بالليل)
    for (const l of L.lamps) { P.push(tf(paint(new CylinderGeometry(0.06, 0.1, 3.2, 8), '#2A2A2A'), lx(l), 1.6, lz(l)), tf(paint(new BoxGeometry(0.34, 0.46, 0.34), '#FFE2A0'), lx(l), 3.3, lz(l)), tf(paint(new ConeGeom(0.3, 0.25), '#2A2A2A'), lx(l), 3.66, lz(l)));
      const s = new Sprite(new SpriteMaterial({ map: glowTex, color: '#FFC85A', transparent: true, opacity: 0.25, depthWrite: false, blending: AdditiveBlending })); s.scale.setScalar(2.2); s.position.set(lx(l), 3.3, lz(l)); grp.add(s); anim.glows.push(s); }
    // 🔭 التلسكوب صوب الوادي
    { const s = L.scope, ry = -s.yaw; for (const k of [0, 2.1, 4.2]) P.push(tf(paint(new CylinderGeometry(0.03, 0.03, 1.3, 5), '#3A3A3A'), lx(s) + Math.cos(k) * 0.22, 0.62, lz(s) + Math.sin(k) * 0.22, Math.cos(k) * 0.2, 0, Math.sin(k) * 0.2));
      P.push(tf(paint(new CylinderGeometry(0.09, 0.12, 0.85, 12), '#B8863B'), lx(s), 1.38, lz(s), 0, ry, Math.PI / 2 - 0.12)); }
    // 🅿️ خطوط الموقف
    for (const pk of L.parking) for (const sd of [-1.65, 1.65]) P.push(tf(paint(new BoxGeometry(5.2, 0.02, 0.12), '#F2EFE6'), lx(pk) - Math.sin(-L.face) * 0, 0.05, lz(pk), 0, -L.face, 0, 1, 1, 1), tf(paint(new BoxGeometry(5.2, 0.02, 0.12), '#F2EFE6'), lx(pk) - Math.sin(L.face) * sd, 0.05, lz(pk) + Math.cos(L.face) * sd, 0, -L.face, 0));
    // اللوحة بالمدخل
    { const s = L.sign; P.push(tf(paint(new CylinderGeometry(0.08, 0.08, 3.2, 6), '#4A3220'), lx(s) - Math.sin(L.face) * 1.6, 1.6, lz(s) + Math.cos(L.face) * 1.6), tf(paint(new CylinderGeometry(0.08, 0.08, 3.2, 6), '#4A3220'), lx(s) + Math.sin(L.face) * 1.6, 1.6, lz(s) - Math.cos(L.face) * 1.6));
      const sg = sign2(textTex(['🌳 ساحة الچنار', `${Math.round(L.y - SEA)} م فوك البحر · چايخانة وعين ماي`], 1024, 300, '#2D5A27'), 3.6, 1.05); sg.position.set(lx(s), 2.7, lz(s)); sg.rotation.y = -L.face; grp.add(sg); }
    const m = new Mesh(merge(P), vc); m.castShadow = true; m.receiveShadow = true; grp.add(m);
    addG(grp, L.x, L.z, 900);
  }
  function ConeGeom(r, h) { return new CylinderGeometry(0.02, r, h, 4); }

  // ================================================================ 🏔️ قمة الهيبة
  if (SITES && SITES.summit) {
    const S = SITES.summit, grp = new Group(); grp.position.set(S.x, S.y, S.z); const P = [];
    const lx = (p) => p.x - S.x, lz = (p) => p.z - S.z, gy = (p) => H(p.x, p.z) - S.y;
    // الرجم: حجار مكدّسة، وعلم «سَما» يرفرف
    { const c = S.cairn; for (let k = 0; k < 26; k++) { const lv = Math.floor(k / 6), a = k * 1.13, r = (1.7 - lv * 0.38) * (0.6 + 0.4 * ((k * 7) % 5) / 5), sz = 0.55 - lv * 0.07; P.push(tf(paint(new DodecahedronGeometry(sz, 0), (cc, x, y, z) => stoneC(cc, x + k, y, z)), lx(c) + Math.cos(a) * r, gy(c) + 0.3 + lv * 0.55, lz(c) + Math.sin(a) * r, k, k * 2, 0, 1, 0.7, 1)); }
      P.push(tf(paint(new CylinderGeometry(0.06, 0.08, 7.5, 8), '#CFCFCF'), lx(c), gy(c) + 3.75, lz(c)));
      const fg = new PlaneGeometry(3.2, 1.9, 16, 4); fg.translate(1.6, 0, 0);
      const fl = new Mesh(fg, new MeshLambertMaterial({ map: canvasTex(256, 152, (g, W, Hh) => { g.fillStyle = '#2F7FC1'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(W * 0.5, Hh * 0.55, Hh * 0.25, 0, TAU); g.fill(); g.fillStyle = '#FFFFFF'; g.beginPath(); g.ellipse(W * 0.5, Hh * 0.8, W * 0.32, Hh * 0.09, 0, 0, TAU); g.fill(); g.fillStyle = '#FFFFFF'; g.font = `900 34px ${FONT}`; g.textAlign = 'center'; g.fillText('سَما', W * 0.5, Hh * 0.3); }), side: DoubleSide }));
      fl.position.set(lx(c), gy(c) + 6.6, lz(c)); grp.add(fl); anim.flags.push({ m: fl, base: fl.geometry.attributes.position.array.slice() }); }
    // صخرة القمة
    { const r = S.rock, g = new IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.25 * Math.sin(x * 3 + y * 2) * Math.cos(z * 2.5); p.setXYZ(i, x * k * r.r, Math.max(-0.3, y) * k * 2.2, z * k * r.r * 0.8); } g.computeVertexNormals();
      P.push(tf(paint(g, (c, x, y, z) => mix(c, '#8E8473', '#C7BDA9', 0.5 + 0.5 * Math.sin(y * 3.1 + x * 0.2))), lx(r), gy(r) + 0.4, lz(r))); }
    // لوحة الارتفاع (برونز على عمود حجر)
    { const q = S.plaque; P.push(tf(paint(new BoxGeometry(0.7, 1.3, 0.5), (c, x, y, z) => stoneC(c, x, y, z, 5)), lx(q), gy(q) + 0.65, lz(q), 0, -q.rot + Math.PI / 2, 0));
      const sg = sign2(textTex(['🏔️ قمة الهيبة', `${Math.round(S.y - SEA)} م فوك البحر`], 512, 300, '#7A5A22', '#FFF2C8', '#E0B040'), 0.9, 0.53); sg.position.set(lx(q) + Math.cos(q.rot) * 0.27, gy(q) + 1.05, lz(q) + Math.sin(q.rot) * 0.27); sg.rotation.y = -q.rot + Math.PI / 2; grp.add(sg); }
    for (const b of S.benches) { const ry = -b.rot + Math.PI / 2; P.push(tf(paint(new BoxGeometry(2.0, 0.45, 0.6), (c, x, y, z) => stoneC(c, x + b.x, y, z, 2)), lx(b), gy(b) + 0.22, lz(b), 0, ry, 0)); }
    for (const b of S.boulders) { const g = new DodecahedronGeometry(b.s, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.4 * Math.abs(Math.sin(i * 1.7)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k); } g.computeVertexNormals();
      P.push(tf(paint(g, (c, x, y, z) => mix(c, '#8A8070', '#BDB3A0', 0.5 + 0.4 * Math.sin(y * 2.4 + b.rot))), lx(b), Math.min(gy(b), H(b.x + 2, b.z) - S.y, H(b.x - 2, b.z) - S.y, H(b.x, b.z + 2) - S.y, H(b.x, b.z - 2) - S.y) + b.s * 0.15, lz(b), 0, b.rot, 0)); }
    const m = new Mesh(merge(P), vc); m.castShadow = true; m.receiveShadow = true; grp.add(m);
    addG(grp, S.x, S.z, 2600);
  }

  // ================================================================ 🪧 لوحات طريق الجبل: المدخل، الارتفاع كل 100 م، وقبل الساحة
  { const road = G.I.pavedRoads.find((r) => r.cls === 'summit');
    if (road) { const pts = road.pts, n = pts.length, grpS = new Group(), P = [];
      const dirAt = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; }; // صوب برّه (القمة = أول نقطة)
      const put = (i, side, lines, bg, w, h, hp = 2.4) => { const p = pts[i], [dx, dz] = dirAt(i), off = road.hw + 1.6, x = p.x - dz * side * off, z = p.z + dx * side * off, y = SEA + p.a; // يواجه الطالع (اللي جاي من برّه)
        P.push(tf(paint(new CylinderGeometry(0.06, 0.06, hp, 6), '#5E6468'), x, y + hp / 2, z)); const sg = sign2(textTex(lines, 512, Math.round(512 * h / w), bg), w, h); sg.position.set(x, y + hp + h / 2 - 0.1, z); sg.rotation.y = Math.atan2(dx, dz); grpS.add(sg); };
      let s = 0; const S2 = [0]; for (let i = 1; i < n; i++) { s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); S2.push(s); }
      const iIn = pts.findIndex((p) => Math.hypot(p.x - M.x, p.z - M.z) > M.edge - 60);
      if (iIn > 0) put(iIn, 1, ['⛰️ جبل الهيبة', `القمة ↑ ${(S2[iIn] / 1000).toFixed(1)} كم · ساحة الچنار بالطريق`], '#1F4E79', 3.4, 1.1, 2.6);
      for (let alt = 300; alt <= 800; alt += 100) { const i = pts.findIndex((p) => p.a <= alt); if (i > 0 && Math.hypot(pts[i].x - M.x, pts[i].z - M.z) < M.edge) put(i, -1, [`${alt} م`], '#5C4A2E', 0.9, 0.45, 1.3); }
      if (M.plaza && M.plaza.roadK != null) { const k = Math.min(n - 1, M.plaza.roadK + 45); put(k, 1, ['🌳 ساحة الچنار ☕', 'بعد 200 م'], '#2D5A27', 2.6, 0.95, 2.4); }
      if (P.length) { const m = new Mesh(merge(P), vc); grpS.add(m); } scene.add(grpS); }
  }

  let t0 = 0;
  function update(t, dt, cam, night = 0) {
    for (const o of groups) o.g.visible = (o.x - cam.x) ** 2 + (o.z - cam.z) ** 2 < o.far * o.far;
    for (const f of anim.flags) { if (!f.m.parent.visible) continue; const p = f.m.geometry.attributes.position, b = f.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3], k = x / 3.2; p.setZ(i, Math.sin(t * 4.2 - x * 2.2) * 0.22 * k + Math.sin(t * 7 - x * 3.1 + b[i * 3 + 1]) * 0.05 * k); } p.needsUpdate = true; }
    if (anim.drops && anim.drops.parent.visible) { const a = anim.drops.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const q = ((t * 1.3 + i / a.count) % 1); a.setXYZ(i, q * 0.35 + Math.sin(i * 7) * 0.02, -q * q * 0.85, Math.cos(i * 5) * 0.03); } a.needsUpdate = true; }
    for (const g of anim.glows) g.material.opacity = 0.12 + night * 0.75;
    t0 = t;
  }
  return { update };
}
