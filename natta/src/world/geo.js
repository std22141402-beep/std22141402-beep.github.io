// 🌍 نطّة — جغرافيا العالم المفتوح: الأرض، الطرق، الجسور، الحجار، العوائق، الماي، ونقاط الاستراحة.
// بدون رسم وبدون DOM: نفس الملف يشتغل بالمتصفح وبالسيرفر (للأونلاين بالمستقبل).
// العالم يتبنى من «تعريف خريطة» (mapdef): كل جبل أو وادي «معلم» بمكانه، فتضيف معالم جديدة بدون ما تغيّر المحرك.
import { Vector3, CatmullRomCurve3 } from 'three';
import { TAU, clamp, lerp, smooth, rng, hash2, vnoise, fbm, angDiff } from '../lib3d.js';
import { buildIsland, NATTA_ISLAND } from './island.js';
import { buildMountain } from './mountain.js';
import { mountainSites } from './mountainSites.js';
import { SPECIES, SPECIES_IDS } from './trees.js';
import { siteLayout, doorLeaf, ENTER, SOLID, YARDS } from './houses.js';

const D2R = Math.PI / 180;
const gk = (cx, cz) => cx * 100003 + cz;

/** شبكة مكانية بسيطة (خلايا مربعة) حتى البحث عن القريب يكون سريع */
function makeGrid(cell) {
  const m = new Map();
  return {
    cell,
    add(o, x = o.x, z = o.z) { const k = gk(Math.floor(x / cell), Math.floor(z / cell)); let l = m.get(k); if (!l) { l = []; m.set(k, l); } l.push(o); },
    remove(o, x = o.x, z = o.z) { const l = m.get(gk(Math.floor(x / cell), Math.floor(z / cell))); if (l) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } },
    addArea(o, x0, z0, x1, z1) { for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) { const k = gk(i, j); let l = m.get(k); if (!l) { l = []; m.set(k, l); } l.push(o); } },
    each(x, z, reach, f) { const cx = Math.floor(x / cell), cz = Math.floor(z / cell); for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) { const l = m.get(gk(cx + i, cz + j)); if (l) for (const o of l) if (f(o) === true) return true; } return false; },
  };
}

// ======================================================================= 🏞️ معلم: وادي الغزلان (دونم: 120 × 22 م، والجوانب 21 م)
function buildValley(def) {
  const VX = def.x, VZ = def.z || 0, VF = def.floor ?? -35, VL = 120, FLOOR = 11;
  const riverZ = (lx) => 2.6 * Math.sin(lx * 0.055 + 0.6) + 1.5 * Math.sin(lx * 0.13 + 2.1) - 0.6;
  const CAMPS = [[17, 1], [45, -1], [76, 1], [103, -1]].map(([x, side]) => ({ x, z: clamp(riverZ(x) + side * 6.4, -8.2, 8.2), side, rot: side > 0 ? Math.PI : 0, base: 0 }));
  /** ارتفاع محلي (القاع = 0). المدخل من الغرب منحدر يطلع للسهل، والشرق مسدود */
  function H0(x, z) {
    const az = Math.abs(z);
    let h = (fbm(x * 0.09 + 3.1, z * 0.09) - 0.5) * 0.55;
    const rz = z - riverZ(clamp(x, -10, VL + 10));
    h -= Math.exp(-(rz * rz) / 1.3) * 0.75 * smooth(-12, -2, x);
    const t = clamp((az - (FLOOR - 1)) / 21, 0, 1);
    h += 21 * t * t + smooth(30, 50, az) * 7;
    h += (fbm(x * 0.07 + (z > 0 ? 9 : 2), az * 0.09) - 0.5) * 5 * smooth(FLOOR + 1, FLOOR + 9, az);
    if (x < 2) h = Math.max(h, 21 * Math.pow(clamp((2 - x) / 62, 0, 1), 0.9)); // منحدر المدخل
    if (x > VL - 2) { const ex = (x - VL + 2) / 30; h += 20 * Math.min(1, ex) ** 2 + smooth(1, 2.5, ex) * 6; }
    h += smooth(46, 70, az) * 45 + smooth(-62, -90, x) * 45 + smooth(VL + 35, VL + 70, x) * 45; // برّة الوادي: السهل ياخذ مكانه
    return h;
  }
  for (const c of CAMPS) c.base = H0(c.x, c.z) + 0.05;
  const toL = (x, z) => [x - VX, z - VZ];
  function Hv(x, z) {
    const lx = x - VX, lz = z - VZ;
    if (lx < -95 || lx > VL + 75 || Math.abs(lz) > 72) return Infinity;
    let h = H0(lx, lz);
    for (const c of CAMPS) { const dx = lx - c.x, dz = lz - c.z; if (dx * dx + dz * dz < 49) h = lerp(h, c.base, smooth(7, 4.5, Math.hypot(dx, dz))); }
    return VF + h;
  }
  const waterLevel = (lx) => VF + H0(lx, riverZ(lx)) + 0.42;
  const onFloor = (lx, lz) => lx > 1.5 && lx < VL - 1.5 && Math.abs(lz) < FLOOR - 1.2;
  const rest = [{ id: 'valley', x: VX + 4, z: VZ + riverZ(4) + 3.2, y: VF + H0(4, riverZ(4) + 3.2), name: 'مدخل الوادي', face: 0, flag: false }];
  for (const r of rest) r.y = Hv(r.x, r.z);
  return { id: def.id || 'V1', x: VX, z: VZ, VF, VL, FLOOR, riverZ, CAMPS, H0, Hv, toL, waterLevel, onFloor, rest };
}

// ======================================================================= 🌍 العالم
export const NATTA_MAP = NATTA_ISLAND;

export function buildGeo(map = NATTA_ISLAND) {
  const R = rng(map.seed || 1);
  const HALF = map.half || 500;
  const M = buildMountain(map.features.find((f) => f.type === 'mountain')); // ⛰️ جبل الهيبة (mountain.js)
  const vdef = map.features.find((f) => f.type === 'valley');
  const I = buildIsland(map, M, vdef); // 🏝️ الجزيرة: الساحل والجبال والأنهار والمناطق والطرق والمباني
  const SEA = I.SEA;
  M.HS = SEA + M.SUMMIT_A; // y ساحة القمة
  if (M.plaza) M.plaza.y = SEA + M.plaza.a;
  const V = buildValley({ ...vdef, floor: SEA + I.A(I.valley.x, I.valley.z) - 21 }); // الوادي محفور بمصطبته على كتف الجبل
  const plains = (x, z) => I.H(x, z); // برّة المخروط: أرض الجزيرة
  function H(x, z, raw) {
    let h = raw ? I.Hraw(x, z) : plains(x, z); // (الجبل صار جزء من الجزيرة نفسها). raw = بلا حفرة السرداب (الرسم)
    const v = V.Hv(x, z); if (v < h) { const pv = I.nearPaved(x, z); h = pv && pv.d < pv.hw + 6 ? lerp(h, v, smooth(pv.hw + 1.5, pv.hw + 6, pv.d)) : v; } // الوادي ما يحفر تحت الطريق المعبّد
    return h;
  }
  const slope = (x, z) => Math.hypot(H(x + 0.4, z) - H(x - 0.4, z), H(x, z + 0.4) - H(x, z - 0.4)) / 0.8;

  // ---------------- العوائق (دواير) بشبكة مكانية
  const cgrid = makeGrid(4), colliders = [];
  const addColl = (c) => { colliders.push(c); cgrid.add(c); return c; };
  for (const c of M.coll) addColl(c);
  // ⛰️ ساحة الچنار والقمة: عوائقها وتفاعلاتها (التلسكوب، الشاي، العين)
  M.sites = mountainSites(M, H); for (const c of M.sites.coll) addColl(c);
  if (M.sites.plaza) { const L = M.sites.plaza; M.plaza.inter = L.inter; M.scope = { x: L.scope.x, y: L.y + 1.45, z: L.scope.z, yaw: L.scope.yaw }; }
  for (const b of M.sites.summit.boulders) addColl({ x: b.x, z: b.z, r: b.s * 0.75, tall: 1 });

  // ---------------- الغطاء النباتي (مشترك: المحاكاة تحتاج الجذوع، والرسم يحتاج الأماكن)
  const veg = { pineA: [], pineB: [], oak: [], hedge: [], bush: [], rock: [], palm: [[], [], []], fruit: [[], [], []], boulder: [], vbush: [], vrock: [], rim: [] };
  const clearOfTrail = () => true; // (الجبل الجديد بلا دروب مشي ولا متاهة)
  // الوادي: نخل، شجر فاكهة، شجيرات، صخور (بإحداثيات محلية ← العالم)
  {
    const vr = rng(20261123), W = (lx, lz) => [V.x + lx, V.z + lz];
    const nearCamp = (x, z, r) => V.CAMPS.some((c) => Math.hypot(x - c.x, z - c.z) < r);
    const occupied = (x, z, r) => Math.abs(z - V.riverZ(x)) < 1.7 + r || nearCamp(x, z, 6.8 + r);
    const floorSpot = (minAz = 0, maxAz = V.FLOOR - 0.6, x0 = -1, x1 = V.VL + 1) => ({ x: x0 + vr() * (x1 - x0), z: (vr() < 0.5 ? -1 : 1) * (minAz + vr() * (maxAz - minAz)) });
    const vslope = (lx, lz) => slope(V.x + lx, V.z + lz);
    const spots = [];
    for (const side of [-1, 1]) for (let x = -2; x < V.VL + 2; x += 5 + vr() * 5) { const z = V.riverZ(x) + side * (2.3 + vr() * 1.8); if (!nearCamp(x, z, 7.5) && Math.abs(z) < V.FLOOR) spots.push({ x, z }); }
    for (let i = 0; i < 16; i++) { const s = floorSpot(2, V.FLOOR - 1); if (!occupied(s.x, s.z, 0.6)) spots.push(s); }
    spots.forEach((s, i) => { const [x, z] = W(s.x, s.z); addColl({ x, z, r: 0.38, tall: 1, tree: 1 }); veg.palm[i % 3].push({ x, y: H(x, z) - 0.05, z, ry: vr() * TAU, s: 0.85 + vr() * 0.4 }); });
    for (let gi = 0; gi < 3; gi++) for (let tries = 0, n = 0; n < 9 && tries < 400; tries++) {
      const s = floorSpot(1.5, V.FLOOR - 0.5); const [x, z] = W(s.x, s.z);
      if (occupied(s.x, s.z, 1.4) || cgrid.each(x, z, 1, (c) => Math.hypot(c.x - x, c.z - z) < 3)) continue;
      addColl({ x, z, r: 0.35, tall: 1, tree: 1 }); veg.fruit[gi].push({ x, y: H(x, z) - 0.05, z, ry: vr() * TAU, s: 0.75 + vr() * 0.45 }); n++;
    }
    for (let tries = 0; veg.vbush.length < 130 && tries < 3000; tries++) { const s = floorSpot(0, V.FLOOR + 4); if (occupied(s.x, s.z, 0.5) || vslope(s.x, s.z) > 0.7) continue; const [x, z] = W(s.x, s.z); veg.vbush.push({ x, y: H(x, z), z, ry: vr() * TAU, s: 0.5 + vr() * 0.8 }); }
    for (let tries = 0; veg.vrock.length < 90 && tries < 2000; tries++) { const s = floorSpot(0, V.FLOOR); if (nearCamp(s.x, s.z, 6) || Math.abs(s.z - V.riverZ(s.x)) < 1.1) continue; const k = 0.35 + vr() * 0.8, [x, z] = W(s.x, s.z); if (k > 0.8) addColl({ x, z, r: 0.3 * k }); veg.vrock.push({ x, y: H(x, z) + 0.04, z, rx: vr() * 3, ry: vr() * 3, rz: vr() * 3, s3: [k, k * (0.6 + vr() * 0.4), k * (0.8 + vr() * 0.4)] }); }
    for (let i = 0; i < 230; i++) { const lx = -14 + vr() * (V.VL + 30), az = V.FLOOR + 1 + vr() * 26, lz = (vr() < 0.5 ? -1 : 1) * az, k = 0.8 + vr() * 3.2, [x, z] = W(lx, lz); veg.boulder.push({ x, y: H(x, z) - k * 0.42, z, rx: vr() * 3, ry: vr() * 3, rz: vr() * 3, s3: [k, k * (0.5 + vr() * 0.4), k * (0.8 + vr() * 0.5)] }); }
    for (let i = 0; i < 26; i++) { const s = floorSpot(V.FLOOR - 3, V.FLOOR + 1); if (nearCamp(s.x, s.z, 7)) continue; const k = 1.3 + vr() * 1.6, [x, z] = W(s.x, s.z); addColl({ x, z, r: 0.45 * k }); veg.boulder.push({ x, y: H(x, z) - 0.15, z, rx: vr() * 3, ry: vr() * 3, rz: vr() * 3, s3: [k, k * 0.7, k] }); }
    for (let i = 0; i < 140; i++) { const lx = -40 + vr() * (V.VL + 80), az = 26 + vr() * 40, lz = (vr() < 0.5 ? -1 : 1) * az; if (vnoise(lx * 0.06, lz * 0.06) < 0.4) continue; const [x, z] = W(lx, lz); veg.rim.push({ x, y: H(x, z) - 0.2, z, ry: vr() * TAU, s: 1 + vr() * 1.3 }); }
  }
  // ---------------- كثافة الغابة (تبطّي المشي)
  const dgrid = new Map();
  const dAdd = (c, k1) => { const k = gk(Math.floor(c.x / 6), Math.floor(c.z / 6)); dgrid.set(k, (dgrid.get(k) || 0) + k1); };
  for (const c of colliders) if (c.tree) dAdd(c, 1);

  // ---------------- 🏠 المباني: عوائق مستطيلة (تدور ويه البناية) ودائرية، والأرصفة سطوح تمشي عليها
  const plats = [], platGrid = makeGrid(16);
  /** 🏠 البيوت (للشجر والحشيش: ما ينبتون جوّه البيت، وصوت الخطوة جوّه طين مرصوص) */
  const HOUSES = I.sites.filter((st) => ENTER.has(st.kind) || SOLID.has(st.kind)), hGrid = makeGrid(32); // كل بناية تندخل (بيوت، أكواخ، صرايف، مضيف، چايخانة، منارة)
  for (const st of HOUSES) { const e = Math.hypot(st.w, st.d) / 2 + 2; hGrid.addArea(st, st.x - e, st.z - e, st.x + e, st.z + e); }
  function houseAt(x, z, pad = 0, noYard = false) { let hit = null; hGrid.each(x, z, 0, (st) => { if (noYard && YARDS.has(st.kind)) return; const c = Math.cos(st.rot || 0), s = Math.sin(st.rot || 0), dx = x - st.x, dz = z - st.z; if (Math.abs(dx * c + dz * s) < st.w / 2 + pad && Math.abs(-dx * s + dz * c) < st.d / 2 + pad) hit = st; }); return hit; }
  const CELLARS = []; // 🕳️ بيوت بيها سرداب
  /** 🕳️ إذا (x,z,y) جوّه سرداب: { st, cl, top } (top = سقفه بالعالم) */
  function cellarAt(x, z, y) { const st = houseAt(x, z, 0); if (!st || !st.layout || !st.layout.cellar) return null; const cl = st.layout.cellar; if (y != null && y > st.y - 0.6) return null; const c = Math.cos(st.rot || 0), s = Math.sin(st.rot || 0), dx = x - st.x, dz = z - st.z, u = dx * c + dz * s, v = -dx * s + dz * c; if (Math.abs(u - cl.u) > cl.w / 2 + 0.05 || Math.abs(v - cl.v) > cl.d / 2 + 0.05) return null; return { st, cl, top: st.y, u, v, hatch: Math.abs(u - cl.hatch.u) < cl.hatch.hw && Math.abs(v - cl.hatch.v) < cl.hatch.hd }; }
  /** 🧱 سقف/سطح بيت (مو درجة) بين ارتفاعين بهالنقطة: يسد النظر (السطح، وأرضية الغرفة فوك السرداب) */
  function platBlock(x, z, y0, y1) { const lo = Math.min(y0, y1), hi = Math.max(y0, y1); let hit = false; platGrid.each(x, z, 0, (p) => { if (hit || p.step || !p.house || p.y <= lo || p.y >= hi) return; const dx = x - p.x, dz = z - p.z; if (Math.abs(dx * p.c + dz * p.s) < p.hw && Math.abs(-dx * p.s + dz * p.c) < p.hd) hit = true; }); return hit; }
  const addBox = (b) => { b.box = true; b.c = Math.cos(b.rot || 0); b.s = Math.sin(b.rot || 0); const rr = Math.hypot(b.hw, b.hd); colliders.push(b); cgrid.addArea(b, b.x - rr, b.z - rr, b.x + rr, b.z + rr); return b; };
  for (const st of I.sites) {
    st.y = I.Hraw(st.x, st.z);
    const k = st.kind, rot = st.rot || 0;
    if (ENTER.has(k)) { // 🏠 بناية تندخل: حيطان بارتفاعها (الشبابيك والأبواب فتحات)، درج وسطوح تنمشي، وأثاث ساتر (houses.js)
      const L = siteLayout(st), c = Math.cos(rot), s = Math.sin(rot), Wd = (u, v) => [st.x + u * c - v * s, st.z + u * s + v * c];
      st.layout = L;
      for (const b of L.boxes) { const [x, z] = Wd(b.u, b.v); addBox({ x, z, hw: b.w / 2, hd: b.d / 2, rot: rot + (b.r || 0), tall: b.y0 + b.h > 1.6 ? 1 : 0, h: b.h, y0: st.y + b.y0, part: b.part, site: st }); }
      for (const d of L.doors) { d.open = true; if (d.noLeaf) continue; const f = doorLeaf(d), [x, z] = Wd(f.u, f.v); d.coll = addBox({ x, z, hw: f.w / 2, hd: f.d / 2, rot, tall: 1, h: f.h, y0: st.y + (d.y || 0), part: 'door', door: d, site: st }); } // 🚪 يصد بس لمن مسدود
      for (const q of L.circles) { const [x, z] = Wd(q.u, q.v); addColl({ x, z, r: q.r, tall: 0, h: q.h, y0: st.y + q.y0, part: q.part }); }
      if (L.cellar) { const cl = L.cellar, [x, z] = Wd(cl.u, cl.v), [hx, hz] = Wd(cl.hatch.u, cl.hatch.v); cl.x = x; cl.z = z; cl.wy = st.y + cl.y; cl.hx = hx; cl.hz = hz; CELLARS.push(st); }
      for (const q of L.plats) { const [x, z] = Wd(q.u, q.v), pl = { x, z, c: Math.cos(rot + (q.r || 0)), s: Math.sin(rot + (q.r || 0)), hw: q.w / 2, hd: q.d / 2, y: st.y + q.y, roof: !!q.roof, floor: !!q.floor, step: !!q.step, house: st }; plats.push(pl); const ext = Math.hypot(q.w, q.d) / 2 + 1; platGrid.addArea(pl, x - ext, z - ext, x + ext, z + ext); }
    } else if (SOLID.has(k)) addBox({ x: st.x, z: st.z, hw: st.w / 2, hd: st.d / 2, rot, tall: st.h > 1.6 ? 1 : 0, h: st.h, y0: st.y, part: k, site: st }); // سور/مضخة/عمود: بارتفاعه
    else if (['stall', 'board', 'logs', 'fwall'].includes(k)) addBox({ x: st.x, z: st.z, hw: st.w / 2, hd: st.d / 2, rot, tall: 1, h: st.h, site: st });
    else if (k === 'garage') { // حيطان من ثلاث جهات (الباب مفتوح صوب الساحة)، والمنضدة والتايرات لاصگة بالحيط
      const c = Math.cos(rot), s = Math.sin(rot), W = (u, v, hw, hd) => addBox({ x: st.x + u * c - v * s, z: st.z + u * s + v * c, hw, hd, rot, tall: 1, h: st.h, site: st });
      W(-st.w / 2 + 0.14, 0, 0.14, st.d / 2); W(0, -st.d / 2 + 0.14, st.w / 2, 0.14); W(0, st.d / 2 - 0.14, st.w / 2, 0.14);
      W(-1.2, -st.d / 2 + 0.55, 2.3, 0.42); W(-3.9, st.d / 2 - 0.62, 0.7, 0.5); W(2.6, st.d / 2 - 0.45, 0.9, 0.3);
    } else if (k === 'fuel') addBox({ x: st.x, z: st.z, hw: st.w / 2, hd: st.d / 2, rot, tall: 1, h: st.h, site: st });
    else if (k === 'fountain') addColl({ x: st.x, z: st.z, r: st.r });
    else if (k === 'well') addColl({ x: st.x, z: st.z, r: st.r, tall: 0 });
    else if (k === 'lamp' || k === 'signpost') addColl({ x: st.x, z: st.z, r: 0.14 });
    else if (k === 'palm') addColl({ x: st.x, z: st.z, r: 0.3, tall: 1, tree: 1 });
    else if (k === 'gate') for (const sd of [-1, 1]) addColl({ x: st.x - Math.sin(rot) * sd * 4.6, z: st.z + Math.cos(rot) * sd * 4.6, r: 0.55, tall: 1 });
    else if (k === 'pier') { const lake = st.lake ? I.lakes[0] : null, y = lake ? SEA + lake.lv + 0.55 : SEA + 0.95; const pl = { x: st.x, z: st.z, c: Math.cos(rot), s: Math.sin(rot), hw: st.w / 2, hd: st.d / 2, y }; st.y = y; plats.push(pl); const ext = Math.max(st.w, st.d) / 2 + 1; platGrid.addArea(pl, st.x - ext, st.z - ext, st.x + ext, st.z + ext); }
  }
  // 🌉 جسور الطرق المعبّدة: سطح مستوي فوك النهر (والنهر يمشي جوّه)، وسياج على الجنبين
  for (const br of I.bridges) {
    const y = SEA + br.y, pl = { x: br.x, z: br.z, c: br.c, s: br.s, hw: br.half + 1.5, hd: br.hw + 0.55, y, bridge: true }; plats.push(pl); const ext = br.half + br.hw + 2; platGrid.addArea(pl, br.x - ext, br.z - ext, br.x + ext, br.z + ext);
    for (const sd of [-1, 1]) addBox({ x: br.x - br.s * sd * (br.hw + 0.75), z: br.z + br.c * sd * (br.hw + 0.75), hw: br.half - 0.5, hd: 0.14, rot: Math.atan2(br.s, br.c), h: 1.1 });
  }
  // 🏁 السفاري: جدار التايرات وأعمدة قوس البداية (الأعلام مرنة: تنطوي، ما توكّف)
  { const SF = I.safari; for (const t of SF.furn.tires) addColl({ x: t.x, z: t.z, r: 0.5 }); const g0 = SF.furn.gates[0]; for (const sd of [-1, 1]) addColl({ x: g0.x - g0.dz * sd * (SF.hw + 1.4), z: g0.z + g0.dx * sd * (SF.hw + 1.4), r: 0.45, tall: 1 }); }
  // 🪧 لوحات الطرق: عمود رفيع
  for (const sg of I.signs) addColl({ x: sg.px, z: sg.pz, r: 0.14 });
  for (const w of I.welcome) for (const sd of [-1, 1]) addColl({ x: w.px - w.dz * sd * 1.2, z: w.pz + w.dx * sd * 1.2, r: 0.1 }); // عمودين على عرض اللوحة
  /** نطلّع الأرصفة: إذا داخل الرصيف يرجّع ارتفاعه */
  /** السطح الأعلى تحت up (إذا انطى up)، وإلا الأعلى: الأرصفة والجسور، ودرجات البيوت وسطوحها (طوابق فوك بعض) */
  function platAt(x, z, up) { let hit = null; platGrid.each(x, z, 0, (p) => { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx * p.c + dz * p.s) < p.hw + 0.05 && Math.abs(-dx * p.s + dz * p.c) < p.hd + 0.05 && (up == null || p.y <= up) && (!hit || p.y > hit.y)) hit = p; }); return hit; }

  // ---------------- 🌲 الغطاء النباتي: يتولد قطعة قطعة (32 م) حوالين اللاعب، ونفسه دايماً (بذرة ثابتة)، بمقاسات حقيقية
  const VC = 32, vcells = new Map(), vseed = (map.seed || 1) * 2654435761;
  const inValleyBox = (x, z) => { const lx = x - V.x, lz = z - V.z; return lx > -66 && lx < V.VL + 30 && Math.abs(lz) < 46; };
  const coverNear2 = (x, z) => { for (const c of cover) if (Math.abs(c.x - x) < 4.5 && Math.abs(c.z - z) < 4.5) return true; return false; };
  // 🌳 شجر مزروع بالتصميم: على سفوح طريق الجبل (أنواع حسب الارتفاع) و«ساحة الچنار» (چنارات كبيرة تضلّل الساحة)
  const PLANTED = new Map();
  { const PR = rng(0x7EE5), road = I.pavedRoads.find((r) => r.cls === 'summit');
    const addT = (t, x, z, s) => { const k = gk(Math.floor(x / VC), Math.floor(z / VC)); let l = PLANTED.get(k); if (!l) PLANTED.set(k, l = []); if (l.some((o) => Math.hypot(o.x - x, o.z - z) < 9)) return; l.push({ t, x, z, s, ry: PR() * TAU }); };
    if (M.plaza) { const P = M.plaza; for (const da of [-1.95, -1.0, 0, 1.0, 1.95]) { const a = P.face + Math.PI + da, rr = P.r - 8 + (Math.abs(da) > 1.5 ? 2 : 0); addT('chenar', P.x + Math.cos(a) * rr, P.z + Math.sin(a) * rr, 1.0 + PR() * 0.12); } }
    if (road) for (let i = 4; i < road.pts.length - 4; i += 3) {
      const p = road.pts[i], mr = M.rad(p.x, p.z); if (mr > M.edge - 20 || mr < M.RP + 45) continue;
      const a = road.pts[i - 1], b = road.pts[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      for (const sd of [-1, 1]) {
        if (PR() < 0.45) continue;
        const off = road.hw + 6.5 + PR() * 10, x = p.x + nx * sd * off + (PR() - 0.5) * 4, z = p.z + nz * sd * off + (PR() - 0.5) * 4;
        const q = I.nearPaved(x, z); if (q && q.d < q.hw + 5.5) continue; if (M.plaza && Math.hypot(x - M.plaza.x, z - M.plaza.z) < M.plaza.r + 6) continue;
        const alt = H(x, z) - SEA; if (alt > 800 || slope(x, z) > 1.5) continue;
        const u = PR(), t = alt < 330 ? (u < 0.28 ? 'chenar' : u < 0.52 ? 'oak' : u < 0.72 ? 'cherry' : u < 0.86 ? 'pomegranate' : 'pine') : alt < 600 ? (u < 0.42 ? 'oak' : u < 0.62 ? 'cherry' : 'pine') : 'pine';
        addT(t, x, z, (SPECIES[t] ? SPECIES[t].scale : 1) * (t === 'pine' ? 0.8 + PR() * 0.35 : 0.85 + PR() * 0.3));
      } } }
  function vegCell(ci, cj) {
    const key = gk(ci, cj); let c = vcells.get(key); if (c) return c;
    c = { ci, cj, x: (ci + 0.5) * VC, z: (cj + 0.5) * VC, items: [], colls: [], on: false };
    for (const p of PLANTED.get(key) || []) { const SPc = SPECIES[p.t]; c.items.push({ t: p.t, x: p.x, y: H(p.x, p.z) - 0.12, z: p.z, s: p.s, ry: p.ry }); c.colls.push({ x: p.x, z: p.z, r: (SPc ? SPc.coll : p.t === 'pine' ? 0.34 : 0.45) * p.s, tall: 1, tree: 1 }); }
    const r = rng(((ci * 73856093) ^ (cj * 19349663) ^ vseed) >>> 0);
    const x0 = ci * VC, z0 = cj * VC;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = x0 + (i + 0.5) * 8 + (r() - 0.5) * 5, z = z0 + (j + 0.5) * 8 + (r() - 0.5) * 5, roll = r(), sp = r(), sc = r(), ry = r() * TAU;
      if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20 || inValleyBox(x, z)) continue;
      const mr = M.rad(x, z);
      if (mr < M.edge + 5) { if (mr < M.RP + 3 || M.inMaze(x, z) || !clearOfTrail(x, z, 1.4) || bridgeAt(x, z)) continue; }
      if (I.reserved(x, z) || underZip(x, z) || coverNear2(x, z) || houseAt(x, z, 2.5, true) || yardWall(x, z, 1.6)) continue; // (ما يتداخل ويّا صخور الكمائن، ولا جوّه البيوت)
      const y = H(x, z), a = y - SEA;
      { const rk = reedK(x, z); if (rk > 0.4) { if (roll < 0.35 + rk) c.items.push({ t: 'reed', x, y: y - 0.1, z, s: 0.75 + rk * 0.35, ry }); continue; } } // 🌾 بقع القصب (للبعيد)
      if (a < 0.35) continue;
      const sl = Math.hypot(H(x + 1.5, z) - y, H(x, z + 1.5) - y) / 1.5;
      const fl = I.flora(x, z, a, I.coastS(x, z), sl);
      fl.t *= fl.t > 0.6 ? 0.2 : 0.15; fl.b *= 0.6; // 🌳 شجر أقل بكثير (حتى الغابات): السيارة تمشي براحة، والحشيش والزهور تملّي المكان
      if (mr < M.edge) fl.t = Math.min(1, fl.t * 2.6); // ⛰️ سفوح الجبل: غابة مفتوحة (بلوط زاگروس تحت وصنوبر فوك — island.flora)
      const onM = mr < M.edge; // ⛰️ الجبل: غابة أكثف (5 بالخلية و7 م بين الشجرات)
      if (roll < fl.t && (c.nTree || 0) < (onM ? 5 : 3) && !c.colls.some((o) => o.tree && Math.hypot(o.x - x, o.z - z) < (onM ? 7 : 9))) { // بالخلية (32 م) 3 شجرات بالأكثر، وبيناتهن 9 م
        c.nTree = (c.nTree || 0) + 1;
        let w = fl.pine + fl.oak + fl.palm + fl.olive; for (const id of SPECIES_IDS) w += fl[id] || 0; w = w || 1; let u = sp * w, t = 'olive';
        if ((u -= fl.pine) < 0) t = 'pine'; else if ((u -= fl.oak) < 0) t = 'oak'; else if ((u -= fl.palm) < 0) t = 'palm'; else if ((u -= fl.olive) < 0) t = 'olive'; else for (const id of SPECIES_IDS) if ((u -= fl[id] || 0) < 0) { t = id; break; }
        const SPc = SPECIES[t], s = SPc ? (0.85 + sc * 0.35) * SPc.scale : t === 'pine' ? 0.85 + sc * 0.4 : t === 'oak' ? 0.8 + sc * 0.4 : t === 'palm' ? 0.85 + sc * 0.35 : 0.8 + sc * 0.5;
        c.items.push({ t, x, y: y - 0.12, z, s, ry });
        c.colls.push({ x, z, r: (SPc ? SPc.coll : t === 'pine' ? 0.34 : t === 'oak' ? 0.45 : t === 'palm' ? 0.28 : 0.3) * s, tall: 1, tree: 1 });
      } else if (roll < fl.t + fl.b) c.items.push({ t: 'bush', x, y, z, s: 0.7 + sc * 0.9, ry });
      else if (roll < fl.t + fl.b + fl.rock) {
        const big = sc > 0.7, k = big ? 1.6 + sp * 2.4 : 0.5 + sp * 0.9;
        c.items.push({ t: big ? 'boulder' : 'rock', x, y: y - k * (0.25 + 0.55 * Math.min(sl, 1.3)), z, s: k, ry, rx: sp * 3, rz: sc * 3 });
        if (k > 1.1) c.colls.push({ x, z, r: k * 0.5 });
      }
    }
    vcells.set(key, c); return c;
  }
  /** ممر بلا شجر تحت الحبال المنزلقة (وين الحبل واطي) */
  function underZip(x, z) {
    if (typeof zips === 'undefined') return false;
    if (CABLE) { for (const st of CABLE.stations) if (Math.hypot(x - st.x, z - st.z) < 12) return true; // 🚡 لا شجر بالمحطات ولا تحت الحبل الواطي
      for (const lg of CABLE.legs) for (let i = 1; i < lg.pts.length; i++) { const A = lg.pts[i - 1], B = lg.pts[i], dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz, t = clamp(((x - A.x) * dx + (z - A.z) * dz) / l2, 0, 1); if (Math.hypot(x - A.x - dx * t, z - A.z - dz * t) < 7 && lerp(A.y, B.y, t) - H(x, z) < 30) return true; } }
    for (const zp of zips) for (const g of zp.segs) {
      const dx = g.B.x - g.A.x, dz = g.B.z - g.A.z, l2 = dx * dx + dz * dz, t = clamp(((x - g.A.x) * dx + (z - g.A.z) * dz) / l2, 0, 1);
      if (Math.hypot(x - g.A.x - dx * t, z - g.A.z - dz * t) < 7) { const cy = lerp(g.A.y, g.B.y, t) - g.sag * 4 * t * (1 - t); if (cy - H(x, z) < 28) return true; }
    }
    return false;
  }

  // ================================================================ 🌿🌼 المرج: حشيش قصير وطويل وزهور برية (طبيعية، حسب المكان)
  // الحشيش القصير يغطي المراعي، والطويل (80–140 سم) ببقع طبيعية — بالتلال وسفوح الجبل وحوالين الصخور: تختبي بيه للكمين.
  // الزهور ببقع من نفس النوع (مثل الطبيعة): كل نوع بموطنه (ارتفاع، قرب ماي، تلال، ساحل، حقول).
  const AR = I.areas, MC = 16, mcells = new Map();
  const zoneW = (Z, x, z) => (Z ? smooth(Z.r, Z.r * 0.6, Math.hypot(x - Z.x, z - Z.z)) : 0);
  const coverNear = (x, z) => { for (const c of cover) if (Math.abs(c.x - x) < 9 && Math.abs(c.z - z) < 9) return true; return false; };
  /** 🌾 كثافة الحشيش الطويل هنا (0..1) — نفسها للرسم وللاختباء */
  function tallK(x, z) {
    const a = H(x, z) - SEA; if (a < 0.6) return 0;
    let k = smooth(0.53, 0.66, fbm(x * 0.011 + 31, z * 0.011 - 17));
    k = Math.max(k, zoneW(AR.HILLS, x, z) * smooth(0.42, 0.56, fbm(x * 0.017 - 5, z * 0.017 + 9)));
    const mr = M.rad(x, z); if (mr > M.foot - 40 && mr < M.edge + 260) k = Math.max(k, smooth(0.45, 0.58, fbm(x * 0.02 + 3, z * 0.02 + 8)) * 0.95); // سفوح الجبل: كمائن
    k = Math.max(k, zoneW(AR.WHEAT, x, z)); // سهل السنابل
    k *= 1 - zoneW(AR.VILLAGE, x, z) * 0.9; k *= 1 - smooth(0.6, 0.85, forestAt(x, z)) * 0.7;
    return k;
  }
  /** 🌾 كثافة القصب هنا (0..1): بالماي الضحل وحوافه فقط — مثل الطبيعة
   *  • هور العنبر: جزر قصب كثيفة وبيناتها ممرات ماي مفتوحة (للمشحوف)، ويخف لحافة الهور.
   *  • ضفاف الأنهار: شريط متقطّع من حافة الماي لـ~5 م على اليابسة (مو بكل الضفة).
   *  • بحيرة القمر: حزام قصب على الشاطئ الضحل بفتحات. */
  function reedK(x, z) {
    const a = H(x, z) - SEA; if (a < -1) return 0;
    let k = 0; const MS = I.marsh, dm = Math.hypot(x - MS.x, z - MS.z);
    if (dm < MS.r) { const ad = a - MS.lv; if (ad > -0.75 && ad < 1.4) k = smooth(0.42, 0.5, fbm(x * 0.011 + 5, z * 0.011 - 3)) * smooth(MS.r, MS.r * 0.82, dm) * smooth(1.4, 0.7, ad) * smooth(-0.75, -0.45, ad); }
    const rv = I.nearRiver(x, z); if (rv) { const e = rv.d - rv.w, ad = a - rv.lv; if (e > -0.9 && e < 6 && ad > -0.7 && ad < 1.8) k = Math.max(k, smooth(-0.9, -0.3, e) * smooth(6, 2.5, e) * smooth(0.33, 0.43, fbm(x * 0.028 + 11, z * 0.028 - 7)) * smooth(1.8, 1.1, ad)); }
    for (const L of I.lakes) { const d = Math.hypot(x - L.x, z - L.z); if (d < L.r * 1.3) { const ad = a - L.lv; if (ad > -0.7 && ad < 1.2) k = Math.max(k, smooth(0.38, 0.48, fbm(x * 0.022 - 3, z * 0.022 + 6)) * smooth(-0.7, -0.4, ad) * smooth(1.2, 0.6, ad) * 0.95); } }
    return k;
  }
  function blockedReed(x, z, y) {
    if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20 || inValleyBox(x, z) || I.reserved(x, z) || bridgeAt(x, z)) return true;
    const rd = I.nearRoad(x, z); if (rd && rd.d < rd.hw + 1.2) return true;
    const pl = platAt(x, z); if (pl && pl.y > y - 0.3) return true;
    return false;
  }
  function blockedMeadow(x, z, y) {
    if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20 || inValleyBox(x, z)) return true;
    const mr = M.rad(x, z); if (mr < M.edge + 5) { if (mr < M.RP + 2 || M.inMaze(x, z) || !clearOfTrail(x, z, 0.5)) return true; }
    if (I.reserved(x, z) || houseAt(x, z, 0.6, true) || yardWall(x, z, 0.5)) return true;
    const rd = I.nearRoad(x, z); if (rd && rd.d < rd.hw + (rd.road && rd.road.paved ? 1.1 : 0.35)) return true;
    const rv = I.nearRiver(x, z); if (rv && rv.d < rv.w + 0.4) return true;
    if (I.safari.fieldK(x, z, I.coastS(x, z)) > 0.15) return true;
    const pl = platAt(x, z); if (pl && pl.y > y - 0.3) return true;
    return false;
  }
  // الزهور: [النوع، شرط الموطن]
  const FLOWER_HABITAT = [
    ['poppy', (e) => e.a < 150 && e.forest < 0.5 ? 1 : 0], // خشخاش أحمر: حقول ومراعي واطية
    ['anemone', (e) => e.a < 200 && e.forest < 0.7 ? 0.9 : 0], // شقائق النعمان
    ['chamomile', (e) => e.a < 130 ? 1 : 0], // بابونج
    ['daisy', (e) => e.a < 110 ? 0.8 : 0], // أقحوان أصفر (ترنجان)
    ['mustard', (e) => e.a < 120 && e.forest < 0.3 ? 0.7 : 0], // خردل بري أصفر
    ['cornflower', (e) => e.wheat > 0.2 || (e.a < 90 && e.forest < 0.3) ? 0.8 : 0], // قنطريون أزرق
    ['saffron', (e) => e.a > 30 && e.a < 280 ? 1 + e.hills : 0], // زعفران
    ['tulip', (e) => e.a > 110 && e.a < 460 ? 1 + e.mount : 0], // توليب جبلي أحمر
    ['iris', (e) => e.wet > 0 ? 1.6 * e.wet : 0], // سوسن قرب الماي
    ['thyme', (e) => e.thyme + e.hills * 0.6 + (e.sl > 0.35 && e.a > 40 ? 0.4 : 0)], // زعتر بري
    ['narcissus', (e) => e.coast ? 1.3 : 0], // نرجس ساحلي
  ];
  function meadowCell(ci, cj) {
    const key = gk(ci, cj); let c = mcells.get(key); if (c) return c;
    c = { items: [] }; const r = rng(((ci * 92837111) ^ (cj * 689287499) ^ (vseed + 77)) >>> 0), x0 = ci * MC, z0 = cj * MC;
    const cx = x0 + MC / 2, cz = z0 + MC / 2, ya = H(cx, cz), a = ya - SEA;
    // 🌾 القصب: كتل كثيفة (~كتلة لكل 1.6 م²) حسب الموطن
    const rk = Math.max(reedK(cx, cz), reedK(x0 + 2, z0 + 2), reedK(x0 + MC - 2, z0 + 2), reedK(x0 + 2, z0 + MC - 2), reedK(x0 + MC - 2, z0 + MC - 2));
    if (rk > 0.12) for (let k = 0; k < 160; k++) { const x = x0 + r() * MC, z = z0 + r() * MC, kk = reedK(x, z), u = r(); if (kk < 0.25 || u > kk * 1.2) continue; const y = H(x, z); if (blockedReed(x, z, y)) continue; c.items.push({ t: 'qR', x, y: y - 0.1, z, s: (0.82 + r() * 0.3) * (0.75 + 0.25 * kk), ry: r() * TAU }); }
    if (a < 0.4) { mcells.set(key, c); return c; }
    const s = I.coastS(cx, cz), sl0 = slope(cx, cz), fl = I.flora(cx, cz, a, s, sl0), forest = Math.min(1, fl.t / 0.8);
    const coast = s < 110 && a < 6, wheat = zoneW(AR.WHEAT, cx, cz), hills = zoneW(AR.HILLS, cx, cz);
    const meadow = smooth(0.3, 0.6, fbm(cx * 0.006 - 13, cz * 0.006 + 4)) * 0.6 + 0.4;
    let shortN = Math.round((coast ? 10 : 150 * meadow * (1 - forest * 0.55)) * (a > 380 ? 0.35 : 1) * (sl0 > 0.8 ? 0.4 : 1));
    // بقع الزهور: نوع واحد بالبقعة (يتبدّل بالمسافة)
    const rv = I.nearRiver(cx, cz), wet = Math.max(rv ? smooth(rv.w + 30, rv.w + 2, rv.d) : 0, zoneW(AR.MARSH, cx, cz) * 0.8, zoneW({ x: AR.LAKE.x, z: AR.LAKE.z, r: AR.LAKE.r + 60 }, cx, cz) * 0.7);
    const env = { a, forest, wheat, hills, coast, wet, sl: sl0, thyme: Math.hypot(cx - AR.THYME.x, cz - AR.THYME.z) < 320 ? 1.6 : 0, mount: M.rad(cx, cz) < M.edge + 300 ? 1 : 0 };
    const patch = smooth(0.5, 0.66, fbm(cx * 0.018 + 77, cz * 0.018 - 41)) * (1 - forest * 0.6);
    let flower = null, fN = 0;
    if (patch > 0.05) { const opts = FLOWER_HABITAT.map(([id, f]) => [id, f(env)]).filter((o) => o[1] > 0); if (opts.length) { const tot = opts.reduce((q, o) => q + o[1], 0); let u = vnoise(Math.floor(cx / 48) * 1.7 + 3.1, Math.floor(cz / 48) * 1.3 - 7.7) * tot; for (const o of opts) { if ((u -= o[1]) <= 0) { flower = o[0]; break; } } flower = flower || opts[0][0]; fN = Math.round(patch * 34); } }
    const TT = 64, tries = shortN + TT + fN;
    for (let k = 0; k < tries; k++) {
      const x = x0 + r() * MC, z = z0 + r() * MC, y = H(x, z), sc = r(), ry = r() * TAU;
      if (y - SEA < 0.45 || blockedMeadow(x, z, y)) continue;
      const sl = slope(x, z); if (sl > 1.15) continue;
      if (k < shortN) { c.items.push({ t: coast ? 'gD' : 'gS', x, y: y - 0.03, z, s: 0.75 + sc * 0.6, ry }); continue; }
      if (k < shortN + TT) { if (coast) continue; const tk = tallK(x, z); if (tk > 0.5 && r() < Math.min(1, (tk - 0.4) * 1.6) || (coverNear(x, z) && r() < 0.5)) c.items.push({ t: wheat > 0.5 ? 'gW' : 'gT', x, y: y - 0.05, z, s: 0.8 + sc * 0.45, ry }); continue; }
      if (flower) c.items.push({ t: 'f_' + flower, x, y: y - 0.02, z, s: 0.8 + sc * 0.45, ry });
    }
    mcells.set(key, c); if (mcells.size > 6000) { let n = 0; for (const kk of mcells.keys()) { mcells.delete(kk); if (++n > 2500) break; } }
    return c;
  }
  const tallGrassAt = (x, z) => { const q = reedK(x, z); if (q > 0.45) return 0.6 + q * 0.4; /* بالقصب تختفي */ const k = tallK(x, z); return k > 0.5 && !blockedMeadow(x, z, H(x, z)) ? k : 0; };
  let vegAt = null;
  /** نفعّل عوائق الشجر حوالين نقطة (وننطّي البعيدة)، ونمسح الذاكرة البعيدة كلش */
  function ensureVeg(x, z, rad = 170) {
    if (vegAt && Math.hypot(x - vegAt[0], z - vegAt[1]) < 12) return; vegAt = [x, z];
    const ci0 = Math.floor((x - rad) / VC), ci1 = Math.floor((x + rad) / VC), cj0 = Math.floor((z - rad) / VC), cj1 = Math.floor((z + rad) / VC);
    for (let i = ci0; i <= ci1; i++) for (let j = cj0; j <= cj1; j++) {
      const c = vegCell(i, j); if (c.on) continue; c.on = true;
      for (const k of c.colls) { colliders.push(k); cgrid.add(k); if (k.tree) dAdd(k, 1); }
    }
    for (const c of vcells.values()) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (c.on && d > rad + 80) { c.on = false; for (const k of c.colls) { cgrid.remove(k); if (k.tree) dAdd(k, -1); } }
      if (!c.on && d > 1900) vcells.delete(gk(c.ci, c.cj));
    }
  }
  const forestAt = (x, z) => (dgrid.get(gk(Math.floor(x / 6), Math.floor(z / 6))) || 0) / 3; // غابة مفتوحة (ببجي): الشجر بعيد عن بعضه

  // ---------------- المنصّات: الجسور والحجار وسطيحة الإطلالة
  const bgrid = makeGrid(4); for (const b of M.bridges) for (let k = b.i; k <= b.j; k++) bgrid.add(b.seg.pts[k]);
  function bridgeAt(x, z) {
    let best = null, bd = Infinity;
    bgrid.each(x, z, 1, (p) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p; } });
    if (!best || bd > 2.5) return null;
    const s = best.seg.pts, q = s[Math.min(best.k + 1, s.length - 1)], o = s[Math.max(best.k - 1, 0)];
    let tx = q.x - o.x, tz = q.z - o.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const al = (x - best.x) * tx + (z - best.z) * tz, lat = Math.abs((x - best.x) * -tz + (z - best.z) * tx);
    if (lat > best.hw + 0.05) return { off: true, p: best, tx, tz, lat };
    const nb = s[clamp(best.k + (al > 0 ? 1 : -1), 0, s.length - 1)];
    if (nb.kind !== 'bridge' && Math.abs(al) > 0.35) return null; // برّة طرف الجسر
    if (best.gap && Math.abs(al) < 0.32) return { hole: true, p: best, tx, tz, lat };
    return { y: lerp(best.y, nb.y, clamp(Math.abs(al) / 0.8, 0, 1)), p: best, tx, tz, lat };
  }
  const deck = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, y: -1e9 }; // (سطيحة التلسكوب القديمة انشالت)
  /** أعلى سطح تكدر توكف عليه تحت (أو قريب من) ارتفاعك: الأرض أو جسر أو حجرة أو السطيحة */
  function surfaceAt(x, z, yRef, air) {
    let y = H(x, z), kind = null, plat = null;
    const up = (yRef == null ? Infinity : yRef + 0.7);
    if (yRef != null && M.rad(x, z) < M.foot) { // الطريق سطح بمستواه (حتى بالزكزاك ما يختلط طريق بطريق)
      const q = M.nearest(x, z, yRef, 1);
      if (q && q.d <= q.p.hw + 0.25 && q.p.kind !== 'bridge' && q.p.kind !== 'stones' && q.y - 0.04 <= up && Math.abs(q.y - 0.04 - y) < 7) { y = q.y - 0.04; kind = 'path'; }
    }
    const b = bridgeAt(x, z); if (b && b.y != null && b.y <= up && b.y > y - 0.01) { y = b.y; kind = 'bridge'; plat = b; }
    for (const s of M.stones) { const d = Math.hypot(x - s.x, z - s.z); if (d < s.r + (air ? 0.5 : 0) && s.y <= up && s.y > y) { y = s.y; kind = 'stone'; plat = s; } }
    if (x > deck.x0 && x < deck.x1 && z > deck.z0 && z < deck.z1 && deck.y <= up && deck.y >= y - 0.2) { y = deck.y; kind = 'deck'; }
    const pl = platAt(x, z, up); if (pl && pl.y <= up && pl.y > y) { y = pl.y; kind = pl.house ? (pl.roof ? 'roof' : 'step') : 'pier'; plat = pl.house ? pl : plat; } // رصيف خشب، أو درج/سطح بيت
    return { y, kind, plat, b };
  }
  /** نوع الأرض (للصوت والسرعة) */
  const WET = { wet: false }; // 🌧️ المطر (السباق): التراب والحشيش يصيرن طين يعلّگ السيارات
  function groundKind(x, z, y) {
    const r = M.rad(x, z);
    if (r < M.RP + 0.5 && Math.abs(y - M.HS) < 0.6) return 'plaza';
    if (r < M.edge) { const pv = I.nearPaved(x, z); if (pv && pv.d < pv.hw + 0.35 && Math.abs(pv.a + SEA - y) < 1.2) return pv.style; }
    if (r < M.foot) { const q = M.nearest(x, z, y, 1); if (q && q.d < q.p.hw) return q.p.kind === 'stones' ? 'trail' : q.p.kind; }
    const [lx, lz] = V.toL(x, z); if (lx > -2 && lx < V.VL + 2 && Math.abs(lz) < V.FLOOR + 1) return 'grass';
    if (r > M.edge) {
      const a = y - SEA, pv = I.nearPaved(x, z);
      if (pv && pv.d < pv.hw + 0.35 && Math.abs(pv.a + SEA - y) < 1.2) return pv.style; // إسفلت / بلاط / حجر
      const pl = platAt(x, z, y + 0.3); if (pl && pl.bridge && Math.abs(pl.y - y) < 0.6) return 'asphalt';
      if (pl && pl.house && Math.abs(pl.y - y) < 0.6) return 'plaza'; // سطح أو درج طين (صوت خطوة صلبة)
      if (houseAt(x, z, 0, true)) return 'plaza'; // جوّه البيت: أرض طين مرصوص
      const rd = I.nearDirt(x, z);
      if (rd && rd.d < rd.hw + (rd.mud ? 1.2 : 0.3)) return rd.mud ? 'mud' : 'trail';
      if (Math.hypot(x - I.fajr.x, z - I.fajr.z) < 50 || I.paved(x, z)) return 'plaza';
      const cs = I.coastS(x, z), sk = I.safari.kindAt(x, z, cs); if (sk) return sk; // 🏁 مسار السفاري (رمل مرصوص) والكثبان (رمل طري)
      if (a < 3.5 && cs < 150) return 'sand';
    }
    if (slope(x, z) > 0.85) return 'rock';
    return forestAt(x, z) > 0.55 ? 'forest' : 'grass';
  }
  /** الماي: الساقية بالجبل (تسحبك)، ونهر الوادي (تخوض بيه) */
  function water(x, z, y) {
    const [lx, lz] = V.toL(x, z);
    if (lx > -6 && lx < V.VL + 6 && Math.abs(lz - V.riverZ(lx)) < 0.95) { const lv = V.waterLevel(lx); if (y < lv + 0.3) return { kind: 'river', level: lv }; }
    return I.water(x, z, y);
  }
  /** نطلّع الدايرة من العوائق (يرجّع الموقع الجديد) */
  let cstamp = 0;
  const CAR_F = () => true; // فلتر خاص بالسيارة (يشوف البوابات)
  /** y (إذا انطى): رجلين اللاعب، وbh طوله — العوائق اللي إلها ارتفاع (حيطان البيوت، الشبابيك، المحجر) تصد بس إذا تتقاطع ويّا جسمه */
  function collide(x, z, r, filter, y, bh = 1.7) {
    for (let it = 0; it < 2; it++) {
      const st = ++cstamp;
      cgrid.each(x, z, 1, (c) => {
        if (c._st === st) return; c._st = st;
        if (c.carOnly && (filter !== CAR_F || c.open)) return; // بوابة طريق القمة: للسيارة بس، ولمن تنفتح ما تصد
        if (filter && filter !== CAR_F && !filter(c)) return;
        if (c.door && c.door.open) return; // باب مفتوح
        if (y != null && c.y0 != null && (y >= c.y0 + c.h - 0.35 || y + bh <= c.y0)) return; // فوكه (يصعد عليه) أو جوّاه (تحت العتبة)
        if (c.box) { // مستطيل دوّار: نطلع لأقرب وجه
          const dx = x - c.x, dz = z - c.z; let u = dx * c.c + dz * c.s, v = -dx * c.s + dz * c.c;
          const eu = u - clamp(u, -c.hw, c.hw), ev = v - clamp(v, -c.hd, c.hd), d2 = eu * eu + ev * ev;
          if (d2 >= r * r) return;
          if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; u += eu * k; v += ev * k; }
          else { const pu = c.hw - Math.abs(u), pv = c.hd - Math.abs(v); if (pu < pv) u = (u < 0 ? -1 : 1) * (c.hw + r); else v = (v < 0 ? -1 : 1) * (c.hd + r); }
          x = c.x + u * c.c - v * c.s; z = c.z + u * c.s + v * c.c; return;
        }
        const dx = x - c.x, dz = z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-8) { const d = Math.sqrt(d2), k = (rr - d) / d; x += dx * k; z += dz * k; }
      });
    }
    return [clamp(x, -HALF + 3, HALF - 3), clamp(z, -HALF + 3, HALF - 3)];
  }
  const YF = (o) => o.site && YARDS.has(o.site.kind);
  /** قريب من سور بستان؟ (الشجر ما ينبت بالسور) */
  function yardWall(x, z, r) { const [cx, cz] = collide(x, z, r, YF); return Math.hypot(cx - x, cz - z) > 0.001; }
  /** 🧱 قمة أعلى عائق (بارتفاعه) بالنقطة: null = ماكو، false = عالي ما ينعبر (فوك 1.65 م من y)، رقم = قمته */
  function topAt(x, z, y) { let top = null, tall = false;
    cgrid.each(x, z, 1, (c) => { if (c.y0 == null || (c.door && c.door.open)) return; const t = c.y0 + c.h; if (t <= y + 0.3 || c.y0 >= y + 1.7) return;
      let inside; if (c.box) { const dx = x - c.x, dz = z - c.z; inside = Math.abs(dx * c.c + dz * c.s) < c.hw && Math.abs(-dx * c.s + dz * c.c) < c.hd; } else inside = Math.hypot(x - c.x, z - c.z) < c.r;
      if (!inside) return; if (t > y + 1.65) tall = true; else top = Math.max(top ?? -1e9, t); });
    return tall ? false : top; }
  const tallNear = (x, z, f) => cgrid.each(x, z, 1, (c) => c.tall && f(c));
  // ⛰️ استراحات الجبل: ساحة القمة، وساحة الچنار (إذا موجودة)
  M.rest.push({ id: 'summit', x: M.x - 6, z: M.z + 4, y: M.HS, name: 'قمة الهيبة', face: 0, flag: false, plaza: true });
  if (M.plaza) M.rest.push({ id: 'chenar', x: M.plaza.x, z: M.plaza.z, y: M.plaza.y, name: 'ساحة الچنار', face: M.plaza.face || 0, flag: false });
  const restPoints = [...I.rest.map((p) => ({ ...p, y: H(p.x, p.z) })), ...M.rest, ...V.rest]; // أول وحدة = ساحة الفجر (البداية)

  const zips = [], anchors = []; // (الحبال المنزلقة ونقاط التسلّق القديمة انشالت: الجبل يتصعد بطريقه اللولبي)
  // ---------------- 🚡 التلفريك: محطة تحت (يم الجبل) ← ساحة الچنار ← القمة. خطّين، كل خط كابينة بدقيقة، وأعمدة وين الحبل يقرب من الگاع
  const CABLE = (() => {
    const P = M.plaza; if (!P) return null;
    const HANG = 4.6, top = M.rest.find((q) => q.id === 'summit');
    const pa = Math.atan2(P.z - M.z, P.x - M.x), dirB = [Math.cos(pa), Math.sin(pa)];
    let base = null; // محطة تحت: برّا الجبل باتجاه الساحة، أرض مستوية، بعيدة عن البنايات والطرق
    for (let k = 0; k < 900 && !base; k++) { const a = pa + (((k % 25) - 12) * 0.05), r = 1180 + Math.floor(k / 25) * 25, x = M.x + Math.cos(a) * r, z = M.z + Math.sin(a) * r, y = H(x, z);
      if (y - SEA < 3 || water(x, z, y + 0.05) || I.reserved(x, z) || houseAt(x, z, 14) || I.sites.some((q) => Math.hypot(q.x - x, q.z - z) < 30) || I.zones.some((q) => Math.hypot(q.x - M.x, q.z - M.z) > 300 && Math.hypot(q.x - x, q.z - z) < (q.r || 100) * 0.9)) continue; // (برّا المناطق: لا بالقرية ولا بالوادي)
      const rd = I.nearRoad(x, z); if (rd && rd.d < rd.hw + 8) continue; const pv = I.nearPaved(x, z); if (pv && pv.d < pv.hw + 8) continue;
      let lo = 1e9, hi = -1e9; for (const [dx, dz] of [[0, 0], [5, 5], [-5, 5], [5, -5], [-5, -5]]) { const q = H(x + dx, z + dz); lo = Math.min(lo, q); hi = Math.max(hi, q); } if (hi - lo > 1.5) continue;
      base = { x, z, y: lo }; }
    if (!base) return null;
    const toB = Math.atan2(base.z - P.z, base.x - P.x), toS = Math.atan2(top.z - P.z, top.x - P.x);
    const plz = { x: P.x + Math.cos(toB) * (P.r - 9), z: P.z + Math.sin(toB) * (P.r - 9), y: P.y };
    const sx = top.x + Math.cos(toS + Math.PI) * 14, sz = top.z + Math.sin(toS + Math.PI) * 14, sum = { x: sx, z: sz, y: H(sx, sz) };
    const stations = [{ ...base, name: 'محطة التلفريك', yaw: Math.atan2(plz.z - base.z, plz.x - base.x) }, { ...plz, name: 'ساحة الچنار', yaw: toB + Math.PI }, { ...sum, name: 'قمة الهيبة', yaw: Math.atan2(plz.z - sum.z, plz.x - sum.x) }];
    const leg = (A, B, offA, offB, names) => { const dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      const a = { x: A.x + ux * offA, z: A.z + uz * offA, y: A.y + HANG, gy: A.y }, b = { x: B.x - ux * offB, z: B.z - uz * offB, y: B.y + HANG, gy: B.y }, pts = [a, b];
      for (let it = 0; it < 14; it++) { let worst = null; // الحبل لازم يبقى 14 م فوك الگاع (الكابينة تتعلّگ 4.6 م تحته)
        for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], Ls = Math.hypot(q.x - p.x, q.z - p.z), n = Math.ceil(Ls / 6);
          for (let j = 1; j < n; j++) { const t = j / n, x = lerp(p.x, q.x, t), z = lerp(p.z, q.z, t), y = lerp(p.y, q.y, t), g = H(x, z), near = Math.min(Math.hypot(x - a.x, z - a.z), Math.hypot(x - b.x, z - b.z)), need = g + (near < 30 ? HANG + 1.5 : 14) - y; if (need > 0.5 && (!worst || need > worst.need)) worst = { i, x, z, need, g }; } }
        if (!worst) break; pts.splice(worst.i + 1, 0, { x: worst.x, z: worst.z, y: worst.g + 20, gy: worst.g, pylon: true }); }
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z));
      const L = cum[cum.length - 1];
      const at = (s) => { s = clamp(s, 0, L); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), p = pts[i - 1], q = pts[i]; return { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), z: lerp(p.z, q.z, t), yaw: Math.atan2(q.z - p.z, q.x - p.x) }; };
      return { names, pts, L, at, ends: [{ x: a.x, z: a.z, y: A.y }, { x: b.x, z: b.z, y: B.y }], v: L / 60 }; };
    const legs = [leg(stations[0], stations[1], 0, 1.8, ['التلفريك ← ساحة الچنار', 'التلفريك ← المحطة التحتانية']), leg(stations[1], stations[2], 1.8, 0, ['التلفريك ← قمة الهيبة', 'التلفريك ← ساحة الچنار'])];
    for (const st of stations) { const c = Math.cos(st.yaw), s2 = Math.sin(st.yaw); for (const [u, v] of [[-3.4, -3.2], [3.4, -3.2], [-3.4, 3.2], [3.4, 3.2]]) addBox({ x: st.x + u * c - v * s2, z: st.z + u * s2 + v * c, hw: 0.2, hd: 0.2, rot: st.yaw, tall: 1, h: 5.6, y0: st.y, part: 'cable' }); }
    for (const lg of legs) for (const p of lg.pts) if (p.pylon) addColl({ x: p.x, z: p.z, r: 0.9, tall: 1, h: p.y - p.gy, y0: p.gy, part: 'pylon' });
    return { HANG, stations, legs };
  })();
  // ---------------- 🪨 غطاء السفوح جنب طريق القمة: صخور وشجيرات وأطلال على 8–26 م من الطريق (للكمين والاختباء — والطريق نفسه مكشوف)
  const cover = [];
  { const road = I.pavedRoads.find((r) => r.cls === 'summit'), CR = rng(0xC0E7);
    if (road) for (let i = 6; i < road.pts.length - 6; i += 9) { const p = road.pts[i], a = road.pts[i - 1], b = road.pts[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      if (M.rad(p.x, p.z) < M.RP + 12) continue;
      for (const sd of [-1, 1]) { if (CR() < 0.35) continue; const off = road.hw + 8 + CR() * 18, cx = p.x + nx * sd * off, cz = p.z + nz * sd * off;
        if (slope(cx, cz) > 1.1 || I.nearPaved(cx, cz) && I.nearPaved(cx, cz).d < I.nearPaved(cx, cz).hw + 5 || cover.some((c) => Math.hypot(c.x - cx, c.z - cz) < 14)) continue;
        const kind = CR() < 0.5 ? 'rocks' : CR() < 0.7 ? 'ruin' : 'bush', y = H(cx, cz), rot = CR() * 6.28;
        cover.push({ x: cx, z: cz, y, kind, rot, s: 0.9 + CR() * 0.5 }); if (kind !== 'bush') addColl({ x: cx, z: cz, r: 1.6 }); } } }
  const gate = null; // (ماكو بوابة: طريق الجبل مفتوح للكل)
  // ================================================================ 🏝️☁️ ساحة السماء: جزيرة عايمة عالية جداً (1750 م فوك البحر) ترفعها محرّكات،
  // تلف ببطء فوك الجزيرة. اللاعب يبدي منها (ساحة انتظار تساع 100+ شخص)، ينط من منصة ويفتح المظلة وينزل وين ما يريد — وما يرجع لها أبد
  const SKY = (() => {
    const R = 78, PADS = [0, 60, 120, 180, 240, 300].map((d) => (d + 15) * D2R), PAD_W = 4.2, PAD_L = 11, Y = SEA + 1750, ORB = 640, PERIOD = 1500; // تلف فوك نص الجزيرة (~2.7 م/ث)
    const items = [], col = [];
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    // الجناح الوسطاني: قبة على 8 أعمدة، وبالنص طاولة خريطة الجزيرة
    for (let k = 0; k < 8; k++) { const [x, z] = at((k / 8) * TAU, 8.5); col.push({ x, z, r: 0.55 }); }
    items.push({ t: 'pavilion', x: 0, z: 0 }); col.push({ x: 0, z: 0, r: 2.1 });
    // 📜 لوحة طلبات أبو جاسم: قبال مكان الوصول، وجهها للبرّا
    const BA = 45 * D2R, BR = 16; const board = { x: Math.cos(BA) * BR, z: Math.sin(BA) * BR, rot: BA, fx: Math.cos(BA), fz: Math.sin(BA), a: BA };
    items.push({ t: 'board', ...board }); for (const u of [-1.6, 0, 1.6]) col.push({ x: board.x - board.fz * u - board.fx * 0.2, z: board.z + board.fx * u - board.fz * 0.2, r: 0.95 });
    const spawn = { x: Math.cos(BA) * (BR + 4.6), z: Math.sin(BA) * (BR + 4.6), face: BA + Math.PI };
    // 👳 بسطة أبو جاسم: يم لوحة طلباته (أبو جاسم صار بس هنا بساحة السماء)
    { const a = BA + 0.36, r = 25.5, x = Math.cos(a) * r, z = Math.sin(a) * r; items.push({ t: 'bazaar', x, z, a }); col.push({ x, z, r: 2.6 }); col.push({ x: x - Math.cos(a) * 2.4, z: z - Math.sin(a) * 2.4, r: 0.45 }); }
    // ممرات من النص للمنصات، وبين الممرات: حدائق، نخل، مصاطب انتظار، فوانيس
    PADS.forEach((pa, i) => {
      const mid = pa + Math.PI / 6;
      const [gx, gz] = at(mid, 50); items.push({ t: 'garden', x: gx, z: gz, a: mid }); col.push({ x: gx, z: gz, r: 5.2 });
      for (const off of [-0.17, 0.17]) { const [px, pz] = at(mid + off, 33); items.push({ t: 'palm', x: px, z: pz }); col.push({ x: px, z: pz, r: 0.95 }); }
      for (const off of [-0.32, 0, 0.32]) { if (Math.abs(angDiff(mid + off, BA)) < 0.05) continue; const [bx, bz] = at(mid + off, 22); items.push({ t: 'bench', x: bx, z: bz, a: mid + off }); col.push({ x: bx, z: bz, r: 0.8 }); }
      for (const off of [-0.11, 0.11]) { const [lx, lz] = at(pa + off, 66); items.push({ t: 'lamp', x: lx, z: lz }); col.push({ x: lx, z: lz, r: 0.2 }); }
      items.push({ t: 'pad', a: pa, i });
    });
    { const a = 165 * D2R, [x, z] = at(a, 63); items.push({ t: 'cafe', x, z, a }); col.push({ x, z, r: 3.2 }); // كشك قهوة وشاي (بين ممرّين، مو عليهن)
      for (let k = 0; k < 3; k++) { const b = a + (k - 1) * 0.12, [tx, tz] = at(b, 57.5); col.push({ x: tx, z: tz, r: 0.75 }); } }
    // ناس ينتظرون (لاعبين): مجاميع صغيرة
    const rr = rng(4242), people = [];
    const onPath = (x, z) => PADS.some((pa) => { const u = x * Math.cos(pa) + z * Math.sin(pa), v = -x * Math.sin(pa) + z * Math.cos(pa); return u > 0 && Math.abs(v) < 3.6; });
    for (let g = 0; g < 16; g++) { const a = rr() * TAU, r = 14 + rr() * 50, [cx, cz] = at(a, r); if (r < 13.5 || onPath(cx, cz) || Math.hypot(cx - spawn.x, cz - spawn.z) < 6 || col.some((c) => Math.hypot(c.x - cx, c.z - cz) < c.r + 2.5)) continue; const n = 2 + Math.floor(rr() * 3);
      for (let k = 0; k < n; k++) { const b = (k / n) * TAU + rr(), x = cx + Math.cos(b) * 1.1, z = cz + Math.sin(b) * 1.1; people.push({ x, z, face: Math.atan2(cz - z, cx - x), act: Math.floor(rr() * 4), seed: rr() }); col.push({ x, z, r: 0.42 }); } }
    // ارتفاع الأرضية: الجناح بدرجتين (0.3 ثم 0.6)، ولسان المنصة فوك العشب بشوية
    const floorAt = (x, z) => { const r = Math.hypot(x, z); return r < 10.5 ? 0.6 : r < 11.6 ? 0.3 : r > R - 1 ? 0.03 : 0; };
    const pos = (t) => { const w = (t / PERIOD) * TAU; return { x: Math.cos(w) * ORB, z: Math.sin(w) * ORB, y: Y + Math.sin(t * 0.15) * 0.6, vx: -Math.sin(w) * ORB * (TAU / PERIOD), vz: Math.cos(w) * ORB * (TAU / PERIOD) }; };
    // للكاميرا: شنو يغطّي (سعف النخل، الشجر، قبة الجناح، اللوحة، الكشك) — دوائر بارتفاع
    const tall = [];
    for (const it of items) {
      if (it.t === 'palm') tall.push({ x: it.x, z: it.z, r: 3.4, y0: 3.2, y1: 10.5 });
      else if (it.t === 'garden') tall.push({ x: it.x, z: it.z, r: 3.6, y0: 1.2, y1: 7.5 });
      else if (it.t === 'board') tall.push({ x: it.x, z: it.z, r: 2.5, y0: 0, y1: 4.9 });
      else if (it.t === 'cafe') tall.push({ x: it.x, z: it.z, r: 3, y0: 0, y1: 3.1 });
      else if (it.t === 'pavilion') tall.push({ x: 0, z: 0, r: 9.9, y0: 6.8, y1: 13.8 });
    }
    // 🎆 «الرجعة للسما»: لمن تنطلق شعلة، المحاكاة تقود الجزيرة بنفسها (live)؛ وإلا تمشي بمسارها الهادي (pos)
    const live = { on: false, x: 0, z: 0, y: Y, vx: 0, vz: 0, vy: 0 }, BOTTOM = 101; // راس الصخرة تحتها بـ 101 م (منه يتدلّى حبل السلّة)
    const now = (t) => (live.on ? live : pos(t));
    return { R, PADS, PAD_W, PAD_L, Y, ORB, PERIOD, items, col, people, pos, now, live, BOTTOM, floorAt, board, spawn, tall };
  })();
  return {
    SKY, gate, CAR_F,
    map, HALF, M, V, H, slope, plains, surfaceAt, groundKind: (x, z, y) => { const k = groundKind(x, z, y); return WET.wet && (k === 'grass' || k === 'trail' || k === 'track' || k === 'forest' || k === 'dune' || k === 'sand') ? 'mud' : k; }, wetState: WET, water, collide, colliders, addColl, removeColl: (c) => { cgrid.remove(c); const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); }, tallNear, cgrid,
    veg, meadowHas: (ci, cj) => mcells.has(gk(ci, cj)), reedK, forestAt, houseAt, topAt, cellarAt, CABLE, platBlock, CELLARS, Hmesh: (x, z) => H(x, z, true), restPoints, bridgeAt, deck, I, SEA, VC, vegCell, ensureVeg, platAt, zoneAt: I.zoneAt, zips, anchors, cover, meadowCell, MC, tallGrassAt,
  };
}
