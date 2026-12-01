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
import { midTree, chenarTree } from './realTrees.js';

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
    mid: () => midTree({ trunk: 1.9, tr: [0.1, 0.2], bark: '#5A2F22', cy: 3.4, rx: 2.2, ry: 1.6, rz: 2.2, reg: 'clumpS', leaf: '#3A7A2A', fruit: '#8C0812' }, 31),
    far: [2.6, 2.3, 3.6, '#3F7A2E'],
  },
  // 🍊 برتقال: جذع قصير، تاج مدوّر كثيف أخضر غامق لمّاع، وبرتقال منثور عالتاج
  orange: { // 🍊 (نموذجك) دائمة الخضرة، ~5 م ارتفاع و~5.5 م عرض، أشواك، ورق لامع، برتقال حقيقي 11–14 سم، زهر أبيض وبراعم
    name: 'برتقال', icon: '🍊', coll: 0.24, scale: 1.06, sway: [0.0022, 1.6],
    zones: { groves: 0.24, village: 0.16, bay: 0.08 }, wild: 0.006,
    near: (seed) => orangeTree(seed === 202 ? 23 : 11, 0), hi: (seed) => orangeTree(seed === 202 ? 23 : 11, 1),
    mid: () => midTree({ trunk: 1.5, tr: [0.11, 0.2], bark: '#4F4136', cy: 3.0, rx: 2.6, ry: 2.0, rz: 2.6, reg: 'clumpB', leaf: '#22541C', fruit: '#F2840F' }, 47),
    far: [2.8, 2.4, 3.0, '#2A5E25'],
  },
  // 🌺 رمان: شجيرة متعددة السيقان، ورق أخضر فاتح صغير، رمان أحمر بتاجه، وزهر أحمر برتقالي
  pomegranate: { // 🌺 (على شكل صورتك) جذع واحد فاتح ~30 سم يتفرع لـ3 أفرع (مزهرية) ~4 م ارتفاع و~4 م عرض، ورق صغير كثيف، رمان 8–11 سم
    name: 'رمان', icon: '🌺', coll: 0.3, scale: 1, sway: [0.003, 1.2], hiCap: 3, // ورقه كثيف: أقرب 3+3 بس بالتفصيل الكامل
    zones: { village: 0.2, groves: 0.14, thyme: 0.08, mudhif: 0.1 }, wild: 0.008,
    near: (seed) => pomegranateTree(seed === 202 ? 23 : 11, 0), hi: (seed) => pomegranateTree(seed === 202 ? 23 : 11, 1),
    mid: () => midTree({ trunk: 1.3, tr: [0.1, 0.16], bark: '#A89880', cy: 2.7, rx: 2.0, ry: 1.5, rz: 2.0, reg: 'clumpS', leaf: '#2E6424', fruit: '#C9762A' }, 59),
    far: [2.2, 2.1, 2.4, '#3F7428'],
  },
  chenar: { // 🍁 (Platanus orientalis) شجرة الظل الكبيرة بكردستان: ~18–20 م طول و~22 م عرض، قشرة مبقّعة، ورق كفّي — يم الأنهار وبساحة الچنار
    name: 'چنار', icon: '🍁', coll: 0.75, scale: 1, sway: [0.0009, 7], atlas: true, hiCap: 2,
    zones: {}, wild: 0,
    near: (seed) => chenarTree(seed === 202 ? 23 : 11, 0), hi: (seed) => chenarTree(seed === 202 ? 23 : 11, 1),
    mid: () => midTree({ trunk: 3.6, tr: [0.35, 0.6], bark: '#B8AE94', cy: 11.5, rx: 10.5, ry: 6.2, rz: 10.5, reg: 'clumpC', leaf: '#2F5A22', n: 18, limbs: 5 }, 61),
    far: [21, 12, 5, '#36622A'],
  },
};
export const SPECIES_IDS = Object.keys(SPECIES);
