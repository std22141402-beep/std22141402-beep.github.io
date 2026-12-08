// ⚔️ نطّة — رسم «سباق أبو جاسم»: اللاعبين الآليين (قريب: إنسان كامل بحركته، وسط: شكل بسيط، والزملاء علامة فوك راسهم)،
// المظلات، الأكياس الطايحة، صناديق الأدوات، جدار العجاجة، بسطات الطلب الخاص، الدخان، الفخاخ، والعلامات.
import {
  Group, Mesh, InstancedMesh, Object3D, Color, Sprite, SpriteMaterial, MeshLambertMaterial, MeshBasicMaterial, CylinderGeometry, SphereGeometry, BoxGeometry, ConeGeometry,
  CapsuleGeometry, DoubleSide, AdditiveBlending, Vector3, Quaternion,
} from 'three';
import { TAU, clamp, lerp, damp, dampAngle, paint, tf, merge, canvasTex, makeHuman, OUTFITS } from '../lib3d.js';
import { createHeroAnimator } from './heroAnim.js';
import { byId as ORD, TIERS } from './orders.js';
import { TOOLS } from './match.js';
import { makeBuggy } from './buggyModel.js';
import { BUGGY } from './vehicle.js';
import { makeGun, makeVehicle, wreckGeo, wreckMat, MUZZLE } from './kitModels.js';
import { GUNS, VEH } from './combat.js';

const FONT = '-apple-system, "Geeza Pro", "SF Arabic", "Apple Color Emoji", sans-serif';
const NEAR_N = 10, NEAR_R = 60, MID_R = 320;

export function createMatchView({ scene, G, sim }) {
  const S = sim.S, root = new Group(); root.name = 'match'; scene.add(root); root.visible = false;
  const o3 = new Object3D(), col = new Color();
  // ---------------- قريب: إنسان كامل بحركته (مجمّع)
  const near = [];
  for (let k = 0; k < NEAR_N; k++) near.push({ hm: null, skin: null, anim: createHeroAnimator(), e: { mode: 'walk', speed: 0, vx: 0, vz: 0, vy: 0, air: false, face: 0, swim: false, hopPh: 0, stun: 0, landT: 0 }, p: null, canopy: null, turn: 0 });
  const canopyGeo = merge([paint(new SphereGeometry(2.6, 14, 6, 0, TAU, 0, Math.PI * 0.42), (c, x, y, z) => c.set(Math.floor((Math.atan2(z, x) + Math.PI) / (TAU / 8)) % 2 ? '#F4D35E' : '#E63946')), ...[0, 1, 2, 3].map((k) => { const a = (k / 4) * TAU + 0.4; return tf(paint(new CylinderGeometry(0.01, 0.01, 2.6, 3), '#333333'), Math.cos(a) * 0.9, 1.2, Math.sin(a) * 0.9, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); })]);
  const canopyMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const Sstub = { vq: {}, car: {} };
  function slotModel(sl, skin) {
    if (sl.skin === skin) return;
    if (sl.hm) root.remove(sl.hm.root);
    sl.hm = makeHuman({ id: skin, body: 'human' }); sl.skin = skin; sl.anim.reset(); root.add(sl.hm.root);
    sl.hm.root.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    sl.guns = {}; for (const id of Object.keys(GUNS)) { const g = makeGun(id); g.visible = false; g.position.set(-0.11, id === 'pistol' ? 0.3 : 0.24, id === 'pistol' ? 0.36 : 0.2); sl.hm.spine.add(g); sl.guns[id] = g; } // 🔫
    if (!sl.canopy) { sl.canopy = new Mesh(canopyGeo, canopyMat); root.add(sl.canopy); }
  }
  // ---------------- وسط: شكل بسيط (بدلة + راس) بلون اللبس
  const midGeo = merge([tf(paint(new CapsuleGeometry(0.24, 0.9, 3, 8), '#FFFFFF'), 0, 0.95, 0), tf(paint(new SphereGeometry(0.15, 8, 6), '#D49C70'), 0, 1.62, 0)]);
  const mid = new InstancedMesh(midGeo, new MeshLambertMaterial({ vertexColors: true }), 100); mid.count = 0; mid.frustumCulled = false; mid.castShadow = true; root.add(mid);
  const midChute = new InstancedMesh(canopyGeo, canopyMat, 100); midChute.count = 0; midChute.frustumCulled = false; root.add(midChute);
  // ---------------- علامات: الزملاء (ماسة بلون الفريق + اسم)، وأكياس، وصناديق
  const labelMat = {}; const label = (txt, color) => labelMat[txt + color] || (labelMat[txt + color] = new SpriteMaterial({ map: canvasTex(256, 96, (g) => { g.font = `bold 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(txt, 128, 62); g.fillStyle = '#fff'; g.fillText(txt, 128, 62); g.fillStyle = color; g.beginPath(); g.moveTo(128, 30); g.lineTo(142, 14); g.lineTo(128, 0); g.lineTo(114, 14); g.closePath(); g.fill(); }), depthTest: false, transparent: true }));
  const mates = []; for (let k = 0; k < 3; k++) { const s = new Sprite(); s.scale.set(2.6, 0.98, 1); s.renderOrder = 10; s.visible = false; root.add(s); mates.push(s); }
  const sackGeo = merge([tf(paint(new SphereGeometry(0.4, 10, 8), '#8B5A2B'), 0, 0.32, 0, 0, 0, 0, 1, 0.85, 1), tf(paint(new CylinderGeometry(0.1, 0.16, 0.16, 8), '#6B4528'), 0, 0.72, 0), tf(paint(new CylinderGeometry(0.12, 0.12, 0.04, 8), '#C9A227'), 0, 0.66, 0)]);
  const bagMeshes = []; const bagMat = new MeshLambertMaterial({ vertexColors: true });
  const glowMat = new SpriteMaterial({ map: canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,200,60,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  const crateGeo = merge([paint(tf(new BoxGeometry(0.9, 0.6, 0.6), 0, 0.3, 0), '#7A4B26'), paint(tf(new BoxGeometry(0.94, 0.08, 0.64), 0, 0.62, 0), '#E63946'), paint(tf(new BoxGeometry(0.18, 0.1, 0.66), 0, 0.5, 0), '#C9A227')]);
  const crates = new InstancedMesh(crateGeo, new MeshLambertMaterial({ vertexColors: true }), 120); crates.count = 0; crates.frustumCulled = false; crates.castShadow = true; root.add(crates);
  const iconMat = {}; const icon = (txt) => iconMat[txt] || (iconMat[txt] = new SpriteMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(64, 64, 52, 0, TAU); g.fill(); g.font = `62px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 68); }), transparent: true }));
  const iconPool = []; const getIcon = (n) => { while (iconPool.length <= n) { const s = new Sprite(); s.scale.setScalar(0.9); root.add(s); iconPool.push(s); } return iconPool[n]; };
  // ---------------- 🌪️ جدار العجاجة
  const stormMat = new MeshBasicMaterial({ color: '#D9A066', transparent: true, opacity: 0.22, side: DoubleSide, depthWrite: false, fog: false, map: canvasTex(256, 256, (g, w, h) => { for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${150 + Math.random() * 80},${100 + Math.random() * 60},${50 + Math.random() * 40},${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 30, 1 + Math.random() * 3); } }, [16, 2]) });
  const storm = new Mesh(new CylinderGeometry(1, 1, 1, 96, 1, true), stormMat); storm.visible = false; root.add(storm);
  // ---------------- 🎯 بسطات الطلب الخاص + أغراضه
  const stallGeo = merge([paint(tf(new BoxGeometry(2.4, 0.9, 1.2), 0, 0.45, 0), '#8A5A32'), paint(tf(new ConeGeometry(2.1, 1.4, 4), 0, 2.6, 0, 0, Math.PI / 4, 0), '#E63946'), ...[[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]].map(([x, z]) => paint(tf(new CylinderGeometry(0.05, 0.05, 2, 5), x * 1.05, 1.0, z * 0.5), '#5B3F27'))]);
  const stalls = []; for (let k = 0; k < 4; k++) { const g = new Group(); g.add(new Mesh(stallGeo, new MeshLambertMaterial({ vertexColors: true }))); const b = new Mesh(new CylinderGeometry(0.5, 0.9, 1, 8, 1, true), new MeshBasicMaterial({ color: '#FF8C1A', transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false })); b.scale.y = 300; b.position.y = 150; g.add(b); g.visible = false; root.add(g); stalls.push(g); }
  // ---------------- 🌫️ دخان، 🪤 فخاخ
  const smokeMat = new MeshLambertMaterial({ color: '#C8C2B8', transparent: true, opacity: 0.85, depthWrite: false });
  const smokeGeo = new SphereGeometry(1, 10, 8); const smokes = [];
  const trapMesh = new Mesh(merge([paint(new CylinderGeometry(0.45, 0.45, 0.06, 12), '#5A5A5A'), ...[0, 1, 2, 3, 4, 5].map((k) => paint(tf(new ConeGeometry(0.05, 0.18, 4), Math.cos(k) * 0.35, 0.1, Math.sin(k) * 0.35), '#9AA5B1'))]), new MeshLambertMaterial({ vertexColors: true }));
  const traps = [];
  const eyeCols = [];
  const lanterns = [], lanMat = new SpriteMaterial({ map: canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,190,90,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false });

  // ---------------- 🛻 مركبات الجولة: القريبة موديل كامل (البجي/البيكب/الستوتة/المشحوف/الزورق)، والبعيدة شكل بسيط، والمحترگة حطام
  const CARN = 6, carPool = []; for (let k = 0; k < CARN; k++) { const bg = makeBuggy(); bg.root.visible = false; root.add(bg.root); carPool.push({ bg, fake: { wheels: [0, 1, 2, 3].map(() => ({ d: 0.17, spin: 0 })), steer: 0, roll: 0, pitch: 0, brake: 0, hand: false, engine: false, vx: 0, vz: 0, vf: 0, door: 0 } }); }
  const vPool = { pickup: [], tuk: [], mash: [], boat: [] }; const getV = (kind, k) => { const L = vPool[kind]; while (L.length <= k) { const v = makeVehicle(kind, L.length); v.root.visible = false; root.add(v.root); L.push(v); } return L[k]; };
  const farCar = new InstancedMesh(merge([paint(tf(new BoxGeometry(3.4, 1.0, 1.8), 0, 0.9, 0), '#FFFFFF'), paint(tf(new BoxGeometry(1.3, 0.8, 1.6), 0.3, 1.7, 0), '#5A5F66')]), new MeshLambertMaterial({ vertexColors: true }), 60); farCar.count = 0; farCar.frustumCulled = false; root.add(farCar);
  const wrecks = new InstancedMesh(wreckGeo, wreckMat, 50); wrecks.count = 0; wrecks.frustumCulled = false; wrecks.castShadow = true; root.add(wrecks);
  const FAR_COL = { buggy: '#FF7A1A', pickup: '#D8D2C4', tuk: '#F2C230', mash: '#2B1E15', boat: '#F2F2EE' };
  function drawCars(X, cam, t, dt) {
    const list = X.cars.filter((c) => !c.linked).map((c) => [Math.hypot(c.x - cam.x, c.z - cam.z), c]).filter(([d]) => d < 900).sort((a, b) => a[0] - b[0]);
    let k = 0, nf = 0, nw = 0; const used = { pickup: 0, tuk: 0, mash: 0, boat: 0 };
    for (const [d, c] of list) {
      if (c.dead) { o3.position.set(c.x, c.gy, c.z); o3.rotation.set(0, -c.yaw, 0); o3.scale.set(VEH[c.kind].L / 3.8, 1, VEH[c.kind].W / 1.7); o3.updateMatrix(); wrecks.setMatrixAt(nw++, o3.matrix); if (d < 260 && t - (c.smT || 0) > 0.25) { c.smT = t; puff(c.x + (Math.random() - 0.5), c.gy + 1.4, c.z + (Math.random() - 0.5), 'smoke'); } continue; }
      if (c.burnT > 0 && d < 300 && t - (c.smT || 0) > 0.08) { c.smT = t; puff(c.x + (Math.random() - 0.5) * 1.5, c.gy + 1.1, c.z + (Math.random() - 0.5) * 1.5, Math.random() < 0.6 ? 'fire' : 'smoke'); }
      if (c.kind !== 'buggy' && d < 260) { const v = getV(c.kind, used[c.kind]++); v.root.visible = true; const wet = VEH[c.kind].water;
        const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), L2 = VEH[c.kind].L * 0.4, hF = wet ? c.gy : G.H(c.x + cs * L2, c.z + sn * L2), hB = wet ? c.gy : G.H(c.x - cs * L2, c.z - sn * L2);
        v.update({ x: c.x, y: wet ? c.gy - 0.05 : (hF + hB) / 2, z: c.z, yaw: c.yaw, pitch: wet ? 0 : Math.atan((hF - hB) / (2 * L2)), roll: 0, v: c.v }, t, dt); continue; }
      if (c.kind === 'buggy' && d < 220 && k < CARN) { const P2 = carPool[k++], f = P2.fake, B = BUGGY, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
        const hF = G.H(c.x + cs * 1.3, c.z + sn * 1.3), hB = G.H(c.x - cs * 1.3, c.z - sn * 1.3), hL = G.H(c.x - sn * 0.8, c.z + cs * 0.8), hR = G.H(c.x + sn * 0.8, c.z - cs * 0.8);
        Object.assign(f, { x: c.x, z: c.z, y: (hF + hB) / 2 + B.rideY, yaw: c.yaw, pitch: Math.atan((hF - hB) / 2.6), roll: Math.atan((hL - hR) / 1.6), engine: c.driver >= 0, vx: Math.cos(c.yaw) * c.v, vz: Math.sin(c.yaw) * c.v });
        for (const w of f.wheels) w.spin += (c.v / 0.36) * dt;
        P2.bg.root.visible = true; P2.bg.update(f, t, dt); continue; }
      o3.position.set(c.x, c.gy, c.z); o3.rotation.set(0, -c.yaw, 0); o3.scale.set(VEH[c.kind].L / 3.4, VEH[c.kind].water ? 0.45 : 1, VEH[c.kind].W / 1.8); o3.updateMatrix(); farCar.setMatrixAt(nf, o3.matrix); farCar.setColorAt(nf, col.set(FAR_COL[c.kind])); nf++;
    }
    for (; k < CARN; k++) carPool[k].bg.root.visible = false;
    for (const kind in vPool) vPool[kind].forEach((v, i) => { if (i >= used[kind]) v.root.visible = false; });
    farCar.count = nf; farCar.instanceMatrix.needsUpdate = true; if (farCar.instanceColor) farCar.instanceColor.needsUpdate = true;
    wrecks.count = nw; wrecks.instanceMatrix.needsUpdate = true;
  }
  // ---------------- 🔫 أثر الطلقات (خط مضوي)، ضوء الفوّهة، ونقاط الإصابة (غبار، خشب، قصب، دم، شرار، ماي، انفجار)
  const _mz = new Vector3(), _q = new Quaternion(), _z = new Vector3(0, 0, 1), _v = new Vector3();
  const tracers = new InstancedMesh(new BoxGeometry(0.035, 0.035, 1), new MeshBasicMaterial({ color: '#FFE7A0', transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, fog: false }), 160); tracers.count = 0; tracers.frustumCulled = false; root.add(tracers);
  function drawShots(X, cam) {
    let n = 0;
    for (const b of X.shots) { if (n >= 160) break; if (Math.abs(b.x - cam.x) + Math.abs(b.z - cam.z) > 700) continue; const sp = Math.hypot(b.vx, b.vy, b.vz), L = Math.min(sp * 0.022, Math.hypot(b.x - b.x0, b.y - b.y0, b.z - b.z0) - 1.2); if (L < 0.5) continue;
      _v.set(b.vx / sp, b.vy / sp, b.vz / sp); _q.setFromUnitVectors(_z, _v); o3.position.set(b.x - _v.x * L * 0.5, b.y - _v.y * L * 0.5, b.z - _v.z * L * 0.5); o3.quaternion.copy(_q); o3.scale.set(1 + L * 0.02, 1 + L * 0.02, L); o3.updateMatrix(); tracers.setMatrixAt(n++, o3.matrix); }
    o3.rotation.set(0, 0, 0); tracers.count = n; tracers.instanceMatrix.needsUpdate = true;
  }
  const puffTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const PUFF = { dust: ['#B9A27E', 0.35, 0.5, false], wood: ['#8A6A44', 0.3, 0.45, false], reed: ['#C9B77A', 0.3, 0.55, false], blood: ['#B3121B', 0.28, 0.35, false], spark: ['#FFE08A', 0.14, 0.25, true], splash: ['#DDEEFF', 0.45, 0.7, false], beam: ['#FFF3B0', 0.3, 0.5, true], smoke: ['#3A3634', 1.6, 2.6, false], fire: ['#FF8A1E', 0.9, 1.6, true], boom: ['#FFB347', 1.0, 4.5, true], flash: ['#FFE6A0', 0.06, 0.32, true] };
  const puffs = []; let puffI = 0;
  function puff(x, y, z, kind) {
    let s = puffs[puffI]; if (!s) { s = new Sprite(new SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, fog: true })); root.add(s); puffs[puffI] = s; }
    puffI = (puffI + 1) % 90; const [c, life, size, add] = PUFF[kind] || PUFF.dust; s.material.color.set(c); s.material.blending = add ? AdditiveBlending : 1; s.visible = true; s.position.set(x, y, z); s.userData = { t: 0, life, size, vy: kind === 'smoke' ? 1.6 : kind === 'fire' ? 2.2 : kind === 'blood' ? -0.6 : 0.4 }; s.scale.setScalar(size * 0.3);
  }
  const flash = (x, y, z) => puff(x, y, z, 'flash');
  let fxSeen = 0;
  function drawFx(X, cam, dt) {
    for (const f of X.fx) { if (f.t <= fxSeen) continue; if (Math.abs(f.x - cam.x) + Math.abs(f.z - cam.z) > 420) continue; puff(f.x, f.y, f.z, f.k); if (f.k === 'boom') { for (let i = 0; i < 6; i++) puff(f.x + (Math.random() - 0.5) * 3, f.y + Math.random() * 2, f.z + (Math.random() - 0.5) * 3, i < 3 ? 'fire' : 'smoke'); } }
    if (X.fx.length) fxSeen = X.fx[X.fx.length - 1].t;
    // ضوء فوّهتك إنت
    for (const s of puffs) { if (!s || !s.visible) continue; const u = s.userData; u.t += dt; const k = u.t / u.life; if (k >= 1) { s.visible = false; continue; } s.scale.setScalar(u.size * (0.3 + k * 0.9)); s.material.opacity = (1 - k) * (u.size > 2 ? 0.9 : 0.85); s.position.y += u.vy * dt; }
  }
  // ---------------- 🪨 غطاء السفوح جنب طريق القمة (دائماً ظاهر)
  { const CG = { rocks: merge([0, 1, 2, 3].map((k) => paint(tf(new SphereGeometry(1, 6, 4), Math.cos(k * 1.7) * 1.1, 0.5 + (k % 2) * 0.4, Math.sin(k * 1.7) * 1.1, k, k * 2, 0, 1.3 - k * 0.15, 0.9, 1.1), (c, x, y) => c.set(y > 0.6 ? '#9A938A' : '#7D766D')))),
      ruin: merge([paint(tf(new BoxGeometry(3.4, 1.6, 0.6), 0, 0.8, 0), '#B8A88A'), paint(tf(new BoxGeometry(1.2, 2.4, 0.6), -1.6, 1.2, 0), '#A89878'), paint(tf(new BoxGeometry(0.6, 0.9, 2.2), 1.5, 0.45, 0.9), '#B8A88A')]),
      bush: merge([0, 1, 2].map((k) => paint(tf(new SphereGeometry(1.1, 7, 5), Math.cos(k * 2.1) * 0.9, 0.7, Math.sin(k * 2.1) * 0.9, 0, 0, 0, 1, 0.8, 1), '#4E7A34'))) };
    const mat = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
    for (const kind of Object.keys(CG)) { const list = (G.cover || []).filter((c) => c.kind === kind); if (!list.length) continue; const im = new InstancedMesh(CG[kind], mat, list.length); list.forEach((c, k) => { o3.position.set(c.x, c.y - 0.2, c.z); o3.rotation.set(0, c.rot, 0); o3.scale.setScalar(c.s); o3.updateMatrix(); im.setMatrixAt(k, o3.matrix); }); im.castShadow = true; im.receiveShadow = true; scene.add(im); } }
  function update(t, dt, cam) {
    const X = S.match && S.match.X; root.visible = !!X;
    if (!X) return;
    const P = X.P, cx = cam.x, cz = cam.z;
    drawCars(X, cam, t, dt); drawShots(X, cam); drawFx(X, cam, dt);
    // من القريب للبعيد
    const vis = [];
    for (const p of P) { if (!p.bot) continue; const d = Math.hypot(p.x - cx, p.z - cz); if (d < MID_R && Math.abs(p.y - cam.y) < 400) vis.push([d, p]); }
    vis.sort((a, b) => a[0] - b[0]);
    const nearSet = new Set(); for (let k = 0; k < vis.length && nearSet.size < NEAR_N; k++) if (vis[k][0] < NEAR_R) nearSet.add(vis[k][1]);
    // أماكن ثابتة: البوت اللي چان بخانة يبقى بيها
    for (const sl of near) if (sl.p && !nearSet.has(sl.p)) sl.p = null;
    for (const p of nearSet) if (!near.some((sl) => sl.p === p)) { const sl = near.find((q) => !q.p); if (sl) { sl.p = p; slotModel(sl, p.skin); sl.anim.reset(); sl.turn = Math.PI / 2 - p.face; } }
    for (const sl of near) {
      const vis1 = !!sl.p; if (sl.hm) sl.hm.root.visible = vis1; if (sl.canopy) sl.canopy.visible = false; if (!vis1) continue;
      const p = sl.p, e = sl.e;
      const sit = p.mode === 'drive' || p.mode === 'ride';
      e.mode = p.mode === 'fall' ? 'skyfall' : p.mode === 'glide' ? 'glide' : p.mode === 'sky' || p.mode === 'won' ? 'sky' : p.mode === 'rope' ? 'basket' : p.mode === 'down' ? 'down' : sit ? 'ride' : 'walk';
      e.pose = p.pose || 'stand'; e.sneak = e.pose === 'crouch';
      { const A = p.ai, foe = A && A.foe >= 0 && P[A.foe], g = p.guns && p.mode !== 'down' && p.mode !== 'drive' && p.mode !== 'fall' && p.mode !== 'glide' && !p.swim && (p.mode === 'walk' || p.mode === 'ride' || p.mode === 'rope') ? p.guns[p.cur].id : null; // 🔫
        e.gun = g; e.gunCls = g ? GUNS[g].cls : null; e.aimP = foe ? clamp(Math.atan2(foe.y - p.y, Math.hypot(foe.x - p.x, foe.z - p.z) + 0.1), -0.9, 0.9) : -0.1; e.ads = !!(foe && X.t - p.shotT < 1.5);
        if (sl.guns) for (const id in sl.guns) { const m = sl.guns[id]; m.visible = id === g; if (m.visible) m.rotation.x = -clamp(e.aimP, -1.1, 1.1) - sl.hm.spine.rotation.x; } }
      e.speed = p.speed || 0; e.vx = p.vx || 0; e.vz = p.vz || 0; e.vy = p.vy || 0; e.air = p.mode === 'fall' || p.mode === 'glide'; e.face = p.face; e.swim = !!p.swim; e.chute = p.mode === 'glide' ? 1 : 0; e.skyGlide = p.mode === 'glide';
      e.hopPh = e.speed < 0.25 ? 0 : e.hopPh + (e.speed / clamp(0.62 + e.speed * 0.09, 0.6, 1.45)) * Math.PI * dt; e.run = e.speed > 2.6; e.sprint = e.speed > 5;
      const C = sl.anim.update(sl.hm, e, Sstub, t, dt, null);
      sl.hm.root.position.set(p.x, (sit && p.seatY != null ? p.seatY - 0.2 : p.y) + C.by, p.z);
      sl.turn = dampAngle(sl.turn, Math.PI / 2 - p.face, 10, dt); sl.hm.root.rotation.set(0, sl.turn, 0);
      sl.prone = damp(sl.prone || 0, e.mode === 'down' || (e.mode === 'walk' && e.pose === 'prone') ? 1 : 0, 7, dt);
      if (e.mode === 'skyfall') { sl.hm.root.rotation.order = 'YXZ'; sl.hm.root.rotation.x = 1.25; sl.hm.root.position.y += 0.9; }
      else if (sl.prone > 0.01) { sl.hm.root.rotation.order = 'YXZ'; sl.hm.root.rotation.x = 1.42 * sl.prone; sl.hm.root.position.y += 0.16 * sl.prone; } else sl.hm.root.rotation.order = 'XYZ';
      if (X.t - p.shotT < 0.06 && e.gun && sl.guns) { const gm = sl.guns[e.gun]; gm.updateMatrixWorld(); _mz.set(0, 0.02, MUZZLE[e.gun]).applyMatrix4(gm.matrixWorld); flash(_mz.x, _mz.y, _mz.z); } // ضوء الطلقة
      if (p.mode === 'glide') { sl.canopy.visible = true; sl.canopy.position.set(p.x, p.y + 3.4, p.z); sl.canopy.rotation.y = sl.turn; }
    }
    // الوسط
    let n = 0, nc = 0;
    for (const [d, p] of vis) {
      if (nearSet.has(p) || d < 2) continue;
      const lie = p.mode === 'down' || p.pose === 'prone'; o3.rotation.order = 'YXZ'; o3.position.set(p.x, (p.mode === 'drive' || p.mode === 'ride') && p.seatY != null ? p.seatY - 0.5 : p.y + (lie ? 0.25 : 0), p.z); o3.rotation.set(lie ? Math.PI / 2 : p.mode === 'fall' ? 1.25 : 0, Math.PI / 2 - p.face, 0); o3.scale.set(1, p.pose === 'crouch' ? 0.7 : 1, 1); o3.updateMatrix();
      mid.setMatrixAt(n, o3.matrix); mid.setColorAt(n, col.set((OUTFITS[p.skin] && OUTFITS[p.skin].shirt !== 'rainbow' && OUTFITS[p.skin].shirt) || '#E9C46A')); n++;
      if (p.mode === 'glide') { o3.position.set(p.x, p.y + 3.4, p.z); o3.rotation.set(0, 0, 0); o3.updateMatrix(); midChute.setMatrixAt(nc++, o3.matrix); }
    }
    mid.count = n; mid.instanceMatrix.needsUpdate = true; if (mid.instanceColor) mid.instanceColor.needsUpdate = true;
    midChute.count = nc; midChute.instanceMatrix.needsUpdate = true;
    // الزملاء: علامة فوك الراس بأي مسافة
    let mk = 0; const T0 = X.teams[0];
    for (const i of T0.members) { const p = P[i]; if (!p.bot || mk >= mates.length) continue; const s = mates[mk++]; const ok = p.mode !== 'out'; s.visible = ok; if (!ok) continue; s.material = label(`${p.name}${p.mode === 'down' ? ' 😵' : Object.keys(p.bag).length ? ' 🎒' : ''}`, T0.color); const d = Math.hypot(p.x - cx, p.z - cz); s.position.set(p.x, p.y + 2.3 + d * 0.012, p.z); s.scale.set(2.6 * (1 + d / 90), 0.98 * (1 + d / 90), 1); }
    for (; mk < mates.length; mk++) mates[mk].visible = false;
    // الأكياس الطايحة
    while (bagMeshes.length < X.bags.length) { const g = new Group(); const m = new Mesh(sackGeo, bagMat); m.castShadow = true; g.add(m); const gl = new Sprite(glowMat); gl.position.y = 0.9; g.add(gl); root.add(g); bagMeshes.push(g); }
    let ic = 0;
    bagMeshes.forEach((g, k) => { const b = X.bags[k]; g.visible = !!b; if (!b) return; g.position.set(b.x, b.y, b.z); const legend = Object.keys(b.items).some((id) => ORD[id].tier === 3), d = Math.hypot(b.x - cx, b.z - cz); g.children[1].visible = legend || d < 60; g.children[1].scale.setScalar((legend ? 2.4 : 1.2) * (0.8 + Math.sin(t * 4 + k) * 0.2)); if (d < 30) { const s = getIcon(ic++); s.visible = true; s.material = icon('🎒'); s.position.set(b.x, b.y + 1.6, b.z); } });
    // صناديق الأدوات
    let nC = 0; for (const c of X.crates) { if (c.taken || c.house) continue; const d = Math.hypot(c.x - cx, c.z - cz); if (d > 220) continue; o3.position.set(c.x, c.y, c.z); o3.rotation.set(0, (c.x * 0.37) % TAU, 0); o3.scale.setScalar(1); o3.updateMatrix(); crates.setMatrixAt(nC++, o3.matrix); if (d < 28) { const s = getIcon(ic++); s.visible = true; s.material = icon(TOOLS[c.tool].icon); s.position.set(c.x, c.y + 1.5, c.z); } }
    crates.count = nC; crates.instanceMatrix.needsUpdate = true;
    // أغراض الطلب الخاص
    const SP = X.special;
    stalls.forEach((g, k) => { const hp = SP && SP.helpers[k]; g.visible = !!hp; if (hp) { g.position.set(hp.x, hp.y, hp.z); g.children[1].material.opacity = 0.25 + Math.sin(t * 3) * 0.1; } });
    if (SP) for (const it of SP.items) { if (it.taken) continue; const d = Math.hypot(it.x - cx, it.z - cz); if (d < 120) { const s = getIcon(ic++); s.visible = true; s.material = icon(ORD[SP.id].icon); s.position.set(it.x, it.y + 1.4 + Math.sin(t * 2) * 0.1, it.z); s.scale.setScalar(d < 35 ? 0.9 : 0.9 + d / 40); } }
    // 🏮 الليل: كل لاعب شايل فانوس — يكشفه من بعيد (وإنت هم)
    const lan = []; if (X.night) { for (const [d, p] of vis) if (p.mode !== 'drive' && p.mode !== 'sky' && p.mode !== 'won') lan.push([d, p]); const h0 = S.hero; lan.push([0, { x: h0.x, y: h0.y, z: h0.z, me: true }]); }
    while (lanterns.length < lan.length) { const sp = new Sprite(lanMat); root.add(sp); lanterns.push(sp); }
    lanterns.forEach((sp, k) => { const L = lan[k]; sp.visible = !!L; if (!L) return; const [d, p] = L; sp.position.set(p.x + 0.35, p.y + 1.0, p.z); sp.scale.setScalar((p.me ? 1.4 : 1.6) * (1 + d / 45) * (0.9 + Math.sin(t * 9 + k) * 0.06)); });
    // 🌪️ العجاجة
    const st = X.storm; storm.visible = st.r < 6000; if (storm.visible) { storm.position.set(st.x, G.SEA + 500, st.z); storm.scale.set(st.r, 1400, st.r); stormMat.map.offset.x = (t * 0.004) % 1; }
    // 🌫️ دخان
    while (smokes.length < X.smokes.length * 6) { const m = new Mesh(smokeGeo, smokeMat); root.add(m); smokes.push(m); }
    smokes.forEach((m, k) => { const s = X.smokes[Math.floor(k / 6)]; m.visible = !!s; if (!s) return; const a = k * 1.7, r = 2.5 + (k % 6) * 1.1; m.position.set(s.x + Math.cos(a + t * 0.2) * r, s.y + 1.5 + (k % 3), s.z + Math.sin(a + t * 0.2) * r); m.scale.setScalar(2.6 + Math.sin(t + k) * 0.3); });
    // 📍 علامات الفريق
    let pk = 0; for (const pg of X.pings || []) { if (X.t - pg.t > 15) continue; const s1 = getIcon(ic++); s1.visible = true; s1.material = icon(pg.icon); const d = Math.hypot(pg.x - cx, pg.z - cz); s1.position.set(pg.x, pg.y + 3 + Math.sin(t * 4) * 0.2, pg.z); s1.scale.setScalar(1.2 + d / 30); pk++; }
    for (; ic < iconPool.length; ic++) iconPool[ic].visible = false;
    // 👁️ عين أبو جاسم: الحاملين ينكشفون (عمود أحمر)
    const MK = X.marks || (X.eye && X.eye.marks) || []; // 👁️ العين + (12) حامل الأسطوري الزايد
    while (eyeCols.length < MK.length) { const m = new Mesh(new CylinderGeometry(0.6, 0.6, 1, 8, 1, true), new MeshBasicMaterial({ color: '#FF3B3B', transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false })); root.add(m); eyeCols.push(m); }
    eyeCols.forEach((m, k) => { const mk = MK[k]; m.visible = !!mk && mk.team !== 0; if (!m.visible) return; const q = P[mk.i]; m.position.set(q.x, q.y + 150, q.z); m.scale.set(mk.legend ? 1.6 : 1, 300, mk.legend ? 1.6 : 1); m.material.color.set(mk.legend ? '#FFC300' : '#FF3B3B'); });
    // 🪤 الفخاخ: تشوف فخاخ فريقك، وفخ العدو بس إذا قربت (2.5 م) — تدقيق
    while (traps.length < X.traps.length) { const m = trapMesh.clone(); root.add(m); traps.push(m); }
    const me = P[0]; traps.forEach((m, k) => { const tr = X.traps[k]; m.visible = !!tr && (tr.team === 0 || Math.hypot(tr.x - me.x, tr.z - me.z) < 2.5); if (tr) m.position.set(tr.x, tr.y + 0.03, tr.z); });
  }
  return { update, root, flash };
}
