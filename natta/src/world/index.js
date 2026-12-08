// 🌍 نطّة — العالم المفتوح: جغرافيا + محاكاة + رسم بنظام واحد.
// الإدخال (جويستك نسبةً للكاميرا) يتحول هنا لأمر بالعالم (اتجاه + نطة)، نفس الشكل اللي راح يوصل للسيرفر بالأونلاين.
import { buildGeo, NATTA_MAP } from './geo.js';
import { createSim } from './sim.js';
import { createView } from './view.js';
import { createMatch } from './match.js';
import { clamp } from '../lib3d.js';
import { GUNS, SCOPES } from './combat.js';

export function createWorld(canvas, cfg = {}) {
  const t0 = performance.now();
  const G = buildGeo(cfg.map || NATTA_MAP);
  const tGeo = performance.now() - t0;
  const sim = createSim(G);
  const match = createMatch(G, sim); // ⚔️ سباق أبو جاسم
  const view = createView({ renderer: cfg.renderer, sign: cfg.sign }, G, sim);
  const S = sim.S, cam = view.cam;
  const buildMs = Math.round(performance.now() - t0);
  function enter(sk, opts = {}) {
    view.setHero(sk);
    const info = sim.enter(sk.id, opts);
    cam.yaw = S.hero.face; cam.pitch = 0.26; cam.init = false;
    view.IV.warm(S.hero.x, S.hero.z, S.hero.y + 3);
    return info;
  }
  let mAcc = 0;
  const AA = { t: 0, q: null, ang: 9, los: false };
  /** 🔫 حالة السلاح بالجولة: مسلّح؟ منظار؟ والسرعة (العلاج والسحب والمنظار يبطّئون، والطاقة فوك 60 تسرّع شوية) */
  function combatState(inp) {
    const X = S.match && match.X, p = X && X.P[0], h = S.hero;
    const armed = !!(p && p.guns && !X.over && ((h.mode === 'walk' && !h.swim) || h.mode === 'ride') && p.mode !== 'down' && p.mode !== 'out' && p.mode !== 'won');
    S.armed = armed; S.ads = armed && !!inp.ads; if (armed) S.aimYaw = cam.yaw;
    let k = 1; if (p) { if (p.healing) k *= 0.55; if (p.drag >= 0) k *= 0.5; if (S.ads) k *= 0.6; if (p.en > 60) k *= 1.06; } S.spdK = k;
    return armed ? p : null;
  }
  /** 🎯 مساعدة التصويب (الدراسة): الكاميرا تبطئ لمن يمر المؤشر على عدو، وسحب خفيف ضمن 3° لحد 150 م — بالقناص بعد 200 م ماكو */
  function aimAssist(p, inp, dt) {
    const X = match.X; if (!X || inp.noAssist) return 1; const W = GUNS[p.guns[p.cur].id], ray = view.aimRay(), o = ray.o, d = ray.d;
    AA.t -= dt; if (AA.t <= 0) { AA.t = 0.12; AA.q = null; AA.ang = 9; let best = 0.07;
      for (const q of X.P) { if (q.team === p.team || !(q.mode === 'walk' || q.mode === 'down' || q.mode === 'drive' || q.mode === 'ride')) continue; const dist = Math.hypot(q.x - p.x, q.z - p.z); if (dist > ((W.cls === 'sr' || W.cls === 'dmr' ? 200 : W.cls === 'sg' ? 45 : 150)) || dist < 1.5) continue;
        const cy = q.y + (q.mode === 'down' || q.pose === 'prone' ? 0.25 : q.pose === 'crouch' ? 0.8 : 1.15), vx = q.x - o[0], vy = cy - o[1], vz = q.z - o[2], L = Math.hypot(vx, vy, vz), dot = (vx * d[0] + vy * d[1] + vz * d[2]) / L; if (dot < 0.99) continue;
        const ang = Math.acos(Math.min(1, dot)); if (ang < best) { best = ang; AA.q = q; AA.ang = ang; AA.cy = cy; } }
      AA.los = AA.q ? match.losFast(o[0], o[1], o[2], AA.q.x, AA.cy, AA.q.z) : false; }
    const q = AA.q; if (!q || !AA.los) return 1;
    { /* كل فريم: الهدف المحفوظ لازم يبقى ضمن مدى سلاحك الحالي وقريب من المؤشر (ما نسحب لهدف قديم بعد ما تبدّل أو يتحرك) */ const dist = Math.hypot(q.x - p.x, q.z - p.z); if (dist > ((W.cls === 'sr' || W.cls === 'dmr' ? 200 : W.cls === 'sg' ? 45 : 150)) || !(q.mode === 'walk' || q.mode === 'down' || q.mode === 'drive' || q.mode === 'ride')) { AA.q = null; return 1; }
      AA.cy = q.y + (q.mode === 'down' || q.pose === 'prone' ? 0.25 : q.pose === 'crouch' ? 0.8 : 1.15); const vx = q.x - o[0], vy = AA.cy - o[1], vz = q.z - o[2], L = Math.hypot(vx, vy, vz) || 1; AA.ang = Math.acos(Math.min(1, (vx * d[0] + vy * d[1] + vz * d[2]) / L)); }
    if (AA.ang > 0.0524) return 1;
    // سحب خفيف باتجاه مركز جسمه
    const vx = q.x - o[0], vy = AA.cy - o[1], vz = q.z - o[2], wantYaw = Math.atan2(vz, vx), wantPitch = -Math.atan2(vy, Math.hypot(vx, vz)), pull = 0.9 * (1 - AA.ang / 0.0524) * dt;
    const dy = Math.atan2(Math.sin(wantYaw - cam.yaw), Math.cos(wantYaw - cam.yaw)); cam.yaw += clamp(dy, -pull, pull); cam.pitch += clamp(wantPitch - cam.pitch, -pull, pull);
    return 0.55; // تبطئ
  }
  /** الرمي التلقائي (اختياري): بس لمن المؤشر على عدو ضمن مدى السلاح (وما يشتغل بالقناص) */
  const AUT = { t: -9, v: false };
  function autoTarget() { if (S.t - AUT.t < 0.1) return AUT.v; AUT.t = S.t; AUT.v = false; const X = match.X, p = X && X.P[0]; if (!p) return false; const W = GUNS[p.guns[p.cur].id]; if (W.cls === 'sr') return false; const ray = view.aimRay(), A = match.aimAt(ray.o, ray.d, W.max); return (AUT.v = !!(A && A.q && A.q.team !== p.team && A.q.mode !== "out")); }
  function step(dt, inp = {}) {
    const armedP = combatState(inp), slot = armedP && armedP.guns[armedP.cur], sc = S.ads && slot ? SCOPES[slot.scope] || SCOPES['1x'] : null;
    if (sc) { const k = sc.sens / Math.max(1, sc.z * 0.55); inp = { ...inp, dyaw: (inp.dyaw || 0) * k, dpitch: (inp.dpitch || 0) * k }; } // 🔭 كل منظار بحساسيته
    if (armedP) { const slow = aimAssist(armedP, inp, dt); if (slow < 1) inp = { ...inp, dyaw: (inp.dyaw || 0) * slow, dpitch: (inp.dpitch || 0) * slow }; }
    if (S.scope) { cam.scopeYaw = clamp(cam.scopeYaw + (inp.dyaw || 0) * 0.35, -0.9, 0.9); cam.scopePitch = clamp(cam.scopePitch + (inp.dpitch || 0) * -0.3, -0.75, 0.2); }
    else { cam.yaw += inp.dyaw || 0; cam.pitch = clamp(cam.pitch + (inp.dpitch || 0), -1.0, 1.15); if (inp.dyaw) cam.dragT = 1.6; } // تكدر ترفع راسك وتباوع للسما (الكاميرا تنزل وتقرب وراك)؛ بالسيارة الكاميرا ترجع وراك بعد ثانية ونص
    const jx = inp.jx || 0, jy = inp.jy || 0, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    const cmd = { mx: cy * jy - sy * jx, mz: sy * jy + cy * jx, cp: cam.pitch, mag: inp.mag || 0, jump: !!inp.jump, sneak: !!inp.sneak, pose: inp.pose || 'stand', lean: inp.lean || 0, jx, jy, kx: inp.kx, ky: inp.ky, hand: !!inp.hand, brake: !!inp.brake }; // jx/jy الخام للسواقة
    if (inp.dyaw || inp.dpitch || inp.mag || inp.jump || inp.sneak || inp.hand || inp.kx || inp.ky) S.inputT = S.t; // (9) اللاعب حاضر: يلمس الشاشة حتى لو واكف بمكانه
    const ev = sim.step(dt, cmd);
    if (S.match) { const ar = view.aimRay(); match.setAim(ar.o, ar.d); match.autoFire(!!inp.autoFire && S.armed && autoTarget());
      mAcc += dt; if (mAcc >= 1 / 30 - 1e-6) { const md = Math.min(mAcc, 0.1); mAcc = 0; for (const e of match.step(md)) ev.push(e); } else match.sync(); } // ⚡ السباق (100 لاعب) بـ30 مرة/ث بالكثير (مكانك يتحدّث كل خطوة)
    for (const e of ev) if (Array.isArray(e) && e[0] === 'mFire' && e[1] === 0) { const W = GUNS[e[2]], p = match.X.P[0], k = (S.ads ? 0.62 : 1) * (p.pose === 'crouch' ? 0.82 : p.pose === 'prone' ? 0.65 : 1); cam.pitch = clamp(cam.pitch - W.rec * k, -1.0, 1.15); cam.yaw += (Math.random() - 0.5) * 2 * W.recY * k; } // 🔙 الارتداد
    for (const e of ev) if (Array.isArray(e) && e[0] === 'respawn') { cam.yaw = S.hero.face; cam.init = false; view.IV.warm(S.hero.x, S.hero.z, S.hero.y + 3); }
    return ev;
  }
  function interact(id) {
    S.inputT = S.t;
    if (id === 'scope') { sim.interact('scope'); cam.scopeYaw = 0.0; cam.scopePitch = -0.2; return S.scope; } // التلسكوب يباوع على خليج الفجر
    if (id === 'tea') { sim.interact('tea'); view.pourTea(); return true; }
    if (id === 'chat') { view.talkNpc('tea'); return true; }
    if (id === 'bell') { view.ringBell(); return true; }
    return sim.interact(id);
  }
  const threats = () => sim.beasts.filter((b) => b.state === 'chase' || b.state === 'charge' || b.state === 'notice').map((b) => ({ kind: b.kind, x: b.x, y: b.y, z: b.z, state: b.state }));
  return {
    G, sim, view, S, cam, enter, step, interact, threats, match,
    render: view.render, setSize: view.setSize, project: view.project, heading: view.heading,
    nearInteract: sim.nearInteract, skipWait: sim.skipWait, objective: sim.objective, trackTarget: sim.trackTarget, setTrack: sim.setTrack, have: sim.have, snapshot: sim.snapshot, restore: (sn) => { const ok = sim.restore(sn); if (ok) { const h = sim.S.hero; view.IV.warm(h.x, h.z, h.y + 3); view.cam.init = false; view.cam.yaw = h.face; } return ok; }, respawn: sim.respawn, setTools: sim.setTools,
    mapShot: view.mapShot, portrait: view.portrait, ground: G.H,
    warm: (x, z, y) => view.IV.warm(x, z, y), info: { HALF: G.HALF, M: G.M, V: G.V, I: G.I, SEA: G.SEA, rest: G.restPoints, buildMs, geoMs: Math.round(tGeo) },
    renderer: view.renderer, scene: view.scene, camera: view.camera, U: view.U, get pr() { return view.pr; },
  };
}
