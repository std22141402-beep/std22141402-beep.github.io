// 🔒 فحص سد الثغرات (الدراسة: قسم «الثغرات») — كل ثغرة إلها فحص يثبت إنها انسدّت
// التشغيل: node natta/tests/loopholes.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = '/tmp/natta-loop';
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push('console: ' + m.text()); });
await page.addInitScript(() => { window.__noSky = true;  window.__r3dPR = 1; window.__seed = 7; if (!localStorage.getItem('natta.v1')) localStorage.setItem('natta.v1', JSON.stringify({ tut: true, coins: 40, best: 3000, games: 9 })); });

let fails = 0;
let errSeen = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; if (errors.length > errSeen) { console.log('    ⚠️ خطأ بالصفحة بهالخطوة: ' + errors.slice(errSeen, errSeen + 2).join(' | ').slice(0, 300)); errSeen = errors.length; } };
const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png` });
const wait = (ms) => page.waitForTimeout(ms);
const G = (fn, a) => page.evaluate(fn, a);
const until = async (fn, ms = 20000, a) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await G(fn, a)) return true; await wait(60); } return false; };
// المتصفح الوهمي يرسم بالمعالج (~2 لقطة بالثانية)، فنسرّع وقت اللعبة بالخطوات اللي تعتمد على الوقت
const fast = (k) => G((k) => { window.__timeScale = k; }, k);
const H = () => G(() => { const h = window.__natta.WD.S.hero; return { x: h.x, y: h.y, z: h.z, hp: h.hp, air: h.air, mode: h.mode }; });
const put = (x, z, extra = {}) => G(([x, z, extra]) => { const W = window.__natta.WD, h = W.S.hero; Object.assign(h, { x, z, y: W.G.H(x, z), air: false, vx: 0, vz: 0, vy: 0, stun: 0, mode: 'walk', surf: null }, extra); W.cam.init = false; }, [x, z, extra]);

await page.goto(`http://localhost:${server.address().port}/natta/`);
await wait(500);
ok(await until(() => window.__natta.r3State === 'ready', 30000), 'ملف العالم نزل');
await page.tap('#lbMode [data-v="squad"]', { force: true }); await wait(150);
await G(() => { window.__mseed = 4242; });
await page.tap('#lbStart', { force: true });
ok(await until(() => window.__natta.state === 'world' && window.__natta.WD.S.match, 60000), 'السباق بدا');
await fast(1e-6);
// الكل ينزل (3 دقايق لعب) حتى نشتغل على أرض
await G(() => { const W = window.__natta.WD; for (let n = 0; n < 30 * 200; n++) W.step(1 / 30, {}); });

// أدوات بالصفحة
await G(() => {
  const W = window.__natta.WD, X = W.match.X, G0 = W.G;
  const L = window.__lh = {};
  L.flat = (x0, z0) => { for (let k = 0; k < 4000; k++) { const a = k * 2.399, r = 5 + k * 0.6, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, y = G0.H(x, z); if (y - G0.SEA < 1 || G0.water(x, z, y + 0.05) || G0.slope(x, z) > 0.12 || G0.I.reserved(x, z)) continue; const [cx, cz] = G0.collide(x, z, 4); if (Math.hypot(cx - x, cz - z) > 0.01) continue; let ok = true; for (let j = 0; j < 8; j++) { const b = j * Math.PI / 4; if (Math.abs(G0.H(x + Math.cos(b) * 12, z + Math.sin(b) * 12) - y) > 1) ok = false; } if (ok) return { x, z }; } return null; };
  L.full = (p) => { p.bag = {}; for (const q of X.c.orders) p.bag[q.id] = q.need; };
  L.gy = (x, z) => { const cel = G0.cellarAt(x, z, null); return cel && !cel.hatch ? cel.st.y : G0.H(x, z); }; // (فوك السرداب: أرضية الغرفة)
  L.place = (p, x, z) => { p.x = x; p.z = z; p.y = L.gy(x, z); p.mode = 'walk'; if (p.ai) { p.ai.wp = null; p.ai.goal = 'hold'; p.ai.think = 999; } };
  L.steps = (n, dt = 1 / 30) => { const ev = []; for (let k = 0; k < n; k++) for (const e of W.step(dt, {})) ev.push(e); return ev; };
  L.me = (x, z, face = 0) => { const h = W.S.hero, me = X.P[0], y = L.gy(x, z); Object.assign(h, { mode: 'walk', x, z, y: y + 0.05, air: false, vx: 0, vz: 0, vy: 0, face, speed: 0 }); Object.assign(me, { mode: 'walk', x, z, y: y + 0.05, face, landT: 0, cd: 0, speed: 0 }); };
  L.basket = (st, x, z, team, extra = {}) => { const gy = G0.H(x, z), SKY = G0.SKY, hoverY = gy + SKY.BOTTOM + 60; X.basket = Object.assign({ st, x, z, gy, hoverY, by: gy, t: 1, team, riders: [], v: 20 }, extra); Object.assign(SKY.live, { on: true, x, z, y: hoverY, vx: 0, vz: 0, vy: 0 }); return X.basket; };
  L.reset = () => { X.basket = null; X.flares = []; for (const T of X.teams) { T.flare = null; T.flareCD = 0; } for (const p of X.P) { p.rider = false; if (p.mode === 'rope') p.mode = 'walk'; } };
});

// (1) السايق ينضرب إذا السيارة واكفة، وينزل بالوگعة
const r1 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, h = W.S.hero, me = X.P[0];
  const sp = L.flat(X.cars[3].x, X.cars[3].z); const c = X.cars[3]; Object.assign(c, { x: sp.x, z: sp.z, y: W.G.H(sp.x, sp.z), v: 0, driver: -1, yaw: 0 });
  const foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk'); foe.mode = 'drive'; foe.car = c.i; c.driver = foe.i; foe.x = c.x; foe.z = c.z; foe.y = c.y + 0.6; foe.knocks = 0; foe.hp = 100; foe.ai.think = 999; foe.ai.drive = { wp: null, stuck: 0 };
  L.me(c.x - 1.6, c.z, 0); foe.landT = 0;
  c.v = 9; let fast = 0; for (let k = 0; k < 4; k++) { L.me(c.x - 1.6, c.z, 0); W.match.attack(); if (foe.hp < 100) fast++; }
  c.v = 0; let hits = 0; for (let k = 0; k < 12 && foe.mode === 'drive'; k++) { L.me(c.x - 1.6, c.z, 0); foe.x = c.x; foe.z = c.z; if (W.match.attack()) hits++; foe.hitT = 0; }
  return { fast, hits, mode: foe.mode, driver: c.driver };
});
ok(r1.fast === 0 && r1.hits >= 1 && r1.mode === 'down' && r1.driver === -1, `(1) السايق: ما ينضرب والسيارة ماشية، وينضرب لمن توگف (${r1.hits} ضربات) ويطيح منها`);

// (2) الجزيرة ما تنحجز أكثر من دقيقة، والشعلة الفاشلة تنتظر 90 ث
const r2 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, M = W.match; L.reset();
  X.t = Math.max(X.t, 1000); const T = X.teams[0], sp = L.flat(X.P[5].x, X.P[5].z);
  for (const i of T.members) X.P[i].bag = {}; L.full(X.P[0]); L.me(sp.x + 40, sp.z); // الفريق كامل (والحامل بعيد شوية، ما يركب)
  const far = X.P[T.members[1]]; far.bag = { [X.c.orders[0].id]: 1 }; L.place(far, sp.x + 900, sp.z); far.mode = 'walk'; // زميل بالطريق (en route)
  L.basket('wait', sp.x, sp.z, 0, { t: 0 }); T.flare = { team: 0, x: sp.x, z: sp.z, t: X.t };
  const t0 = X.t; let gone = null; for (let k = 0; k < 30 * 130 && gone == null; k++) { far.x = sp.x + 900; L.me(sp.x + 40, sp.z); for (const e of W.step(1 / 30, {})) if (e[0] === 'mBasketGone' || e[0] === 'mFlareLost') gone = X.t - t0; if (!X.basket || X.basket.st === 'retract') gone = gone ?? X.t - t0; }
  const cd = (T.flareCD || 0) - X.t;
  L.me(sp.x, sp.z); T.flare = null; X.basket = null;
  const ev = []; ev.push(...(M.fire() ? ['fired'] : [])); ev.push(...L.steps(1).map((e) => e[0]));
  return { gone, cd: Math.round(cd), refused: !ev.includes('fired') && ev.includes('mFlareCD') };
});
ok(r2.gone != null && r2.gone <= 62 && r2.cd >= 85 && r2.refused, `(2) الجزيرة تركت الشعلة بعد ${r2.gone && r2.gone.toFixed(0)} ث (حد 60)، والفريق ينتظر ${r2.cd} ث قبل شعلة ثانية`);

// (3) الأول بالشعلة هو الأول بالدور (مو الأقرب)
const r3 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, SKY = W.G.SKY; L.reset();
  const live = SKY.live; const a = L.flat(live.x + 2500, live.z), b = L.flat(live.x + 300, live.z) || L.flat(live.x, live.z + 300);
  X.flares = [{ team: 3, x: b.x, z: b.z, gy: W.G.H(b.x, b.z), t: X.t }, { team: 2, x: a.x, z: a.z, gy: W.G.H(a.x, a.z), t: X.t - 30 }]; X.teams[2].flare = X.flares[1]; X.teams[3].flare = X.flares[0];
  L.steps(2); return { team: X.basket && X.basket.team };
});
ok(r3.team === 2, `(3) الجزيرة راحت لأول شعلة انطلقت (الفريق ${r3.team})، مو الأقرب`);

// (4) الشعلة بالماي تنرفض، ويم الجرف تنتقل لأرض مستوية
const r4 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, M = W.match, G0 = W.G, h = W.S.hero, me = X.P[0]; L.reset(); X.t = Math.max(X.t, 1000);
  let sea = null; for (let k = 0; k < 400 && !sea; k++) { const a = k * 0.7, r = G0.HALF * 0.97, x = Math.cos(a) * r, z = Math.sin(a) * r, y = G0.H(x, z); if (y < G0.SEA - 3) sea = { x, z }; }
  L.full(me); me.lastAct = X.t; L.me(sea.x, sea.z); h.y = G0.SEA; me.y = G0.SEA;
  const ev = L.steps(1).map((e) => e[0]); L.me(sea.x, sea.z); h.y = G0.SEA; me.y = G0.SEA; const why = { mode: me.mode, comp: M.teamComplete(0), dock: X.dock, cd: X.teams[0].flareCD, t: Math.round(X.t), won: X.teams[0].won }; const okSea = !M.fire() && !X.teams[0].flare;
  const ev2 = L.steps(1).map((e) => e[0]);
  // جرف: نقطة ميلها عالي على الجبل
  let cliff = null; for (let k = 0; k < 3000 && !cliff; k++) { const a = k * 2.399, r = 300 + (k % 900), x = G0.M.x + Math.cos(a) * r, z = G0.M.z + Math.sin(a) * r; if (G0.slope(x, z) > 1.2) cliff = { x, z }; }
  L.me(cliff.x, cliff.z); X.teams[0].flareCD = 0;
  const fired = M.fire(); const f = X.teams[0].flare;
  const flat = f ? G0.slope(f.x, f.z) : null, moved = f ? Math.hypot(f.x - cliff.x, f.z - cliff.z) : null;
  X.teams[0].flare = null; X.flares = [];
  return { why, okSea, bad: ev2.includes('mFlareBad') || ev.includes('mFlareBad'), fired, flat, moved, cliffSl: G0.slope(cliff.x, cliff.z) };
});
ok(r4.okSea && r4.bad, '(4) الشعلة بالماي تنرفض ' + (r4.okSea && r4.bad ? '' : JSON.stringify(r4)));
ok(!r4.fired || (r4.flat < 0.5 && r4.moved <= 31), `(4) يم الجرف (ميل ${r4.cliffSl.toFixed(1)}): ${r4.fired ? `الشعلة انتقلت ${r4.moved.toFixed(0)} م لأرض ميلها ${r4.flat.toFixed(2)}` : 'ماكو أرض مستوية قريبة فانرفضت'}`);

// (5) ريح الشعاع: ماكو نزول ضمن 300 م من شعاع شغّال
const r5 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh; L.reset();
  const sp = L.flat(0, 1200) || L.flat(1200, 0); L.basket('wait', sp.x, sp.z, 9); X.teams[9].flare = { x: sp.x, z: sp.z, t: X.t };
  const b = X.P.find((p) => p.bot && p.team !== 9 && p.mode === 'walk'); b.mode = 'glide'; b.x = sp.x + 60; b.z = sp.z; b.y = W.G.H(sp.x, sp.z) + 150; b.vx = b.vz = 0; b.vy = -3; b.ai.land = { x: sp.x + 20, z: sp.z };
  let land = null; for (let k = 0; k < 30 * 80 && b.mode === 'glide'; k++) { X.basket.t = 1; X.basket.st = 'wait'; W.step(1 / 30, {}); } land = Math.hypot(b.x - sp.x, b.z - sp.z);
  X.basket = null; X.teams[9].flare = null; return { land, mode: b.mode };
});
ok(r5.land >= 295, `(5) الآلي اللي نازل يم الشعاع نزل على بعد ${r5.land.toFixed(0)} م (حد 300)`);

// (6) الحرس يطلّع اللي عقده ناقص بعد 5 ث
const r6 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh; L.reset();
  const sp = L.flat(-1200, 300) || L.flat(300, -1200); L.basket('wait', sp.x, sp.z, 11); X.teams[11].flare = { x: sp.x, z: sp.z, t: X.t };
  const foe = X.P.find((p) => p.bot && p.team !== 11 && p.team !== 0 && p.mode === 'walk' && !X.teams[p.team].won); for (const i of X.teams[foe.team].members) X.P[i].bag = {}; L.place(foe, sp.x + 4, sp.z); foe.rootT = 99;
  const d0 = Math.hypot(foe.x - sp.x, foe.z - sp.z); let d3 = null; for (let k = 0; k < 30 * 7; k++) { X.basket.t = 1; foe.x = foe.x; W.step(1 / 30, {}); if (k === 30 * 3) d3 = Math.hypot(foe.x - sp.x, foe.z - sp.z); }
  const d7 = Math.hypot(foe.x - sp.x, foe.z - sp.z), dbg = { st: X.basket && X.basket.st, comp: W.match.teamComplete(foe.team), mode: foe.mode, g: foe.guardT, dy: foe.y - X.basket.gy }; foe.rootT = 0; X.basket = null; X.teams[11].flare = null; return { d0, d3, d7, dbg };
});
ok(r6.d3 < 9 && r6.d7 >= 9, `(6) العدو الناقص يم الشعاع: بعد 3 ث بعده ${r6.d3.toFixed(1)} م، وبعد 7 ث انطرد لـ ${r6.d7.toFixed(1)} م ${r6.d7 < 9 ? JSON.stringify(r6.dbg) : ''}`);

// (8) الرجعة تطول ويّا كل طردة، وبعد الدقيقة 30 ماكو رجعة
const r8b = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, h = W.S.hero, me = X.P[0]; L.reset();
  const foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk' && !X.teams[p.team].won); foe.landT = 0; foe.rootT = 99;
  const res = [];
  const sp = L.flat(h.x, h.z);
  const outOnce = () => { foe.mode = 'walk'; foe.hp = 100; L.place(foe, sp.x + 1.2, sp.z); foe.rootT = 99; foe.landT = 0; W.match.test.eliminate(foe, me); res.push(foe.mode === 'out' ? (isFinite(foe.outT) ? foe.outT : null) : 'no:' + foe.mode); };
  X.t = 1200; foe.outs = 0; foe.outStep = 0; foe.lastOut = -999; outOnce(); outOnce(); X.t = 1500; outOnce(); X.t = 1810; outOnce();
  // الفريق كله انطرد: يرجعون سوة بعد 75 ث
  X.t = 1300; const T = X.teams.find((t) => t.i !== 0 && t.members.length > 1 && !t.won); for (const i of T.members) { const q = X.P[i]; q.mode = 'walk'; q.hp = 100; } for (const i of T.members) W.match.test.eliminate(X.P[i], me); res.push(T.members.map((i) => X.P[i].outT));
  foe.mode = 'walk'; foe.outT = 0; foe.rootT = 0; for (const i of T.members) { X.P[i].mode = 'walk'; X.P[i].outT = 0; } return res;
});
ok(r8b[0] === 30 && r8b[1] === 45 && r8b[2] === 45 && r8b[3] === null && r8b[4].every((t) => t === 75), `(8) الرجعة: أول طردة ${r8b[0]} ث، الثانية ${r8b[1]}، وبعد 5 دقايق تنزل خطوة (${r8b[2]})، وبعد الدقيقة 30 ${r8b[3] === null ? 'ماكو رجعة' : r8b[3]}؛ الفريق كله ← سوة بعد ${r8b[4][0]} ث`);

// (9) الغائب: بعد دقيقتين بلا حركة أغراض اللاعب الحقيقي تطيح (الآلي ما يغيب: يسوق ويتعالج ويتعارك)
const quiet = () => G(() => { const W = window.__natta.WD, X = W.match.X; for (const p of X.P) if (p.bot && p.ai) { p.ai.scanT = 1e9; W.match.test.setFoe(p, null); } }); // (الآليين ما يرمون عليك وقت الفحص)
const loud = () => G(() => { const X = window.__natta.WD.match.X; for (const p of X.P) if (p.bot && p.ai) p.ai.scanT = 0; });
await quiet();
const r9 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], h = W.S.hero; L.reset();
  const sp = L.flat(h.x + 40, h.z); L.me(sp.x, sp.z); me.bag = { [X.c.orders[0].id]: 2 }; me.lastAct = X.t - 115;
  const afk0 = new Set(X.bags.filter((q) => q.afk)), newAfk = () => X.bags.find((q) => q.afk && !afk0.has(q)); /* (نحسب بس كيس الغياب الجديد — الآليين يموتون ويطيحون أكياس بكل مكان) */ L.steps(30 * 3); const early = Object.keys(me.bag).length > 0 && !newAfk(); me.lastAct = X.t - 130; const ev = L.steps(30 * 2);
  const dropped = !!newAfk() && ev.some((e) => e[0] === 'mAnn' && /وگف عن اللعب/.test(e[2]));
  // الآلي الواگف (يتعالج/ينتظر) ما تطيح أغراضه
  const b = X.P.find((p) => p.bot && p.mode === 'walk' && !X.teams[p.team].won && !X.teams[p.team].flare); const bag0 = b.bag; b.bag = { [X.c.orders[0].id]: 1 }; b.rootT = 999; b.ai.think = 1e9; Object.assign(b.ai, { goal: 'hold', wp: null, target: -1, order: null }); b.lastAct = X.t - 500; L.steps(30 * 2); const botKept = Object.keys(b.bag).length === 1 && !X.bags.some((q) => q.afk && Math.hypot(q.x - b.x, q.z - b.z) < 3); b.bag = bag0; b.rootT = 0; b.ai.think = 0;
  const bb = newAfk(); if (dropped && bb) X.bags.splice(X.bags.indexOf(bb), 1);
  return { early, dropped, bag: Object.keys(me.bag).length, botKept };
});
const r9h = await G(() => { // اللاعب واكف بس يلمس الشاشة (يدوّر الكاميرا): مو غائب
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], h = W.S.hero; L.reset();
  const sp = L.flat(h.x, h.z); L.me(sp.x, sp.z); me.bag = { [X.c.orders[0].id]: 1 }; me.lastAct = X.t;
  for (let k = 0; k < 30 * 130; k++) W.step(1 / 30, { dyaw: k % 30 === 0 ? 0.01 : 0 }); const kept = Object.keys(me.bag).length > 0;
  me.bag = {}; return { kept, mode: me.mode };
});
await loud();
ok(r9h.kept, '(9) اللاعب الواكف اللي يلمس الشاشة (يباوع حواليه) ما تطيح أغراضه' + (r9h.kept ? '' : ' ' + JSON.stringify(r9h)));
ok(r9.early && r9.dropped && r9.bag === 0 && r9.botKept, '(9) الغائب: قبل دقيقتين ما يصير شي، وبعدها أغراضه تطيح بالگاع؛ والآلي الواگف ما يُحسب غائب ' + (r9.early && r9.dropped && r9.bag === 0 && r9.botKept ? '' : JSON.stringify(r9)));

// (10) الكيس الضايع بالبحر يرجع لمنطقته بعد دقيقة
const r10 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, G0 = W.G;
  let sea = null; for (let k = 0; k < 400 && !sea; k++) { const a = k * 0.7, r = G0.HALF * 0.97, x = Math.cos(a) * r, z = Math.sin(a) * r; if (G0.H(x, z) < G0.SEA - 3) sea = { x, z }; }
  const id = X.c.orders[X.c.orders.length - 1].id; const b = { x: sea.x, z: sea.z, y: G0.SEA, items: { [id]: 1 }, from: 3, t: X.t }; X.bags.push(b);
  L.steps(30 * 50); const still = Math.hypot(b.x - sea.x, b.z - sea.z) < 1; L.steps(30 * 12);
  const y = G0.H(b.x, b.z), land = y - G0.SEA > 0.5 && !G0.water(b.x, b.z, y + 0.05); const i = X.bags.indexOf(b); if (i >= 0) X.bags.splice(i, 1);
  return { still, land, d: Math.round(Math.hypot(b.x - sea.x, b.z - sea.z)) };
});
ok(r10.still && r10.land, `(10) الكيس بالبحر: بعد 50 ث بعده بمكانه، وبعد دقيقة رجع لليابسة (${r10.d} م)`);

// (11) الآلي ياخذ كيس غريب بثانيتين وكيس فريقه بثانية
const r11 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh;
  const b = X.P.find((p) => p.bot && p.mode === 'walk' && !X.teams[p.team].won); const id = X.c.orders[0].id;
  const run = (from) => { const bag = { x: b.x + 1, z: b.z, y: b.y, items: { [id]: 1 }, from, t: X.t }; X.bags.push(bag); b.chan = null; b.ai.goal = 'bag'; b.ai.bag = bag; b.ai.wp = { x: bag.x, z: bag.z }; b.ai.think = 99; let t = 0; while (X.bags.includes(bag) && t < 5) { W.step(1 / 30, {}); t += 1 / 30; b.ai.think = 99; } return t; };
  return { foe: run((b.team + 1) % X.teams.length), mine: run(b.team) };
});
ok(r11.foe >= 1.9 && r11.mine < r11.foe, `(11) أخذ الكيس: الغريب ${r11.foe.toFixed(1)} ث، وكيس فريقه ${r11.mine.toFixed(1)} ث`);

// (12) فريق شايل أسطوري أكثر من حاجته: الحامل مكشوف دائماً
const r12 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh;
  const leg = X.c.orders.find((q) => X.items.some((it) => it.order === q.id && it.tier === 3)); if (!leg) return { skip: true };
  const T = X.teams.find((t) => !t.won && t.i !== 0); const p = X.P[T.members[0]]; p.mode = 'walk'; p.bag = { [leg.id]: leg.need + 1 };
  L.steps(40); const has = (X.marks || []).some((m) => m.i === p.i); p.bag = { [leg.id]: leg.need }; L.steps(40); const gone = !(X.marks || []).some((m) => m.i === p.i && m.extra); p.bag = {};
  return { has, gone };
});
ok(r12.skip || (r12.has && r12.gone), `(12) حامل الأسطوري الزايد: مكشوف ${r12.has ? '✓' : '✗'}، ولمن يرجع لحاجته ينطفي ${r12.gone ? '✓' : '✗'}`);

// (13) خط النظر: المقلاع ما يعبر حيطان بيت الحوش، يعبر من الشباك، ويضرب لمن ينكشف
const r13 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, G0 = W.G, me = X.P[0];
  const hs = G0.I.sites.filter((s) => s.kind === 'house' && s.layout && s.layout.stairs);
  const TW = (st, u, v) => { const c = Math.cos(st.rot), s = Math.sin(st.rot); return [st.x + u * c - v * s, st.z + u * s + v * c]; };
  const free = (x, z) => { const [cx, cz] = G0.collide(x, z, 0.4); return Math.hypot(cx - x, cz - z) < 0.01; };
  const foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk');
  const shoot = (ax, az, bx, bz) => { L.place(foe, bx, bz); foe.rootT = 99; foe.landT = 0; foe.hp = 100; L.me(ax, az, Math.atan2(bz - az, bx - ax)); me.tools = ['sling']; me.tool = 0; me.cd = 0; W.match.useTool(); return foe.hp < 100; };
  for (const st of hs) {
    const Wd = st.w, Dd = st.d, dA = (-Dd / 2 + 3.5 + Dd / 2) / 2;
    const [ax, az] = TW(st, -Wd / 2 - 2.5, dA), [bx, bz] = TW(st, Wd / 2 + 2.5, dA); if (!free(ax, az) || !free(bx, bz)) continue;
    const [wx, wz] = TW(st, -Wd / 2 - 3, -Dd / 4), [ix, iz] = TW(st, -Wd / 2 + 2.5, -Dd / 4); if (!free(wx, wz)) continue;
    const blocked = !shoot(ax, az, bx, bz); // من ورا البيت لگدامه: ثلاث حيطان
    const wins = st.layout.doors.filter((d) => d.win); for (const d of wins) d.open = true;
    const window = shoot(wx, wz, ix, iz); // من الشباك لغرفة النوم
    for (const d of wins) d.open = false; const shut = !shoot(wx, wz, ix, iz); // 🪟 الكبنك مسدود: ما يعبر
    // تفتحه بإيدك من برّا: الزر «🪟 افتح الكبنك»
    const w0 = wins.map((d) => ({ d, ...(() => { const [x, z] = TW(st, d.lu, d.lv); return { x, z }; })() })).filter((q) => free(q.x + (q.x - st.x) * 0.1, q.z + (q.z - st.z) * 0.1))[0];
    let label = '', reopen = false;
    if (w0) { const k = 1.1 / Math.hypot(w0.x - st.x, w0.z - st.z); L.me(w0.x + (w0.x - st.x) * k, w0.z + (w0.z - st.z) * k, 0); L.steps(2); const n = W.match.near(); label = n ? n.label : ''; if (n && n.id === 'mdoor') { W.match.interact(n.id); reopen = w0.d.open; } }
    for (const d of wins) d.open = true;
    const open = shoot(ax, az, ax - 12, az - 14); // مكشوف
    foe.rootT = 0; return { blocked, window, shut, label, reopen, open, nWin: wins.length, d: Math.round(Wd + 5) };
  }
  return { skip: true };
});
ok(!r13.skip && r13.blocked && r13.window && r13.shut && /الكبنك/.test(r13.label) && r13.reopen && r13.open, `(13) المقلاع ما يعبر حيطان البيت (${r13.d} م)، يعبر من الشباك، والكبنك المسدود يصدّه وتفتحه بإيدك «${r13.label}»، ويضرب لمن الهدف مكشوف ${JSON.stringify(r13)}`);

// (15) 🏠 بيت الحوش يندخل: البوابة ← الحوش ← الدرج ← السطح، والحايط والمحجر يصدّون
const r15 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, G0 = W.G, h = W.S.hero;
  const st = G0.I.sites.find((s) => s.kind === 'house' && s.layout && s.layout.stairs), Lh = st.layout, c = Math.cos(st.rot), sn = Math.sin(st.rot);
  const TW = (u, v) => [st.x + u * c - v * sn, st.z + u * sn + v * c], loc = () => [(h.x - st.x) * c + (h.z - st.z) * sn, -(h.x - st.x) * sn + (h.z - st.z) * c];
  const walk = (u, v, secs) => { const [tx, tz] = TW(u, v); for (let k = 0; k < secs * 30; k++) { const d = Math.hypot(tx - h.x, tz - h.z); if (d < 0.35) break; W.cam.yaw = Math.atan2(tz - h.z, tx - h.x); W.step(1 / 30, { jy: 1, jx: 0, mag: d < 2 ? 0.5 : 0.8 }); } const [lu, lv] = loc(); return { u: lu, v: lv, y: h.y - st.y, surf: h.surf }; };
  const gate = Lh.doors.find((d) => d.gate), S = Lh.stairs, vs = -st.d / 2 + 3.5;
  { const [x, z] = TW(st.w / 2 + 3, gate.v); L.me(x, z, 0); }
  const inYard = walk(st.w / 2 - 2.5, gate.v, 6);
  walk(S.u1 + 0.3, S.v, 6); const top = walk(S.u0 + 0.3, S.v, 10);
  const roof = walk(S.u0 + 0.3, vs - 1.6, 5);
  const edge = walk(-st.w / 2 - 3, vs - 1.6, 5); // المحجر يصد (ما يوگع)
  { const [x, z] = TW(st.w / 2 + 3, -st.d / 2 + 1.75); L.me(x, z, 0); } const wallB = walk(0, -st.d / 2 + 1.75, 5); // الحايط يصد
  return { inYard: inYard.u < st.w / 2 - 1.5 && Math.abs(inYard.y) < 0.5, top: top.y > 3.0, roof: roof.surf === 'roof' && roof.y > 3.0, edge: edge.u > -st.w / 2 && edge.y > 3.0, wall: wallB.u > st.w / 2 + 0.2, dbg: { inYard, top, roof, edge, wallB } };
});
ok(r15.inYard && r15.top && r15.roof && r15.edge && r15.wall, `(15) بيت الحوش: يدخل من البوابة ${r15.inYard ? '✓' : '✗'}، يصعد الدرج ${r15.top ? '✓' : '✗'}، يمشي عالسطح ${r15.roof ? '✓' : '✗'}، المحجر يصد ${r15.edge ? '✓' : '✗'}، الحايط يصد ${r15.wall ? '✓' : '✗'}`);

// (16) 🤖 الآلي ما يعبر حيطان البيت: يلف من الزاوية، ويدخل الحوش من البوابة
const r16 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, G0 = W.G;
  const free = (x, z) => { const [cx, cz] = G0.collide(x, z, 0.4); return Math.hypot(cx - x, cz - z) < 0.01 && G0.slope(x, z) < 0.5; };
  const foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk');
  const inWall = (st) => { const c = Math.cos(st.rot), sn = Math.sin(st.rot), u = (foe.x - st.x) * c + (foe.z - st.z) * sn, v = -(foe.x - st.x) * sn + (foe.z - st.z) * c; return st.layout.boxes.some((b) => b.h > 1.6 && b.y0 < 0.5 && Math.abs(u - b.u) < b.w / 2 - 0.05 && Math.abs(v - b.v) < b.d / 2 - 0.05); };
  for (const st of G0.I.sites.filter((s) => s.kind === 'house' && s.layout && s.layout.stairs)) {
    const c = Math.cos(st.rot), sn = Math.sin(st.rot), TW = (u, v) => [st.x + u * c - v * sn, st.z + u * sn + v * c];
    const [ax, az] = TW(-st.w / 2 - 3, 1), [bx, bz] = TW(st.w / 2 + 4, 1); if (!free(ax, az) || !free(bx, bz)) continue;
    const run = (tx, tz, secs) => { foe.ai.goal = 'hold'; foe.ai.think = 999; foe.ai.wp = { x: tx, z: tz }; foe.ai.path = null; foe.ai.trueWp = null; foe.rootT = 0; foe.chan = null; let bad = 0, k = 0; for (; k < secs * 30; k++) { L.steps(1); if (inWall(st)) bad++; if (Math.hypot(foe.x - tx, foe.z - tz) < 1.2) break; } return { bad, got: Math.hypot(foe.x - tx, foe.z - tz) < 1.5, t: +(k / 30).toFixed(1) }; };
    L.place(foe, ax, az); const around = run(bx, bz, 30);
    const g = st.layout.doors.find((d) => d.gate), [yx, yz] = TW(st.w / 2 - 3, g.v);
    L.place(foe, ax, az); const into = run(yx, yz, 30);
    L.place(foe, yx, yz); const outB = run(ax, az, 30);
    const gr = st.layout.rooms[1], [rx, rz] = TW(gr.u, gr.v); L.place(foe, rx, rz); const fromRoom = run(bx, bz, 40); // من غرفة الضيوف: بابها ← الحوش ← البوابة
    L.place(foe, bx, bz); const toRoom = run(rx, rz, 40);
    // هدف بعيد (300 م ورا البيت) وهو جوّه الغرفة: لازم يطلع من الباب (كان يعلگ لأن ترجيح الباب ينضرب بالمسافة)
    L.place(foe, rx, rz); { const [fx, fz] = TW(-300, 20); foe.ai.goal = 'hold'; foe.ai.think = 999; foe.ai.wp = { x: fx, z: fz }; foe.ai.path = null; foe.ai.trueWp = null; for (let k = 0; k < 20 * 30; k++) L.steps(1); }
    const farOut = Math.hypot(foe.x - st.x, foe.z - st.z) > Math.hypot(st.w, st.d);
    foe.ai.think = 0; return { around, into, outB, fromRoom, toRoom, farOut };
  }
  return { skip: true };
});
ok(!r16.skip && r16.around.got && !r16.around.bad && r16.into.got && !r16.into.bad && r16.outB.got && !r16.outB.bad && r16.fromRoom.got && !r16.fromRoom.bad && r16.toRoom.got && !r16.toRoom.bad && r16.farOut, `(16) الآلي يلف حول البيت، يدخل/يطلع من البوابة، ومن/لـ الغرفة من بابها، بلا ما يعبر حايط ${JSON.stringify(r16)}`);

// (17) 🚪 الأبواب: المسدود يصد اللاعب والروبوت والمقلاع، تفتحه بضغطة، والروبوت يفتحه بنفسه؛ والدولاب بيه عدّة
const r17 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, G0 = W.G, h = W.S.hero, me = X.P[0];
  const st = G0.I.sites.find((s) => s.kind === 'house' && s.layout && s.layout.stairs && G0.reachable(s.x, s.z)), Lh = st.layout, c = Math.cos(st.rot), sn = Math.sin(st.rot);
  const TW = (u, v) => [st.x + u * c - v * sn, st.z + u * sn + v * c], loc = () => (h.x - st.x) * c + (h.z - st.z) * sn;
  const gate = Lh.doors.find((d) => d.gate); gate.open = false;
  const walk = (u, v, secs) => { const [tx, tz] = TW(u, v); for (let k = 0; k < secs * 30; k++) { const d = Math.hypot(tx - h.x, tz - h.z); if (d < 0.35) break; W.cam.yaw = Math.atan2(tz - h.z, tx - h.x); W.step(1 / 30, { jy: 1, mag: 0.8 }); } return loc(); };
  { const [x, z] = TW(st.w / 2 + 2.5, gate.lv); L.me(x, z, Math.PI); }
  const blocked = walk(st.w / 2 - 2.5, gate.lv, 3) > st.w / 2 - 0.2; // ما يدخل
  const n = W.match.near(), label = n && n.label; const opened = n && n.id === 'mdoor' && W.match.interact('mdoor') && gate.open;
  const inside = walk(st.w / 2 - 2.5, gate.lv, 4) < st.w / 2 - 1.5;
  // المقلاع: من برّا لجوّه الحوش عبر البوابة: مفتوحة تعبر، مسدودة تصد
  const foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk');
  const shoot = () => { const [fx, fz] = TW(st.w / 2 - 3, gate.lv), [ax, az] = TW(st.w / 2 + 1.6, gate.lv); L.place(foe, fx, fz); foe.rootT = 99; foe.landT = 0; foe.hp = 100; L.me(ax, az, Math.atan2(fz - az, fx - ax)); me.tools = ['sling']; me.tool = 0; me.cd = 0; W.match.useTool(); return foe.hp < 100; };
  gate.open = true; const losOpen = shoot(); gate.open = false; const losShut = !shoot();
  // الروبوت يفتح الباب المسدود ويدخل
  { const [ax, az] = TW(st.w / 2 + 4, gate.lv), [yx, yz] = TW(st.w / 2 - 3, gate.lv); L.place(foe, ax, az); foe.rootT = 0; foe.ai.goal = 'hold'; foe.ai.think = 999; foe.ai.wp = { x: yx, z: yz }; foe.ai.path = null; foe.ai.trueWp = null; }
  let botIn = false; for (let k = 0; k < 300 && !botIn; k++) { L.steps(1); const [yx, yz] = TW(st.w / 2 - 3, gate.lv); botIn = Math.hypot(foe.x - yx, foe.z - yz) < 1.3; }
  foe.ai.think = 0;
  const hc = X.crates.filter((q) => q.house), hcReach = hc.filter((q) => G0.reachable(q.x, q.z) || true).length;
  return { blocked, label, opened, inside, losOpen, losShut, botIn, botOpened: gate.open, houseLoot: hc.length };
});
ok(r17.blocked && r17.opened && r17.inside && r17.losOpen && r17.losShut && r17.botIn && r17.botOpened && r17.houseLoot > 60, `(17) الأبواب: يصد ${r17.blocked ? '✓' : '✗'}، «${r17.label}» ${r17.opened ? '✓' : '✗'}، يدخل ${r17.inside ? '✓' : '✗'}، المقلاع (مفتوح يعبر ${r17.losOpen ? '✓' : '✗'}، مسدود يصد ${r17.losShut ? '✓' : '✗'})، الروبوت يفتح ويدخل ${r17.botIn && r17.botOpened ? '✓' : '✗'}، دواليب بيها عدّة: ${r17.houseLoot}`);

// (18) 🛖 كل البنايات تندخل: الكوخ (بابه)، الصريفة، المضيف (من طرف لطرف)، الچايخانة، والمنارة (الدرج اللولبي للشرفة)؛ والروبوت يدخل الكوخ ويطلع
const r18 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, G0 = W.G, h = W.S.hero;
  const S = (k) => G0.I.sites.find((s) => s.kind === k);
  const go = (st, u, v, secs, tol = 0.3) => { const c = Math.cos(st.rot || 0), sn = Math.sin(st.rot || 0), tx = st.x + u * c - v * sn, tz = st.z + u * sn + v * c; for (let k = 0; k < secs * 30; k++) { const d = Math.hypot(tx - h.x, tz - h.z); if (d < tol) break; W.cam.yaw = Math.atan2(tz - h.z, tx - h.x); W.step(1 / 30, { jy: 1, mag: d < 1 ? 0.45 : 0.75 }); }
    return { u: (h.x - st.x) * c + (h.z - st.z) * sn, v: -(h.x - st.x) * sn + (h.z - st.z) * c, y: h.y - st.y }; };
  const put = (st, u, v) => { const c = Math.cos(st.rot || 0), sn = Math.sin(st.rot || 0), x = st.x + u * c - v * sn, z = st.z + u * sn + v * c; L.me(x, z, 0); };
  const res = {};
  { const st = S('hut'); st.layout.doors.find((d) => d.gate).open = true; put(st, st.w / 2 + 2, 0); const p = go(st, -0.6, 0, 6); res.hut = p.u < 0; }
  { const st = S('reedhut'); put(st, 0, st.d / 2 + 2); const p = go(st, 0, -1.5, 6); res.reedhut = p.v < 0; }
  { const st = S('mudhif'); put(st, 0, st.d / 2 + 2); const p = go(st, 0, -st.d / 2 - 1.5, 12); res.mudhif = p.v < -st.d / 2; }
  { const st = S('teahouse'); put(st, st.w / 2 + 2, 1.5); const p = go(st, -1.5, 1.5, 6); res.tea = p.u < -1; }
  { const st = S('lighthouse'); st.layout.doors.find((d) => d.gate).open = true; put(st, 5, 0); go(st, 2.0, 0, 5); go(st, 1.9, -1.6, 5);
    for (let k = 1; k <= 57; k++) { const a = ((-52.5 + 15 * k) * Math.PI) / 180; go(st, 0.95 * Math.cos(a), 0.95 * Math.sin(a), 3, 0.25); }
    go(st, -0.6, 1.0, 3); go(st, -0.9, 0, 3); const p = go(st, -2.1, 0, 4, 0.15); res.light = p.y > 17 && p.u < -1.9; res.lightY = +p.y.toFixed(1); }
  { const st = S('ftower'); put(st, st.r + 3, 0); go(st, st.r - 0.6, 0, 5); go(st, 1.9, -1.4, 5); const n = Math.round(st.layout.H / 0.3) - 1, a0 = 82.5 - 15 * n;
    for (let k = 1; k <= n; k++) { const a = ((a0 + 15 * k) * Math.PI) / 180; go(st, 0.95 * Math.cos(a), 0.95 * Math.sin(a), 3, 0.25); }
    go(st, -0.6, 1.0, 3); go(st, -0.9, 0, 3); const p = go(st, -2.2, 0, 4, 0.15); res.tower = p.y > st.layout.H - 0.1 && p.u < -1.9; res.towerY = +p.y.toFixed(1); }
  { const st = S('khan'); if (st) { put(st, st.w / 2 + 4, 0); const p1 = go(st, 10, 0, 8), p2 = go(st, -6.5, 0, 6), p3 = go(st, -13.0, 0, 6); go(st, -14.2, 0, 3); const p = go(st, -14.2, 6, 4); res.khan = p.y > 3.5 && p.u < -13.5; res.kdbg = [p1, p2, p3, p].map((q) => [+q.u.toFixed(1), +q.v.toFixed(1), +q.y.toFixed(1)]); } else res.khan = false; }
  { // الروبوت: من برّا لغرفة بالخان من البوابة وبابها
    const st = S('khan'), foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk'), c = Math.cos(st.rot), sn = Math.sin(st.rot), TW = (u, v) => [st.x + u * c - v * sn, st.z + u * sn + v * c];
    const rm = st.layout.rooms.find((r) => r.u < -15), [ax, az] = TW(st.w / 2 + 6, 8), [rx, rz] = TW(rm.u, rm.v);
    L.place(foe, ax, az); foe.rootT = 0; foe.ai.goal = 'hold'; foe.ai.think = 999; foe.ai.wp = { x: rx, z: rz }; foe.ai.path = null; foe.ai.trueWp = null; let k = 0; for (; k < 60 * 30; k++) { L.steps(1); if (Math.hypot(foe.x - rx, foe.z - rz) < 1.0) break; }
    res.botKhan = Math.hypot(foe.x - rx, foe.z - rz) < 1.3; res.botKhanT = +(k / 30).toFixed(1); foe.ai.think = 0; }
  { // الروبوت: من برّا لجوّه الكوخ (الباب مسدود: يفتحه) ويطلع
    const st = S('hut'), foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk'), c = Math.cos(st.rot || 0), sn = Math.sin(st.rot || 0), TW = (u, v) => [st.x + u * c - v * sn, st.z + u * sn + v * c];
    st.layout.doors.find((d) => d.gate).open = false; const [ax, az] = TW(-st.w / 2 - 3, 0.5), [ix, iz] = TW(-0.5, 0.3);
    const run = (tx, tz, secs) => { foe.ai.goal = 'hold'; foe.ai.think = 999; foe.ai.wp = { x: tx, z: tz }; foe.ai.path = null; foe.ai.trueWp = null; foe.rootT = 0; foe.chan = null; let k = 0; for (; k < secs * 30; k++) { L.steps(1); if (Math.hypot(foe.x - tx, foe.z - tz) < 1.0) break; } return Math.hypot(foe.x - tx, foe.z - tz) < 1.3; };
    L.place(foe, ax, az); res.botIn = run(ix, iz, 30); res.botOut = run(ax, az, 30); foe.ai.think = 0; }
  return res;
});
ok(r18.hut && r18.reedhut && r18.mudhif && r18.tea && r18.light && r18.tower && r18.khan && r18.botKhan && r18.botIn && r18.botOut, `(18) البنايات تندخل: كوخ ${r18.hut ? '✓' : '✗'}، صريفة ${r18.reedhut ? '✓' : '✗'}، مضيف من طرف لطرف ${r18.mudhif ? '✓' : '✗'}، چايخانة ${r18.tea ? '✓' : '✗'}، المنارة للشرفة ${r18.light ? '✓' : '✗'} (${r18.lightY} م)، برج الحصن للسطح ${r18.tower ? '✓' : '✗'} (${r18.towerY} م)، رواق الخان ${r18.khan ? '✓' : '✗' + JSON.stringify(r18.kdbg)}، الروبوت لغرفة بالخان ${r18.botKhan ? '✓' : '✗'} (${r18.botKhanT} ث)، الروبوت يدخل الكوخ ${r18.botIn ? '✓' : '✗'} ويطلع ${r18.botOut ? '✓' : '✗'}`);

// (19) 🪨 قرية المدرّجات: بيوت حجر تنوصل، ودرج كل بيت يطلّعك لسطحه
const r19 = await G(() => {
  const W = window.__natta.WD, G0 = W.G, h = W.S.hero, L = window.__lh;
  const hs = G0.I.sites.filter((s) => s.kind === 'stone'), st = hs[2];
  const reach = hs.filter((s) => { const g = s.layout.doors.find((d) => d.gate), c = Math.cos(s.rot), sn = Math.sin(s.rot), u = g.u + 1.5; return G0.reachable(s.x + u * c - g.v * sn, s.z + u * sn + g.v * c); }).length;
  const c = Math.cos(st.rot), sn = Math.sin(st.rot), TW = (u, v) => [st.x + u * c - v * sn, st.z + u * sn + v * c];
  const go = (u, v, secs, tol = 0.25) => { const [tx, tz] = TW(u, v); for (let k = 0; k < secs * 30; k++) { const d = Math.hypot(tx - h.x, tz - h.z); if (d < tol) break; W.cam.yaw = Math.atan2(tz - h.z, tx - h.x); W.step(1 / 30, { jy: 1, mag: d < 1 ? 0.45 : 0.7 }); } return h.y - st.y; };
  const steps = st.layout.plats.filter((q) => q.step), last = steps[steps.length - 1];
  { const [x, z] = TW(st.w / 2 + 3, last.v); L.me(x, z, 0); }
  go(steps[0].u + 0.6, last.v, 6); go(last.u, last.v, 8, 0.2); const roofY = go(last.u, 0, 4);
  return { n: hs.length, reach, roof: roofY > st.h - 0.2, zone: !!G0.I.zones.find((q) => q.id === 'terraces') };
});
ok(r19.n >= 12 && r19.reach === r19.n && r19.roof && r19.zone, `(19) قرية المدرّجات: ${r19.n} بيت حجر، ينوصل ${r19.reach}، والدرج يطلّع للسطح ${r19.roof ? '✓' : '✗'}`);

// (20) 🧎 حركة القتال: سرعات الوضعيات، طول الجسم، النطة من الانبطاح توگّف، القفز فوك سور البستان، والاختباء بالحشيش العالي
const r20 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, G0 = W.G, h = W.S.hero, me = X.P[0], L = window.__lh;
  const orc = G0.I.sites.find((s) => s.kind === 'orchard'), oc = Math.cos(orc.rot), os = Math.sin(orc.rot), wv = orc.d / 4; // سور البستان (جهة +u، بعيد عن الباب)
  const wall = { x: orc.x + (orc.w / 2 - 0.25) * oc - wv * os, z: orc.z + (orc.w / 2 - 0.25) * os + wv * oc, rot: orc.rot - Math.PI / 2 }, c = Math.cos(wall.rot), sn = Math.sin(wall.rot), side = () => (h.x - wall.x) * -sn + (h.z - wall.z) * c;
  const ox = wall.x - sn * 3, oz = wall.z + c * 3, f = Math.atan2(wall.z - oz, wall.x - ox);
  L.me(ox - 30 * Math.cos(f), oz - 30 * Math.sin(f), f); W.cam.yaw = f;
  const spd = (pose) => { let m = 0; for (let i = 0; i < 45; i++) { W.step(1 / 30, { jy: 1, mag: 1, pose }); if (i > 20) m = Math.max(m, h.speed); } return m; };
  const sp = { stand: spd('stand'), crouch: spd('crouch'), prone: spd('prone') }, bh = h.bh;
  W.step(1 / 30, { pose: 'prone', jump: true }); const stood = h.pose === 'stand';
  L.me(ox, oz, f); W.cam.yaw = f; for (let i = 0; i < 90; i++) { W.step(1 / 30, { jy: 1, mag: 0.5 }); if (Math.abs(side()) < 0.75) break; }
  const s0 = side(); W.step(1 / 30, { jy: 1, mag: 0.6, jump: true }); for (let i = 0; i < 30; i++) W.step(1 / 30, { jy: 1, mag: 0.3 }); const vault = Math.sign(s0) !== Math.sign(side());
  let gx = null; for (let k = 0; k < 6000 && !gx; k++) { const x = Math.sin(k * 12.9898) * 3000, z = Math.cos(k * 78.233) * 3000; if (G0.tallGrassAt(x, z) > 0.7 && !G0.water(x, z, G0.H(x, z) + 0.05) && G0.slope(x, z) < 0.4) gx = [x, z]; }
  L.me(gx[0], gx[1], 0); for (let i = 0; i < 10; i++) W.step(1 / 30, { pose: 'crouch' }); const hid = me.hidden; for (let i = 0; i < 10; i++) W.step(1 / 30, { pose: 'stand' }); const seen = !me.hidden;
  return { sp, bh, stood, vault, hid, seen };
});
ok(r20.sp.crouch < 2.6 && r20.sp.prone < 1.0 && r20.sp.stand > 6 && r20.bh < 0.6 && r20.stood && r20.vault && r20.hid && r20.seen, `(20) حركة القتال: سرعة منحني ${r20.sp.crouch.toFixed(1)} ومنبطح ${r20.sp.prone.toFixed(1)} م/ث، الجسم منبطح ${r20.bh} م، النطة توگّف ${r20.stood ? '✓' : '✗'}، القفز فوك السور ${r20.vault ? '✓' : '✗'}، يختفي بالحشيش ${r20.hid ? '✓' : '✗'} وواگف ينشاف ${r20.seen ? '✓' : '✗'}`);

// (21) 🌴 النخلة: تصعد بـ 5 ث، وإذا انضربت فوك تنزلق
const r21 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, G0 = W.G, h = W.S.hero, L = window.__lh;
  const gr = G0.I.zones.find((z) => z.id === 'groves'); let pm = null; G0.ensureVeg(gr.x, gr.z);
  for (let i = -3; i <= 3 && !pm; i++) for (let j = -3; j <= 3 && !pm; j++) pm = G0.vegCell(Math.floor(gr.x / G0.VC) + i, Math.floor(gr.z / G0.VC) + j).items.find((it) => it.t === 'palm');
  L.me(pm.x + 0.9, pm.z, 0); const n = W.match.near(), up = n && n.id === 'mpalm' && W.match.interact('mpalm');
  for (let i = 0; i < 100; i++) W.step(1 / 30, {}); const mid = h.palm && h.palm.ph === 'up';
  for (let i = 0; i < 70; i++) W.step(1 / 30, {}); const top = h.palm && h.palm.ph === 'top', high = h.y - pm.y;
  W.sim.palmDrop(true); for (let i = 0; i < 40; i++) W.step(1 / 30, {}); const down = h.mode === 'walk' && h.y - G0.H(h.x, h.z) < 0.3;
  return { up, mid, top, high: +high.toFixed(1), down };
});
ok(r21.up && r21.mid && r21.top && r21.high > 6 && r21.down, `(21) النخلة: تصعد ${r21.up ? '✓' : '✗'} (بـ 5 ث ${r21.mid && r21.top ? '✓' : '✗'}، ${r21.high} م)، وتنزلق إذا انضربت ${r21.down ? '✓' : '✗'}`);

// (22) 🧺 الزبيل: 6 قطع، ما تلتقط فوكها، زبيل أكبر 9، التسليم والكيس قد المكان، واللي شايل يصعد بالشعاع
const r22 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, me = X.P[0], L = window.__lh; L.reset();
  const ids = X.c.orders.map((q) => q.id); me.zbl = 1; me.bag = {}; me.bag[ids[0]] = 6;
  const it = X.items.find((q) => !q.taken); const full = !W.match.onPick(it) && !it.taken;
  const mate = X.P[X.teams[0].members.find((i) => i !== 0)]; mate.bag = {}; mate.zbl = 1; mate.bag[ids[1]] = 4;
  const sp = L.flat(mate.x, mate.z); L.place(mate, sp.x, sp.z); mate.bag = {}; mate.bag[ids[1]] = 4; L.me(sp.x + 1.2, sp.z, 0);
  let n = W.match.near(); const gave = n && n.id === 'mgive' && W.match.interact('mgive'); const mateN = Object.values(mate.bag).reduce((a, b) => a + b, 0), meN = Object.values(me.bag).reduce((a, b) => a + b, 0);
  // كيس بالگاع بيه 5 وزبيلي بيه مكان 2: آخذ 2 والباقي يبقى
  X.bags.push({ x: sp.x + 1.2, z: sp.z + 0.6, y: me.y, items: { [ids[2]]: 5 }, from: 0, t: X.t }); const b0 = X.bags[X.bags.length - 1];
  n = W.match.near(); const took = n && n.id === 'mbag' && W.match.interact('mbag'); for (let i = 0; i < 90; i++) L.steps(1);
  const meN2 = Object.values(me.bag).reduce((a, b) => a + b, 0), left = X.bags.includes(b0) ? Object.values(b0.items).reduce((a, b) => a + b, 0) : 0;
  me.zbl = 2; const cap9 = [6, 9, 12][me.zbl - 1] === 9;
  X.bags = X.bags.filter((q) => q !== b0); mate.bag = {}; me.bag = {}; me.zbl = 1;
  return { full, cap9, gave: !!gave, mateN, meN, took: !!took, meN2, left };
});
ok(r22.full && r22.cap9 && r22.gave && r22.mateN === 6 && r22.meN === 4 && r22.meN2 === 6 && r22.left === 3, `(22) الزبيل: مليان ما يلتقط ${r22.full ? '✓' : '✗'}، التسليم قد المكان (${r22.mateN}/6 وبقى عندي ${r22.meN}) ${r22.gave ? '✓' : '✗'}، الكيس: أخذت لحد ${r22.meN2} وبقى ${r22.left} ${r22.took ? '✓' : '✗'}، الزبيل الأكبر 9 ${r22.cap9 ? '✓' : '✗'}`);

// (23) 🌴 الروبوت يدخل بستان مسوّر من بابه ويطلع، بلا ما يعبر السور
const r23 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, G0 = W.G, L = window.__lh, foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk');
  const res = [];
  for (const orc of G0.I.sites.filter((s) => s.kind === 'orchard').slice(0, 3)) {
    const c = Math.cos(orc.rot), sn = Math.sin(orc.rot), TW = (u, v) => [orc.x + u * c - v * sn, orc.z + u * sn + v * c];
    const inWall = () => { const u = (foe.x - orc.x) * c + (foe.z - orc.z) * sn, v = -(foe.x - orc.x) * sn + (foe.z - orc.z) * c; return orc.layout.boxes.some((b) => Math.abs(u - b.u) < b.w / 2 - 0.05 && Math.abs(v - b.v) < b.d / 2 - 0.05); };
    const run = (tx, tz, secs) => { foe.ai.goal = 'hold'; foe.ai.think = 999; foe.ai.wp = { x: tx, z: tz }; foe.ai.path = null; foe.ai.trueWp = null; foe.rootT = 0; foe.chan = null; let bad = 0, k = 0; for (; k < secs * 30; k++) { L.steps(1); if (inWall()) bad++; if (Math.hypot(foe.x - tx, foe.z - tz) < 1.2) break; } return { got: Math.hypot(foe.x - tx, foe.z - tz) < 1.5, bad, t: +(k / 30).toFixed(1) }; };
    const [ax, az] = TW(-orc.w / 2 - 6, orc.d / 4), [ix, iz] = TW(orc.w / 6, -orc.d / 6);
    L.place(foe, ax, az); const into = run(ix, iz, 40); const out = run(ax, az, 40); res.push({ into, out });
  }
  foe.ai.think = 0; return res;
});
ok(r23.length && r23.every((q) => q.into.got && !q.into.bad && q.out.got && !q.out.bad), `(23) الروبوت يدخل البستان ويطلع من بابه بلا ما يعبر السور ${JSON.stringify(r23.map((q) => [q.into.t, q.out.t]))}`);

// (24) 🕳️ السرداب: تنزل الدرج لگاعه، صندوگه بيه عدّة، أرضية الغرفة تسد النظر، تطلع؛ والروبوت اللي يوگع بيه يطلع من الدرج
const r24 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, G0 = W.G, h = W.S.hero, me = X.P[0];
  X.t = 600; // (الفحوص الطويلة ما توصل لآخر الجولة)
  const st = G0.CELLARS.find((s) => G0.reachable(s.x, s.z)); if (!st) return { skip: true };
  const cl = st.layout.cellar, c = Math.cos(st.rot), sn = Math.sin(st.rot), TW = (u, v) => [st.x + u * c - v * sn, st.z + u * sn + v * c];
  for (const d of st.layout.doors) d.open = true;
  const walk = (u, v, secs) => { const [tx, tz] = TW(u, v); for (let k = 0; k < secs * 30; k++) { if (Math.hypot(tx - h.x, tz - h.z) < 0.3) break; W.cam.yaw = Math.atan2(tz - h.z, tx - h.x); W.step(1 / 30, { jy: 1, mag: 0.8 }); } return +(h.y - st.y).toFixed(2); };
  { const [x, z] = TW(cl.top.u, cl.top.v + 0.3); L.me(x, z, 0); }
  const top = +(h.y - st.y).toFixed(2), down = walk(cl.bot.u, cl.bot.v, 6), across = walk(cl.u - 1.0, cl.bot.v, 3), deep = walk(cl.u - 1.0, cl.v - 1.2, 4);
  // صندوق السرداب
  const cr = X.crates.find((q) => q.cellar && Math.hypot(q.x - st.x, q.z - st.z) < 12); let label = '', took = false;
  if (cr) { h.x = cr.x + 0.6 * c; h.z = cr.z + 0.6 * sn; h.y = cr.y + 0.02; me.x = h.x; me.z = h.z; me.y = h.y; L.steps(2); const n = W.match.near(); label = n ? n.label : ''; if (n && n.id === 'mcrate') { W.match.interact('mcrate'); took = cr.taken; } }
  // النظر: من السرداب لغرفة النوم فوكه (بالضبط فوك، 2 م جنب) ما يعبر الأرضية
  const foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk'); let floorBlocks = false;
  { const [fx, fz] = TW(cl.u - 1.0, cl.v + 1.0); foe.x = fx; foe.z = fz; foe.y = st.y; foe.rootT = 99; foe.landT = 0; foe.hp = 100; foe.ai.think = 999; foe.ai.goal = 'hold';
    const [ax, az] = TW(cl.u - 1.0, cl.v - 1.2); h.x = me.x = ax; h.z = me.z = az; h.y = me.y = st.y + cl.y + 0.02; me.face = h.face = Math.atan2(fz - az, fx - ax); me.tools = ['sling']; me.tool = 0; me.cd = 0; W.match.useTool(); floorBlocks = foe.hp === 100; }
  // يطلع
  const up1 = walk(cl.bot.u, cl.bot.v, 5), up = walk(cl.top.u, cl.top.v + 0.4, 6);
  // الروبوت بالسرداب: يطلع من الدرج ويوصل برّا البوابة، بلا ما يعبر حايط
  const g = st.layout.doors.find((d) => d.gate), [ox, oz] = TW(g.u + 3, g.v);
  { const [mx, mz] = TW(g.u + 14, g.v + 6); L.me(mx, mz, 0); } // (اللاعب يبتعد عن الدرب حتى ما يدفع الروبوت)
  { const [bx, bz] = TW(cl.u - 1.0, cl.v - 1.2); foe.x = bx; foe.z = bz; foe.y = st.y + cl.y; foe.rootT = 0; foe.chan = null; foe.vx = foe.vz = 0; foe.ai.wd = null; }
  const inWall = () => { const q = G0.collide(foe.x, foe.z, 0.3, (o) => o.y0 != null, foe.y, 1.7); return Math.hypot(q[0] - foe.x, q[1] - foe.z) > 0.05; };
  foe.ai.goal = 'hold'; foe.ai.think = 999; foe.ai.wp = { x: ox, z: oz }; foe.ai.path = null; foe.ai.trueWp = null; let bad = 0, k = 0, got = false;
  for (; k < 60 * 30; k++) { L.steps(1); if (k > 5 && inWall()) bad++; if (Math.hypot(foe.x - ox, foe.z - oz) < 1.5) { got = true; break; } if (!foe.ai.wp) foe.ai.wp = { x: ox, z: oz }; }
  foe.ai.think = 0; foe.rootT = 0;
  return { n: G0.CELLARS.length, top, down, across, deep, label, took, zbl: cr && cr.zbl, floorBlocks, up1, up, bot: { got, bad, t: +(k / 30).toFixed(1) } };
});
ok(!r24.skip && r24.n > 10 && Math.abs(r24.top) < 0.1 && r24.down < -2.4 && r24.deep < -2.4 && /عدّة|زبيل|فتّش|صندوق|دولاب/.test(r24.label) && r24.took && r24.floorBlocks && Math.abs(r24.up) < 0.1 && r24.bot.got && !r24.bot.bad,
  `(24) السرداب (${r24.n} بيت): تنزل الدرج (${r24.down} م) ✓، «${r24.label}» ✓، الأرضية تسد النظر ${r24.floorBlocks ? '✓' : '✗'}، تطلع (${r24.up}) ✓، والروبوت يطلع من الدرج ويوصل برّا بـ ${r24.bot.t} ث ${JSON.stringify(r24)}`);

// (25) 🏗️ بنايات المناطق: الشناشيل (الدرج للطابق الثاني)، الدكان (الكبنك يصد وينرفع)، كوخ الركائز (الدرج للسطيحة والكوخ)، السايلو وبرج الصقّار (للسطح)؛ والروبوت يدخل ويطلع من كلهن
const r25 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, G0 = W.G, h = W.S.hero;
  X.t = 600;
  const S = (f) => G0.I.sites.find(f);
  const go = (st, u, v, secs, tol = 0.3) => { const c = Math.cos(st.rot || 0), sn = Math.sin(st.rot || 0), tx = st.x + u * c - v * sn, tz = st.z + u * sn + v * c; for (let k = 0; k < secs * 30; k++) { const d = Math.hypot(tx - h.x, tz - h.z); if (d < tol) break; W.cam.yaw = Math.atan2(tz - h.z, tx - h.x); W.step(1 / 30, { jy: 1, mag: d < 1 ? 0.45 : 0.75 }); }
    return { u: +((h.x - st.x) * c + (h.z - st.z) * sn).toFixed(2), v: +(-(h.x - st.x) * sn + (h.z - st.z) * c).toFixed(2), y: +(h.y - st.y).toFixed(2) }; };
  const put = (st, u, v) => { const c = Math.cos(st.rot || 0), sn = Math.sin(st.rot || 0), x = st.x + u * c - v * sn, z = st.z + u * sn + v * c; L.me(x, z, 0); };
  const res = {};
  { // 🏛️ الشناشيل: الباب ← الدرج ← الطابق الثاني ← يم الشناشيل
    const st = S((s) => s.kind === 'shan'), Lh = st.layout, W2 = st.w / 2, D2 = st.d / 2; Lh.doors.find((d) => d.gate).open = true;
    put(st, W2 + 2, D2 / 2); go(st, W2 - 1.0, D2 / 2, 5); const a = go(st, W2 - 0.9, -D2 + 0.8, 5);
    for (let k = 1; k <= 10; k++) go(st, W2 - 0.3 - 0.9 - (k - 0.5) * 0.5, -D2 + 0.8, 3, 0.2);
    const top = go(st, -W2 + 0.8, -D2 + 0.8, 3); go(st, -W2 + 0.8, 0.6, 3); const up = go(st, W2 - 1.0, 0.6, 5);
    res.shan = top.y > 3.1 && up.y > 3.1 && up.u > W2 - 1.5; res.shanDbg = [a, top, up]; }
  { // 🏪 الدكان: الكبنك المسدود يصد، ترفعه بزر وتدخل
    const st = S((s) => s.kind === 'shop'), kp = st.layout.doors.find((d) => d.kep); kp.open = false; put(st, st.w / 2 + 1.6, 0);
    const b = go(st, -0.6, 0, 3); const n = W.match.near(); res.kepLabel = n ? n.label : ''; if (n && n.id === 'mdoor') W.match.interact('mdoor');
    const inn = go(st, -0.6, 1.8, 4); res.shop = b.u > st.w / 2 - 0.2 && kp.open && inn.u < 0; res.shopDbg = [b, inn]; }
  { // 🛶 الكوخ على ركائز: الدرج ← السطيحة ← جوّه الكوخ
    const st = S((s) => s.kind === 'stilt'), Lh = st.layout, W2 = st.w / 2, D2 = st.d / 2, sv = D2 - 0.6; for (const d of Lh.doors) d.open = true;
    put(st, W2 + 1.5, sv); const a = go(st, W2 - 0.3, sv, 3); const deck = go(st, Lh.deck.u + Lh.deck.w / 2 - 0.6, sv, 6); const hut = go(st, Lh.deck.u, 0.6, 5);
    res.stilt = deck.y > 1.9 && hut.y > 1.9 && Math.abs(hut.u - Lh.deck.u) < 1.2; res.stiltDbg = [a, deck, hut]; }
  { // 🌾 السايلو و🦅 برج الصقّار: الدرج اللولبي للسطح
    for (const key of ['silo', 'falcon']) { const st = S((s) => s[key]); put(st, st.r + 3, 0); go(st, st.r - 0.6, 0, 5); const n = Math.round(st.layout.H / 0.3) - 1, a0 = 82.5 - 15 * n, a1 = ((a0 - 10) * Math.PI) / 180; go(st, 1.2, -1.75, 4); go(st, -0.6, -2.0, 4); go(st, 1.9 * Math.cos(a1), 1.9 * Math.sin(a1), 6); go(st, 0.95 * Math.cos(a1), 0.95 * Math.sin(a1), 3, 0.25);
      for (let k = 1; k <= n; k++) { const a = ((a0 + 15 * k) * Math.PI) / 180; go(st, 0.95 * Math.cos(a), 0.95 * Math.sin(a), 3, 0.25); }
      go(st, -0.6, 1.0, 3); go(st, -0.9, 0, 3); const p = go(st, -2.2, 0, 4, 0.15); res[key] = p.y > st.layout.H - 0.1; res[key + 'Y'] = p.y; } }
  { // 🤖 الروبوت: يدخل ويطلع (إسطبل، شناشيل، دكان، منشرة، كوخ الركائز تحته) بلا ما يعبر حايط
    const foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk'); res.bots = {};
    for (const [key, f, iu, iv] of [['stable', (s) => s.kind === 'stable', -2, 0], ['shan', (s) => s.kind === 'shan', -1.5, 1.5], ['shop', (s) => s.kind === 'shop', -0.8, 1.6], ['saw', (s) => s.kind === 'saw', 1.5, -1.2], ['stilt', (s) => s.kind === 'stilt', -2.5, 0], ['groom', (s) => s.groom, 0, 0], ['farmer', (s) => s.farmer, -1, 2]]) {
      const st = S(f); if (!st) { res.bots[key] = 'none'; continue; } for (const d of st.layout ? st.layout.doors : []) if (!d.win) d.open = !!d.kep || Math.round(st.x) % 2 === 0;
      const c = Math.cos(st.rot || 0), sn = Math.sin(st.rot || 0), TW = (u, v) => [st.x + u * c - v * sn, st.z + u * sn + v * c];
      const [ax, az] = TW(-st.w / 2 - 4, st.d / 2 + 3), [ix, iz] = TW(iu, iv);
      const inWall = () => { const q = G0.collide(foe.x, foe.z, 0.3, (o) => o.y0 != null && o.site === st, foe.y, 1.7); return Math.hypot(q[0] - foe.x, q[1] - foe.z) > 0.05; };
      const run = (tx, tz, secs) => { foe.ai.goal = 'hold'; foe.ai.think = 999; foe.ai.wp = { x: tx, z: tz }; foe.ai.path = null; foe.ai.trueWp = null; foe.rootT = 0; foe.chan = null; let k = 0, bad = 0; for (; k < secs * 30; k++) { L.steps(1); if (inWall()) bad++; if (!foe.ai.wp) foe.ai.wp = { x: tx, z: tz }; if (Math.hypot(foe.x - tx, foe.z - tz) < 1.0) break; } return { got: Math.hypot(foe.x - tx, foe.z - tz) < 1.3, bad, t: +(k / 30).toFixed(1) }; };
      L.place(foe, ax, az); const i = run(ix, iz, 40), o = run(ax, az, 40); res.bots[key] = [i.got && o.got && !i.bad && !o.bad, i.t, o.t, i.bad + o.bad]; }
    foe.ai.think = 0; }
  return res;
});
ok(r25.shan && r25.shop && /كبنك الدكان/.test(r25.kepLabel) && r25.stilt && r25.silo && r25.falcon && Object.values(r25.bots).every((q) => q === 'none' || q[0]),
  `(25) بنايات المناطق: شناشيل للطابق الثاني ${r25.shan ? '✓' : '✗'}، دكان «${r25.kepLabel}» ${r25.shop ? '✓' : '✗'}، كوخ الركائز ${r25.stilt ? '✓' : '✗'}، السايلو ${r25.silo ? '✓' : '✗'} (${r25.siloY} م)، برج الصقّار ${r25.falcon ? '✓' : '✗'}، الروبوت ${JSON.stringify(r25.bots)}`);

// (26) 🚡 التلفريك: تركب من المحطة التحتانية، دقيقة بالهوا (مكشوف: تنضرب)، وتنزل بساحة الچنار؛ ومن الساحة للقمة
const r26 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, G0 = W.G, h = W.S.hero, me = X.P[0], C = G0.CABLE; if (!C) return { skip: true };
  L.reset(); X.t = 600; const frozen = X.P.filter((p) => p.bot && p.ai); for (const p of frozen) { p.ai.think = 999; p.ai.goal = 'hold'; p.ai.wp = null; p.chan = null; } // (الباقين واكفين: ما أحد يفوز بنص الفحص)
  const e = C.legs[0].ends[0]; L.me(e.x + 1.2, e.z + 1.0, 0); L.steps(2); const n = W.match.near(), label = n ? n.label : ''; const rode = !!(n && n.id === 'mcable' && W.match.interact('mcable'));
  L.steps(30 * 25); const mid = { mode: h.mode, air: +(h.y - G0.H(h.x, h.z)).toFixed(1), p0: me.mode };
  // مكشوف: بالسباق حالته «يمشي» (الكل يشوفه ويضربه)
  L.steps(30 * 45); const P = G0.M.plaza, end = { mode: h.mode, d: Math.round(Math.hypot(h.x - P.x, h.z - P.z)), y: +(h.y - P.y).toFixed(1) };
  // من الساحة للقمة
  const e1 = C.legs[1].ends[0]; L.me(e1.x + 1.2, e1.z + 0.6, 0); L.steps(2); const n1 = W.match.near(); const rode1 = !!(n1 && n1.id === 'mcable' && W.match.interact('mcable')); L.steps(30 * 70);
  const top = { mode: h.mode, d: Math.round(Math.hypot(h.x - G0.M.x, h.z - G0.M.z)), y: Math.round(h.y - G0.M.HS) };
  for (const p of frozen) p.ai.think = 0;
  return { label, rode, mid, end, rode1, top, pylons: C.legs.map((l) => l.pts.length - 2), over: X.over };
});
ok(!r26.skip && r26.rode && /التلفريك/.test(r26.label) && r26.mid.mode === 'cable' && r26.mid.air > 8 && r26.mid.p0 === 'walk' && r26.end.mode === 'walk' && r26.end.d < 40 && Math.abs(r26.end.y) < 1 && r26.rode1 && r26.top.d < 40 && Math.abs(r26.top.y) < 3,
  `(26) التلفريك: «${r26.label}» ✓، بالهوا ${r26.mid.air} م (مكشوف) ✓، ينزل بالساحة (${r26.end.d} م) ✓، والساحة ← القمة ✓ — أعمدة ${JSON.stringify(r26.pylons)}`);

// (14) حماية الهبوط: 5 ث ما تنضرب
const r14 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, h = W.S.hero, me = X.P[0];
  const sp = L.flat(h.x, h.z), foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk'); L.me(sp.x, sp.z, 0); foe.landT = 5; foe.hp = 100; foe.rootT = 99; L.place(foe, sp.x + 1.2, sp.z);
  const a1 = W.match.attack(); const b1 = foe.hp; foe.landT = 0; L.me(sp.x, sp.z, 0); const a2 = W.match.attack(); foe.rootT = 0; return { a1, b1, a2 };
});
ok(!r14.a1 && r14.b1 === 100 && r14.a2, '(14) النازل هسه محمي 5 ث، وبعدها ينضرب');

// (7) النهاية: اللي بنص الشعاع يلحگ يوصل
const r7 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh; L.reset();
  const T = X.teams.find((t) => !t.won && t.i !== 0); const p = X.P[T.members[0]]; L.full(p); p.mode = 'rope'; p.rider = true;
  const sp = L.flat(p.x, p.z); L.basket('lift', sp.x, sp.z, T.i, { kicked: true }); p.x = sp.x; p.z = sp.z;
  X.t = 2399.5; let overAt = null; for (let k = 0; k < 30 * 20 && !X.over; k++) W.step(1 / 30, {}); overAt = X.t;
  return { overAt: Math.round(overAt - 2400), won: T.won };
});
ok(r7.won > 0 && r7.overAt <= 20, `(7) بالدقيقة 40 كان راكب بنص الشعاع: لحگ ووصل (فريقه فاز) والجولة خلصت بعد ${r7.overAt} ث`);

// 🧭 قطع العقد كلها بأماكن ينوصلها الماشي
const rr = await G(() => { const W = window.__natta.WD, X = W.match.X; const bad = X.items.filter((it) => !W.G.reachable(it.x, it.z)); return { n: X.items.length, bad: bad.length }; });
ok(rr.bad === 0, `🧭 قطع العقد: ${rr.n} قطعة، ${rr.bad} منها بمكان ما ينوصل`);

console.log(errors.length ? '  ✗ أخطاء: ' + errors.slice(0, 5).join(' | ') : '  ✓ بلا أخطاء بالصفحة');
if (errors.length) fails++;
await browser.close(); server.close();
console.log(fails ? `✗ ${fails} فشل` : 'كلشي تمام ✅');
process.exit(fails ? 1 : 0);
