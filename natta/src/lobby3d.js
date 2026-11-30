// ☁️ سَما — لوبي ثلاثي الأبعاد: شخصيتك على منصة حجر بحلقة ذهبية، وجزيرة السما تطفو وراك بين الغيوم وقت الغروب.
// تسحب بإصبعك حتى تلف الشخصية؛ تتلفت وتتنفس وحدها. نفس رسّام اللعبة (ما نسوي WebGL ثاني).
import {
  Scene, PerspectiveCamera, Group, Mesh, MeshLambertMaterial, MeshPhongMaterial, MeshBasicMaterial, CylinderGeometry, SphereGeometry, ConeGeometry, TorusGeometry,
  RingGeometry, PlaneGeometry, DodecahedronGeometry, HemisphereLight, DirectionalLight, AmbientLight, Color, Fog, CanvasTexture, SRGBColorSpace, AdditiveBlending, DoubleSide,
  Points, BufferGeometry, BufferAttribute, PointsMaterial,
} from 'three';
import { makeHuman, OUTFITS, paint, tf, merge, rng, fbm } from './lib3d.js';
import { createHeroAnimator } from './world/heroAnim.js';

const TAU = Math.PI * 2;
function gradTex(stops, w = 4, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, h);
  for (const [p, col] of stops) gr.addColorStop(p, col); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,236,180,1)'); gr.addColorStop(0.3, 'rgba(255,200,110,.55)'); gr.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

/** جزيرة السما الصغيرة (من بعيد): صخرة مقلوبة، عشب فوك، خيمة أبو جاسم ونخلتين وشلال */
function skyIsland() {
  const g = new Group(), r = rng(7);
  const rock = paint(new ConeGeometry(1, 1.6, 9, 4), (c, x, y) => c.set(y > 0.55 ? '#8C6A4A' : y > 0 ? '#6E5038' : '#4F3A2A'));
  const pos = rock.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < 0.7) { pos.setX(i, pos.getX(i) * (0.85 + r() * 0.3)); pos.setZ(i, pos.getZ(i) * (0.85 + r() * 0.3)); } }
  rock.computeVertexNormals(); rock.rotateX(Math.PI);
  const lam = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const rk = new Mesh(rock, lam); rk.position.y = -0.8; g.add(rk);
  const top = new Mesh(paint(new CylinderGeometry(1.02, 0.98, 0.16, 12), '#7BB04A'), lam); g.add(top);
  const tent = new Mesh(merge([paint(tf(new ConeGeometry(0.28, 0.32, 4), 0.25, 0.24, -0.1, 0, Math.PI / 4), '#E9C46A'), paint(tf(new ConeGeometry(0.2, 0.26, 4), -0.2, 0.21, 0.3, 0, Math.PI / 4), '#E76F51')]), lam); g.add(tent);
  for (const [x, z, h] of [[-0.45, -0.35, 0.55], [0.55, 0.4, 0.45]]) { g.add(new Mesh(paint(tf(new CylinderGeometry(0.025, 0.035, h, 5), x, h / 2 + 0.08, z), '#8B6B4A'), lam)); g.add(new Mesh(paint(tf(new SphereGeometry(0.17, 6, 4), x, h + 0.1, z, 0, 0, 0, 1.4, 0.45, 1.4), '#3E8E41'), lam)); }
  const fall = new Mesh(new PlaneGeometry(0.12, 1.6), new MeshBasicMaterial({ color: '#CFEFFF', transparent: true, opacity: 0.55, side: DoubleSide })); fall.position.set(0.98, -0.75, 0); fall.rotation.y = Math.PI / 2; g.add(fall);
  return g;
}
function cloud(seed, col = '#FFFFFF') {
  const r = rng(seed), parts = [];
  for (let i = 0; i < 7; i++) { const s = 0.6 + r() * 0.8; parts.push(paint(tf(new DodecahedronGeometry(1, 3), (r() - 0.5) * 4, (r() - 0.3) * 0.7, (r() - 0.5) * 1.6, 0, 0, 0, s * 1.3, s, s), col)); }
  return new Mesh(merge(parts), new MeshLambertMaterial({ vertexColors: true, emissive: '#6E5A80', emissiveIntensity: 0.35 }));
}

export function createLobby(renderer) {
  const scene = new Scene();
  scene.background = gradTex([[0, '#1B2350'], [0.35, '#5A4C8C'], [0.62, '#E58A62'], [0.78, '#F7C27A'], [1, '#F9DDA6']]);
  scene.fog = new Fog('#E9A77A', 30, 120);
  const cam = new PerspectiveCamera(32, 1, 0.1, 400);
  // إضاءة الغروب: شمس ذهبية من اليمين، وضو سما بنفسجي، وحافة ضوء من ورا
  scene.add(new HemisphereLight('#EAF0FF', '#6A5A7A', 1.25));
  const sun = new DirectionalLight('#FFE2C0', 2.1); sun.position.set(6, 7, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 30 }); sun.shadow.bias = -0.0008; scene.add(sun);
  const rim = new DirectionalLight('#B8CBFF', 1.6); rim.position.set(-5, 4, -6); scene.add(rim);
  scene.add(new AmbientLight('#FFFFFF', 0.15));

  // 🗿 المنصة: حجر سداسي + حلقة ذهبية مضوية + توهج على الأرض
  const pod = new Group(); scene.add(pod);
  const stone = new Mesh(new CylinderGeometry(1.15, 1.32, 0.42, 8), new MeshPhongMaterial({ color: '#3A3352', shininess: 30, flatShading: true }));
  stone.position.y = -0.21; stone.receiveShadow = true; pod.add(stone);
  const ring = new Mesh(new TorusGeometry(1.17, 0.035, 8, 64), new MeshBasicMaterial({ color: '#FFD36B' })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.005; pod.add(ring);
  const ring2 = new Mesh(new TorusGeometry(1.33, 0.02, 6, 64), new MeshBasicMaterial({ color: '#FFB347' })); ring2.rotation.x = Math.PI / 2; ring2.position.y = -0.4; pod.add(ring2);
  const glow = new Mesh(new PlaneGeometry(5, 5), new MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.55 })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.01; pod.add(glow);
  const top = new Mesh(new CylinderGeometry(1.12, 1.12, 0.02, 8), new MeshPhongMaterial({ color: '#4B4370', shininess: 60 })); top.position.y = -0.005; top.receiveShadow = true; pod.add(top);

  // ☁️ بحر الغيم تحت، وجزيرة السما وراك، وجبل الجزيرة بعيد
  const sea = new Group(); scene.add(sea);
  for (let i = 0; i < 30; i++) { const c = cloud(100 + i, i % 3 ? '#FFFFFF' : '#FFE6EA'), a = (i / 30) * TAU, d = 10 + (i % 5) * 6; c.position.set(Math.cos(a) * d, -3.4 - (i % 4) * 0.6, Math.sin(a) * d - 8); c.scale.setScalar(1.1 + (i % 3) * 0.5); sea.add(c); }
  const isl = skyIsland(); isl.scale.setScalar(4.2); isl.position.set(-11, 5.5, -30); scene.add(isl);
  const isl2 = skyIsland(); isl2.scale.setScalar(1.6); isl2.position.set(12, 7.5, -38); isl2.rotation.y = 2; scene.add(isl2);
  const mtn = new Mesh(merge([paint(tf(new SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI / 2), 20, -2, -78, 0, 0, 0, 26, 13, 14), '#6E6496'), paint(tf(new SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2), 46, -2, -70, 0, 0, 0, 18, 8, 12), '#857AA8'), paint(tf(new SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2), -32, -2, -80, 0, 0, 0, 24, 9, 12), '#857AA8')]), new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  scene.add(mtn);
  const sunDisc = new Mesh(new PlaneGeometry(26, 26), new MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false })); sunDisc.position.set(22, 4, -80); scene.add(sunDisc);
  // ✨ ذرّات ذهبية تطفو حوالين المنصة
  const N = 70, pp = new Float32Array(N * 3), pr = rng(9); for (let i = 0; i < N; i++) { const a = pr() * TAU, d = 1.4 + pr() * 2.4; pp[i * 3] = Math.cos(a) * d; pp[i * 3 + 1] = pr() * 2.6; pp[i * 3 + 2] = Math.sin(a) * d; }
  const pg = new BufferGeometry(); pg.setAttribute('position', new BufferAttribute(pp, 3));
  const motes = new Points(pg, new PointsMaterial({ color: '#FFE3A1', size: 0.05, transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending })); scene.add(motes);

  // 🧍 الشخصية
  let hero = null, skinId = null; const anim = createHeroAnimator(); const E = { mode: 'walk', speed: 0, face: 0, air: false, swim: false, faintT: 0 };
  function setSkin(id) {
    if (id === skinId && hero) return; skinId = id;
    if (hero) scene.remove(hero.root);
    hero = makeHuman({ id: OUTFITS[id] ? id : 'green', body: id === 'fire' ? 'fire' : '' }); hero.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    if (hero.chute) hero.chute.visible = false; scene.add(hero.root); anim.reset(); hero.turn = yaw;
  }
  let yaw = -0.35, yawV = 0, dragging = false, W = 1, H = 1, land = false;
  function resize(w, h) { W = w; H = h; land = w > h; cam.aspect = w / h; cam.updateProjectionMatrix(); place(); }
  function place() {
    // بالعرضي: الشخصية بيسار-النص (القائمة يمين)؛ بالطولي: بالنص
    if (land) { cam.fov = 30; cam.position.set(0.25, 1.25, 5.1); cam.lookAt(0.25, 0.98, 0); }
    else { cam.fov = 36; cam.position.set(0, 1.3, 6.2); cam.lookAt(0, 0.86, 0); }
    cam.updateProjectionMatrix();
  }
  function rotate(dx) { yaw += dx * 0.012; yawV = dx * 0.012 * 30; }
  function render(t, dt) {
    if (!hero) setSkin('green');
    if (!dragging) { yawV *= Math.pow(0.04, dt); yaw += yawV * dt; yaw += Math.sin(t * 0.25) * 0.0008; }
    E.face = Math.PI / 2 - yaw;
    anim.update(hero, E, {}, t, dt, null);
    hero.root.position.set(0, Math.sin(t * 1.4) * 0.005, 0); hero.root.rotation.set(0, yaw, 0);
    ring.material.color.setHSL(0.11, 1, 0.68 + Math.sin(t * 2) * 0.06); glow.material.opacity = 0.45 + Math.sin(t * 2) * 0.1;
    sea.rotation.y = t * 0.006; isl.position.y = 5.5 + Math.sin(t * 0.5) * 0.35; isl.rotation.y = t * 0.03; isl2.position.y = 7.5 + Math.sin(t * 0.6 + 1) * 0.25;
    motes.rotation.y = t * 0.08; const a = pg.attributes.position; for (let i = 0; i < N; i++) { let y = a.getY(i) + dt * 0.12; if (y > 2.8) y = 0; a.setY(i, y); } a.needsUpdate = true;
    const sh = renderer.shadowMap.enabled; renderer.setRenderTarget(null); renderer.render(scene, cam);
    return sh;
  }
  return { scene, cam, setSkin, resize, rotate, render, set dragging(v) { dragging = v; }, get yaw() { return yaw; } };
}
