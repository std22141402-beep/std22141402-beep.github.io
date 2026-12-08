// ⚔️ فحص «سباق أبو جاسم»: 100 لاعب، الفرق، القفز، الجمع، الصراع، الشعلة وشعاع السحب، الفوز والاحتفال، الفلوس، الطلب الخاص، العجاجة، الليل والطقس، العلامات، البكبات بطول وسرعة حقيقية، سباحة، حيوانات، لوحة طلبات التاجر، التاجر بالقمة، خريطة.
// التشغيل: node natta/tests/match.mjs   (الصور بـ /tmp/natta-match)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = '/tmp/natta-match';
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
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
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
// 2.1) الواجهة: زر السباق ← الاختيارات ← البداية
ok(await G(() => window.__natta.state === 'lobby' && !document.getElementById('lobby').hidden && !document.getElementById('lbStart').hidden), '☁️ اللوبي: زر «ابدأ» السباق');
ok(await G(() => document.querySelectorAll('#lbMode button').length === 3 && !document.getElementById('lbOpts') && !document.getElementById('lbPanel')), 'اختيار الوضع بس (فردي/ثنائي/رباعي): لا وقت ولا طقس ولا «منو يصعد» (نهار صافي، واللعب يقرر منو يصعد)');
await page.tap('#lbMode [data-v="squad"]', { force: true }); await wait(150);
await G(() => { window.__mseed = 777; });
await page.tap('#lbStart', { force: true });
ok(await until(() => window.__natta.state === 'world' && window.__natta.WD.S.match, 60000), 'السباق بدا');
await fast(1e-6); // الوقت يمشي بس بخطواتنا (حتى الفحص يطلع نفسه كل مرة)
await wait(600); await shot('01-lobby');
const st = await G(() => { const W = window.__natta.WD, X = W.match.X; return { n: X.P.length, teams: X.teams.length, size: X.size, mode: W.S.hero.mode, sky: X.P.every((p) => p.mode === 'sky'), hud: !document.getElementById('mhud').hidden, cars: X.cars.filter((c) => !self.NattaWorld3D.VEH[c.kind].water).length, boats: X.cars.filter((c) => self.NattaWorld3D.VEH[c.kind].water).length, kinds: new Set(X.cars.map((c) => c.kind)).size, crates: X.crates.length, orders: X.c.orders.map((q) => self.NattaWorld3D.orders.byId[q.id].tier).join(''), legend: X.items.filter((i) => i.tier === 3).length, obj: W.objective() }; });
ok(st.n === 100 && st.teams === 25 && st.size === 4 && st.sky && st.mode === 'sky' && st.hud, `👥 100 لاعب = 25 فريق × 4، الكل بساحة السماء، والشريط يبين`);
ok(st.orders === '001123' && st.legend === 3, `📦 عقد السباق: 2 عادي + 2 نادر + ملحمي + أسطوري، والأسطوري 3 قطع بس بالجزيرة (= 3 فايزين)`);
ok(st.cars === 30 && st.boats >= 3 && st.kinds >= 3 && st.crates >= 60, `🛻 ${st.cars} مركبة (${st.kinds} أنواع: بجي/بيكب/ستوتة) و${st.boats} مشاحيف وزوارق بالماي، و🧰 ${st.crates} صندوق`);
// القفز مقفول بأول دقيقة
const lock = await G(() => { const W = window.__natta.WD, h = W.S.hero, SKY = W.G.SKY, pa = SKY.PADS[0]; h.lx = Math.cos(pa) * (SKY.R + SKY.PAD_L - 1); h.lz = Math.sin(pa) * (SKY.R + SKY.PAD_L - 1); for (let i = 0; i < 90; i++) W.step(1 / 30, { jy: 1, jx: 0, mag: 1 }); return h.mode; });
ok(lock === 'sky', '🔒 القفز مقفول بأول دقيقة (اقرا العقد)');
// 2.2) الآليين: ينطّون، ينزلون، يجمعون، يسوقون
const ai = await G(() => { const W = window.__natta.WD, X = W.match.X; let carIn = 0; for (let n = 0; n < 30 * 330; n++) for (const e of W.step(1 / 30, {})) if (e[0] === 'mCarIn') carIn++; const modes = {}; for (const p of X.P) modes[p.mode] = (modes[p.mode] || 0) + 1; const reAir = X.P.filter((p) => (p.mode === 'glide' || p.mode === 'fall') && p.outs > 0).length; return { t: Math.round(X.t), modes, reAir, picks: X.items.filter((i) => i.taken).length, carIn, player: W.S.hero.mode }; });
ok(ai.player !== 'sky', `🪂 نافذة القفز خلصت ونطّوك (${ai.player})`);
ok((ai.modes.walk || 0) + (ai.modes.drive || 0) + (ai.modes.ride || 0) + (ai.modes.down || 0) + ai.reAir > 75 && ai.picks > 15 && ai.carIn > 0, `🤖 الآليين نزلوا (${JSON.stringify(ai.modes)}، منهم ${ai.reAir} بالهوا راجعين بعد طرد)، لگوا ${ai.picks} غرض، وركبوا البكبات ${ai.carIn} مرة`);
// 2.3) الصراع: ضربة، وگعة، كيس، سرقة، أدوات، وحرس السلّة
const cb = await G(() => {
  const W = window.__natta.WD, X = W.match.X, MA = W.match, h = W.S.hero, me = X.P[0];
  Object.assign(me, { mode: 'walk', knocks: 0, hp: 100, outT: 0, rejumpOK: false }); // (لو الآليين وگّعوه وهو واكف ينتظر)
  const flat = (p) => !W.G.houseAt(p.x, p.z, 8) && Math.abs(p.y - W.G.H(p.x, p.z)) < 0.4 && !W.G.water(p.x, p.z, W.G.H(p.x, p.z) + 0.05) && Math.abs(W.G.H(p.x - 1.6, p.z) - W.G.H(p.x, p.z)) < 0.5; // (عدو على أرض مفتوحة ومستوية: مو فوك سطح ولا بالماي)
  const foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk' && flat(p)) || X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk'); foe.bag = { [X.c.orders[0].id]: 2 }; foe.ai.calmUntil = 1e9; foe.aggro = 0; foe.skill = 0; foe.ai.scanT = 1e9; foe.hp = 100; const fx = foe.x, fz = foe.z; foe.pose = 'stand'; foe.landT = 0; for (const i of X.teams[foe.team].members) { const q = X.P[i]; if (q !== foe && (q.mode === 'walk' || q.mode === 'drive' || q.mode === 'down')) { q.x += 1500; q.z += 400; q.y = W.G.H(q.x, q.z); q.reviving = -1; q.drag = -1; } } // (زملاءه بعاد: محد ينعشه) for (const g of me.guns) g.mag = 0; for (const k in me.ammo) me.ammo[k] = 0; // (بلا رصاص: باللكمات)
  Object.assign(h, { mode: 'walk', x: fx - 1.6, z: fz, y: W.G.H(fx - 1.6, fz) + 0.05, air: false, vx: 0, vz: 0, face: 0 }); W.sim.step(1 / 60, {});
  let hits = 0, ev = [], down = false; for (let k = 0; k < 60 && (foe.mode === 'walk' || foe.mode === 'down'); k++) { foe.x = fx; foe.z = fz; foe.ai.wp = null; h.face = Math.atan2(foe.z - h.z, foe.x - h.x); me.face = h.face; const cd0 = me.cd, at = MA.attack(); if (at) hits++; if (foe.mode === 'down') { down = true; (self.__dl = self.__dl || []).push([k, at, +cd0.toFixed(2), +Math.hypot(foe.x - me.x, foe.z - me.z).toFixed(2), +(foe.y - me.y).toFixed(2), me.rootT, me.chan && me.chan.kind, me.mode, +(h.face).toFixed(2), +Math.atan2(foe.z - me.z, foe.x - me.x).toFixed(2), Math.round(foe.bleed)]); } for (let j = 0; j < 24; j++) { foe.x = fx; foe.z = fz; foe.cd = 9; me.hp = 100; ev = ev.concat(W.step(1 / 30, {})); } }
  const bag = X.bags.find((b) => Math.hypot(b.x - fx, b.z - fz) < 3);
  let took = false; if (bag) { Object.assign(h, { x: bag.x + 0.5, z: bag.z, y: W.G.H(bag.x + 0.5, bag.z) + 0.05, air: false, vy: 0 }); W.step(1 / 60, {}); const n = W.nearInteract(); if (n && n.id === 'mbag') { W.interact('mbag'); const t0 = !X.bags.includes(bag); for (let k = 0; k < 140; k++) { Object.assign(h, { vx: 0, vz: 0 }); W.step(1 / 60, {}); } took = !t0 && !X.bags.includes(bag); } } // (11) السرقة تاخذ ثانيتين، مو فورية
  // أداة من صندوق
  const c = X.crates.find((q) => !q.taken); h.x = c.x + 0.8; h.z = c.z; h.y = W.G.H(h.x, h.z) + 0.05; h.air = false; h.vy = 0; me.bag = {}; W.step(1 / 60, {}); const nc = W.nearInteract(); if (nc && nc.id === 'mcrate') W.interact('mcrate');
  return { hits, down, out: foe.mode === 'out', bag: !!bag, took, steal: me.stats.steals, tool: me.tools.length, pts: me.pts, dbg: { dl: (self.__dl || []).slice(0, 8), fm: foe.mode, hp: Math.round(foe.hp), bl: Math.round(foe.bleed || 0), me: me.mode, ev: ev.filter((e) => /^m(Down|Out|Dmg|Revived|Hit)/.test(e[0]) && (e[1] === foe.i || e[2] === foe.i)).slice(-6) } };
});
ok(cb.hits >= 4 && cb.down && cb.out, `🤼 بلا رصاص: ${cb.hits} لكمة وگّعت العدو وكمّلت عليه (انطرد)` + (cb.out ? '' : ' ' + JSON.stringify(cb.dbg)));
ok(cb.bag && cb.took && cb.steal >= 1, `🎒 طاح منه كيس وأخذته — سرقة (+نقاط ${Math.round(cb.pts)})`);
ok(cb.tool === 1, '🧰 أخذت أداة من صندوق');
await shot('02-fight');
// 2.4) الرجعة للسما بالتنافس: نكمّل عقد فريقك، الشعلة (من الدقيقة 8)، السلّة، الحرس، الصعود، الفوز والاحتفال
const rs = await G(() => {
  const W = window.__natta.WD, X = W.match.X, MA = W.match, h = W.S.hero, me = X.P[0], T = X.teams[0];
  Object.assign(me, { mode: 'walk', knocks: 0, hp: 100, outT: 0 }); Object.assign(h, { mode: 'walk', air: false, vy: 0, y: W.G.H(h.x, h.z) + 0.05 });
  const early = (() => { if (X.t >= self.NattaWorld3D.MT.FLARES) return null; for (const q of X.c.orders) me.bag[q.id] = q.need; return W.nearInteract(); })();
  let ev = []; while (X.t < self.NattaWorld3D.MT.FLARES + 2) ev = ev.concat(W.step(1 / 30, {}));
  for (const q of X.c.orders) me.bag[q.id] = q.need; for (const i of T.members) if (i) X.P[i].bag = {};
  const wz = W.G.I.zones.find((z) => z.id === 'wheat'); Object.assign(h, { mode: 'walk', x: wz.x, z: wz.z, y: W.G.H(wz.x, wz.z) + 0.05, air: false }); me.mode = 'walk'; W.step(1 / 60, {});
  const n1 = W.nearInteract(); W.interact('flare'); X.flares.sort((a, b) => (a.team === 0 ? -1 : 1)); // نخلي شعلتك أول بالطابور
  for (let k = 0; k < 30 * 200 && !(X.basket && X.basket.team === 0 && X.basket.st === 'wait'); k++) { Object.assign(h, { x: wz.x, z: wz.z, y: W.G.H(wz.x, wz.z) + 0.05, mode: 'walk' }); me.bal = 100; ev = ev.concat(W.step(1 / 30, {})); }
  const B = X.basket; Object.assign(h, { x: B.x + 1, z: B.z, y: B.gy + 0.05, mode: 'walk' }); W.step(1 / 60, {});
  // حرس أبو جاسم يم السلّة
  const foe = X.P.find((p) => p.bot && p.team !== 0 && p.mode === 'walk'); Object.assign(foe, { x: B.x - 1.5, z: B.z, y: B.gy }); foe.face = Math.atan2(me.z - foe.z, me.x - foe.x); const b0 = me.bal; foe.cd = 0; W.match.X && (foe.hitT = 0);
  const n2 = W.nearInteract(); if (n2 && n2.id === 'mboard') W.interact(n2.id); const rider = me.rider, held = h.mode === 'basket'; // ✨ توگف بالشعاع = ينسحب بلا زر
  let win = null, t0 = X.t; for (let k = 0; k < 30 * 80 && !win; k++) { for (const e of W.step(1 / 30, {})) if (e[0] === 'mWin' && e[1] === 0) win = e; }
  return { early: early && early.label, n1: n1 && n1.label, rider, held, win: !!win, rank: win && win[2], t: Math.round(X.t - t0), mode: h.mode, won: T.won, cheer: X.cheerUntil };
});
ok(rs.early && rs.early.includes('بعد'), `🔒 قبل الدقيقة 16: «${rs.early}»`);
ok(rs.n1 && rs.n1.includes('الشعلة') && rs.rider && rs.held, `🎆 «${rs.n1}» ← الجزيرة جت ← ✨ وگفت بالشعاع وسحبك بلا زر (بس الحامل)`);
ok(rs.win && rs.rank >= 1 && rs.won && rs.mode === 'sky', `☁️ صعدت ورجعت للسما بـ ${rs.t} ث — فريقك بالمركز ${rs.rank} 🏆`);
await G(() => window.__natta.worldEvent('mWin', [0, 1, [0]])); await wait(1500); await shot('03-win');
ok(await G(() => document.getElementById('banner').textContent.includes('المركز') || !!window.__natta.WD.match.X.cheerUntil), '🎉 احتفال: بانر المركز، ألعاب نارية، والناس بالساحة تهلهل');
// 2.12) الشاهد: فريقك فاز ← تتفرّج
ok(await G(() => !document.getElementById('specBtn').hidden), '👁️ زر «تفرّج» يطلع بعد الفوز');
await page.tap('#specBtn', { force: true }); await wait(400);
ok(await G(() => { const f = window.__natta.WD.S.focus; return !!(f && f.x != null); }), '👁️ الكاميرا تتبع لاعب ثاني');
// 2.13) العلامات: زملاؤك الآليين يستجيبون
const pg = await G(() => { const W = window.__natta.WD, MA = W.match; const X = MA.X; X.teams[0].won = 0; const h = W.S.hero, wz = W.G.I.zones.find((z) => z.id === 'wheat'); Object.assign(h, { mode: 'walk', x: wz.x + 40, z: wz.z, y: W.G.H(wz.x + 40, wz.z) + 0.05, air: false }); W.step(1 / 60, {}); for (const i of X.teams[0].members) { const p = X.P[i]; if (p.bot) { p.mode = 'walk'; p.hp = 100; p.healing = null; p.reviving = -1; p.ai.scanT = 1e9; p.ai.foe = -1; p.x = X.P[0].x + 30; p.z = X.P[0].z; p.y = W.G.H(p.x, p.z); } } X.P[0].mode = 'walk'; let chat = 0; MA.ping('come'); for (let k = 0; k < 30 * 8; k++) for (const e of W.step(1 / 30, {})) if (e[0] === 'mChat') chat++; const d = X.teams[0].members.filter((i) => i).map((i) => Math.round(Math.hypot(X.P[i].x - X.P[0].x, X.P[i].z - X.P[0].z))); X.teams[0].won = 1; W.sim.enterSky(); return { chat, d, pings: X.pings.length }; });
ok(pg.pings >= 1 && pg.d.filter((d) => d < 12).length >= 2, `📣 «تعالوا»: الزملاء جو يمّك (${pg.d.join('، ')} م)${pg.chat ? ' وردّوا برسائل 💬' : ''}`);
// 2.5) الطلب الخاص + 2.9) العجاجة + 2.6) الفلوس والنتائج
const fin = await G(() => { const W = window.__natta.WD, X = W.match.X; let sp = null, spEnd = null; const r0 = X.storm.r; for (let k = 0; k < 30 * 2300 && !X.over; k++) for (const e of W.step(1 / 30, {})) { if (e[0] === 'mSpecial') sp = X.t; if (e[0] === 'mSpecialEnd') spEnd = e[1]; } return { sp: sp && Math.round(sp), spEnd, storm: Math.round(X.storm.r), why: X.result && X.result.why, tEnd: Math.round(X.t), stormEnd: Math.round(W.match.stormR(2399)), over: X.over, res: X.result && { mine: X.result.mine.won, coins: X.result.mine.shares.find((s) => s.i === 0).coins, pot: X.result.mine.pot, sum: X.result.mine.shares.reduce((a, s) => a + s.coins, 0) } }; });
ok(fin.sp >= 1080 && fin.sp <= 1390, `🎯 الطلب الخاص انبث بالدقيقة ${(fin.sp / 60).toFixed(1)} (${fin.spEnd >= 0 ? 'فريق سلّمه' : 'محد لحگ'})`);
ok(fin.why === 'three' ? fin.stormEnd <= 400 : fin.storm <= 400, fin.why === 'three' ? `🌪️ 3 فرق فازت بالدقيقة ${(fin.tEnd / 60).toFixed(0)} فخلصت الجولة بدري (العجاجة كانت ${fin.storm} م، وبالنهاية تضيق لـ ${fin.stormEnd} م)` : `🌪️ العجاجة ضيّقت لـ ${fin.storm} م بالنهاية`);
ok(fin.over && fin.res && fin.res.mine >= 1 && fin.res.coins > 0 && Math.abs(fin.res.sum - fin.res.pot) < 10, `💰 الجائزة ${fin.res && fin.res.pot} انقسمت حسب المساهمة (مجموع الحصص ${fin.res && fin.res.sum})، وحصتك ${fin.res && fin.res.coins} 🪙`);
await fast(1);
ok(await until(() => !document.getElementById('mres').hidden, 8000), '🏁 شاشة النتائج: المركز، جدول الفريق (لگى/سرق/وگّع/نقاط/فلوس)، والفايزين');
await shot('04-results');
// 2.10) فردي — نهار صافي دائماً
await page.tap('#mResHome', { force: true }); await wait(400);
ok(await G(() => window.__natta.state === 'lobby' && !document.getElementById('lobby').hidden && !window.__natta.WS), '🏠 «رجوع» يرجعك للوبي');
const env = await G(() => { const N = window.__natta; N.startWorld({ fresh: true, noSky: true, match: { mode: 'solo', seed: 5 } }); return true; });
await until(() => window.__natta.WD.S.match, 20000);
await G(() => { const W = window.__natta.WD; for (let n = 0; n < 30 * 160; n++) W.step(1 / 30, {}); W.cam.init = false; });
await wait(1500); await shot('05-solo-day');
const en = await G(() => { const W = window.__natta.WD, X = W.match.X, h = W.S.hero; return { n: X.P.length, teams: X.teams.length, wet: W.G.wetState.wet, kind: W.G.groundKind(h.x, h.z, h.y), rain: getComputedStyle(document.getElementById('mrain')).opacity, night: !!X.night }; });
ok(en.n === 100 && en.teams === 100, '👤 فردي: 100 لاعب كل واحد لحاله');
ok(!en.wet && !(+en.rain > 0) && !en.night, `☀️ نهار صافي: لا مطر ولا ليل (الأرض «${en.kind}»)`);
await G(() => { window.__natta.leaveWorld(); });
ok(await G(() => !window.__natta.WD.G.wetState.wet && !window.__natta.WD.S.match), '↩️ لمن تطلع: السباق ينتهي');

console.log(errors.length ? '  ✗ أخطاء: ' + errors.slice(0, 5).join(' | ') : '  ✓ بلا أخطاء بالصفحة');
if (errors.length) fails++;
await browser.close(); server.close();
console.log(fails ? `✗ ${fails} فشل` : 'كلشي تمام ✅');
process.exit(fails ? 1 : 0);
