// 📦 نطّة — رسم أغراض «عقد اليوم» بأماكنها: كل طريقة إلها شكل (عش، خلية، صندوق، تلّة حفر، صدفة، شجيرة، ماي صيد…)
// الأيقونة ما تبين إلا من قريب (35 م) — البحث عليك. والنادر يلمع، والأسطوري لمعته تنشاف من بعيد (120 م).
import { Group, Mesh, Sprite, SpriteMaterial, MeshLambertMaterial, MeshBasicMaterial, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, ConeGeometry, AdditiveBlending, DoubleSide } from 'three';
import { TAU, paint, tf, merge, canvasTex } from '../lib3d.js';
import { byId, TIERS } from './orders.js';

const FONT = '-apple-system, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';

export function createOrdersView({ scene, sim }) {
  const S = sim.S, root = new Group(); root.name = 'orders'; scene.add(root);
  const mat = new MeshLambertMaterial({ vertexColors: true });
  // أشكال كل طريقة (مدموجة ومصبوغة)
  const PROPS = {
    pick: () => merge([tf(paint(new SphereGeometry(0.28, 10, 8), '#8B5A2B'), 0, 0.16, 0, 0, 0, 0, 1.3, 0.6, 1), tf(paint(new BoxGeometry(0.5, 0.06, 0.32), '#C9A86A'), 0, 0.03, 0)]),
    cut: () => merge([tf(paint(new SphereGeometry(0.55, 10, 8), '#3E8E41'), 0, 0.45, 0, 0, 0, 0, 1.2, 0.85, 1.2), ...[0, 1, 2, 3, 4].map((k) => tf(paint(new SphereGeometry(0.09, 6, 5), '#F4D35E'), Math.cos(k * 1.3) * 0.5, 0.55 + (k % 2) * 0.2, Math.sin(k * 1.3) * 0.5))]),
    dig: () => merge([tf(paint(new SphereGeometry(0.7, 12, 6, 0, TAU, 0, Math.PI / 2), '#7A5230'), 0, 0, 0, 0, 0, 0, 1, 0.45, 1), tf(paint(new CylinderGeometry(0.03, 0.03, 1.1, 5), '#6B4A2B'), 0.35, 0.5, 0.1, 0, 0, 0.35), tf(paint(new BoxGeometry(0.28, 0.2, 0.04), '#9AA5B1'), 0.52, 0.02, 0.1, 0, 0, 0.35)]),
    shore: () => merge([tf(paint(new SphereGeometry(0.32, 12, 8, 0, TAU, 0, Math.PI / 2), '#F2C9A0'), 0, 0, 0, 0, 0, 0, 1, 0.5, 1.2), tf(paint(new TorusGeometry(0.31, 0.03, 5, 16), '#E0A878'), 0, 0.02, 0, Math.PI / 2)]),
    nest: () => merge([tf(paint(new TorusGeometry(0.42, 0.16, 7, 14), '#6B4A2B'), 0, 0.14, 0, Math.PI / 2), tf(paint(new CylinderGeometry(0.4, 0.3, 0.12, 12), '#5A3E22'), 0, 0.06, 0), tf(paint(new SphereGeometry(0.13, 8, 6), '#F6EBD9'), 0.06, 0.2, 0, 0, 0, 0, 1, 1.3, 1), tf(paint(new SphereGeometry(0.12, 8, 6), '#EDE0C8'), -0.12, 0.19, 0.08, 0, 0, 0, 1, 1.3, 1)]),
    hive: () => merge([tf(paint(new CylinderGeometry(0.05, 0.05, 0.9, 5), '#6B4A2B'), 0, 0.45, 0), tf(paint(new BoxGeometry(0.7, 0.06, 0.7), '#8A5A32'), 0, 0.92, 0), ...[0, 1, 2, 3].map((k) => tf(paint(new CylinderGeometry(0.42 - k * 0.09, 0.45 - k * 0.09, 0.18, 14), k % 2 ? '#D9A441' : '#C98E2E'), 0, 1.04 + k * 0.17, 0))]),
    chest: () => merge([tf(paint(new BoxGeometry(0.9, 0.5, 0.6), '#7A4B26'), 0, 0.25, 0), tf(paint(new CylinderGeometry(0.3, 0.3, 0.9, 10, 1, false, 0, Math.PI), '#8A5A32'), 0, 0.5, 0, 0, 0, Math.PI / 2), tf(paint(new BoxGeometry(0.94, 0.08, 0.64), '#C9A227'), 0, 0.42, 0), tf(paint(new BoxGeometry(0.12, 0.16, 0.05), '#E9C46A'), 0, 0.45, 0.32)]),
    fish: () => merge([tf(paint(new CylinderGeometry(0.05, 0.06, 1.4, 6), '#8A5A32'), 0, 0.7, 0), tf(paint(new ConeGeometry(0.18, 0.3, 4), '#E63946'), 0, 1.5, 0, Math.PI), tf(paint(new TorusGeometry(0.6, 0.04, 5, 20), '#BFE9FF'), 0, 0.05, 0, Math.PI / 2), tf(paint(new TorusGeometry(1.0, 0.03, 5, 24), '#BFE9FF'), 0, 0.04, 0, Math.PI / 2)]),
  };
  const geo = {}; for (const k in PROPS) geo[k] = PROPS[k]();
  const iconTex = {}, iconMat = (o) => iconTex[o.id] || (iconTex[o.id] = new SpriteMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(64, 60, 50, 0, TAU); g.fill(); g.strokeStyle = TIERS[o.tier].color; g.lineWidth = 8; g.stroke(); g.font = `64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.icon, 64, 64); }), depthTest: true, transparent: true }));
  const glowMats = TIERS.map((t) => new SpriteMaterial({ map: canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, t.color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  let built = null; const objs = [];
  function build() {
    for (const o of objs) root.remove(o.g); objs.length = 0;
    const C = S.contract; built = C; if (!C) return;
    C.items.forEach((it, i) => {
      const o = byId[it.order], g = new Group(); g.position.set(it.x, it.y, it.z); g.rotation.y = (i * 2.399) % TAU;
      const m = new Mesh(geo[it.how] || geo.pick, mat); m.castShadow = true; g.add(m);
      const ic = new Sprite(iconMat(o)); ic.scale.setScalar(1.1); ic.position.y = it.how === 'hive' ? 2.3 : it.how === 'fish' ? 2.2 : 1.6; g.add(ic);
      const gl = new Sprite(glowMats[it.tier]); gl.position.y = ic.position.y; g.add(gl);
      g.visible = false; root.add(g); objs.push({ g, it, ic, gl, i });
    });
  }
  function update(t, dt, cam) {
    if (built !== S.contract) build();
    if (!built) return;
    const off = built.delivered;
    for (const o of objs) {
      const it = o.it, d = Math.hypot(it.x - cam.x, it.z - cam.z), need = built.got[it.order] < built.c.orders.find((q) => q.id === it.order).need;
      const glowR = [0, 45, 70, 120][it.tier] * (S.match && S.match.X && S.match.X.night ? (it.tier === 3 ? 2 : 1.4) : 1); // بالليل الأسطوري يلمع أوضح
      o.g.visible = !off && !it.taken && need && d < Math.max(260, glowR);
      if (!o.g.visible) continue;
      if (o.g.position.x !== it.x || o.g.position.z !== it.z) o.g.position.set(it.x, it.y, it.z); // 🕊️ طير أبو جاسم نقلها
      o.ic.visible = d < 35; o.ic.position.y = (it.how === 'hive' ? 2.3 : it.how === 'fish' ? 2.2 : 1.6) + Math.sin(t * 2 + o.i) * 0.08;
      const pulse = 0.5 + 0.5 * Math.sin(t * (it.tier >= 3 ? 3.2 : 2.2) + o.i);
      o.gl.visible = it.tier > 0 && d < glowR; o.gl.scale.setScalar((1.2 + it.tier * 0.8) * (0.6 + pulse * 0.6) * (1 + d / 60)); o.gl.material.opacity = 0.55 + pulse * 0.45;
      if (S.chan && S.chan.i === o.i) o.g.rotation.y += dt * 2; // تفتيش
    }
  }
  return { update, root };
}
