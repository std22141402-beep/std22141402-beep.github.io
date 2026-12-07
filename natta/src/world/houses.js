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

export const CELLAR_D = 2.56, RB = 4.0, RS = 3.5; // عمق السرداب (8 درجات)، عمق الغرف الخلفية، وعمق غرفة الخزن
/** 🕳️ السرداب: تحت غرفة النوم بالضبط (داخل حيطانها). محلي: { u, v, hw, hd, depth } — الجزيرة تحفر الگاع بيه */
export function cellarRect(st) {
  const T = WALL_T, u0 = -st.w / 2, v0 = -st.d / 2, ub = u0 + RB, dA = (v0 + RS + st.d / 2) / 2, a0 = u0 + T, a1 = ub - T / 2, b0 = v0 + T, b1 = dA - T / 2;
  return { u: (a0 + a1) / 2, v: (b0 + b1) / 2, hw: (a1 - a0) / 2, hd: (b1 - b0) / 2, depth: CELLAR_D };
}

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
      if (o.kind === 'win') { seg(s0, s1, 0, SILL); seg(s0, s1, WIN_TOP, h - WIN_TOP); shutter(axis, fixed, o.at, o.w); }
      else { const top = o.top || DOOR_H; seg(s0, s1, top, h - top); }
      cur = s1;
    }
    seg(cur, b, 0, h);
  }
  function shutter(axis, fixed, at, w) { const d = axis === 'v' ? { u: fixed, v: at, nu: 1, nv: 0, lu: fixed, lv: at } : { u: at, v: fixed, nu: 0, nv: 1, lu: at, lv: fixed }; doors.push({ ...d, w, top: WIN_TOP - SILL, y: SILL, win: true }); }
  const u0 = -W / 2, u1 = W / 2, v0 = -D / 2, v1 = D / 2;
  if (W < 10 || D < 10) { // بيت صغير (بيت الحارس): غرفة وحدة، باب، شبابيك، سطح بلا درج
    wall('v', u1 - T / 2, v0, v1, [{ at: 0, w: DOOR_W, kind: 'door' }, { at: D * 0.3, w: WIN_W, kind: 'win' }]);
    wall('v', u0 + T / 2, v0, v1, [{ at: 0, w: WIN_W, kind: 'win' }]);
    wall('u', v0 + T / 2, u0 + T, u1 - T, [{ at: 0, w: WIN_W, kind: 'win' }]);
    wall('u', v1 - T / 2, u0 + T, u1 - T, []);
    plats.push({ u: 0, v: 0, w: W, d: D, y: H, roof: true });
    for (const [u, v, w, d] of [[0, v0 + 0.12, W, 0.25], [0, v1 - 0.12, W, 0.25], [u0 + 0.12, 0, 0.25, D], [u1 - 0.12, 0, 0.25, D]]) B(u, v, w, d, H, PARA_H, 'para');
    doors.push({ u: u1, v: 0, nu: 1, nv: 0, gate: true, lu: u1 - T / 2, lv: 0, w: DOOR_W, top: DOOR_H }); rooms.push({ u: 0, v: 0, w: W - 2 * T, d: D - 2 * T, name: 'الغرفة' });
    B(u0 + 1.2, v1 - 0.8, 1.9, 0.9, 0, 0.45, 'bed'); B(u0 + 0.5, v0 + 1.2, 0.55, 1.3, 0, 1.9, 'cupboard');
    return { boxes, plats, circles, doors, rooms, W, D };
  }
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
  const out = { boxes, plats, circles, doors, rooms, W, D, stairs: { u0: uTop0, u1: uStart, v: sv, w: sw } };
  if (st.cellar) { // 🕳️ السرداب: فتحة بغرفة النوم لاصگة بحايط الحوش، درج 7 درجات ينزل، وگاع محفورة (الجزيرة) بحيطان طين وسقف = أرضية الغرفة
    const cr = cellarRect(st), a0 = cr.u - cr.hw, a1 = cr.u + cr.hw, b0 = cr.v - cr.hd, b1 = cr.v + cr.hd, CD = CELLAR_D, RISE = CD / 8, RUN = 0.45, SW = 1.0;
    const h1 = dA - 1.6 - DOOR_W / 2 - 0.15, h0 = h1 - 5 * RUN - 0.1, uc = a1 - SW / 2; // الفتحة فوك أول 5 درجات (الراس ما يدگ بالسقف)
    for (let k = 1; k <= 7; k++) { const vc = h1 - (k - 0.5) * RUN, top = -k * RISE; B(uc, vc, SW, RUN, -CD, CD + top, 'step'); plats.push({ u: uc, v: vc, w: SW, d: RUN, y: top, step: true }); }
    // السقف (أرضية غرفة النوم) بكل مكان إلا الفتحة
    const F = (u0_, u1_, v0_, v1_) => { if (u1_ - u0_ > 0.02 && v1_ - v0_ > 0.02) plats.push({ u: (u0_ + u1_) / 2, v: (v0_ + v1_) / 2, w: u1_ - u0_, d: v1_ - v0_, y: 0, floor: true }); };
    F(a0 - 0.02, a1 - SW, b0 - 0.02, b1 + 0.02); F(a1 - SW, a1 + 0.02, h1, b1 + 0.02); F(a1 - SW, a1 + 0.02, b0 - 0.02, h0);
    // محجر خشب على جنب الفتحة ونهايتها (البداية مفتوحة صوب باب الغرفة)
    B(a1 - SW - 0.04, (h0 + h1) / 2, 0.08, h1 - h0 + 0.08, 0.12, 0.8, 'rail'); B(uc, h0 - 0.04, SW, 0.08, 0.12, 0.8, 'rail'); // (مرفوع 12 سم: راس النازل بالدرج ما يعلگ بيه)
    // حيطان السرداب (تحت حيطان الغرفة بالضبط)
    B(a0 - T / 2, cr.v, T, 2 * cr.hd + 2 * T, -CD, CD, 'cwall'); B(a1 + T / 2, cr.v, T, 2 * cr.hd + 2 * T, -CD, CD, 'cwall');
    B(cr.u, b0 - T / 2, 2 * cr.hw, T, -CD, CD, 'cwall'); B(cr.u, b1 + T / 2, 2 * cr.hw, T, -CD, CD, 'cwall');
    // بالسرداب: صندوق (عدّة مضمونة) وحِبّ ماي وأكياس — ساتر
    B(a0 + 0.45, b0 + 0.6, 0.7, 1.0, -CD, 0.7, 'chest'); B(a0 + 0.5, cr.v + 0.6, 0.8, 0.8, -CD, 0.8, 'sack'); B(a0 + 0.5, cr.v - 0.4, 0.8, 0.8, -CD, 0.8, 'sack');
    circles.push({ u: a1 - 0.45, v: b0 + 0.5, r: 0.35, y0: -CD, h: 1.0, part: 'jar' });
    out.cellar = { u: cr.u, v: cr.v, w: 2 * cr.hw, d: 2 * cr.hd, y: -CD, hatch: { u: uc, v: (h0 + h1) / 2, hw: SW / 2, hd: (h1 - h0) / 2 }, top: { u: uc, v: h1 + 0.45 }, lane: a1 - SW - 0.55, h1, foot: { u: uc, v: h1 - 7 * RUN - 0.2 }, bot: { u: uc, v: h1 - 7 * RUN - 1.3 } }; // (bot: نقطة گدّام الدرج بالسرداب)
  }
  return out;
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
  function wall(axis, fixed, a, b, openings, h, part, Y = 0) { // Y = أرضية الطابق (الطابق الثاني)
    let cur = a; const seg = (s0, s1, y0, hh) => { const c = (s0 + s1) / 2, L = s1 - s0; if (axis === 'v') B(fixed, c, T, L, Y + y0, hh, part); else B(c, fixed, L, T, Y + y0, hh, part); };
    for (const o of openings.slice().sort((p, q) => p.at - q.at)) { const s0 = o.at - o.w / 2, s1 = o.at + o.w / 2; seg(cur, s0, 0, h); if (o.kind === 'win') { seg(s0, s1, 0, SILL); seg(s0, s1, WIN_TOP, h - WIN_TOP); const d = axis === 'v' ? { u: fixed, v: o.at, nu: 1, nv: 0, lu: fixed, lv: o.at } : { u: o.at, v: fixed, nu: 0, nv: 1, lu: o.at, lv: fixed }; doors.push({ ...d, w: o.w, top: WIN_TOP - SILL, y: Y + SILL, win: true }); } else seg(s0, s1, o.top, h - o.top); cur = s1; } // 🪟 كل شباك إله كبنك (يتسجّل بالأبواب: win)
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

/** درج لولبي حوالين عمود (المنارة وأبراج الحصن): n درجة (0.3 م)، آخر 6 بالربع (u+، v+) تحت فتحة السطح */
function spiralStairs(K, n) { const a0 = 82.5 - 15 * n;
  for (let k = 1; k <= n; k++) { const a = ((a0 + 15 * k) * Math.PI) / 180, u = 0.95 * Math.cos(a), v = 0.95 * Math.sin(a); K.plats.push({ u, v, w: 1.1, d: 0.3, y: k * 0.3, step: true, r: a }); }
  return a0; }

/**
 * 🏰 برج الحصن: مكسّر بس ينصعد — فتحة باب صوب ساحة الحصن (+u)، درج لولبي، وفوك سطح بشرّافات (تتستر وترمي من بينها)
 */
export function ftowerLayout(st) {
  const K = kit(0.6), R = st.r, TOP = Math.round(st.h / 0.3) * 0.3, n = Math.round(TOP / 0.3) - 1, Ri = R - 0.3;
  const ring = (r, y0, h, part, th, gaps, fn) => { const N = 16, L = 2 * r * Math.tan(Math.PI / N) + 0.05; for (let i = 0; i < N; i++) { const a = (i / N) * 2 * Math.PI, g = gaps(i); if (g === false) continue; const [yy0, hh] = fn ? fn(i, y0, h) : [y0, h]; K.B(r * Math.cos(a), r * Math.sin(a), th, L, yy0, hh, part, a); } };
  ring(Ri, 0, TOP, 'fstone', 0.6, () => true, (i, y0, h) => (i === 0 ? [2.2, TOP - 2.2] : [y0, h])); // الحايط (فوك الباب عتبة)
  K.doors.push({ u: R - 0.3, v: 0, nu: 1, nv: 0, gate: true, noLeaf: true, lu: R - 0.3, lv: 0, w: 1.1, top: 2.2 });
  K.circles.push({ u: 0, v: 0, r: 0.4, y0: 0, h: TOP, part: 'column' });
  spiralStairs(K, n);
  ring(1.6, 2.4, TOP + 1.0 - 2.4, 'fstone', 0.15, () => true, (i, y0, h) => (i >= 7 && i <= 9 ? [y0, TOP - y0] : [y0, h])); // محجر الدرج (فتحة للسطح صوب -u)
  const G = R, Hh = 1.6; for (const [u, v, w, d] of [[-G / 2, 0, G, 2 * G], [G / 2, -G / 2, G, G], [(Hh + G) / 2, G / 2, G - Hh, G], [Hh / 2, (Hh + G) / 2, Hh, G - Hh]]) K.plats.push({ u, v, w, d, y: TOP, roof: true });
  ring(R - 0.25, TOP, 1.5, 'merlon', 0.5, () => true, (i, y0) => (st.silo ? [y0, 1.1] : i % 2 ? [y0, 0.9] : [y0, 1.6])); // شرّافات: عالية وواطية بالتناوب (السايلو: محجر مستوي)
  K.B(0, -(R - 1.0), 0.8, 0.5, TOP, 0.55, 'chest');
  K.rooms.push({ u: 0, v: 0, w: 2 * Ri - 0.6, d: 2 * Ri - 0.6, name: 'البرج' });
  return { ...K, W: 2 * R, D: 2 * R, H: TOP };
}

/**
 * 🐪 خان الطريق (مثل خان مرجان وخان الربع): مربع 40 م بطابقين حوالين حوش، رواق (شرفة) بالطابق الثاني على الحوش،
 * غرف بأبواب على الطابقين، شبابيك رمي بالطابق الثاني على برّا، درجين للرواق، بوابة كبيرة على +u، وسطح.
 */
export const KHAN = { S: 40, T: 0.7, CD: 4.0, FH: 3.6, H2: 7.2, N: 7, GW: 3.6, GTOP: 3.2, GAL: 2.0 };
export function khanLayout(st) {
  const { S, T, CD, FH, H2, N, GW, GTOP, GAL } = KHAN, K = kit(0.3), h = S / 2, ci = h - T - CD, cw = (2 * ci) / N, ow = h - T / 2;
  const B = K.B;
  // حايط بفتحات بأكثر من طابق: ops = [{at, w, holes: [[y0, y1], ...]}] — بين الفتحات صلب لفوك، وبالفتحة الصلب = عكس الثقوب
  const wallM = (axis, fixed, a, b, ops, H, th, part) => { let cur = a; const seg = (s0, s1, y0, y1) => { if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return; const c = (s0 + s1) / 2, L = s1 - s0; if (axis === 'v') B(fixed, c, th, L, y0, y1 - y0, part); else B(c, fixed, L, th, y0, y1 - y0, part); };
    for (const o of ops.slice().sort((p, q) => p.at - q.at)) { const s0 = o.at - o.w / 2, s1 = o.at + o.w / 2; seg(cur, s0, 0, H); let y = 0; for (const [y0, y1] of o.holes) { seg(s0, s1, y, y0); y = y1; } seg(s0, s1, y, H); cur = s1; }
    seg(cur, b, 0, H); };
  const cells = (side) => [...Array(N).keys()].map((i) => -ci + (i + 0.5) * cw).filter((c, i) => !(side === 0 && i === (N - 1) / 2)); // جهة البوابة: الغرفة الوسطى ممر
  // الجهات الأربع: 0 = +u (البوابة)، 1 = +v، 2 = -u، 3 = -v. كل جهة نبنيها بإحداثي (a على طولها، n للداخل/الخارج)
  const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  SIDES.forEach(([su, sv], side) => {
    const axis = su ? 'v' : 'u', P = (n, a) => (su ? [n * su, a] : [a, n * sv]), sgn = su || sv;
    // الحايط الخارجي: شبابيك رمي بالطابق الثاني لكل غرفة، والبوابة بجهة 0
    const outOps = cells(side).map((c) => ({ at: c, w: 0.7, holes: [[FH + 1.0, FH + 2.0]] })); if (side === 0) outOps.push({ at: 0, w: GW, holes: [[0, GTOP]] });
    wallM(axis, ow * sgn, -h, h, outOps, H2 + 1.0, T, 'brick');
    // حايط الغرف على الحوش: باب لكل غرفة بالطابقين (والممر بجهة البوابة)
    const inOps = cells(side).map((c) => ({ at: c, w: 1.1, holes: [[0, 2.2], [FH, FH + 2.2]] })); if (side === 0) inOps.push({ at: 0, w: GW, holes: [[0, GTOP], [FH, FH + 2.2]] });
    wallM(axis, (ci + 0.15) * sgn, -ci - 0.3, ci + 0.3, inOps, H2, 0.3, 'brick');
    // قواطع بين الغرف
    for (let k = 1; k < N; k++) { const a = -ci + k * cw, [u, v] = P(ci + 0.3 + (CD - 0.3) / 2, a); if (su) B(u, v, CD - 0.3, 0.3, 0, H2, 'brick'); else B(u, v, 0.3, CD - 0.3, 0, H2, 'brick'); }
    // الأرضيات والأبواب والغرف لكل غرفة
    cells(side).forEach((c) => { const [ru, rv] = P(ci + 0.3 + (CD - 0.3) / 2, c), rw = su ? CD - 0.3 : cw - 0.3, rd = su ? cw - 0.3 : CD - 0.3;
      K.plats.push({ u: ru, v: rv, w: rw + 0.3, d: rd + 0.3, y: FH, roof: true }); K.plats.push({ u: ru, v: rv, w: rw + 0.3, d: rd + 0.3, y: H2, roof: true }); // أرضية الطابق الثاني، والسطح
      const [du, dv] = P(ci + 0.15, c), dn = su ? { nu: 1, nv: 0 } : { nu: 0, nv: 1 };
      K.doors.push({ u: du, v: dv, ...dn, lu: du, lv: dv, w: 1.1, top: 2.2 }, { u: du, v: dv, ...dn, lu: du, lv: dv, w: 1.1, top: 2.2, y: FH });
      K.rooms.push({ u: ru, v: rv, w: rw, d: rd, name: 'غرفة الخان' });
      const [cu, cv] = P(h - T - 0.55, c + cw / 2 - 0.9), up = (Math.abs(c * 7.3) + side) % 2 > 1; // صندوق بزاوية الغرفة (تحت أو فوك)
      if (su) B(cu, cv, 0.5, 0.8, up ? FH : 0, 0.55, 'chest'); else B(cu, cv, 0.8, 0.5, up ? FH : 0, 0.55, 'chest'); });
    // ممر البوابة: أرضية فوكه وغرفة
    if (side === 0) { const [ru, rv] = P(ci + 0.3 + (CD - 0.3) / 2, 0); K.plats.push({ u: ru, v: rv, w: CD, d: cw, y: FH, roof: true }, { u: ru, v: rv, w: CD, d: cw, y: H2, roof: true }); }
    // الرواق: أرضية بعرض 2 م على الحوش بالطابق الثاني، محجر على حافته (فتحة للدرج بنص جهة 2 و 1)، وأعمدة تحته
    const [gu, gv] = P(ci - GAL / 2 + 0.15, 0); K.plats.push(su ? { u: gu, v: gv, w: GAL + 0.3, d: 2 * ci, y: FH, roof: true } : { u: gu, v: gv, w: 2 * ci - 2 * GAL, d: GAL + 0.3, y: FH, roof: true }); // (يغطي لحد نص حايط الغرف: ما تطيح بالعتبة)
    const stairSide = side === 1 || side === 2, pe = ci - GAL + 0.08, gapA = stairSide ? [-0.8, 0.8] : null;
    const paraRun = (a0, a1) => { if (a1 - a0 < 0.05) return; const [u, v] = P(pe, (a0 + a1) / 2); if (su) B(u, v, 0.16, a1 - a0, FH, 1.0, 'para'); else B(u, v, a1 - a0, 0.16, FH, 1.0, 'para'); };
    const A1 = ci - GAL, A0 = -A1; if (gapA) { paraRun(A0, gapA[0]); paraRun(gapA[1], A1); } else paraRun(A0, A1); // (لحد زاوية الحوش بس: الرواق يدور متصل)
    for (let k = 0; k <= N; k++) { const a = -ci + k * cw; if (Math.abs(a) > ci - GAL + 0.1 && !su) continue; const [u, v] = P(pe, a); B(u, v, 0.45, 0.45, 0, FH - 0.3, 'pier'); }
    // الدرج: من الحوش للرواق (11 درجة × 0.3)، عمودي على الحافة بنص الجهة 1 و 2
    if (stairSide) for (let k = 1; k <= 11; k++) { const n = ci - GAL - (11 - k + 0.5) * 0.5, [u, v] = P(n, 0); if (su) B(u, v, 0.5, 1.4, 0, k * 0.3, 'stair'); else B(u, v, 1.4, 0.5, 0, k * 0.3, 'stair'); K.plats.push(su ? { u, v, w: 0.5, d: 1.4, y: k * 0.3, step: true } : { u, v, w: 1.4, d: 0.5, y: k * 0.3, step: true });
      for (const sd of [-1, 1]) { const [ru, rv] = P(n, sd * 0.75); if (su) B(ru, rv, 0.5, 0.1, k * 0.3, 0.9, 'rail'); else B(ru, rv, 0.1, 0.5, k * 0.3, 0.9, 'rail'); } } // محجر على جنبي الدرج
  });
  // الزوايا: كتل طابوق مصمتة، وفوكها سطح
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const c = ci + 0.3 + (h - T - ci - 0.3) / 2, w = h - T - ci - 0.3; B(a * c, b * c, w, w, 0, H2, 'brick'); K.plats.push({ u: a * c, v: b * c, w, d: w, y: H2, roof: true }); }
  // أبراج الزوايا برّا (زينة صلبة)
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.circles.push({ u: a * (h - 0.5), v: b * (h - 0.5), r: 2.2, y0: 0, h: H2 + 2.4, part: 'ktower' });
  K.doors.push({ u: h, v: 0, nu: 1, nv: 0, gate: true, noLeaf: true, lu: ow, lv: 0, w: GW, top: GTOP, din: T + CD + 0.5 });
  return { ...K, W: S, D: S, H: H2 };
}

/**
 * 🪨 بيت حجر بقرية المدرّجات: غرفة وحدة، باب وشباك على النازل (+u)، شباك جنب، درج حجر على جنب +v يصعد صوب الجبل للسطح،
 * محجر واطي على حافة السطح القدّامية، وإذا st.bridge: جسر خشب من ظهر السطح للدرب اللي فوك
 */
export function stoneLayout(st) {
  const W = st.w, D = st.d, H = st.h, T = 0.4, K = kit(T), u0 = -W / 2, u1 = W / 2, v0 = -D / 2, v1 = D / 2;
  K.wall('v', u1 - T / 2, v0, v1, [{ at: -D / 4, w: 1.0, kind: 'door', top: 2.1 }, { at: D / 4, w: 0.7, kind: 'win' }], H, 'stone');
  K.wall('v', u0 + T / 2, v0, v1, [], H, 'stone');
  K.wall('u', v0 + T / 2, u0 + T, u1 - T, [{ at: 0, w: 0.7, kind: 'win' }], H, 'stone');
  K.wall('u', v1 - T / 2, u0 + T, u1 - T, [], H, 'stone');
  K.doors.push({ u: u1, v: -D / 4, nu: 1, nv: 0, gate: true, lu: u1 - T / 2, lv: -D / 4, w: 1.0, top: 2.1 });
  K.rooms.push({ u: 0, v: 0, w: W - 2 * T, d: D - 2 * T, name: 'بيت الحجر' });
  K.plats.push({ u: 0, v: 0, w: W, d: D, y: H, roof: true });
  K.B(u1 - 0.15, 0, 0.3, D, H, 0.6, 'para'); // محجر قدّام (صوب النازل)
  const N = Math.round(H / 0.3), run = Math.min(0.5, (W - 0.6) / N), sv = v1 + 0.55; // الدرج: من قدّام لورا (صاعد صوب الجبل)
  for (let k = 1; k <= N; k++) { const uc = u1 - 0.3 - (k - 0.5) * run, y = Math.min(H, k * 0.3); K.B(uc, sv, run, 1.1, 0, y, 'sstep'); K.plats.push({ u: uc, v: sv, w: run, d: 1.1, y, step: true }); }
  if (st.bridge) K.plats.push({ u: u0 - 2.2, v: 0, w: 4.6, d: 1.4, y: H, bridge: true, roof: true });
  K.B(u0 + T + 0.35, v1 - T - 0.6, 0.6, 0.9, 0, 0.6, 'chest');
  K.B(u0 + T + 0.3, v0 + T + 0.9, 0.5, 1.2, 0, 1.8, 'cupboard');
  K.circles.push({ u: u0 + T + 0.45, v: 0, r: 0.42, y0: 0, h: 1.2, part: 'hearth' });
  return { ...K, W, D, H };
}

/** ⛽ دكان محطة الوقود: بلوك، باب وشباك عريض على الطريق (+u)، كاونتر ورفوف وثلاجة */
export function stationLayout(st) {
  const W = st.w, D = st.d, H = st.h, T = 0.25, K = kit(T), u0 = -W / 2, u1 = W / 2, v0 = -D / 2, v1 = D / 2;
  K.wall('v', u1 - T / 2, v0, v1, [{ at: -D / 4, w: 1.0, kind: 'door', top: 2.1 }, { at: D / 5, w: 1.6, kind: 'win' }], H, 'block');
  K.wall('v', u0 + T / 2, v0, v1, [], H, 'block');
  K.wall('u', v0 + T / 2, u0 + T, u1 - T, [{ at: 0.5, w: 0.8, kind: 'win' }], H, 'block');
  K.wall('u', v1 - T / 2, u0 + T, u1 - T, [], H, 'block');
  K.doors.push({ u: u1, v: -D / 4, nu: 1, nv: 0, gate: true, lu: u1 - T / 2, lv: -D / 4, w: 1.0, top: 2.1 });
  K.rooms.push({ u: 0, v: 0, w: W - 2 * T, d: D - 2 * T, name: 'دكان المحطة' });
  K.B(0.6, D / 5, 0.6, 2.2, 0, 1.0, 'counter'); K.B(u0 + T + 0.2, 0, 0.4, D - 1.4, 0, 1.8, 'shelf'); K.B(u0 + T + 0.45, v1 - T - 0.45, 0.8, 0.8, 0, 1.9, 'fridge');
  K.B(1.6, v0 + T + 0.35, 0.9, 0.6, 0, 0.6, 'chest');
  return { ...K, W, D, H };
}

/** 🌴 سور بستان النخل: طين لحد الصدر بباب (فتحة) بنص كل جهة — الحوش (النخل) جوّه مكشوف. sag = الأرض تختلف: السور ينزل تحت */
export function orchardLayout(st) {
  const W = st.w, D = st.d, H = st.h, T = 0.5, K = kit(T), s0 = -(st.sag || 0.3), u1 = W / 2, v1 = D / 2;
  const WB = (axis, fixed, a, b) => { const g = 2.2; for (const [p0, p1] of [[a, -g / 2], [g / 2, b]]) { const c = (p0 + p1) / 2, L = p1 - p0; if (axis === 'v') K.B(fixed, c, T, L, s0, H - s0, 'mud'); else K.B(c, fixed, L, T, s0, H - s0, 'mud'); } };
  WB('v', u1 - T / 2, -v1, v1); WB('v', -u1 + T / 2, -v1, v1); WB('u', v1 - T / 2, -u1 + T, u1 - T); WB('u', -v1 + T / 2, -u1 + T, u1 - T);
  K.doors.push({ u: u1, v: 0, nu: 1, nv: 0, gate: true, noLeaf: true, lu: u1 - T / 2, lv: 0, w: 2.2, top: 3 }, { u: -u1, v: 0, nu: 1, nv: 0, noLeaf: true, lu: -u1 + T / 2, lv: 0, w: 2.2, top: 3 },
    { u: 0, v: v1, nu: 0, nv: 1, noLeaf: true, lu: 0, lv: v1 - T / 2, w: 2.2, top: 3 }, { u: 0, v: -v1, nu: 0, nv: 1, noLeaf: true, lu: 0, lv: -v1 + T / 2, w: 2.2, top: 3 });
  return { ...K, W, D, H, yard: true };
}

/** ساتر صلب بلا داخل (مضخة، عمود): يصد ويستر بارتفاعه، والآلي يلف حواليه */
// ================================================================ بنايات المناطق (المرحلة 2)
/** 🏛️ بيت شناشيل (ساحة الفجر): طابقين طابوق، الباب على +u، درج داخلي لاصگ بالجنب -v، وفوك غرفة بشباك الشناشيل (بارز خشب) صوب الساحة */
export function shanLayout(st) {
  const W = st.w, D = st.d, T = 0.3, H1 = 3.2, H2 = 3.0, K = kit(T), u0 = -W / 2, u1 = W / 2, v0 = -D / 2, v1 = D / 2, RISE = H1 / 10, RUN = 0.5, SW = 1.0;
  K.wall('v', u1 - T / 2, v0, v1, [{ at: D / 4, w: 1.1, kind: 'door', top: 2.2 }, { at: -D / 6, w: 0.9, kind: 'win' }], H1, 'brick');
  K.wall('v', u0 + T / 2, v0, v1, [{ at: D / 6, w: 0.8, kind: 'win' }], H1, 'brick');
  K.wall('u', v0 + T / 2, u0 + T, u1 - T, [], H1, 'brick');
  K.wall('u', v1 - T / 2, u0 + T, u1 - T, [{ at: -W / 6, w: 0.8, kind: 'win' }], H1, 'brick');
  K.doors.push({ u: u1, v: D / 4, nu: 1, nv: 0, gate: true, lu: u1 - T / 2, lv: D / 4, w: 1.1, top: 2.2 });
  // الدرج: يبدي يم الواجهة ويصعد صوب -u لاصگ بحايط -v
  const sv = v0 + T + SW / 2, uS = u1 - T - 0.9; let uTop = uS;
  for (let k = 1; k <= 10; k++) { const uc = uS - (k - 0.5) * RUN; B2(K, uc, sv, RUN, SW, 0, k * RISE, 'step'); if (k < 10) K.plats.push({ u: uc, v: sv, w: RUN, d: SW, y: k * RISE, step: true }); uTop = uS - k * RUN; }
  // أرضية الطابق الثاني (إلا بير الدرج)
  K.plats.push({ u: 0, v: (v0 + T + SW + v1) / 2, w: W, d: v1 - v0 - T - SW, y: H1, floor: true });
  K.plats.push({ u: (u0 + uTop + RUN) / 2, v: sv, w: uTop + RUN - u0, d: SW + 0.02, y: H1, floor: true }); // بسطة رأس الدرج
  K.B((uTop + RUN + u1 - T) / 2, v0 + T + SW + 0.04, u1 - T - uTop - RUN, 0.08, H1 + 0.12, 0.8, 'rail'); // محجر بير الدرج
  // الطابق الثاني: شباك الشناشيل الكبير صوب الساحة، وشبابيك جنب
  K.wall('v', u1 - T / 2, v0, v1, [{ at: 0.6, w: 2.2, kind: 'win' }], H2, 'brick', H1);
  K.wall('v', u0 + T / 2, v0, v1, [{ at: 0, w: 0.8, kind: 'win' }], H2, 'brick', H1);
  K.wall('u', v0 + T / 2, u0 + T, u1 - T, [{ at: 0, w: 0.8, kind: 'win' }], H2, 'brick', H1);
  K.wall('u', v1 - T / 2, u0 + T, u1 - T, [], H2, 'brick', H1);
  K.plats.push({ u: 0, v: 0, w: W, d: D, y: H1 + H2, roof: true });
  for (const [u, v, w, d] of [[0, v0 + 0.12, W, 0.25], [0, v1 - 0.12, W, 0.25], [u0 + 0.12, 0, 0.25, D], [u1 - 0.12, 0, 0.25, D]]) K.B(u, v, w, d, H1 + H2, 0.8, 'para');
  // أثاث: دكة وصندوق تحت، دولاب وتخت فوك
  K.B(u0 + T + 0.45, v1 - T - 1.2, 0.8, 1.8, 0, 0.5, 'bench'); K.B(u0 + T + 0.35, 0, 0.6, 0.9, 0, 0.7, 'chest');
  K.B(u0 + T + 0.3, v1 - T - 1.0, 0.5, 1.3, H1, 1.9, 'cupboard'); K.B(-0.4, v1 - T - 0.6, 1.9, 0.9, H1, 0.45, 'bed');
  K.rooms.push({ u: 0, v: 0, w: W - 2 * T, d: D - 2 * T, name: 'الحوش المسقّف' });
  return { ...K, W, D, H: H1 + H2, shan: { u: u1, v: 0.6, w: 2.6, y0: H1 + 0.35, h: 2.3 } };
}
function B2(K, u, v, w, d, y0, h, part) { K.B(u, v, w, d, y0, h, part); }

/** 🏪 دكان بكبنك (ساحة الفجر): الواجهة كلها كبنك حديد ينرفع (باب kep)، جوّه كاونتر ورف (بيه عدّة) */
export function shopLayout(st) {
  const W = st.w, D = st.d, H = 3.0, T = 0.25, K = kit(T), u0 = -W / 2, u1 = W / 2, v0 = -D / 2, v1 = D / 2, OW = D - 1.0;
  K.wall('v', u1 - T / 2, v0, v1, [{ at: 0, w: OW, kind: 'door', top: 2.5 }], H, 'brick');
  K.wall('v', u0 + T / 2, v0, v1, [], H, 'brick'); K.wall('u', v0 + T / 2, u0 + T, u1 - T, [], H, 'brick'); K.wall('u', v1 - T / 2, u0 + T, u1 - T, [], H, 'brick');
  K.doors.push({ u: u1, v: 0, nu: 1, nv: 0, gate: true, kep: true, lu: u1 - T / 2, lv: 0, w: OW, top: 2.5 });
  K.plats.push({ u: 0, v: 0, w: W, d: D, y: H, roof: true });
  K.B(0.2, -0.3, 0.6, D - 3.2, 0, 1.0, 'counter'); K.B(u0 + T + 0.25, 0, 0.5, D - 1.0, 0, 2.0, 'cupboard');
  K.rooms.push({ u: 0, v: 0, w: W - 2 * T, d: D - 2 * T, name: 'الدكان' });
  return { ...K, W, D, H };
}

/** 🐎 إسطبل الهضبة: مفتوح من الگدّام (+u) بثلاث فتحات، حيطان من ثلاث جهات، معالف وحواجز واطية بين المرابط (ساتر)، وتبن */
export function stableLayout(st) {
  const W = st.w, D = st.d, H = 3.0, T = 0.3, K = kit(T), u0 = -W / 2, u1 = W / 2, v0 = -D / 2, v1 = D / 2, n = 4, sw = (D - 2 * T) / n;
  const ops = [-1, 0, 1].map((i) => ({ at: i * D / 3, w: D / 3 - 0.8, kind: 'door', top: 2.8 }));
  K.wall('v', u1 - T / 2, v0, v1, ops, H, 'wood');
  K.wall('v', u0 + T / 2, v0, v1, [{ at: -sw * 1.5, w: 0.8, kind: 'win' }, { at: sw * 1.5, w: 0.8, kind: 'win' }], H, 'mudw');
  K.wall('u', v0 + T / 2, u0 + T, u1 - T, [], H, 'mudw'); K.wall('u', v1 - T / 2, u0 + T, u1 - T, [], H, 'mudw');
  ops.forEach((o, i) => K.doors.push({ u: u1, v: o.at, nu: 1, nv: 0, gate: i === 1, noLeaf: true, lu: u1 - T / 2, lv: o.at, w: o.w, top: 2.8 }));
  for (let i = 1; i < n; i++) K.B(u0 + T + 1.6, v0 + T + i * sw, 3.2, 0.12, 0, 1.4, 'wood'); // حواجز المرابط
  for (let i = 0; i < n; i++) K.B(u0 + T + 0.35, v0 + T + (i + 0.5) * sw, 0.5, sw - 0.6, 0, 0.7, 'trough'); // معالف
  K.B(u1 - T - 1.2, v0 + T + 0.7, 1.4, 1.0, 0, 0.9, 'hay'); K.B(u1 - T - 1.2, v0 + T + 1.8, 1.4, 1.0, 0, 0.9, 'hay'); K.B(u1 - T - 1.2, v0 + T + 1.25, 1.4, 1.0, 0.9, 0.9, 'hay');
  K.B(u0 + T + 2.7, v1 - T - 0.5, 0.8, 0.6, 0, 0.6, 'chest');
  K.plats.push({ u: 0, v: 0, w: W, d: D, y: H, roof: true });
  K.rooms.push({ u: 0, v: 0, w: W - 2 * T, d: D - 2 * T, name: 'الإسطبل' });
  return { ...K, W, D, H };
}

/** 🪚 منشرة الحطّابين: سقف على ستّ أعمدة، منضدة المنشار، كوم جذوع وألواح — مفتوحة (أربع فتحات حتى الآلي يدخل من أقرب جهة) */
export function sawLayout(st) {
  const W = st.w, D = st.d, H = 3.4, K = kit(0.3), u0 = -W / 2, u1 = W / 2, v0 = -D / 2, v1 = D / 2;
  for (const u of [u0 + 0.2, 0, u1 - 0.2]) for (const v of [v0 + 0.2, v1 - 0.2]) K.B(u, v, 0.3, 0.3, 0, H, 'post');
  K.B(0, 0, 3.2, 0.9, 0, 0.9, 'bench'); K.B(-0.2, 0, 0.05, 0.9, 0.9, 0.55, 'blade');
  K.B(u0 + 1.3, v1 - 1.1, 2.2, 1.4, 0, 1.3, 'logs'); K.B(u1 - 1.3, v1 - 1.0, 2.0, 1.0, 0, 1.1, 'planks'); K.B(u1 - 1.0, v0 + 0.9, 1.0, 0.8, 0, 0.7, 'chest');
  for (const [u, v, nu, nv] of [[u1, 0, 1, 0], [u0, 0, 1, 0], [0, v1, 0, 1], [0, v0, 0, 1]]) K.doors.push({ u, v, nu, nv, gate: u === u1, noLeaf: true, lu: u, lv: v, w: nu ? D - 1.0 : W - 1.0, top: H - 0.2 });
  K.plats.push({ u: 0, v: 0, w: W + 0.6, d: D + 0.6, y: H, roof: true });
  return { ...K, W, D, H, yard: true };
}

/** 🛶 كوخ على ركائز (البحيرة): سطيحة خشب على أعمدة بارتفاع 2 م، درج من الگاع على جهة +u، وكوخ صغير فوك السطيحة بباب وشباكين */
export const STILT_H = 2.0;
export function stiltLayout(st) {
  const W = st.w, D = st.d, DH = STILT_H, H = 2.4, T = 0.12, K = kit(T), u0 = -W / 2, ud = W / 2 - 3.2, uc = (u0 + ud) / 2, hw = 1.8, hd = 1.6, N = 8, RISE = DH / N, RUN = 0.4, sv = D / 2 - 0.6;
  for (const u of [u0 + 0.2, uc, ud - 0.2]) for (const v of [-D / 2 + 0.2, D / 2 - 0.2]) K.B(u, v, 0.22, 0.22, 0, DH, 'post');
  K.plats.push({ u: uc, v: 0, w: ud - u0, d: D, y: DH, floor: true });
  for (let k = 1; k < N; k++) { const u = ud + (N - k - 0.5) * RUN; K.plats.push({ u, v: sv, w: RUN, d: 1.0, y: k * RISE, step: true }); K.B(u, sv, RUN, 1.0, 0, k * RISE, 'step'); }
  K.wall('v', uc + hw - T / 2, -hd, hd, [{ at: 0.6, w: 0.85, kind: 'door', top: 1.9 }], H, 'wood', DH);
  K.wall('v', uc - hw + T / 2, -hd, hd, [{ at: 0.3, w: 0.7, kind: 'win' }], H, 'wood', DH);
  K.wall('u', -hd + T / 2, uc - hw + T, uc + hw - T, [{ at: uc, w: 0.7, kind: 'win' }], H, 'wood', DH); K.wall('u', hd - T / 2, uc - hw + T, uc + hw - T, [], H, 'wood', DH);
  K.doors.push({ u: uc + hw, v: 0.6, nu: 1, nv: 0, y: DH, lu: uc + hw - T / 2, lv: 0.6, w: 0.85, top: 1.9 });
  // محجر السطيحة: كل الحواف إلا رأس الدرج
  K.B(uc, -D / 2 + 0.04, ud - u0, 0.06, DH + 0.1, 0.85, 'rail'); K.B(uc, D / 2 - 0.04, ud - u0, 0.06, DH + 0.1, 0.85, 'rail'); K.B(u0 + 0.04, 0, 0.06, D, DH + 0.1, 0.85, 'rail');
  K.B(ud - 0.04, (-D / 2 + sv - 0.55) / 2, 0.06, sv - 0.55 + D / 2, DH + 0.1, 0.85, 'rail');
  K.B(uc - hw + T + 0.3, hd - T - 0.5, 0.6, 0.8, DH + 0.01, 0.6, 'chest'); K.plats.push({ u: uc, v: 0, w: 2 * hw + 0.3, d: 2 * hd + 0.3, y: DH + H, roof: true });
  for (const [u, v, nu, nv] of [[W / 2, -1.0, 1, 0], [u0, 0, 1, 0], [uc, D / 2, 0, 1], [uc, -D / 2, 0, 1]]) K.doors.push({ u, v, nu, nv, gate: u === W / 2, noLeaf: true, lu: u, lv: v, w: nu ? 3.0 : 4.0, top: DH - 0.1 }); // تحت السطيحة: ينمشي من كل الجهات
  return { ...K, W, D, H: DH + H, deck: { u: uc, w: ud - u0 } };
}

export const SOLID = new Set(['mwall', 'pump', 'pillar', 'heap']);

/** البنايات اللي تندخل، ومخطط كل وحدة */
export const ENTER = new Set(['house', 'hut', 'reedhut', 'mudhif', 'teahouse', 'lighthouse', 'ftower', 'khan', 'stone', 'station', 'orchard', 'shan', 'shop', 'stable', 'saw', 'stilt']);
/** مكان مفتوح بسور (البستان): الشجر والحشيش ينبتون جوّه، والصوت گاع عادية */
export const YARDS = new Set(['orchard']);
export function siteLayout(st) {
  switch (st.kind) {
    case 'house': return houseLayout(st);
    case 'hut': return hutLayout(st);
    case 'reedhut': case 'mudhif': return archLayout(st);
    case 'teahouse': return teaLayout(st);
    case 'lighthouse': return lighthouseLayout(st);
    case 'ftower': return ftowerLayout(st);
    case 'khan': return khanLayout(st);
    case 'stone': return stoneLayout(st);
    case 'station': return stationLayout(st);
    case 'orchard': return orchardLayout(st);
    case 'shan': return shanLayout(st);
    case 'shop': return shopLayout(st);
    case 'stable': return stableLayout(st);
    case 'saw': return sawLayout(st);
    case 'stilt': return stiltLayout(st);
    default: return null;
  }
}
