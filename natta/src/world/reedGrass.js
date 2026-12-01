// 🌾 القصب (Phragmites australis — قصب الأهوار): أطول وأكثف حشيش طبيعي بالعراق.
// الحقيقي: سيقان مجوّفة واقفة 1.5–4 م (قطرها 0.5–1.5 سم)، ورق شريطي 20–60 سم × 1–3 سم متناوب على النص الفوگاني ومتدلّي من راسه،
// وريشة (عنقود زهر) 20–40 سم بنفسجية مسمرّة تصير فضية/بنية لمن تنضج، ويطلع بمجاميع كثيفة جداً بالهور وعلى ضفاف الأنهار والبحيرات.
// الرسم بثلث طبقات (حتى يبقى كثيف وخفيف):
//   قريب (< 11 م): سيقان وورق وريش حقيقية بالهندسة + بطاقات القصب حواليها.
//   وسط (< 105 م): «بطاقات قصب» متصالبة مرسوم عليها عشرات السيقان والورق والريش (مثل الألعاب الكبيرة).
//   بعيد (90–480 م): بقع قصب عريضة تتلاشى بهدوء لمن تقرب.
import { BufferGeometry, BufferAttribute, Color, MeshLambertMaterial, DoubleSide } from 'three';
import { canvasTex, rng, TAU, lerp, swayMat } from '../lib3d.js';

const C = new Color();
let TEX = null, TEXF = null;
/** رسم القصب على لوحة: bold = أسمك (للبعيد حتى ما يخف بالتصغير) */
function drawReeds(x, W, H, bold, seed) {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const LEAF = ['#4F7A2A', '#5E8A30', '#6E9A38', '#7DA542', '#8CAE4C'], DRY = ['#B8A46A', '#C8B477', '#A89060'], PL = ['#6E4E52', '#7B5A5E', '#8E6E62', '#A08672', '#C6B79C', '#D6CBB2'];
  const stems = [], N = bold ? 34 : 26;
  for (let i = 0; i < N; i++) { const bx = 14 + r() * (W - 28), top = H * (0.03 + r() * 0.22), lean = (r() - 0.35) * W * 0.07; stems.push({ bx, top, lean, dry: r() < 0.18, ph: r() }); }
  stems.sort((a, b) => a.ph - b.ph);
  // تحت: سيقان قديمة يابسة وورق متكسّر (يثبّت القصب بالأرض)
  for (let i = 0; i < (bold ? 70 : 50); i++) { const bx = r() * W, h = H * (0.08 + r() * 0.2); x.strokeStyle = DRY[(r() * 3) | 0]; x.lineWidth = (1.5 + r() * 2) * (bold ? 1.8 : 1); x.beginPath(); x.moveTo(bx, H); x.lineTo(bx + (r() - 0.5) * 40, H - h); x.stroke(); }
  const at = (st, t) => [st.bx + st.lean * t * t, H - (H - st.top) * t]; // t: 0 تحت → 1 راس
  for (const st of stems) {
    // الساق: أخضر مصفر تحت ← أفتح فوك
    const g = x.createLinearGradient(0, H, 0, st.top); g.addColorStop(0, st.dry ? '#9C8A58' : '#6F7E3A'); g.addColorStop(1, st.dry ? '#C9B27A' : '#A7B060');
    x.strokeStyle = g; x.lineWidth = (2.6 + r() * 1.6) * (bold ? 2 : 1); x.beginPath(); x.moveTo(st.bx, H); x.quadraticCurveTo(st.bx + st.lean * 0.3, H - (H - st.top) * 0.55, ...at(st, 1)); x.stroke();
    // الورق: متناوب، يطلع مايل لفوك ويتدلّى من راسه، ويضعف للراس
    const nl = 6 + ((r() * 4) | 0);
    for (let k = 0; k < nl; k++) { const t = 0.28 + 0.62 * (k / nl) + r() * 0.05, [px, py] = at(st, t), side = k % 2 ? 1 : -1, L = (70 + r() * 90) * (1 - t * 0.35) * (bold ? 1.15 : 1), w = (7 + r() * 5) * (bold ? 1.7 : 1);
      const ex = px + side * L * (0.75 + r() * 0.25), ey = py - L * (0.05 + r() * 0.35) + L * 0.45 * r(), cx = px + side * L * 0.35, cy = py - L * (0.45 + r() * 0.3);
      x.fillStyle = st.dry || r() < 0.15 ? DRY[(r() * 3) | 0] : LEAF[(r() * 5) | 0];
      x.beginPath(); x.moveTo(px, py + w * 0.5); x.quadraticCurveTo(cx, cy + w * 0.6, ex, ey); x.quadraticCurveTo(cx, cy - w * 0.6, px, py - w * 0.5); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(230,240,190,0.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(cx, cy, ex, ey); x.stroke(); }
    // الريشة: عنقود ناعم متدلّي لجهة الهوا (بنفسجي مسمر ← فضي)
    const [tx, ty] = at(st, 1), pl = (55 + r() * 45) * (bold ? 1.2 : 1), dir = st.lean >= 0 ? 1 : -1;
    for (let k = 0; k < (bold ? 90 : 70); k++) { const u = r(), sx = tx + dir * u * pl * 0.25, sy = ty + u * pl * 0.6, a = (dir > 0 ? 0.5 : -0.5) + (r() - 0.5) * 1.3, l = 10 + r() * 26;
      x.strokeStyle = PL[(r() * 6) | 0]; x.globalAlpha = 0.85; x.lineWidth = (1.2 + r() * 1.4) * (bold ? 1.8 : 1); x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.sin(a) * l, sy + Math.cos(a) * l * 0.9); x.stroke(); }
    x.globalAlpha = 1;
  }
}
export function reedTex() { return TEX || (TEX = canvasTex(512, 1024, (x, w, h) => drawReeds(x, w, h, false, 4242))); }
export function reedTexFar() { return TEXF || (TEXF = canvasTex(512, 1024, (x, w, h) => drawReeds(x, w, h, true, 777), [1, 1])); }

/** بطاقات متصالبة: n بطاقة بعرض W وطول H، و reps = تكرار الرسمة على العرض */
function crossCards(n, W, H, reps, seed) {
  const r = rng(seed), P = [], N = [], UV = [], CL = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI + (r() - 0.5) * 0.3, dx = Math.cos(a) * W / 2, dz = Math.sin(a) * W / 2, ox = (r() - 0.5) * W * 0.12, oz = (r() - 0.5) * W * 0.12, k = 0.9 + r() * 0.15;
    const q = [[-dx + ox, -0.15, -dz + oz, 0, 0], [dx + ox, -0.15, dz + oz, reps, 0], [dx + ox, H * k, dz + oz, reps, 1], [-dx + ox, -0.15, -dz + oz, 0, 0], [dx + ox, H * k, dz + oz, reps, 1], [-dx + ox, H * k, -dz + oz, 0, 1]];
    for (const [x, y, z, u, v] of q) { P.push(x, y, z); UV.push(u, v); const sh = 0.78 + 0.3 * v; CL.push(sh, sh, sh); const l = Math.hypot(x * 0.25, 1, z * 0.25); N.push(x * 0.25 / l, 1 / l, z * 0.25 / l); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(UV), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(CL), 3)); g.computeBoundingSphere(); return g;
}
export const reedCardGeo = (seed) => crossCards(3, 1.9, 3.3, 1, seed); // كتلة قصب ~2 م
export const reedPatchGeo = () => crossCards(3, 9, 3.2, 4, 5); // بقعة قصب ~9 م (للبعيد)

/** 🌾 قصبات حقيقية بالهندسة (للقريب): ساق مجوّف + ورق شريطي متدلّي + ريشة */
export function reedClumpGeo(seed, n = 10) {
  const r = rng(seed), P = [], CL = [], N = [];
  const v = (x, y, z, c) => { P.push(x, y, z); CL.push(c.r, c.g, c.b); const l = Math.hypot(x * 0.3, 1, z * 0.3); N.push(x * 0.3 / l, 1 / l, z * 0.3 / l); };
  const tri = (a, b, c) => { v(...a); v(...b); v(...c); };
  const col = (h) => new Color(h);
  for (let i = 0; i < n; i++) {
    const a0 = r() * TAU, d0 = Math.sqrt(r()) * 0.4, bx = Math.cos(a0) * d0, bz = Math.sin(a0) * d0, h = lerp(2.5, 3.7, r()), la = r() * TAU, lean = 0.04 + r() * 0.1, dry = r() < 0.15;
    const at = (t) => [bx + Math.cos(la) * lean * h * t * t, h * t, bz + Math.sin(la) * lean * h * t * t];
    const cS0 = col(dry ? '#8C7A4C' : '#5E7034'), cS1 = col(dry ? '#C2AC72' : '#9FAE5A'), rad = lerp(0.005, 0.008, r());
    // الساق: موشور 3 وجوه بـ4 قطع
    for (let s = 0; s < 4; s++) { const t0 = s / 4, t1 = (s + 1) / 4, p0 = at(t0), p1 = at(t1), c0 = cS0.clone().lerp(cS1, t0), c1 = cS0.clone().lerp(cS1, t1), r0 = rad * (1 - t0 * 0.5), r1 = rad * (1 - t1 * 0.5);
      for (let k = 0; k < 3; k++) { const b0 = (k / 3) * TAU, b1 = ((k + 1) / 3) * TAU, A = [p0[0] + Math.cos(b0) * r0, p0[1], p0[2] + Math.sin(b0) * r0, c0], B = [p0[0] + Math.cos(b1) * r0, p0[1], p0[2] + Math.sin(b1) * r0, c0], Cc = [p1[0] + Math.cos(b1) * r1, p1[1], p1[2] + Math.sin(b1) * r1, c1], D = [p1[0] + Math.cos(b0) * r1, p1[1], p1[2] + Math.sin(b0) * r1, c1];
        tri(A, B, Cc); tri(A, Cc, D); } }
    // الورق: 6–8 متناوبة على النص الفوگاني، 35–55 سم × ~2 سم، تطلع وتتدلّى
    const nl = 6 + ((r() * 3) | 0);
    for (let k = 0; k < nl; k++) { const t = 0.3 + 0.6 * (k / nl), p = at(t), ang = la + (k % 2 ? Math.PI : 0) + (r() - 0.5) * 1.1, dx = Math.cos(ang), dz = Math.sin(ang), L = lerp(0.35, 0.55, r()) * (1 - t * 0.3), w = lerp(0.009, 0.013, r());
      const lc0 = col(dry || r() < 0.12 ? '#B39E62' : ['#4F7A2A', '#5E8A30', '#6E9A38'][(r() * 3) | 0]), lc1 = lc0.clone().lerp(col('#A9C060'), 0.35), pz = -dx, px = dz; let prev = null;
      for (let s = 0; s <= 4; s++) { const u = s / 4, ww = w * (1 - u * 0.9), x = p[0] + dx * L * 0.9 * u, y = p[1] + L * (0.5 * u - 0.85 * u * u), z = p[2] + dz * L * 0.9 * u, c = lc0.clone().lerp(lc1, u), Lp = [x - px * ww, y, z - pz * ww, c], Rp = [x + px * ww, y, z + pz * ww, c];
        if (prev) { tri(prev[0], prev[1], Rp); tri(prev[0], Rp, Lp); } prev = [Lp, Rp]; } }
    // الريشة: 7 خصل ناعمة متدلّية (بنفسجي مسمر ← فضي)
    const tp = at(1), pc0 = col(['#6E4E52', '#7B5A5E', '#8E6E62'][(r() * 3) | 0]), pc1 = col('#CDBFA2');
    for (let k = 0; k < 7; k++) { const ang = la + (r() - 0.5) * 1.6, dx = Math.cos(ang), dz = Math.sin(ang), L = lerp(0.18, 0.3, r()), w = 0.012, px = dz, pz = -dx, base = [tp[0], tp[1] - k * 0.025, tp[2]];
      const m = [base[0] + dx * L * 0.45, base[1] - L * 0.25, base[2] + dz * L * 0.45], e = [base[0] + dx * L * 0.7, base[1] - L * 0.75, base[2] + dz * L * 0.7];
      tri([base[0] - px * w * 0.4, base[1], base[2] - pz * w * 0.4, pc0], [base[0] + px * w * 0.4, base[1], base[2] + pz * w * 0.4, pc0], [m[0] + px * w, m[1], m[2] + pz * w, pc0.clone().lerp(pc1, 0.5)]);
      tri([base[0] - px * w * 0.4, base[1], base[2] - pz * w * 0.4, pc0], [m[0] + px * w, m[1], m[2] + pz * w, pc0.clone().lerp(pc1, 0.5)], [m[0] - px * w, m[1], m[2] - pz * w, pc0.clone().lerp(pc1, 0.5)]);
      tri([m[0] - px * w, m[1], m[2] - pz * w, pc0.clone().lerp(pc1, 0.5)], [m[0] + px * w, m[1], m[2] + pz * w, pc0.clone().lerp(pc1, 0.5)], [e[0], e[1], e[2], pc1]); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(CL), 3)); g.computeBoundingSphere(); return g;
}

export const reedCardMat = (U) => swayMat(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, map: reedTex(), alphaTest: 0.42 }), 0.012, 0.5, U);
export const reedHiMat = (U) => swayMat(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 0.012, 0.5, U);
/** بقع البعيد: تتلاشى (تنقيط) قبل 105 م حتى ما تتطابق ويا البطاقات القريبة */
export function reedPatchMat() {
  const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, map: reedTexFar(), alphaTest: 0.4 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vRW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 w4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          w4 = instanceMatrix * w4;
        #endif
        vRW = (modelMatrix * w4).xyz; }`);
    sh.fragmentShader = 'varying vec3 vRW;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float dd = distance(vRW.xz, cameraPosition.xz), f = clamp((dd - 88.0) / 20.0, 0.0, 1.0);
        if (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > f) discard; }`);
  };
  m.customProgramCacheKey = () => 'reedPatchFade';
  return m;
}
