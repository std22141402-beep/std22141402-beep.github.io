/**
 * 🌳 أنواع الأشجار الجديدة وكثافتها — هذا الملف هو «مشتل» نطّة
 *
 * كل شجرة: الاسم، الشكل (قريب/وسط/بعيد)، وين تنبت (zones) وشگد كثيفة (0..1).
 * لإضافة شجرة جديدة: انسخ وحدة من هنا وغيّر الشكل والألوان والمناطق — والباقي (الولادة، الظل، التمايل، التصادم) يشتغل وحده.
 *
 * 🎚️ الكثافة: الرقم يم كل منطقة = نسبة البقع اللي تصير بستان من هالنوع (0.3 = بستان واضح، 0.05 = شجرات متفرّقة)
 *    و wild = شگد تنلگى متفرّقة بالبرّية الواطية خارج مناطقها.
 *    و DENSITY = مضاعف عام لكل الأنواع الجديدة (1 = طبيعي).
 */
import { CylinderGeometry, IcosahedronGeometry, SphereGeometry, ConeGeometry } from 'three';
import { TAU, rng, paint, tf, merge, mix } from '../lib3d.js';

export const DENSITY = 1;

/** نقاط على سطح تاج (للثمر والزهر) */
function onCrown(r, cx, cy, cz, rad, n, sy = 1) {
  const out = []; for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); if (u < -0.35) { i--; continue; } out.push([cx + Math.cos(a) * s * rad, cy + u * rad * sy, cz + Math.sin(a) * s * rad]); } return out;
}
const leafy = (c0, c1, k = 0.5) => (c, x, y, z) => mix(c, c0, c1, Math.min(1, Math.max(0, k + y * 0.18 + Math.sin(x * 7 + z * 5) * 0.12)));

export const SPECIES = {
  // 🍒 كرز: جذع بني محمر ناعم، أغصان مفتوحة، تاج زهر وردي (ربيع) بيه ورق أخضر وعناقيد كرز حمرة
  cherry: {
    name: 'كرز', icon: '🍒', coll: 0.3, scale: 1, sway: [0.0035, 2.5],
    zones: { village: 0.22, valley: 0.18, falls: 0.14, fajr: 0.12 }, wild: 0.01,
    near(seed) {
      const r = rng(seed), P = [paint(tf(new CylinderGeometry(0.17, 0.28, 3.0, 7), 0, 1.5, 0), '#6E3B2E')];
      const br = [[1, 0.2], [-0.7, 0.8], [-0.3, -1], [0.8, -0.6]];
      for (const [bx, bz] of br) P.push(paint(tf(new CylinderGeometry(0.06, 0.12, 2.4, 5), bx * 0.75, 3.6, bz * 0.75, bz * 0.6, 0, -bx * 0.6), '#6E3B2E'));
      const cl = [[0, 5.2, 0, 2.2], ...br.map(([bx, bz]) => [bx * 1.7, 4.5 + r() * 0.6, bz * 1.7, 1.55 + r() * 0.35])];
      for (const [x, y, z, rr] of cl) P.push(tf(paint(new IcosahedronGeometry(rr, 1), (c, px, py, pz) => mix(c, '#E98AA6', '#FFD1DE', 0.35 + py / rr * 0.35 + (Math.sin(px * 9 + pz * 7) > 0.6 ? -0.5 : 0))), x, y, z, 0, r() * 3, 0, 1, 0.78, 1));
      for (const [x, y, z, rr] of cl.slice(1)) P.push(tf(paint(new IcosahedronGeometry(rr * 0.55, 0), '#5E9A45'), x * 0.9, y - rr * 0.45, z * 0.9));
      for (const [x, y, z] of cl.flatMap(([x, y, z, rr]) => onCrown(r, x, y, z, rr * 0.95, 4, 0.78))) for (const d of [-0.07, 0.07]) P.push(tf(paint(new SphereGeometry(0.09, 6, 5), '#C1121F'), x + d, y - 0.08, z));
      return merge(P);
    },
    mid: () => merge([paint(tf(new CylinderGeometry(0.2, 0.3, 3.4, 4), 0, 1.7, 0), '#6E3B2E'), paint(tf(new IcosahedronGeometry(3, 0), 0, 4.9, 0, 0, 0, 0, 1, 0.7, 1), (c, x, y) => mix(c, '#E98AA6', '#FFD1DE', y / 3 + 0.5))]),
    far: [3.2, 3.4, 3.4, '#EBA3B8'],
  },
  // 🍊 برتقال: جذع قصير، تاج مدوّر كثيف أخضر غامق لمّاع، وبرتقال منثور عالتاج
  orange: {
    name: 'برتقال', icon: '🍊', coll: 0.26, scale: 1, sway: [0.0025, 1.6],
    zones: { groves: 0.24, village: 0.16, bay: 0.08, fajr: 0.1 }, wild: 0.006,
    near(seed) {
      const r = rng(seed), P = [paint(tf(new CylinderGeometry(0.13, 0.2, 1.6, 6), 0, 0.8, 0), '#5B4433')];
      for (const a of [0.4, 2.5, 4.4]) P.push(paint(tf(new CylinderGeometry(0.05, 0.09, 1.2, 5), Math.cos(a) * 0.3, 1.8, Math.sin(a) * 0.3, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5), '#5B4433'));
      P.push(tf(paint(new IcosahedronGeometry(2.0, 1), leafy('#1E5E2A', '#3F8F3B', 0.4)), 0, 3.1, 0, 0, r() * 3, 0, 1, 0.9, 1));
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + r(); P.push(tf(paint(new IcosahedronGeometry(1.15, 1), leafy('#1E5E2A', '#3F8F3B', 0.45)), Math.cos(a) * 1.3, 2.6 + r() * 0.8, Math.sin(a) * 1.3)); }
      for (const [x, y, z] of onCrown(r, 0, 3.0, 0, 2.15, 26, 0.92)) P.push(tf(paint(new SphereGeometry(0.15, 7, 6), (c, px, py) => mix(c, '#F77F00', '#FFB347', 0.4 + py * 2)), x, y, z));
      return merge(P);
    },
    mid: () => merge([paint(tf(new CylinderGeometry(0.15, 0.2, 1.8, 4), 0, 0.9, 0), '#5B4433'), paint(tf(new IcosahedronGeometry(2.3, 0), 0, 3.0, 0, 0, 0, 0, 1, 0.9, 1), (c, x, y, z) => (Math.sin(x * 5 + z * 3 + y * 4) > 0.75 ? c.set('#F77F00') : mix(c, '#1E5E2A', '#3F8F3B', y / 2.3 + 0.5)))]),
    far: [2.6, 2.6, 2.5, '#2F7234'],
  },
  // 🌺 رمان: شجيرة متعددة السيقان، ورق أخضر فاتح صغير، رمان أحمر بتاجه، وزهر أحمر برتقالي
  pomegranate: {
    name: 'رمان', icon: '🌺', coll: 0.32, scale: 1, sway: [0.004, 1.2],
    zones: { village: 0.2, groves: 0.14, thyme: 0.08, mudhif: 0.1 }, wild: 0.008,
    near(seed) {
      const r = rng(seed), P = [];
      for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + r() * 0.6, lean = 0.22 + r() * 0.12; P.push(paint(tf(new CylinderGeometry(0.05, 0.1, 2.4, 5), Math.cos(a) * 0.35, 1.15, Math.sin(a) * 0.35, Math.sin(a) * lean, 0, -Math.cos(a) * lean), '#7A5A44')); }
      const cl = []; for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + r(); cl.push([Math.cos(a) * (0.9 + r() * 0.5), 2.2 + r() * 0.9, Math.sin(a) * (0.9 + r() * 0.5), 0.85 + r() * 0.3]); } cl.push([0, 3.0, 0, 1.0]);
      for (const [x, y, z, rr] of cl) P.push(tf(paint(new IcosahedronGeometry(rr, 1), leafy('#3D7A32', '#7DB653', 0.45)), x, y, z, 0, r() * 3, 0, 1, 0.85, 1));
      for (const [x, y, z] of cl.flatMap(([x, y, z, rr]) => onCrown(r, x, y, z, rr, 2, 0.85))) { P.push(tf(paint(new SphereGeometry(0.17, 8, 6), (c, px, py) => mix(c, '#9B111E', '#E5383B', 0.5 + py * 2)), x, y - 0.12, z)); P.push(tf(paint(new ConeGeometry(0.06, 0.09, 5), '#7A0E16'), x, y + 0.05, z)); }
      for (const [x, y, z] of cl.flatMap(([x, y, z, rr]) => onCrown(r, x, y, z, rr, 1, 0.85))) P.push(tf(paint(new ConeGeometry(0.08, 0.16, 5), '#FF5A36'), x, y, z, Math.PI));
      return merge(P);
    },
    mid: () => merge([paint(tf(new CylinderGeometry(0.1, 0.16, 1.8, 4), 0, 0.9, 0), '#7A5A44'), paint(tf(new IcosahedronGeometry(1.9, 0), 0, 2.6, 0, 0, 0, 0, 1.1, 0.8, 1.1), (c, x, y, z) => (Math.sin(x * 6 + z * 4) > 0.8 ? c.set('#C1121F') : mix(c, '#3D7A32', '#7DB653', y / 1.9 + 0.5)))]),
    far: [2.4, 2.4, 2.1, '#4E8A3A'],
  },
};
export const SPECIES_IDS = Object.keys(SPECIES);
