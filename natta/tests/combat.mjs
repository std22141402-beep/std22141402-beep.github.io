// 🔫 فحص المرحلة 3: الدم والدروع والعلاج، الأسلحة والطلقة والاختراق، الوگعة والإنعاش، المركبات، والآليين بالسلاح
// التشغيل: node natta/tests/combat.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = '/tmp/natta-combat';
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
// 🔫 العدّة باللوبي: تختار سلاحين (الثالث يبدّل الأقدم)
const kits = []; for (const g of ['ump', 'm416', 'kar']) { await page.tap('#lbKitBtn', { force: true }); await wait(200); await page.tap(`#kitBody [data-g="${g}"]`, { force: true }); await wait(80); await page.tap('#kitOk', { force: true }); await wait(150); kits.push(await G(() => JSON.parse(localStorage.getItem('natta.v1')).kit.prim.join('+'))); }
const kitOn = await G(() => document.getElementById('lbKitSum').textContent);
ok(kits.join(' | ') === 'kar+ump | ump+m416 | m416+kar' && /الصقر.*البرنو/.test(kitOn), `(0) عدّتك باللوبي (شيت العدّة): ${kits.join(' ← ')} — «${kitOn}»`);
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
// أدوات القتال بالصفحة: عدو جاهز وصافي (ما يتحرك ولا يرمي)، ونرجّع اللاعب لحالة نظيفة
await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, MT = self.NattaWorld3D;
  L.foe = (x, z, extra = {}) => { const tm = new Set([...L.used].map((i) => X.P[i].team)), ok = (p) => p.bot && p.team !== 0 && !L.used.has(p.i); // (ما ناخذ اثنين من نفس الفريق: الزملاء ما يتضاربون)
    const f = X.P.find((p) => ok(p) && !tm.has(p.team) && !X.teams[p.team].won && !W.match.teamComplete(p.team) && (p.mode === 'walk' || p.mode === 'glide' || p.mode === 'fall')) || X.P.find((p) => ok(p) && !tm.has(p.team)) || X.P.find(ok); L.used.add(f.i);
    if (f.ai) Object.assign(f.ai, { want: -1, wantT: -99, calmUntil: 0, order: null }); f.hidden = false; f.noiseT = 0;
    L.place(f, x, z); Object.assign(f, { hp: 100, en: 0, knocks: 0, bleed: 0, landT: 0, rootT: 999, healing: null, reviving: -1, drag: -1, pose: 'stand', speed: 0, vx: 0, vz: 0, helm: { l: 1, d: 80 }, vest: { l: 1, d: 200 } }, extra); f.ai.scanT = 1e9; W.match.test.setFoe(f, null); f.ai.think = 999; return f; };
  L.used = new Set();
  L.clean = () => { const me = X.P[0]; Object.assign(me, { hp: 100, en: 0, knocks: 0, bleed: 0, healing: null, reviving: -1, drag: -1, relT: 0, swapT: 0, fireT: 0, spray: 0, landT: 0, cd: 0, rootT: 0 }); me.helm = { l: 1, d: 80 }; me.vest = { l: 1, d: 200 }; me.heals = { band: 5, kit: 1, drink: 1 }; X.shots.length = 0; W.S.ads = false; };
  L.calm = (x, z, r = 500) => { for (const p of X.P) if (p.bot && !L.used.has(p.i) && Math.hypot(p.x - x, p.z - z) < r && (p.mode === 'walk' || p.mode === 'down' || p.mode === 'drive' || p.mode === 'ride')) { if (p.mode === 'drive') W.match.test.unride ? 0 : 0; p.x += 1500; p.z += 300; p.y = W.G.H(p.x, p.z); if (p.ai) { p.ai.scanT = 1e9; W.match.test.setFoe(p, null); } } };
});

// (1) الأرقام: كم طلقة للوگعة (جدول الدراسة)، ونقص الضرر بالمسافة
const r1 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, NW = self.NattaWorld3D, me = X.P[0];
  const sp = L.flat(X.P[0].x || 0, X.P[0].z || 0); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z);
  const n = (w, reg, lvl) => { const f = L.foe(sp.x + 30, sp.z, { helm: lvl ? { l: lvl, d: NW.ARMOR.helm[lvl] } : null, vest: lvl ? { l: lvl, d: NW.ARMOR.vest[lvl] } : null }); let k = 0; while (f.mode === 'walk' && k < 20) { T.gunDamage(me, f, NW.GUNS[w].dmg * NW.MULT[NW.GUNS[w].cls][reg], reg, w); k++; } const r = k; f.mode = 'walk'; f.hp = 100; L.used.delete(f.i); return r; };
  const out = { m416body2: n('m416', 'body', 2), m416head0: n('m416', 'head', 0), karHead2: n('kar', 'head', 2), karHead3: n('kar', 'head', 3), karBody0: n('kar', 'body', 0), umpHead0: n('ump', 'head', 0), m416body0: n('m416', 'body', 0) };
  const G3 = NW.GUNS.m416; out.fall = +(NW.GUNS.m416.dmg * 0.75).toFixed(2); out.fallGot = 0; { const f = L.foe(sp.x + 30, sp.z, { vest: null, helm: null }); const h0 = f.hp; T.gunDamage(me, f, 41 * 0.75, 'body', 'm416'); out.fallGot = +(h0 - f.hp).toFixed(2); f.hp = 100; L.used.delete(f.i); }
  return out;
});
ok(r1.m416body2 === 5 && r1.m416head0 === 1 && r1.karHead2 === 1 && r1.karHead3 === 2 && r1.karBody0 === 1 && r1.umpHead0 === 2 && r1.m416body0 === 3, `(1) طلقات الوگعة مثل الجدول: الصقر بالجسم (مستوى 2) ${r1.m416body2}، بالراس ${r1.m416head0}؛ البرنو راسية بخوذة 2 = ${r1.karHead2} وبخوذة 3 = ${r1.karHead3}؛ الزنبور راس ${r1.umpHead0}`);

// (2) الطلقة بالمسافة: البرنو على 300 م ← 0.40 ث ونزول 76 سم، والصقر على 300 م ← 0.34 ث و57 سم
const r2 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, me = X.P[0];
  const fly = (w, cur) => { const sp = L.flat(0, 0); L.me(sp.x, sp.z); me.y = W.G.H(sp.x, sp.z) + 400; me.cur = cur; me.guns[cur].mag = 5; me.fireT = 0; X.shots.length = 0; T.shoot(me, 1, 0, 0); const b = X.shots[X.shots.length - 1], y0 = b.y; while (b.d < 300 && X.shots.includes(b)) T.stepShots(1 / 240); return { t: +b.life.toFixed(3), drop: +(y0 - b.y).toFixed(2), d: Math.round(b.d) }; };
  const k = me.guns.findIndex((g) => g.id === 'kar'), m = me.guns.findIndex((g) => g.id === 'm416');
  const r = { kar: k >= 0 ? fly('kar', k) : null, m416: m >= 0 ? fly('m416', m) : null }; me.cur = 0; X.shots.length = 0; return r;
});
ok(r2.kar && Math.abs(r2.kar.t - 0.40) < 0.02 && Math.abs(r2.kar.drop - 0.76) < 0.06 && r2.m416 && Math.abs(r2.m416.t - 0.34) < 0.02 && Math.abs(r2.m416.drop - 0.57) < 0.06, `(2) الطلقة تمشي وتنزل: البرنو 300 م ← ${r2.kar && r2.kar.t} ث و${r2.kar && r2.kar.drop} م، والصقر ← ${r2.m416 && r2.m416.t} ث و${r2.m416 && r2.m416.drop} م`);

// (3) خط النار والمواد: طابوق/طين/حجر يوگف، الخشب يعبر (65%)، القصب يعبر (50%)، الجذع يوگف والتاج يعبر، الشباك المفتوح يعبر، والأرض والماي
const r3 = await G(() => {
  const W = window.__natta.WD, G0 = W.G, T = W.match.test, out = {};
  const thru = (c, dy = 1.2) => { const thin = c.hw < c.hd ? 'u' : 'v', nx = thin === 'u' ? c.c : -c.s, nz = thin === 'u' ? c.s : c.c, y = c.y0 + Math.min(dy, c.h * 0.5); return T.path(c.x - nx * 2.5, y, c.z - nz * 2.5, c.x + nx * 2.5, y, c.z + nz * 2.5); };
  const pick = (part) => G0.colliders.find((c) => c.box && c.part === part && c.y0 != null && c.h > 1.8 && Math.min(c.hw, c.hd) < 0.3 && Math.max(c.hw, c.hd) > 0.8 && Math.abs(c.y0 - G0.H(c.x, c.z)) < 1.5);
  for (const part of ['wall', 'brick', 'stone', 'mud', 'reed', 'wood']) { const c = pick(part); if (!c) { out[part] = 'none'; continue; } const r = thru(c); out[part] = { first: r.hits[0] && r.hits[0].part, k: +r.k.toFixed(2), n: r.hits.length, stop: r.hits.length && !r.hits[r.hits.length - 1].k }; }
  // باب مسدود (خشب) ومفتوح
  { const d = G0.colliders.find((c) => c.door && !c.door.win && !c.door.noLeaf && c.y0 != null && Math.abs(c.y0 - G0.H(c.x, c.z)) < 1); if (d) { const o = d.door.open; d.door.open = false; const a = thru(d); d.door.open = true; const b = thru(d); d.door.open = o; out.door = { shut: a.hits[0] && a.hits[0].part, k: +a.k.toFixed(2), open: b.hits.length ? b.hits[0].part : 'clear' }; } }
  // جذع شجرة: يوگف، وفوكه (التاج) يعبر
  { const h = W.S.hero; G0.ensureVeg(h.x, h.z); const t = G0.colliders.find((c) => c.tree && !c.box && Math.hypot(c.x - h.x, c.z - h.z) < 160); if (t) { const gy = G0.H(t.x, t.z), a = T.path(t.x - 3, gy + 1.2, t.z, t.x + 3, gy + 1.2, t.z), b = T.path(t.x - 3, gy + 9.5, t.z, t.x + 3, gy + 9.5, t.z); out.tree = { trunk: a.hits[0] && a.hits[0].part, canopy: b.hits.length ? b.hits[0].part : 'clear' }; } }
  // الأرض: طلقة لتحت
  { const h = W.S.hero, gy = G0.H(h.x + 20, h.z); const r = T.path(h.x, gy + 30, h.z, h.x + 20, gy - 5, h.z); out.ground = r.hits[0] && r.hits[0].kind; }
  // الماي: البحيرة
  { const lk = G0.I.zones.find((z) => z.id === 'lake'), L = G0.I.lakes && G0.I.lakes[0]; if (L) { const lv = G0.SEA + L.lv, r = T.path(L.x, lv + 20, L.z, L.x + 10, lv - 3, L.z); out.water = r.hits[0] && r.hits[0].kind; } }
  return out;
});
const stopOK = (o) => o && o !== 'none' && o.stop && o.k === 1;
ok([r3.wall, r3.brick, r3.stone].filter((o) => o !== 'none').every(stopOK) && [r3.wall, r3.brick, r3.stone].some((o) => o !== 'none'), `(3أ) الطين والطابوق والحجر يوگفون الطلقة: ${JSON.stringify({ wall: r3.wall, brick: r3.brick, stone: r3.stone })}`);
ok(r3.reed && r3.reed.first === 'reed' && r3.reed.k <= 0.5 && r3.wood && r3.wood.first === 'wood' && Math.abs(r3.wood.k - 0.65) < 0.01, `(3ب) القصب يعبر وينقص للنص (${r3.reed && r3.reed.k})، والخشب يعبر وينقص لـ 65% (${r3.wood && r3.wood.k})`);
ok(r3.door && r3.door.shut === 'door' && Math.abs(r3.door.k - 0.65) < 0.01 && r3.door.open === 'clear', `(3ج) الباب المسدود خشب يعبر وينقص (${r3.door && r3.door.k})، والمفتوح ما يصد (${r3.door && r3.door.open})`);
ok(r3.tree && r3.tree.trunk === 'tree' && r3.tree.canopy === 'clear' && r3.ground === 'ground' && r3.water === 'water', `(3د) الجذع يوگف (${r3.tree && r3.tree.trunk})، والتاج يعبر (${r3.tree && r3.tree.canopy})، والأرض (${r3.ground}) والماي (${r3.water}) يوگفون`);

// (4) الوگعة والنزيف والإنعاش والإجهاز (بالفرق)، والفردي طرد فوري، وآخر واقف
const r4 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, me = X.P[0], out = {};
  const sp = L.flat(X.P[0].x, X.P[0].z); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z);
  const team = X.teams.find((t) => t.i !== 0 && !t.won && t.members.length === 4); const mem = team.members.map((i) => X.P[i]);
  mem.forEach((q, k) => { L.used.add(q.i); L.place(q, sp.x + 20 + k * 3, sp.z + 8); Object.assign(q, { hp: 100, knocks: 0, bleed: 0, landT: 0, rootT: 999, healing: null, reviving: -1 }); q.ai.scanT = 1e9; W.match.test.setFoe(q, null); });
  const [a, b, c, d] = mem;
  a.hp = 5; T.hurt(a, 10, me); out.down = a.mode; out.bleed1 = Math.round(a.bleed / a.bleedRate); // أول وگعة 60 ث
  // الإنعاش 6 ث (والنزيف يوگف)
  L.place(b, a.x + 1.2, a.z); b.rootT = 999; T.startRevive(b, a); const bl0 = a.bleed; L.steps(30 * 3); out.bleedPaused = Math.abs(a.bleed - bl0) < 0.5; L.steps(30 * 3.3); out.revived = a.mode; out.hpAfter = a.hp;
  // ضربة على المنعش توگّفه
  a.hp = 1; T.hurt(a, 5, me); out.bleed2 = Math.round(a.bleed / a.bleedRate); T.startRevive(b, a); L.steps(30); T.hurt(b, 3, me); out.revStop = b.reviving === -1;
  // الإجهاز: الواگع ينضرب بلا درع، والطارد ياخذ +20 طاقة
  me.en = 0; const v0 = a.vest && a.vest.d; T.gunDamage(me, a, 41, 'body', 'm416'); out.noArmor = (a.vest && a.vest.d) === v0; T.gunDamage(me, a, 200, 'body', 'm416'); out.finished = a.mode; out.en = Math.round(me.en);
  // آخر واقف: b و c واگعين، d واقف ← وگّعت d ← الكل ينطرد
  b.hp = 1; T.hurt(b, 5, me); c.hp = 1; T.hurt(c, 5, me); out.bc = [b.mode, c.mode]; d.hp = 1; T.hurt(d, 5, me); out.wipe = mem.map((q) => q.mode);
  // الفردي: الدم صفر = طرد فوري
  const f = L.foe(sp.x + 25, sp.z - 6); X.size = 1; f.hp = 1; T.hurt(f, 5, me); out.solo = f.mode; X.size = 4;
  // الوگعة الثالثة: النزيف أقصر (60 ← 40 ← 25 ← 15)
  const g = L.foe(sp.x + 25, sp.z + 12); const gm = X.teams[g.team].members.map((i) => X.P[i]).find((q) => q !== g), gmm = gm.mode; gm.mode = 'walk'; const bl = []; for (let k = 0; k < 4; k++) { g.mode = 'walk'; g.hp = 1; T.hurt(g, 5, me); bl.push(Math.round(g.bleed / g.bleedRate)); g.bleed = 0; g.mode = 'walk'; } out.bleeds = bl; gm.mode = gmm;
  for (const q of [...mem, f, g]) { q.mode = 'walk'; q.hp = 100; q.outT = 0; q.rootT = 0; q.ai.scanT = 0; }
  return out;
});
ok(r4.down === 'down' && r4.bleed1 === 60 && r4.bleedPaused && r4.revived === 'walk' && r4.hpAfter === 15, `(4أ) الدم صفر بالفرق = وگعة (تنزف ${r4.bleed1} ث)، الإنعاش 6 ث يوگّف النزيف وتقوم بدم ${r4.hpAfter}`);
ok(r4.revStop && r4.noArmor && r4.finished === 'out' && r4.en === 20, `(4ب) ضربة على المنعش توگّفه، الواگع بلا درع، والإجهاز يطرده (+${r4.en} طاقة للطارد)`);
ok(r4.bc.every((m) => m === 'down') && r4.wipe.every((m) => m === 'out'), `(4ج) آخر واحد واقف وگع ← كل الواگعين ينطردون (${r4.wipe.join('، ')})`);
ok(r4.solo === 'out' && r4.bleeds.join() === '60,40,25,15', `(4د) الفردي: الدم صفر = طرد فوري (${r4.solo})؛ النزيف كل وگعة أقصر: ${r4.bleeds.join(' ← ')} ث`);

// (5) العلاج والطاقة: الضماد +10 لحد 75، الإسعاف لحد 75، الصندوق الطبي لحد 100، الطاقة ترجّع دم وتسرّع فوك 60، والرمي يقطع العلاج
const r5 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], MA = W.match, out = {};
  const sp = L.flat(X.P[0].x + 200, X.P[0].z); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z);
  const heal = (id, hp) => { me.hp = hp; me.heals = { band: 3, kit: 2, med: 1, drink: 2, pill: 1 }; me.en = 0; MA.heal(id); L.steps(30 * (self.NattaWorld3D.HEALS[id].t + 0.3)); return Math.round(me.hp); };
  out.band = heal('band', 50); out.bandCap = heal('band', 70); out.kit = heal('kit', 20); out.med = heal('med', 20);
  me.hp = 40; me.heals = { drink: 1, pill: 1 }; MA.heal('pill'); L.steps(30 * 6.3); out.en = Math.round(me.en); MA.heal('drink'); L.steps(30 * 4.3); out.en2 = Math.round(me.en); W.step(1 / 60, {}); out.spdK = +W.S.spdK.toFixed(2); const h0 = me.hp; L.steps(30 * 10); out.regen = +(me.hp - h0).toFixed(1);
  // الرمي يقطع العلاج
  me.hp = 50; me.heals = { band: 2 }; me.en = 0; me.guns[me.cur].mag = 10; MA.heal('band'); L.steps(10); W.match.test.shoot(me, 1, 0, 0); out.cut = !me.healing && me.hp === 50; X.shots.length = 0;
  return out;
});
ok(r5.band === 60 && r5.bandCap === 75 && r5.kit === 75 && r5.med === 100, `(5أ) الضماد 50←${r5.band} (لحد ${r5.bandCap})، الإسعاف ←${r5.kit}، الصندوق الطبي ←${r5.med}`);
ok(r5.en >= 58 && r5.en2 >= 90 && r5.regen > 3 && r5.spdK > 1 && r5.cut, `(5ب) المسكّن +${r5.en} والمشروب ←${r5.en2} طاقة: ترجّع ${r5.regen} دم بـ10 ث وتسرّع (×${r5.spdK})، والرمي يقطع العلاج`);

// (5ج) البوت: دمه واطي ومخزنه نص فاضي — يعبّي أول وبعدين يتعالج (ما يعلگ بين الثنين)، والكيس الفاضي يختفي
const r5c = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], T = W.match.test, NW = self.NattaWorld3D, out = {};
  const x0 = me.x, z0 = me.z, sp = L.flat(X.P[0].x + 260, X.P[0].z - 120); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z);
  const f = L.foe(sp.x + 40, sp.z); Object.assign(f, { hp: 30, en: 0, healing: null, relT: 0, swapT: 0, hitT: 10, heals: { band: 2, kit: 1 } }); f.ai.scanT = 1e9; W.match.test.setFoe(f, null); f.ai.foeVisT = -99;
  const g = f.guns[f.cur], W0 = NW.GUNS[g.id]; g.mag = 1; f.ammo[W0.ammo] = 60;
  L.steps(30 * 12); out.hp = Math.round(f.hp); out.mag = g.mag; out.full = W0.mag; out.kit = f.heals.kit || 0; out.healing = !!f.healing;
  // كيس فاضي (لا عقد ولا علاج) يختفي، وما ينلزم
  const b = { x: sp.x + 3, z: sp.z, y: W.G.H(sp.x + 3, sp.z), items: {}, from: 5, t: X.t, loot: null }; X.bags.push(b); L.steps(45); out.bagGone = !X.bags.includes(b);
  f.hp = 100; f.ai.scanT = 0; L.used.delete(f.i); L.me(x0, z0); return out; // (نرجع لمكاني: الفحوصات الجاية تعتمد عليه)
});
ok(r5c.mag === r5c.full && r5c.hp >= 75 && r5c.kit === 0 && !r5c.healing && r5c.bagGone, `(5ج) البوت دمه 30 ومخزنه 1: عبّى (${r5c.mag}/${r5c.full}) وتعالج (دمه ${r5c.hp}) بلا ما يعلگ، والكيس الفاضي اختفى`);

// (6) الطرد: أغراض العقد كلها + نص العلاج + درع المستوى 2 تطيح بكيس، والسلاح يبقى، والطارد ياخذهم
const r6 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], T = W.match.test, out = {};
  const sp = L.flat(X.P[0].x + 300, X.P[0].z); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z);
  const f = L.foe(sp.x + 1.5, sp.z, { heals: { band: 4, kit: 2, drink: 1 }, helm: { l: 2, d: 150 }, vest: { l: 1, d: 200 } }); f.bag = { [X.c.orders[0].id]: 2 }; const guns = f.guns.map((g) => g.id).join();
  T.eliminate(f, me); const b = X.bags[X.bags.length - 1]; out.items = b && Object.values(b.items).reduce((a, n) => a + n, 0); out.heals = b && b.loot && JSON.stringify(b.loot.heals); out.helm = b && b.loot && b.loot.helm && b.loot.helm.l; out.keptGuns = f.guns.map((g) => g.id).join() === guns; out.keptHeals = JSON.stringify(f.heals);
  me.helm = { l: 1, d: 80 }; me.heals = {}; L.me(b.x + 0.4, b.z); W.step(1 / 60, {}); const n = W.nearInteract(); out.label = n && n.label; if (n && n.id === 'mbag') { W.interact('mbag'); L.steps(30 * 2.5); } out.gotHelm = me.helm && me.helm.l; out.gotHeals = JSON.stringify(me.heals);
  f.mode = 'walk'; f.outT = 0; f.hp = 100; return out;
});
ok(r6.items === 2 && r6.heals === '{"band":2,"kit":1}' && r6.helm === 2 && r6.keptGuns && r6.gotHelm === 2 && r6.gotHeals.includes('"band":2'), `(6) الطرد: ${r6.items} قطع + نص العلاج ${r6.heals} + خوذة 2 بالكيس، والسلاح يبقى؛ أخذتهم «${r6.label}» ← خوذتك ${r6.gotHelm}`);

// (7) سلاحك: الرمي المستمر (~11 بالثانية)، التعبئة تلقائية، المسدس طلقة بكل نقرة، التبديل ياخذ لحظة، والارتداد يرفع الكاميرا
const r7 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], MA = W.match, out = {}, NW = self.NattaWorld3D;
  const sp = L.flat(X.P[0].x - 300, X.P[0].z); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z);
  const k = me.guns.findIndex((g) => g.id === 'm416'); me.cur = k; me.guns[k].mag = 30; me.ammo.a556 = 90; W.cam.init = false; W.cam.pitch = 0.05; W.cam.yaw = 0; W.step(1 / 60, {});
  const p0 = W.cam.pitch; MA.trigger(true); L.steps(30); out.rate = 30 - me.guns[k].mag; out.recoil = +(p0 - W.cam.pitch).toFixed(3); L.steps(30 * 2); MA.trigger(false); out.empty = me.guns[k].mag; out.reloading = me.relT > 0; L.steps(30 * 2.3); out.mag = me.guns[k].mag; out.ammo = me.ammo.a556;
  const kp = me.guns.findIndex((g) => g.id === 'pistol'); MA.swap(kp); out.swapT = +me.swapT.toFixed(2); MA.trigger(true); L.steps(3); MA.trigger(false); out.duringSwap = me.guns[kp].mag; L.steps(20);
  me.guns[kp].mag = 15; for (let i = 0; i < 3; i++) { MA.trigger(true); L.steps(2); MA.trigger(false); L.steps(8); } out.pistolTaps = 15 - me.guns[kp].mag; const mh = me.guns[kp].mag; MA.trigger(true); L.steps(30); MA.trigger(false); out.pistolHold = mh - me.guns[kp].mag;
  MA.swap(k); L.steps(20); X.shots.length = 0; return out;
});
ok(r7.rate >= 10 && r7.rate <= 13 && r7.recoil > 0.02 && r7.empty === 0 && r7.mag === 30 && r7.ammo === 60, `(7أ) الصقر ${r7.rate} طلقة بالثانية، الارتداد يرفع الكاميرا (${r7.recoil})، خلص المخزن ← تعبئة تلقائية (${r7.mag}، الباقي ${r7.ammo})`);
ok(r7.swapT > 0.4 && r7.duringSwap === 15 && r7.pistolTaps === 3 && r7.pistolHold === 1, `(7ب) التبديل ياخذ ${r7.swapT} ث، المسدس: 3 نقرات = ${r7.pistolTaps} طلقات، والضغط المستمر = ${r7.pistolHold}`);

// (8) التصويب: المؤشر من الكاميرا فوك الكتف (الطلقة تروح وين المؤشر)، مساعدة التصويب تسحب ضمن 3° لحد 150 م (وبالقناص بعد 200 م لا)، والرمي التلقائي (مو للقناص)
const r8 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], MA = W.match, out = {};
  const sp = L.flat(X.P[0].x - 600, X.P[0].z + 200); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z, 700);
  const f = L.foe(sp.x + 40, sp.z); W.cam.init = false; const k = me.guns.findIndex((g) => g.id === 'm416'); me.cur = k; me.guns[k].mag = 30;
  // صوّب عليه بالضبط
  const aim = (dyaw = 0) => { const r = W.view.aimRay(), o = r.o, cy = f.y + 1.15; W.cam.yaw = Math.atan2(f.z - o[2], f.x - o[0]) + dyaw; W.cam.pitch = -Math.atan2(cy - o[1], Math.hypot(f.x - o[0], f.z - o[2])); };
  const st = (n, inp) => { for (let i = 0; i < n; i++) W.step(1 / 30, inp); };
  st(20, { ads: true }); for (let i = 0; i < 3; i++) aim(); const hp0 = f.hp; MA.trigger(true); st(6, { ads: true }); MA.trigger(false); st(10, { ads: true }); out.hit = f.hp < hp0 || f.mode !== 'walk'; W.S.ads = false;
  // المساعدة: 2° جنب ← تسحب
  f.hp = 100; f.mode = 'walk'; aim(0.035); const y0 = W.cam.yaw; for (let i = 0; i < 30; i++) W.step(1 / 30, {}); const want = Math.atan2(f.z - W.view.aimRay().o[2], f.x - W.view.aimRay().o[0]); out.pull = Math.abs(W.cam.yaw - want) < Math.abs(y0 - want) - 0.005;
  // القناص على 250 م: ما أكو مساعدة
  const kk = me.guns.findIndex((g) => g.id === 'kar'); me.cur = kk; me.swapT = 0; L.place(f, sp.x + 250, sp.z); f.rootT = 999; aim(0.01); const y1 = W.cam.yaw; for (let i = 0; i < 30; i++) W.step(1 / 30, {}); out.noPullSr = Math.abs(W.cam.yaw - y1) < 1e-4;
  // الرمي التلقائي: الصقر يرمي لمن المؤشر عليه، والبرنو لا
  L.place(f, sp.x + 30, sp.z); f.rootT = 999; me.cur = k; me.swapT = 0; me.guns[k].mag = 30; aim(); for (let i = 0; i < 2; i++) aim(); const m0 = me.guns[k].mag; for (let i = 0; i < 12; i++) W.step(1 / 30, { autoFire: true }); out.autoAr = m0 - me.guns[k].mag;
  me.cur = kk; me.swapT = 0; me.guns[kk].mag = 5; me.fireT = 0; aim(); const m1 = me.guns[kk].mag; for (let i = 0; i < 12; i++) W.step(1 / 30, { autoFire: true }); out.autoSr = m1 - me.guns[kk].mag;
  me.cur = k; f.hp = 100; f.mode = 'walk'; X.shots.length = 0; L.used.delete(f.i); return out;
});
ok(r8.hit && r8.pull && r8.noPullSr, `(8أ) الطلقة تروح وين المؤشر (صابت ${r8.hit})، المساعدة تسحب المؤشر للعدو القريب (${r8.pull})، وبالقناص على 250 م ما تسحب (${r8.noPullSr})`);
ok(r8.autoAr > 0 && r8.autoSr === 0, `(8ب) الرمي التلقائي: الصقر رمى ${r8.autoAr} لمن المؤشر عليه، والبرنو ${r8.autoSr} (القناص بإيدك)`);

// (9) المركبات: إلها دم وتحترگ وتنفجر، السايق ينضرب (راسه وصدره فوك جسم السيارة)، الدعس فوك 50 كم/س يوگّع، والأنواع الجديدة
const r9 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], T = W.match.test, out = {}, VEH = self.NattaWorld3D.VEH;
  out.kinds = [...new Set(X.cars.map((c) => c.kind))].sort().join(',');
  out.boatsOnWater = X.cars.filter((c) => VEH[c.kind].water).every((c) => { const w = W.G.water(c.x, c.z, W.G.H(c.x, c.z) + 0.05); return w && w.level - W.G.H(c.x, c.z) > 0.6; });
  const sp = L.flat(X.P[0].x + 500, X.P[0].z - 300); L.me(sp.x + 30, sp.z + 30); L.clean(); L.calm(sp.x, sp.z);
  const c = X.cars.find((q) => !q.linked && !q.dead && q.kind === 'pickup' && q.driver < 0); Object.assign(c, { x: sp.x, z: sp.z, y: W.G.H(sp.x, sp.z), gy: W.G.H(sp.x, sp.z), yaw: 0, v: 0 });
  const drv = L.foe(sp.x, sp.z); drv.mode = 'drive'; drv.car = c.i; c.driver = drv.i; drv.ai.drive = { wp: null, stuck: 0 }; const st = { x: c.x - 0.42 * 0 + 0.45, z: c.z - 0.42 }; drv.x = st.x; drv.z = st.z; drv.seatY = c.gy + 0.5; drv.y = c.gy + 0.6;
  const side = (y) => T.path(c.x + 0.45, y, c.z - 3, c.x + 0.45, y, c.z + 3).hits[0];
  const hHead = side(drv.seatY + 0.98), hBody = side(c.gy + 0.6); out.head = hHead && hHead.part; out.headReg = hHead && hHead.region; out.body = hBody && hBody.part;
  // دم السيارة: تحترگ وتنفجر، والسايق الآلي ينزل، واللي يمها ينضرب
  const v = L.foe(sp.x + 2.5, sp.z + 2); v.vest = null; const hp0 = c.hp; T.carDamage(c, hp0 + 10, me); out.burning = c.burnT > 0; out.driverOut = drv.mode !== 'drive'; L.steps(30 * 3.8); out.dead = c.dead; out.victim = Math.round(v.hp);
  // الدعس
  const c2 = X.cars.find((q) => !q.linked && !q.dead && q.kind === 'buggy' && q.driver < 0 && q !== c); const sp2 = L.flat(sp.x + 80, sp.z); Object.assign(c2, { x: sp2.x, z: sp2.z, y: W.G.H(sp2.x, sp2.z), gy: W.G.H(sp2.x, sp2.z), yaw: 0 });
  const d2 = L.foe(sp2.x - 5, sp2.z); d2.mode = 'drive'; d2.car = c2.i; c2.driver = d2.i; d2.ai.drive = { wp: null, stuck: 0 };
  const vic = (v2) => { const q = X.P.find((p) => p.bot && p.team !== d2.team && p.team !== 0 && !L.used.has(p.i)); L.used.add(q.i); L.place(q, sp2.x + 1.2, sp2.z); Object.assign(q, { hp: 100, landT: 0, rootT: 999, vest: { l: 1, d: 200 } }); q.ai.scanT = 1e9; c2.v = v2; q.runT = 0; T.runOvers(); c2.v = 0; return q; };
  const slow = vic(8), fast = vic(16); out.slow = [slow.mode, Math.round(slow.hp)]; out.fast = fast.mode;
  for (const p of [drv, d2, v, slow, fast]) { p.mode = 'walk'; p.hp = 100; p.rootT = 0; p.ai.scanT = 0; } c2.driver = -1; d2.car = -1;
  return out;
});
ok(r9.kinds === 'boat,buggy,mash,pickup,tuk' && r9.boatsOnWater, `(9أ) المركبات: ${r9.kinds} — والمشاحيف والزوارق بماي غميج`);
ok(r9.head && r9.head.startsWith('p') && r9.headReg === 'head' && r9.body === 'car', `(9ب) السايق ينضرب: الطلقة على راسه تصيبه (${r9.head}/${r9.headReg})، وعلى جسم السيارة تصيب السيارة (${r9.body})`);
ok(r9.burning && r9.driverOut && r9.dead && r9.victim < 100, `(9ج) دم السيارة خلص ← تحترگ (السايق نزل) وتنفجر بعد 3.5 ث، واللي يمها انضرب (دمه ${r9.victim})`);
ok(r9.slow[0] === 'walk' && r9.slow[1] < 100 && r9.fast === 'down', `(9د) الدعس: 29 كم/س ضرب (دمه ${r9.slow[1]})، و58 كم/س وگّعه (${r9.fast})`);

// (10) تسوق بيكب وتركب مشحوف/زورق، وزملاءك يركبون وياك ويرمون، وإنت تركب ويّا زميلك وترمي بالمسدس والرشاشة بس
const r10 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], MA = W.match, out = {}, VEH = self.NattaWorld3D.VEH, h = W.S.hero;
  L.clean();
  // البيكب
  const pk = X.cars.find((c) => !c.linked && !c.dead && c.kind === 'pickup' && c.driver < 0); L.me(pk.x + Math.cos(pk.yaw + 1.5708) * 2.2, pk.z + Math.sin(pk.yaw + 1.5708) * 2.2); W.step(1 / 60, {}); let n = W.nearInteract(); out.pkLabel = n && n.label; if (n && n.id === 'mcar') W.interact('mcar'); for (let i = 0; i < 90; i++) W.step(1 / 30, {}); out.drive = h.mode; out.vk = W.S.car.vk;
  // زملاءك يركبون بالحوض
  const mates = X.teams[0].members.map((i) => X.P[i]).filter((q) => q.bot); mates.forEach((q, k) => { L.place(q, W.S.car.x + 3 + k, W.S.car.z + 3); Object.assign(q, { hp: 100, healing: null, reviving: -1 }); q.ai.goal = 'guard'; q.ai.scanT = 1e9; }); W.step(1 / 30, {}); W.step(1 / 30, {}); out.boarded = mates.filter((q) => q.mode === 'ride').length;
  W.sim.kickOut(); for (let i = 0; i < 4; i++) W.step(1 / 30, {}); out.unboard = mates.every((q) => q.mode !== 'ride');
  // تركب ويّا زميلك
  const c = X.cars.find((q) => !q.linked && !q.dead && VEH[q.kind].seats >= 2 && !VEH[q.kind].water && q.driver < 0 && q.kind !== 'buggy'); const sp = L.flat(c.x, c.z); Object.assign(c, { x: sp.x, z: sp.z, y: W.G.H(sp.x, sp.z), gy: W.G.H(sp.x, sp.z), v: 0 }); const dm = mates[0]; dm.mode = 'drive'; dm.car = c.i; c.driver = dm.i; dm.ai.wp = { x: c.x + 3000, z: c.z }; dm.ai.drive = { wp: { x: c.x + 3000, z: c.z }, stuck: 0 }; dm.ai.think = 999;
  L.me(c.x + 2.5, c.z + 1); W.step(1 / 60, {}); n = W.nearInteract(); out.rideLabel = n && n.label; if (n && n.id === 'mride') W.interact('mride'); out.ride = [h.mode, me.mode]; out.gunCls = self.NattaWorld3D.GUNS[me.guns[me.cur].id].cls; L.steps(20);
  const kAr = me.guns.findIndex((g) => g.id === 'm416'); me.cur = kAr; me.swapT = 0; me.guns[kAr].mag = 30; MA.trigger(true); L.steps(10); MA.trigger(false); out.arInRide = 30 - me.guns[kAr].mag; out.swappedLight = ['smg', 'pistol'].includes(self.NattaWorld3D.GUNS[me.guns[me.cur].id].cls);
  W.interact('munride'); W.step(1 / 60, {}); out.unride = [h.mode, me.mode]; dm.mode = 'walk'; c.driver = -1; dm.car = -1;
  // المشحوف/الزورق
  const b = X.cars.find((q) => VEH[q.kind].water && !q.dead && q.driver < 0); const gy = W.G.H(b.x, b.z); Object.assign(h, { mode: 'walk', x: b.x + 1.5, z: b.z, y: b.gy - 0.9, air: false, vx: 0, vz: 0 }); Object.assign(me, { x: h.x, z: h.z, y: h.y, mode: 'walk' }); W.step(1 / 60, {}); n = W.nearInteract(); out.boatLabel = n && n.label; if (n && n.id === 'mboat') W.interact('mboat'); out.boat = h.mode; const bx = W.S.boat ? W.S.boat.x : 0, bz = W.S.boat ? W.S.boat.z : 0;
  for (let i = 0; i < 30 * 3; i++) W.step(1 / 30, { jx: 0, jy: 1, mag: 1 }); out.moved = W.S.boat ? Math.round(Math.hypot(W.S.boat.x - bx, W.S.boat.z - bz)) : -1; out.onWater = W.S.boat ? !!W.G.water(W.S.boat.x, W.S.boat.z, W.G.H(W.S.boat.x, W.S.boat.z) + 0.05) : false;
  n = W.nearInteract(); out.outLabel = n && n.label; if (n && n.id === 'mboatout') W.interact('mboatout'); out.left = h.mode; out.boatKind = b.kind;
  return out;
});
ok(r10.drive === 'drive' && r10.vk === 'pickup' && r10.boarded >= 1 && r10.unboard, `(10أ) «${r10.pkLabel}» ← تسوق البيكب، و${r10.boarded} من زملاءك ركبوا بالحوض ونزلوا لمن نزلت`);
ok(r10.ride[0] === 'ride' && r10.ride[1] === 'ride' && r10.arInRide === 0 && r10.swappedLight && r10.unride[0] === 'walk', `(10ب) «${r10.rideLabel}» ← راكب (${r10.ride})، الهجومية ما ترمي (${r10.arInRide}، يبدّل ${r10.swappedLight})، وتنزل (${r10.unride})`);
ok(r10.boat === 'boat' && r10.moved > 5 && r10.onWater && r10.left === 'walk', `(10ج) «${r10.boatLabel}» ← ${r10.boatKind} مشى ${r10.moved} م بالماي، و«${r10.outLabel}»`);

// (11) الآليين بالسلاح: نموذج الدقة (25–55%، نص بآخر المدى، ×0.7 للمتحرك، ×0.5 أول طلقتين)، ما يشوفون من ورا الحيطان، أقصى 3 على هدف، يسمعون ضمن 80 م، والقنص للماهر بس
const r11 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], T = W.match.test, out = {}, NW = self.NattaWorld3D;
  const sp = L.flat(X.P[0].x - 900, X.P[0].z - 400); L.me(sp.x + 650, sp.z + 450); L.clean(); L.calm(sp.x, sp.z, 900);
  const a = L.foe(sp.x, sp.z), q = L.foe(sp.x + 40, sp.z); a.rootT = 999;
  const W4 = NW.GUNS.m416; a.skill = 0; a.ai.shots = 5; out.base0 = +T.hitChance(a, q, 0, W4).toFixed(3); a.skill = 1; out.base1 = +T.hitChance(a, q, 0, W4).toFixed(3); out.far = +T.hitChance(a, q, W4.max, W4).toFixed(3);
  q.vx = 3; out.moving = +T.hitChance(a, q, 0, W4).toFixed(3); q.vx = 0; a.ai.shots = 0; out.first = +T.hitChance(a, q, 0, W4).toFixed(3);
  // ما يشوف من ورا الحايط: نحط حايط طابوق/طين بيناتهم
  const wall = W.G.colliders.find((c) => c.box && (c.part === 'wall' || c.part === 'brick') && c.y0 != null && c.h > 2.2 && Math.max(c.hw, c.hd) > 2 && Math.min(c.hw, c.hd) < 0.3 && Math.abs(c.y0 - W.G.H(c.x, c.z)) < 0.6);
  if (wall) { const thin = wall.hw < wall.hd ? 'u' : 'v', nx = thin === 'u' ? wall.c : -wall.s, nz = thin === 'u' ? wall.s : wall.c;
    L.place(a, wall.x - nx * 3, wall.z - nz * 3); L.place(q, wall.x + nx * 3, wall.z + nz * 3); a.rootT = 999; q.rootT = 999; a.ai.want = q.i; a.ai.wantT = X.t; W.match.test.setFoe(a, null); a.ai.scanT = 0; T.botScan(a); out.wallBlind = a.ai.foe === -1;
    // يسمع الرمي (ضمن 80 م) حتى من ورا الحايط
    a.aggro = 0.8; a.ai.want = -1; q.shotT = X.t; T.botScan(a); out.heard = a.ai.want === q.i; }
  // مكشوف: يشوفه
  L.place(a, sp.x, sp.z); L.place(q, sp.x + 40, sp.z); a.rootT = 999; q.rootT = 999; a.ai.want = q.i; a.ai.wantT = X.t; W.match.test.setFoe(a, null); T.botScan(a); out.sees = a.ai.foe === q.i;
  // أقصى 3 آليين على نفس الهدف
  const sh = []; for (let k = 0; k < 6; k++) { const b = X.P.find((p) => p.bot && p.team !== q.team && p.team !== 0 && p !== a && !L.used.has(p.i)); L.used.add(b.i); const an = k * 1.05; L.place(b, q.x + Math.cos(an) * 30, q.z + Math.sin(an) * 30); Object.assign(b, { rootT: 999, hp: 100, landT: 0 }); b.ai.want = q.i; b.ai.wantT = X.t; W.match.test.setFoe(b, null); b.ai.scanT = 1e9; sh.push(b); }
  for (const b of sh) T.botScan(b); out.aimers = X.aim[q.i]; out.locked = sh.filter((b) => b.ai.foe === q.i).length;
  for (const b of sh) { T.setFoe(b, null); b.mode = 'walk'; b.rootT = 0; b.ai.scanT = 0; }
  // القنص: البرنو على 300 م بس للماهر (0.7 فما فوك)
  const sn = (skill) => { L.place(q, sp.x + 300, sp.z); q.rootT = 999; q._tgx = q.x; q._tgz = q.z; q._tg = 0; /* (بلا حشيش طويل: الفحص عن الرمي مو الاختفاء) */ a.skill = skill; a.guns = [{ id: 'kar', mag: 5, scope: '8x' }, { id: 'pistol', mag: 15, scope: '1x' }]; a.cur = 0; a.ammo.a762 = 20; a.ai.want = q.i; a.ai.wantT = X.t; T.setFoe(a, null); T.setFoe(a, q); a.ai.foeVisT = X.t; a.ai.readyT = 0; a.ai.pauseT = 0; a.fireT = 0; a.swapT = 0; X.shots.length = 0; const m0 = a.guns[0].mag; a.ai.scanT = 99; /* (بلا فحص جديد: آلي ثاني يمر قريب چان يخطف الهدف ⇒ نتيجة عشوائية) */ for (let i = 0; i < 20; i++) T.botGun(a, 0.05); return { foe: a.ai.foe === q.i, shot: m0 - a.guns[0].mag }; };
  out.snLow = sn(0.5); out.snHigh = sn(0.9);
  // معركة بعيدة عنك (+600 م): بالنتيجة، بلا رصاص فعلي
  L.place(q, sp.x + 60, sp.z); q.rootT = 999; q._tgx = q.x; q._tgz = q.z; q._tg = 0; /* (بلا حشيش طويل: الفحص عن الرمي مو الاختفاء) */ q.hp = 100; q.mode = 'walk'; a.skill = 0.9; a.guns = [{ id: 'm416', mag: 30, scope: '4x' }, { id: 'pistol', mag: 15, scope: '1x' }]; a.cur = 0; a.ammo.a556 = 120; T.setFoe(a, null); a.ai.want = q.i; a.ai.wantT = X.t; T.setFoe(a, q); a.ai.foeVisT = X.t; X.shots.length = 0; a.ai.readyT = 0; a.ai.farNext = 0; a.ai.pauseT = 0; a.fireT = 0; a.swapT = 0; a.relT = 0; a.ai.scanT = 99; /* (بلا فحص جديد يخطف الهدف) */
  for (let i = 0; i < 80; i++) T.botGun(a, 0.05); out.farShots = X.shots.length; out.farDmg = 100 - Math.round(q.hp) + (q.mode !== 'walk' ? 100 : 0); out.dist = Math.round(Math.hypot(me.x - a.x, me.z - a.z));
  for (const p of [a, q]) { p.mode = 'walk'; p.hp = 100; p.rootT = 0; p.ai.scanT = 0; T.setFoe(p, null); }
  return out;
});
ok(Math.abs(r11.base0 - 0.25) < 0.001 && Math.abs(r11.base1 - 0.55) < 0.001 && Math.abs(r11.far - 0.275) < 0.001 && Math.abs(r11.moving - 0.385) < 0.001 && Math.abs(r11.first - 0.275) < 0.001, `(11أ) نموذج الدقة: ${r11.base0}–${r11.base1}، بآخر المدى ${r11.far}، الهدف يتحرك ${r11.moving}، أول طلقتين ${r11.first}`);
ok(r11.wallBlind && r11.heard && r11.sees, `(11ب) العدالة: ما يشوف من ورا الحايط (${r11.wallBlind})، بس يسمع الرمي ضمن 80 م (${r11.heard})، والمكشوف يشوفه (${r11.sees})`);
ok(r11.aimers <= 3 && r11.locked <= 3, `(11ج) أقصى 3 آليين على نفس الهدف (${r11.locked} من 6)`);
ok(!r11.snLow.shot && r11.snHigh.shot >= 1, `(11د) القنص على 300 م: المهارة 0.5 ما يرمي (${r11.snLow.shot})، و0.9 يرمي (${r11.snHigh.shot})`);
ok(r11.farShots === 0 && r11.farDmg > 0 && r11.dist > 600, `(11هـ) معركة بعيدة عنك (${r11.dist} م): بالنتيجة كل ثانيتين، ${r11.farShots} رصاص فعلي، والضرر ${r11.farDmg}`);

// (12) الصناديق تعطي رصاص وعلاج، والواجهة: زر الرمي والمنظار والتعبئة والعلاج والأسلحة والدم والدرع
await G(() => { const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0]; L.clean(); const sp = L.flat(X.P[0].x, X.P[0].z); L.me(sp.x, sp.z); L.calm(sp.x, sp.z); me.landT = 0; me.cur = me.guns.findIndex((g) => g.id === 'm416'); me.guns[me.cur].scope = '4x'; });
await fast(1); await wait(1500);
const r12 = await G(() => { const $ = (id) => document.getElementById(id), vis = (id) => { const e = $(id); return !!e && !e.hidden && e.offsetParent !== null; }; return { fire: vis('fireBtn'), ads: vis('adsBtn'), rel: vis('relBtn'), heal: vis('healBtn'), slots: document.querySelectorAll('#gunBar .gs').length, hp: vis('hpBox'), hpTxt: $('hpTxt').textContent, arm: $('armH').textContent + ' ' + $('armV').textContent, ammo: (document.querySelector('#gunBar .gs.on b') || {}).textContent }; });
ok(r12.fire && r12.ads && r12.rel && r12.heal && r12.slots === 3 && r12.hp && r12.hpTxt === '100', `(12أ) الواجهة: زر الرمي والمنظار والتعبئة والعلاج، 3 أسلحة (${r12.ammo})، الدم ${r12.hpTxt} والدرع ${r12.arm}`);
await page.tap('#adsBtn', { force: true }); await wait(2500);
const r12b = await G(() => ({ ads: window.__natta.WD.S.ads, fov: Math.round(window.__natta.WD.camera.fov) }));
await shot('12-ads'); await page.tap('#adsBtn', { force: true }); await wait(800);
ok(r12b.ads && r12b.fov < 40, `(12ب) زر المنظار يقرّب (زاوية الكاميرا ${r12b.fov}°)`);
await page.touchscreen.tap(1, 1).catch(() => {});
const r12c = await G(() => { const W = window.__natta.WD, X = W.match.X, me = X.P[0], L = window.__lh; const c = X.crates.find((q) => !q.taken && !q.house); L.me(c.x + 0.8, c.z); const a0 = Object.values(me.ammo).reduce((a, b) => a + b, 0), h0 = Object.values(me.heals).reduce((a, b) => a + b, 0); W.step(1 / 60, {}); const n = W.nearInteract(); if (n && n.id === 'mcrate') W.interact('mcrate'); return { label: n && n.label, ammo: Object.values(me.ammo).reduce((a, b) => a + b, 0) - a0, heals: Object.values(me.heals).reduce((a, b) => a + b, 0) - h0 }; });
ok(r12c.ammo > 0 && r12c.heals > 0, `(12ج) «${r12c.label}» ← +${r12c.ammo} رصاص و+${r12c.heals} علاج`);
await fast(1e-6);

console.log(errors.length ? '  ✗ أخطاء: ' + errors.slice(0, 5).join(' | ') : '  ✓ بلا أخطاء بالصفحة');
if (errors.length) fails++;
await browser.close(); server.close();
console.log(fails ? `✗ ${fails} فشل` : 'كلشي تمام ✅');
process.exit(fails ? 1 : 0);
