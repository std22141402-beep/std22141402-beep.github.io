// ⛰️ «جبل الهيبة» — قلب الجزيرة، مبني من جديد على شكل الجبال الحقيقية (طيّات زاگروس):
//   • مقطع طبيعي: قمة شبه مستوية ← كتف محدّب ← سفح مستقيم حاد (~43°) ← قدم مقعّرة تنبسط على الكتلة (convex–straight–concave).
//   • تصريف شعاعي: 7 أكتاف (spurs) نازلة من القمة وبيناتها وديان على شكل V، ملتوية بالضوضاء مثل الطبيعة، ووديان ثانوية أصغر.
//   • طبقات حجر جيري مائلة شوية (strata): مصاطب وجروف 19 م تلف الجبل — الشكل المعروف بجبال كردستان.
//   • القمة على ~880 م فوك البحر (ضعف الجبل القديم تقريباً)، والطريق يلف الجبل لولب لحد القمة، وساحة الچنار على جنبه.
// بلا رسم وبلا DOM. «الخطة» (mountainPlan.js) يكتبها tools/mountainRoad.mjs: مكان الساحة ومستواها ومستوى القمة.
import { clamp, lerp, smooth, fbm } from '../lib3d.js';
import { MOUNTAIN_PLAN } from './mountainPlan.js';

export function buildMountain(def) {
  const MX = def.x || 0, MZ = def.z || 0, PLAN = (globalThis.NATTA_MPLAN ?? MOUNTAIN_PLAN) || {};
  const RB = 1240, RF = 980; // من RF لـ RB يندمج الجبل بالكتلة (الأرض اللي حواليه)
  const PEAK = 876, RP = 26, SUMMIT_A = PLAN.summitA ?? 874; // القمة الطبيعية أعلى نقطة (بلا حفرة) // ساحة القمة (نص القطر) ومستواها فوك البحر
  // ---------------- المقطع: نكامل الميل من القمة لبرّه (جدول كل 1 م)
  const N = 1300, PROF = new Float32Array(N + 2);
  { let h = PEAK; for (let r = 0; r <= N + 1; r++) { PROF[r] = h; h -= 0.95 * smooth(18, 150, r) * (1 - 0.86 * Math.pow(smooth(300, RB, r), 1.15)); } }
  const prof = (r) => { if (r >= N) return PROF[N]; const i = Math.floor(r); return lerp(PROF[i], PROF[i + 1], r - i); };
  const rad = (x, z) => Math.hypot(x - MX, z - MZ), ang = (x, z) => Math.atan2(z - MZ, x - MX);
  // ---------------- الأكتاف والوديان (تصريف شعاعي)
  function relief(x, z, r, th) {
    const w = (fbm(r * 0.0016 + 3.7, Math.cos(th) * 1.3 + 1.1) - 0.5) * 1.0 + (fbm(x * 0.0035 + 9, z * 0.0035 - 2) - 0.5) * 0.4;
    const phi = th + w;
    const v1 = Math.abs(Math.sin(phi * 3.5)), v2 = Math.abs(Math.sin(phi * 8.5 + 1.7 + r * 0.0021));
    const amp = 56 * smooth(40, 260, r) * smooth(RB, 700, r) * (0.7 + 0.6 * fbm(x * 0.002 + 4, z * 0.002));
    return amp * ((Math.pow(v1, 0.75) * 2 - 1) * 0.7 + (v2 * 2 - 1) * 0.3 * smooth(120, 400, r));
  }
  // ---------------- طبقات الحجر الجيري: مصطبة ثم جرف (مايلة ~2.6°)، أقوى بالعالي وبالبقع الصخرية
  function strata(h, x, z) {
    const tilt = x * 0.045 - z * 0.02 + (fbm(x * 0.006 + 2, z * 0.006 - 7) - 0.5) * 14, L = 21, q = (h + tilt) / L, f = q - Math.floor(q);
    const st = (Math.floor(q) + smooth(0.62, 0.98, f)) * L - tilt;
    return lerp(h, st, rockK(x, z, h) * 0.6);
  }
  const rockK = (x, z, h) => smooth(280, 520, h) * smooth(0.46, 0.68, fbm(x * 0.0045 + 4, z * 0.0045 + 2)); // بقع صخرية (مو كل الجبل)
  const detail = (x, z, r) => (fbm(x * 0.0075 + 1.3, z * 0.0075 - 4.1) - 0.5) * 24 * smooth(30, 200, r) + (fbm(x * 0.03, z * 0.03) - 0.5) * 3.2;
  /** الارتفاع الطبيعي فوك البحر (بلا الساحات) */
  // الكتلة مطوّلة شوية (مثل طيّات زاگروس: محدّبة طويلة من الشمال الغربي للجنوب الشرقي) وبيها قمم ثانوية على الأكتاف — حتى الخط بالسما مو مخروط
  const SUBS = [{ a: 0.55, r: 470, h: 42, w: 230 }, { a: 2.75, r: 560, h: 50, w: 250 }, { a: -1.6, r: 420, h: 36, w: 210 }, { a: -2.6, r: 760, h: 40, w: 240 }];
  const reff = (r, th) => r * (1 + 0.16 * Math.cos(2 * (th - 0.7)) + 0.06 * Math.sin(3 * th + 2.0));
  function subs(x, z) { let h = 0; for (const p of SUBS) { const px = MX + Math.cos(p.a) * p.r, pz = MZ + Math.sin(p.a) * p.r, d = Math.hypot(x - px, z - pz); if (d < p.w * 2.2) h += p.h * Math.exp(-(d * d) / (p.w * p.w)); } return h; }
  function natural(x, z) { const r = rad(x, z), th = ang(x, z), re = Math.min(reff(r, th), N), kTop = smooth(RP + 20, RP + 150, r); // راس القمة مدوّر ناعم (أعلى نقطة، بلا حفرة)
    const h = prof(re) + (subs(x, z) * smooth(RB, RF - 150, r) + relief(x, z, r, th) + detail(x, z, r)) * kTop; return lerp(h, strata(h, x, z), kTop); }
  const B = PLAN.bench || null, P = PLAN.plaza ? { ...PLAN.plaza } : null; // 🌳 ساحة الچنار: مصطبة دائرية بمستوى الطريق
  /** a فوك البحر: الجبل مدموج بالكتلة (massif = ارتفاع الكتلة بهالمكان) */
  function A(x, z, massif) {
    const r = rad(x, z); if (r >= RB) return massif;
    let h = natural(x, z);
    if (B) { const d = Math.hypot(x - B.x, z - B.z); if (d < B.r) h = lerp(h, B.a - 5 * (d / B.r) + (fbm(x * 0.02, z * 0.02) - 0.5) * 2, smooth(B.r, B.r * 0.32, d) * 0.92); } // كتف طبيعي عريض (مصطبة على السفح)
    if (r < RP + 34) h = lerp(SUMMIT_A, h, smooth(RP, RP + 34, r)); // ساحة القمة
    if (P) { const d = Math.hypot(x - P.x, z - P.z); if (d < P.r + 36) h = lerp(P.a, h, smooth(P.r, P.r + 36, d)); }
    return lerp(h, massif, smooth(RF, RB, r));
  }
  return {
    id: def.id || 'M1', x: MX, z: MZ, RP, SUMMIT_A, PEAK, A, natural, prof, rockK, rad, ang, plaza: P, bench: B, plan: PLAN,
    edge: RB, foot: RF, S: 1, B0: 0, HS: 0, // HS (y القمة) ينحسب بالجغرافيا بعد ما نعرف البحر
    // واجهة قديمة (الجبل القديم شال دروبه ومتاهته وجسوره وحباله): فاضية
    segs: [], ALL: [], bridges: [], stones: [], signs: [], logs: [], coins: [], beasts: [], ledgeRocks: [], gullies: [], stream: null, coll: [], rest: [],
    inMaze: () => false, nearest: () => null, clamp,
  };
}
