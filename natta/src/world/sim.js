// 🧠 نطّة — محاكاة العالم المفتوح: كائنات (البطل، الذيابة، الخنازير، الغزال، الناس) بنفس القوانين.
// كل كائن يتحرك بأوامر (مشي باتجاه، نطة، فعالية): البطل من اللاعب، والحيوانات من «عقل» بسيط.
// بالمستقبل أوامر اللاعبين الثانيين تجي من الإنترنت بنفس الشكل، والمحاكاة تشتغل على السيرفر (ما بيها رسم).
import { TAU, clamp, lerp, smooth, damp, rng, angDiff, dampAngle } from '../lib3d.js';
import { createBuggy, BUGGY } from './vehicle.js';
import { makeContract, spawnContract, contractPay, byId as ORD, TIERS, HOW, dayKey } from './orders.js';

const GRAV = 9.81, SLOPE_MAX = 1.0, SLIDE = 1.15, BOOT_SLOPE = 1.45, BOOT_SLIDE = 1.6; // 🥾 جزمة الجبل: تصعد منحدرات أشد
// 🏃 سرعات مثل لاعب ببجي موبايل (م/ث): مشي 1.7، ركض 4.7، ركض سريع 6.3 (23 كم/س). سباحة 1.0–1.5، الجاذبية 9.81 والنطة ~0.7 م
export const SPEED = { walk: 1.7, walkMin: 0.6, jog: 3.6, run: 4.7, sprint: 6.3, swim: 1.0, swimFast: 1.5, jumpV: 3.7, jumpH: 3.2 };
/** طول الخطوة حسب السرعة (المشي ~0.8 م، الركض ~1.5 م، الركض السريع ~1.85 م) */
export const stepLen = (v) => lerp(0.62, 1.85, clamp((v - 1.0) / 5.3, 0, 1));

export function createSim(G, opts = {}) {
  const M = G.M, V = G.V;
  const ents = [];
  let nextId = 1;
  const S = {
    t: 0, hero: null, rest: null, reached: new Set(), coins: [], coinsGot: 0,
    climb: { done: false, time: 0 }, summit: null, scope: false, wind: 0,
    vq: { camp: null, merW: { x: 0, z: 0 }, zoneW: { x: 0, z: 0 }, penW: { x: 0, z: 0 }, met: false, called: false, caught: false, delivered: false },
    carry: null, focus: null, seed: 1,
    lap: { on: false, t: 0, next: 0, best: null, last: null, splits: [], off: 0, n: 0 }, // 🏁 وقت لفّة السفاري
  };
  const ev = [];
  const emit = (...a) => ev.push(a.length === 1 ? a[0] : a);

  // ---------------------------------------------------------------- إنشاء الكائنات
  function spawn(kind, x, z, extra = {}) {
    const e = { id: nextId++, kind, x, z, y: G.H(x, z), vx: 0, vy: 0, vz: 0, face: 0, air: false, peak: 0, r: 0.4, speed: 0, run: false, hopPh: 0, landT: 0, stun: 0, rot: 0, surf: null, ...extra };
    ents.push(e); return e;
  }
  const homes = G.I.beasts.map((b) => ({ kind: b.kind, home: { x: b.x, z: b.z, y: G.H(b.x, b.z) } })); // 🚫 الجبل بلا حيوانات (سفحه للتسلّق والكمائن بس)
  const beasts = homes.map((b) => spawn(b.kind, b.home.x + (b.ox || 0), b.home.z, { home: b.home, r: b.kind === 'boar' ? 0.52 : 0.44, state: 'idle', t: Math.random() * 2, cool: 0, tx: b.home.x, tz: b.home.z, charge: null, ph: 0, face: Math.random() * TAU }));
  const gz = spawn('gazelle', V.x + 60, V.z, { r: 0.42, state: 'graze', t: 0, gt: 2.5, sus: 0, stamina: 4, ph: 0, triedLeap: false, tx: 0, tz: 0, fx: 1, fz: 0, stuck: 0, hy: 0 });
  const merchant = spawn('merchant', V.x + 20, V.z, { r: 0.42 });
  gz.state = 'gone'; ents.splice(ents.indexOf(gz), 1); // 🚫 مهمة الغزال انشالت

  // ---------------------------------------------------------------- الحركة المشتركة (البطل والحيوانات)
  /** يمشّي الكائن باتجاه (wx,wz) بسرعة spd: منحدرات، جروف، جسور بحبال، عوائق، وماي */
  function moveChar(e, wx, wz, spd, dt, o = {}) {
    const ctrl = e.air ? 2.5 : e.kind === 'hero' ? 9 : 10, tg = e.air ? Math.max(spd, e.airSpd || 0) : spd;
    const px = o.pushX || 0, pz = o.pushZ || 0;
    e.vx = damp(e.vx, wx * tg + px, ctrl, dt); e.vz = damp(e.vz, wz * tg + pz, ctrl, dt);
    const ox = e.x, oz = e.z;
    let nx = e.x + e.vx * dt, nz = e.z + e.vz * dt;
    [nx, nz] = G.collide(nx, nz, e.r, o.collFilter, e.y, e.bh || 1.7); // العوائق بارتفاعها: تمر من باب، وتمشي فوك سطح (والمنبطح يعبر من تحت الواطي)
    if (!e.air) {
      if (e.surf === 'bridge') { // حبال الجسر: ما توكع من الجنب
        const b = G.bridgeAt(nx, nz);
        if (b && b.off) { const dx = nx - e.x, dz = nz - e.z, al = dx * b.tx + dz * b.tz; nx = e.x + b.tx * al; nz = e.z + b.tz * al; }
      } else if (e.surf === 'deck') { const d = G.deck; nz = clamp(nz, d.z0 + 0.35, d.z1 - 0.35); nx = Math.min(nx, d.x1 - 0.35); }
      let s = G.surfaceAt(nx, nz, e.y + 0.4);
      const dist = Math.hypot(nx - e.x, nz - e.z), dh = s.y - e.y;
      const STEP = s.kind === 'path' ? 0.75 : 0.35; // على الطريق تكدر تصعد درجة (لفّات الزكزاك الضيقة)
      const SMX = e.boots ? BOOT_SLOPE : SLOPE_MAX;
      if (dist > 1e-5 && dh > STEP && dh > dist * SMX) { // صعدة شديدة: ننزلق ويا الحايط
        const tryM = (ax, az) => { const s2 = G.surfaceAt(ax, az, e.y + 0.4), d2 = Math.hypot(ax - e.x, az - e.z), h2 = s2.y - e.y; return h2 <= (s2.kind === 'path' ? 0.75 : 0.35) || h2 <= d2 * SMX ? [ax, az, s2] : null; };
        const r1 = tryM(nx, e.z) || tryM(e.x, nz);
        if (r1) { nx = r1[0]; nz = r1[1]; s = r1[2]; } else { nx = e.x; nz = e.z; s = G.surfaceAt(nx, nz, e.y); e.vx *= 0.3; e.vz *= 0.3; }
      }
      const d2 = Math.hypot(nx - e.x, nz - e.z);
      if (s.y < e.y - Math.max(0.45, d2 * 1.45)) { // حافة: يطيح
        if (o.cautious) { nx = e.x; nz = e.z; e.vx = e.vz = 0; s = G.surfaceAt(nx, nz, e.y); e.y = s.y; }
        else { e.air = true; e.vy = Math.min(0, e.vy); e.peak = e.y; e.x = nx; e.z = nz; }
      } else { e.x = nx; e.z = nz; e.y = s.y; e.surf = s.kind; e.plat = s.plat; }
      if (!e.air && !e.surf && !o.noSlide) { // منحدر شديد: ينزلق لجوه
        const hx = G.H(e.x + 0.4, e.z) - G.H(e.x - 0.4, e.z), hz = G.H(e.x, e.z + 0.4) - G.H(e.x, e.z - 0.4), sl = Math.hypot(hx, hz) / 0.8;
        const SLD = e.boots ? BOOT_SLIDE : SLIDE; if (sl > SLD) { const k = (sl - SLD) * 9 * dt; e.vx -= (hx / 0.8) * k; e.vz -= (hz / 0.8) * k; }
      }
    } else {
      e.vy -= GRAV * dt;
      const ny = e.y + e.vy * dt;
      let s = G.surfaceAt(nx, nz, Math.max(e.y, ny) + 0.05, true);
      if (s.y > e.y + 0.45) {
        const up = e.kind === 'hero' ? G.surfaceAt(nx, nz, e.y + 1.15, true) : null;
        if (up && up.y > e.y && up.y <= e.y + 1.15 && !e.mantled) { // 🧗 حافة لحد صدرك: تمسكها وتطلع (مثل الإنسان)
          e.mantled = true; e.x = nx; e.z = nz; e.y = up.y; e.air = false; e.vy = 0; e.vx *= 0.4; e.vz *= 0.4; e.landT = 0.3; e.surf = up.kind; e.plat = up.plat; e.peak = 0;
          e.speed = Math.hypot(e.x - ox, e.z - oz) / dt; e.onLand && e.onLand(0, up); return;
        }
        nx = e.x; nz = e.z; e.vx *= -0.15; e.vz *= -0.15; s = G.surfaceAt(nx, nz, e.y + 0.05, true); // ضرب بحايط وهو بالهوا
      }
      if (ny <= s.y && e.vy <= 0) {
        const drop = (e.peak || e.y) - s.y;
        e.x = nx; e.z = nz; e.y = s.y; e.air = false; e.vy = 0; e.landT = 0.25; e.surf = s.kind; e.plat = s.plat; e.mantled = false;
        if (s.kind === 'stone' && s.plat) { const d = Math.hypot(e.x - s.plat.x, e.z - s.plat.z), m = 0.35; if (d > m) { e.x = s.plat.x + ((e.x - s.plat.x) / d) * m; e.z = s.plat.z + ((e.z - s.plat.z) / d) * m; } e.vx *= 0.2; e.vz *= 0.2; }
        e.onLand && e.onLand(drop, s);
      } else { e.x = nx; e.z = nz; e.y = ny; e.peak = Math.max(e.peak || ny, ny); }
    }
    e.speed = Math.hypot(e.x - ox, e.z - oz) / dt;
  }

  // ---------------------------------------------------------------- البطل
  function makeHero(skinId, at) {
    const h = spawn('hero', at.x, at.z, { r: 0.32, skin: skinId, hp: 100, maxHp: 100, swim: false, sneak: false, lastHurt: -99, mode: 'walk', chute: 0, airSpd: 0, water: null, inTorrent: 0, faintT: 0, face: at.face || 0 });
    h.y = at.y != null ? at.y : G.H(at.x, at.z);
    h.onLand = (drop, s) => {
      emit(s.kind === 'stone' ? 'landStone' : 'land');
      if (drop > 4.2) hurt(h, Math.round((drop - 4.2) * 14), 'fall');
    };
    return h;
  }
  function hurt(e, dmg, cause) {
    if (e.kind !== 'hero' || (e.mode !== 'walk' && e.mode !== 'drive') || dmg <= 0) return;
    e.hp = Math.max(e.mode === 'drive' ? 10 : 0, e.hp - dmg); e.lastHurt = S.t; // بالسيارة: قفص الحماية والحزام يحمونك
    emit(['hurt', dmg, cause, e.hp]);
    if (e.hp <= 0) { e.mode = 'faint'; e.faintT = 0; e.vx = e.vz = 0; emit(['faint', cause]); }
  }
  /** 🏊 سباحة بسرعة إنسان (1–1.5 م/ث) */
  function swim(h, c, dt, w, mag, fast) {
    h.swim = true; h.air = false; h.vy = 0;
    const ml = Math.hypot(c.mx || 0, c.mz || 0), wx = ml > 1e-4 ? c.mx / ml : 0, wz = ml > 1e-4 ? c.mz / ml : 0;
    const sp = mag < 0.08 ? 0 : fast ? SPEED.swimFast : SPEED.swim;
    h.vx = damp(h.vx, wx * sp, 4, dt); h.vz = damp(h.vz, wz * sp, 4, dt);
    let nx = h.x + h.vx * dt, nz = h.z + h.vz * dt;
    if (G.I.coastS(nx, nz) < -700) { nx = h.x; nz = h.z; h.vx *= -0.3; h.vz *= -0.3; if (!h.farWarn) { h.farWarn = true; emit('farSea'); } } else h.farWarn = false;
    [nx, nz] = G.collide(nx, nz, h.r); h.x = nx; h.z = nz;
    h.y = Math.max(w.level - 0.7 + Math.sin(S.t * 2.2) * 0.05, G.H(nx, nz));
    h.speed = Math.hypot(h.vx, h.vz); h.surf = 'water';
    if (h.speed > 0.3) h.face = dampAngle(h.face, Math.atan2(h.vz, h.vx), 6, dt);
    const prev = h.hopPh || 0; h.hopPh = prev + (h.speed < 0.15 ? 0.9 : 1.6 + h.speed * 1.4) * dt; // ضربات الإيدين
    if (h.hopPh && Math.floor(prev / Math.PI) !== Math.floor(h.hopPh / Math.PI)) emit('splash');
    if (S.t - h.lastHurt > 6 && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + dt * 3);
  }
  function respawn(e, why) {
    const r = S.rest || G.restPoints[0];
    Object.assign(e, { x: r.x, z: r.z, y: G.H(r.x, r.z), vx: 0, vy: 0, vz: 0, air: false, stun: 0, rot: 0, mode: 'walk', face: r.face || 0, inTorrent: 0, surf: null, swim: false, hopPh: 0 });
    if (r.plaza) e.y = M.HS;
    if (why === 'faint') { e.hp = e.maxHp; const lose = Math.ceil(S.coinsGot * 0.2); S.coinsGot -= lose; emit(['respawn', r.name, lose]); }
    else emit(['respawn', r.name, 0]);
    S.focus = null;
  }
  // ---------------------------------------------------------------- 🚡 حبل منزلق، 🧗 تسلّق بالحبل، 🎣 صيد
  function startZip(z) { const h = S.hero; S.zip = { z, s: 0, v: 4 }; S.scope = false; h.mode = 'zip'; h.air = true; h.vy = 0; h.rot = 0; emit(['zipStart', z.name, z.icon]); }
  function stepZip(h, dt) {
    const Z = S.zip, z = Z.z, a = z.at(Z.s), b = z.at(Z.s + 1.5), sl = (b.y - a.y) / 1.5;
    Z.v += (-9.8 * sl * 0.85 - 0.0016 * Z.v * Z.v) * dt; Z.v = clamp(Z.v, 3.5, 27);
    const brake = smooth(z.L - 70, z.L - 12, Z.s); if (brake > 0) Z.v = lerp(Z.v, 3.2, clamp(brake * dt * 4, 0, 1));
    Z.s += Z.v * dt; Z.t = (Z.t || 0) + dt;
    const p = z.at(Z.s), q = z.at(Z.s + 2);
    h.x = p.x; h.y = p.y - 2.4; h.z = p.z; // معلّك بالمقبض: إيديك فوك راسك والبكرة على الحبل h.face = Math.atan2(q.z - p.z, q.x - p.x); h.vx = Math.cos(h.face) * Z.v; h.vz = Math.sin(h.face) * Z.v; h.speed = Z.v;
    if (Z.s >= z.L - 0.4) { const e = z.end; Object.assign(h, { x: e.x, z: e.z, y: G.H(e.x, e.z), mode: 'walk', air: false, vx: 0, vz: 0, vy: 0, surf: null, peak: 0 }); S.zip = null; emit(['zipEnd', z.name]); }
  }
  /** 🚡 التلفريك: تركب الكابينة من المحطة (dir +1 لفوك، -1 لتحت)، دقيقة بالهوا مكشوف، وتنزل بالمحطة الثانية */
  function rideCable(li, dir) { const C = G.CABLE, lg = C && C.legs[li], h = S.hero; if (!lg || S.cable || h.mode !== 'walk') return false;
    S.cable = { li, dir, s: dir > 0 ? 0 : lg.L, v: 0, t: 0 }; S.scope = false; h.mode = 'cable'; h.air = false; h.vx = h.vz = h.vy = 0; h.pose = 'stand'; h.bh = 1.7; h.lean = 0; emit(['cableStart', lg.names[dir > 0 ? 0 : 1], Math.round(lg.L / lg.v)]); return true; }
  function stepCable(h, dt) {
    const Z = S.cable, lg = G.CABLE.legs[Z.li], end = Z.dir > 0 ? lg.L : 0, left = Math.abs(end - Z.s);
    Z.v = Math.min(lg.v, Z.v + lg.v * 0.25 * dt, Math.max(1.2, left * 0.35)); Z.s += Z.dir * Z.v * dt; Z.t += dt;
    const p = lg.at(Z.s); h.cableYaw = p.yaw; h.x = p.x; h.z = p.z; h.y = p.y - G.CABLE.HANG + 0.05; h.face = Z.dir > 0 ? p.yaw : p.yaw + Math.PI; h.speed = 0; h.vx = h.vz = 0; h.air = false; h.peak = h.y;
    if (left < 0.15) { const e = lg.ends[Z.dir > 0 ? 1 : 0], c = Math.cos(h.face), sn = Math.sin(h.face); S.cable = null; h.cableYaw = null; // ينزل گدّام الكابينة
      Object.assign(h, { x: e.x + c * 2.2, z: e.z + sn * 2.2, y: e.y + 0.05, mode: h.mode === 'down' ? 'down' : 'walk', air: false, vx: 0, vz: 0, vy: 0, surf: null }); emit(['cableEnd', lg.names[Z.dir > 0 ? 0 : 1]]); }
  }
  function startClimb(a) { const h = S.hero; S.climbing = { a, t: 0, dur: Math.max(3, a.h / 2.6) }; h.mode = 'climb'; h.vx = h.vz = 0; h.rot = 0; h.face = Math.atan2(a.top.z - a.bot.z, a.top.x - a.bot.x); emit(['climbStart', a.name, Math.round(a.h)]); }
  function stepClimb(h, dt) {
    const C = S.climbing, a = C.a; C.t += dt; const k = clamp(C.t / C.dur, 0, 1), kk = smooth(0, 1, k);
    h.x = lerp(a.bot.x, a.top.x, kk); h.z = lerp(a.bot.z, a.top.z, kk); h.y = Math.max(G.H(h.x, h.z), lerp(a.bot.y, a.top.y, kk) - 0.6); // رجليك على وجه الجرف وإيديك على الحبل
    if (k >= 1) { Object.assign(h, { x: a.top.x, z: a.top.z, y: G.H(a.top.x, a.top.z), mode: 'walk', air: false, surf: null }); S.climbing = null; emit(['climbEnd', a.name]); }
  }
  function startFish(w) { const h = S.hero; S.fishing = { t: 0, bite: 3 + Math.random() * 4.5, kind: w.kind }; h.mode = 'fish'; h.vx = h.vz = 0; h.rot = 0; h.air = false; emit('fishStart'); }
  function stepFish(h, dt) {
    const F = S.fishing; F.t += dt;
    if (F.t >= F.bite) { S.fish = (S.fish || 0) + 1; h.mode = 'walk'; S.fishing = null; emit(['fish', S.fish]); }
  }
  /** شنو اكو قدّامك بالماي حتى تصيد */
  function fishWater(h) {
    const fx = h.x + Math.cos(h.face) * 3.5, fz = h.z + Math.sin(h.face) * 3.5, g = G.H(fx, fz), w = G.water(fx, fz, g + 0.05);
    return w && (w.kind === 'lake' || w.kind === 'sea' || w.kind === 'marsh') && w.level - g > 0.3 ? w : null;
  }
  // ================================================================ 🏝️☁️ ساحة السماء والقفز بالمظلة
  const SKY = G.SKY;
  function skyPlace(h) { const p = SKY.now(S.t); h.x = p.x + h.lx; h.z = p.z + h.lz; h.y = p.y + (h.hy || 0); }
  /** ⚔️ نافذة القفز خلصت: اللي باقي فوك ينطرد من أقرب منصة */
  function forceJump() { const h = S.hero; if (h.mode !== 'sky') return; let best = SKY.PADS[0], bd = 1e9; for (const pa of SKY.PADS) { const d = Math.hypot(h.lx - Math.cos(pa) * SKY.R, h.lz - Math.sin(pa) * SKY.R); if (d < bd) { bd = d; best = pa; } } h.lx = Math.cos(best) * (SKY.R + SKY.PAD_L + 1); h.lz = Math.sin(best) * (SKY.R + SKY.PAD_L + 1); skyPlace(h); const p = SKY.now(S.t); h.mode = 'skyfall'; h.air = true; h.vx = (p.vx || 0) + Math.cos(best) * 3; h.vz = (p.vz || 0) + Math.sin(best) * 3; h.vy = 0.5; h.face = best; if (S.sky) S.sky.jumped = true; emit('skyJump'); }
  function enterSky() {
    const h = S.hero; S.summit = null; S.carry = null;
    const sp = SKY.spawn; Object.assign(h, { mode: 'sky', lx: sp.x, lz: sp.z, hy: 0, vx: 0, vy: 0, vz: 0, air: false, face: sp.face, speed: 0, chute: 0, rot: 0, skyGlide: false, swim: false });
    skyPlace(h); S.sky = { on: true, t: 0 }; emit('skyStart');
  }
  function stepSky(h, c, dt) {
    let mag = clamp(c.mag || 0, 0, 1); const run = mag > 0.62;
    const spd = mag < 0.08 ? 0 : run ? (mag >= 0.9 ? SPEED.sprint : lerp(SPEED.jog, SPEED.run, clamp((mag - 0.62) / 0.26, 0, 1))) : lerp(SPEED.walkMin, SPEED.walk, clamp((mag - 0.08) / 0.54, 0, 1));
    const ml = Math.hypot(c.mx || 0, c.mz || 0), wx = ml > 1e-4 ? c.mx / ml : 0, wz = ml > 1e-4 ? c.mz / ml : 0;
    const k = h.air ? 2.5 : 9; h.vx = damp(h.vx, wx * spd, k, dt); h.vz = damp(h.vz, wz * spd, k, dt);
    if (c.jump && !h.air) { h.air = true; h.vy = SPEED.jumpV; emit('jump'); }
    let nx = h.lx + h.vx * dt, nz = h.lz + h.vz * dt;
    for (const o of SKY.col) { const dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz), m = o.r + h.r; if (d < m && d > 1e-6) { nx = o.x + (dx / d) * m; nz = o.z + (dz / d) * m; } }
    // الحافة: سياج زجاج إلا عند منصات القفز (ممر عرضه 8 م يطلع 11 م برّا)؛ آخر المنصة = تنزل
    const r = Math.hypot(nx, nz); let onPad = null;
    for (const pa of SKY.PADS) { const u = nx * Math.cos(pa) + nz * Math.sin(pa), v = -nx * Math.sin(pa) + nz * Math.cos(pa); if (u > SKY.R - 6 && Math.abs(v) < SKY.PAD_W) { onPad = { pa, u, v }; break; } }
    if (onPad) {
      const lim = SKY.PAD_W - 0.35; if (onPad.u > SKY.R - 1 && Math.abs(onPad.v) > lim) { const v = Math.sign(onPad.v) * lim; nx = Math.cos(onPad.pa) * onPad.u - Math.sin(onPad.pa) * v; nz = Math.sin(onPad.pa) * onPad.u + Math.cos(onPad.pa) * v; }
      if (onPad.u > SKY.R + SKY.PAD_L && S.match && S.match.jumpLocked()) { const u = SKY.R + SKY.PAD_L; nx = Math.cos(onPad.pa) * u - Math.sin(onPad.pa) * onPad.v; nz = Math.sin(onPad.pa) * u + Math.cos(onPad.pa) * onPad.v; if (!S.lockSaid || S.t - S.lockSaid > 3) { S.lockSaid = S.t; emit('jumpLocked'); } }
      else if (onPad.u > SKY.R + SKY.PAD_L) { h.lx = nx; h.lz = nz; skyPlace(h); const p = SKY.now(S.t); h.mode = 'skyfall'; h.air = true; h.vx += p.vx; h.vz += p.vz; h.vy = Math.max(h.vy || 0, 0.5); S.sky.jumped = true; emit('skyJump'); return; }
    } else if (r > SKY.R - 0.7) { nx *= (SKY.R - 0.7) / r; nz *= (SKY.R - 0.7) / r; }
    // درجات الجناح: تصعدها وتنزلها مشي (بنعومة)، وما تدخل بيها
    const fl = SKY.floorAt(nx, nz);
    h.lx = nx; h.lz = nz;
    if (h.air) { h.vy -= GRAV * dt; h.hy += h.vy * dt; if (h.hy <= fl) { h.hy = fl; h.vy = 0; h.air = false; h.landT = 0.2; emit(['land', 0]); } }
    else h.hy = fl > h.hy ? Math.min(fl, h.hy + dt * 6) : Math.max(fl, h.hy - dt * 6);
    h.speed = Math.hypot(h.vx, h.vz); h.run = run && h.speed > 2.6; h.sprint = spd >= SPEED.sprint - 0.01;
    if (h.speed > 0.3) h.face = dampAngle(h.face, Math.atan2(h.vz, h.vx), 12, dt);
    const prev = h.hopPh; h.hopPh = h.speed < 0.25 || h.air ? 0 : h.hopPh + (h.speed / stepLen(h.speed)) * Math.PI * dt;
    if (h.hopPh && Math.floor(prev / Math.PI) !== Math.floor(h.hopPh / Math.PI)) emit(['step', h.run, 'plaza']);
    h.landT = Math.max(0, (h.landT || 0) - dt); h.surf = 'plaza'; h.water = null;
    skyPlace(h); S.sky.t += dt;
  }
  /** ارتفاع السطح تحته (أرض أو ماي) */
  function aglOf(h) { const g = G.H(h.x, h.z), w = G.water(h.x, h.z, g + 0.05); return h.y - Math.max(g, w ? w.level : -1e9); }
  function openChute(h) { if (h.mode !== 'skyfall') return; h.mode = 'glide'; h.skyGlide = true; h.chute = 0; h.rot = 0; emit('chute'); }
  // 🪂 السقوط الحر والمظلة مثل ببجي: «باوع وين تريد وادفع لقدّام» — الاتجاه من الكاميرا والجويستك، وزاوية الكاميرا تحدد الغطسة:
  //   بلا دفع: بطنك للأرض وتنزل عمودي ~50 م/ث (180 كم/س) بلا حركة جانبية.
  //   دفع + نظر للأفق: جسمك أفقي وتطير لبعيد (~50 م/ث لقدّام و~32 نزول) = أبعد مسافة.
  //   دفع + نظر لتحت: راسك لتحت وغطسة (~65 م/ث نزول = 234 كم/س، و~10 لقدّام) = أسرع نزول.
  //   الجسم يلف صوب وين تروح بسرعة، وراسه ينزل ويصعد حسب الغطسة.
  const skyIn = (c) => { const mag = clamp(c.mag || 0, 0, 1), ml = Math.hypot(c.mx || 0, c.mz || 0); return { mag: ml > 1e-4 ? mag : 0, wx: ml > 1e-4 ? c.mx / ml : 0, wz: ml > 1e-4 ? c.mz / ml : 0, diveK: smooth(0.25, 1.1, c.cp ?? 0.5) }; };
  function stepSkyFall(h, c, dt) {
    const { mag, wx, wz, diveK } = skyIn(c), push = mag > 0.08;
    const k = push ? smooth(0.08, 0.6, mag) : 0, vs = lerp(50, lerp(32, 65, diveK), k), hs = push ? lerp(50, 10, diveK) * smooth(0.08, 0.85, mag) : 0;
    h.vx = damp(h.vx, wx * hs, 1.7, dt); h.vz = damp(h.vz, wz * hs, 1.7, dt);
    h.vy -= GRAV * dt; if (h.vy < -vs) h.vy = damp(h.vy, -vs, 1.8, dt);
    h.x += h.vx * dt; h.z += h.vz * dt; h.y += h.vy * dt;
    { const lim = G.HALF - 60; if (Math.abs(h.x) > lim || Math.abs(h.z) > lim) { h.x = clamp(h.x, -lim, lim); h.z = clamp(h.z, -lim, lim); } }
    if (push) h.face = dampAngle(h.face, Math.atan2(wz, wx), 5, dt); else if (Math.hypot(h.vx, h.vz) > 3) h.face = dampAngle(h.face, Math.atan2(h.vz, h.vx), 2, dt);
    h.dive = damp(h.dive || 0, push ? 0.3 + 0.7 * diveK : 0, 4, dt); // للرسم: اليدين لورا بالغطسة
    h.bodyPitch = damp(h.bodyPitch ?? 1.5, push ? lerp(1.28, 2.6, diveK) : 1.52, 3.5, dt); // راسك يصعد (طيران) أو ينزل (غطسة)
    h.speed = Math.hypot(h.vx, h.vz); h.air = true;
    const agl = aglOf(h); h.agl = agl;
    if (c.jump || agl < 150) return openChute(h); // المظلة تنفتح وحدها على 150 م (أمان)
    if (agl <= 0) { h.mode = 'walk'; h.air = false; h.vy = 0; hurt(h, 40, 'fall'); }
  }
  function stepSkyGlide(h, c, dt) {
    h.chute = Math.min(1, h.chute + dt * 2.2); h.rot *= Math.pow(0.015, dt);
    // 🪂 المظلة: تلف صوب وين ما تدفع (بالنسبة للكاميرا) بسرعة، لقدّام = أسرع (لحد ~18 م/ث مثل ببجي)، بلا دفع = تحوم ببطء وتنزل هادي،
    // ونظر لتحت ويّا الدفع = تميّل المظلة وتنزل أسرع (توصل للمكان اللي تباوع عليه)
    const { mag, wx, wz, diveK } = skyIn(c), push = mag > 0.08;
    let turn = 0;
    if (push) { const da = angDiff(h.face, Math.atan2(wz, wx)); turn = clamp(da, -2.4 * dt * (0.5 + 0.5 * mag), 2.4 * dt * (0.5 + 0.5 * mag)); h.face += turn; }
    h.turnRate = turn / dt; // للرسم: المظلة تميل ويّا اللفّة
    const agl = aglOf(h), flare = agl < 9; h.agl = agl;
    let sp = push ? lerp(10, 18, smooth(0.08, 0.9, mag)) * (1 - 0.5 * diveK) : 7, sink = push ? lerp(3.0, 4.2, mag) + diveK * 9.5 * mag : 2.9; // تباوع لتحت وتدفع = تميّل المظلة وتنزل حلزوني (لحد ~14 م/ث) حتى توصل فوك المكان وما تبقى تحوم
    if (flare) { sp *= 0.55; sink = 1.8; }
    h.vx = damp(h.vx, Math.cos(h.face) * sp, 1.6, dt); h.vz = damp(h.vz, Math.sin(h.face) * sp, 1.6, dt); h.vy = damp(h.vy, -sink, 1.4, dt);
    h.x += h.vx * dt; h.z += h.vz * dt; h.y += h.vy * dt; h.speed = Math.hypot(h.vx, h.vz);
    { const lim = G.HALF - 60; if (Math.abs(h.x) > lim || Math.abs(h.z) > lim) { h.x = clamp(h.x, -lim, lim); h.z = clamp(h.z, -lim, lim); } }
    [h.x, h.z] = G.collide(h.x, h.z, 0.4, (o) => o.tall);
    const s = G.surfaceAt(h.x, h.z, h.y + 0.5), w = G.water(h.x, h.z, s.y + 0.05), floor = w ? Math.max(s.y, w.level - 0.8) : s.y;
    if (h.y <= floor) { h.y = floor; h.vy = 0; h.vx *= 0.2; h.vz *= 0.2; h.rot = 0; h.chute = 0; h.landT = 0.35; h.mode = 'walk'; h.air = false; h.surf = s.kind; h.skyGlide = false; S.sky && (S.sky.landed = { x: h.x, z: h.z }); S.drop = { x: h.x + Math.cos(h.face) * 1.2, z: h.z + Math.sin(h.face) * 1.2, t: 0, face: h.face }; emit(['land', 1]); emit('skyLand'); }
  }
  /** تگدر توگف هنا؟ (مو تحت شي واطي) */
  function canStand(h) { const [x, z] = G.collide(h.x, h.z, h.r * 0.9, null, h.y, 1.7); return Math.hypot(x - h.x, z - h.z) < 0.02; }
  /**
   * 🧱 القفز فوك جدار واطي (سور بستان، محجر، طاولة): إذا گدامك (≤ 0.95 م) شي قمته بين 0.4 و1.6 م فوك رجلك، وورا عرضه مكان فاضي —
   * تعبره بحركة وحدة (نص ثانية) بدل النطة
   */
  function tryVault(h, c) {
    const ml = Math.hypot(c.mx || 0, c.mz || 0); const a = ml > 0.2 ? Math.atan2(c.mz, c.mx) : h.face, fx = Math.cos(a), fz = Math.sin(a);
    let top = null, d0 = 0;
    for (let d = 0.35; d <= 0.95 && top == null; d += 0.1) { const t = G.topAt(h.x + fx * d, h.z + fz * d, h.y); if (t === false) return false; if (t != null) { top = t; d0 = d; } }
    if (top == null || top - h.y < 0.4 || top - h.y > 1.6) return false;
    for (let d = d0 + 0.2; d <= d0 + 2.6; d += 0.1) { const x = h.x + fx * d, z = h.z + fz * d; if (G.topAt(x, z, h.y) != null) continue; const s = G.surfaceAt(x, z, top + 0.2);
      if (s.y > top + 0.2 || s.y < h.y - 3.5) return false; const [cx, cz] = G.collide(x, z, h.r, null, s.y, 1.7); if (Math.hypot(cx - x, cz - z) > 0.02) continue;
      h.vault = { x0: h.x, z0: h.z, y0: h.y, x1: x, z1: z, y1: s.y, top, t: 0, dur: 0.32 + d * 0.1 }; h.face = a; h.vx = fx * 2; h.vz = fz * 2; emit('jump'); emit(['vault', top - h.y]); return true; }
    return false;
  }
  function stepVault(h, dt) {
    const V = h.vault; V.t += dt; const k = Math.min(1, V.t / V.dur), e = smooth(0, 1, k);
    h.x = lerp(V.x0, V.x1, e); h.z = lerp(V.z0, V.z1, e); const mid = lerp(V.y0, V.y1, 0.5), pk = Math.max(0, V.top + 0.15 - mid); h.y = lerp(V.y0, V.y1, e) + pk * Math.sin(Math.PI * k); h.speed = 2; h.landT = k > 0.85 ? 0.2 : 0;
    if (k >= 1) { h.vault = null; const s = G.surfaceAt(h.x, h.z, h.y + 0.3); h.y = s.y; h.surf = s.kind; h.plat = s.plat; h.air = false; h.vy = 0; h.peak = h.y; }
  }
  /**
   * 🌴 تسلّق النخلة (مثل صعّادي النخل بالحزام والحبل): 5 ثواني تصعد، وفوك تشوف بعيد بس إنت مكشوف.
   * النطة = تنزل (ثانية ونص)، وإذا انضربت فوك تنزلق لتحت مرة وحدة.
   */
  function climbPalm(pm) { const h = S.hero; if (h.mode !== 'walk' || h.air) return false;
    Object.assign(h, { mode: 'palm', vx: 0, vz: 0, speed: 0, pose: 'stand', bh: 1.7, lean: 0 }); h.palm = { ...pm, t: 0, ph: 'up', x0: h.x, z0: h.z, y0: h.y }; h.face = Math.atan2(pm.z - h.z, pm.x - h.x); emit(['palm', 'up']); return true; }
  function palmDrop(fast = false) { const h = S.hero; if (h.mode !== 'palm' || !h.palm) return; if (h.palm.ph === 'up' || h.palm.ph === 'top') { h.palm.ph = fast ? 'slip' : 'down'; h.palm.t = 0; h.palm.yT = h.y; emit(['palm', fast ? 'slip' : 'down']); } }
  function stepPalm(h, c, dt) {
    const P = h.palm; P.t += dt; h.speed = 0;
    const at = (k) => { const e = smooth(0, 1, k); return { x: lerp(P.x0, P.tx, e), z: lerp(P.z0, P.tz, e), y: lerp(P.y0, P.y0 + P.h, k) }; }; // (الجذع مايل: الحبل يمشي وياه)
    if (P.ph === 'up') { const k = Math.min(1, P.t / 5), q = at(k); h.x = q.x; h.z = q.z; h.y = q.y; h.hopPh = (h.hopPh || 0) + dt * 6; if (k >= 1) { P.ph = 'top'; emit(['palm', 'top']); } if (c.jump && P.t > 0.4) palmDrop(); return; }
    if (P.ph === 'top') { h.hopPh = 0; if (c.jump) palmDrop(); return; }
    const dur = P.ph === 'slip' ? 0.7 : 1.5, k = Math.min(1, P.t / dur), yb = G.H(P.x0, P.z0);
    h.y = lerp(P.yT, yb, P.ph === 'slip' ? k * k : k); const q = at(Math.max(0, (h.y - P.y0) / P.h)); h.x = q.x; h.z = q.z;
    if (k >= 1) { h.mode = 'walk'; h.palm = null; h.x = P.x0; h.z = P.z0; h.y = yb; h.air = false; h.vy = 0; h.peak = h.y; if (P.ph === 'slip') { h.landT = 0.4; h.stun = 0.8; } emit(['palm', 'ground']); }
  }
  /** 😵 الواگع يزحف ببطء (0.75 م/ث)، ما يقوم ولا ينط، ويوگف إذا أحد يسحبه */
  function stepDown(h, c, dt) {
    h.air = false; h.pose = 'prone'; h.bh = 0.55; h.lean = 0; h.swim = false;
    if (S.dragged) { h.vx = h.vz = 0; h.speed = 0; return; }
    const mag = clamp(c.mag || 0, 0, 1), ml = Math.hypot(c.mx || 0, c.mz || 0), wx = ml > 1e-4 ? c.mx / ml : 0, wz = ml > 1e-4 ? c.mz / ml : 0;
    moveChar(h, wx, wz, mag > 0.08 ? 0.75 * Math.min(1, mag * 1.4) : 0, dt, {});
    if (h.speed > 0.2) h.face = dampAngle(h.face, Math.atan2(h.vz, h.vx), 6, dt);
    h.hopPh = h.speed < 0.2 ? 0 : h.hopPh + h.speed * 3 * dt;
  }
  function stepHero(h, c, dt) {
    if (S.cable) return stepCable(h, dt); // 🚡 (حتى لو انضربت ودخت: تبقى بالكابينة)
    if (h.mode === 'basket') { h.speed = 0; return; }
    if (h.mode === 'down') return stepDown(h, c, dt); // 😵 واگع (الجولة): يزحف ببطء // 🧺 بالسلّة: stepFlare يشيلك
    if (h.mode === 'ride') { h.speed = 0; h.air = false; h.pose = 'stand'; h.lean = 0; if (S.armed) h.face = dampAngle(h.face, S.aimYaw, 14, dt); return; } // 🚗 راكب ويّا زميلك (السباق يحطّك بمقعدك)
    if (h.mode === 'boat') return stepBoat(h, c, dt);
    if (h.mode === 'sky') return stepSky(h, c, dt);
    if (h.mode === 'skyfall') return stepSkyFall(h, c, dt);
    if (h.mode === 'glide' && h.skyGlide) return stepSkyGlide(h, c, dt);
    if (h.mode === 'faint') { h.faintT += dt; if (h.faintT > 1.6) respawn(h, 'faint'); return; }
    if (h.mode === 'zip') return stepZip(h, dt);
    if (h.mode === 'climb') return stepClimb(h, dt);
    if (h.mode === 'palm') return stepPalm(h, c, dt);
    if (h.mode === 'getin' || h.mode === 'drive' || h.mode === 'getout') return stepDriver(h, c, dt);
    if (h.mode === 'fish') { if ((c.mag || 0) > 0.3) { h.mode = 'walk'; S.fishing = null; emit('fishStop'); } else return stepFish(h, dt); }
    if (h.mode !== 'walk') { h.pose = 'stand'; h.bh = 1.7; h.lean = 0; return stepAirborneStory(h, c, dt); }
    // 🧎 الوضعية (انحناء / انبطاح) والميلان: تغيّر السرعة وطول الجسم (التصادم وخط النظر)
    { const want = c.pose || 'stand'; if (want !== (h.pose || 'stand')) { if (want === 'stand' && (h.pose === 'crouch' || h.pose === 'prone') && !canStand(h)) { /* سقف واطي: يبقى */ } else { h.pose = want; h.poseT = 0; emit(['pose', want]); } } }
    h.poseT = (h.poseT || 0) + dt; h.bh = h.pose === 'prone' ? 0.55 : h.pose === 'crouch' ? 1.15 : 1.7;
    h.lean = damp(h.lean || 0, h.pose === 'prone' || (h.speed || 0) > 2.6 ? 0 : clamp(c.lean || 0, -1, 1), 10, dt);
    if (h.vault) return stepVault(h, dt);
    if (S.scope) { h.vx = h.vz = 0; h.speed = 0; return; }
    let mag = clamp(c.mag || 0, 0, 1);
    if (h.stun > 0) { h.stun -= dt; mag = 0; }
    const low = h.pose === 'crouch' || h.pose === 'prone' || c.sneak, run = mag > 0.62 && !low;
    h.sneak = h.pose === 'crouch' || (!!c.sneak && mag > 0.08); // (منحني حتى وهو واگف)
    // دفعة خفيفة = مشي، أكثر = ركض، للآخر = ركض سريع (مثل ببجي)
    let spd = mag < 0.08 ? 0 : run ? (mag >= 0.9 ? SPEED.sprint : lerp(SPEED.jog, SPEED.run, clamp((mag - 0.62) / 0.26, 0, 1))) : h.pose === 'prone' ? 0.9 * Math.min(1, mag * 1.6) : h.pose === 'crouch' ? lerp(0.8, 2.4, clamp((mag - 0.08) / 0.8, 0, 1)) : h.sneak ? 0.9 : lerp(SPEED.walkMin, SPEED.walk, clamp((mag - 0.08) / 0.5, 0, 1));
    h.sprint = spd >= SPEED.sprint - 0.01;
    G.ensureVeg(h.x, h.z);
    const w = G.water(h.x, h.z, h.y); h.water = w ? w.kind : null;
    const deep = w && (w.kind === 'sea' || w.kind === 'lake' || w.kind === 'marsh') ? w.level - G.H(h.x, h.z) : 0;
    if (deep > 1.15 && !h.air) return swim(h, c, dt, w, mag, run);
    if (deep > 0.25) spd *= lerp(1, 0.5, clamp(deep / 1.15, 0, 1));
    h.swim = false;
    const gk = !h.air ? (h.surf && h.surf !== 'path' ? h.surf : G.groundKind(h.x, h.z, h.y)) : null;
    if (gk === 'forest') spd *= 0.78; else if (gk === 'rock') spd *= 0.85;
    if (w && w.kind === 'river') spd *= 0.6;
    let pushX = 0, pushZ = 0;
    if (S.summit && S.summit.wind > 0) { pushX = S.summit.wind * 1.6; pushZ = S.summit.wind * 0.48; }
    if (w && w.kind === 'torrent' && !h.air) { pushX += w.dx * 3.4; pushZ += w.dz * 3.4; h.inTorrent += dt; if (h.inTorrent > 0.9) { emit('swept'); hurt(h, 12, 'water'); if (h.mode === 'walk') respawn(h, 'swept'); return; } }
    else h.inTorrent = 0;
    if (c.jump && !h.air && h.stun <= 0 && h.pose && h.pose !== 'stand') { if (canStand(h)) { h.pose = 'stand'; emit(['pose', 'stand']); } c = { ...c, jump: false }; } // النطة من الانحناء/الانبطاح: توگف بس
    if (c.jump && !h.air && h.stun <= 0 && tryVault(h, c)) return;
    if (c.jump && !h.air && h.stun <= 0) {
      h.air = true; h.vy = SPEED.jumpV; h.peak = h.y; h.mantled = false; emit('jump');
      const hs = Math.hypot(h.vx, h.vz); if (hs > 0.4 && hs < SPEED.jumpH) { h.vx *= SPEED.jumpH / hs; h.vz *= SPEED.jumpH / hs; } // دفعة النطة لقدّام
      h.airSpd = mag > 0.08 ? Math.max(SPEED.jumpH, hs) : 0;
    }
    const ml = Math.hypot(c.mx || 0, c.mz || 0), wx = ml > 1e-4 ? c.mx / ml : 0, wz = ml > 1e-4 ? c.mz / ml : 0;
    spd *= S.spdK == null ? 1 : S.spdK; // 🩹 العلاج، 🫳 السحب، 🔭 المنظار، ⚡ الطاقة
    moveChar(h, wx, wz, spd, dt, { pushX, pushZ });
    h.run = run && h.speed > 2.6;
    if (S.armed && !h.air && !(h.sprint && h.speed > 5.5)) h.face = dampAngle(h.face, S.aimYaw, 16, dt); // 🔫 مسلّح: يباوع وين يصوّب ويمشي جنب (إلا وهو يركض بالسريع)
    else if (h.speed > 0.3 && !h.air) h.face = dampAngle(h.face, Math.atan2(h.vz - pushZ, h.vx - pushX), 12, dt);
    else if (h.air && Math.hypot(h.vx, h.vz) > 0.5) h.face = dampAngle(h.face, Math.atan2(h.vz, h.vx), 8, dt);
    if (h.air && h.vy < -7) h.rot += dt * 5; else if (!h.air) h.rot *= Math.pow(0.001, dt);
    const prev = h.hopPh; h.hopPh = h.speed < 0.25 || h.air ? 0 : h.hopPh + (h.speed / stepLen(h.speed)) * Math.PI * dt; // كل π = خطوة (كعب الرجل على الگاع)
    if (h.hopPh && Math.floor(prev / Math.PI) !== Math.floor(h.hopPh / Math.PI)) emit(h.water ? 'splash' : ['step', h.run, gk]);
    h.landT = Math.max(0, h.landT - dt);
    if (S.t - h.lastHurt > 6 && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + dt * 3); // ترتاح وترجع صحتك شوية شوية
    // نقاط الاستراحة
    for (const r of G.restPoints) if (!r.dyn || r.on) {
      if (Math.hypot(h.x - r.x, h.z - r.z) < (r.plaza ? M.RP - 1 : r.fire ? 6 : 3.2) && Math.abs(h.y - (r.plaza ? M.HS : r.y)) < 2.5) {
        if (S.rest !== r) { S.rest = r; if (!S.reached.has(r.id)) { S.reached.add(r.id); if (r.flag || r.fire || r.id === 'valley') emit(['rest', r.name, r.id]); } }
      }
    }
    // العملات
    for (const k of S.coins) if (!k.taken && Math.abs(k.x - h.x) < 1.25 && Math.abs(k.z - h.z) < 1.25 && Math.hypot(k.x - h.x, k.z - h.z) < 1.0 && Math.abs(k.y - (h.y + 0.6)) < 1.2) { k.taken = true; S.coinsGot++; emit(['coin', k]); }
    pickItems(h.x, h.z, h.y, 1.45);
    // القمة
    if (!S.summit && M.rad(h.x, h.z) < M.RP - 1 && Math.abs(h.y - M.HS) < 1 && !S.carry) {
      S.summit = { t: 0, phase: 'wait', wind: 0 };
      if (!S.climb.done) { S.climb.done = true; S.climb.time = S.t - (S.climb.t0 || 0); emit(['summit', S.climb.time, true]); } else emit(['summit', 0, false]);
    }
    if (S.summit && S.summit.phase === 'wait' && M.rad(h.x, h.z) > M.RP + 8) S.summit = null; // طلع من الساحة
  }
  /** 📜 أغراض الطلبات (زعتر، محار، عسل، ريشة) */
  function pickItems(x, z, y, r) {
    for (const it of S.items) if (!it.taken && Math.abs(it.x - x) < r + 0.2 && Math.abs(it.z - z) < r + 0.2 && Math.hypot(it.x - x, it.z - z) < r && Math.abs(it.y - y) < 1.8) {
      it.taken = true; const t = task(it.task); t.got++; emit(['pick', it.task, t.got, t.def.need]);
      if (!S.track || S.track === it.task || task(S.track).done) S.track = it.task;
    }
  }
  // ================================================================ 🚙 البكي: تركب من الباب اليسار، تسوق، وتنزل
  const VEH = createBuggy(G, G.I.garage.car), car = VEH.car; S.car = car;
  const doorWorld = () => VEH.seatWorld(VEH.B.door);
  function canEnter(h) {
    if (h.mode !== 'walk' || h.air || h.swim || car.hidden) return false;
    const d = doorWorld(); return Math.hypot(h.x - d.x, h.z - d.z) < 1.9 && Math.abs(h.y - (car.y - 0.5)) < 1.6 && !(Math.abs(car.roll) > 0.8);
  }
  function startEnter(h) {
    if (S.vq.caught && !S.vq.delivered) { // 🦌 الغزال يركب ويّاك: ينط لصندوق البكي (لازم يكون يمّك)
      if (Math.hypot(gz.x - car.x, gz.z - car.z) > 9) { emit(['carNo', 'gazelle']); return false; }
      if (gz.state === 'follow') { Object.assign(gz, { state: 'load', t: 0, from: [gz.x, gz.y, gz.z], vx: 0, vz: 0 }); emit('gzLoad'); }
    }
    const d = doorWorld(); h.mode = 'getin'; h.carT = 0; h.from = { x: h.x, z: h.z, y: h.y, face: h.face, dx: d.x, dz: d.z }; h.vx = h.vz = 0; h.speed = 0; S.fishing = null; emit('carDoor'); return true;
  }
  function startExit(h) {
    if (Math.abs(car.vf) > 3) return false;
    if (S.lap.on) { S.lap.on = false; emit(['lapCancel']); }
    if (gz.state === 'ride') { const b = bedWorld(); Object.assign(gz, { state: 'unload', t: 0, from: [b.x, b.y, b.z], vx: 0, vz: 0 }); emit('gzUnload'); } // ينزل وراك
    h.mode = 'getout'; h.carT = 0; car.driven = false; emit('carDoor'); emit('carOff'); return true;
  }
  /** 🚧 بوابة طريق القمة: تنفتح للي عنده طلب كامل لأبو جاسم (أو الغزال وياه، أو خلّص كل الطلبات)، ودايماً للنازل من فوك */
  function readyOrder() { return cDone() || S.tasks.some((t) => !t.done && (t.id === 'gazelle' ? S.vq.caught && !S.vq.delivered : have(t) >= t.def.need)) || (S.tasks.length > 0 && S.tasks.every((t) => t.done)); }
  function stepGate(dt) {
    const g = G.gate; if (!g) return;
    const rx = car.x - g.x, rz = car.z - g.z, along = rx * g.dx + rz * g.dz, d = Math.hypot(rx, rz), ready = readyOrder();
    const open = ready || along > 0.5; g.coll.open = open; g.open = open;
    S.gate = S.gate || { said: 0, cool: 0 }; S.gate.cool -= dt;
    if (d < 34 && along < -2 && S.gate.cool <= 0 && Math.abs(car.vf) > 0.5) { S.gate.cool = 9; emit(['gate', ready ? 1 : 0]); }
  }
  function stepDriver(h, c, dt) {
    G.ensureVeg(car.x, car.z, 170);
    const seat = VEH.seatWorld();
    if (h.mode === 'getin') {
      h.carT += dt; const k = clamp(h.carT / 1.05, 0, 1), F = h.from;
      car.door = Math.min(1, h.carT / 0.3) * (1 - smooth(0.7, 1.0, k));
      const d = doorWorld(), k1 = smooth(0, 0.45, k), k2 = smooth(0.4, 1, k); // يمشي للباب، بعدين يكعد بالمقعد
      h.x = lerp(lerp(F.x, d.x, k1), seat.x, k2); h.z = lerp(lerp(F.z, d.z, k1), seat.z, k2); h.y = lerp(lerp(F.y, car.y - 0.5, k1), seat.y, k2);
      h.face = k1 < 1 ? Math.atan2(d.z - F.z, d.x - F.x) : car.yaw;
      if (k2 > 0) h.face = dampAngle(h.face, car.yaw, 10, dt);
      h.speed = 0; h.drive = k2;
      if (k >= 1) { h.mode = 'drive'; car.driven = true; car.engine = true; car.door = 0; emit('carStart'); }
      VEH.step(dt, {}); return;
    }
    if (h.mode === 'getout') {
      h.carT += dt; const k = clamp(h.carT / 0.85, 0, 1);
      car.door = Math.min(1, h.carT / 0.25) * (1 - smooth(0.75, 1, k)); car.engine = false;
      const d = doorWorld(), out = { x: d.x - Math.sin(car.yaw) * -0.15, z: d.z + Math.cos(car.yaw) * -0.15 };
      h.x = lerp(seat.x, out.x, smooth(0.2, 0.9, k)); h.z = lerp(seat.z, out.z, smooth(0.2, 0.9, k)); h.y = lerp(seat.y, G.H(out.x, out.z), smooth(0.1, 0.6, k));
      h.face = car.yaw - Math.PI / 2 * smooth(0.5, 1, k); h.drive = 1 - smooth(0.15, 0.75, k);
      VEH.step(dt, {});
      if (k >= 1) {
        car.door = 0; h.drive = 0;
        const [px, pz] = G.collide(out.x, out.z, h.r); const s2 = G.surfaceAt(px, pz, G.H(px, pz) + 0.5);
        Object.assign(h, { mode: 'walk', x: px, z: pz, y: s2.y, vx: 0, vz: 0, vy: 0, air: false, surf: s2.kind, hopPh: 0, speed: 0 });
      }
      return;
    }
    stepGate(dt);
    // 🚙 سواقة: الجويستك لفوك بنزين، لتحت فرامل/ريوس، يمين ويسار دركسون. زر النطة = فرامل يد
    const raw = c.kx != null ? { x: c.kx, y: c.ky } : { x: c.jx || 0, y: c.jy || 0 };
    const out = VEH.step(dt, { ty: clamp(raw.y * 1.25, -1, 1), sx: clamp(raw.x * 1.3, -1, 1), hand: !!c.hand, brake: !!c.brake });
    for (const e of out) emit(e);
    if (out.some((e) => e[0] === 'carCrash' && e[1] > 13)) hurt(h, Math.round((out.find((e) => e[0] === 'carCrash')[1] - 13) * 4), 'crash');
    if (out.some((e) => e[0] === 'carLand' && e[1] > 9)) hurt(h, Math.round((out.find((e) => e[0] === 'carLand')[1] - 9) * 5), 'land');
    if (h.mode !== 'drive') return; // غاب من الضربة
    h.x = seat.x; h.z = seat.z; h.y = seat.y; h.face = car.yaw; h.speed = Math.abs(car.vf); h.vx = car.vx; h.vz = car.vz; h.drive = 1;
    h.hp = Math.max(h.hp, 1);
    if (S.t - h.lastHurt > 6 && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + dt * 3);
    // استراحات، عملات، أغراض الطلبات (تلزمها من الشباك إذا عديت يمها)
    for (const r of G.restPoints) if ((!r.dyn || r.on) && !r.plaza && Math.hypot(h.x - r.x, h.z - r.z) < (r.fire ? 7 : 3.5) && Math.abs(h.y - r.y) < 3) { if (S.rest !== r) { S.rest = r; if (!S.reached.has(r.id)) { S.reached.add(r.id); if (r.flag || r.fire || r.id === 'valley') emit(['rest', r.name, r.id]); } } }
    pickItems(car.x, car.z, car.y - 0.5, 2.6);
    stepLap(dt);
    // 🌊 برمائي: ماكو غرگ ولا سحب للكراج — يطوف ويمشي بالماي
  }
  // ---------------------------------------------------------------- 🏁 وقت اللفّة: تعبر البوابة (بالاتجاه الصح) تبدي، تمر بنقاط التفتيش بالترتيب، وترجع للبوابة = لفّة
  const SF = G.I.safari, GATES = SF.gates, gPrev = GATES.map(() => null);
  function stepLap(dt) {
    const L = S.lap; if (L.on) L.t += dt;
    GATES.forEach((g, i) => {
      const ax = car.x - g.x, az = car.z - g.z, along = ax * g.dx + az * g.dz, lat = Math.abs(-ax * g.dz + az * g.dx), prev = gPrev[i]; gPrev[i] = along;
      if (prev == null || lat > SF.hw + 4 || !(prev < 0 && along >= 0) || along - prev > 6) return; // عبور لقدّام بس (من بين أعمدة البوابة)
      if (i === 0) {
        if (L.on && L.next === GATES.length) { const t = +L.t.toFixed(2), isBest = L.best == null || t < L.best; L.last = t; if (isBest) L.best = t; L.n++; emit(['lapDone', t, L.best, isBest, L.n]); }
        else emit(['lapStart', L.on ? 'reset' : 'go']);
        Object.assign(L, { on: true, t: 0, next: 1, splits: [], off: 0 });
      } else if (L.on && i === L.next) { L.next++; L.splits.push(+L.t.toFixed(2)); emit(['lapCp', i, L.t, GATES.length - 1]); }
    });
    if (L.on) { const q = SF.nearTrack(car.x, car.z); L.off = q && q.d < SF.hw + 25 ? 0 : L.off + dt; if (L.off > 6 || L.t > 600) { L.on = false; emit(['lapCancel']); } }
  }
  /** 🛻 يسحب البكي للكراج (إذا غطس أو ضاع) والسايق ينزل يمه */
  function towHome(h) {
    car.driven = false; car.engine = false; VEH.place(car.home.x, car.home.z, car.home.yaw);
    if (h && (h.mode === 'drive' || h.mode === 'getin' || h.mode === 'getout')) { const d = doorWorld(); Object.assign(h, { mode: 'walk', x: d.x, z: d.z, y: G.H(d.x, d.z), vx: 0, vz: 0, air: false, drive: 0 }); }
    emit('carTow');
  }
  // ---- الريح تشيل البطل ← تطيّره للوادي ← مظلة ← ينزل
  function stepAirborneStory(h, c, dt) {
    const K = S.carry;
    if (h.mode === 'lift') {
      K.t += dt; const k = K.t;
      h.x = K.from[0] + k * k * 2.2; h.z = K.from[2] + k * k * 0.66; h.y = K.from[1] + k * k * 3.2 + Math.sin(k * 6) * 0.2; h.rot += dt * (4 + k * 3);
      if (k > 2.6) { h.mode = 'carry'; K.t = 0; K.p0 = [h.x, h.y, h.z]; emit('carry'); }
      return;
    }
    if (h.mode === 'carry') {
      K.t += dt; const u = clamp(K.t / K.dur, 0, 1), e = u * u * (3 - 2 * u);
      const P = [K.p0, [M.x + 80, M.HS + 48, M.z + 14], [V.x - 50, V.VF + 78, V.z], K.end];
      const b = (i) => { const a = 1 - e; return a * a * a * P[0][i] + 3 * a * a * e * P[1][i] + 3 * a * e * e * P[2][i] + e * e * e * P[3][i]; };
      const nx = b(0), ny = b(1), nz = b(2);
      h.face = Math.atan2(nz - h.z, nx - h.x); h.x = nx; h.y = ny; h.z = nz; h.rot += dt * lerp(9, 2, u);
      S.wind = lerp(1, 0.25, u);
      if (u >= 1) { h.mode = 'glide'; h.vy = -3; h.vx = h.vz = 0; h.chute = 0; emit('chute'); dropSkyCoins(h); }
      return;
    }
    if (h.mode === 'glide') {
      h.chute = Math.min(1, h.chute + dt * 3); h.rot *= Math.pow(0.015, dt);
      h.vy += (-3.2 - h.vy) * Math.min(1, dt * 3);
      const mag = clamp(c.mag || 0, 0, 1), ml = Math.hypot(c.mx || 0, c.mz || 0), wx = ml > 1e-4 ? c.mx / ml : 0, wz = ml > 1e-4 ? c.mz / ml : 0;
      h.vx = damp(h.vx, wx * 4.6 * mag, 3, dt); h.vz = damp(h.vz, wz * 4.6 * mag, 3, dt);
      h.x += h.vx * dt; h.z += h.vz * dt; h.y += h.vy * dt;
      [h.x, h.z] = G.collide(h.x, h.z, 0.4, (o) => o.tall);
      if (mag > 0.1) h.face = dampAngle(h.face, Math.atan2(wz, wx), 5, dt);
      for (const k of S.coins) if (!k.taken && Math.hypot(k.x - h.x, k.z - h.z) < 1.25 && Math.abs(k.y - (h.y + 0.55)) < 1.3) { k.taken = true; S.coinsGot++; emit(['coin', k]); }
      S.wind = Math.max(0, S.wind - dt * 0.2);
      const s = G.surfaceAt(h.x, h.z, h.y + 0.5);
      if (h.y <= s.y) { h.y = s.y; h.vy = 0; h.rot = 0; h.chute = 0; h.landT = 0.35; h.mode = 'walk'; h.air = false; h.surf = s.kind; S.carry = null; S.drop = { x: h.x + Math.cos(h.face) * 1.2, z: h.z + Math.sin(h.face) * 1.2, t: 0, face: h.face }; emit(['landChute']); }
    }
  }
  function dropSkyCoins(h) {
    S.coins = S.coins.filter((k) => !k.sky);
    for (let i = 0; i < 20; i++) { const a = i * 0.62; S.coins.push({ x: h.x + Math.cos(a) * 3.2, z: h.z + Math.sin(a) * 3.2, y: h.y - 4 - i * 1.55, sky: true }); }
  }
  function updateSummit(dt) {
    const sm = S.summit; if (!sm || S.carry) return;
    sm.t += dt;
    if (sm.phase === 'wait' && sm.t >= 45 && S.windStory) { sm.phase = 'wind'; sm.t = 0; emit('windStart'); }
    if (sm.phase === 'wind') {
      sm.wind = clamp(sm.t / 7, 0, 1); S.wind = sm.wind;
      if (sm.t > 8.5) { // تشيل البطل بس
        const h = S.hero; S.scope = false;
        const [lx, lz] = pickLanding();
        S.carry = { t: 0, from: [h.x, h.y, h.z], dur: 6.2, end: [V.x + lx, V.VF + G.V.H0(lx, lz) + 34, V.z + lz] };
        h.mode = 'lift'; h.air = true; sm.phase = 'lift'; emit('lift');
      }
    }
    if (sm.phase === 'lift' && !S.carry) S.summit = null;
  }
  function pickLanding() { // مكان مفتوح بالقاع: بعيد عن الخيمة وعن جذوع النخل والأشجار حتى الكاميرا تشوف زين
    const r = rng((S.seed * 7 + 13) >>> 0), open = (lx, lz) => !G.tallNear(V.x + lx, V.z + lz, (c) => Math.hypot(c.x - V.x - lx, c.z - V.z - lz) < 4.5 + c.r);
    let best = null;
    for (let k = 0; k < 80; k++) {
      const lx = 32 + r() * 56, side = r() < 0.5 ? -1 : 1, lz = clamp(V.riverZ(lx) + side * (4.5 + r() * 3), -V.FLOOR + 2.5, V.FLOOR - 2.5);
      if (Math.hypot(lx - S.vq.camp.x, lz - S.vq.camp.z) < 16) continue;
      if (open(lx, lz)) return [lx, lz];
      if (!best) best = [lx, lz];
    }
    return best || [60, V.riverZ(60) + 5];
  }
  function skipWait() { if (S.summit && S.summit.phase === 'wait' && S.windStory) S.summit.t = 45; }

  // ---------------------------------------------------------------- الحيوانات البرية (حركة حرة: تطاردك بالغابة)
  function updateBeasts(dt) {
    const h = S.hero, alive = h.mode === 'walk' && !S.summit;
    for (const b of beasts) {
      b.t += dt; b.cool = Math.max(0, b.cool - dt);
      const dx = h.x - b.x, dz = h.z - b.z, d = Math.hypot(dx, dz), dy = Math.abs(h.y - b.y);
      if (d > 120 && b.state === 'idle') { b.vx = b.vz = 0; b.speed = 0; continue; } // بعيد: نوفّر
      const sense = h.run ? 14 : h.speed > 0.4 ? 9 : 5.5, wolf = b.kind === 'wolf';
      const go = (tx, tz, spd) => { const ax = tx - b.x, az = tz - b.z, l = Math.hypot(ax, az); if (l < 0.05) { moveChar(b, 0, 0, 0, dt, { cautious: true }); return l; } moveChar(b, ax / l, az / l, spd, dt, { cautious: true, collFilter: (c) => !c.hedge || true }); if (b.speed > 0.2) b.face = dampAngle(b.face, Math.atan2(b.vz, b.vx), 8, dt); return l; };
      switch (b.state) {
        case 'idle':
          if (alive && b.cool <= 0 && d < sense && dy < 3) { b.state = 'notice'; b.t = 0; emit([wolf ? 'growl' : 'grunt', b.kind]); break; }
          if (b.t > 3 + Math.random() * 3) { b.t = 0; const a = Math.random() * TAU; b.tx = b.home.x + Math.cos(a) * 5; b.tz = b.home.z + Math.sin(a) * 5; }
          if (Math.hypot(b.tx - b.x, b.tz - b.z) > 0.6) go(b.tx, b.tz, 1.0); else go(b.x, b.z, 0);
          break;
        case 'notice':
          go(b.x, b.z, 0); b.face = dampAngle(b.face, Math.atan2(dz, dx), 10, dt);
          if (!alive) { b.state = 'return'; break; }
          if (b.t > (wolf ? 0.6 : 0.9)) { b.state = wolf ? 'chase' : 'charge'; b.t = 0; if (!wolf) { const l = d || 1; b.charge = [dx / l, dz / l]; } emit([wolf ? 'howl' : 'grunt', b.kind]); }
          break;
        case 'chase':
          go(h.x, h.z, 5.0); // أبطأ من ركضك السريع: تكدر تفلت منه بالسهل، بس بالغابة يلحگك
          if (!alive || d > 22 || b.t > 7 || Math.hypot(b.x - b.home.x, b.z - b.home.z) > 32) { b.state = 'return'; b.cool = 3; }
          break;
        case 'charge': {
          const ox = b.x, oz = b.z; moveChar(b, b.charge[0], b.charge[1], 7.8, dt, { cautious: true }); b.face = Math.atan2(b.charge[1], b.charge[0]);
          if (Math.hypot(b.x - ox, b.z - oz) < 7.8 * dt * 0.3 || b.t > 1.8) { b.state = alive && d < 12 && b.t < 6 ? 'notice' : 'return'; b.t = 0; }
          break;
        }
        case 'return':
          if (go(b.home.x, b.home.z, 2.2) < 1 || b.t > 20) { b.state = 'idle'; b.t = 0; }
          break;
      }
      b.ph += dt * (b.state === 'chase' || b.state === 'charge' ? 16 : b.speed > 0.3 ? 8 : 0);
      if ((b.state === 'chase' || b.state === 'charge') && d < 1.25 && dy < 1.4 && h.stun <= 0 && alive) {
        const l = d || 1; h.vx = (dx / l) * 6; h.vz = (dz / l) * 6; h.stun = 0.9; h.landT = 0.3;
        b.state = 'return'; b.cool = 6;
        const dmg = wolf ? 18 : 25; emit(['bitten', b.kind, dmg]); hurt(h, dmg, b.kind);
      }
    }
  }

  // ---------------------------------------------------------------- 📜 طلبات أبو جاسم (اللوحة بساحة السماء، ونسختها عند أبو جاسم بالقمة)
  const TASKS = G.I.tasks;
  const task = (id) => S.tasks.find((t) => t.id === id);
  /** شگد عندك من الطلب هسه */
  function have(t) { return t.id === 'gazelle' ? (S.vq.caught ? 1 : 0) : t.id === 'fish' ? Math.min(S.fish, t.def.need) : t.got; }

  // ---------------------------------------------------------------- الوادي: الغزال وأبو جاسم
  const L = (x, z) => [x - V.x, z - V.z];
  const CAMP_LOCAL = { mer: [1.05, -0.5], zone: [2.35, 0.35], pen: [-4.45, -1.75] };
  const CAMP_COLL = [[-1.1, -2.8, 1.25], [0, -2.8, 1.3], [1.1, -2.8, 1.25], [-0.78, -0.8, 0.55], [4.0, -2.4, 0.62], [1.95, -1.8, 0.35], [-2.05, -1.6, 0.4], [1.68, -0.25, 0.14], [-1.68, -0.25, 0.14], [1.05, -0.5, 0.42], [-5.8, -1.0, 0.3], [-5.8, -1.8, 0.3], [-5.8, -2.6, 0.3], [-5.1, -2.9, 0.3], [-4.45, -2.9, 0.3], [-3.8, -2.9, 0.3], [-3.1, -2.6, 0.3], [-3.1, -1.8, 0.3], [-3.1, -1.0, 0.3]];
  let campColl = [];
  const campRest = { id: 'camp', x: 0, z: 0, y: 0, name: 'خيمة أبو جاسم', face: 0, flag: false, dyn: true, on: false };
  G.restPoints.push(campRest);
  function campToWorld(c, lx, lz) { const cs = Math.cos(c.rot), sn = Math.sin(c.rot); return { x: V.x + c.x + lx * cs + lz * sn, z: V.z + c.z - lx * sn + lz * cs }; }
  /** أبو جاسم بساحة القمة: بسطة صغيرة بين الجرس والمصطبة، ودائرة التسليم يمّه */
  const MER_A = 82 * Math.PI / 180, ZONE_A = 58 * Math.PI / 180;
  function placeCamp() {
    for (const k of campColl) G.removeColl(k);
    // 👳 أبو جاسم صار بس بساحة السماء (viewSky): بالأرض ماكو بسطة ولا خيمة
    S.vq.camp = { summit: false, rot: 0, base: -9999, x: 1e7, z: 1e7 }; S.vq.merW = { x: 1e7, z: 1e7 }; S.vq.zoneW = { x: 1e7, z: 1e7 }; S.vq.penW = { x: 1e7, z: 1e7 }; campColl = [];
    Object.assign(merchant, { x: 1e7, z: 1e7, y: -1e4, face: 0, hidden: true });
  }
  function startFlee(g) { g.state = 'flee'; g.t = 0; g.stuck = 0; const h = S.hero, d = Math.hypot(g.x - h.x, g.z - h.z) || 1; g.fx = (g.x - h.x) / d; g.fz = (g.z - h.z) / d; emit('snort'); }
  /** مكان الغزال بصندوق البكي (ورا المقاعد، مكان التاير الاحتياط) */
  function bedWorld() { const c = Math.cos(car.yaw), s = Math.sin(car.yaw), bx = -1.12; return { x: car.x + c * bx, z: car.z + s * bx, y: car.y + 0.3 - Math.sin(car.pitch) * bx }; }
  function updateGazelle(dt) {
    const g = gz, h = S.hero, vq = S.vq;
    g.t += dt;
    if (g.state === 'load' || g.state === 'unload' || g.state === 'ride') { // 🦌🚙 ينط للبكي، يركب، وينزل
      const b = bedWorld();
      if (g.state === 'ride') { Object.assign(g, { x: b.x, z: b.z, y: b.y, vx: car.vx, vz: car.vz, hy: 0 }); g.face = car.yaw + Math.PI / 2; return; }
      const k = Math.min(1, g.t / 0.85), F = g.from, to = g.state === 'load' ? b : (() => { const c = Math.cos(car.yaw), s = Math.sin(car.yaw), x = car.x - c * 3.1 - s * 0.6, z = car.z - s * 3.1 + c * 0.6; return { x, z, y: G.H(x, z) }; })();
      g.x = lerp(F[0], to.x, k); g.z = lerp(F[2], to.z, k); g.hy = Math.sin(k * Math.PI) * 1.1; g.y = lerp(F[1], to.y, k) + g.hy;
      g.vx = (to.x - F[0]) / 0.85; g.vz = (to.z - F[2]) / 0.85; g.face = Math.atan2(g.vz, g.vx);
      if (k >= 1) { g.hy = 0; if (g.state === 'load') g.state = 'ride'; else { g.state = 'follow'; g.vx = g.vz = 0; } }
      return;
    }
    const dx = h.x - g.x, dz = h.z - g.z, d = Math.hypot(dx, dz) || 0.001, toP = Math.atan2(dz, dx);
    if (d > 140 && !vq.caught) { g.vx = g.vz = 0; return; }
    const sp = h.mode === 'walk' ? h.speed : 0, moving = Math.hypot(g.vx, g.vz) > 0.2;
    g.ph += dt * (g.state === 'flee' ? 15 : moving ? 8 : 0);
    if (g.state !== 'flee' && g.state !== 'leap') g.stamina = Math.min(4, g.stamina + dt * (g.state === 'tired' ? 0.5 : 0.8));
    if (!vq.caught && ['graze', 'look', 'walk', 'alert'].includes(g.state)) {
      const near = d < 22 ? 1 + (1 - d / 22) * 1.6 : 0, watching = g.state !== 'graze';
      const rate = sp > 2.6 ? (watching ? 2.6 : 1.4) : sp > 1.0 ? (watching ? 1.1 : 0.06) : sp > 0.3 ? (watching ? 0.35 : 0) : 0;
      g.sus = clamp(g.sus + (rate * near > 0 ? rate * near : -0.3) * dt, 0, 1);
    }
    const okAt = (x, z) => { const [lx, lz] = L(x, z); return G.slope(x, z) < 0.7 && lx > 1 && lx < V.VL - 1 && Math.abs(lz) < V.FLOOR + 1; };
    const goTo = (tx, tz, spd) => {
      const ddx = tx - g.x, ddz = tz - g.z, l = Math.hypot(ddx, ddz);
      if (l < 0.05) { g.vx = g.vz = 0; return l; }
      g.vx = damp(g.vx, (ddx / l) * spd, 6, dt); g.vz = damp(g.vz, (ddz / l) * spd, 6, dt);
      let nx = g.x + g.vx * dt, nz = g.z + g.vz * dt;
      [nx, nz] = G.collide(nx, nz, 0.42);
      if (okAt(nx, nz)) { g.x = nx; g.z = nz; }
      g.face = dampAngle(g.face, Math.atan2(g.vz, g.vx), 7, dt);
      return l;
    };
    const [glx, glz] = L(g.x, g.z);
    switch (g.state) {
      case 'graze':
        g.vx = g.vz = 0;
        if (g.sus > 0.5) { g.state = 'alert'; g.t = 0; emit('snort'); }
        else if (g.t > g.gt) {
          g.t = 0;
          if (Math.random() < 0.72) g.state = 'look';
          else for (let k = 0; k < 12; k++) { const tlx = glx + (Math.random() - 0.5) * 14, tlz = glz + (Math.random() - 0.5) * 10; if (V.onFloor(tlx, tlz) && Math.abs(tlz - V.riverZ(tlx)) > 1.6) { g.tx = V.x + tlx; g.tz = V.z + tlz; g.state = 'walk'; break; } }
        }
        break;
      case 'look':
        g.vx = g.vz = 0; if (d < 26) g.face = dampAngle(g.face, toP, 4, dt);
        if (g.sus > 0.5) { g.state = 'alert'; g.t = 0; emit('snort'); }
        else if (g.t > 1.1) { g.state = 'graze'; g.t = 0; g.gt = 1.4 + Math.random() * 1.8; }
        break;
      case 'walk':
        if (g.sus > 0.5) { g.state = 'alert'; g.t = 0; g.vx = g.vz = 0; emit('snort'); break; }
        if (goTo(g.tx, g.tz, 1.1) < 0.4 || g.t > 6) { g.state = 'graze'; g.t = 0; g.vx = g.vz = 0; g.gt = 1.4 + Math.random() * 1.8; }
        break;
      case 'alert':
        g.vx = g.vz = 0; g.face = dampAngle(g.face, toP, 8, dt);
        if (g.sus >= 1 || d < 1.6) startFlee(g);
        else if (g.sus < 0.3) { g.state = 'graze'; g.t = 0; g.gt = 1.2 + Math.random() * 1.2; }
        break;
      case 'flee': {
        g.stamina -= dt;
        const spd = 8.2 * (0.55 + (0.45 * Math.max(0, g.stamina)) / 4);
        let ax = -dx / d, az = -dz / d;
        if (Math.abs(glz) > 5.5) az -= Math.sign(glz) * (Math.abs(glz) - 5.5) * 0.45;
        if (glx < 8) ax += (8 - glx) * 0.35; if (glx > V.VL - 8) ax -= (glx - V.VL + 8) * 0.35;
        const al = Math.hypot(ax, az) || 1;
        g.fx = damp(g.fx, ax / al, 5, dt); g.fz = damp(g.fz, az / al, 5, dt);
        const fl = Math.hypot(g.fx, g.fz) || 1, fx = g.fx / fl, fz = g.fz / fl;
        let nx = g.x + fx * spd * dt, nz = g.z + fz * spd * dt;
        [nx, nz] = G.collide(nx, nz, 0.42);
        const moved = Math.hypot(nx - g.x, nz - g.z);
        if (okAt(nx, nz)) { g.vx = (nx - g.x) / dt; g.vz = (nz - g.z) / dt; g.x = nx; g.z = nz; }
        g.stuck = moved < spd * dt * 0.35 ? g.stuck + dt : 0;
        g.face = dampAngle(g.face, Math.atan2(fz, fx), 10, dt);
        if (g.stuck > 0.35 && d < 10) { g.state = 'cornered'; g.t = 0; g.vx = g.vz = 0; }
        else if (g.stamina <= 0) { g.state = 'tired'; g.t = 0; emit('tired'); }
        else if (d > 32 && g.t > 1.5) { g.state = 'graze'; g.t = 0; g.vx = g.vz = 0; g.sus = 0.35; g.gt = 1.5; }
        break;
      }
      case 'tired':
        if (d < 9) goTo(g.x - (dx / d) * 2, g.z - (dz / d) * 2, 2.3); else g.vx = g.vz = 0;
        if (g.stamina > 3.2 && g.t > 2.2) { g.sus = 0.45; if (d < 6) startFlee(g); else { g.state = 'graze'; g.t = 0; } }
        break;
      case 'cornered':
        g.vx = g.vz = 0; g.face = dampAngle(g.face, toP, 8, dt);
        if (!g.triedLeap && d < 4 && g.t > 0.4) {
          let tx = h.x + (dx / d) * 4.5, tz = h.z + (dz / d) * 4.5;
          const [tlx, tlz] = L(tx, tz); if (!V.onFloor(tlx, tlz)) { tx = h.x + (dx / d) * 3; tz = V.z + clamp(L(0, h.z + (dz / d) * 3)[1], -(V.FLOOR - 2), V.FLOOR - 2); }
          Object.assign(g, { triedLeap: true, state: 'leap', t: 0, from: [g.x, g.z], to: [tx, tz] }); emit('snort');
        } else if (g.t > 4 && d > 9) { g.state = 'graze'; g.t = 0; g.sus = 0.4; }
        break;
      case 'leap': {
        const k = Math.min(1, g.t / 0.75);
        g.x = lerp(g.from[0], g.to[0], k); g.z = lerp(g.from[1], g.to[1], k); g.hy = Math.sin(k * Math.PI) * 1.5;
        g.vx = (g.to[0] - g.from[0]) / 0.75; g.vz = (g.to[1] - g.from[1]) / 0.75; g.face = Math.atan2(g.vz, g.vx);
        if (k >= 1) { g.hy = 0; startFlee(g); }
        break;
      }
      case 'follow': {
        const tx = h.x - Math.cos(h.face) * 1.45, tz = h.z - Math.sin(h.face) * 1.45, l = Math.hypot(tx - g.x, tz - g.z);
        if (l > 12) { g.x = tx; g.z = tz; } // ما يضيع منك (إذا طحت أو صعدت)
        else if (l > 0.08) { g.vx = damp(g.vx, ((tx - g.x) / l) * Math.min(7, l * 3.2), 6, dt); g.vz = damp(g.vz, ((tz - g.z) / l) * Math.min(7, l * 3.2), 6, dt); let nx = g.x + g.vx * dt, nz = g.z + g.vz * dt; [nx, nz] = G.collide(nx, nz, 0.42); g.x = nx; g.z = nz; g.face = dampAngle(g.face, Math.atan2(g.vz, g.vx), 7, dt); }
        else g.vx = g.vz = 0;
        break;
      }
      case 'pen': {
        const p = vq.penW, l = Math.hypot(p.x - g.x, p.z - g.z);
        if (l > 0.3) { g.vx = ((p.x - g.x) / l) * 1.3; g.vz = ((p.z - g.z) / l) * 1.3; g.x += g.vx * dt; g.z += g.vz * dt; g.face = dampAngle(g.face, Math.atan2(g.vz, g.vx), 6, dt); }
        else g.vx = g.vz = 0;
        break;
      }
    }
    g.y = G.H(g.x, g.z) + (g.hy || 0);
    if (!vq.caught && h.mode === 'walk' && ['graze', 'look', 'walk', 'alert', 'tired', 'cornered'].includes(g.state) && d < 1.55 && (g.hy || 0) < 0.25 && Math.abs(h.y - g.y) < 1.5) {
      vq.caught = true; g.state = 'follow'; g.vx = g.vz = 0; g.sus = 0;
      S.focus = { t: 2.2, dist: 5.2, yaw: Math.atan2(g.z - h.z, g.x - h.x) - Math.PI / 2 };
      emit('catch');
    }
  }
  function updateValleyQuest(dt) {
    const h = S.hero, vq = S.vq;
    if (h.mode !== 'walk') return;
    const dm = Math.hypot(h.x - vq.merW.x, h.z - vq.merW.z), c = vq.camp;
    const talkYaw = Math.atan2(vq.merW.z - M.z, vq.merW.x - M.x);
    if (!vq.called && dm < 24 && Math.abs(h.y - merchant.y) < 8) { vq.called = true; emit('call'); }
    if (!vq.met && dm < 4.2) { vq.met = true; S.boardRead = true; /* أبو جاسم يگلّك طلباته بنفسه (لو ما قريت لوحة السماء) */ S.focus = { t: 3.4, dist: 6.2, x: (h.x + vq.merW.x) / 2, z: (h.z + vq.merW.z) / 2, yaw: talkYaw, talk: true }; emit('meet'); }
    if (!S.match && dm < 3.6 && Math.abs(h.y - merchant.y) < 3 && cDone()) { // 📦 عقد اليوم: كله دفعة وحدة
      const C = S.contract; C.delivered = true; S.flare = null; if (S.track && S.track.startsWith('c:')) S.track = null;
      S.focus = { t: 3.6, dist: 6.4, x: (h.x + vq.merW.x) / 2, z: (h.z + vq.merW.z) / 2, yaw: talkYaw, talk: true };
      emit(['contract', C.pay.total, C.pay.base, C.pay.bonus]);
    }
    if (dm < 3.6 && Math.abs(h.y - merchant.y) < 3) { // 🎒 تسلّم كل طلب كامل لأبو جاسم
      for (const t of S.tasks) {
        if (t.done || t.id === 'gazelle' || have(t) < t.def.need) continue;
        t.done = true; if (t.id === 'fish') S.fish -= t.def.need;
        S.focus = { t: 3.2, dist: 6.4, x: (h.x + vq.merW.x) / 2, z: (h.z + vq.merW.z) / 2, yaw: talkYaw, talk: true };
        emit(['handIn', t.id, t.def.reward]);
        if (S.track === t.id) S.track = null;
      }
    }
    if (vq.caught && !vq.delivered && Math.hypot(h.x - vq.zoneW.x, h.z - vq.zoneW.z) < 1.7) {
      vq.delivered = true; gz.state = 'pen'; { const tg = task('gazelle'); if (tg) { tg.done = true; tg.got = 1; } } if (S.track === 'gazelle') S.track = null;
      S.focus = { t: 4.6, dist: 6.6, x: (h.x + vq.merW.x) / 2, z: (h.z + vq.merW.z) / 2, yaw: talkYaw, talk: true };
      emit('deliver');
    }
  }

  // ---------------------------------------------------------------- بداية العالم
  /** يبدي مغامرة جديدة: at = 'start' (سفح الجبل) | 'summit' | 'valley' (نازل بالمظلة) */
  function enter(skinId, o = {}) {
    S.seed = (o.seed != null ? o.seed : (Math.random() * 4294967295)) >>> 0;
    const r = rng(S.seed);
    ents.length = 0; ents.push(...beasts, merchant);
    for (const b of beasts) Object.assign(b, { x: b.home.x, z: b.home.z, y: b.home.y, vx: 0, vz: 0, vy: 0, air: false, state: 'idle', cool: 0, t: Math.random() * 2 });
    placeCamp();
    // مكان الغزال: بعيد عن الخيمة وعن مدخل الوادي
    let gx = 60, gzz = 0;
    for (let k = 0; k < 400; k++) { const lx = 6 + r() * (V.VL - 12), lz = (r() - 0.5) * 2 * (V.FLOOR - 2.5); if (lx < 22 || Math.abs(lz - V.riverZ(lx)) < 2.2 || !V.onFloor(lx, lz)) continue; gx = lx; gzz = lz; break; }
    Object.assign(gz, { x: V.x + gx, z: V.z + gzz, vx: 0, vz: 0, state: 'gone', t: 0, gt: 2.5, sus: 0, stamina: 4, triedLeap: false, hy: 0, face: r() * TAU });
    gz.y = G.H(gz.x, gz.z);
    Object.assign(S.vq, { met: false, called: false, caught: false, delivered: false }); campRest.on = false;
    S.coins = M.coins.map((k) => ({ ...k, taken: false }));
    S.zip = null; S.cable = null; if (S.hero) S.hero.cableYaw = null; S.climbing = null; S.fishing = null; S.fish = 0;
    Object.assign(car, { driven: false, engine: false, door: 0 }); VEH.place(car.home.x, car.home.z, car.home.yaw); // البكي بالكراج
    S.tasks = TASKS.map((def) => ({ id: def.id, def, got: 0, done: false })); S.track = null; S.boardRead = false;
    S.items = TASKS.flatMap((def) => def.items.map((it) => ({ ...it, task: def.id, taken: false })));
    loadContract(o.day || dayKey(), o.live || {}); // 📦 عقد اليوم
    S.coinsGot = 0; S.summit = null; S.boat = null; S.spdK = 1; S.armed = false; S.ads = false; S.dragged = false; S.scope = false; S.carry = null; S.focus = null; S.wind = 0; S.t = 0; S.drop = null;
    S.climb = { done: false, time: 0, t0: 0 };
    S.reached = new Set();
    const start = G.restPoints[0];
    S.rest = start; S.reached.add(start.id);
    S.hero = makeHero(skinId, start); ents.push(S.hero); S.hero.boots = !!S.tools.boots;
    const h = S.hero;
    if (o.at === 'summit') { Object.assign(h, { x: M.x - M.RP + 2.5, z: M.z + 2, y: M.HS }); S.rest = G.restPoints.find((p) => p.id === 'summit'); S.climb.done = true; }
    if (o.at === 'valley') { const vr = G.restPoints.find((p) => p.id === 'valley'); Object.assign(h, { x: vr.x, z: vr.z, y: vr.y, face: 0 }); S.rest = vr; }
    return { camp: 0, gazelle: [gz.x, gz.z], start: [h.x, h.z] };
  }
  // ---------------------------------------------------------------- 💾 حفظ الرحلة: إذا سفاري سكّر الصفحة أو ضاع الرسم، ترجع لنفس مكانك وطلباتك
  function snapshot() {
    const h = S.hero; if (!h) return null;
    const safe = (h.mode === 'walk' && !h.air) || h.mode === 'fish', drv = h.mode === 'drive' || h.mode === 'getin' || h.mode === 'getout', dw = drv ? doorWorld() : null;
    return {
      v: 1, seed: S.seed, t: +S.t.toFixed(1), pos: safe ? { x: +h.x.toFixed(2), z: +h.z.toFixed(2), y: +h.y.toFixed(2) } : dw ? { x: +dw.x.toFixed(2), z: +dw.z.toFixed(2), y: +G.H(dw.x, dw.z).toFixed(2) } : null, face: +h.face.toFixed(3), hp: Math.round(h.hp),
      rest: S.rest && S.rest.id, reached: [...S.reached], tasks: S.tasks.map((t) => [t.id, t.got, t.done ? 1 : 0]), items: S.items.map((it) => (it.taken ? 1 : 0)).join(''),
      fish: S.fish, track: S.track, board: S.boardRead ? 1 : 0, vq: { met: S.vq.met ? 1 : 0, called: S.vq.called ? 1 : 0, caught: S.vq.caught && !S.vq.delivered ? 1 : 0, delivered: S.vq.delivered ? 1 : 0 },
      climbDone: S.climb.done ? 1 : 0, coins: S.coins.map((k) => (k.taken ? 1 : 0)).join(''), coinsGot: S.coinsGot,
      car: { x: +car.x.toFixed(2), z: +car.z.toFixed(2), yaw: +car.yaw.toFixed(3) }, lapBest: S.lap.best,
      ct: S.contract ? { day: S.contract.day, taken: S.contract.items.map((it) => (it.taken ? 1 : 0)).join(''), got: S.contract.got, done: S.contract.delivered ? 1 : 0 } : null,
    };
  }
  function restore(sn) {
    if (!sn || sn.v !== 1 || !S.hero) return false;
    const h = S.hero, vq = S.vq;
    S.t = sn.t || 0;
    for (const id of sn.reached || []) S.reached.add(id);
    const r = G.restPoints.find((p) => p.id === sn.rest); if (r) S.rest = r;
    for (const [id, got, done] of sn.tasks || []) { const t = task(id); if (t) { t.got = got; t.done = !!done; } }
    (sn.items || '').split('').forEach((c, i) => { if (S.items[i]) S.items[i].taken = c === '1'; });
    if (S.tasks.every((t) => t.done)) { for (const t of S.tasks) { t.got = 0; t.done = false; } for (const it of S.items) it.taken = false; } // كمّلت كلشي: طلبات جديدة
    S.fish = sn.fish || 0; S.track = sn.track || null; S.boardRead = !!sn.board;
    { const C = S.contract, ct = sn.ct; if (C && ct && ct.day === C.day) { (ct.taken || '').split('').forEach((c, i) => { if (C.items[i]) C.items[i].taken = c === '1'; }); for (const k in C.got) C.got[k] = (ct.got && ct.got[k]) || 0; C.delivered = !!ct.done; if (cDone()) S.flare = { st: 'ready' }; } else if (S.track && S.track.startsWith('c:')) S.track = null; } // عقد اليوم (إذا نفس اليوم)
    Object.assign(vq, { met: !!sn.vq.met, called: !!sn.vq.called, delivered: !!sn.vq.delivered });
    if (sn.climbDone) S.climb.done = true;
    (sn.coins || '').split('').forEach((c, i) => { if (S.coins[i]) S.coins[i].taken = c === '1'; }); S.coinsGot = sn.coinsGot || 0;
    if (sn.lapBest) S.lap.best = sn.lapBest;
    if (sn.car) { const ok = Number.isFinite(sn.car.x) && G.H(sn.car.x, sn.car.z) > G.SEA - 0.6; if (ok) VEH.place(sn.car.x, sn.car.z, sn.car.yaw); }
    const p = sn.pos || (r ? { x: r.x, z: r.z, y: r.y } : null);
    if (p) { const s = G.surfaceAt(p.x, p.z, p.y + 0.6); Object.assign(h, { x: p.x, z: p.z, y: Math.max(s.y, Math.min(p.y, s.y + 0.05)), vx: 0, vz: 0, vy: 0, air: false, mode: 'walk', surf: s.kind, plat: s.plat }); }
    h.face = sn.face || 0; h.hp = clamp(sn.hp || h.maxHp, 35, h.maxHp);
    if (false && vq.delivered) { /* مهمة الغزال انشالت */ }
    else if (false && sn.vq.caught) { vq.caught = true; gz.state = 'follow'; Object.assign(gz, { x: h.x - Math.cos(h.face) * 2, z: h.z - Math.sin(h.face) * 2, vx: 0, vz: 0, sus: 0 }); gz.y = G.H(gz.x, gz.z); }
    return true;
  }
  function setTools(t) { S.tools = { ...(t || {}) }; if (S.hero) S.hero.boots = !!S.tools.boots; }
  function interact(id) {
    const [kind, n] = String(id).split(':');
    if (kind === 'chute') { openChute(S.hero); return true; }
    if (S.match && (kind[0] === 'm' && kind !== 'merchant')) return S.match.interact(kind);
    if (S.match && kind === 'flare') return S.match.fire();
    if (kind === 'cpick') { const it = S.contract && S.contract.items[+n]; if (!it || it.taken || S.hero.mode !== 'walk') return false; S.chan = { i: +n, t: 0, dur: TIERS[it.tier].chan }; emit(['chanStart', it.order]); return true; }
    if (kind === 'chan') return true; // دا يشتغل
    if (kind === 'flare') return fireFlare();
    if (kind === 'basket') return boardBasket();
    if (kind === 'zip') { const z = G.zips[+n]; if (z && S.hero.mode === 'walk') startZip(z); return true; }
    if (kind === 'rope') { const a = G.anchors[+n]; if (!a) return false; if (!S.tools.rope) { emit(['needTool', 'rope']); return false; } if (S.hero.mode === 'walk') startClimb(a); return true; }
    if (kind === 'fish') { const w = fishWater(S.hero); if (!S.tools.rod) { emit(['needTool', 'rod']); return false; } if (w) startFish(w); return true; }
    if (kind === 'shop') { emit('shop'); return true; }
    if (kind === 'board') { S.boardRead = true; emit('board'); return true; }
    if (kind === 'car') { const h = S.hero; if (h.mode === 'drive') return startExit(h); if (canEnter(h)) return startEnter(h); return false; }
    if (kind === 'tow') { towHome(S.hero); return true; }
    if (id === 'scope') { S.scope = !S.scope; return true; }
    if (id === 'tea') { S.hero.hp = S.hero.maxHp; return true; }
    return true;
  }
  function nearInteract() {
    const h = S.hero;
    if (h.mode === 'skyfall') return { id: 'chute', label: '🪂 افتح المظلة' };
    if (S.match && !S.chan) { const m = S.match.near(); if (m) return m; } // ⚔️ الجولة: السلّة، الأكياس، الزملاء، الصناديق، الشعلة
    if (S.chan && S.contract) { const it = S.contract.items[S.chan.i], o = ORD[it.order]; return { id: 'chan', label: `${o.icon} ${HOW[o.how].verb}… ${Math.min(99, Math.round((S.chan.t / S.chan.dur) * 100))}٪`, r: 3 }; }
    if (h.mode === 'sky') { const b = SKY.board, dx = h.lx - b.x, dz = h.lz - b.z, d = Math.hypot(dx, dz); return !h.air && d < 7 && dx * b.fx + dz * b.fz > 0.8 ? { id: 'board', label: S.boardRead ? '📜 لوحة الطلبات' : '📜 اقرا لوحة الطلبات', r: 7 } : null; }
    if (h.mode === 'drive') return Math.abs(car.vf) < 3 ? { id: 'car', label: '🚪 انزل' } : null;
    if (h.mode !== 'walk' || h.air) return null;
    if (canEnter(h)) return { id: 'car', label: car.vk === 'pickup' ? '🛻 اركب البيكب' : car.vk === 'tuk' ? '🛺 اركب الستوتة' : '🚙 اركب البكي', r: 1.9 };
    let best = null, bd = 1e9;
    if (S.contract && !S.contract.delivered) S.contract.items.forEach((it, i) => { if (it.taken || S.contract.got[it.order] >= S.contract.c.orders.find((q) => q.id === it.order).need) return; const d = Math.hypot(h.x - it.x, h.z - it.z); if (d < 2.6 && d < bd && Math.abs(h.y - it.y) < 2.2) { bd = d; const o = ORD[it.order]; best = { id: 'cpick:' + i, label: `${HOW[o.how].label} ${o.icon}`, r: 2.6 }; } });
    if (!S.match && S.flare && S.flare.st === 'wait') { const d = Math.hypot(h.x - S.flare.x, h.z - S.flare.z); if (d < 3.2 && Math.abs(h.y - S.flare.gy) < 2.5 && d < bd) { bd = d; best = { id: 'basket', label: '✨ وگف بالشعاع وارجع للسما', r: 3.2 }; } }
    if (!best && !S.match && S.flare && S.flare.st === 'ready') best = { id: 'flare', label: '🎆 أطلق الشعلة الذهبية', r: 0 };
    if (M.plaza && M.plaza.inter && Math.hypot(h.x - M.plaza.x, h.z - M.plaza.z) < M.plaza.r + 4 && Math.abs(h.y - M.plaza.y) < 3) for (const it of M.plaza.inter) { const d = Math.hypot(h.x - it.x, h.z - it.z); if (d < it.r && d < bd) { bd = d; best = it; } } // 🌳 ساحة الچنار
    if (S.summit && S.summit.phase === 'wait') {
      for (const it of []) { const d = Math.hypot(h.x - it.x, h.z - it.z); if (d < it.r && d < bd) { bd = d; best = it; } }
      for (const z of G.zips) { const d = Math.hypot(h.x - z.stand.x, h.z - z.stand.z); if (d < 2.4 && d < bd) { bd = d; best = { id: 'zip:' + z.i, label: `🚡 ${z.name} ${z.icon}`, r: 2.4 }; } }
      if (S.vq.met) { const d = Math.hypot(h.x - S.vq.merW.x, h.z - S.vq.merW.z); if (d < 3.2 && d < bd && !(S.vq.caught && !S.vq.delivered)) { bd = d; best = { id: 'shop', label: '🛒 دكان أبو جاسم', r: 3.2 }; } } // الدكان بيه زر «📜 طلبات أبو جاسم»
    }
    for (const a of G.anchors) { const d = Math.hypot(h.x - a.bot.x, h.z - a.bot.z); if (d < 2.2 && Math.abs(h.y - a.bot.y) < 1.6 && d < bd) { bd = d; best = { id: 'rope:' + a.i, label: S.tools.rope ? `🧗 اتسلّق ${Math.round(a.h)} م` : '🧗 تحتاج حبل تسلّق', r: 2.2 }; } }
    if (!best && !h.swim && fishWater(h)) best = { id: 'fish', label: S.tools.rod ? '🎣 اصطاد سمچ' : '🎣 تحتاج سنارة', r: 3 };
    return best;
  }
  /** الطلب اللي تتبعه هسه (اللي اخترته باللوحة، أو أول طلب ما خلص) */
  function tracked() { const t = S.track && !S.track.startsWith('c:') && task(S.track); return t && !t.done ? t : S.tasks.find((q) => !q.done) || null; }
  function objective() {
    const h = S.hero, vq = S.vq;
    if (S.match) return S.match.objective();
    if (h.mode === 'faint') return '😵 …';
    { const C = S.contract, q = C && !C.delivered && S.track && S.track.startsWith('c:') && C.c.orders.find((o) => o.id === S.track.slice(2));
      const F = S.flare;
      if (h.mode === 'basket') return '✨ الشعاع يسحبك… راجع للسما ☁️';
      if (F && F.st === 'coming') { const p = SKY.now(S.t), d = Math.hypot(p.x - F.x, p.z - F.z); return `☁️ الجزيرة العايمة جايتك (${Math.round(d)} م) — اثبت يم شعلتك 🎆`; }
      if (F && F.st === 'lower') return '✨ شعاع الجزيرة دا ينزل…';
      if (F && F.st === 'wait') return `✨ الشعاع نزل! وگف بيه وارجع للسما (${Math.max(0, Math.ceil(FL.WAIT - F.t))} ث)`;
      if (cDone() && h.mode === 'walk' && !(vq.caught && !vq.delivered)) return '🎆 العقد كامل! أطلق الشعلة الذهبية وارجع للسما (×1.5) — أو سلّمه بالقمة 🏔️';
      if (q) { const o = ORD[q.id], zn = (G.I.zones.find((z) => z.id === o.zones[0]) || {}).name || '';
        if (h.mode === 'sky') return `🪂 نط من منصة وانزل يم ${zn} — تدوّر على ${o.icon} ${o.name}`;
        if (h.mode === 'walk') return C.got[q.id] >= q.need ? '📦 كمّلته — شوف باقي العقد بلوحة الطلبات 📜' : `🔎 ${o.icon} ${o.name} ${C.got[q.id]}/${q.need} — ${o.hint}`; } }
    if (h.mode === 'sky') { const t = S.track && task(S.track); if (t && !t.done) { const zn = (G.I.zones.find((z) => z.id === t.def.zone) || {}).name || ''; return `🪂 نط من منصة وانزل يم ${t.def.icon} ${t.def.name} — ${zn}`; } return S.boardRead ? '🏝️ ساحة السماء — امشِ لمنصة قفز 🪂 ونط' : '📜 اقرا لوحة طلبات أبو جاسم، وبعدين نط من منصة 🪂'; }
    if (h.mode === 'skyfall') return '🪂 باوع للمكان وادفع لقدّام — للأفق = تطير لبعيد، لتحت = غطسة';
    if (h.mode === 'glide' && h.skyGlide) return '🪂 باوع وين تريد تنزل وادفع لقدّام — المظلة تلف صوبه (لتحت = أسرع)';
    if (vq.caught && !vq.delivered) return gz.state === 'ride' ? '🚙🦌 الغزال وياك بالبكي — سوق للجبل ونزّله وطلّعه لأبو جاسم' : '🏔️ رجّع الغزال لأبو جاسم بالقمة';
    if (!S.boardRead && !vq.met && !S.track) return '📜 اطلع للقمة 🏔️ وخذ طلبات أبو جاسم';
    const t = tracked(); if (!t) return '🌍 كمّلت كل الطلبات! استكشف الجزيرة';
    const d = t.def, n = have(t), zn = (G.I.zones.find((z) => z.id === d.zone) || {}).name || '';
    if (n >= d.need) return `⛰️ سلّم ${d.icon} ${d.name} لأبو جاسم بالقمة`;
    if (t.id === 'fish' && !S.tools.rod) return '🎣 اشتري سنارة من دكان أبو جاسم بالقمة';
    if (t.id === 'gazelle') return `🦌 جيب ${d.name} من ${zn}`;
    return `${d.icon} ${d.name} ${n}/${d.need} — ${zn}`;
  }
  /** وين تروح للطلب المتتبَّع: أقرب غرض باقي، أو منطقته، أو القمة إذا كمل */
  // ================================================================ 📦 عقد اليوم: 6 أغراض من كل الجزيرة، تنسلّم دفعة وحدة
  function loadContract(day = dayKey(), live = {}) {
    const c = makeContract(day, G.I.zones, live); if (!c) return null;
    S.contract = { day, c, items: spawnContract(G, c, day), got: Object.fromEntries(c.orders.map((q) => [q.id, 0])), delivered: false, pay: contractPay(c) };
    S.chan = null; S.flare = null; SKY.live.on = false; return S.contract;
  }
  const cDone = () => { if (S.match) return S.match.playerTeamReady(); const C = S.contract; return !!C && !C.delivered && C.c.orders.every((q) => C.got[q.id] >= q.need); };
  /** التقاط غرض عقد: يحتاج ثواني (حسب الندرة)، وإذا تحرّكت بعيد ينقطع */
  function stepChan(dt) {
    const ch = S.chan, h = S.hero; if (!ch) return;
    const it = S.contract && S.contract.items[ch.i];
    if (!it || it.taken || h.mode !== 'walk' || h.air || Math.hypot(h.x - it.x, h.z - it.z) > 3.2) { S.chan = null; emit(['chanStop']); return; }
    ch.t += dt; if (ch.t < ch.dur) return;
    S.chan = null; if (S.match) { if (S.match.onPick(it)) emit(['cpick', it.order, 1, 1, false]); else emit(['mBagFull']); return; } // 🧺 الزبيل مليان: يبقى بمكانه
    it.taken = true; const C = S.contract, q = C.c.orders.find((o) => o.id === it.order);
    C.got[it.order] = Math.min(q.need, C.got[it.order] + 1);
    const full = cDone(); if (full && !S.flare) S.flare = { st: 'ready' }; // 🎆 أخذت الشعلة الذهبية
    emit(['cpick', it.order, C.got[it.order], q.need, full]);
  }
  // ================================================================ 🎆 «الرجعة للسما»: شعلة ذهبية ← الجزيرة العايمة تجيك ← سلّة بحبل ذهبي ← ترجع فوك وتسلّم لأبو جاسم
  const FL = { SPEED_MIN: 8, SPEED_MAX: 40, ETA: 60, WAIT: 45, LOWER: 9, LIFT: 15, DESC: 2200 };
  function hoverYAt(x, z) { let m = G.SEA; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) m = Math.max(m, G.H(x + i * 42, z + j * 42)); return m + SKY.BOTTOM + 230; }
  function fireFlare() {
    const h = S.hero, F = S.flare; if (!F || F.st !== 'ready' || h.mode !== 'walk' || h.air) return false;
    const gy = G.H(h.x, h.z);
    Object.assign(F, { st: 'coming', x: h.x, z: h.z, gy, hoverY: hoverYAt(h.x, h.z), t: 0, by: 0 });
    const p = SKY.now(S.t); { const d0 = Math.hypot(p.x - F.x, p.z - F.z); F.v = clamp(d0 / FL.ETA, FL.SPEED_MIN, FL.SPEED_MAX) + 3; F.eta = Math.round(d0 / F.v + 12); } // سرعة ثابتة: توصل بحدود دقيقة
    emit(['flareFire', F.eta]); return true;
  }
  /** الجزيرة: إذا اكو شعلة تروح يمّها وتنزل؛ بعد ما تخلص ترجع لمسارها الهادي وترتفع */
  function stepSkyIsland(dt) {
    const L = SKY.live, F = S.flare, busy = F && (F.st === 'coming' || F.st === 'lower' || F.st === 'wait' || F.st === 'lift');
    if (!busy && !L.on) return;
    if (!L.on) { const p = SKY.pos(S.t); Object.assign(L, { on: true, x: p.x, z: p.z, y: p.y, vx: p.vx, vz: p.vz, vy: 0 }); }
    const home = busy ? null : SKY.pos(S.t), tx = busy ? F.x : home.x, tz = busy ? F.z : home.z;
    const dx = tx - L.x, dz = tz - L.z, d = Math.hypot(dx, dz) || 1e-6;
    const vmax = busy ? F.v || 20 : 14, v = Math.min(vmax, d * 0.5);
    const k = 1 - Math.exp(-dt * 1.2); L.vx += ((dx / d) * v - L.vx) * k; L.vz += ((dz / d) * v - L.vz) * k;
    L.x += L.vx * dt; L.z += L.vz * dt;
    const wy = busy ? (d < FL.DESC ? F.hoverY : SKY.Y) : SKY.Y, dy = wy - L.y;
    L.vy += (clamp(dy * 0.45, -50, 26) - L.vy) * (1 - Math.exp(-dt * 1.2)); L.y += L.vy * dt;
    if (!busy && d < 6 && Math.abs(dy) < 3) { L.on = false; } // رجعت لمسارها
  }
  function stepFlare(dt) {
    const F = S.flare, h = S.hero; if (!F) return; F.t += dt;
    const L = SKY.live, top = () => L.y - SKY.BOTTOM;
    if (F.st === 'coming') { if (L.on && Math.hypot(L.x - F.x, L.z - F.z) < 14 && Math.abs(L.y - F.hoverY) < 6) { F.st = 'lower'; F.t = 0; F.by = top(); emit('basketDown'); } return; }
    if (F.st === 'lower') { F.by = lerp(top(), F.gy, smooth(0, FL.LOWER, F.t)); if (F.t >= FL.LOWER) { F.st = 'wait'; F.t = 0; F.by = F.gy; emit('basketLand'); } return; }
    if (F.st === 'wait') { F.by = F.gy; // ✨ توگف بالشعاع = يسحبك (بلا زر) — إذا عقدك ناقص يرفضك
      if (h.mode === 'walk' && !S.match && Math.hypot(h.x - F.x, h.z - F.z) < 3.4 && Math.abs(h.y - F.gy) < 3) { if (cDone()) { boardBasket(); return; } if (!F.denyT || S.t - F.denyT > 5) { F.denyT = S.t; emit('ropeDeny'); } }
      if (F.t > FL.WAIT) { F.st = 'retract'; F.t = 0; emit('basketGone'); } return; }
    if (F.st === 'retract') { F.by = lerp(F.gy, top(), smooth(0, FL.LOWER, F.t)); if (F.t >= FL.LOWER) { F.st = cDone() ? 'ready' : null; if (!F.st) S.flare = null; } return; }
    if (F.st === 'lift') {
      { const H = Math.max(1, top() - F.gy), u = clamp((F.by - F.gy) / H, 0, 1), sp = FL.LIFT * 0.45 * (0.35 + 1.3 * Math.sin(Math.PI * Math.min(0.98, u + 0.04))); F.by = Math.min(top(), F.by + dt * sp); } // ✨ يبدي هادي، يسرع بالنص، يهدّي قبل الفتحة
      Object.assign(h, { x: F.x, z: F.z, y: F.by + 0.25 + Math.sin(F.t * 2.1) * 0.12, vx: 0, vy: 0, vz: 0, face: (h.face || 0) + dt * 0.55 });
      if (F.by >= top() - 0.5) { // ☁️ وصلت فوك: فتحة بنص الجزيرة، وأبو جاسم يستلم
        F.st = 'done'; enterSky(); const C = S.contract; C.delivered = true; if (S.track && S.track.startsWith('c:')) S.track = null;
        const tot = Math.round(C.pay.total * 1.5); emit(['contract', tot, C.pay.base, C.pay.bonus + (tot - C.pay.total), 'sky']); S.flare = null;
      }
    }
  }
  /** تركب السلّة: بس إذا عقدك كامل (وإلا الحبل يطردك) */
  function boardBasket() {
    const F = S.flare, h = S.hero; if (!F || F.st !== 'wait') return false;
    if (!cDone()) { emit('ropeDeny'); return false; }
    F.st = 'lift'; F.t = 0; h.mode = 'basket'; h.air = true; h.vx = h.vz = h.vy = 0; h.speed = 0; S.chan = null; emit('basketUp'); return true;
  }
  function contractTarget() {
    const C = S.contract, h = S.hero; if (!C || C.delivered) return null;
    if (cDone()) return { x: M.x, z: M.z, icon: '📦' };
    const id = S.track && S.track.startsWith('c:') ? S.track.slice(2) : null, q = id && C.c.orders.find((o) => o.id === id && C.got[o.id] < o.need);
    if (!q) return null; const o = ORD[q.id];
    // البوصلة تدلّ على المنطقة بس (مو الغرض نفسه): البحث عليك 🔎 — ولمن تقرب 60 م تلمع
    let best = null, bd = 1e9; for (const it of C.items) if (it.order === q.id && !it.taken) { const d = Math.hypot(it.x - h.x, it.z - h.z); if (d < bd) { bd = d; best = it; } }
    if (best && bd < 60) return { x: best.x, z: best.z, icon: o.icon, item: true };
    const z = G.I.zones.find((zz) => zz.id === (best ? (G.I.zones.find((zz) => zz.id !== 'mount' && zz.id !== 'shoulder' && Math.hypot(best.x - zz.x, best.z - zz.z) < zz.r) || {}).id || o.zones[0] : o.zones[0]));
    return { x: z.x, z: z.z, icon: o.icon, zone: true };
  }
  function trackTarget() {
    if (S.match && S.match.X) { const X = S.match.X; if (X.basket && (X.basket.st !== 'retract')) return { x: X.basket.x, z: X.basket.z, icon: '✨' }; if (S.match.playerTeamReady() && X.dock) return { x: M.x, z: M.z, icon: '⛰️' }; }
    if (S.track && S.track.startsWith('c:') || (cDone() && !(S.vq.caught && !S.vq.delivered))) { const ct = contractTarget(); if (ct) return ct; }
    const h = S.hero, vq = S.vq;
    if (vq.caught && !vq.delivered) return { x: M.x, z: M.z, icon: '🏔️' };
    const t = tracked(); if (!t) return null;
    const d = t.def;
    if (have(t) >= d.need || (t.id === 'fish' && !S.tools.rod)) return { x: M.x, z: M.z, icon: '🏔️' };
    let best = null, bd = 1e9; for (const it of S.items) if (it.task === t.id && !it.taken) { const dd = Math.hypot(it.x - h.x, it.z - h.z); if (dd < bd) { bd = dd; best = it; } }
    if (best && bd < 600) return { x: best.x, z: best.z, icon: d.icon, item: true };
    return { x: d.at.x, z: d.at.z, icon: d.icon };
  }

  // ---------------------------------------------------------------- خطوة وحدة
  function step(dt, cmd) { // الأحداث من الضغطات (interact) تطلع ويّا أول خطوة بعدها
    if (!(dt > 0)) return []; // فريم بلا وقت: ما نقسم على صفر
    S.t += dt;
    const h = S.hero; if (!h) return [];
    stepHero(h, cmd || {}, dt);
    if (h.mode !== 'drive' && h.mode !== 'getin' && h.mode !== 'getout') for (const e of VEH.step(dt, {})) if (e[0] === 'carFlip') emit(e); // البكي واكف (أو يتدحرج وحده)
    stepChan(dt); if (!S.match) { stepFlare(dt); stepSkyIsland(dt); }
    updateSummit(dt);
    if (!S.summit && !S.carry) S.wind = Math.max(0, S.wind - dt * 0.35);
    updateBeasts(dt);
    gz.state = 'gone'; // 🚫 مهمة الغزال انشالت
    updateValleyQuest(dt);
    if (S.drop) S.drop.t += dt;
    if (S.focus) { S.focus.t -= dt; if (S.focus.t <= 0) S.focus = null; }
    const out = ev.slice(); ev.length = 0; return out;
  }
  S.tools = {}; S.fish = 0; S.tasks = []; S.items = [];
  const setTrack = (id) => { S.track = id; };
  /** ⚔️ الجولة: تركب أي بكب من بكبات الجولة (السيارة الفيزيائية تنتقل لمكانه) */
  function useCarAt(x, z, yaw, kind = 'buggy') { VEH.setKind(kind); car.hidden = false; VEH.place(x, z, yaw); car.sleep = false; car.home = { x, z, yaw }; const h = S.hero; if (h.mode === 'walk' && !h.air) return startEnter(h); return false; }
  /** 🔥 السيارة انفجرت: تختفي (الحطام يرسمه السباق) لحد ما تركب غيرها */
  function hideCar() { car.hidden = true; Object.assign(car, { driven: false, engine: false, vx: 0, vz: 0, vf: 0 }); }
  // ================================================================ 🛶 المشحوف والزورق: بالماي بس (المشحوف هادئ ويعبر القصب، والزورق سريع وصوته عالي)
  const BOATS = { mash: { vmax: 4.6, acc: 1.6, turn: 1.1, reed: 1, back: 1.2 }, boat: { vmax: 17, acc: 4.2, turn: 0.75, reed: 0.42, back: 3 } };
  const deepAt = (x, z, need = 0.45) => { const g = G.H(x, z), w = G.water(x, z, g + 0.05); return w && (w.kind === 'sea' || w.kind === 'lake' || w.kind === 'marsh' || w.kind === 'river') && w.level - g > need ? w : null; };
  function useBoat(b) {
    const h = S.hero; if (h.mode !== 'walk') return false; const w = deepAt(b.x, b.z, 0.2), lv = w ? w.level : b.y != null ? b.y : G.SEA;
    S.boat = { x: b.x, z: b.z, yaw: b.yaw, v: 0, kind: b.kind, y: lv, rock: 0, steer: 0, thr: 0 };
    Object.assign(h, { mode: 'boat', vx: 0, vz: 0, vy: 0, air: false, pose: 'stand', lean: 0, swim: false, bh: 1.7 }); emit(['boatIn', b.kind]); return true;
  }
  function leaveBoat(sink = false) {
    const B = S.boat, h = S.hero; if (!B) return false; let best = null;
    for (const r of [2.0, 3.2, 4.6, 6.5]) { for (let a = 0; a < 6.28 && !best; a += 0.35) { const x = B.x + Math.cos(B.yaw + a) * r, z = B.z + Math.sin(B.yaw + a) * r, g = G.H(x, z); if (!G.water(x, z, g + 0.05) && g > G.SEA + 0.15 && g - B.y < 1.6) best = { x, z, y: g }; } if (best) break; }
    if (!best) best = { x: B.x - Math.sin(B.yaw) * 1.5, z: B.z + Math.cos(B.yaw) * 1.5, y: B.y - 0.9 }; // بالماي الغميج: تنزل تسبح
    Object.assign(h, { mode: 'walk', x: best.x, z: best.z, y: best.y, vx: 0, vz: 0, vy: 0, air: false, speed: 0 }); S.boat = null; emit(['boatOut', sink ? 1 : 0]); return true;
  }
  function stepBoat(h, c, dt) {
    const B = S.boat; if (!B) { h.mode = 'walk'; return; } const K = BOATS[B.kind] || BOATS.mash;
    const raw = c.kx != null ? { x: c.kx, y: c.ky } : { x: c.jx || 0, y: c.jy || 0 }, thr = clamp(raw.y * 1.25, -1, 1), st = clamp(raw.x * 1.3, -1, 1);
    B.thr = thr; B.steer = damp(B.steer, st, 6, dt);
    const reed = G.reedK ? G.reedK(B.x, B.z) : 0, vmax = K.vmax * (reed > 0.4 ? K.reed : 1);
    const want = thr >= 0 ? thr * vmax : thr * K.back; B.v += clamp(want - B.v, -K.acc * 1.6 * dt, K.acc * dt); if (Math.abs(thr) < 0.05) B.v *= Math.pow(0.55, dt);
    B.yaw += B.steer * K.turn * clamp(Math.abs(B.v) / 3 + 0.25, 0, 1.2) * Math.sign(B.v || 1) * dt;
    const nx = B.x + Math.cos(B.yaw) * B.v * dt, nz = B.z + Math.sin(B.yaw) * B.v * dt, bow = deepAt(nx + Math.cos(B.yaw) * 2 * Math.sign(B.v || 1), nz + Math.sin(B.yaw) * 2 * Math.sign(B.v || 1), 0.35);
    if (bow) { B.x = nx; B.z = nz; B.y = damp(B.y, bow.level, 4, dt); } else { if (Math.abs(B.v) > 3) emit(['boatBump', Math.abs(B.v)]); B.v = -B.v * 0.2; } // وصل للجرف/الگاع
    B.rock = Math.sin(S.t * 1.7) * 0.03 + clamp(B.v / 17, -1, 1) * 0.06;
    const seat = B.kind === 'boat' ? -1.6 : -1.5; h.x = B.x + Math.cos(B.yaw) * seat; h.z = B.z + Math.sin(B.yaw) * seat; h.y = B.y + 0.05; if (!S.armed) h.face = B.yaw; h.speed = Math.abs(B.v); h.vx = Math.cos(B.yaw) * B.v; h.vz = Math.sin(B.yaw) * B.v; h.drive = 1;
    pickItems(B.x, B.z, B.y, 2.6);
  }
  function parkCar(x, z, yaw) { VEH.place(x, z, yaw); Object.assign(car, { driven: false, engine: false, door: 0 }); }
  /** ⚔️ ينزّل البطل من البكي فوراً (وگعة بالجولة، أو دخل حرس الشعاع بالسيارة) — البكي يبقى بمكانه */
  function kickOut() {
    const h = S.hero; if (!h || (h.mode !== 'drive' && h.mode !== 'getin' && h.mode !== 'getout')) return false;
    car.driven = false; car.engine = false; const d = doorWorld();
    Object.assign(h, { mode: 'walk', x: d.x, z: d.z, y: G.H(d.x, d.z), vx: 0, vz: 0, vy: 0, air: false, drive: 0, speed: 0 }); emit('carDoor'); emit('carOff'); return true;
  }
  return { S, ents, beasts, gz, merchant, enterSky, forceJump, useCarAt, parkCar, kickOut, hideCar, useBoat, leaveBoat, VEH, climbPalm, palmDrop, rideCable, car, loadContract, contractTarget, cDone, fireFlare, boardBasket, placeCar: (x, z, yaw) => { VEH.place(x, z, yaw); car.sleep = false; }, step, enter, interact, nearInteract, skipWait, objective, trackTarget, setTrack, setTools, have, snapshot, restore, respawn: () => { if (S.hero && S.hero.mode === 'walk') respawn(S.hero, 'menu'); }, hurt: (d) => hurt(S.hero, d, 'test') };
}
