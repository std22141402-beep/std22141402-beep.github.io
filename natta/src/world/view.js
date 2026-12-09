// 🎨 نطّة — رسم العالم المفتوح (three.js): الأرض قطع بدرجتين تفاصيل، الغابة، الوادي، الساحة، الماي، الكائنات، والكاميرا.
// يقرا من الجغرافيا (geo) والمحاكاة (sim) بس، وما يغيّر بيهم شي.
import {
  Scene, PerspectiveCamera, OrthographicCamera, Color, Fog, HemisphereLight, DirectionalLight, Mesh, Group, InstancedMesh, Object3D, Vector3, Vector4,
  PlaneGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, IcosahedronGeometry, DodecahedronGeometry, TorusGeometry, LatheGeometry,
  CapsuleGeometry, BoxGeometry, CircleGeometry, RingGeometry, TubeGeometry, ShapeGeometry, Shape, Vector2, BufferGeometry, BufferAttribute,
  MeshLambertMaterial, MeshPhongMaterial, MeshBasicMaterial, PointsMaterial, Points, DoubleSide, AdditiveBlending, LineSegments, LineBasicMaterial,
  CatmullRomCurve3, QuadraticBezierCurve3, Sprite, SpriteMaterial, Quaternion,
} from 'three';
import {
  TAU, clamp, lerp, smooth, damp, rng, hash2, vnoise, fbm, paint, tf, along, merge, mix, canvasTex, _c, _ca, _cb, angDiff, dampAngle,
  phong, shadowAll, makeSky, glowTexture, waterNormalTexture, swayMat, seeThroughMat, palmGeo, treeGeo, bushGeo, rockGeo, reedGeo, tuftGeo, makeHuman, makeMan,
} from '../lib3d.js';
import { createIslandView } from './viewIsland.js';
import { createRoadsView } from './viewRoads.js';
import { createSkyView } from './viewSky.js';
import { createMountainView } from './viewMountain.js';
import { createOrdersView } from './viewOrders.js';
import { createMatchView } from './viewMatch.js';
import { createHeroAnimator } from './heroAnim.js';
import { makeGun, makeVehicle, MUZZLE } from './kitModels.js';
import { GUNS, SCOPES } from './combat.js';
import { makeBuggy } from './buggyModel.js';
import { HARD, BUGGY } from './vehicle.js';

const D2R = Math.PI / 180;

export function createView(cfg, G, sim) {
  const renderer = cfg.renderer, M = G.M, V = G.V, S = sim.S;
  const scene = new Scene();
  const FOG = new Color('#CFDFE8');
  scene.background = FOG; scene.fog = new Fog(FOG, 320, 3600);
  const camera = new PerspectiveCamera(62, 0.5, 0.25, 16000); // بعيد: حتى ساحة السماء (1750 م) تنشاف من الأرض
  const U = { time: { value: 0 }, wind: { value: 0 }, see: { value: new Vector4(0, 0, 0, 0) } };
  const R = rng(4242);
  const hemi = new HemisphereLight('#D2E6FF', '#6A8A4E', 1.0); scene.add(hemi);
  const SUN = new Vector3(0.5, 0.72, 0.45).normalize();
  const _sR = new Vector3().crossVectors(new Vector3(0, 1, 0), SUN).normalize(), _sU = new Vector3().crossVectors(SUN, _sR).normalize(), _sp = new Vector3(); // محاور الشمس (لتثبيت الظل)
  const sun = new DirectionalLight('#FFE9C4', 2.9);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 180 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);
  const sky = makeSky('#3A7FD6', '#9CCBF2', '#EFE7D6', new Vector3(0.6, 0.35, -0.7)); scene.add(sky);
  const glowTex = glowTexture(), waterN = waterNormalTexture();
  const ENV = { n: 0, r: 0, f: 0, dirty: true, dayFog: FOG.clone(), rainFog: new Color('#8E98A2'), fogFog: new Color('#D3D8DC'), nightFog: new Color('#0B1328'), sunDay: new Color('#FFE9C4'), moon: new Color('#9DB4FF'),
    sT: sky.material.uniforms.top.value.clone(), sM: sky.material.uniforms.mid.value.clone(), sH: sky.material.uniforms.hor.value.clone(), rT: new Color('#5C6670'), rM: new Color('#8A939C'), rH: new Color('#A9B0B6'), nT: new Color('#02050F'), nM: new Color('#0A1430'), nH: new Color('#1B2747') };
  const matVC = new MeshLambertMaterial({ vertexColors: true }), matFlat = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const lodMat = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const chunks = []; // قطع (نباتات وأرض) تنطفي إذا بعيدة
  const gkey = (cx, cz) => cx * 100003 + cz;

  // ================================================================ الأرض: قطع 64 م، تفاصيل 2 م قريب و8 م بعيد
  const HALF = G.HALF, CH = 64, NC = Math.ceil((HALF * 2) / CH), X0 = -NC * CH / 2;
  function colorAt(x, y, z, sl, out) {
    const r = M.rad(x, z), hv = V.Hv(x, z), inV = hv <= y + 0.02 && hv < 1e8;
    if (inV) { // الوادي: عشب أخضر، رمل يم الساقية، وجدران صخر رملي
      const lx = x - V.x, lz = z - V.z, az = Math.abs(lz), n = fbm(lx * 0.07 + 11, lz * 0.07), n2 = vnoise(lx * 0.5, lz * 0.5);
      mix(out, '#5FAE3E', '#9AD85E', n * 1.3 - 0.15 + n2 * 0.2);
      const rz = Math.abs(lz - V.riverZ(lx)); if (rz < 2.4 && az < V.FLOOR + 1 && lx > -4) out.lerp(_ca.set(rz < 1 ? '#8F8A62' : '#D9C891'), smooth(2.4, 1.3, rz));
      const rock = smooth(1.2, 5, y - V.VF) * smooth(V.FLOOR - 0.5, V.FLOOR + 4, az) + smooth(0.55, 0.9, sl) * 0.8;
      if (rock > 0) { const band = 0.5 + 0.5 * Math.sin(y * 1.9 + fbm(x * 0.05, z * 0.05) * 4); mix(_cb, '#B98F62', '#DDBE8E', band); _cb.lerp(_ca.set('#8E6A48'), vnoise(x * 0.35, y * 0.6) * 0.35); out.lerp(_cb, clamp(rock, 0, 1)); }
      if (lx < 0 && az < 9) out.lerp(_ca.set('#A88C62'), smooth(-2, -12, lx) * smooth(9, 5, az) * 0.6); // طريق المدخل
      return out;
    }
    return null; // الباقي: ألوان الجزيرة (viewIsland)
    const e = Math.max(Math.abs(x), Math.abs(z));
    mix(out, '#5E8F3E', '#9BBF5C', fbm(x * 0.02 + 9, z * 0.02) * 1.25 - 0.15);
    out.lerp(_ca.set('#C8B87A'), smooth(0.55, 0.85, vnoise(x * 0.01 + 3, z * 0.01)) * 0.45);
    if (sl > 0.75) { mix(_ca, '#6D675E', '#ABA294', vnoise(x * 0.2, y * 0.7)); out.lerp(_ca, smooth(0.75, 1.2, sl)); }
    if (y > 40) out.lerp(_ca.set('#F2F5F8'), smooth(40, 60, y + (vnoise(x * 0.05, z * 0.05) - 0.5) * 16) * smooth(380, 430, e));
    return out;
  }
  let IV = null; // 🏝️ رسم الجزيرة (ينبني تحت بعد ما تجهز النباتات والماي)
  function buildHi() { return !IV || !IV.pending(); }
  // شريط التراب على الطرق
  {
    const tex = canvasTex(64, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) { const e1 = 6 + vnoise(y * 0.06, 1) * 8, e2 = w - 6 - vnoise(y * 0.06, 5) * 8; const gr = g.createLinearGradient(e1, 0, e2, 0); gr.addColorStop(0, 'rgba(150,118,78,0)'); gr.addColorStop(0.2, 'rgba(150,118,78,.95)'); gr.addColorStop(0.8, 'rgba(140,108,70,.95)'); gr.addColorStop(1, 'rgba(140,108,70,0)'); g.fillStyle = gr; g.fillRect(e1, y, e2 - e1, 2); }
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${90 + (i % 5) * 20},${80 + (i % 7) * 12},${60 + (i % 3) * 10},.6)`; g.beginPath(); g.arc(8 + Math.random() * (w - 16), Math.random() * h, 0.5 + Math.random() * 1.4, 0, TAU); g.fill(); }
    }, [1, 1]);
    const pos = [], uv = [], idx = []; let base = 0;
    const flushRun = (run) => {
      if (run.length < 2) return; let v = 0;
      run.forEach((p, i) => {
        const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l, w = p.hw + 0.35;
        if (i) v += Math.hypot(p.x - run[i - 1].x, p.z - run[i - 1].z) / 6;
        pos.push(p.x + nx * w, p.y + 0.06, p.z + nz * w, p.x - nx * w, p.y + 0.06, p.z - nz * w); uv.push(0, v, 1, v);
        if (i) { const q = base + (i - 1) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      });
      base += run.length * 2;
    };
    for (const s of M.segs) { let run = []; for (const p of s.pts) { if (p.kind === 'bridge' || p.kind === 'stones' || p.kind === 'stairs') { flushRun(run); run = []; } else run.push(p); } flushRun(run); }
    // طريق مدخل الوادي (من سفح الجبل لقاع الوادي)
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new Mesh(g, new MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: DoubleSide }));
    m.receiveShadow = true; scene.add(m);
  }
  // ================================================================ الماي

  {
    const pos = [], uv = [], idx = []; let n = 0;
    for (let lx = -6; lx <= V.VL + 6; lx += 0.5) {
      const z = V.riverZ(lx), dz = (V.riverZ(lx + 0.1) - z) / 0.1, l = Math.hypot(1, dz), nxv = -dz / l, nzv = 1 / l, y = V.waterLevel(lx);
      for (const s of [-1.35, 1.35]) { pos.push(V.x + lx + nxv * s, y, V.z + z + nzv * s); uv.push(lx / 3, s > 0 ? 1 : 0); }
      if (n) { const a = (n - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      n++;
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new Mesh(g, new MeshPhongMaterial({ color: '#3D9FD8', specular: '#FFFFFF', shininess: 140, normalMap: waterN, transparent: true, opacity: 0.88 }));
    m.material.normalScale.set(0.7, 0.7); m.receiveShadow = true; scene.add(m);
  }
  // ================================================================ النباتات
  const pineGeo = (r, tiers, h0, w0, dark) => {
    const parts = [paint(tf(new CylinderGeometry(0.13, 0.22, h0 * 0.45, 6), 0, h0 * 0.22, 0), '#5A3E26')];
    for (let i = 0; i < tiers; i++) { const k = i / tiers, w = w0 * (1 - k * 0.62), hh = h0 * 0.42; parts.push(tf(paint(new ConeGeometry(w, hh, 8, 1), (c, x, y) => mix(c, dark ? '#1F4A2B' : '#24572F', dark ? '#3F7A43' : '#4E8C46', 0.25 + (y / hh + 0.5) * 0.6 + (hash2(x * 7, y * 3) - 0.5) * 0.25)), 0, h0 * 0.32 + i * h0 * 0.22 + hh / 2, 0, 0, r() * 3, 0)); }
    return merge(parts);
  };
  const leafyGeo = () => { const r = rng(43); const parts = [paint(tf(new CylinderGeometry(0.14, 0.22, 2.6, 6), 0, 1.3, 0), '#5A3E26')]; for (const [x, y, z, rr] of [[0, 3.1, 0, 1.35], [0.7, 2.6, 0.3, 0.95], [-0.6, 2.7, -0.4, 1.0], [0.1, 3.8, -0.2, 0.9]]) parts.push(tf(paint(new IcosahedronGeometry(rr, 0), (c, px, py) => mix(c, '#2C6B33', '#6FAE4E', 0.3 + (py / rr) * 0.35 + (r() - 0.5) * 0.3)), x, y, z)); return merge(parts); };
  const lodPine = (h0, w0, dark) => paint(tf(new ConeGeometry(w0 * 0.9, h0 * 0.95, 6, 1, true), 0, h0 * 0.62, 0), (c, x, y) => mix(c, dark ? '#1F4A2B' : '#24572F', dark ? '#3F7A43' : '#4E8C46', 0.3 + (y / h0 + 0.5) * 0.5));
  const mats = { pine: swayMat(new MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0.006, 2.0, U), tree: swayMat(new MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0.01, 1.2, U), palm: swayMat(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 0.012, 2.8, U), grass: swayMat(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 0.5, 0, U) };
  const geos = { pineA: pineGeo(rng(5), 4, 7.5, 2.0, false), pineB: pineGeo(rng(6), 3, 6, 2.5, true), oak: leafyGeo() };
  function scatterChunks(geo, mat, list, opts = {}) {
    const by = new Map(), o = new Object3D(), size = opts.size || 26;
    for (const it of list) { const k = gkey(Math.floor(it.x / size), Math.floor(it.z / size)); if (!by.has(k)) by.set(k, []); by.get(k).push(it); }
    for (const items of by.values()) {
      const im = new InstancedMesh(geo, mat, items.length); let cx = 0, cz = 0;
      items.forEach((it, n) => { o.position.set(it.x, it.y, it.z); o.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); if (it.s3) o.scale.set(...it.s3); else o.scale.setScalar(it.s || 1); o.updateMatrix(); im.setMatrixAt(n, o.matrix); if (it.color) im.setColorAt(n, _c.set(it.color)); cx += it.x; cz += it.z; });
      im.castShadow = !!opts.cast; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im);
      let lo = null; if (opts.lod) { lo = new InstancedMesh(opts.lod, lodMat, items.length); lo.instanceMatrix = im.instanceMatrix; lo.computeBoundingSphere(); lo.visible = false; scene.add(lo); }
      chunks.push({ m: im, lo, x: cx / items.length, z: cz / items.length, far: opts.far || 105, lodAt: opts.lodAt || 62, small: !!opts.small });
    }
  }
  const vg = G.veg;
  scatterChunks(geos.pineA, mats.pine, vg.pineA, { cast: true, lod: lodPine(7.5, 2.0, false) });
  scatterChunks(geos.pineB, mats.pine, vg.pineB, { cast: true, lod: lodPine(6, 2.5, true) });
  scatterChunks(geos.oak, mats.tree, vg.oak, { cast: true, lod: tf(paint(new IcosahedronGeometry(1.5, 0), '#3E7D3A'), 0, 3.1, 0) });
  const hedgeGeo = merge([tf(paint(new IcosahedronGeometry(0.85, 0), (c, x, y, z) => mix(c, '#1E4A24', '#4C8A3E', 0.35 + y * 0.4 + hash2(x * 9, z * 9) * 0.3)), 0, 0.55, 0, 0, 0, 0, 1, 0.95, 1), tf(paint(new IcosahedronGeometry(0.6, 0), (c, x, y) => mix(c, '#2A5C2C', '#5E9E48', 0.5 + y * 0.5)), 0.25, 1.25, 0.1)]);
  const matSee = seeThroughMat(matFlat, U); // سياج المتاهة والشجيرات: تنفتح إذا غطّت البطل
  scatterChunks(hedgeGeo, matSee, vg.hedge, { size: 26, far: 70, cast: false });
  scatterChunks(bushGeo(), matSee, vg.bush, { size: 30, far: 70, small: true });
  scatterChunks(rockGeo(), matFlat, vg.rock, { size: 30, far: 120 });
  // الوادي
  const palmGeos = [palmGeo(rng(3), 1.1, 9), palmGeo(rng(8), -0.8, 10), palmGeo(rng(15), 0.5, 8)];
  const palmLod = merge([paint(tf(new CylinderGeometry(0.25, 0.4, 8, 5), 0, 4, 0), '#8B6A3E'), paint(tf(new IcosahedronGeometry(1.6, 0), 0, 8.4, 0, 0, 0, 0, 1, 0.55, 1), '#3A7F34')]);
  palmGeos.forEach((geo, i) => scatterChunks(geo, mats.palm, vg.palm[i].map((it) => ({ ...it, s: it.s * 2.2 })), { cast: true, lod: palmLod, lodAt: 70, far: 260 }));
  const fruitGeos = [treeGeo(rng(21), '#E8443A', ['#2F8A3C', '#7CCB55']), treeGeo(rng(33), null, ['#3B9447', '#8AD460']), treeGeo(rng(41), '#FFB52E', ['#2C7F3A', '#6FC24F'])];
  fruitGeos.forEach((geo, i) => scatterChunks(geo, mats.tree, vg.fruit[i].map((it) => ({ ...it, s: it.s * 1.5 })), { cast: true, far: 220 }));
  scatterChunks(bushGeo(), matFlat, vg.vbush, { size: 30, far: 90, small: true });
  scatterChunks(rockGeo(), matFlat, vg.vrock, { size: 30, far: 70, small: true });
  scatterChunks(paint(new DodecahedronGeometry(0.5, 1), (c, x, y, z) => mix(c, '#9C7A56', '#D2B387', 0.45 + y * 0.9 + (hash2(x * 5, z * 5) - 0.5) * 0.4)), matFlat, vg.boulder, { size: 40, far: 260 });
  scatterChunks(merge([tf(paint(new CylinderGeometry(0.15, 0.22, 1.6, 5), '#6B4A2A'), 0, 0.8, 0), tf(paint(new IcosahedronGeometry(1.2, 0), (c, x, y) => mix(c, '#4F7F3A', '#8DB45E', y / 1.2 * 0.5 + 0.5)), 0, 2.3, 0, 0, 0, 0, 1, 0.85, 1)]), matFlat, vg.rim, { size: 40, far: 300 });
  { // عشب وورد وقصب بالوادي، وعشب وسرخس على حافات طرق الجبل
    const vr = rng(5151), W = (lx, lz) => [V.x + lx, V.z + lz];
    const nearCamp = (x, z, r) => V.CAMPS.some((c) => Math.hypot(x - c.x, z - c.z) < r);
    const tufts = [], flowers = [], reeds = [];
    for (let tries = 0; tufts.length < 6000 && tries < 30000; tries++) { const lx = -3 + vr() * (V.VL + 6), lz = (vr() < 0.5 ? -1 : 1) * vr() * (V.FLOOR + 3); if (Math.abs(lz - V.riverZ(lx)) < 1.15 || nearCamp(lx, lz, 3.9)) continue; const [x, z] = W(lx, lz); if (G.slope(x, z) > 0.6) continue; tufts.push({ x, y: G.H(x, z) - 0.02, z, ry: vr() * TAU, s: 0.5 + vr() * 0.7 }); }
    const cols = ['#FF6B9A', '#FFFFFF', '#FFD23F', '#B28DFF', '#FF8C42', '#FF4D6D', '#7FD1FF'];
    for (let i = 0; i < 9000 && flowers.length < 2400; i++) { const lx = -2 + vr() * (V.VL + 4), lz = (vr() < 0.5 ? -1 : 1) * vr() * (V.FLOOR - 0.3); if (Math.abs(lz - V.riverZ(lx)) < 1.3 || nearCamp(lx, lz, 3.9) || vnoise(lx * 0.16, lz * 0.16) < 0.42) continue; const [x, z] = W(lx, lz); flowers.push({ x, y: G.H(x, z), z, ry: vr() * TAU * 0.25, s: 1.2 + vr() * 0.8, color: cols[Math.floor(vnoise(lx * 0.3 + 40, lz * 0.3) * cols.length * 0.999 + vr() * 1.5) % cols.length] }); }
    for (let lx = -4; lx < V.VL + 4; lx += 0.55) for (const side of [-1, 1]) { if (vr() < 0.35) continue; const lz = V.riverZ(lx) + side * (1.05 + vr() * 0.55); if (nearCamp(lx, lz, 5)) continue; const [x, z] = W(lx, lz); reeds.push({ x, y: G.H(x, z) - 0.05, z, ry: vr() * TAU, s: 0.7 + vr() * 0.6 }); }
    scatterChunks(tuftGeo(), mats.grass, tufts, { size: 24, far: 55, small: true });
    const stem = merge([tf(paint(new CylinderGeometry(0.007, 0.01, 0.24, 3, 1, true), '#3E8E36'), 0, 0.12, 0), tf(paint(new CircleGeometry(0.02, 6), '#FFD54A'), 0, 0.248, 0.004, -1.0, 0, 0)]);
    const petals = merge([0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * TAU; return tf(paint(new CircleGeometry(0.036, 5), '#FFFFFF'), Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0, 0, 0, a); })); tf(petals, 0, 0.245, 0, -1.0, 0, 0);
    scatterChunks(stem, swayMat(matVC, 0.8, 0.0, U), flowers.map((s) => ({ ...s, color: null })), { size: 24, far: 45, small: true });
    scatterChunks(petals, swayMat(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 0.8, 0.0, U), flowers, { size: 24, far: 45, small: true });
    scatterChunks(reedGeo(), swayMat(matVC, 0.09, 0.2, U), reeds, { size: 24, far: 70, small: true });
    const mt = [], ferns = [];
    for (const p of M.ALL) {
      if (p.kind === 'bridge' || p.kind === 'stones' || p.k % 2) continue;
      const s = p.seg.pts, nx0 = -(s[Math.min(p.k + 1, s.length - 1)].z - s[Math.max(p.k - 1, 0)].z), nz0 = s[Math.min(p.k + 1, s.length - 1)].x - s[Math.max(p.k - 1, 0)].x, l = Math.hypot(nx0, nz0) || 1;
      for (const sd of [-1, 1]) { const off = p.hw + 0.15 + R() * 1.4, x = p.x + (nx0 / l) * off * sd, z = p.z + (nz0 / l) * off * sd, y = G.H(x, z), r = R(); if (r < 0.55) mt.push({ x, y: y - 0.02, z, ry: R() * TAU, s: 0.6 + R() * 0.7 }); else if (r < 0.8) ferns.push({ x, y, z, ry: R() * TAU, s: 0.7 + R() * 0.6 }); }
    }
    scatterChunks(tuftGeo(), mats.grass, mt, { size: 30, far: 45, small: true });
    const fernGeo = merge([...Array(7)].map((_, i) => {
      const a = (i / 7) * TAU, Lf = 0.55 + (i % 3) * 0.12, pos = [], col = [];
      for (let s = 0; s < 6; s++) { const k0 = s / 6, k1 = (s + 1) / 6, w0 = Math.sin(k0 * Math.PI) * 0.09, w1 = Math.sin(k1 * Math.PI) * 0.09, p0 = [Math.cos(a) * Lf * k0, Math.sin(k0 * Math.PI * 0.8) * 0.3, Math.sin(a) * Lf * k0], p1 = [Math.cos(a) * Lf * k1, Math.sin(k1 * Math.PI * 0.8) * 0.3, Math.sin(a) * Lf * k1], sx = -Math.sin(a), sz = Math.cos(a); pos.push(p0[0] - sx * w0, p0[1], p0[2] - sz * w0, p1[0] - sx * w1, p1[1], p1[2] - sz * w1, p0[0] + sx * w0, p0[1], p0[2] + sz * w0, p0[0] + sx * w0, p0[1], p0[2] + sz * w0, p1[0] - sx * w1, p1[1], p1[2] - sz * w1, p1[0] + sx * w1, p1[1], p1[2] + sz * w1); for (let q = 0; q < 6; q++) { mix(_c, '#2F6B2C', '#79B356', k0 + 0.2); col.push(_c.r, _c.g, _c.b); } }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals(); return g;
    }));
    scatterChunks(fernGeo, swayMat(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 0.35, 0, U), ferns, { size: 30, far: 50, small: true });
  }
  // ☁️ غيوم فوك الجزيرة، و🏝️ الجزيرة نفسها (أرض تتحمّل، شجر حقيقي، بحر، أنهار، مباني)
  const clouds = new Group(); scene.add(clouds);
  {
    const ctex = canvasTex(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); const r2 = rng(3); for (let i = 0; i < 22; i++) { const x = w * (0.18 + r2() * 0.64), y = h * (0.42 + r2() * 0.28), rr = 18 + r2() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.6, 'rgba(250,252,255,.55)'); gr.addColorStop(1, 'rgba(240,246,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); } });
    for (let i = 0; i < 46; i++) { const a = R() * TAU, r = 600 + R() * 6200, sp = new Sprite(new SpriteMaterial({ map: ctex, transparent: true, opacity: 0.45 + R() * 0.35, depthWrite: false, fog: false })); const w = 380 + R() * 520; sp.scale.set(w, w * 0.38, 1); sp.position.set(Math.cos(a) * r, G.SEA + 1400 + R() * 800, Math.sin(a) * r); clouds.add(sp); } // غيوم حقيقية (1.4–2.2 كم فوك البحر)
  }
  IV = createIslandView({ scene, G, U, camera, waterN, glowTex, colorBase: colorAt, S });
  const RV = createRoadsView({ scene, G }); IV.mapExtra = RV.drawMap; // 🛣️ الطرق المعبّدة والسفاري
  const MTV = createMountainView({ scene, G }); // ⛰️ ساحة الچنار والقمة ولوحات طريق الجبل
  const SV = createSkyView({ scene, G, sim, mapShot: (n) => IV.mapShot(n), mapStep: (b) => IV.mapRows(b), makeBoard: () => IV.makeBoard() }); // ☁️ ساحة السماء العايمة
  const OV = createOrdersView({ scene, sim }); // 📦 أغراض عقد اليوم
  const MV = createMatchView({ scene, G, sim }); // ⚔️ سباق أبو جاسم
  // ================================================================ الجسور، الحجار، الدرج، اللافتات، الاستراحات، صخور الجرف، الجذوع
  const signTex = (text, w = 256, h = 64, size = 34) => canvasTex(w, h, (g) => { g.fillStyle = '#8B5A2B'; g.fillRect(0, 0, w, h); g.strokeStyle = '#E8C170'; g.lineWidth = Math.max(4, h / 16); g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#FFF3D6'; g.font = `900 ${size}px -apple-system, "Geeza Pro", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; try { g.direction = 'rtl'; } catch (e) { /* */ } g.fillText(text, w / 2, h / 2 + 2); });
  const flags = new Map();
  const coinMax = 200;
  const coinMesh = new InstancedMesh(new CylinderGeometry(0.22, 0.22, 0.05, 20), new MeshPhongMaterial({ color: '#FFC93C', specular: '#FFF4C0', shininess: 90, emissive: '#6B4A00', emissiveIntensity: 0.55 }), coinMax);
  coinMesh.castShadow = true; coinMesh.frustumCulled = false; coinMesh.count = 0; scene.add(coinMesh);

  // ⛰️ (ساحة القمة القديمة وبازارها انشالوا: الجبل الجديد ورسمه بـ viewMountain.js)
  const RP = M.RP, HS = M.HS, npcs = [], plaza = new Group();
  const glassM = new MeshPhongMaterial({ color: '#B5562A', specular: '#FFFFFF', shininess: 120, transparent: true, opacity: 0.85 });
  const brass = new MeshPhongMaterial({ color: '#C9A13B', specular: '#FFE9A8', shininess: 90 });
  const fx = { flag: null, flagBase: null, bell: { v: 0 }, lanterns: [], water: null, drops: null, leaves: null, kiosk: null, cups: [], streaks: null, scope: null };
  // ================================================================ خيمة أبو جاسم 🏕️ (مكانها يتغير كل مغامرة)
  const campG = new Group(); scene.add(campG);
  const cfx = { flames: [], glows: [], lantern: null };
  {
    const TX = 0, TZ = -2.8, FIRE = new Vector3(4.0, 0, -2.4), P = [];
    const stripes = (c, x) => c.set(Math.floor((x + 1.7) / 0.425) % 2 ? '#EAD9B5' : '#D9C39C');
    P.push(tf(paint(new BoxGeometry(3.4, 1.95, 2.4), stripes), TX, 0.975, TZ));
    for (const s of [-1, 1]) P.push(tf(paint(new BoxGeometry(3.62, 0.07, 1.52), (c, x) => c.set(Math.floor((x + 1.81) / 0.4525) % 2 ? '#C9AE82' : '#B99D70')), TX, 2.32, TZ + s * 0.6, s * 0.59, 0, 0));
    const gable = new Shape(); gable.moveTo(-1.2, 0); gable.lineTo(1.2, 0); gable.lineTo(0, 0.8); gable.closePath();
    for (const s of [-1, 1]) P.push(tf(paint(new ShapeGeometry(gable), '#E3D0A8'), TX + s * 1.7, 1.95, TZ, 0, Math.PI / 2, 0));
    P.push(tf(paint(new BoxGeometry(0.95, 1.55, 0.05), '#3F2412'), TX - 0.25, 0.775, TZ + 1.22));
    for (const s of [-1, 1]) { const flap = new Shape(); flap.moveTo(0, 0); flap.lineTo(0.42 * s, 0); flap.lineTo(0, -1.0); flap.closePath(); P.push(tf(paint(new ShapeGeometry(flap), '#E9D7B0'), TX - 0.25 + s * 0.04, 1.55, TZ + 1.25)); }
    const A0 = new Vector3(0, 2.15, TZ + 1.2), A1 = new Vector3(0, 1.98, TZ + 2.55), alen = A0.distanceTo(A1), aang = Math.atan2(A0.y - A1.y, A1.z - A0.z);
    for (let i = 0; i < 8; i++) { const x = TX - 1.7 + 0.2125 + i * 0.425, col = i % 2 ? '#FAF3E6' : '#D7263D'; P.push(tf(paint(new BoxGeometry(0.425, 0.035, alen), col), x, (A0.y + A1.y) / 2, (A0.z + A1.z) / 2, aang, 0, 0)); P.push(tf(paint(new CircleGeometry(0.2125, 10, Math.PI, Math.PI), col), x, A1.y, A1.z + 0.01)); }
    for (const s of [-1, 1]) P.push(tf(paint(new CylinderGeometry(0.045, 0.055, 2.05, 7), '#5C3A1A'), TX + s * 1.68, 1.02, TZ + 2.55));
    const tbx = TX - 0.78, tbz = TZ + 2.0;
    P.push(tf(paint(new BoxGeometry(1.0, 0.06, 0.55), '#8B5A2B'), tbx, 0.74, tbz));
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.push(tf(paint(new CylinderGeometry(0.03, 0.03, 0.72, 5), '#6B4220'), tbx + a * 0.44, 0.36, tbz + b * 0.22));
    const jar = (r0) => new LatheGeometry([new Vector2(0.001, 0), new Vector2(0.09 * r0, 0), new Vector2(0.15 * r0, 0.07), new Vector2(0.16 * r0, 0.17), new Vector2(0.11 * r0, 0.28), new Vector2(0.06 * r0, 0.32), new Vector2(0.075 * r0, 0.36), new Vector2(0.06 * r0, 0.37)], 14);
    P.push(tf(paint(jar(1), (c, x, y) => c.set(y > 0.2 && y < 0.24 ? '#F2E3C6' : '#C0612B')), tbx - 0.3, 0.77, tbz));
    P.push(tf(paint(jar(0.8), (c, x, y) => c.set(y > 0.16 && y < 0.19 ? '#FFFFFF' : '#2E86AB')), tbx + 0.02, 0.77, tbz - 0.05));
    P.push(tf(paint(new SphereGeometry(0.28, 12, 8), (c, x, y) => mix(c, '#C8B18A', '#E2D2AE', y * 2 + 0.5)), TX - 2.05, 0.27, TZ + 1.2, 0, 0, 0, 1, 1.2, 1));
    P.push(tf(paint(new BoxGeometry(0.5, 0.42, 0.42), (c, x, y) => c.set(Math.abs(y) > 0.17 || Math.abs(x) > 0.21 ? '#7A4E25' : '#A0703C')), TX + 1.95, 0.21, TZ + 1.0, 0, 0.3, 0));
    const fence = (a, b) => { const len = a.distanceTo(b), n = Math.max(2, Math.round(len / 0.55)); for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); P.push(tf(paint(new CylinderGeometry(0.045, 0.055, 0.85, 6), '#8B5A2B'), p.x, 0.42, p.z)); } for (const y of [0.3, 0.62]) { const g = paint(new BoxGeometry(0.05, 1, 0.035), '#9C6A36'); tf(g, 0, 0, 0, 0, 0, 0, 1, len, 1); along(g, new Vector3(a.x, y, a.z), new Vector3(b.x, y, b.z)); P.push(g); } };
    const f0 = new Vector3(-5.8, 0, -0.75), f1 = new Vector3(-5.8, 0, -2.9), f2 = new Vector3(-3.1, 0, -2.9), f3 = new Vector3(-3.1, 0, -0.75);
    fence(f0, f1); fence(f1, f2); fence(f2, f3);
    P.push(tf(paint(new BoxGeometry(1.0, 0.18, 0.35), '#7A4E25'), -4.45, 0.09, -2.55)); P.push(tf(paint(new BoxGeometry(0.9, 0.06, 0.28), '#D8C26A'), -4.45, 0.2, -2.55));
    P.push(tf(paint(new BoxGeometry(1.75, 0.46, 0.06), '#7A4A22'), TX, 2.66, TZ + 1.25));
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; P.push(tf(paint(new DodecahedronGeometry(0.11, 0), (c, x, y) => mix(c, '#7D776C', '#B5AFA2', y * 4 + 0.5)), FIRE.x + Math.cos(a) * 0.42, 0.06, FIRE.z + Math.sin(a) * 0.42, i, i * 2, 0, 1, 0.7, 1)); }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; P.push(tf(paint(new CylinderGeometry(0.05, 0.05, 0.62, 6), (c, x, y) => c.set(Math.abs(y) > 0.27 ? '#C9A36B' : '#4A2E18')), FIRE.x, 0.1, FIRE.z, 0, a, Math.PI / 2 - 0.25)); }
    const camp = new Mesh(merge(P), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })); camp.castShadow = true; camp.receiveShadow = true; campG.add(camp);
    const sign = new Mesh(new PlaneGeometry(1.62, 0.38), new MeshLambertMaterial({ map: signTex(cfg.sign || 'خيمة أبو جاسم', 512, 128, 64), emissive: '#3B2410', emissiveIntensity: 0.25 })); sign.position.set(TX, 2.66, TZ + 1.29); campG.add(sign);
    const lan = new Group(); const glass = new Mesh(new CylinderGeometry(0.07, 0.07, 0.16, 8), new MeshBasicMaterial({ color: '#FFD36B' })); const halo = new Sprite(new SpriteMaterial({ map: glowTex, color: '#FFC14D', transparent: true, opacity: 0.75, depthWrite: false, blending: AdditiveBlending })); halo.scale.setScalar(0.9); lan.add(glass, halo); lan.position.set(TX + 1.68, 1.72, TZ + 2.55); campG.add(lan); cfx.lantern = lan;
    const fmat = (c) => new MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false, blending: AdditiveBlending });
    [['#FF5A1F', 0.2, 0.55, 0], ['#FF9A2E', 0.15, 0.45, 0.07], ['#FFE07A', 0.09, 0.3, -0.05]].forEach(([c, r0, h0, off], i) => { const f = new Mesh(new ConeGeometry(r0, h0, 10, 1, true), fmat(c)); f.position.set(FIRE.x + off, 0.12 + h0 / 2, FIRE.z - off); f.userData = { h0, i }; campG.add(f); cfx.flames.push(f); });
    const fg = new Sprite(new SpriteMaterial({ map: glowTex, color: '#FF8A2E', transparent: true, opacity: 0.6, depthWrite: false, blending: AdditiveBlending })); fg.position.set(FIRE.x, 0.45, FIRE.z); fg.scale.setScalar(1.8); campG.add(fg); cfx.glows.push(fg);
    const dallah = new Group(); const body = new Mesh(new LatheGeometry([new Vector2(0.001, 0), new Vector2(0.1, 0), new Vector2(0.115, 0.02), new Vector2(0.1, 0.09), new Vector2(0.06, 0.14), new Vector2(0.045, 0.2), new Vector2(0.06, 0.24), new Vector2(0.075, 0.26), new Vector2(0.04, 0.3), new Vector2(0.012, 0.34), new Vector2(0.02, 0.36), new Vector2(0.001, 0.37)], 20), brass); dallah.add(body); dallah.position.set(FIRE.x - 0.75, 0.12, FIRE.z + 0.35); campG.add(dallah);
    const rugTex = canvasTex(256, 160, (g, w, h) => { g.fillStyle = '#8E1B26'; g.fillRect(0, 0, w, h); g.fillStyle = '#1F2F5C'; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = '#8E1B26'; g.fillRect(20, 20, w - 40, h - 40); g.strokeStyle = '#E8C170'; g.lineWidth = 3; g.strokeRect(16, 16, w - 32, h - 32); const md = (cx, cy, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r * 1.5, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r * 1.5, cy); g.closePath(); g.fill(); }; md(w / 2, h / 2, 44, '#1F2F5C'); md(w / 2, h / 2, 30, '#E8C170'); md(w / 2, h / 2, 16, '#8E1B26'); md(w / 2, h / 2, 6, '#F4EFE6'); });
    const rug = new Mesh(new PlaneGeometry(2.0, 1.25), new MeshLambertMaterial({ map: rugTex })); rug.rotation.x = -Math.PI / 2; rug.rotation.z = 0.04; rug.position.set(TX - 0.2, 0.02, TZ + 1.9); rug.receiveShadow = true; campG.add(rug);
  }
  const zone = new Group();
  {
    const ring = new Mesh(new RingGeometry(0.95, 1.18, 48), new MeshBasicMaterial({ color: '#FFD23F', transparent: true, opacity: 0.9, depthWrite: false, side: DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    const disc = new Mesh(new CircleGeometry(0.95, 40), new MeshBasicMaterial({ color: '#FFE38A', transparent: true, opacity: 0.25, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.025;
    const arrow = new Mesh(new ConeGeometry(0.2, 0.42, 4), new MeshPhongMaterial({ color: '#FFB703', emissive: '#FF8A00', emissiveIntensity: 0.6, shininess: 80 })); arrow.rotation.x = Math.PI; arrow.position.y = 1.9;
    zone.add(ring, disc, arrow); zone.userData = { ring, arrow }; zone.visible = false; scene.add(zone);
  }
  // ================================================================ الكائنات
  function makeBeast(kind) {
    const wolf = kind === 'wolf', root = new Group(), body = new Group(); root.add(body);
    const fur = phong(wolf ? '#7E8088' : '#4E3626', { shininess: 8 }), lightM = phong(wolf ? '#C9CACF' : '#6E5038', { shininess: 8 }), dark = phong(wolf ? '#3E4048' : '#2B1D12', { shininess: 20 });
    const L = wolf ? 0.95 : 1.0, Hh = wolf ? 0.72 : 0.62, B = wolf ? 0.22 : 0.33;
    const torso = new Mesh(new SphereGeometry(1, 22, 14), fur); torso.scale.set(L / 2, B, B * (wolf ? 0.85 : 0.9)); torso.position.y = Hh; body.add(torso);
    const belly = new Mesh(new SphereGeometry(1, 16, 10), lightM); belly.scale.set(L / 2.3, B * 0.6, B * 0.75); belly.position.set(0, Hh - B * 0.4, 0); body.add(belly);
    if (!wolf) { const ridge = new Mesh(new BoxGeometry(L * 0.8, 0.12, 0.08), dark); ridge.position.set(0, Hh + B * 0.95, 0); body.add(ridge); }
    const head = new Group(); head.position.set(L / 2 + 0.05, Hh + (wolf ? 0.16 : 0.0), 0); body.add(head);
    const skull = new Mesh(new SphereGeometry(wolf ? 0.16 : 0.2, 16, 12), fur); skull.scale.set(1.2, 0.95, 0.9); head.add(skull);
    const snout = new Mesh(new CylinderGeometry(wolf ? 0.05 : 0.09, wolf ? 0.09 : 0.13, wolf ? 0.26 : 0.22, 10), wolf ? lightM : fur); snout.rotation.z = -Math.PI / 2; snout.position.set(wolf ? 0.24 : 0.25, -0.04, 0); head.add(snout);
    const nose = new Mesh(new SphereGeometry(wolf ? 0.035 : 0.07, 10, 8), dark); nose.position.set(wolf ? 0.37 : 0.36, -0.03, 0); if (!wolf) nose.scale.set(0.5, 1, 1.1); head.add(nose);
    for (const s of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(0.025, 8, 6), new MeshBasicMaterial({ color: wolf ? '#F2C14E' : '#1A0E08' })); eye.position.set(0.12, 0.06, s * 0.09); head.add(eye);
      const ear = new Mesh(new ConeGeometry(wolf ? 0.06 : 0.05, wolf ? 0.16 : 0.1, 6), fur); ear.position.set(-0.02, wolf ? 0.17 : 0.15, s * 0.08); ear.rotation.set(s * 0.25, 0, wolf ? -0.1 : 0.4); head.add(ear);
      if (!wolf) { const tusk = new Mesh(new ConeGeometry(0.018, 0.12, 6), phong('#F4EFE6')); tusk.position.set(0.36, -0.04, s * 0.08); tusk.rotation.z = 0.6; head.add(tusk); }
    }
    const tail = new Group(); tail.position.set(-L / 2, Hh + 0.05, 0); body.add(tail);
    const tm = new Mesh(wolf ? new CapsuleGeometry(0.06, 0.36, 4, 8) : new CylinderGeometry(0.015, 0.02, 0.18, 6), fur); tm.position.y = wolf ? -0.2 : -0.09; tail.add(tm); tail.rotation.z = wolf ? 0.9 : 0.4;
    const legs = [];
    for (const [lx, front] of [[L * 0.33, 1], [-L * 0.33, 0]]) for (const s of [-1, 1]) {
      const hip = new Group(); hip.position.set(lx, Hh - B * 0.4, s * B * 0.55); body.add(hip);
      const up = new Mesh(new CylinderGeometry(0.045, 0.06, (Hh - B * 0.4) * 0.55, 8), fur); up.position.y = -((Hh - B * 0.4) * 0.55) / 2; hip.add(up);
      const knee = new Group(); knee.position.y = -(Hh - B * 0.4) * 0.55; hip.add(knee);
      const lo = new Mesh(new CylinderGeometry(0.03, 0.04, (Hh - B * 0.4) * 0.45, 8), wolf ? fur : dark); lo.position.y = -((Hh - B * 0.4) * 0.45) / 2; knee.add(lo);
      legs.push({ hip, knee, front, s });
    }
    shadowAll(root); scene.add(root);
    root.scale.setScalar(1.15); // ذيب ~0.9 م وخنزير ~1 م (مقاسات حقيقية)
    return { root, body, head, tail, legs, yaw: 0 };
  }
  const beastV = sim.beasts.map((b) => ({ e: b, m: makeBeast(b.kind) }));
  const gzM = (() => { // الغزال 🦌
    const root = new Group(), body = new Group(); root.add(body);
    const tan = phong('#D9A066', { shininess: 18 }), light = phong('#ECCB9C', { shininess: 18 }), dark = phong('#3B2A1A', { shininess: 40 });
    const prof = [[-0.56, 0.0], [-0.54, 0.1], [-0.48, 0.17], [-0.36, 0.2], [-0.18, 0.18], [0.0, 0.185], [0.18, 0.21], [0.32, 0.215], [0.44, 0.18], [0.53, 0.11], [0.57, 0.0]];
    let torsoG = new LatheGeometry(prof.map(([x, r]) => new Vector2(r, x)), 36);
    { const p = torsoG.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i); const y = p.getY(i), z = p.getZ(i), waist = Math.exp(-(((y + 0.1) / 0.22) ** 2)); if (x < 0) x *= 1 - waist * 0.28; p.setXYZ(i, y, -x * (x < 0 ? 0.95 : 1.05), z * 0.82); } torsoG.computeVertexNormals(); }
    torsoG = paint(torsoG, (c, x, y) => { const ny = y / 0.21; if (ny < -0.45) c.set('#FFF6E8'); else if (ny < -0.15) mix(c, '#6A3F1F', '#8A5528', (ny + 0.45) / 0.3); else mix(c, '#D9A066', '#C58A50', (ny - 0.3) * 1.5); if (x < -0.46 && ny < 0.55) c.set('#FFF6E8'); });
    const torso = new Mesh(torsoG, phong('#FFFFFF', { vertexColors: true, shininess: 22 })); torso.position.y = 0.8; body.add(torso);
    const tail = new Group(); tail.position.set(-0.56, 0.86, 0); const tm = new Mesh(new CapsuleGeometry(0.025, 0.1, 3, 6), phong('#2B1D12')); tm.position.y = -0.06; tail.add(tm); tail.rotation.z = 0.5; body.add(tail);
    const neck = new Group(); neck.position.set(0.42, 0.88, 0); body.add(neck);
    const neckM = new Mesh(new CylinderGeometry(0.055, 0.1, 0.5, 14), tan); neckM.position.y = 0.23; neckM.scale.z = 0.85; neck.add(neckM);
    const throat = new Mesh(new CylinderGeometry(0.036, 0.06, 0.42, 10), phong('#FFF6E8')); throat.position.set(0.04, 0.21, 0); throat.rotation.z = -0.08; neck.add(throat);
    neck.rotation.z = -0.6;
    const head = new Group(); head.position.set(0, 0.49, 0); head.scale.setScalar(1.12); neck.add(head);
    const skull = new Mesh(new SphereGeometry(0.11, 24, 16), tan); skull.scale.set(1.35, 0.9, 0.82); head.add(skull);
    const muz = new Mesh(new SphereGeometry(0.075, 18, 12), light); muz.position.set(0.14, -0.045, 0); muz.scale.set(1.25, 0.8, 0.85); head.add(muz);
    const nose = new Mesh(new SphereGeometry(0.03, 10, 8), dark); nose.position.set(0.225, -0.035, 0); head.add(nose);
    for (const s of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(0.026, 12, 10), phong('#120C08', { shininess: 160, specular: '#FFFFFF' })); eye.position.set(0.035, 0.035, s * 0.083); head.add(eye);
      const ear = new Mesh(new SphereGeometry(0.07, 12, 8), tan); ear.scale.set(0.45, 1.25, 0.25); ear.position.set(-0.08, 0.1, s * 0.08); ear.rotation.set(s * 0.6, 0, 0.6); head.add(ear);
      const horn = new CatmullRomCurve3([new Vector3(-0.02, 0.07, s * 0.035), new Vector3(-0.09, 0.22, s * 0.07), new Vector3(-0.07, 0.38, s * 0.085), new Vector3(0.0, 0.47, s * 0.06)]);
      const hg = new TubeGeometry(horn, 18, 0.019, 7);
      { const p = hg.attributes.position, nr = 8; for (let i = 0; i <= 18; i++) { const c0 = horn.getPointAt(i / 18), k = 1 - (i / 18) * 0.7; for (let j = 0; j < nr; j++) { const v = i * nr + j; p.setXYZ(v, c0.x + (p.getX(v) - c0.x) * k, c0.y + (p.getY(v) - c0.y) * k, c0.z + (p.getZ(v) - c0.z) * k); } } hg.computeVertexNormals(); }
      head.add(new Mesh(paint(hg, (c, x, y) => c.set(Math.floor(y * 55) % 2 ? '#3B2A1A' : '#5A4330')), phong('#FFFFFF', { vertexColors: true, shininess: 50 })));
    }
    const collar = new Object3D(); collar.position.set(0.0, 0.38, 0); neck.add(collar);
    const legs = [];
    for (const [lx, front] of [[0.34, 1], [-0.38, 0]]) for (const s of [-1, 1]) {
      const hip = new Group(); hip.position.set(lx, 0.76, s * 0.09); body.add(hip);
      const th = new Mesh(new SphereGeometry(front ? 0.075 : 0.1, 12, 10), tan); th.scale.set(front ? 1.1 : 1.15, front ? 1.7 : 1.6, front ? 0.6 : 0.55); th.position.set(0.0, front ? -0.05 : -0.07, 0); hip.add(th);
      const up = new Mesh(new CylinderGeometry(front ? 0.026 : 0.03, front ? 0.04 : 0.055, 0.36, 10), tan); up.position.y = -0.2; hip.add(up);
      const knee = new Group(); knee.position.y = -0.38; hip.add(knee);
      knee.add(new Mesh(new SphereGeometry(0.024, 8, 6), light));
      const lo = new Mesh(new CylinderGeometry(0.014, 0.02, 0.34, 8), light); lo.position.y = -0.17; knee.add(lo);
      const hoof = new Mesh(new CylinderGeometry(0.017, 0.024, 0.045, 8), phong('#20150D', { shininess: 60 })); hoof.position.y = -0.355; knee.add(hoof);
      legs.push({ hip, knee, front, s });
    }
    shadowAll(root); scene.add(root);
    return { root, body, neck, head, tail, legs, collar, yaw: -0.25, neckA: -0.6 };
  })();
  const mer = makeMan(); scene.add(mer.root);
  let hero = null;
  // 🧍 البطل إنسان طبيعي بطول 1.72 م (راس، رقبة، جذع، إيدين، رجلين) وحركته من منحنيات مشية الإنسان
  const anim = createHeroAnimator();
  // 🚙 البكي بالكراج + غبار التايرات
  const BG = makeBuggy(); scene.add(BG.root);
  const dustTex = glowTex, dust = [];
  for (let i = 0; i < 130; i++) { const sp = new Sprite(new SpriteMaterial({ map: dustTex, color: '#D9C49A', transparent: true, opacity: 0, depthWrite: false })); sp.visible = false; scene.add(sp); dust.push({ sp, t: 1, life: 1, vx: 0, vy: 0, vz: 0, s0: 1 }); }
  let dustI = 0, dustAcc = 0;
  const B_RIDE = BUGGY.rideY;
  const DUSTC = { dune: '#E3CC98', track: '#D2B883', sand: '#DCC79C', grass: '#A9A07A', forest: '#8F8466', trail: '#C2A985', path: '#C2A985', rock: '#B5ADA0', water: '#E8F4FF', plaza: '#C9C4BA', mud: '#5A4330' };
  function spawnDust(x, y, z, kind, k, vx, vz) { const d = dust[dustI++ % dust.length]; d.sp.visible = true; d.sp.material.color.set(DUSTC[kind] || '#C2A985'); d.sp.position.set(x, y, z); d.t = 0; d.life = 1.1 + Math.random() * 1.5 * k; d.vx = vx * 0.12 + (Math.random() - 0.5) * 1.8; d.vz = vz * 0.12 + (Math.random() - 0.5) * 1.8; d.vy = 0.5 + Math.random() * 1.2; d.s0 = 0.55 + k * 1.05; d.a0 = kind === 'water' ? 0.75 : kind === 'mud' ? 0.8 : 0.32 + 0.26 * k; d.mud = kind === 'mud'; if (d.mud) { d.vy = 1.2 + Math.random() * 2.2; d.life *= 0.45; d.s0 *= 0.5; } } // الطين: كتل غامجة تطير وتنزل بسرعة // الغبار يعلگ بالهوا وتسحبه السيارة شوية وراها، فيطلع عمود ورا البكي
  const _sw = new Vector3();
  // 🛻 سيارتك إذا بيكب أو ستوتة، و🛶 زورقك/مشحوفك
  const myV = {}; const getMyV = (k) => myV[k] || (myV[k] = (() => { const v = makeVehicle(k, 1); scene.add(v.root); return v; })());
  function animateMine(t, dt) {
    for (const k in myV) myV[k].root.visible = false;
    const B = S.boat; if (B) { const v = getMyV(B.kind); v.root.visible = true; v.update({ x: B.x, y: B.y - 0.05, z: B.z, yaw: B.yaw, pitch: B.rock, roll: 0, v: B.v }, t, dt); }
    const car = S.car; if (car && !car.hidden && car.vk && car.vk !== 'buggy') { const v = getMyV(car.vk); v.root.visible = true; const ry = car.vk === 'pickup' ? 0.6 : 0.46; v.update({ x: car.x, y: car.y - ry, z: car.z, yaw: car.yaw, pitch: car.pitch, roll: car.roll, v: car.vf }, t, dt); }
  }
  function animateCar(t, dt) {
    const car = S.car; if (!car) return;
    animateMine(t, dt);
    const far = (car.x - camera.position.x) ** 2 + (car.z - camera.position.z) ** 2 > 800 * 800;
    BG.root.visible = !far && !car.hidden && (!car.vk || car.vk === 'buggy'); if (far || car.hidden) return;
    if (BG.root.visible) BG.update(car, t, dt);
    // غبار من التايرات الورا (والرمل يطيّر أكثر)، ورشّ ماي بالمخاضات
    const v = Math.hypot(car.vx, car.vz), k = clamp((v - 2.5) / 14, 0, 1) + clamp(car.slip / 3, 0, 1);
    if (!car.air && (k > 0.05) && !HARD.has(car.kind)) {
      dustAcc += dt * ({ sand: 56, dune: 62, track: 54, water: 40, trail: 46, path: 46, mud: 70, rock: 16, grass: 12, forest: 14 }[car.kind] || 20) * Math.min(1.3, k); // التراب والرمل يغبّرون هواية، العشب شوية
      while (dustAcc > 1) { dustAcc -= 1; const w = car.wheels[2 + (dustI & 1)]; spawnDust(w.x - Math.cos(car.yaw) * 0.3, car.float || car.sub > 0.2 ? car.y - B_RIDE + car.sub + 0.1 : w.g + 0.15, w.z - Math.sin(car.yaw) * 0.3, car.kind, Math.min(1, k), car.vx, car.vz); } // 🌊 بالماي: رشّة بيضة على السطح
    }
    for (const d of dust) { if (!d.sp.visible) continue; d.t += dt; const q = d.t / d.life; if (q >= 1) { d.sp.visible = false; continue; } d.sp.position.x += d.vx * dt; d.sp.position.y += d.vy * dt; d.sp.position.z += d.vz * dt; d.vy = d.mud ? d.vy - 9 * dt : d.vy * (1 - 0.8 * dt); d.sp.scale.setScalar(d.s0 * (0.6 + q * 3.2)); d.vx *= 1 - 1.4 * dt; d.vz *= 1 - 1.4 * dt; d.sp.material.opacity = d.a0 * (1 - q) * Math.min(1, q * 6); }
  }
  /** مكان السايق بالمقعد (بالعالم) ودوران الجسم */
  const _seatQ = new Quaternion(), _qy = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
  function seatPose(out) { BG.body.updateMatrixWorld(true); BG.body.localToWorld(out.set(BG.seat.ox, -0.02, BG.seat.oz)); BG.body.getWorldQuaternion(_seatQ); _seatQ.multiply(_qy); return _seatQ; }
  const fishLine = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: '#F4F4F4', transparent: true, opacity: 0.85 }));
  fishLine.geometry.setAttribute('position', new BufferAttribute(new Float32Array(6), 3)); fishLine.frustumCulled = false; fishLine.visible = false; scene.add(fishLine);
  const bob = new Mesh(new SphereGeometry(0.035, 10, 8), new MeshLambertMaterial({ color: '#E63946' })); bob.visible = false; scene.add(bob);
  function ensureHero(sk) {
    if (hero && hero.id === sk.id) return;
    if (hero) for (const o of [hero.root, hero.chute, hero.drop, hero.rope]) scene.remove(o);
    hero = makeHuman(sk, glowTex); scene.add(hero.root, hero.chute, hero.drop, hero.rope); anim.reset();
    hero.guns = {}; for (const id of Object.keys(GUNS)) { const g = makeGun(id); g.visible = false; g.position.set(-0.11, id === 'pistol' ? 0.3 : 0.24, id === 'pistol' ? 0.36 : 0.2); hero.spine.add(g); hero.guns[id] = g; } // 🔫
  }
  function placeCampVisual() { const c = S.vq.camp; campG.visible = false; campG.position.set(V.x + c.x, V.VF + c.base, V.z + c.z); campG.rotation.y = c.rot; zone.position.set(S.vq.zoneW.x, G.H(S.vq.zoneW.x, S.vq.zoneW.z), S.vq.zoneW.z); mer.root.rotation.y = c.rot; mer.yaw = c.rot; }
  // طيور وفراشات وذرات ضو بالوادي
  const birds = [], butterflies = [];
  {
    const wing = new BufferGeometry(); wing.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 0.9, 0, -0.25, 0.9, 0, 0.25]), 3)); wing.computeVertexNormals();
    const bm = new MeshBasicMaterial({ color: '#34406A', side: DoubleSide });
    for (let i = 0; i < 9; i++) { const b = new Group(), l = new Mesh(wing, bm), r = new Mesh(wing, bm); r.scale.x = -1; b.add(l, r); const inV = i < 5; b.userData = { ph: R() * 6, sp: 0.25 + R() * 0.2, y: inV ? V.VF + 26 + R() * 14 : 70 + R() * 40, cx: inV ? V.x + 15 + R() * 90 : (R() - 0.5) * 300, cz: inV ? V.z + (R() - 0.5) * 20 : (R() - 0.5) * 300, rad: 10 + R() * 18, l, r }; birds.push(b); scene.add(b); }
    const shape = new Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(0.05, 0.1, 0.16, 0.12, 0.15, 0.02); shape.bezierCurveTo(0.16, -0.05, 0.08, -0.1, 0, -0.02);
    const wg = new ShapeGeometry(shape, 6), cols = ['#FF8FD1', '#FFD23F', '#8FD6FF', '#FFFFFF', '#FF9E5E', '#B28DFF'];
    for (let i = 0; i < 22; i++) { const m = new MeshLambertMaterial({ color: cols[i % cols.length], side: DoubleSide, emissive: cols[i % cols.length], emissiveIntensity: 0.25 }); const b = new Group(), l = new Mesh(wg, m), r = new Mesh(wg, m); r.scale.x = -1; b.add(l, r); b.userData = { l, r, ax: V.x + 6 + R() * 108, az: V.z + (R() - 0.5) * 16, ph: R() * 6 }; butterflies.push(b); scene.add(b); }
  }

  // ================================================================ الكاميرا (وراك وتلفها بإصبعك، ما تدخل بالجبل ولا بالشجر)
  const HOUSEF = (o) => o.y0 != null;
  const cam = { yaw: 0, pitch: 0.26, dist: 5.6, init: false, tgt: new Vector3(), pos: new Vector3(), look: new Vector3(), scopeYaw: 0, scopePitch: -0.38, effPitch: null, effDist: null };
  const _ct = new Vector3(), _cp = new Vector3(); let camFP = false;
  const _aimD = new Vector3();
  /** 🎯 خط التصويب: من الكاميرا على مؤشر نص الشاشة (نفس الرسمة الأخيرة) */
  function aimRay() { if (!cam.init) { const h = S.hero, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch); return { o: [h.x - cy * 3, h.y + 1.6, h.z - sy * 3], d: [cy * cp, -sp, sy * cp] }; }
    camera.getWorldDirection(_aimD); return { o: [camera.position.x, camera.position.y, camera.position.z], d: [_aimD.x, _aimD.y, _aimD.z] }; }
  function updateCamera(dt) {
    const h = S.hero; if (!h) return;
    if (S.scope && M.scope && !cam.scopeOn) { cam.scopeOn = true; cam.scopeYaw = M.scope.yaw; cam.scopePitch = -0.12; } if (!S.scope) cam.scopeOn = false;
    if (S.scope) { const sc = M.scope || { x: M.x, y: HS + 1.6, z: M.z }, ex = sc.x, ey = sc.y, ez = sc.z, yaw = cam.scopeYaw, pt = cam.scopePitch; cam.pos.set(ex, ey, ez); cam.tgt.set(ex + Math.cos(yaw) * 100 * Math.cos(pt), ey + Math.sin(pt) * 100, ez + Math.sin(yaw) * 100 * Math.cos(pt)); return; }
    camFP = false;
    if (S.ads && S.armed) { const X = S.match && S.match.X, p = X && X.P[0], sc = p ? SCOPES[p.guns[p.cur].scope] || SCOPES['1x'] : SCOPES['1x'];
      if (sc.fp) { // 🔭 منظار مقرّب: الكاميرا بعينك (منظور أول)
        camFP = true; const pose = h.mode === 'ride' ? 'sit' : h.pose || 'stand', ey = h.y + (pose === 'prone' ? 0.42 : pose === 'crouch' ? 1.02 : pose === 'sit' ? 1.38 : 1.52), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
        const ln = h.mode === 'walk' ? (h.lean || 0) * 0.45 : 0; cam.pos.set(h.x - sy * (0.13 + ln) + cy * 0.1, ey, h.z + cy * (0.13 + ln) + sy * 0.1);
        cam.look.set(cam.pos.x + cy * cp * 100, cam.pos.y - sp * 100, cam.pos.z + sy * cp * 100); cam.tgt.copy(cam.look); cam.effPitch = cam.pitch; cam.effDist = 0.3; return; } }
    const f = S.focus, story = h.mode === 'lift' || h.mode === 'carry' || h.mode === 'zip' || h.mode === 'basket', glide = h.mode === 'glide' || h.mode === 'skyfall', skyG = h.mode === 'glide' && h.skyGlide, onSky = h.mode === 'sky';
    cam.poseH = damp(cam.poseH ?? 1.42, (h.mode === 'walk' && h.pose === 'prone') || h.mode === 'down' ? 0.55 : h.mode === 'walk' && h.pose === 'crouch' ? 1.0 : 1.42, 6, dt);
    _ct.set(f && f.x != null ? f.x : h.x, (f && f.y != null ? f.y : h.y) + (skyG ? 2.3 : story || glide ? 0.9 : h.mode === 'zip' ? 1.6 : cam.poseH), f && f.z != null ? f.z : h.z); // نباوع على صدر/كتوف إنسان 1.72 م (ينزل ويّا الانحناء والانبطاح)
    if (h.mode === 'walk' && h.lean && !f) { const ly = cam.yaw; _ct.x += -Math.sin(ly) * h.lean * 0.6; _ct.z += Math.cos(ly) * h.lean * 0.6; } // ↔️ الميلان: الكاميرا تطلّ ويّاك
    // ☁️ فوك الجزيرة العايمة: الكاميرا تمشي ويّاها بالضبط (بلا تأخير ولا رجفة)، والتنعيم بس لحركتك إنت عليها
    const SKYP = onSky ? { ...G.SKY.now(S.t) } : null; // نسخة (مو مرجع) حتى نحسب الفرق بين فريمين
    if (SKYP && cam.skyP && cam.init) { const ddx = SKYP.x - cam.skyP.x, ddy = SKYP.y - cam.skyP.y, ddz = SKYP.z - cam.skyP.z; cam.tgt.x += ddx; cam.tgt.y += ddy; cam.tgt.z += ddz;  }
    cam.skyP = SKYP;
    const floorAt = (x, z) => { if (SKYP) { const lx = x - SKYP.x, lz = z - SKYP.z; if (lx * lx + lz * lz < (G.SKY.R + G.SKY.PAD_L + 2) ** 2) return SKYP.y + G.SKY.floorAt(lx, lz); return -1e9; } const g = G.H(x, z), w = G.water(x, z, g + 0.05); return w ? Math.max(g, w.level + 0.05) : g; }; // 🌊 الكاميرا ما تغطس تحت سطح الماي (تحته الماي ما يبين ويختفي)
    if (f) cam.yaw = dampAngle(cam.yaw, f.yaw, 2.2, dt);
    if (h.mode === 'carry') cam.yaw = dampAngle(cam.yaw, Math.atan2(h.z - cam.pos.z, h.x - cam.pos.x), 1.5, dt);
    if (h.mode === 'zip') cam.yaw = dampAngle(cam.yaw, h.face, 1.4, dt); // الكاميرا وراك على الحبل
    const driving = h.mode === 'drive' || h.mode === 'getin' || h.mode === 'getout';
    if (driving) { const car = S.car; if (!(f && f.x != null)) _ct.set(car.x + car.vx * 0.08, car.y + 0.95, car.z + car.vz * 0.08); cam.dragT = (cam.dragT || 0) - dt; if (cam.dragT <= 0 && !f && h.mode === 'drive' && Math.abs(car.vf) > 1.5) cam.yaw = dampAngle(cam.yaw, car.yaw, 1.6 + Math.min(2, Math.abs(car.vf) * 0.08), dt); }
    const armed = S.armed && !f && (h.mode === 'walk' || h.mode === 'ride'), adsN = armed && S.ads; // 🔫 مسلّح: الكاميرا فوك الكتف اليمين (المؤشر گدّامك مو عليك)
    if (armed) _ct.y += adsN ? 0.22 : 0.14;
    const port = camera.aspect < 1; // (الطولي: الكاميرا أبعد شوية والكتف أقرب حتى ما تطلع من الشاشة)
    const wantDist = adsN ? (port ? 2.3 : 1.9) : armed ? (h.mode === 'ride' ? 4.4 : port ? 4.1 : 3.4) : f ? f.dist * 0.85 : h.mode === 'boat' ? 7 : driving ? 6.2 + Math.min(2.2, Math.abs(S.car.vf) * 0.07) : h.mode === 'carry' ? 11 : h.mode === 'cable' ? 9.5 : h.mode === 'zip' ? 7.2 : story ? 7 : skyG ? 11.5 : glide ? 9 : h.swim ? 5.2 : S.summit ? 5.6 : 4.9;
    if (!cam.init) { cam.tgt.copy(_ct); cam.dist = wantDist; cam.effPitch = null; cam.effDist = null; cam.init = true; }
    const k = h.mode === 'faint' ? 2 : story ? 6 : driving ? 9 : 14;
    cam.tgt.x = damp(cam.tgt.x, _ct.x, k, dt); cam.tgt.z = damp(cam.tgt.z, _ct.z, k, dt); cam.tgt.y = damp(cam.tgt.y, _ct.y, h.air && !story && !glide ? 6 : 10, dt);
    cam.dist = damp(cam.dist, wantDist, 3, dt);
    // 👀 ترفع راسك (pitch سالب): الكاميرا تنزل لحد الأرض وتقرب شوية، والنظر يصعد للسما مثل إنسان يباوع لفوك
    const lookUp = !story && !driving && !S.focus ? clamp(-cam.pitch, 0, 1) : 0;
    cam.shK = damp(cam.shK || 0, armed ? (adsN ? (port ? 0.3 : 0.42) : port ? 0.42 : 0.64) : 0, 7, dt);
    if (h.mode === 'boat' && S.boat) { cam.dragT = (cam.dragT || 0) - dt; if (cam.dragT <= 0) cam.yaw = dampAngle(cam.yaw, S.boat.yaw, 1.4, dt); } // 🛶 الكاميرا ورا الزورق
    const sh = lookUp * 0.75 + cam.shK; // فوك الكتف: الكاميرا تزيح يمين شوية حتى جسمك ما يسد النظر (والمسلّح دائماً)
    const dir = (dd, pt) => { const hd = dd * (pt < 0 ? Math.max(Math.cos(pt), 0.9) : Math.cos(pt)); _cp.set(cam.tgt.x - Math.cos(cam.yaw) * hd - Math.sin(cam.yaw) * sh, cam.tgt.y + Math.sin(pt) * dd, cam.tgt.z - Math.sin(cam.yaw) * hd + Math.cos(cam.yaw) * sh); if (pt < 0) { const fy = floorAt(_cp.x, _cp.z) + 0.45; if (_cp.y < fy) _cp.y = fy; } return _cp; };
    let bType = '';
    const CEL = !SKYP && h.mode === 'walk' && G.cellarAt ? G.cellarAt(h.x, h.z, h.y) : null; // 🕳️ بالسرداب: الكاميرا تحت سقفه
    const skyHit = () => { if (!SKYP) return false; const lx = _cp.x - SKYP.x, lz = _cp.z - SKYP.z, ly = _cp.y - SKYP.y; for (const c of G.SKY.tall) if (ly > c.y0 && ly < c.y1 && (lx - c.x) ** 2 + (lz - c.z) ** 2 < c.r * c.r) return true; return false; };
    const blocked = (dd, pt) => { // يفحص الخط من جسم البطل (مو بس راسه) للكاميرا
      bType = '';
      for (let i = 1; i <= 8; i++) {
        const kk = i / 8; dir(dd * kk, pt); const gy = floorAt(_cp.x, _cp.z);
        if (_cp.y < gy + 0.4 - (pt < 0 ? 0.06 : 0) || (pt >= 0 && _cp.y - 0.85 * (1 - kk) < gy + 0.2)) { bType = 'terr'; return kk; }
        if (i >= 2 && skyHit()) { bType = 'sky'; return kk; }
        if (CEL && _cp.y > CEL.top - 0.3) { bType = 'wall'; return kk; }
        if (SKYP) continue;
        if (G.houseAt && G.houseAt(_cp.x, _cp.z, 0.4)) { const [qx, qz] = G.collide(_cp.x, _cp.z, 0.22, HOUSEF, _cp.y - 0.3, 0.6); if (Math.hypot(qx - _cp.x, qz - _cp.z) > 0.005) { bType = 'wall'; return kk; } } // 🏠 الكاميرا ما تعبر حيطان البيت (تقرب)
        bType = 'canopy';
        if (!story && G.tallNear(_cp.x, _cp.z, (c) => { const dx = _cp.x - c.x, dz = _cp.z - c.z, d2 = dx * dx + dz * dz; const rr = c.r * (c.tree ? 3.4 : 1.2); return i >= 2 && !S.summit && d2 < rr * rr && _cp.y > gy + 1.9 && _cp.y < gy + 9; })) return kk;
      }
      bType = '';
      return 0;
    };
    let pitch = story ? 0.35 : skyG ? Math.max(cam.pitch, -0.35) : h.mode === 'skyfall' ? clamp(cam.pitch, -0.2, 1.25) : glide ? Math.max(cam.pitch, 0.42) : CEL ? Math.min(cam.pitch, 0.18) : cam.pitch, dist = cam.dist * (1 + 0.35 * lookUp), kb = blocked(dist, pitch);
    if (kb && bType === 'canopy') { const low = Math.min(pitch, 0.04), kb2 = blocked(dist, low); if (!kb2 || kb2 > kb) { pitch = low; kb = kb2; } } // تحت الأغصان
    else if (kb && bType === 'terr' && pitch >= 0) { for (const up of [0.3, 0.6]) { const hi = Math.min(pitch + up, 1.05), kb2 = blocked(dist, hi); if (!kb2 || kb2 > kb) { pitch = hi; kb = kb2; } if (!kb) break; } } // الأرض تغطّيه: نصعد فوك بدل ما نلزگ بيه
    if (kb) dist = Math.max(CEL ? 0.7 : 1.8, dist * (kb - 1 / 8));
    cam.effPitch = cam.effPitch == null ? pitch : damp(cam.effPitch, pitch, pitch < cam.effPitch ? 8 : 2.5, dt);
    cam.effDist = cam.effDist == null ? dist : damp(cam.effDist, dist, dist < cam.effDist ? 10 : 2.5, dt);
    dir(Math.min(cam.effDist, dist + 0.6), cam.effPitch);
    if (!SKYP && _cp.y < G.H(_cp.x, _cp.z) + 14) G.tallNear(_cp.x, _cp.z, (c) => { const dx = _cp.x - c.x, dz = _cp.z - c.z, d2 = dx * dx + dz * dz, rr = c.r + 0.35; if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.01; _cp.x = c.x + (dx / d) * rr; _cp.z = c.z + (dz / d) * rr; } return false; });
    const gh = floorAt(_cp.x, _cp.z) + 0.4; if (_cp.y < gh) _cp.y = gh;
    if (CEL) { // 🕳️ جوّه السرداب: تحت السقف وبين حيطانه
      if (_cp.y > CEL.top - 0.25) _cp.y = CEL.top - 0.25;
      const st = CEL.st, cl = CEL.cl, c = Math.cos(st.rot || 0), s = Math.sin(st.rot || 0), dx = _cp.x - st.x, dz = _cp.z - st.z;
      const u = clamp(dx * c + dz * s, cl.u - cl.w / 2 + 0.25, cl.u + cl.w / 2 - 0.25), v = clamp(-dx * s + dz * c, cl.v - cl.d / 2 + 0.25, cl.v + cl.d / 2 - 0.25);
      _cp.x = st.x + u * c - v * s; _cp.z = st.z + u * s + v * c; }
    cam.pos.copy(_cp);
    // وين يباوع: على صدرك عادةً؛ ولمن ترفع راسك النظر يصعد بزاوية الإصبع (تشوف السما والجزيرة العايمة فوك)
    const pe = cam.effPitch;
    if (pe < 0 && lookUp > 0) { const u = -pe, L = Math.max(2, cam.pos.distanceTo(cam.tgt)), k = smooth(0, 0.35, u); cam.look.set(cam.pos.x + Math.cos(cam.yaw) * Math.cos(u) * L, cam.pos.y + Math.sin(u) * L, cam.pos.z + Math.sin(cam.yaw) * Math.cos(u) * L).lerp(cam.tgt, 1 - k); }
    else cam.look.copy(cam.tgt);
    if (cam.shK > 0.001) { cam.look.x -= Math.sin(cam.yaw) * cam.shK; cam.look.z += Math.cos(cam.yaw) * cam.shK; } // 🔫 فوك الكتف: النظر يمشي ويّا الكاميرا (المؤشر گدّامك، مو على ظهرك)
  }
  const heading = () => ((cam.yaw * 180) / Math.PI % 360 + 360) % 360;

  // ================================================================ الحركة والرسم كل فريم
  let lastNow = 0, lastT = -1, frames = 0, pr = 2, cssW = 390, cssH = 844, camFov = 62;
  const o3 = new Object3D(); o3.rotation.order = 'YXZ';
  const tmp = new Vector3(), tmp2 = new Vector3();
  function setSize(w, h, ratio) { cssW = w; cssH = h; pr = ratio; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const heroYaw = (face) => Math.PI / 2 - face;
  const _hp = new Vector3(), _tp = new Vector3();
  function animateHero(t, dt) {
    const e = S.hero, h = hero;
    // وين يباوع: أبو جاسم إذا قريب، الغزال، لوحة الطلبات، أو يتلفّت
    let look = null;
    const lookAt = (x, z, r) => { const d = Math.hypot(x - e.x, z - e.z); if (d < r && d > 0.8) { look = Math.PI / 2 - Math.atan2(z - e.z, x - e.x); return true; } return false; };
    if (e.mode === 'walk' && !e.swim) { if (!(S.vq.merW && Math.abs(e.y - M.HS) < 4 && lookAt(S.vq.merW.x, S.vq.merW.z, 9)) && !S.vq.caught) lookAt(sim.gz.x, sim.gz.z, 14); }
    else if (e.mode === 'sky' && e.speed < 1.2) { const p = G.SKY.now(S.t), b = G.SKY.board; lookAt(p.x + b.x, p.z + b.z, 9); } // يباوع للوحة الطلبات
    { const X = S.match && S.match.X, p = X && X.P[0], g = p && p.guns && (e.mode === 'walk' || e.mode === 'ride') && !e.swim && p.mode !== 'down' ? p.guns[p.cur].id : null; // 🔫 السلاح بإيدك
      e.gun = g; e.gunCls = g ? GUNS[g].cls : null; e.aimP = -(cam.effPitch != null ? cam.effPitch : cam.pitch) - 0.05; e.ads = !!S.ads;
      if (h.guns) for (const id in h.guns) { const m = h.guns[id]; m.visible = id === g && !(S.ads && camFP); if (m.visible) m.rotation.x = -clamp(e.aimP, -1.1, 1.1) - h.spine.rotation.x; }
      if (g && X.t - p.shotT < 0.05 && p.shotT !== h.lastShotT) { h.lastShotT = p.shotT; const m = h.guns[g]; m.updateMatrixWorld(); const v = new Vector3(0, 0.02, MUZZLE[g] || 0.6).applyMatrix4(m.matrixWorld); if (!camFP) MV.flash(v.x, v.y, v.z); } }
    const P = anim.update(h, e, S, t, dt, look);
    if (e.mode === 'drive' || ((e.mode === 'getin' || e.mode === 'getout') && (e.drive || 0) > 0.98)) { // كاعد بالمقعد: يتحرك ويميل ويّا السيارة
      const q = seatPose(_sw); h.root.position.copy(_sw); h.root.quaternion.copy(q); h.turn = heroYaw(e.face);
    } else {
      h.root.position.set(e.x, e.y + P.by, e.z);
      h.turn = dampAngle(h.turn, heroYaw(e.face), e.mode === 'walk' || e.mode === 'sky' ? 11 : e.mode === 'getin' || e.mode === 'getout' ? 9 : 6, dt); h.root.rotation.set(0, h.turn, 0);
      if (e.mode === 'skyfall') { h.root.rotation.order = 'YXZ'; h.root.rotation.x = e.bodyPitch ?? 1.5; h.root.position.y += 0.9; }
      else { h.prone = damp(h.prone || 0, (e.mode === 'walk' && e.pose === 'prone') || e.mode === 'down' ? 1 : 0, 7, dt); const ln = e.mode === 'walk' ? e.lean || 0 : 0;
        if (h.prone > 0.01 || Math.abs(ln) > 0.01) { h.root.rotation.order = 'YXZ'; h.root.rotation.x = 1.42 * h.prone; h.root.rotation.z = ln * 0.32; h.root.position.y += 0.16 * h.prone; } // 🛌 منبطح: بطنه للگاع — ↔️ ميلان
        else h.root.rotation.order = 'XYZ'; }
    }
    // الوجه: يرمش، ويتخرّع إذا وكع أو عضّه شي
    const scared = e.mode === 'lift' || e.mode === 'carry' || e.stun > 0 || (e.air && e.vy < -7) || e.mode === 'faint';
    h.nextBlink -= dt; if (h.nextBlink < 0) { h.blink = 0.13; h.nextBlink = 2.2 + Math.random() * 3; } h.blink = Math.max(0, h.blink - dt);
    for (const ee of h.eyes) ee.scale.y = h.blink > 0 || (e.mode === 'faint' && e.faintT > 0.4) ? 0.12 : scared ? 1.25 : 1;
    h.smile.visible = !scared; h.ooh.visible = scared;
    if (h.star) h.star.rotation.y = t * 2;
    for (const s of [-1, 1]) { const tl = h.acc.userData['tail' + s]; if (tl) tl.rotation.x = 0.6 + Math.sin(t * 12 + s) * 0.2 + e.speed * 0.08; }
    if (h.cape) h.cape.rotation.x = 0.08 + 0.55 * smooth(0, 4.2, e.speed) + Math.sin(t * 3) * 0.03;
    if (h.fire) { h.bodyMat.emissiveIntensity = 0.32 + Math.sin(t * 13) * 0.08; for (const f of h.flames) f.scale.set(1, 0.8 + Math.sin(t * 14 + f.userData.ph * 1.7) * 0.25, 1); }
    h.torso.scale.x = 1 + Math.sin(t * 1.65) * 0.008; // نَفَس خفيف
    // 🎣 السنارة بالإيد اليمنى، والخيط للماي
    const fishing = e.mode === 'fish'; h.rod.visible = fishing; fishLine.visible = bob.visible = fishing;
    if (fishing) {
      h.root.updateMatrixWorld(true); h.arms[1].wr.getWorldPosition(_hp); h.root.worldToLocal(_hp);
      h.rod.position.copy(_hp); h.rod.position.y -= 0.05; h.rod.rotation.set(0.82, 0, 0); h.rod.updateMatrixWorld(true);
      h.rodTip.getWorldPosition(_tp);
      const fx = e.x + Math.cos(e.face) * 3.6, fz = e.z + Math.sin(e.face) * 3.6, w = G.water(fx, fz, G.H(fx, fz) + 0.05), wl = w ? w.level : e.y - 0.5;
      const F = S.fishing, nib = F && F.t > F.bite - 0.6 ? Math.sin(t * 30) * 0.03 - 0.05 : 0;
      bob.position.set(fx, wl + 0.02 + Math.sin(t * 2.6) * 0.012 + nib, fz);
      const lp = fishLine.geometry.attributes.position; lp.setXYZ(0, _tp.x, _tp.y, _tp.z); lp.setXYZ(1, bob.position.x, bob.position.y, bob.position.z); lp.needsUpdate = true;
    }
    const ch = h.chute; ch.visible = e.chute > 0.01;
    if (ch.visible) {
      // المظلة فوك راسه بالضبط: تميل شوية ويّا اللفّة (bank) ولورا شوية ويّا السرعة، وما تطير بعيد عنه
      ch.position.copy(h.root.position); ch.rotation.order = 'YXZ'; ch.rotation.y = h.root.rotation.y;
      const k = e.chute, pop = k < 1 ? lerp(0.15, 1, k) + Math.sin(k * Math.PI) * 0.12 : 1, big = e.skyGlide ? 1.45 : 1;
      h.canopyHolder.scale.set(pop * big, lerp(0.4, 1, k) * big, pop * big); h.canopyHolder.position.y = lerp(2.2, e.skyGlide ? 4.4 : 3.6, k);
      h.bank = damp(h.bank || 0, clamp(-(e.turnRate || 0) * 0.35, -0.3, 0.3), 4, dt);
      ch.rotation.z = h.bank + Math.sin(t * 1.5) * 0.025; ch.rotation.x = -clamp(Math.hypot(e.vx, e.vz) * 0.004, 0, 0.1) + Math.sin(t * 1.1) * 0.02;
      h.root.rotation.order = 'YXZ'; h.root.rotation.z = h.bank * 0.6;
      const lp = h.lines.geometry.attributes.position, top = h.canopyHolder.position.y, R0 = 1.7 * Math.sin(Math.PI * 0.42) * pop, ry = top + 1.7 * Math.cos(Math.PI * 0.42) * 0.62 * lerp(0.4, 1, k);
      const bg = e.skyGlide ? 1.45 : 1, rr = R0 * bg, ry2 = top + (ry - top) * bg;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, sx = i % 2 ? 0.22 : -0.22; lp.setXYZ(i * 2, Math.cos(a) * rr, ry2, Math.sin(a) * rr); lp.setXYZ(i * 2 + 1, sx, 2.05, 0); }
      lp.needsUpdate = true;
    }
    const d = S.drop; h.drop.visible = !!(d && d.t < 2.4);
    if (h.drop.visible) { const k = clamp(1 - d.t * 1.2, 0.1, 1); h.drop.position.set(d.x, G.H(d.x, d.z) + 0.02, d.z); h.drop.scale.set(1.05, 0.62 * k, 1.05); h.drop.material.opacity = clamp(1 - (d.t - 1.4), 0, 1); }
  }
  function animateBeasts(t, dt) {
    for (const { e: b, m } of beastV) {
      const far = (b.x - camera.position.x) ** 2 + (b.z - camera.position.z) ** 2 > 140 * 140; m.root.visible = !far; if (far) continue;
      const moving = b.speed > 0.3, fast = b.state === 'chase' || b.state === 'charge';
      m.root.position.set(b.x, b.y, b.z); m.yaw = dampAngle(m.yaw, -b.face, 10, dt); m.root.rotation.y = m.yaw;
      m.body.position.y = moving ? Math.abs(Math.sin(b.ph)) * (fast ? 0.06 : 0.02) : 0;
      m.head.rotation.z = b.state === 'notice' ? -0.25 + Math.sin(t * 20) * 0.04 : moving ? -0.1 : Math.sin(t * 1.3) * 0.15 - 0.2;
      m.tail.rotation.z = (b.kind === 'wolf' ? 0.9 : 0.4) + (fast ? 0.5 : 0) + Math.sin(t * (fast ? 14 : 3)) * 0.15;
      for (const L of m.legs) { const off = L.front ? (L.s > 0 ? 0 : Math.PI) : (L.s > 0 ? Math.PI : 0) + (fast ? 0.6 : 0); if (moving) { L.hip.rotation.z = Math.sin(b.ph + off) * (fast ? 0.7 : 0.4); L.knee.rotation.z = (L.front ? -1 : 1) * Math.max(0, -Math.cos(b.ph + off)) * 0.5; } else { L.hip.rotation.z = damp(L.hip.rotation.z, 0, 8, dt); L.knee.rotation.z = damp(L.knee.rotation.z, 0, 8, dt); } }
    }
  }
  const _bq = new Quaternion(), _rq = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2), _bv = new Vector3();
  /** 🦌🚙 الغزال راكب بصندوق البكي: يگعد (يطوي رجليه) لمن البكي يمشي أو يطير، ويوگف ويتلفّت لمن توكف؛ يميل ويّا الفرامل والدوران، ويهز راسه بالمطبات */
  function rideGazelle(t, dt) {
    const g = sim.gz, m = gzM, car = S.car;
    BG.setCargo(true); BG.body.updateMatrixWorld(); BG.body.getWorldQuaternion(_bq);
    m.root.position.copy(BG.body.localToWorld(_bv.set(BG.bed.x, BG.bed.y, BG.bed.z))); m.root.quaternion.copy(_bq).multiply(_rq); m.yaw = -g.face;
    const v = Math.abs(car.vf), acc = (car.vf - (m.pv ?? car.vf)) / Math.max(dt, 1e-3); m.pv = car.vf;
    m.stillT = v < 1.2 && !car.air ? (m.stillT || 0) + dt : 0;
    const lie = damp(m.lie || 0, m.stillT > 1.2 ? 0 : 1, m.stillT > 1.2 ? 2.2 : 5, dt); m.lie = lie;
    m.ax = damp(m.ax || 0, clamp(acc * 0.025, -0.22, 0.22), 6, dt); m.az = damp(m.az || 0, clamp(car.vf * car.yawRate * 0.03, -0.2, 0.2), 6, dt);
    m.body.position.y = -0.56 * lie + (car.air ? 0.04 : 0) + Math.abs(car.vy) * 0.01 * lie; m.body.rotation.x = m.ax; m.body.rotation.z = m.az * 0.6;
    m.neckA = damp(m.neckA, lie > 0.5 ? -0.35 : -0.5, 4, dt); m.neck.rotation.z = m.neckA;
    const look = car.air || v > 14 ? 0.9 : m.stillT > 1.2 ? Math.sin(t * 0.8) * 0.9 + 0.3 : 0.6 + Math.sin(t * 0.5) * 0.4; // يباوع لقدّام (للطريق)، وبالوكفة يتلفّت
    m.head.rotation.y = damp(m.head.rotation.y, look, 3, dt); m.head.rotation.z = 0.3 + (car.air ? -0.25 : 0) + Math.sin(t * 6) * 0.015 * lie;
    m.tail.rotation.z = 0.5 + Math.sin(t * 5) * 0.25;
    for (const L of m.legs) { L.hip.rotation.z = damp(L.hip.rotation.z, (L.front ? 1.45 : -1.3) * lie, 6, dt); L.knee.rotation.z = damp(L.knee.rotation.z, (L.front ? -2.5 : 2.35) * lie, 6, dt); }
  }
  function animateGazelle(t, dt) {
    const g = sim.gz, m = gzM, st = g.state, moving = Math.hypot(g.vx, g.vz) > 0.25;
    if (st === 'gone') { m.root.visible = false; BG.setCargo(false); return; } // 🚫 مهمة الغزال انشالت
    if (st === 'ride') { m.root.visible = true; rideGazelle(t, dt); return; }
    BG.setCargo(st === 'load' || st === 'unload'); if (m.lie !== 0) { m.lie = 0; m.body.rotation.x = 0; m.body.position.y = 0; m.root.rotation.set(0, m.yaw, 0); m.head.rotation.y = 0; }
    m.root.visible = (g.x - camera.position.x) ** 2 + (g.z - camera.position.z) ** 2 < 260 * 260; if (!m.root.visible) return;
    const fast = st === 'flee' || st === 'leap' || st === 'load' || st === 'unload', tired = st === 'tired';
    m.root.position.set(g.x, g.y, g.z); m.body.position.y = moving ? Math.abs(Math.sin(g.ph)) * (fast ? 0.07 : 0.025) : tired ? Math.sin(t * 9) * 0.008 : 0;
    m.yaw = dampAngle(m.yaw, -g.face, fast ? 14 : 8, dt); m.root.rotation.y = m.yaw; m.body.rotation.z = fast ? Math.sin(g.ph * 2) * 0.05 : 0;
    const graze = st === 'graze' || (st === 'pen' && !moving);
    m.neckA = damp(m.neckA, graze ? -2.05 : tired ? -1.15 : fast ? -0.95 : st === 'alert' || st === 'look' || st === 'cornered' ? -0.32 : -0.6, graze ? 3 : 7, dt); m.neck.rotation.z = m.neckA;
    m.head.rotation.z = graze ? 0.5 + Math.sin(t * 7) * 0.08 : st === 'alert' || st === 'look' ? 0.2 : 0.35;
    m.head.rotation.y = st === 'look' || st === 'alert' || st === 'cornered' ? Math.sin(t * 1.6) * 0.25 : 0;
    m.tail.rotation.z = 0.5 + (st === 'alert' || fast ? 0.9 : Math.sin(t * 3) * 0.2);
    const amp = fast ? 0.6 : tired ? 0.28 : 0.36, leap = st === 'leap' || st === 'load' || st === 'unload';
    for (const L of m.legs) { const off = L.front ? (L.s > 0 ? 0 : Math.PI) : (L.s > 0 ? Math.PI : 0) + (fast ? 0.6 : 0); if (leap) { L.hip.rotation.z = L.front ? 0.9 : -0.9; L.knee.rotation.z = L.front ? -1.2 : 1.1; continue; } if (moving) { const w = Math.sin(g.ph + off); L.hip.rotation.z = w * amp; L.knee.rotation.z = (L.front ? -1 : 1) * Math.max(0, -Math.cos(g.ph + off)) * amp * 1.1; } else { L.hip.rotation.z = damp(L.hip.rotation.z, 0, 8, dt); L.knee.rotation.z = damp(L.knee.rotation.z, 0, 8, dt); } }
  }
  function animateMerchant(t, dt, dlg) {
    const m = mer, e = S.hero, vq = S.vq, c = vq.camp, dx = e.x - vq.merW.x, dz = e.z - vq.merW.z, d = Math.hypot(dx, dz);
    m.root.visible = d < 200; if (!m.root.visible) return;
    const near = d < 16 || !!dlg;
    let yaw = near ? Math.atan2(dx, dz) : c.rot + 0.15 * Math.sin(t * 0.3);
    if (S.focus && S.focus.talk) yaw = c.rot + clamp(angDiff(c.rot, Math.atan2(dx, dz)), -0.7, 0.7);
    m.yaw = dampAngle(m.yaw, yaw, 3, dt); m.root.rotation.y = m.yaw; m.root.position.set(vq.merW.x, V.VF + c.base, vq.merW.z); m.root.scale.y = 1 + Math.sin(t * 1.7) * 0.007;
    const talking = !!(dlg && dlg.who === 'merchant' && dlg.shown < [...dlg.text].length);
    m.mouth.scale.y = talking ? 0.25 + Math.abs(Math.sin(t * 15)) * 0.9 : 0.3; m.head.rotation.x = talking ? Math.sin(t * 5) * 0.05 : 0;
    const [Lt, Rt] = m.arms;
    if (vq.delivered) { for (const a of m.arms) { a.sh.rotation.z = damp(a.sh.rotation.z, a.s * 2.5, 6, dt); a.el.rotation.x = damp(a.el.rotation.x, -0.3 + Math.sin(t * 9 + a.s) * 0.3, 8, dt); } m.root.position.y = V.VF + c.base + Math.abs(Math.sin(t * 6)) * 0.06 * (S.focus ? 1 : 0); }
    else if (vq.caught && near) { Rt.sh.rotation.z = damp(Rt.sh.rotation.z, 1.35, 5, dt); Rt.el.rotation.x = damp(Rt.el.rotation.x, 0, 5, dt); Rt.sh.rotation.x = damp(Rt.sh.rotation.x, -0.2, 5, dt); Lt.sh.rotation.z = damp(Lt.sh.rotation.z, -0.12, 5, dt); }
    else if (near && d > 2.5) { Rt.sh.rotation.z = damp(Rt.sh.rotation.z, 2.55, 5, dt); Rt.el.rotation.x = damp(Rt.el.rotation.x, 0, 5, dt); Rt.el.rotation.z = Math.sin(t * 8) * 0.45; Rt.sh.rotation.x = 0; Lt.sh.rotation.z = damp(Lt.sh.rotation.z, -0.12, 5, dt); }
    else for (const a of m.arms) { a.sh.rotation.z = damp(a.sh.rotation.z, a.s * 0.12, 4, dt); a.el.rotation.z = damp(a.el.rotation.z, 0, 4, dt); a.el.rotation.x = damp(a.el.rotation.x, -0.25, 4, dt); a.sh.rotation.x = 0; }
  }
  function updateRope() {
    const r = hero.rope; r.visible = S.vq.caught && !S.vq.delivered && gzM.root.visible && sim.gz.state === 'follow';
    if (!r.visible) return;
    hero.root.updateMatrixWorld(); gzM.root.updateMatrixWorld();
    const a = hero.arms[1].wr.getWorldPosition(tmp), b = gzM.collar.getWorldPosition(tmp2), mid = a.clone().lerp(b, 0.5); mid.y = Math.min(a.y, b.y) - 0.25; // من إيدك اليمنى لرگبة الغزال
    r.geometry.dispose(); r.geometry = new TubeGeometry(new QuadraticBezierCurve3(a.clone(), mid, b.clone()), 18, 0.016, 5);
  }
  function animatePlaza() {} // (ساحة القمة القديمة انشالت)

  let builtFor = -1;
  // 🎯 علامة الهبوط (بالسقوط والمظلة): وين تباوع الكاميرا على الأرض — باوع عليها وادفع لقدّام توصلها
  const aim = new Group(); aim.visible = false; scene.add(aim);
  { const mk = (r0, r1, c, o) => { const m = new Mesh(new RingGeometry(r0, r1, 48), new MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 999; return m; };
    aim.add(mk(0.82, 1.0, '#FFD23F', 0.95), mk(0.0, 0.16, '#FFFFFF', 0.9), mk(1.25, 1.32, '#FFFFFF', 0.55)); }
  const _ad = new Vector3();
  function updateAim(e) {
    const on = e.mode === 'skyfall' || (e.mode === 'glide' && e.skyGlide); aim.visible = false; if (!on) return;
    camera.getWorldDirection(_ad); const o = camera.position; let t0 = 0, hit = -1;
    for (let t = 25; t < 9000; t += t < 400 ? 20 : 60) { const x = o.x + _ad.x * t, y = o.y + _ad.y * t, z = o.z + _ad.z * t; const g = Math.max(G.H(x, z), G.SEA); if (y < g) { hit = t; break; } t0 = t; }
    if (hit < 0) return;
    for (let k = 0; k < 10; k++) { const m = (t0 + hit) / 2, x = o.x + _ad.x * m, y = o.y + _ad.y * m, z = o.z + _ad.z * m; if (y < Math.max(G.H(x, z), G.SEA)) hit = m; else t0 = m; }
    const x = o.x + _ad.x * hit, z = o.z + _ad.z * hit; aim.position.set(x, Math.max(G.H(x, z), G.SEA) + 0.4, z); aim.scale.setScalar(Math.max(3, hit * 0.018)); aim.rotation.y += 0.02; aim.visible = true;
  }
  // ⚡ النسخ (InstancedMesh) الفاضية (عددها 0) جانت تنرسم هم — رسمة لون ورسمة ظل لكل وحدة (~90 رسمة ضايعة بالغابة). نخفيها بس وقت الرسم
  let IMS = null, imsAt = 0; const hidIM = [];
  // ⚙️ جودة الرسم (تتبدّل وحدها حسب سرعة الجهاز): حجم خريطة الظل وكم مرة تنحدّث، الحشيش، ومدى الرؤية
  const Q = { shadow: 2048, every: 1, grass: true, far: 1 }; let shadowN = 0;
  function setQuality(o) {
    Object.assign(Q, o || {}); const want = Q.shadow > 0;
    if (want) { if (sun.shadow.mapSize.x !== Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }
    if (sun.castShadow !== want) sun.castShadow = want; // (تطفّي الظل مرة وحدة تعيد بناء الشيدرز: نسويها بس بالجودة الخفيفة)
    renderer.shadowMap.autoUpdate = Q.every <= 1; renderer.shadowMap.needsUpdate = true;
    if (IV && IV.MEAD && IV.MEAD.setVisible) IV.MEAD.setVisible(Q.grass);
  }
  /** نجهّز كل الشيدرز مقدّماً (حتى أول انفجار أو نار أو صندوق ما يقطّع اللعب) */
  // ⚡ نبني كل الشيدرات مقدّماً — حتى للأشياء المخفية هسه (الانفجار، الدخان، الصناديق…) — حتى ما يتوكّف أول ما تبيّن
  //    compileAsync: المتصفح يبنيهن بالخلفية بلا ما يوكّف اللعب (إذا يدعمه)
  let warming = null;
  function prewarm() {
    if (warming) return warming;
    const hid = []; scene.traverse((o) => { if (!o.visible && (o.isMesh || o.isGroup || o.isInstancedMesh || o.isPoints || o.isSprite || o.isLine)) { hid.push(o); o.visible = true; } });
    const back = () => { for (const o of hid) o.visible = false; };
    try { if (renderer.compileAsync) { const p = renderer.compileAsync(scene, camera); back(); warming = p.catch(() => {}).then(() => { warming = null; }); return warming; } renderer.compile(scene, camera); } catch (e) { /* */ }
    back(); return Promise.resolve();
  }
  function drawScene() {
    if (Q.every > 1 && (shadowN++ % Q.every) === 0) renderer.shadowMap.needsUpdate = true; // (الظل ينحدّث كل فريمين/ثلاثة بالجودة الأوطى)
    if (!IMS || frames - imsAt > 90) { IMS = []; imsAt = frames; scene.traverse((o) => { if (o.isInstancedMesh) IMS.push(o); }); }
    hidIM.length = 0; for (const m of IMS) if (m.visible && m.count === 0) { m.visible = false; hidIM.push(m); }
    renderer.render(scene, camera);
    for (const m of hidIM) m.visible = true;
  }
  function render(t, opts = {}) {
    const now = performance.now(), rdt = lastNow ? clamp((now - lastNow) / 1000, 0, 0.1) : 1 / 60; lastNow = now;
    const dt = lastT >= 0 ? clamp(t - lastT, 0, 0.1) : 1 / 60; lastT = t;
    U.time.value = t; U.wind.value = damp(U.wind.value, S.wind, 3, dt);
    frames++; void rdt;
    // (تبديل الدقة والجودة حسب سرعة الجهاز صار بالواجهة: app.js ← GFX)
    const e = S.hero; if (!e || !hero) return;
    if (builtFor !== S.vq.camp) { placeCampVisual(); builtFor = S.vq.camp; }
    buildHi(opts.budget != null ? opts.budget : 4, e.x, e.z);
    animateCar(t, dt); animateHero(t, dt); animateBeasts(t, dt); animateGazelle(t, dt); animateMerchant(t, dt, opts.dlg); updateRope();
    if (M.rad(camera.position.x, camera.position.z) < M.RP + 110 || S.scope) animatePlaza(t, dt);
    let n = 0;
    for (let i = 0; i < S.coins.length && n < coinMax; i++) { const c = S.coins[i]; if (c.taken || (c.x - e.x) ** 2 + (c.z - e.z) ** 2 > 3600) continue; o3.position.set(c.x, c.y + Math.sin(t * 2 + i) * 0.08, c.z); o3.rotation.set(Math.PI / 2, t * 3 + i, 0); o3.scale.setScalar(1); o3.updateMatrix(); coinMesh.setMatrixAt(n++, o3.matrix); }
    coinMesh.count = n; coinMesh.instanceMatrix.needsUpdate = true;
    for (const [id, f] of flags) { f.rotation.y = Math.sin(t * 2 + f.position.x) * 0.3; f.material.color.set(S.reached.has(id) ? '#FFD23F' : '#F4F1EA'); }
    zone.visible = S.vq.caught && !S.vq.delivered;
    if (zone.visible) { const k = 0.5 + 0.5 * Math.sin(t * 5); zone.userData.ring.scale.setScalar(1 + k * 0.08); zone.userData.arrow.position.y = 1.9 + k * 0.25; zone.userData.arrow.rotation.y = t * 2; }
    for (const f of cfx.flames) { const k = 0.75 + Math.sin(t * 13 + f.userData.i * 2) * 0.18; f.scale.set(1, k, 1); f.position.y = 0.12 + (f.userData.h0 * k) / 2; }
    for (const g of cfx.glows) g.material.opacity = 0.5 + Math.sin(t * 11) * 0.08;
    cfx.lantern.rotation.z = Math.sin(t * 1.6) * 0.08;
    const inValley = Math.abs(camera.position.x - (V.x + 60)) < 160 && Math.abs(camera.position.z - V.z) < 90;
    for (const b of butterflies) { b.visible = inValley; if (!inValley) continue; const u = b.userData, x = u.ax + Math.sin(t * 0.45 + u.ph) * 2.2, z = u.az + Math.sin(t * 0.7 + u.ph * 2) * 0.9; b.position.set(x, G.H(x, z) + 0.7 + Math.sin(t * 1.3 + u.ph) * 0.35, z); b.rotation.y = Math.cos(t * 0.45 + u.ph) > 0 ? -Math.PI / 2 : Math.PI / 2; const f = Math.sin(t * 22 + u.ph) * 1.1; u.l.rotation.y = f; u.r.rotation.y = -f; }
    for (const b of birds) { const u = b.userData, a = t * u.sp + u.ph; b.position.set(u.cx + Math.cos(a) * u.rad, u.y + Math.sin(t + u.ph) * 0.8, u.cz + Math.sin(a) * u.rad); b.rotation.y = -a; const f = Math.sin(t * 8 + u.ph) * 0.6; u.l.rotation.z = f; u.r.rotation.z = -f; }
    updateCamera(dt);
    // الضباب: كثيف بالغابة، خفيف بالسهل والوادي، ويصفى بالعالي
    const r = M.rad(e.x, e.z), inForest = 0, alt = smooth(G.SEA + 450, M.HS, e.y) * smooth(1100, 500, r);
    const altSea = Math.max(0, camera.position.y - G.SEA), hiK = smooth(20, 420, altSea);
    const skyK = smooth(700, 1500, altSea); // ☁️ بالعالي (ساحة السماء والسقوط الحر): الجزيرة كلها تبين تحتك
    const fNear = S.scope ? 900 : lerp(lerp(lerp(320, 90, inForest), 900, hiK), 2600, skyK), fFar = S.scope ? 6500 : lerp(lerp(lerp(3600, 1200, inForest), 6200, hiK), 13000, skyK);
    // 🌙🌧️🌫️ السباق: ليل (قمر وفوانيس)، مطر (غيم رمادي)، ضباب (يكثف عالجبل ويخبّي الكمائن)
    const MXe = S.match && S.match.X, envN = MXe && MXe.night ? 1 : 0, envR = MXe && MXe.weather === 'rain' ? 1 : 0, envF = MXe && MXe.weather === 'fog' ? 1 : 0;
    ENV.n = damp(ENV.n, envN, 0.8, dt); ENV.r = damp(ENV.r, envR, 0.8, dt); ENV.f = damp(ENV.f, envF, 0.8, dt);
    const mtnK = smooth(1500, 600, M.rad(camera.position.x, camera.position.z));
    const fogMul = lerp(1, lerp(0.45, 0.12, mtnK), ENV.f) * lerp(1, 0.55, ENV.r) * lerp(1, 0.6, ENV.n);
    scene.fog.near = damp(scene.fog.near, fNear * fogMul, 2, dt); scene.fog.far = damp(scene.fog.far, Math.max(240, fFar * fogMul), 2, dt);
    if (ENV.n + ENV.r + ENV.f > 0.002 || ENV.dirty) { ENV.dirty = ENV.n + ENV.r + ENV.f > 0.002;
      FOG.copy(ENV.dayFog).lerp(ENV.rainFog, ENV.r).lerp(ENV.fogFog, ENV.f * 0.8).lerp(ENV.nightFog, ENV.n); scene.fog.color.copy(FOG);
      sun.intensity = 2.9 * lerp(1, 0.13, ENV.n) * lerp(1, 0.5, ENV.r) * lerp(1, 0.6, ENV.f); sun.color.copy(ENV.sunDay).lerp(ENV.moon, ENV.n);
      hemi.intensity = lerp(1, 0.38, ENV.n) * lerp(1, 0.8, ENV.r);
      const su = sky.material.uniforms; su.top.value.copy(ENV.sT).lerp(ENV.rT, ENV.r).lerp(ENV.nT, ENV.n); su.mid.value.copy(ENV.sM).lerp(ENV.rM, Math.max(ENV.r, ENV.f * 0.7)).lerp(ENV.nM, ENV.n); su.hor.value.copy(ENV.sH).lerp(ENV.rH, Math.max(ENV.r, ENV.f)).lerp(ENV.nH, ENV.n); }
    if (fx.scope) fx.scope.visible = !S.scope; const vCar = e.mode === 'drive' ? Math.abs(S.car.vf) : 0; const adsZ = S.ads && S.armed ? (() => { const X = S.match && S.match.X, p = X && X.P[0], sc = p ? SCOPES[p.guns[p.cur].scope] : null; return sc ? sc.z : 1.1; })() : 0;
    camFov = damp(camFov, S.scope ? 13 : adsZ ? 2 * Math.atan(Math.tan((62 * Math.PI) / 360) / Math.max(1.12, adsZ)) * 180 / Math.PI : 62 + clamp(vCar - 8, 0, 22) * 0.35, adsZ ? 14 : 3, dt); if (S.scope) camFov = 13; camera.fov = camFov; camera.updateProjectionMatrix(); // السرعة توسّع النظر
    camera.position.copy(cam.pos); camera.lookAt(S.scope ? cam.tgt : cam.look);
    if (hero) hero.root.visible = !camFP; // بالمنظار المقرّب ما تشوف جسمك
    if (opts.shake > 0) { const m = opts.shake * 0.25; camera.position.x += (Math.random() - 0.5) * m; camera.position.y += (Math.random() - 0.5) * m; }
    sky.position.copy(camera.position);
    const cx = camera.position.x, cz = camera.position.z, bonus = (S.scope ? 500 : 0) + smooth(40, 95, camera.position.y) * 160;
    for (const c of chunks) {
      const d2 = (c.x - cx) ** 2 + (c.z - cz) ** 2, far = (c.small ? c.far : c.far + bonus) * Q.far, vis = d2 < far * far;
      if (c.lo) { const near = d2 < c.lodAt * c.lodAt && !S.scope; c.m.visible = vis && near; c.lo.visible = vis && !near; } else c.m.visible = vis;
    }
    IV.update(t, dt, camera.position, e, opts.budget != null ? opts.budget : 6); RV.update(camera.position, dt); SV.update(t, dt, camera.position); MTV.update(t, dt, camera.position, ENV.n || 0); OV.update(t, dt, camera.position); MV.update(t, dt, camera.position);
    // الظل ثابت (ما يرجف): مركزه ينقص على بكسلات خريطة الظل باتجاه الشمس، وبساحة السماء نسبةً للجزيرة العايمة نفسها
    { const an = e.mode === 'sky' ? G.SKY.now(S.t) : null, ax = an ? an.x : 0, ay = an ? an.y : 0, az = an ? an.z : 0, tx = 48 / (sun.shadow.mapSize.x || 2048);
      _sp.set(e.x - ax, e.y - ay, e.z - az); const a = Math.round(_sp.dot(_sR) / tx) * tx, b = Math.round(_sp.dot(_sU) / tx) * tx, c = _sp.dot(SUN);
      _sp.copy(_sR).multiplyScalar(a).addScaledVector(_sU, b).addScaledVector(SUN, c); _sp.x += ax; _sp.y += ay; _sp.z += az;
      sun.target.position.copy(_sp); sun.position.copy(_sp).addScaledVector(SUN, 90); }
    // دقّة العمق: لمن الكاميرا بعيدة عن الأشياء القريبة (بالعالي) نبعّد الـ near حتى الأرض البعيدة ما ترجف
    { const alt = Math.max(0, camera.position.y - Math.max(G.H(camera.position.x, camera.position.z), G.SEA)), clear = e.mode === 'sky' ? camera.position.y - G.SKY.now(S.t).y : 1e9, nr = S.scope ? 0.25 : clamp(Math.min(0.25 + (alt - 60) * 0.0012, clear * 0.75), 0.25, 0.9);
      const fr = lerp(7500, 16000, smooth(250, 900, alt)); if (Math.abs(camera.near - nr) > 0.01 || Math.abs(camera.far - fr) > 50) { camera.near = nr; camera.far = fr; camera.updateProjectionMatrix(); } }
    updateSee(e);
    updateAim(S.hero); drawScene();
  }
  const _sv = new Vector3(), _sb = new Vector2();
  function updateSee(e) { // مكان البطل على الشاشة وعمقه، للفتحة بالشجر
    const see = U.see.value;
    if (S.scope || e.mode === 'lift' || e.mode === 'carry') { see.w = 0; return; }
    camera.updateMatrixWorld();
    _sv.set(e.x, e.y + 0.9, e.z).applyMatrix4(camera.matrixWorldInverse); const depth = -_sv.z;
    if (depth < 0.3) { see.w = 0; return; }
    _sv.set(e.x, e.y + 0.9, e.z).project(camera); renderer.getDrawingBufferSize(_sb);
    const rad = (1.6 / (depth * Math.tan((camera.fov * Math.PI) / 360))) * (_sb.y / 2);
    see.set((_sv.x * 0.5 + 0.5) * _sb.x, (_sv.y * 0.5 + 0.5) * _sb.y, depth, rad);
  }
  const _p = new Vector3();
  function project(x, y, z) { _p.set(x, y, z).project(camera); return { x: (_p.x + 1) / 2, y: (1 - _p.y) / 2, vis: _p.z < 1 && _p.z > -1 }; }
  function portrait(size = 160) {
    scene.updateMatrixWorld(); U.see.value.w = 0;
    const hp = new Vector3(); mer.head.getWorldPosition(hp);
    const w = renderer.domElement.width, h = renderer.domElement.height, pc = new PerspectiveCamera(28, w / h, 0.05, 1200);
    const fwd = new Vector3(Math.sin(mer.root.rotation.y), 0, Math.cos(mer.root.rotation.y));
    pc.position.copy(hp).addScaledVector(fwd, 1.75).add(new Vector3(0, 0.05, 0)); pc.lookAt(hp.x, hp.y - 0.02, hp.z);
    sky.position.copy(pc.position); sun.target.position.copy(hp); sun.position.set(hp.x + SUN.x * 60, hp.y + SUN.y * 60, hp.z + SUN.z * 60);
    const was = [hero && hero.root.visible, gzM.root.visible]; if (hero) hero.root.visible = false; gzM.root.visible = false;
    renderer.render(scene, pc);
    if (hero) hero.root.visible = was[0]; gzM.root.visible = was[1];
    const out = document.createElement('canvas'); out.width = out.height = size;
    const s0 = Math.min(w, h); out.getContext('2d').drawImage(renderer.domElement, (w - s0) / 2, (h - s0) / 2, s0, s0, 0, 0, size, size);
    return out.toDataURL('image/jpeg', 0.9);
  }
  /** صورة العالم كله من فوك (راس الصورة = +x = الشرق صوب الوادي... الشمال بالبوصلة). الكائنات والخيمة مخفية: إنت تدوّرهم وتأشّرهم */
  const mapShot = (size = 1024) => IV.mapShot(size);
  const pourTea = () => { for (const n of npcs) if (n.kind === 'seller') { n.pour = 1.4; n.talk = 3; } };
  const talkNpc = (kind) => { const g = npcs.filter((n) => n.kind === kind); if (g.length) g[Math.floor(Math.random() * g.length)].talk = 3; };
  const ringBell = () => { fx.bell.v += 2.4; };
  /** مقاسات البطل الحقيقية (للفحص): الطول، عرض الكتوف، طول الرجل */
  function heroDims() { if (!hero) return null; hero.root.updateMatrixWorld(true); const v = new Vector3(), e = S.hero; hero.head.getWorldPosition(v); const top = v.y + 0.115 - (e.y + anim.pose.by); hero.arms[0].sh.getWorldPosition(v); const a = v.clone(); hero.arms[1].sh.getWorldPosition(v); return { height: +top.toFixed(3), shoulders: +a.distanceTo(v).toFixed(3), leg: +(hero.pelvis.position.y).toFixed(3) }; }
  return { IV, setSize, setQuality, prewarm, get Q() { return Q; }, render, project, heading, cam, aimRay, get camFP() { return camFP; }, portrait, mapShot, buildHi, setHero: ensureHero, heroDims, pourTea, talkNpc, ringBell, renderer, scene, camera, U, fx, npcs, get pr() { return pr; }, get hiLeft() { return IV.pending(); } };
}
