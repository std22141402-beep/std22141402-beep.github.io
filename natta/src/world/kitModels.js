// 🔫🛻 نطّة — موديلات العدّة: الأسلحة الأربعة (بإيد البطل والآليين)، والمركبات الجديدة (البيكب، الستوتة، المشحوف، الزورق)
// كلها هندسة بسيطة مدموجة بلون لكل رأس (مادة وحدة = رسمة وحدة)، والقدّام +z للسلاح و+x للمركبة (نفس اتجاه yaw).
import { Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, MeshLambertMaterial, MeshPhongMaterial } from 'three';
import { paint, tf, merge } from '../lib3d.js';

const gunMat = new MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: '#2A2A2A' });
const B = (w, h, l, x, y, z, c, rx = 0) => paint(tf(new BoxGeometry(w, h, l), x, y, z, rx), c);
const C = (r, l, x, y, z, c, n = 8) => paint(tf(new CylinderGeometry(r, r, l, n), x, y, z, Math.PI / 2), c);
const SCOPE = (len, r, y, z) => [C(r, len, 0, y, z, '#1B1E22', 10), C(r * 1.25, 0.03, 0, y, z + len / 2, '#111315', 10), C(r * 1.25, 0.03, 0, y, z - len / 2, '#111315', 10), B(0.018, 0.03, 0.05, 0, y - r - 0.01, z, '#24272B')];
const GEO = {
  m416: () => merge([B(0.052, 0.085, 0.34, 0, 0, 0.04, '#33383D'), B(0.056, 0.062, 0.2, 0, 0.005, 0.29, '#4A4F45'), C(0.012, 0.22, 0, 0.012, 0.48, '#202326'), B(0.04, 0.07, 0.19, 0, -0.01, -0.24, '#2A2E32'),
    B(0.03, 0.13, 0.06, 0, -0.1, 0.08, '#3D4147', 0.22), B(0.03, 0.09, 0.04, 0, -0.07, -0.05, '#25282C', -0.3), ...SCOPE(0.15, 0.021, 0.075, 0.06)]),
  ump: () => merge([B(0.056, 0.1, 0.3, 0, 0, 0.03, '#2C2F33'), C(0.013, 0.1, 0, 0.02, 0.23, '#1C1E21'), B(0.032, 0.15, 0.05, 0, -0.11, 0.07, '#25282B', 0.05), B(0.03, 0.09, 0.04, 0, -0.07, -0.06, '#25282C', -0.3),
    B(0.03, 0.05, 0.18, 0, 0.0, -0.2, '#1E2124'), B(0.04, 0.04, 0.05, 0, 0.07, 0.05, '#15171A'), paint(tf(new SphereGeometry(0.006, 6, 4), 0, 0.075, 0.025), '#FF2A2A')]),
  kar: () => merge([B(0.05, 0.065, 0.78, 0, -0.01, 0.0, '#7A4824'), B(0.045, 0.09, 0.2, 0, -0.035, -0.3, '#6A3D1E'), C(0.011, 0.4, 0, 0.02, 0.56, '#202224'), B(0.03, 0.03, 0.14, 0, 0.03, 0.08, '#2B2D30'),
    B(0.012, 0.012, 0.05, 0.035, 0.035, 0.0, '#2B2D30'), ...SCOPE(0.3, 0.024, 0.085, 0.08)]),
  pistol: () => merge([B(0.03, 0.036, 0.18, 0, 0.02, 0.06, '#2A2C30'), B(0.028, 0.1, 0.04, 0, -0.035, -0.005, '#1E2023', -0.25), C(0.008, 0.03, 0, 0.025, 0.16, '#141517')]),
};
const geoCache = {};
/** سلاح جاهز (Mesh): أصله بقبضة الإيد، والسبطانة لقدّام +z */
export function makeGun(id) { const g = geoCache[id] || (geoCache[id] = (GEO[id] || GEO.m416)()); const m = new Mesh(g, gunMat); m.castShadow = true; m.name = 'gun:' + id; return m; }
/** طول السلاح لحد الفوّهة (لضوء الطلقة) */
export const MUZZLE = { m416: 0.6, ump: 0.3, kar: 0.76, pistol: 0.18 };

// ================================================================ 🛻 المركبات
const vMat = new MeshPhongMaterial({ vertexColors: true, shininess: 30, specular: '#333333' });
const wheelGeo = merge([paint(tf(new CylinderGeometry(1, 1, 0.26, 14), 0, 0, 0, Math.PI / 2), '#1C1C1C'), paint(tf(new CylinderGeometry(0.58, 0.58, 0.28, 10), 0, 0, 0, Math.PI / 2), '#9A9A9A')]);
const PICK_COL = ['#E8E4DA', '#8DB3D9', '#C8452F', '#3F5D7A'];
function pickupGeo(col) {
  return merge([B(4.9, 0.55, 1.86, 0, 0.72, 0, col), B(1.5, 0.62, 1.82, 0.95, 1.3, 0, col), B(1.44, 0.5, 1.7, 1.0, 1.36, 0, '#2A3640'), B(1.6, 0.06, 1.86, 0.92, 1.64, 0, col), // جسم + قمرة + زجاج + سقف
    B(2.1, 0.5, 0.06, -1.3, 1.22, 0.9, col), B(2.1, 0.5, 0.06, -1.3, 1.22, -0.9, col), B(0.06, 0.5, 1.86, -2.4, 1.22, 0, col), B(2.1, 0.05, 1.76, -1.3, 0.99, 0, '#5A4A3A'), // الحوض
    B(0.1, 0.25, 1.7, 2.46, 0.82, 0, '#B8B8B8'), B(0.05, 0.12, 0.3, 2.5, 0.95, 0.62, '#FFF6CC'), B(0.05, 0.12, 0.3, 2.5, 0.95, -0.62, '#FFF6CC'), B(0.05, 0.1, 0.2, -2.46, 0.95, 0.7, '#D02020'), B(0.05, 0.1, 0.2, -2.46, 0.95, -0.7, '#D02020')]);
}
function tukGeo(col) {
  return merge([B(1.05, 0.9, 1.15, 0.85, 0.95, 0, col), B(0.9, 0.4, 1.05, 0.95, 1.6, 0, '#2A3640'), B(1.0, 0.06, 1.2, 0.9, 1.84, 0, col), // قمرة السايق
    B(1.5, 0.35, 1.25, -0.45, 0.62, 0, col), B(1.2, 0.12, 1.1, -0.5, 0.92, 0, '#7A3B2A'), B(0.1, 0.5, 1.1, -1.1, 1.1, 0, '#7A3B2A'), // حوض الركّاب + القعدة
    B(1.7, 0.06, 1.32, -0.35, 1.9, 0, '#2F7A4A'), ...[[-1.15, 0.6], [-1.15, -0.6], [0.3, 0.6], [0.3, -0.6]].map(([x, z]) => B(0.05, 1.0, 0.05, x, 1.4, z, '#2F2F2F')), // السقف القماش
    B(0.04, 0.12, 0.2, 1.4, 1.0, 0, '#FFF6CC')]);
}
function mashGeo() {
  const body = paint(tf(new BoxGeometry(3.2, 0.4, 0.82), 0, 0.2, 0), '#2B1E15');
  return merge([body, paint(tf(new ConeGeometry(0.41, 1.2, 4), 2.2, 0.32, 0, 0, Math.PI / 4, -Math.PI / 2, 1, 1, 0.55), '#2B1E15'), paint(tf(new ConeGeometry(0.41, 1.0, 4), -2.1, 0.32, 0, 0, Math.PI / 4, Math.PI / 2, 1, 1, 0.55), '#2B1E15'),
    B(3.0, 0.05, 0.7, 0, 0.36, 0, '#4A3626'), B(0.06, 0.06, 4.2, 0.4, 0.9, 0.28, '#B58A52', 0.15)]); // المردي (عود الدفع)
}
function boatGeo() {
  return merge([B(3.8, 0.55, 1.8, -0.2, 0.25, 0, '#F2F2EE'), paint(tf(new ConeGeometry(0.9, 1.5, 4), 2.35, 0.32, 0, 0, Math.PI / 4, -Math.PI / 2, 1, 1, 0.62), '#F2F2EE'), B(3.8, 0.12, 1.84, -0.2, 0.05, 0, '#2C6FB0'),
    B(0.08, 0.45, 1.4, 0.7, 0.75, 0, '#9FC6E0'), B(1.0, 0.08, 1.5, -0.4, 0.55, 0, '#3A3A3A'), B(0.45, 0.6, 0.35, -2.2, 0.6, 0, '#222222'), B(0.1, 0.5, 0.1, -2.35, 0.1, 0, '#333333')]); // زجاج، قعدة، المحرك ورا
}
/** مركبة جديدة: { root, update(f, t, dt) } — f: x,y,z,yaw,pitch,roll,v (y = الگاع أو سطح الماي) */
export function makeVehicle(kind, variant = 0) {
  const root = new Group(), body = new Group(); root.add(body); body.rotation.order = 'YZX';
  const wheels = [];
  if (kind === 'pickup' || kind === 'tuk') {
    const m = new Mesh(kind === 'pickup' ? pickupGeo(PICK_COL[variant % PICK_COL.length]) : tukGeo(['#F2C230', '#3E9C5A', '#D9534F'][variant % 3]), vMat); m.castShadow = true; body.add(m);
    const R = kind === 'pickup' ? 0.38 : 0.3, pos = kind === 'pickup' ? [[1.55, 0.86], [1.55, -0.86], [-1.5, 0.86], [-1.5, -0.86]] : [[1.0, 0], [-0.75, 0.6], [-0.75, -0.6]];
    for (const [x, z] of pos) { const w = new Mesh(wheelGeo, vMat); w.scale.set(R, R, 1); w.position.set(x, R, z); w.castShadow = true; root.add(w); wheels.push(w); }
  } else { const m = new Mesh(kind === 'mash' ? mashGeo() : boatGeo(), vMat); m.castShadow = true; body.add(m); }
  let spin = 0;
  function update(f, t, dt) {
    root.position.set(f.x, f.y, f.z); root.rotation.y = -f.yaw;
    if (kind === 'mash' || kind === 'boat') { body.rotation.z = (f.pitch || 0) + Math.sin(t * 1.7 + f.x) * 0.025 + (kind === 'boat' ? Math.min(0.12, Math.abs(f.v || 0) * 0.008) : 0); body.rotation.x = (f.roll || 0) + Math.sin(t * 1.3 + f.z) * 0.03; return; }
    body.rotation.z = f.pitch || 0; body.rotation.x = f.roll || 0;
    spin += ((f.v || 0) / (kind === 'pickup' ? 0.38 : 0.3)) * dt; for (const w of wheels) w.rotation.z = -spin;
  }
  return { root, update, kind };
}
/** حطام محترگ (للمركبة اللي انفجرت) */
export const wreckGeo = merge([B(3.8, 0.7, 1.7, 0, 0.55, 0, '#1E1A17'), B(1.4, 0.5, 1.6, 0.6, 1.1, 0, '#2A2420'), B(0.7, 0.4, 0.4, -1.4, 0.3, 0.7, '#3A2E26')]);
export const wreckMat = new MeshLambertMaterial({ vertexColors: true });
