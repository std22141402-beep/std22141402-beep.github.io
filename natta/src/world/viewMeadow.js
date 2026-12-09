// 🌿🌼 نطّة — المرج: حشيش قصير وطويل (يختبي بيه اللاعب) وزهور برية حقيقية، تتحمّل حوالين الكاميرا وتتمايل ويّا الهوا.
// كل باقة حشيش = أوراق رفيعة منحنية (قاعدة غامقة ← راس فاتح/يابس)، وكل زهرة = ساق + ورق + راس بشكل نوعها الحقيقي:
//   خشخاش أحمر (4 بتلات وبقعة سودة)، شقائق النعمان (أحمر/بنفسجي/أبيض وقلب أسود)، بابونج (أبيض وقلب أصفر)، أقحوان أصفر،
//   خردل بري (عناقيد صفر)، قنطريون أزرق، زعفران (كاس بنفسجي فاتح و3 خيوط حمر)، توليب جبلي (كاس أحمر)، سوسن (3 بتلات نازلة + 3 واكفة)،
//   زعتر بري (وسادة واطية بنفسجية)، نرجس (أبيض بكاس أصفر).
import { InstancedMesh, Object3D, Color, BufferGeometry, BufferAttribute, MeshLambertMaterial, DoubleSide, PlaneGeometry, CircleGeometry, CylinderGeometry, Matrix4, Euler, Quaternion, Vector3 } from 'three';
import { TAU, clamp, lerp, rng, hash2, swayMat, paint, merge } from '../lib3d.js';
import { reedCardGeo, reedClumpGeo, reedCardMat, reedHiMat } from './reedGrass.js';

const C = new Color(), C2 = new Color();
/** باني هندسة بسيط: نضيف مثلثات بلون لكل رأس، والنورمال تميل لفوك (حتى الإضاءة تطابق الأرض وما يطلع داكن) */
function builder() {
  const pos = [], col = [], nor = [];
  const v = (x, y, z, c, up = 1) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); const nx = x * (1 - up), nz = z * (1 - up), l = Math.hypot(nx, up, nz) || 1; nor.push(nx / l, up / l, nz / l); };
  const tri = (a, b, c) => { v(...a); v(...b); v(...c); };
  const geo = () => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.computeBoundingSphere(); return g; };
  return { v, tri, geo, pos };
}
const lerpC = (a, b, t) => C2.set(a).lerp(C.set(b), clamp(t, 0, 1)).clone();
/** ورقة حشيش منحنية: segs قطع، تضعف للراس، وتميل باتجاه (ang) بانحناء */
function blade(B, x, z, h, w, ang, bend, cBase, cTip, segs = 2, r = Math.random) {
  const dx = Math.cos(ang), dz = Math.sin(ang), px = -dz, pz = dx; let prev = null;
  for (let s = 0; s <= segs; s++) {
    const t = s / segs, y = h * t * (1 - bend * 0.25 * t), off = bend * h * t * t, ww = w * (1 - t * 0.92), cx = x + dx * off, cz = z + dz * off, c = lerpC(cBase, cTip, t + (r() - 0.5) * 0.1);
    const L = [cx - px * ww, y, cz - pz * ww, c], R = [cx + px * ww, y, cz + pz * ww, c];
    if (prev) { if (s === segs) { const tip = [cx, y, cz, c]; B.tri(prev[0], prev[1], tip); } else { B.tri(prev[0], prev[1], R); B.tri(prev[0], R, L); } }
    prev = [L, R];
  }
}
/** باقة حشيش: n ورقة بقطر rad، طول [h0,h1] */
function grassClump(seed, n, rad, h0, h1, cols, opt = {}) {
  const r = rng(seed), B = builder();
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * rad, x = Math.cos(a) * d, z = Math.sin(a) * d, h = lerp(h0, h1, r()) * (1 - d / rad * 0.25);
    const pick = r(), base = cols.base, tip = pick < (opt.dry || 0.18) ? cols.dry : pick < 0.6 ? cols.tip : cols.tip2;
    blade(B, x, z, h, lerp(0.012, 0.022, r()) * (opt.wide || 1), a + (r() - 0.5) * 1.2, 0.15 + r() * (opt.bend || 0.45), base, tip, opt.segs || 2, r);
  }
  if (opt.heads) for (let i = 0; i < opt.heads; i++) { // سنابل/رؤوس بذور على سيقان رفيعة
    const a = r() * TAU, d = Math.sqrt(r()) * rad * 0.8, x = Math.cos(a) * d, z = Math.sin(a) * d, h = lerp(h1 * 0.95, h1 * 1.2, r()), lean = (r() - 0.5) * 0.25, la = r() * TAU;
    const tx = x + Math.cos(la) * lean * h, tz = z + Math.sin(la) * lean * h;
    blade(B, x, z, h * 0.98, 0.006, la, lean, opt.stem || cols.base, opt.stem || cols.tip, 2, r);
    const hc = C.set(opt.head).clone(), hd = lerpC(opt.head, '#FFF6D8', 0.25), L = opt.headL || 0.12;
    for (let k = 0; k < 4; k++) { const ka = k * TAU / 4 + r(), w = 0.018; B.tri([tx + Math.cos(ka) * w, h - L, tz + Math.sin(ka) * w, hc], [tx + Math.cos(ka + 1.6) * w, h - L, tz + Math.sin(ka + 1.6) * w, hc], [tx, h + L * 0.15, tz, hd]); }
  }
  return B.geo();
}
/** راس زهرة مسطح/كاس: n بتلة حول المركز */
function petalsFlat(B, x, y, z, n, R, cup, petal, petalTip, center, cR, r, opt = {}) {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + r() * 0.2, a1 = a - (TAU / n) * 0.5 * (opt.wide || 0.95), a2 = a + (TAU / n) * 0.5 * (opt.wide || 0.95), rr = R * (0.9 + r() * 0.2);
    const base = [x + Math.cos(a) * cR * 0.6, y, z + Math.sin(a) * cR * 0.6, C.set(petal).clone()];
    const m1 = [x + Math.cos(a1) * rr * 0.75, y + cup * rr * 0.6, z + Math.sin(a1) * rr * 0.75, C.set(petal).clone()];
    const m2 = [x + Math.cos(a2) * rr * 0.75, y + cup * rr * 0.6, z + Math.sin(a2) * rr * 0.75, C.set(petal).clone()];
    const tip = [x + Math.cos(a) * rr, y + cup * rr, z + Math.sin(a) * rr, C.set(petalTip).clone()];
    B.tri(base, m1, tip); B.tri(base, tip, m2);
    if (opt.spot) { const sp = C.set(opt.spot).clone(), s0 = [x + Math.cos(a1) * cR * 1.2, y + 0.002, z + Math.sin(a1) * cR * 1.2, sp], s1 = [x + Math.cos(a2) * cR * 1.2, y + 0.002, z + Math.sin(a2) * cR * 1.2, sp], s2 = [x + Math.cos(a) * rr * 0.42, y + cup * rr * 0.25 + 0.002, z + Math.sin(a) * rr * 0.42, sp]; B.tri(s0, s2, s1); }
  }
  if (center) { const cc = C.set(center).clone(), top = [x, y + cR * 0.7, z, lerpC(center, '#FFFFFF', 0.15)]; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU, b = ((k + 1) / 5) * TAU; B.tri([x + Math.cos(a) * cR, y + 0.004, z + Math.sin(a) * cR, cc], top, [x + Math.cos(b) * cR, y + 0.004, z + Math.sin(b) * cR, cc]); } }
}
/** 🌼 أنواع الزهور: ارتفاع، شكل الراس، ألوان (تتنوّع بالنبتة)، ورق */
const FLOWERS = {
  poppy: { h: [0.35, 0.6], n: [5, 8], head: 'flat', petals: 4, R: 0.045, cup: 0.35, cols: [['#D8231A', '#F0432C']], center: '#1C1410', cR: 0.009, spot: '#16100E', leaf: 'lobed' },
  anemone: { h: [0.18, 0.32], n: [4, 7], head: 'flat', petals: 6, R: 0.038, cup: 0.25, cols: [['#C8102E', '#E8303C'], ['#7A2E9A', '#9C55C0'], ['#F4F1F6', '#FFFFFF'], ['#D84C8A', '#EE79A8']], center: '#1A1424', cR: 0.011, leaf: 'lobed' },
  chamomile: { h: [0.2, 0.38], n: [8, 14], head: 'flat', petals: 12, R: 0.016, cup: -0.15, cols: [['#F6F6F0', '#FFFFFF']], center: '#F2C41C', cR: 0.007, leaf: 'fine', wide: 0.6 },
  daisy: { h: [0.3, 0.55], n: [6, 10], head: 'flat', petals: 13, R: 0.03, cup: 0.05, cols: [['#F5C518', '#FFDA3A'], ['#F5C518', '#FFF3B0']], center: '#D08A10', cR: 0.012, leaf: 'fine', wide: 0.7 },
  mustard: { h: [0.4, 0.7], n: [4, 7], head: 'cluster', R: 0.05, cols: [['#E8C81C', '#F7DC3A']], leaf: 'lobed' },
  cornflower: { h: [0.35, 0.6], n: [4, 7], head: 'flat', petals: 8, R: 0.022, cup: 0.4, cols: [['#2E5FD0', '#4F7FE8'], ['#3A54C4', '#6C8BF0']], center: '#3A2A70', cR: 0.008, leaf: 'fine', wide: 0.8 },
  saffron: { h: [0.12, 0.22], n: [5, 9], head: 'cup', petals: 6, R: 0.032, cols: [['#9A78C8', '#C3A6E6'], ['#8C6ABF', '#B79BDF']], stigma: '#D4241B', leaf: 'crocus' },
  tulip: { h: [0.15, 0.25], n: [3, 6], head: 'cup', petals: 6, R: 0.035, cols: [['#D01E1E', '#F04A2A'], ['#C2185B', '#E04B86'], ['#E85D1A', '#FFA040']], inner: '#1A1A24', leaf: 'broad' },
  iris: { h: [0.4, 0.65], n: [3, 5], head: 'iris', R: 0.05, cols: [['#5B3A9E', '#8A6BD0'], ['#3D3FA0', '#6F73D8']], beard: '#F2C41C', leaf: 'sword' },
  thyme: { h: [0.08, 0.16], n: [1, 1], head: 'cushion', R: 0.22, cols: [['#B07AC8', '#D8A6E8'], ['#C77DB0', '#E7A9D0']], leaf: 'none' },
  narcissus: { h: [0.25, 0.4], n: [3, 6], head: 'flat', petals: 6, R: 0.03, cup: 0.05, cols: [['#F7F5EC', '#FFFFFF']], center: '#F2B416', cR: 0.012, trumpet: '#F2B416', leaf: 'sword' },
};

/** 💜 زعفران (Crocus sativus) بمقاساته الحقيقية: الخصلة 6–9 ورقات رفيعة (عرض 2–3 ملم، طول 20–38 سم) بخط أبيض بالنص،
 *  والزهرة على أنبوب (5–8 سم فوك الأرض): 6 بتلات بنفسجية فاتحة (طول 4–5 سم، عرض 1.5–2 سم) — 3 برّا و3 جوّا — بعروق غامقة،
 *  قلم أصفر، 3 مياسم حمرة (~3 سم) تتدلى لبرّا، و3 متوك صفر (~1.5 سم). البقعة: 4–8 خصلات بقطر نص متر */
function saffronClump(seed) {
  let sd = seed; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; }, R = (a, b) => a + (b - a) * rnd();
  const M4 = () => new Matrix4(), RY = (a) => M4().makeRotationY(a), RX = (a) => M4().makeRotationX(a), SC = (x, y, z) => M4().makeScale(x, y, z), TR = (x, y, z) => M4().makeTranslation(x, y, z);
  const mm = (...ms) => ms.reduce((a, b) => a.multiply(b), M4());
  // ورقة: شريط طوله 1 (نكبّره بالطول الحقيقي) يضعف للراس وينحني لبرّا
  const blade = (w) => { const g = new PlaneGeometry(w, 1, 1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5; p.setXYZ(i, p.getX(i) * (1 - 0.75 * t * t), t, t * t * 0.3); } return g; };
  const part = (g, m, c) => { const q = g.clone(); q.applyMatrix4(m); return paint(q, (cc) => cc.set(c)); };
  const out = [], qq = new Quaternion();
  const LEAF = blade(0.0028), RIB = blade(0.0009), PET = new CircleGeometry(1, 10);
  const PO = '#7B5BB5', PI = '#9A7BCF', VE = '#4A2A78', TUBE = '#E6DDF0';
  const cyl = (r0, r1, L) => { const g = new CylinderGeometry(r1, r0, L, 5, 1, true); g.translate(0, L / 2, 0); return g; };
  const nT = 4 + Math.floor(rnd() * 5);
  for (let n = 0; n < nT; n++) {
    const a0 = rnd() * TAU, d0 = Math.sqrt(rnd()) * 0.25, x = Math.cos(a0) * d0, z = Math.sin(a0) * d0;
    qq.setFromEuler(new Euler(R(-0.06, 0.06), R(0, TAU), R(-0.06, 0.06))); const base = M4().compose(new Vector3(x, 0, z), qq, new Vector3(1, 1, 1));
    const nl = 6 + Math.floor(rnd() * 4);
    for (let i = 0; i < nl; i++) { const a = (i / nl) * TAU + R(-0.3, 0.3), L = R(0.2, 0.38), m = mm(base.clone(), RY(a), RX(R(0.06, 0.42)), SC(1, L, 1));
      out.push(part(LEAF, m, '#3F7A2A')); out.push(part(RIB, mm(m.clone(), TR(0, 0, 0.0008)), '#D8E8C8')); }
    const nf = rnd() < 0.35 ? 2 : rnd() < 0.85 ? 1 : 0;
    for (let f = 0; f < nf; f++) {
      const y0 = R(0.05, 0.08); qq.setFromEuler(new Euler(R(-0.15, 0.15), R(0, TAU), R(-0.15, 0.15)));
      const fb = M4().compose(new Vector3(x + R(-0.02, 0.02), 0, z + R(-0.02, 0.02)), qq, new Vector3(1, 1, 1)), top = mm(fb.clone(), TR(0, y0, 0));
      out.push(part(cyl(0.0032, 0.0045, y0), fb, TUBE)); // الأنبوب
      for (let i = 0; i < 6; i++) { const inner = i % 2, a = i * (TAU / 6), L = inner ? 0.021 : 0.024, W = inner ? 0.008 : 0.0095, tilt = inner ? 0.38 : 0.58;
        const m = mm(top.clone(), RY(a), RX(tilt), TR(0, L, 0), SC(W, L, 1)); out.push(part(PET, m, inner ? PI : PO)); // بتلة: بيضوية، قاعدتها على راس الأنبوب
        out.push(part(PET, mm(m.clone(), TR(0, -0.25, 0.01), SC(0.22, 0.6, 1)), VE)); } // العروق الغامقة
      out.push(part(cyl(0.0008, 0.0008, 0.022), top, '#F2C232')); // القلم
      for (let i = 0; i < 3; i++) { const a = i * (TAU / 3) + 0.3; out.push(part(cyl(0.0007, 0.0016, 0.03), mm(top.clone(), TR(0, 0.02, 0), RY(a), RX(0.5)), '#C8160E')); // ميسم أحمر يتوسّع بالراس
        out.push(part(cyl(0.0011, 0.0011, 0.015), mm(top.clone(), RY(a + 1.05), TR(0.003, 0.004, 0), RX(0.12)), '#F0C419')); } // متك أصفر
    }
  }
  const g = merge(out), nm = g.attributes.normal; for (let i = 0; i < nm.count; i++) nm.setXYZ(i, nm.getX(i) * 0.35, 0.94, nm.getZ(i) * 0.35); // إضاءة ناعمة (الوجهين)
  return g;
}
function flowerClump(id, seed) {
  if (id === 'saffron') return saffronClump(seed); // 💜 الزعفران الجديد
  const F = FLOWERS[id], r = rng(seed), B = builder();
  const n = Math.round(lerp(F.n[0], F.n[1], r()) * 1.6), stemC = '#4F7A2E', stemT = '#6E9A3C', leafB = '#3E6B28', leafT = '#7FA850';
  // ورق القاعدة حسب النوع
  const leaves = { lobed: 7, fine: 9, crocus: 10, broad: 2, sword: 5, none: 0 }[F.leaf] || 0;
  for (let i = 0; i < leaves * (F.leaf === 'broad' ? n : 1); i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 0.12, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (F.leaf === 'broad') blade(B, x, z, F.h[0] * 0.7, 0.03, a, 0.5, leafB, leafT, 2, r);
    else if (F.leaf === 'sword') blade(B, x, z, F.h[1] * 0.8, 0.014, a, 0.12, leafB, leafT, 2, r);
    else if (F.leaf === 'crocus') blade(B, x, z, F.h[1] * 1.05, 0.006, a, 0.3, '#3F6E2A', '#9FC27A', 2, r); // ورق الزعفران رفيع بخط فضي
    else blade(B, x, z, lerp(0.06, 0.12, r()), F.leaf === 'fine' ? 0.01 : 0.02, a, 0.8, leafB, leafT, 2, r);
  }
  const cs = F.cols[Math.floor(r() * F.cols.length)];
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * (F.head === 'cushion' ? 0.05 : 0.14), x = Math.cos(a) * d, z = Math.sin(a) * d, h = lerp(F.h[0], F.h[1], r()), la = r() * TAU, lean = (r() - 0.5) * 0.3;
    const tx = x + Math.cos(la) * lean * h * 0.5, tz = z + Math.sin(la) * lean * h * 0.5;
    const col = r() < 0.8 ? cs : F.cols[Math.floor(r() * F.cols.length)];
    if (F.head !== 'cushion') blade(B, x, z, h, 0.005, la, lean * 0.5, stemC, stemT, 2, r);
    const s = (0.85 + r() * 0.3) * 1.7; // الراس أكبر شوية من الحقيقة حتى يبين بشاشة التلفون
    if (F.head === 'flat') {
      petalsFlat(B, tx, h, tz, F.petals, F.R * s, F.cup, col[0], col[1], F.center, F.cR * s, r, { spot: F.spot, wide: F.wide });
      if (F.trumpet) { const tc = C.set(F.trumpet).clone(); for (let k = 0; k < 6; k++) { const a0 = k / 6 * TAU, a1 = (k + 1) / 6 * TAU, rr = F.cR * 1.1; B.tri([tx + Math.cos(a0) * rr, h, tz + Math.sin(a0) * rr, tc], [tx + Math.cos(a1) * rr, h, tz + Math.sin(a1) * rr, tc], [tx + Math.cos(a0) * rr * 1.3, h + 0.018, tz + Math.sin(a0) * rr * 1.3, tc]); } }
    } else if (F.head === 'cup') { // كاس: بتلات واكفة لفوك ومفتوحة شوية
      for (let k = 0; k < F.petals; k++) { const pa = (k / F.petals) * TAU + (k % 2) * 0.25, w = F.R * s * 0.55, rr = F.R * s * (k % 2 ? 0.8 : 1), ca = Math.cos(pa), sa = Math.sin(pa), px = -sa, pz = ca;
        const b0 = [tx + ca * 0.004, h, tz + sa * 0.004, C.set(col[0]).clone()], tip = [tx + ca * rr * 0.75, h + rr * 2.1, tz + sa * rr * 0.75, C.set(col[1]).clone()];
        const l = [tx + ca * rr * 0.55 - px * w, h + rr * 1.1, tz + sa * rr * 0.55 - pz * w, C.set(col[0]).clone()], rgt = [tx + ca * rr * 0.55 + px * w, h + rr * 1.1, tz + sa * rr * 0.55 + pz * w, C.set(col[0]).clone()];
        B.tri(b0, l, tip); B.tri(b0, tip, rgt); }
      if (F.stigma) for (let k = 0; k < 3; k++) { const ka = k * TAU / 3 + 0.3; blade(B, tx, tz, F.R * s * 2.3, 0.003, ka, 0.35, F.stigma, '#F0401A', 1, r); } // 3 خيوط الزعفران
      if (F.inner) { const ic = C.set(F.inner).clone(); B.tri([tx - 0.006, h + 0.004, tz, ic], [tx + 0.006, h + 0.004, tz, ic], [tx, h + 0.012, tz + 0.006, ic]); }
    } else if (F.head === 'cluster') { // عنقود: أزهار صغيرة 4 بتلات على راس الساق
      for (let k = 0; k < 9; k++) { const ka = r() * TAU, kd = r() * F.R, ky = h - r() * 0.08 + 0.02, fx = tx + Math.cos(ka) * kd, fz = tz + Math.sin(ka) * kd; petalsFlat(B, fx, ky, fz, 4, 0.011, 0.2, col[0], col[1], null, 0.003, r); }
    } else if (F.head === 'iris') { // سوسن: 3 بتلات نازلة (بلحية صفرة) و3 واكفة
      for (let k = 0; k < 3; k++) { const pa = k * TAU / 3 + r() * 0.2, ca = Math.cos(pa), sa = Math.sin(pa), w = F.R * 0.45, px = -sa, pz = ca, c0 = C.set(col[0]).clone(), c1 = C.set(col[1]).clone();
        B.tri([tx, h, tz, c0], [tx + ca * F.R * 0.6 - px * w, h + 0.01, tz + sa * F.R * 0.6 - pz * w, c1], [tx + ca * F.R * 1.1, h - F.R * 0.5, tz + sa * F.R * 1.1, c1]);
        B.tri([tx, h, tz, c0], [tx + ca * F.R * 1.1, h - F.R * 0.5, tz + sa * F.R * 1.1, c1], [tx + ca * F.R * 0.6 + px * w, h + 0.01, tz + sa * F.R * 0.6 + pz * w, c1]);
        const bc = C.set(F.beard).clone(); B.tri([tx + ca * 0.005, h + 0.003, tz + sa * 0.005, bc], [tx + ca * F.R * 0.5 - px * 0.006, h + 0.004, tz + sa * F.R * 0.5 - pz * 0.006, bc], [tx + ca * F.R * 0.5 + px * 0.006, h + 0.004, tz + sa * F.R * 0.5 + pz * 0.006, bc]);
        const qa = pa + TAU / 6, qc = Math.cos(qa), qs = Math.sin(qa); B.tri([tx - qs * w * 0.6, h, tz + qc * w * 0.6, c0], [tx + qs * w * 0.6, h, tz - qc * w * 0.6, c0], [tx + qc * F.R * 0.25, h + F.R * 1.3, tz + qs * F.R * 0.25, c1]); }
    } else if (F.head === 'cushion') { // زعتر: وسادة ورق صغير أخضر رمادي، وفوكها نقاط وردية/بنفسجية
      for (let k = 0; k < 26; k++) { const ka = r() * TAU, kd = Math.sqrt(r()) * F.R, kx = Math.cos(ka) * kd, kz = Math.sin(ka) * kd, ky = (1 - (kd / F.R) ** 2) * h; blade(B, kx, kz, ky + 0.03, 0.012, ka, 0.6, '#58704A', '#8FA07A', 1, r); }
      for (let k = 0; k < 22; k++) { const ka = r() * TAU, kd = Math.sqrt(r()) * F.R * 0.95, kx = Math.cos(ka) * kd, kz = Math.sin(ka) * kd, ky = (1 - (kd / F.R) ** 2) * h + 0.035; petalsFlat(B, kx, ky, kz, 4, 0.008, 0.3, col[0], col[1], null, 0.002, r); }
    }
  }
  return B.geo();
}

export function createMeadowView({ scene, G, U }) {
  const o3 = new Object3D(), col = new Color();
  const base = (amp) => swayMat(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), amp, 0, U);
  const GR = { base: '#4A8331', tip: '#9CC45A', tip2: '#B3CF6A', dry: '#C9BF7A' };
  const TYPES = {
    gS: { geos: [grassClump(11, 34, 0.6, 0.2, 0.46, GR, { segs: 1, wide: 1.9 }), grassClump(12, 30, 0.55, 0.16, 0.4, GR, { dry: 0.3, segs: 1, wide: 2 })], mat: base(0.16), cap: 7000, R: 46, tint: 0.1 },
    gD: { geos: [grassClump(13, 16, 0.45, 0.25, 0.55, { base: '#7C8C4A', tip: '#C9C08A', tip2: '#D8CFA0', dry: '#E2D6A8' }, { dry: 0.5, segs: 1, wide: 1.6 })], mat: base(0.18), cap: 1200, R: 55, tint: 0.08 },
    gT: { geos: [grassClump(21, 30, 0.6, 0.8, 1.35, { base: '#4A7A30', tip: '#93B552', tip2: '#B2C068', dry: '#CDBE7C' }, { segs: 2, wide: 1.8, bend: 0.5, heads: 4, head: '#B8A060', headL: 0.1 }), grassClump(22, 26, 0.55, 0.75, 1.25, { base: '#50782F', tip: '#A2BA5E', tip2: '#BDB96E', dry: '#D6C688' }, { segs: 2, wide: 1.8, bend: 0.6, dry: 0.3, heads: 3, head: '#C9B070' })], mat: base(0.09), cap: 4200, R: 74, tint: 0.1 },
    gW: { geos: [grassClump(31, 22, 0.55, 0.85, 1.15, { base: '#8A8040', tip: '#D9B85A', tip2: '#E6C870', dry: '#F0D68A' }, { segs: 1, wide: 2.2, bend: 0.25, heads: 7, head: '#E0B850', headL: 0.07, stem: '#C9A84E', dry: 0.5 })], mat: base(0.08), cap: 3200, R: 62, tint: 0.07 },
  };
  // 🌾 القصب: بطاقات لحد 105 م، ومن قريب (< 11 م) قصبات حقيقية بالهندسة فوكها
  TYPES.qR = { geos: [reedCardGeo(3), reedCardGeo(8), reedCardGeo(13)], mat: reedCardMat(U), cap: 27000, R: 105, tint: 0.12, full: true, hi: 'qRh' };
  TYPES.qRh = { geos: [reedClumpGeo(5), reedClumpGeo(9), reedClumpGeo(17)], mat: reedHiMat(U), cap: 360, R: 11, tint: 0.1, full: true, only: true };
  for (const id of Object.keys(FLOWERS)) TYPES['f_' + id] = { geos: [flowerClump(id, 101), flowerClump(id, 202), flowerClump(id, 303)], mat: base(0.14), cap: 1500, R: 58, tint: 0.05 };
  const IM = {};
  for (const [t, T] of Object.entries(TYPES)) {
    IM[t] = T.geos.map((g) => { const im = new InstancedMesh(g, T.mat, Math.ceil(T.cap / T.geos.length)); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.setColorAt(0, col.setScalar(1)); scene.add(im); return im; });
  }
  let at = null;
  const RMAX = Math.max(...Object.values(TYPES).map((T) => T.R));
  // ⚡ الخلايا الجديدة (كل وحدة ~6 ملي ث) چانت تنحسب كلها بنفس الفريم كل 6 م ⇒ تقطيع 30–110 ملي ث وانت تركض.
  //    هسه: نحسبها مقدّماً (لحد 3 خلايا ورا حافة الرؤية) بشوية ملي ثواني بكل فريم، الأقرب أول، والتعبئة بس من الجاهز
  let pfAt = null, pf = [], nearNew = false, lastRB = 0, vis = true;
  const has = (ci, cj) => (G.meadowHas ? G.meadowHas(ci, cj) : false);
  function prefetch(cx, cz, budget) {
    const MC = G.MC, R = RMAX + MC * 3;
    if (!pfAt || Math.abs(cx - pfAt[0]) + Math.abs(cz - pfAt[1]) > MC / 2) {
      pfAt = [cx, cz]; pf = []; const ci0 = Math.floor((cx - R) / MC), ci1 = Math.floor((cx + R) / MC), cj0 = Math.floor((cz - R) / MC), cj1 = Math.floor((cz + R) / MC);
      for (let ci = ci0; ci <= ci1; ci++) for (let cj = cj0; cj <= cj1; cj++) { const d = Math.hypot((ci + 0.5) * MC - cx, (cj + 0.5) * MC - cz); if (d <= R && !has(ci, cj)) pf.push([d, ci, cj]); }
      pf.sort((p, q) => p[0] - q[0]);
    }
    const t0 = performance.now(); let k = 0;
    while (k < pf.length && performance.now() - t0 < budget) { const [d, ci, cj] = pf[k++]; if (!has(ci, cj)) { G.meadowCell(ci, cj); if (d <= RMAX + MC) nearNew = true; } }
    if (k) pf.splice(0, k);
  }
  function update(cx, cz, force = false, budget = 2) {
    if (!vis && !force) return; // (الحشيش مطفي بالجودة الخفيفة: لا نحسب ولا نعبّي)
    if (!force) prefetch(cx, cz, budget);
    const now = performance.now(), moved = !at || Math.hypot(cx - at[0], cz - at[1]) >= 6;
    if (!force && !moved && !(nearNew && now - lastRB > 250)) return;
    at = [cx, cz]; nearNew = false; lastRB = now;
    const n = {}; for (const t in IM) n[t] = IM[t].map(() => 0);
    const MC = G.MC, ci0 = Math.floor((cx - RMAX) / MC), ci1 = Math.floor((cx + RMAX) / MC), cj0 = Math.floor((cz - RMAX) / MC), cj1 = Math.floor((cz + RMAX) / MC);
    for (let ci = ci0; ci <= ci1; ci++) for (let cj = cj0; cj <= cj1; cj++) {
      const ccx = (ci + 0.5) * MC, ccz = (cj + 0.5) * MC; if (Math.hypot(ccx - cx, ccz - cz) > RMAX + MC) continue;
      if (!force && !has(ci, cj)) { nearNew = true; continue; } // (بعدها ما جاهزة: تنضاف بالفريمات الجاية)
      for (const it of G.meadowCell(ci, cj).items) {
        const T = TYPES[it.t]; if (!T || T.only) continue; const d = Math.hypot(it.x - cx, it.z - cz); if (d > T.R) continue;
        const vi = Math.floor(hash2(it.x * 1.3, it.z * 0.7) * T.geos.length) % T.geos.length, im = IM[it.t][vi]; if (n[it.t][vi] >= im.instanceMatrix.count) continue;
        const fade = T.full ? 1 : clamp((T.R - d) / 14, 0, 1); // يكبر بهدوء على الحافة (بلا ظهور مفاجئ)
        o3.position.set(it.x, it.y, it.z); o3.rotation.set(0, it.ry, 0); o3.scale.set(it.s, it.s * (0.25 + 0.75 * fade), it.s); o3.updateMatrix();
        const k = n[it.t][vi]++; im.setMatrixAt(k, o3.matrix); im.setColorAt(k, col.setScalar(1).offsetHSL((hash2(it.z, it.x) - 0.5) * 0.02, 0, (hash2(it.x, it.z) - 0.5) * T.tint));
        if (T.hi && d < TYPES[T.hi].R) { const H2 = TYPES[T.hi], hv = vi % H2.geos.length, him = IM[T.hi][hv]; if (n[T.hi][hv] < him.instanceMatrix.count) { const kh = n[T.hi][hv]++; him.setMatrixAt(kh, o3.matrix); him.setColorAt(kh, col); } }
      }
    }
    for (const t in IM) IM[t].forEach((im, vi) => { im.count = n[t][vi]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });
  }
  function setVisible(v) { if (v && !vis) at = null; vis = v; for (const t in IM) for (const im of IM[t]) im.visible = v; }
  return { update, setVisible, IM, TYPES };
}
