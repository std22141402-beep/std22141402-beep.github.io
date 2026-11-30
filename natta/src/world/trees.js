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
import { cherryTree } from './cherryTree.js';
import { orangeTree } from './orangeTree.js';
import { pomegranateTree } from './pomegranateTree.js';

export const DENSITY = 1;

/** نقاط على سطح تاج (للثمر والزهر) */
function onCrown(r, cx, cy, cz, rad, n, sy = 1) {
  const out = []; for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); if (u < -0.35) { i--; continue; } out.push([cx + Math.cos(a) * s * rad, cy + u * rad * sy, cz + Math.sin(a) * s * rad]); } return out;
}
const leafy = (c0, c1, k = 0.5) => (c, x, y, z) => mix(c, c0, c1, Math.min(1, Math.max(0, k + y * 0.18 + Math.sin(x * 7 + z * 5) * 0.12)));

export const SPECIES = {
  // 🍒 كرز: جذع بني محمر ناعم، أغصان مفتوحة، تاج زهر وردي (ربيع) بيه ورق أخضر وعناقيد كرز حمرة
  // 🍒 كرز (نموذجك): جذع وأغصان منحنية بقشرة محمرة وعدسات، جذور طالعة، ورق مسنن متبادل، وعناقيد كرز على أعناق طويلة (صيف)
  cherry: {
    name: 'كرز', icon: '🍒', coll: 0.26, scale: 1, sway: [0.003, 2.5],
    zones: { village: 0.22, valley: 0.18, falls: 0.14 }, wild: 0.01,
    near: (seed) => cherryTree(seed === 202 ? 23 : 11, 0), hi: (seed) => cherryTree(seed === 202 ? 23 : 11, 1), // 🔍 من قريب: تفصيل أكثر (نفس الأغصان)
    mid: () => merge([paint(tf(new CylinderGeometry(0.11, 0.2, 2.2, 5), 0, 1.1, 0), '#5A2F22'), paint(tf(new IcosahedronGeometry(2.1, 1), 0, 3.5, 0, 0, 0, 0, 1.1, 0.75, 1.1), (c, x, y, z) => (Math.sin(x * 6 + z * 5 + y * 3) > 0.86 ? c.set('#8C0812') : mix(c, '#2F6A22', '#5A9A3A', 0.45 + y * 0.18)))]),
    far: [2.6, 2.3, 3.6, '#3F7A2E'],
  },
  // 🍊 برتقال: جذع قصير، تاج مدوّر كثيف أخضر غامق لمّاع، وبرتقال منثور عالتاج
  orange: { // 🍊 (نموذجك) دائمة الخضرة، ~5 م ارتفاع و~5.5 م عرض، أشواك، ورق لامع، برتقال حقيقي 11–14 سم، زهر أبيض وبراعم
    name: 'برتقال', icon: '🍊', coll: 0.24, scale: 1.06, sway: [0.0022, 1.6],
    zones: { groves: 0.24, village: 0.16, bay: 0.08 }, wild: 0.006,
    near: (seed) => orangeTree(seed === 202 ? 23 : 11, 0), hi: (seed) => orangeTree(seed === 202 ? 23 : 11, 1),
    mid: () => merge([paint(tf(new CylinderGeometry(0.12, 0.2, 1.8, 5), 0, 0.9, 0), '#4F4136'), paint(tf(new IcosahedronGeometry(2.6, 1), 0, 3.0, 0, 0, 0, 0, 1.05, 0.85, 1.05), (c, x, y, z) => (Math.sin(x * 5 + z * 3 + y * 4) > 0.82 ? c.set('#F2840F') : mix(c, '#1E4F1A', '#3A7A2C', 0.45 + y * 0.15)))]),
    far: [2.8, 2.4, 3.0, '#2A5E25'],
  },
  // 🌺 رمان: شجيرة متعددة السيقان، ورق أخضر فاتح صغير، رمان أحمر بتاجه، وزهر أحمر برتقالي
  pomegranate: { // 🌺 (على شكل صورتك) جذع واحد فاتح ~30 سم يتفرع لـ3 أفرع (مزهرية) ~4 م ارتفاع و~4 م عرض، ورق صغير كثيف، رمان 8–11 سم
    name: 'رمان', icon: '🌺', coll: 0.3, scale: 1, sway: [0.003, 1.2], hiCap: 5, // ورقه كثيف: أقرب 5+5 بس بالتفصيل الكامل
    zones: { village: 0.2, groves: 0.14, thyme: 0.08, mudhif: 0.1 }, wild: 0.008,
    near: (seed) => pomegranateTree(seed === 202 ? 23 : 11, 0), hi: (seed) => pomegranateTree(seed === 202 ? 23 : 11, 1),
    mid: () => merge([paint(tf(new CylinderGeometry(0.11, 0.16, 1.5, 5), 0, 0.75, 0), '#A89880'), paint(tf(new IcosahedronGeometry(2.0, 1), 0, 2.75, 0, 0, 0, 0, 1.05, 0.72, 1.0), (c, x, y, z) => (Math.sin(x * 6 + z * 4 + y * 3) > 0.93 ? c.set('#C9762A') : mix(c, '#2F6A22', '#86AC3A', 0.35 + y * 0.18)))]),
    far: [2.2, 2.1, 2.4, '#3F7428'],
  },
};
export const SPECIES_IDS = Object.keys(SPECIES);
