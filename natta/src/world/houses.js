/**
 * 🏠 بيت الحوش العراقي (قرية الطين): نفس المخطط يبني الجدران للتصادم، والسطوح للمشي، والرسم.
 *
 * الإحداثيات محلية: u على عرض البيت (الباب الكبير على +u، صوب الوادي)، v على عمقه، y من أرضية البيت.
 * - الغرف: صف غرف ورا (u سالب) مقسوم لغرفتين، وغرفة خزن على الجنب (v سالب)، والحوش بالنص مكشوف.
 * - الأبواب: فتحات بعرض 1 م وارتفاع 2.1 م (فوكها عتبة). الشبابيك: جدار لحد 1 م، فتحة لحد 2 م، وفوكها جدار.
 * - الدرج: 10 درجات (كل وحدة 0.32 م) يم حايط غرفة الخزن، يطلّعك لسطحها، والسطوح متصلة.
 * - السطح: محجر (حايط واطي 0.9 م) على الحواف، وفتحة يم رأس الدرج.
 * - الأثاث ساتر: تخت، صندوق، دولاب، أكياس، تنّور، وحِب ماي.
 *
 * يرجّع: boxes [{u, v, w, d, y0, h, part}] — كلها صلبة (التصادم يعرف ارتفاعها)،
 *        plats [{u, v, w, d, y}] — سطوح تمشي عليها (درجات وسطوح)،
 *        circles [{u, v, r, y0, h, part}]، doors [{u, v, nu, nv}] (وين الباب ووجهه للخارج)، rooms [{u, v, w, d, name}]
 */
export const WALL_H = 3.2, WALL_T = 0.3, DOOR_W = 1.0, DOOR_H = 2.1, WIN_W = 0.8, SILL = 1.0, WIN_TOP = 2.0, STEP_RISE = 0.32, STEP_RUN = 0.6, PARA_H = 0.9;

export function houseLayout(st) {
  const W = st.w, D = st.d, H = WALL_H, T = WALL_T, boxes = [], plats = [], circles = [], doors = [], rooms = [];
  const B = (u, v, w, d, y0, h, part) => { if (w > 0.01 && d > 0.01 && h > 0.01) boxes.push({ u, v, w, d, y0, h, part }); };
  /**
   * حايط مستقيم من (a) لـ (b) على محور واحد مع فتحات: openings = [{at, w, kind: 'door'|'win'|'gate', top?}]
   * axis 'v': الحايط على u ثابت ويمشي على v. axis 'u': على v ثابت ويمشي على u.
   */
  function wall(axis, fixed, a, b, openings = [], h = H, part = 'wall') {
    const ops = openings.slice().sort((p, q) => p.at - q.at);
    let cur = a;
    const seg = (s0, s1, y0, hh) => { const c = (s0 + s1) / 2, L = s1 - s0; if (axis === 'v') B(fixed, c, T, L, y0, hh, part); else B(c, fixed, L, T, y0, hh, part); };
    for (const o of ops) {
      const s0 = o.at - o.w / 2, s1 = o.at + o.w / 2;
      seg(cur, s0, 0, h);
      if (o.kind === 'win') { seg(s0, s1, 0, SILL); seg(s0, s1, WIN_TOP, h - WIN_TOP); }
      else { const top = o.top || DOOR_H; seg(s0, s1, top, h - top); }
      cur = s1;
    }
    seg(cur, b, 0, h);
  }
  const u0 = -W / 2, u1 = W / 2, v0 = -D / 2, v1 = D / 2;
  if (W < 10 || D < 10) { // بيت صغير (بيت الحارس): غرفة وحدة، باب، شبابيك، سطح بلا درج
    wall('v', u1 - T / 2, v0, v1, [{ at: 0, w: DOOR_W, kind: 'door' }, { at: D * 0.3, w: WIN_W, kind: 'win' }]);
    wall('v', u0 + T / 2, v0, v1, [{ at: 0, w: WIN_W, kind: 'win' }]);
    wall('u', v0 + T / 2, u0 + T, u1 - T, [{ at: 0, w: WIN_W, kind: 'win' }]);
    wall('u', v1 - T / 2, u0 + T, u1 - T, []);
    plats.push({ u: 0, v: 0, w: W, d: D, y: H, roof: true });
    for (const [u, v, w, d] of [[0, v0 + 0.12, W, 0.25], [0, v1 - 0.12, W, 0.25], [u0 + 0.12, 0, 0.25, D], [u1 - 0.12, 0, 0.25, D]]) B(u, v, w, d, H, PARA_H, 'para');
    doors.push({ u: u1, v: 0, nu: 1, nv: 0, lu: u1 - T / 2, lv: 0, w: DOOR_W, top: DOOR_H }); rooms.push({ u: 0, v: 0, w: W - 2 * T, d: D - 2 * T, name: 'الغرفة' });
    B(u0 + 1.2, v1 - 0.8, 1.9, 0.9, 0, 0.45, 'bed'); B(u0 + 0.5, v0 + 1.2, 0.55, 1.3, 0, 1.9, 'cupboard');
    return { boxes, plats, circles, doors, rooms, W, D };
  }
  const RB = 4.0, RS = 3.5; // عمق الغرف الخلفية، وعمق غرفة الخزن
  const ub = u0 + RB, vs = v0 + RS; // وجه الغرف الخلفية على الحوش، ووجه غرفة الخزن
  // الحيطان الخارجية
  const gateV = D * 0.22;
  wall('v', u1 - T / 2, v0, v1, [{ at: gateV, w: 1.5, kind: 'gate', top: 2.5 }, { at: v0 + RS / 2, w: WIN_W, kind: 'win' }], H, 'wall'); // الواجهة: بوابة الحوش + شباك غرفة الخزن
  wall('v', u0 + T / 2, v0, v1, [{ at: -D / 4, w: WIN_W, kind: 'win' }, { at: D / 4, w: WIN_W, kind: 'win' }]); // ظهر البيت: شبابيك الغرفتين
  wall('u', v0 + T / 2, u0 + T, u1 - T, [{ at: (ub + u1) / 2, w: WIN_W, kind: 'win' }]); // جنب غرفة الخزن
  wall('u', v1 - T / 2, u0 + T, u1 - T, [{ at: u0 + RB / 2, w: WIN_W, kind: 'win' }]); // الجنب الثاني (حايط الحوش + شباك الغرفة)
  // الغرف الخلفية: وجهها على الحوش (u = ub) بباب وشباك لكل غرفة، وحايط بينهن
  const dA = (vs + v1) / 2; // نص المسافة اللي مكشوفة على الحوش
  wall('v', ub, vs, v1 - T, [{ at: dA - 1.6, w: DOOR_W, kind: 'door' }, { at: dA + 1.6, w: DOOR_W, kind: 'door' }, { at: v1 - T - 0.9, w: WIN_W, kind: 'win' }]);
  wall('u', dA, u0 + T, ub - T / 2, []); // الحايط بين الغرفتين
  wall('v', ub, v0 + T, vs, []); // الحايط بين غرفة النوم وغرفة الخزن
  // غرفة الخزن: وجهها على الحوش (v = vs) بباب بين الغرف الخلفية والدرج (الدرج ياخذ باقي الحايط)
  const N = Math.round(H / STEP_RISE), uStart = u1 - T - 0.2, uTop0 = uStart - N * STEP_RUN, uTop1 = uTop0 + STEP_RUN;
  const dFree0 = ub + T / 2 + 0.15, dFree1 = uTop0 - 0.15, sDoor = dFree1 - dFree0 >= DOOR_W + 0.1 ? (dFree0 + dFree1) / 2 : null;
  wall('u', vs, ub + T / 2, u1 - T, sDoor != null ? [{ at: sDoor, w: DOOR_W, kind: 'door' }] : []);
  doors.push({ u: u1, v: gateV, nu: 1, nv: 0, gate: true, lu: u1 - T / 2, lv: gateV, w: 1.5, top: 2.5 });
  doors.push({ u: ub, v: dA - 1.6, nu: 1, nv: 0, lu: ub, lv: dA - 1.6, w: DOOR_W, top: DOOR_H }, { u: ub, v: dA + 1.6, nu: 1, nv: 0, lu: ub, lv: dA + 1.6, w: DOOR_W, top: DOOR_H });
  if (sDoor != null) doors.push({ u: sDoor, v: vs, nu: 0, nv: 1, lu: sDoor, lv: vs, w: DOOR_W, top: DOOR_H });
  rooms.push({ u: (u0 + ub) / 2, v: (vs + dA) / 2 - 1.75, w: RB - T, d: dA - v0 - T, name: 'غرفة النوم' });
  rooms.push({ u: (u0 + ub) / 2, v: (dA + v1) / 2, w: RB - T, d: v1 - dA - T, name: 'غرفة الضيوف' });
  rooms.push({ u: (ub + u1) / 2, v: (v0 + vs) / 2, w: u1 - ub - T, d: RS - T, name: 'غرفة الخزن' });
  // الدرج: لاصگ بحايط غرفة الخزن من جهة الحوش، يبدي يم الواجهة ويصعد صوب الغرف الخلفية، وآخر درجة بمستوى السطح
  const sv = vs + T / 2 + 0.6, sw = 1.2;
  for (let k = 1; k <= N; k++) { const uc = uStart - (k - 0.5) * STEP_RUN; B(uc, sv, STEP_RUN, sw, 0, k * STEP_RISE, 'step'); plats.push({ u: uc, v: sv, w: STEP_RUN, d: sw, y: k * STEP_RISE, step: true }); }
  // السطوح: الغرف الخلفية + غرفة الخزن (متصلة بالزاوية)
  plats.push({ u: (u0 + ub) / 2, v: 0, w: RB + T / 2, d: D, y: H, roof: true });
  plats.push({ u: (ub + u1) / 2, v: (v0 + vs) / 2, w: u1 - ub, d: RS + T / 2, y: H, roof: true });
  // المحجر: الحواف الخارجية كلها، والحافة على الحوش (إلا فتحة رأس الدرج)
  const P = (u, v, w, d) => B(u, v, w, d, H, PARA_H, 'para');
  P(u0 + 0.12, 0, 0.25, D); // ظهر
  P((u0 + ub) / 2, v1 - 0.12, RB, 0.25); P((u0 + u1) / 2, v0 + 0.12, W, 0.25); // الجنبين
  P(u1 - 0.12, (v0 + vs) / 2, 0.25, RS); // واجهة غرفة الخزن
  P(ub + 0.12, (vs + v1) / 2, 0.25, v1 - vs); // حافة الغرف الخلفية على الحوش
  { const gap0 = uTop0 - 0.2, gap1 = uTop1 + 0.9; // حافة غرفة الخزن على الحوش، بفتحة رأس الدرج
    const a0 = ub + 0.25, b0 = Math.max(a0, gap0), a1 = Math.min(u1, gap1), b1 = u1;
    if (b0 - a0 > 0.05) P((a0 + b0) / 2, vs + 0.12, b0 - a0, 0.25);
    if (b1 - a1 > 0.05) P((a1 + b1) / 2, vs + 0.12, b1 - a1, 0.25); }
  // الأثاث (ساتر): تخت وصندوق بغرفة النوم، دولاب وحصيرة بغرفة الضيوف، أكياس وجرار بالخزن، تنّور وحِب ماي بالحوش
  B(u0 + T + 0.5, (v0 + dA) / 2, 0.9, 1.9, 0, 0.45, 'bed');
  B(ub - 0.6, v0 + T + 0.5, 0.7, 1.0, 0, 0.7, 'chest');
  B(u0 + T + 0.3, dA + 1.0, 0.5, 1.3, 0, 1.9, 'cupboard');
  B((ub + u1) / 2 + 0.6, v0 + T + 0.45, 0.8, 0.8, 0, 0.8, 'sack'); B((ub + u1) / 2 + 1.5, v0 + T + 0.45, 0.8, 0.8, 0, 0.8, 'sack');
  circles.push({ u: u1 - T - 1.0, v: v1 - T - 1.0, r: 0.55, y0: 0, h: 0.95, part: 'tannour' });
  circles.push({ u: ub + 0.8, v: v1 - T - 0.6, r: 0.35, y0: 0, h: 1.0, part: 'jar' });
  return { boxes, plats, circles, doors, rooms, W, D, stairs: { u0: uTop0, u1: uStart, v: sv, w: sw } };
}

/** 🚪 فردة الباب المسدودة (محلي): لوح رقيق بنص فتحة الحايط */
export function doorLeaf(d) { const th = 0.1, w = d.w - 0.04; return d.nu ? { u: d.lu, v: d.lv, w: th, d: w, h: d.top } : { u: d.lu, v: d.lv, w, d: th, h: d.top }; }

/** محلي ← عالم (نفس دوران التصادم بـ geo.js: x = u·c − v·s، z = u·s + v·c) */
export function toWorld(st, u, v) { const c = Math.cos(st.rot || 0), s = Math.sin(st.rot || 0); return { x: st.x + u * c - v * s, z: st.z + u * s + v * c }; }

// ================================================================ بنايات ثانية تندخل (نفس الشكل: boxes/plats/circles/doors/rooms)
// كل وحدة إلها part يحدد مادتها: wood (خشب: الطلقة تعبره جزئياً)، reed (قصب: يخفي وما يحمي)، mud/wall/lwall (طين وحجر: يوگف)
// box.r = دوران إضافي (للدرج اللولبي ودائرة المنارة). door.noLeaf = فتحة بلا فردة (مدخل المضيف والچايخانة)
function kit(T) {
  const boxes = [], plats = [], circles = [], doors = [], rooms = [];
  const B = (u, v, w, d, y0, h, part, r) => { if (w > 0.01 && d > 0.01 && h > 0.01) boxes.push(r ? { u, v, w, d, y0, h, part, r } : { u, v, w, d, y0, h, part }); };
  function wall(axis, fixed, a, b, openings, h, part) {
    let cur = a; const seg = (s0, s1, y0, hh) => { const c = (s0 + s1) / 2, L = s1 - s0; if (axis === 'v') B(fixed, c, T, L, y0, hh, part); else B(c, fixed, L, T, y0, hh, part); };
    for (const o of openings.slice().sort((p, q) => p.at - q.at)) { const s0 = o.at - o.w / 2, s1 = o.at + o.w / 2; seg(cur, s0, 0, h); if (o.kind === 'win') { seg(s0, s1, 0, SILL); seg(s0, s1, WIN_TOP, h - WIN_TOP); } else seg(s0, s1, o.top, h - o.top); cur = s1; }
    seg(cur, b, 0, h);
  }
  return { boxes, plats, circles, doors, rooms, B, wall };
}

/** 🛖 كوخ الحطّاب (4 × 5 م): خشب، باب على +u، شباكين، تخت وصندوق وطاولة وصوبة */
export function hutLayout(st) {
  const W = st.w, D = st.d, H = 2.4, T = 0.15, K = kit(T), u0 = -W / 2, u1 = W / 2, v0 = -D / 2, v1 = D / 2;
  K.wall('v', u1 - T / 2, v0, v1, [{ at: 0, w: 0.9, kind: 'door', top: 1.9 }], H, 'wood');
  K.wall('v', u0 + T / 2, v0, v1, [{ at: 0.4, w: 0.7, kind: 'win' }], H, 'wood');
  K.wall('u', v0 + T / 2, u0 + T, u1 - T, [{ at: 0.3, w: 0.7, kind: 'win' }], H, 'wood');
  K.wall('u', v1 - T / 2, u0 + T, u1 - T, [], H, 'wood');
  K.doors.push({ u: u1, v: 0, nu: 1, nv: 0, gate: true, lu: u1 - T / 2, lv: 0, w: 0.9, top: 1.9 });
  K.rooms.push({ u: 0, v: 0, w: W - 2 * T, d: D - 2 * T, name: 'الكوخ' });
  K.B(u0 + T + 0.45, v1 - T - 0.95, 0.9, 1.9, 0, 0.45, 'bed');
  K.B(u0 + T + 0.3, v0 + T + 0.55, 0.6, 0.9, 0, 0.6, 'chest');
  K.B(0.55, v0 + T + 0.55, 0.8, 0.8, 0, 0.75, 'table');
  K.circles.push({ u: u1 - T - 0.45, v: v1 - T - 0.45, r: 0.28, y0: 0, h: 0.8, part: 'stove' });
  return { ...K, W, D, H };
}

/** 🛶 صريفة القصب (مدخل وحد على +v) والمضيف (مفتوح من الطرفين): القوس من القصب، والتصادم حيطان جوّه القوس */
export function archLayout(st) {
  const mud = st.kind === 'mudhif', hw = st.w / 2, wi = hw - (mud ? 0.55 : 0.4), D = st.d, K = kit(0.3);
  const wh = Math.max(1.6, st.h * Math.sqrt(1 - (wi / hw) ** 2) - 0.1), W = 2 * (wi + 0.15), inner = 2 * wi - 0.3;
  for (const s of [-1, 1]) K.B(s * wi, 0, 0.3, D, 0, wh, 'reed');
  K.doors.push({ u: 0, v: D / 2, nu: 0, nv: 1, gate: true, noLeaf: true, lu: 0, lv: D / 2, w: inner, top: Math.min(st.h - 0.4, 3.2) });
  if (mud) K.doors.push({ u: 0, v: -D / 2, nu: 0, nv: 1, noLeaf: true, lu: 0, lv: -D / 2, w: inner, top: 3.2 });
  else K.B(0, -D / 2 + 0.1, 2 * wi, 0.2, 0, st.h * 0.85, 'reed'); // ظهر الصريفة مسدود
  K.rooms.push({ u: 0, v: 0, w: inner, d: D, name: mud ? 'المضيف' : 'الصريفة' });
  if (mud) { // دواشك على الجنبين (ساتر واطي)، ووجاغ القهوة بالنص ورا
    for (const s of [-1, 1]) for (const v of [-6.2, -2.2, 2.2, 6.2]) K.B(s * (wi - 0.5), v, 0.6, 3.0, 0, 0.35, 'cushion');
    K.circles.push({ u: 0, v: -D / 2 + 3.2, r: 0.55, y0: 0, h: 0.4, part: 'hearth' });
  } else {
    K.B(-(wi - 0.4), -D / 2 + 1.2, 0.5, 0.8, 0, 0.55, 'chest');
    K.circles.push({ u: wi - 0.45, v: -D / 2 + 0.8, r: 0.25, y0: 0, h: 0.6, part: 'jar' });
  }
  return { ...K, W, D, H: st.h };
}

/** ☕ چايخانة الفجر: مفتوحة لقدّام (+u)، حايط ورا وجنبين، تخوت وطاولات (ساتر) */
export function teaLayout(st) {
  const W = st.w, D = st.d, K = kit(0.3);
  K.B(-W / 2, 0, 0.3, D, 0, 3.3, 'wall'); K.B(0, -D / 2, W, 0.3, 0, 3.3, 'wall'); K.B(0, D / 2, W, 0.3, 0, 3.3, 'wall');
  for (let i = 0; i < 3; i++) { K.B(-0.6, -3 + i * 3, 0.6, 1.8, 0, 0.45, 'bench'); K.B(0.6, -3 + i * 3, 0.9, 0.9, 0, 0.7, 'table'); }
  for (const s of [-1, 1]) K.circles.push({ u: W / 2 + 0.6, v: s * (D / 2 - 0.2), r: 0.12, y0: 0, h: 3.3, part: 'column' });
  K.doors.push({ u: W / 2, v: 0, nu: 1, nv: 0, gate: true, noLeaf: true, lu: W / 2, lv: 0, w: D - 0.6, top: 3.2 });
  K.rooms.push({ u: 0, v: 0, w: W - 0.3, d: D - 0.3, name: 'الچايخانة' });
  return { ...K, W, D, H: 3.3 };
}

/**
 * 🗼 منارة الصيادين: باب على +u، درج لولبي (57 درجة × 0.3 م، 15° لكل درجة) حوالين عمود، يطلّعك لغرفة الفانوس (17.4 م)،
 * والشرفة حواليها بمحجر 1 م. فتحة الدرج بالربع (u+، v+) — آخر 6 درجات تحتها.
 */
export const LH = { TOP: 17.4, RISE: 0.3, N: 57, A0: -52.5, DA: 15, RC: 0.95, R_IN: 0.4, R_OUT: 1.5, HATCH: 1.6, GAL: 2.6 };
export function lighthouseLayout(st) {
  const K = kit(0.3), TOP = LH.TOP, seg = (r, y0, h, part, skip0, lint) => { const n = 16, L = 2 * r * Math.tan(Math.PI / n) + 0.06; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, u = r * Math.cos(a), v = r * Math.sin(a); if (i === 0 && skip0) { K.B(u, v, 0.3, L, lint, y0 + h - lint, part, a); continue; } K.B(u, v, 0.3, L, y0, h, part, a); } };
  seg(2.75, 0, 8, 'lwall', true, 2.2); seg(2.35, 8, TOP - 8, 'lwall', false);
  K.doors.push({ u: 2.75, v: 0, nu: 1, nv: 0, gate: true, lu: 2.75, lv: 0, w: 1.0, top: 2.2 });
  K.circles.push({ u: 0, v: 0, r: LH.R_IN, y0: 0, h: TOP, part: 'column' });
  for (let k = 1; k <= LH.N; k++) { const a = ((LH.A0 + LH.DA * k) * Math.PI) / 180, u = LH.RC * Math.cos(a), v = LH.RC * Math.sin(a), y = k * LH.RISE;
    K.plats.push({ u, v, w: LH.R_OUT - LH.R_IN, d: 0.3, y, step: true, r: a }); } // الدرجة سطح بس (عرض 30 سم بالنص): الأعلى بـ 0.6 يصير «حايط» من نفس منطق الصعدة
  // محجر الدرج (r 1.6): من 2.4 م لفوك (تمر من جوّاه بالگاع)، ويصير زجاج غرفة الفانوس، بفتحة للشرفة صوب -u (فوك 17.4 بس)
  { const n = 16, r = 1.6, L = 2 * r * Math.tan(Math.PI / n) + 0.04; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; K.B(r * Math.cos(a), r * Math.sin(a), 0.1, L, 2.4, (i >= 7 && i <= 9 ? TOP : TOP + 1.8) - 2.4, i >= 7 && i <= 9 ? 'lrail' : 'lglass', a); } }
  const G = 2.7, Hh = LH.HATCH; // الشرفة: مربع ناقص فتحة الدرج
  for (const [u, v, w, d] of [[-G / 2, 0, G, 2 * G], [G / 2, -G / 2, G, G], [(Hh + G) / 2, G / 2, G - Hh, G], [Hh / 2, (Hh + G) / 2, Hh, G - Hh]]) K.plats.push({ u, v, w, d, y: TOP, roof: true });
  { const n = 16, L = 2 * LH.GAL * Math.tan(Math.PI / n) + 0.04; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; K.B(LH.GAL * Math.cos(a), LH.GAL * Math.sin(a), 0.12, L, TOP, 1.0, 'rail', a); } }
  K.circles.push({ u: 0, v: 0, r: 0.35, y0: TOP, h: 1.3, part: 'lamp' });
  K.B(0, -2.0, 0.8, 0.5, TOP, 0.55, 'chest'); // صندوق فوك بالشرفة: جايزة اللي يصعد
  K.rooms.push({ u: 0, v: 0, w: 5.4, d: 5.4, name: 'المنارة' });
  return { ...K, W: 5.8, D: 5.8, H: TOP };
}

/** البنايات اللي تندخل، ومخطط كل وحدة */
export const ENTER = new Set(['house', 'hut', 'reedhut', 'mudhif', 'teahouse', 'lighthouse']);
export function siteLayout(st) {
  switch (st.kind) {
    case 'house': return houseLayout(st);
    case 'hut': return hutLayout(st);
    case 'reedhut': case 'mudhif': return archLayout(st);
    case 'teahouse': return teaLayout(st);
    case 'lighthouse': return lighthouseLayout(st);
    default: return null;
  }
}
