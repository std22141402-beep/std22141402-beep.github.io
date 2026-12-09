// ☁️ نطّة — رسم «ساحة السماء»: جزيرة عايمة بالعالي (1750 م) ترفعها ست محرّكات نفّاثة، وتلف ببطء فوك الجزيرة.
// فوك: عشب وممرات حجر للمنصات الست، جناح بقبة وطاولة خريطة، حدائق ونخل ومصاطب وكشك قهوة وفوانيس، وناس ينتظرون.
// جوّه: صخر مقلوب بجذور معلّقة وبلورات، وشلالين يتناثرون بالهوا. كل المواد بلا ضباب حتى تنشاف صغيرة من الأرض بوضوح.
import {
  Group, Mesh, InstancedMesh, Object3D, BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, TorusGeometry, CircleGeometry, PlaneGeometry,
  RingGeometry, LatheGeometry, IcosahedronGeometry, Vector2, MeshLambertMaterial, MeshBasicMaterial, MeshPhongMaterial, DoubleSide, AdditiveBlending, Color,
  Points, PointsMaterial, BufferGeometry, BufferAttribute, ShaderMaterial,
} from 'three';
import { TAU, clamp, lerp, rng, paint, tf, merge, mix, canvasTex, makeMan, palmGeo, treeGeo, bushGeo } from '../lib3d.js';
import { orangeTree } from './orangeTree.js';
import { pomegranateTree } from './pomegranateTree.js';
import { cherryTree } from './cherryTree.js';

const FONT = '-apple-system, "Geeza Pro", "SF Arabic", sans-serif';

export function createSkyView({ scene, G, sim, mapShot, mapStep, makeBoard }) {
  const SKY = G.SKY, R = SKY.R;
  const root = new Group(); root.name = 'sky-island'; scene.add(root);
  const vc = (o = {}) => new MeshLambertMaterial({ vertexColors: true, fog: false, ...o });
  const P = [], R0 = rng(911);
  // ---------------- السطح: عشب بحافة حجر، وممرات حجر من النص للمنصات، وساحة بلاط بالنص
  { const top = new RingGeometry(0.01, R + 0.4, 128, 48); top.rotateX(-Math.PI / 2);
    P.push(paint(top, (c, x, y, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); let path = 1e9; for (const pa of SKY.PADS) { const u = x * Math.cos(pa) + z * Math.sin(pa), v = -x * Math.sin(pa) + z * Math.cos(pa); if (u > 0) path = Math.min(path, Math.abs(v)); }
      if (r < 17) mix(c, '#E9E1CF', '#D6CBB2', ((Math.floor(r / 2.2) + Math.floor(a * 6)) % 2) * 0.6); else if (path < 2.6 || r > R - 2.2) mix(c, '#CFC5AE', '#BDB197', ((Math.floor(r / 1.6) + Math.floor(path)) % 2) * 0.7); else mix(c, '#6FAF4E', '#8BC45F', (Math.sin(x * 0.7) * Math.cos(z * 0.6) + 1) / 2); })); }
  // ---------------- الجسم: صخر مقلوب طبقات (وجه ترابي ثم صخر) مع نتوءات
  { const prof = []; for (let i = 0; i <= 18; i++) { const t = i / 18, r = (R + 1.5) * (1 - Math.pow(t, 1.35)) * (1 - t * 0.12), y = -t * 95 - (t > 0.98 ? 6 : 0); prof.push(new Vector2(Math.max(0.5, r), y)); }
    const body = new LatheGeometry(prof.reverse(), 64); const pa = body.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), a = Math.atan2(z, x), n = 1 + 0.14 * Math.sin(a * 7 + y * 0.11) + 0.08 * Math.sin(a * 17 - y * 0.3) + (y < -3 ? 0.06 * Math.sin(y * 0.9 + a * 3) : 0); pa.setX(i, x * n); pa.setZ(i, z * n); }
    body.computeVertexNormals();
    P.push(paint(body, (c, x, y) => { const k = clamp(-y / 95, 0, 1); if (y > -2.5) c.set('#5E8C3A'); else if (y > -9) mix(c, '#8A6A45', '#6E5236', Math.random() * 0.5); else mix(c, '#8E8478', '#5F5850', k * 0.8 + Math.random() * 0.15); }));
    for (let k = 0; k < 26; k++) { const a = R0() * TAU, r = 10 + R0() * (R - 20), y = -20 - R0() * 40, s = 4 + R0() * 9; P.push(paint(tf(new IcosahedronGeometry(s, 0), Math.cos(a) * r * 0.9, y - (R - r) * 0.2, Math.sin(a) * r * 0.9, R0(), R0(), R0(), 1, 1.6, 1), '#7C746A')); }
    // جذور معلّقة
    for (let k = 0; k < 40; k++) { const a = R0() * TAU, r = R * (0.7 + R0() * 0.28), L = 6 + R0() * 18; P.push(paint(tf(new CylinderGeometry(0.05, 0.25, L, 4), Math.cos(a) * r, -4 - L / 2 - (R - r) * 0.4, Math.sin(a) * r), '#5B4632')); } }
  // ---------------- الحافة: سياج زجاج بأعمدة نحاس (فتحات للمنصات)
  const glassP = [];
  { const n = 220; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; if (SKY.PADS.some((pa) => Math.abs(Math.atan2(Math.sin(a - pa), Math.cos(a - pa))) * R < SKY.PAD_W + 0.4)) continue;
      const x = Math.cos(a) * (R - 0.3), z = Math.sin(a) * (R - 0.3), w = (TAU * R) / n + 0.02;
      if (i % 2 === 0) P.push(tf(paint(new CylinderGeometry(0.07, 0.07, 1.15, 6), '#B8863B'), x, 0.58, z));
      glassP.push(tf(paint(new BoxGeometry(w, 1.0, 0.05), '#BFE6F5'), x, 0.6, z, 0, -a + Math.PI / 2, 0));
      P.push(tf(paint(new BoxGeometry(w, 0.08, 0.14), '#B8863B'), x, 1.15, z, 0, -a + Math.PI / 2, 0)); } }
  // ---------------- منصات القفز: لسان خشب بحافة نحاس، قوس «🪂 نقطة القفز»، أعلام وكيس هوا
  const padLabels = [];
  for (const it of SKY.items.filter((q) => q.t === 'pad')) {
    const a = it.a, c = Math.cos(a), s = Math.sin(a), L = SKY.PAD_L + 2, W = SKY.PAD_W * 2;
    const deck = paint(new BoxGeometry(L, 0.5, W), (cc, x) => cc.set(Math.floor((x + L / 2) / 0.6) % 2 ? '#9C6B3E' : '#8A5A32'));
    P.push(tf(deck, c * (R - 1 + L / 2), -0.22, s * (R - 1 + L / 2), 0, -a, 0)); // سطحه 3 سم فوك العشب (ما يتداخل وياه)
    for (const sd of [-1, 1]) { for (let k = 0; k <= 5; k++) { const u = R + (k / 5) * (SKY.PAD_L - 0.5); P.push(tf(paint(new CylinderGeometry(0.06, 0.06, 1.1, 6), '#B8863B'), c * u - s * sd * (SKY.PAD_W - 0.1), 0.55, s * u + c * sd * (SKY.PAD_W - 0.1))); }
      P.push(tf(paint(new BoxGeometry(SKY.PAD_L, 0.08, 0.1), '#B8863B'), c * (R + SKY.PAD_L / 2) - s * sd * (SKY.PAD_W - 0.1), 1.1, s * (R + SKY.PAD_L / 2) + c * sd * (SKY.PAD_W - 0.1), 0, -a, 0)); }
    // القوس
    const ax = c * (R - 0.5), az = s * (R - 0.5);
    for (const sd of [-1, 1]) P.push(tf(paint(new BoxGeometry(0.7, 5.2, 0.7), '#E8DCC2'), ax - s * sd * (SKY.PAD_W + 0.4), 2.6, az + c * sd * (SKY.PAD_W + 0.4)));
    const arch = new TorusGeometry(SKY.PAD_W + 0.4, 0.3, 8, 28, Math.PI); P.push(tf(paint(arch, '#E8DCC2'), ax, 5.2, az, 0, -a + Math.PI / 2, 0));
    // سهم مرسوم بالأرض
    for (let k = 0; k < 3; k++) P.push(tf(paint(new CylinderGeometry(0.85, 0.85, 0.02, 3), '#F4D35E'), c * (R + 2 + k * 3), 0.045, s * (R + 2 + k * 3), 0, Math.atan2(c, s), 0)); // سهم مصبوغ عالخشب
    padLabels.push({ a, x: ax, z: az });
    // أعلام ملوّنة على حبل بين القوس والعمود
    for (const sd of [-1, 1]) P.push(tf(paint(new CylinderGeometry(0.05, 0.05, 4.2, 6), '#6B6B6B'), c * (R + SKY.PAD_L) - s * sd * (SKY.PAD_W - 0.1), 2.1, s * (R + SKY.PAD_L) + c * sd * (SKY.PAD_W - 0.1)));
  }
  // ---------------- العناصر
  const palmR = rng(33), PT = [], PP = [], RT = [];
  for (const it of SKY.items) {
    if (it.t === 'pavilion') { // قبة بيضة على 8 أعمدة، ودرجتين، وطاولة خريطة بالنص
      P.push(tf(paint(new CylinderGeometry(11.6, 11.6, 0.3, 48), '#E9E1CF'), 0, 0.15, 0), tf(paint(new CylinderGeometry(10.5, 10.5, 0.3, 48), '#F4EEE0'), 0, 0.45, 0)); // درجتين: 0.3 و0.6
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; P.push(tf(paint(new CylinderGeometry(0.42, 0.5, 6.3, 12), '#F7F2E8'), Math.cos(a) * 8.5, 0.6 + 3.15, Math.sin(a) * 8.5), tf(paint(new BoxGeometry(1.2, 0.4, 1.2), '#E2D6BD'), Math.cos(a) * 8.5, 7.1, Math.sin(a) * 8.5)); }
      P.push(tf(paint(new TorusGeometry(8.5, 0.45, 8, 48), '#E2D6BD'), 0, 7.3, 0, Math.PI / 2, 0, 0));
      const dome = new SphereGeometry(9.2, 40, 16, 0, TAU, 0, Math.PI / 2); dome.scale(1, 0.62, 1); P.push(tf(paint(dome, (c, x, y, z) => mix(c, '#2E7D9A', '#4FB0C6', (Math.floor(Math.atan2(z, x) * 5) % 2) * 0.5 + y * 0.03)), 0, 7.4, 0));
      P.push(tf(paint(new SphereGeometry(0.7, 12, 8), '#E0B040'), 0, 13.4, 0), tf(paint(new CylinderGeometry(0.06, 0.06, 2.4, 6), '#E0B040'), 0, 14.6, 0));
      P.push(tf(paint(new CylinderGeometry(1.9, 1.5, 1.0, 24), '#9C6B3E'), 0, 1.1, 0));
    } else if (it.t === 'garden') { // حديقة دائرية: حافة حجر، ورد، شجرة بالنص
      P.push(tf(paint(new CylinderGeometry(5.2, 5.4, 0.5, 28), '#CFC5AE'), it.x, 0.25, it.z), tf(paint(new CylinderGeometry(4.8, 4.8, 0.52, 28), '#5A3E26'), it.x, 0.27, it.z));
      for (let k = 0; k < 26; k++) { const a = palmR() * TAU, r = 1.5 + palmR() * 3; P.push(tf(paint(new SphereGeometry(0.28, 6, 5), ['#E4572E', '#F3A712', '#E83F6F', '#FFFFFF', '#A06CD5'][k % 5]), it.x + Math.cos(a) * r, 0.65, it.z + Math.sin(a) * r)); }
      { const k = Math.floor(palmR() * 3), g = [orangeTree, pomegranateTree, cherryTree][k](11 + k * 12, 0); RT.push(tf(g, it.x, 0.5, it.z, 0, palmR() * TAU, 0, 1, 1, 1)); } // 🍊🌺🍒 شجر حقيقي بالحدائق
    } else if (it.t === 'palm') { PP.push(tf(palmGeo(palmR, (palmR() - 0.5) * 1.2, 8), it.x, 0, it.z, 0, palmR() * TAU, 0, 2.2)); P.push(tf(paint(new CylinderGeometry(0.9, 0.7, 0.5, 12), '#CFC5AE'), it.x, 0.25, it.z)); }
    else if (it.t === 'bench') { const a = it.a; P.push(tf(paint(new BoxGeometry(0.5, 0.08, 1.8), '#8A5A32'), it.x, 0.48, it.z, 0, -a, 0), tf(paint(new BoxGeometry(0.08, 0.5, 1.8), '#8A5A32'), it.x + Math.cos(a) * -0.22, 0.75, it.z + Math.sin(a) * -0.22, 0, -a, 0));
      for (const sd of [-0.7, 0.7]) P.push(tf(paint(new BoxGeometry(0.45, 0.45, 0.08), '#3A3D44'), it.x - Math.sin(a) * sd, 0.24, it.z + Math.cos(a) * sd, 0, -a, 0)); }
    else if (it.t === 'lamp') P.push(tf(paint(new CylinderGeometry(0.07, 0.1, 3.2, 8), '#2E2E2E'), it.x, 1.6, it.z), tf(paint(new SphereGeometry(0.28, 10, 8), '#FFE7A8'), it.x, 3.35, it.z));
    else if (it.t === 'cafe') { const a = it.a, c = Math.cos(a), s = Math.sin(a);
      P.push(tf(paint(new BoxGeometry(4.2, 2.6, 3.2), '#E8DCC2'), it.x, 1.3, it.z, 0, -a, 0), tf(paint(new BoxGeometry(5, 0.2, 4.2, 10, 1, 1), (cc, x) => cc.set(Math.floor((x + 2.5) / 0.5) % 2 ? '#F4EDE0' : '#C0392B')), it.x, 2.8, it.z, 0, -a, 0));
      for (let k = 0; k < 3; k++) { const b = a + (k - 1) * 0.12, r = 57.5; const tx = Math.cos(b) * r, tz = Math.sin(b) * r; P.push(tf(paint(new CylinderGeometry(0.5, 0.5, 0.06, 14), '#F4F4F0'), tx, 0.8, tz), tf(paint(new CylinderGeometry(0.06, 0.06, 0.8, 6), '#3A3D44'), tx, 0.4, tz), tf(paint(new CylinderGeometry(0.08, 0.6, 2.4, 10, 1, true), k % 2 ? '#F3A712' : '#2E8B57'), tx, 2.0, tz)); } }
  }
  const mesh = new Mesh(merge(P), vc()); mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh);
  for (const L of [PT, PP, RT]) if (L.length) { const m2 = new Mesh(merge(L), vc({ side: DoubleSide })); m2.castShadow = true; root.add(m2); }
  // 👳 بسطة أبو جاسم: خيمة شعر مخططة، سجادة، شوالات بهارات، صناديق، فانوس، ولوحة — وأبو جاسم نفسه واكف بيها
  let abu = null;
  for (const it of SKY.items) if (it.t === 'bazaar') {
    const g = new Group(); g.position.set(it.x, 0, it.z); g.rotation.y = -it.a - Math.PI / 2; const Q = []; // محلي: -z = صوب نص الجزيرة
    for (const [sx, sz] of [[-2.2, -1.6], [2.2, -1.6], [-2.2, 1.6], [2.2, 1.6]]) Q.push(tf(paint(new CylinderGeometry(0.07, 0.08, 2.9, 6), '#5C3A1A'), sx, 1.45, sz));
    Q.push(tf(paint(new BoxGeometry(5.0, 0.08, 4.0, 20, 1, 1), (c, x) => c.set(Math.floor((x + 2.5) / 0.5) % 2 ? '#2A2320' : '#E9DCC0')), 0, 3.0, 0, 0.08, 0, 0));
    Q.push(tf(paint(new BoxGeometry(4.4, 0.03, 3.0), (c, x, y, z) => c.set((Math.floor((x + 3) * 2.5) + Math.floor((z + 3) * 2.5)) % 3 ? '#8E1B26' : '#1F2F5C')), 0, 0.03, 0.2));
    const sk = ['#C1502E', '#E3B23C', '#7A9E3B', '#B5651D', '#D4A373', '#8E2C2C']; for (let k = 0; k < 6; k++) Q.push(tf(paint(new CylinderGeometry(0.3, 0.36, 0.6, 10), (c, x, y) => c.set(y > 0.25 ? sk[k] : '#CDB894')), -1.6 + k * 0.62, 0.3, -1.25));
    Q.push(tf(paint(new BoxGeometry(1.0, 0.7, 0.7), '#7A4E25'), 1.7, 0.35, 1.0), tf(paint(new BoxGeometry(0.8, 0.5, 0.6), '#A0703C'), 1.6, 0.95, 1.0, 0, 0.3, 0), tf(paint(new BoxGeometry(1.6, 0.85, 0.7), '#8B5A2B'), -0.8, 0.43, 1.3));
    const m = new Mesh(merge(Q), vc({ side: DoubleSide })); m.castShadow = true; m.receiveShadow = true; g.add(m);
    const sgM = new MeshBasicMaterial({ map: canvasTex(512, 128, (c, W, Hh) => { c.fillStyle = '#5C3A1A'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#E0B040'; c.lineWidth = 8; c.strokeRect(6, 6, W - 12, Hh - 12); c.fillStyle = '#FFF2C8'; c.font = `900 60px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('👳 بسطة أبو جاسم', W / 2, Hh / 2); }), fog: false, side: DoubleSide });
    const sg = new Mesh(new PlaneGeometry(3.4, 0.85), sgM); sg.position.set(0, 3.55, -2.05); g.add(sg);
    abu = makeMan({ thobe: '#F4F1EA', bisht: '#3B2416', shmagh: '#C8102E', beard: '#B9B4AA', beads: true, gold: true }); abu.root.position.set(0.4, 0.04, -0.3); abu.root.scale.setScalar(1.04); g.add(abu.root);
    root.add(g); abu.g = g;
  }
  // 🪨 جزر صغيرة عايمة حوالين ساحة السماء (صخر مقلوب وفوكه عشب وشجيرة) تدور ببطء
  const islets = new Group(); root.add(islets);
  { const Q = []; const ir = rng(515); for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + ir() * 0.4, r = R + 40 + ir() * 45, y = -18 - ir() * 50, s = 4 + ir() * 7, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
      const body = new ConeGeometry(s, s * 2.4, 9, 3); body.rotateX(Math.PI); const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const k2 = 1 + 0.22 * Math.sin(i * 2.3); p.setX(i, p.getX(i) * k2); p.setZ(i, p.getZ(i) * k2); } body.computeVertexNormals();
      Q.push(tf(paint(body, (c, x, yy) => mix(c, '#7E6A55', '#A08B72', 0.5 + 0.5 * Math.sin(yy * 1.4))), cx, y - s * 1.2, cz), tf(paint(new CylinderGeometry(s * 1.02, s * 1.02, 0.6, 9), '#6FAF4E'), cx, y + 0.2, cz));
      Q.push(tf(paint(new IcosahedronGeometry(s * 0.35, 0), '#4F8A3A'), cx + s * 0.3, y + s * 0.35, cz - s * 0.2));
      for (let q = 0; q < 4; q++) Q.push(tf(paint(new CylinderGeometry(0.04, 0.12, 3 + ir() * 6, 4), '#5B4632'), cx + (ir() - 0.5) * s, y - s * 2 - ir() * 2, cz + (ir() - 0.5) * s)); }
    islets.add(new Mesh(merge(Q), vc())); }
  const glass = new Mesh(merge(glassP), new MeshPhongMaterial({ color: '#BFE6F5', transparent: true, opacity: 0.32, shininess: 90, fog: false, side: DoubleSide })); root.add(glass);
  // لافتات المنصات (وجهين)
  const label = (text, w, h, bg) => { const m = new MeshBasicMaterial({ map: canvasTex(512, Math.round((512 * h) / w), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = '#F4E3B5'; c.lineWidth = 6; c.strokeRect(4, 4, W - 8, H - 8); c.fillStyle = '#FFF'; c.font = `900 ${Math.round(H * 0.52)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H / 2 + 3); }), fog: false }); return new Mesh(new PlaneGeometry(w, h), m); };
  for (const p of padLabels) for (const sd of [1, -1]) { const s1 = label('🪂 نقطة القفز', 7.2, 0.95, '#C0392B'); s1.position.set(p.x + Math.cos(p.a) * 0.06 * sd, 6.4, p.z + Math.sin(p.a) * 0.06 * sd); s1.rotation.y = -p.a + Math.PI / 2 + (sd > 0 ? 0 : Math.PI); root.add(s1); }
  { const s1 = label('☁️ ساحة السماء', 8, 1.2, '#1F4E79'); s1.position.set(0, 9.2, 9.5); root.add(s1); const s2 = s1.clone(); s2.rotation.y = Math.PI; s2.position.z = -9.5; root.add(s2); }
  // 📜 لوحة طلبات أبو جاسم (نفس لوحة الجزيرة، والأوراق تتحدّث)
  if (makeBoard) { const b = SKY.board, bg = makeBoard(); bg.position.set(b.x, 0, b.z); bg.rotation.y = -b.rot; root.add(bg); }
  // طاولة الخريطة: صورة الجزيرة (تتحدّث لمن تجهز)
  const mapMat = new MeshBasicMaterial({ color: '#C9D8C0', fog: false }); const mapM = new Mesh(new CircleGeometry(1.75, 40), mapMat); mapM.rotation.x = -Math.PI / 2; mapM.position.y = 1.62; root.add(mapM); let mapDone = false;
  // ---------------- المحرّكات: ست نفّاثات تحت الحافة، مراوح تدور، حلقات تضوي، ولهب أزرق لتحت
  const engines = [], fans = [], flames = [];
  const nacM = new MeshPhongMaterial({ color: '#4B5563', shininess: 60, specular: '#AAAAAA', fog: false }), brass = new MeshPhongMaterial({ color: '#B8863B', shininess: 80, fog: false });
  const glowM = new MeshBasicMaterial({ color: '#7FDBFF', fog: false }), flameM = new MeshBasicMaterial({ color: '#5AC8FA', transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, fog: false, side: DoubleSide });
  // كل محرّك: قطع ثابتة مدموجة بمادّتها (رسم أقل = أسلس)، والمروحة قطعة وحدة تدور
  const NAC = [], BRS = [], INN = [], GLW = [], FL1 = [], FL2 = [];
  const fanG = (() => { const b = []; for (let q = 0; q < 7; q++) { const a = (q / 7) * TAU; b.push(tf(new BoxGeometry(3.6, 0.12, 0.9), Math.cos(-a) * 2.1, 0, Math.sin(-a) * 2.1, 0.4, a, 0)); } return merge(b.map((g) => paint(g, '#4B5563'))); })();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + Math.PI / 6 + 0.26, r = R + 9, ex = Math.cos(a) * r, ez = Math.sin(a) * r, S = 1.35;
    const L = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => tf(geo, ex + x * S, -9 + y * S, ez + z * S, rx, ry, rz, S, S, S);
    NAC.push(L(paint(new BoxGeometry(2.4, 2.4, 22), '#4B5563'), -Math.cos(a) * 9, 3, -Math.sin(a) * 9, 0, -a + Math.PI / 2, 0), L(paint(new CylinderGeometry(4.2, 3.4, 10, 28, 1, true), '#4B5563'), 0, 0, 0));
    INN.push(L(paint(new CylinderGeometry(4.0, 3.2, 10, 28, 1, true), '#1C2530'), 0, 0, 0));
    BRS.push(L(paint(new BoxGeometry(1.2, 9, 1.2), '#B8863B'), -Math.cos(a) * 5, 6, -Math.sin(a) * 5), L(paint(new TorusGeometry(4.2, 0.45, 10, 32), '#B8863B'), 0, 5, 0, Math.PI / 2), L(paint(new SphereGeometry(1, 14, 10), '#B8863B'), 0, 1, 0));
    GLW.push(L(paint(new TorusGeometry(3.45, 0.35, 10, 32), '#7FDBFF'), 0, -5, 0, Math.PI / 2));
    FL1.push(L(paint(new ConeGeometry(3.2, 26, 24, 1, true), '#FFFFFF'), 0, -18, 0, Math.PI)); FL2.push(L(paint(new ConeGeometry(1.8, 14, 18, 1, true), '#FFFFFF'), 0, -12, 0, Math.PI));
    const fan = new Mesh(fanG, nacM); fan.position.set(ex, -9 + 1 * S, ez); fan.scale.setScalar(S); root.add(fan); fans.push(fan);
  }
  const vcP = (o) => new MeshPhongMaterial({ vertexColors: true, fog: false, ...o });
  root.add(new Mesh(merge(NAC), vcP({ shininess: 60, specular: '#AAAAAA' })), new Mesh(merge(BRS), vcP({ shininess: 80 })), new Mesh(merge(INN), new MeshBasicMaterial({ vertexColors: true, side: 1, fog: false })), new Mesh(merge(GLW), new MeshBasicMaterial({ vertexColors: true, fog: false })));
  const fl1 = new Mesh(merge(FL1), flameM), fl2 = new Mesh(merge(FL2), new MeshBasicMaterial({ color: '#E8FBFF', transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false, fog: false })); root.add(fl1, fl2); flames.push(fl1, fl2);
  // ---------------- شلالين يتناثرون بالهوا من الحافة
  const falls = [];
  for (const a of [1.1, 3.9]) { const fm = new MeshBasicMaterial({ color: '#CFEFFF', transparent: true, opacity: 0.5, fog: false, side: DoubleSide, depthWrite: false }); const pl = new Mesh(new PlaneGeometry(9, 120, 1, 12), fm); const pa = pl.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const y = pa.getY(i), t = (60 - y) / 120; pa.setX(i, pa.getX(i) * (1 + t * 3)); } pl.position.set(Math.cos(a) * (R + 1.5), -60, Math.sin(a) * (R + 1.5)); pl.rotation.y = -a + Math.PI / 2; root.add(pl); falls.push(fm); }
  // غيوم صغيرة حواليها
  const cloudM = new MeshLambertMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85, fog: false, emissive: '#B8C7D6' });
  { const CL = []; for (let k = 0; k < 9; k++) { const a = R0() * TAU, r = R + 30 + R0() * 60, cx = Math.cos(a) * r, cy = -40 - R0() * 60, cz = Math.sin(a) * r; for (let q = 0; q < 5; q++) { const g = paint(new SphereGeometry(6 + R0() * 7, 10, 8), '#FFFFFF'); CL.push(tf(g, cx + (q - 2) * 7 + R0() * 4, cy + R0() * 3, cz + R0() * 6, 0, 0, 0, 1, 0.55, 1)); } } root.add(new Mesh(merge(CL), cloudM)); } // غيوم بقطعة وحدة
  // ---------------- الناس اللي ينتظرون
  const LOOKS = ['#D8CDB8', '#F4F1EA', '#CFE0E8', '#E9E2D0', '#B9C7B1', '#F2E8D5', '#D6C7E8', '#F7D9C4'], SH = ['#C8102E', '#F4F1EA', '#1E1E1E'];
  const people = SKY.people.map((p, i) => { const m = makeMan({ thobe: LOOKS[i % LOOKS.length], bisht: i % 5 === 0 ? '#2D3A4E' : null, shmagh: SH[i % 3], beard: i % 3 ? '#3A3430' : 'none', beads: i % 4 === 0 }); m.root.position.set(p.x, 0, p.z); m.root.rotation.y = -p.face + Math.PI / 2; root.add(m.root); return { m, p }; });
  // ---------------- 🎆 الرجعة للسما: عمود الشعلة الذهبية، وشعاع السحب
  const goldM = new MeshPhongMaterial({ color: '#E9B949', emissive: '#7A5200', shininess: 90, fog: false });
  // ✨ شعاع السحب (tractor beam): مخروط ضوء من بطن الجزيرة للأرض — خطوط تنزل، حلقات تصعد، ذرّات ترتفع وتلف، ودوّامة غبار بالأرض
  const BR = 3.4, BT = 1.5; // نص القطر تحت (يغطي منطقة السحب) وفوك (عند الفتحة)
  const beamU = { t: { value: 0 }, a: { value: 0 }, rb: { value: BR } };
  const beamM = (core) => new ShaderMaterial({
    uniforms: { ...beamU, s: { value: core ? 0.42 : 1 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false,
    vertexShader: 'uniform float rb; uniform float s; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv; vec3 p = position; p.xz *= mix(rb, ' + BT.toFixed(2) + ', uv.y) * s; vec4 w = modelViewMatrix * vec4(p,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }',
    fragmentShader: `uniform float t; uniform float a; varying vec2 vU; varying vec3 vN; varying vec3 vV;
      float h(float n){ return fract(sin(n)*43758.5453); }
      void main(){
        float edge = 1.0 - abs(dot(normalize(vN), normalize(vV))); edge = ${core ? '0.55 + 0.45*edge' : 'pow(edge, 1.6)'};
        float u = vU.x * ${core ? '10.0' : '28.0'}, id = floor(u), f = fract(u);
        float st = smoothstep(0.0, 0.5, f) * smoothstep(1.0, 0.5, f); // خطوط طولية ناعمة
        float flow = 0.55 + 0.45 * sin((vU.y * ${core ? '7.0' : '11.0'} + t * (1.6 + h(id) * 1.4)) * 6.2832 + h(id) * 6.0); // نبضات تمشي لفوك
        float ends = smoothstep(0.0, 0.06, vU.y) * (0.55 + 0.45 * smoothstep(1.0, 0.75, vU.y));
        float k = (0.35 + 0.65 * st * flow) * edge * ends * a;
        vec3 c = mix(vec3(0.45, 0.85, 1.0), vec3(0.95, 1.0, 1.0), ${core ? '0.7' : '0.25'} + 0.3 * flow);
        gl_FragColor = vec4(c * k * ${core ? '0.13' : '0.36'}, 1.0);
      }`,
  });
  const beamG = new Group(); beamG.visible = false; scene.add(beamG);
  const cone = new Mesh(new CylinderGeometry(1, 1, 1, 40, 1, true), beamM(false)); cone.geometry.translate(0, 0.5, 0); beamG.add(cone); // من 0 (الأرض) لـ1 (الجزيرة)
  const core = new Mesh(new CylinderGeometry(1, 1, 1, 20, 1, true), beamM(true)); core.geometry.translate(0, 0.5, 0); beamG.add(core);
  const glowT = canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(190,245,255,0.75)'); g.addColorStop(0.6, 'rgba(110,200,255,0.22)'); g.addColorStop(1, 'rgba(80,160,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const ringT = canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 40, 64, 64, 64); g.addColorStop(0, 'rgba(160,235,255,0)'); g.addColorStop(0.55, 'rgba(220,250,255,1)'); g.addColorStop(1, 'rgba(120,210,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const addM = (map, op = 1) => new MeshBasicMaterial({ map, transparent: true, opacity: op, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });
  const pool = new Mesh(new CircleGeometry(BR * 1.9, 40), addM(glowT, 0.9)); pool.rotation.x = -Math.PI / 2; beamG.add(pool); // بقعة الضوء على الأرض
  const ripples = [0, 1, 2].map(() => { const m = new Mesh(new PlaneGeometry(1, 1), addM(ringT, 0.8)); m.rotation.x = -Math.PI / 2; beamG.add(m); return m; }); // موجات تطلع من المركز (الغبار ينفضّ)
  const hoops = [0, 1, 2, 3, 4].map(() => { const m = new Mesh(new TorusGeometry(1, 0.022, 5, 56), addM(null, 0.9)); m.material.color = new Color('#CFF6FF'); m.rotation.x = Math.PI / 2; beamG.add(m); return m; }); // حلقات ضوء تصعد على جسم اللاعب
  const lens = new Mesh(new CircleGeometry(BT * 2.4, 32), addM(glowT, 1)); lens.rotation.x = Math.PI / 2; beamG.add(lens); // فتحة الإشعاع تحت الجزيرة
  const tipG = new Mesh(new SphereGeometry(1, 16, 12), addM(glowT, 0.95)); beamG.add(tipG); // راس الشعاع وهو ينزل
  const NP = 160, pp = new Float32Array(NP * 3), pSeed = Array.from({ length: NP }, (_, i) => ({ a: (i * 2.399) % TAU, r: Math.sqrt(((i * 0.618) % 1)), s: 0.5 + ((i * 0.37) % 1), h: (i * 0.131) % 1, dust: i < 40 }));
  const pGeo = new BufferGeometry(); pGeo.setAttribute('position', new BufferAttribute(pp, 3));
  const motes = new Points(pGeo, new PointsMaterial({ size: 0.28, map: glowT, transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false, color: '#DFF8FF', fog: false, sizeAttenuation: true })); motes.frustumCulled = false; beamG.add(motes);
  // 🎆 عمود الشعلة (الإشارة للجزيرة قبل ما توصل)
  const beam = new Mesh(new CylinderGeometry(0.9, 1.5, 1, 12, 1, true), new MeshBasicMaterial({ color: '#FFC43D', transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
  beam.visible = false; scene.add(beam);
  const spark = new Mesh(new SphereGeometry(1.4, 12, 10), new MeshBasicMaterial({ color: '#FFF3B0', transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, fog: false })); spark.visible = false; scene.add(spark);
  function updateFlare(t, pos) {
    const F = sim.S.flare, show = F && F.x != null && F.st !== 'ready' && F.st !== 'done';
    beam.visible = spark.visible = !!show && F.st === 'coming'; // عمود الإشارة بس لحد ما توصل الجزيرة — بعدين شعاع السحب ياخذ مكانه
    if (beam.visible) { const hgt = 900; beam.scale.set(1 + Math.sin(t * 6) * 0.08, hgt, 1 + Math.sin(t * 6) * 0.08); beam.position.set(F.x, F.gy + hgt / 2, F.z); beam.material.opacity = 0.22 + Math.sin(t * 4) * 0.07; spark.position.set(F.x, F.gy + 3.2 + Math.sin(t * 3) * 0.4, F.z); spark.scale.setScalar(0.32 + Math.sin(t * 9) * 0.08); }
    const on = !!show && (F.st === 'lower' || F.st === 'wait' || F.st === 'lift' || F.st === 'retract'); beamG.visible = on; if (!on) { beamU.a.value = 0; return; }
    // الشعاع: من فتحة الجزيرة (top) لراسه (bot). ينزل وية 'lower'، يبقى واصل للأرض بالانتظار والسحب، ويرجع يصعد بالسحب للداخل
    const top = pos.y - SKY.BOTTOM, bot = F.st === 'lift' || F.st === 'wait' ? F.gy : F.by, L = Math.max(0.5, top - bot), full = top - F.gy;
    const fade = F.st === 'retract' ? clamp(1 - F.t / 9, 0, 1) * 0.7 + 0.3 : F.st === 'lower' ? clamp(F.t / 1.2, 0, 1) : 1;
    beamU.t.value = t; beamU.a.value = fade * (0.85 + Math.sin(t * 7.3) * 0.06 + Math.sin(t * 2.1) * 0.05);
    beamG.position.set(F.x, bot, F.z);
    const rB = lerp(BT, BR, clamp(L / Math.max(1, full), 0, 1)); // نص القطر عند الراس (المخروط ينفتح كل ما ينزل)
    beamU.rb.value = rB; cone.scale.set(1, L, 1); core.scale.set(1, L, 1); cone.frustumCulled = core.frustumCulled = false; const rAt = (y) => lerp(rB, BT, clamp(y / L, 0, 1));
    lens.position.y = L - 0.05; lens.scale.setScalar(1 + Math.sin(t * 9) * 0.06);
    const grounded = F.st === 'wait' || F.st === 'lift';
    tipG.visible = !grounded; tipG.position.y = 0; tipG.scale.setScalar(1.6 + Math.sin(t * 11) * 0.2);
    pool.visible = grounded || (F.st === 'lower' && L > full - 2); pool.position.y = 0.12; pool.material.opacity = 0.42 + Math.sin(t * 5) * 0.08;
    ripples.forEach((m, i) => { const ph = (t * 0.55 + i / 3) % 1; m.visible = pool.visible; m.position.y = 0.15 + i * 0.01; m.scale.setScalar(2 + ph * BR * 4.2); m.material.opacity = (1 - ph) * 0.45; });
    hoops.forEach((m, i) => { const ph = (t * 0.22 + i / hoops.length) % 1, y = ph * L, r = rAt(y) * 0.92; m.position.y = y; m.scale.setScalar(Math.max(0.3, r)); m.material.opacity = Math.sin(ph * Math.PI) * (grounded ? 0.55 : 0.3) * fade; });
    for (let i = 0; i < NP; i++) { // ذرّات: داخل الشعاع تصعد بلولب؛ والغبار (أول 40) يطير برّه على الأرض
      const q = pSeed[i];
      if (q.dust) { const ph = (t * 0.35 * q.s + q.h) % 1, a = q.a + ph * 0.6, r = BR * (0.6 + ph * 1.6); pp[i * 3] = Math.cos(a) * r; pp[i * 3 + 1] = grounded ? 0.15 + Math.sin(ph * Math.PI) * 0.9 * q.s : -1e4; pp[i * 3 + 2] = Math.sin(a) * r; continue; }
      const ph = (t * 0.09 * q.s + q.h) % 1, y = ph * L, a = q.a + t * (0.6 + q.s * 0.7) + ph * 4, rr = rAt(y) * (0.15 + 0.8 * q.r);
      pp[i * 3] = Math.cos(a) * rr; pp[i * 3 + 1] = y; pp[i * 3 + 2] = Math.sin(a) * rr;
    }
    pGeo.attributes.position.needsUpdate = true;
  }
  // ---------------- التحديث
  let near = false;
  function update(t, dt, cam) {
    const pos = SKY.now(sim.S.t); root.position.set(pos.x, pos.y, pos.z); updateFlare(t, pos);
    const dx = cam.x - pos.x, dy = cam.y - pos.y, dz = cam.z - pos.z, d = Math.hypot(dx, dy, dz); near = d < 450;
    for (const f of fans) f.rotation.y += dt * 9;
    islets.rotation.y = t * 0.012; islets.position.y = Math.sin(t * 0.4) * 1.2;
    if (abu && near) { const h = sim.S.hero, lx = (h.lx != null ? h.lx : h.x - pos.x) - abu.g.position.x, lz = (h.lz != null ? h.lz : h.z - pos.z) - abu.g.position.z, d = Math.hypot(lx, lz); // أبو جاسم يباوع عليك إذا قريب
      const want = d < 14 ? Math.atan2(lx, lz) - abu.g.rotation.y : Math.sin(t * 0.3) * 0.4; if (Number.isFinite(want)) abu.root.rotation.y += (Math.atan2(Math.sin(want - abu.root.rotation.y), Math.cos(want - abu.root.rotation.y))) * Math.min(1, dt * 3);
      if (abu.arms && abu.arms[1] && abu.arms[1].sh) abu.arms[1].sh.rotation.z = d < 8 ? 2.4 + Math.sin(t * 6) * 0.3 : 0.12; }
    flames.forEach((f, i) => { f.material.opacity = (i % 2 ? 0.55 : 0.5) + Math.sin(t * 20 + i) * 0.06 + Math.sin(t * 31 + i * 2) * 0.03; }); // يرفرف (الشفافية)
    falls.forEach((m, i) => { m.opacity = 0.42 + Math.sin(t * 3 + i) * 0.06; });
    for (const { m } of people) m.root.visible = near;
    const cheer = sim.S.match && sim.S.match.X && sim.S.match.X.cheerUntil > sim.S.match.X.t; // 🎉 فريقك رجع: الناس تهلهل
    if (near && cheer) people.forEach(({ m, p }) => { const ph = t * 6 + p.seed * 10; m.root.position.y = Math.max(0, Math.sin(ph)) * 0.35; if (m.arms) for (const a of m.arms) if (a && a.sh) a.sh.rotation.z = (a.s || 1) * -2.6 + Math.sin(ph * 1.3) * 0.3; });
    else if (near) people.forEach(({ m, p }) => { m.root.position.y = 0; const ph = t * 1.3 + p.seed * 10; if (p.act === 0 && m.arms) { const a = m.arms[1]; if (a && a.sh) a.sh.rotation.z = -1.9 + Math.sin(ph * 3) * 0.4; } if (m.head) m.head.rotation.y = Math.sin(ph * 0.5) * 0.5; });
    if (!mapDone && near && mapShot && !(mapStep && mapStep(3) > 0)) { /* ⚡ الخريطة تكمل شوية شوية (3 ملي ث بالفريم) — چانت تنحسب كلها بفريم واحد أول ما توصل السما (توكّف ~1.5 ث) */ try { const ms = mapShot(512); if (ms && ms.canvas) { const tx = canvasTex(512, 512, (c) => { c.save(); c.beginPath(); c.arc(256, 256, 256, 0, TAU); c.clip(); c.drawImage(ms.canvas, 0, 0, 512, 512); c.restore(); }); mapMat.map = tx; mapMat.color.set('#FFFFFF'); mapMat.needsUpdate = true; mapDone = true; } } catch (e) { mapDone = true; } }
  }
  return { root, update, get near() { return near; } };
}
