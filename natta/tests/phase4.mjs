// 💣💵 فحص المرحلة 4: الأسلحة الـ 14، القنابل الأربع، العدّة، الاقتصاد (الفلوس والغنائم والبسطات والإمداد والمطلوب)، وأوامر الفريق والإشارات
// التشغيل: node natta/tests/phase4.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = '/tmp/natta-p4';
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
// (0) 🎒 العدّة باللوبي: سلاحين من أي فئة + منظار لكل واحد + قنبلتين
await page.tap('#lbKitBtn', { force: true }); await wait(250);
const k0 = await G(() => ({ open: !document.getElementById('kitSheet').hidden, guns: document.querySelectorAll('#kitBody [data-g]').length, nades: document.querySelectorAll('#kitBody [data-n]').length }));
await page.tap('#kitBody [data-g="akm"]', { force: true }); await wait(80); await page.tap('#kitBody [data-g="s12k"]', { force: true }); await wait(80);
await page.tap('#kitBody [data-s="akm"][data-v="2x"]', { force: true }); await wait(80); await page.tap('#kitBody [data-n="1"][data-v="molo"]', { force: true }); await wait(80);
await shot('00-kit');
await page.tap('#kitOk', { force: true }); await wait(200);
const k1 = await G(() => ({ kit: JSON.parse(localStorage.getItem('natta.v1')).kit, sum: document.getElementById('lbKitSum').textContent, closed: document.getElementById('kitSheet').hidden }));
ok(k0.open && k0.guns === 11 && k0.nades === 8 && k1.closed && k1.kit.prim.join('+') === 'akm+s12k' && k1.kit.sc.akm === '2x' && k1.kit.nades.join('+') === 'frag+molo' && /الكلاشن/.test(k1.sum),
  `(0) شيت العدّة: ${k0.guns} سلاح رئيسي و${k0.nades / 2} قنابل ← ${k1.kit.prim.join('+')} (منظار الكلاشن ${k1.kit.sc.akm}) وقنابل ${k1.kit.nades.join('+')} — «${k1.sum}»`);
await G(() => { window.__mseed = 4242; });
await page.tap('#lbStart', { force: true });
ok(await until(() => window.__natta.state === 'world' && window.__natta.WD.S.match, 60000), 'السباق بدا');
await fast(1e-6);
const k2 = await G(() => { const me = window.__natta.WD.match.X.P[0]; return { guns: me.guns.map((g) => g.id + ':' + g.scope).join(' '), ammo: JSON.stringify(me.ammo), nades: JSON.stringify(me.nades) }; });
ok(k2.guns === 'akm:2x s12k:red pistol:1x' && k2.ammo === '{"a762":150,"a12":30,"a9":60}' && k2.nades === '{"frag":1,"molo":1}', `(0ب) بالجولة: ${k2.guns} · رصاص ${k2.ammo} · قنابل ${k2.nades}`);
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

await G(() => { const L = window.__lh, me0 = L.me; L.me = (x, z, face) => { me0(x, z, face); Object.assign(window.__natta.WD.S.hero, { chute: 0, skyGlide: false }); }; });
// (1) 🔫 الأسلحة الـ 14: الفئات والأرقام (كم طلقة للوگعة)
const r1 = await G(() => {
  const NW = self.NattaWorld3D, G3 = NW.GUNS, need = (w, reg, lvl) => { const ARM = NW.ARMOR, cut = lvl ? ARM.cut[lvl] : 0; let hp = 100, n = 0, d = lvl ? (reg === 'head' ? ARM.helm[lvl] : ARM.vest[lvl]) : 0; while (hp > 0 && n < 30) { const raw = G3[w].dmg * NW.MULT[G3[w].cls][reg] * (G3[w].pellets || 1); let x = raw; if (d > 0) { x = raw * (1 - cut); d -= raw; } hp -= x; n++; } return n; };
  const cls = {}; for (const id of NW.GUN_IDS) cls[G3[id].cls] = (cls[G3[id].cls] || 0) + 1;
  return { n: NW.GUN_IDS.length, prim: NW.PRIMARY.length, cls, akm: need('akm', 'body', 0), awmHead2: need('awm', 'head', 2), m24Head3: need('m24', 'head', 3), awmHead3: need('awm', 'head', 3), sgBody1: need('s1897', 'body', 1), mini: need('mini14', 'body', 1), slrHead1: need('slr', 'head', 1), dp: need('dp28', 'body', 2), vector: need('vector', 'body', 1), shopOnly: NW.GUN_IDS.filter((k) => G3[k].shop).join('+') };
});
ok(r1.n === 14 && r1.prim === 11 && r1.cls.dmr === 3 && r1.cls.sg === 2 && r1.cls.sr === 3 && r1.cls.lmg === 1 && r1.shopOnly === 'awm+dp28' && r1.akm === 3 && r1.awmHead2 === 1 && r1.awmHead3 === 1 && r1.m24Head3 === 2 && r1.sgBody1 === 1 && r1.slrHead1 <= 2,
  `(1) 14 سلاح (${r1.prim} بالعدّة + الفرد + ${r1.shopOnly} بالبسطة) ${JSON.stringify(r1.cls)} — الكلاشن ${r1.akm} للجسم، الأفعى راسية بخوذة 3 = ${r1.awmHead3}، الشاهين بخوذة 3 = ${r1.m24Head3}، الچفت (9 شظايا) ${r1.sgBody1}، الميني ${r1.mini}، الفال راسية ${r1.slrHead1}، أبو صحن ${r1.dp}، الدبّور ${r1.vector}`);

// (2) 🐗 الشوزن بطلقة حقيقية: قريب يوگّع بطلقة، بعيد ما يسوي شي تقريباً
const r2 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, me = X.P[0], out = {};
  const sp = L.flat(me.x + 500, me.z); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z);
  const shotAt = (dist) => { const f = L.foe(sp.x + dist, sp.z, { helm: null, vest: null }); me.guns[me.cur] = { id: 's1897', mag: 5, scope: '1x' }; me.fireT = 0; const [mx, my, mz] = T.muzzle(me), c = [f.x, f.y + 1.1, f.z], dx = c[0] - mx, dy = c[1] - my, dz = c[2] - mz, l = Math.hypot(dx, dy, dz); const n0 = X.shots.length; T.shoot(me, dx / l, dy / l, dz / l); const pel = X.shots.length - n0; L.steps(30); const hp = f.mode === 'walk' ? Math.round(f.hp) : 0; f.mode = 'walk'; f.hp = 100; L.used.delete(f.i); return { pel, hp }; };
  out.near = shotAt(4); out.far = shotAt(45); me.guns[me.cur] = { id: 'akm', mag: 30, scope: '2x' }; return out;
});
ok(r2.near.pel === 9 && r2.near.hp === 0 && r2.far.hp > 70, `(2) الچفت: 9 شظايا — على 4 م وگّع (${r2.near.hp})، وعلى 45 م بقى ${r2.far.hp}`);

// (3) 🔸 رصاص العدّة حسب الفئة، وحد المخزون (الغنائم ما تتعداه)
const r3 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, NW = self.NattaWorld3D, me = X.P[0], T = W.match.test;
  const save = JSON.stringify(me.ammo); me.ammo = { a762: 140, a12: 10, a9: 60 }; const before = JSON.stringify(me.ammo);
  const o = { k: 'ammo', x: me.x, y: me.y, z: me.z, taken: false, i: 99999 }, key = Math.floor(me.x / 32) + ',' + Math.floor(me.z / 32); let c = X.lootG.get(key); if (!c) X.lootG.set(key, (c = [])); c.push(o); T.lootTick(me);
  const after = JSON.stringify(me.ammo); me.ammo = JSON.parse(save); X.lootG.set(key, c.filter((q) => q !== o));
  return { caps: JSON.stringify(NW.ammoCap({ guns: [{ id: 'sks' }, { id: 'm24' }, { id: 'pistol' }] })), before, after, taken: o.taken };
});
ok(r3.caps === '{"a762":85,"a9":60}' && r3.after === '{"a762":150,"a12":25,"a9":60}' && r3.taken, `(3) رصاص العدّة: السيمينوف+الشاهين = ${r3.caps} · غنيمة رصاص (نص المخزون لكل عيار): ${r3.before} ← ${r3.after}`);

// (4) 💣 الرمانة: قوس محسوب، تنفجر بعد 4.5 ث، تقتل ضمن 2 م وتضعف لحد 8 م، والساتر يحمي، وإذا طبختها بإيدك تنفجر بيك
const r4 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, MA = W.match, me = X.P[0], NW = self.NattaWorld3D, out = {};
  const sp = L.flat(me.x - 600, me.z + 200); L.me(sp.x, sp.z, 0); L.clean(); L.calm(sp.x, sp.z);
  // القوس: نقطة الطيحة المحسوبة = وين تصيب الرمانة فعلاً
  me.nades = { frag: 2, smoke: 1 }; me.nadeSel = 'frag'; MA.setAim([me.x, me.y + 1.6, me.z], [Math.cos(0.15), Math.sin(0.15), 0].map((v, i, a) => v / Math.hypot(...a)));
  const dir = [Math.cos(0.15), Math.sin(0.15), 0]; const ok1 = MA.nadeHold(true); L.steps(15); const left = MA.cookLeft(); MA.setAim([me.x, me.y + 1.6, me.z], dir); const arc = MA.nadeArc(); MA.nadeHold(false); const n = X.nades[X.nades.length - 1]; let land = null;
  for (let k = 0; k < 120 && n && !land; k++) { const n0 = n.n; L.steps(1); if (n.n > n0) land = [n.x, n.z]; }
  out.cook = ok1; out.left = +left.toFixed(1); out.arcN = arc && arc.pts.length; out.hitErr = arc && arc.hit && land ? +Math.hypot(arc.hit[0] - land[0], arc.hit[2] - land[1]).toFixed(2) : null; out.dist = land ? Math.round(Math.hypot(land[0] - sp.x, land[1] - sp.z)) : null;
  const evs = L.steps(30 * 4.5); out.boom = evs.some((e) => e[0] === 'mNade' && e[1] === 'frag');
  // الضرر بالمسافة (سترة 1)
  L.me(sp.x - 60, sp.z);
  const dmgAt = (d) => { const f = L.foe(sp.x + d, sp.z, { helm: null, vest: { l: 1, d: 200 } }); const y = W.G.H(sp.x, sp.z); T.detonate({ type: 'frag', x: sp.x, y: y + 0.1, z: sp.z, by: 0, team: 0 }); const r = f.mode === 'walk' ? Math.round(100 - f.hp) : 100; f.mode = 'walk'; f.hp = 100; f.bleed = 0; L.used.delete(f.i); return r; };
  out.d1 = dmgAt(1.5); out.d4 = dmgAt(4); out.d7 = dmgAt(7); out.d9 = dmgAt(9.5);
  // الطبخ بالإيد: تنفجر بيك
  L.me(sp.x, sp.z); L.clean(); me.nades = { frag: 1 }; me.nadeSel = 'frag'; MA.nadeHold(true); const ev2 = L.steps(30 * 4.7); out.self = ev2.some((e) => e[0] === 'mCookBoom'); out.selfHp = me.mode === 'walk' ? Math.round(me.hp) : 0; out.left2 = me.nades.frag || 0;
  me.mode = 'walk'; W.S.hero.mode = 'walk'; L.clean(); return out;
});
ok(r4.cook && r4.left === 4 && r4.arcN > 5 && r4.hitErr !== null && r4.hitErr < 0.6 && r4.boom && r4.d1 === 100 && r4.d4 > 45 && r4.d4 < 100 && r4.d7 > 0 && r4.d7 < 20 && r4.d9 === 0 && r4.self && r4.selfHp === 0,
  `(4) الرمانة: طبخت (باقي ${r4.left} ث) — القوس ${r4.arcN} نقطة وطاحت على بعد ${r4.hitErr} م من المحسوب (${r4.dist} م) وانفجرت · الضرر: 1.5م=${r4.d1} 4م=${r4.d4} 7م=${r4.d7} 9.5م=${r4.d9} · نسيتها بإيدك: انفجرت (دمك ${r4.selfHp})`);

// (4ب) 💧 رمانة طاحت بالماي: تنفجر على سطح الماي بنص المدى، وما تخرّب أرقام أحد
const r4b = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], G0 = W.G, out = {};
  let wp = null; for (let k = 0; k < 6000 && !wp; k++) { const a = k * 2.399, r = 20 + k * 0.8, x = me.x + Math.cos(a) * r, z = me.z + Math.sin(a) * r, y = G0.H(x, z), w = G0.water(x, z, y + 0.05); if (w && w.level - y > 1.2) wp = { x, z, lvl: w.level }; }
  if (!wp) return { skip: true };
  const f = L.foe(wp.x + 1.5, wp.z); f.y = wp.lvl - 0.6; f.mode = 'walk'; f.swim = true; const hp0 = f.hp;
  X.nades.push({ type: 'frag', x: wp.x, y: wp.lvl + 3, z: wp.z, vx: 0, vy: -4, vz: 0, fuse: 1.2, by: 0, team: 0, t: 0, rest: false, n: 0 }); const ev = L.steps(60);
  out.splash = ev.some((e) => e[0] === 'mNadeSplash' && e[2] === e[2]); out.boom = ev.some((e) => e[0] === 'mNade' && e[1] === 'frag' && e[5] === 1);
  out.nan = X.P.filter((p) => p.hp !== p.hp || p.bleed !== p.bleed).length; out.hurt = Math.round(hp0 - (f.mode === 'walk' ? f.hp : 0)); f.swim = false; f.hp = 100; f.mode = 'walk'; f.bleed = 0; L.used.delete(f.i); return out;
});
ok(r4b.skip || (r4b.splash && r4b.boom && r4b.nan === 0 && r4b.hurt > 0), `(4ب) رمانة بالماي: طشّت وانفجرت على السطح (ضرّت ${r4b.hurt})، ومحد صار دمه «مو رقم» (${r4b.nan})`);

// (5) 🌫️ الدخان 9 م و20 ث يعمي الآليين، ⚡ الصاعقة تعمي 3 ث (اللي باوعلها أكثر)، 🔥 المولوتوف نار 10 ث والآلي يطلع منها
const r5 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, me = X.P[0], NW = self.NattaWorld3D, out = {};
  const sp = L.flat(me.x + 300, me.z - 300); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z);
  const y = W.G.H(sp.x + 20, sp.z);
  T.detonate({ type: 'smoke', x: sp.x + 20, y: y + 0.1, z: sp.z, by: 0, team: 0 }); const s = X.smokes[X.smokes.length - 1]; out.smoke = s && s.r === 9 && s.t === 20;
  const bot = L.foe(sp.x + 60, sp.z, { rootT: 999 }), hid = L.foe(sp.x + 20, sp.z + 2); const see = () => { bot.lastHitBy = hid.i; bot.hitT = 0; bot.ai.scanT = 0; L.steps(20); return bot.ai.foe === hid.i; };
  L.steps(45); out.seenInSmoke = see(); X.smokes.length = 0; out.seenClear = see(); W.match.test.setFoe(bot, null); L.used.delete(hid.i); hid.x += 900; bot.ai.scanT = 1e9;
  // الصاعقة: واحد يباوعها وواحد ظهره إلها
  const a = L.foe(sp.x + 24, sp.z), b = L.foe(sp.x + 16, sp.z); a.face = Math.PI; b.face = 0; // (الاثنين يباوعون عالقنبلة)
  const ev = []; T.detonate({ type: 'stun', x: sp.x + 20, y: y + 0.3, z: sp.z, by: 0, team: 0 }); a.face = Math.PI; 
  out.blindA = +(a.blindT - X.t).toFixed(1); out.blindB = +(b.blindT - X.t).toFixed(1);
  const c = L.foe(sp.x + 26, sp.z); c.face = 0; T.detonate({ type: 'stun', x: sp.x + 20, y: y + 0.3, z: sp.z, by: 0, team: 0 }); out.blindAway = +((c.blindT || 0) - X.t).toFixed(1);
  for (const q of [a, b, c, bot]) L.used.delete(q.i);
  // المولوتوف: نار، اللي واگف بيها يحترگ ~12 بالثانية (بلا درع)، والآلي يهرب
  const f = L.foe(sp.x + 40, sp.z, { rootT: 999 }); const fy = W.G.H(f.x, f.z);
  X.fires.push({ x: f.x, y: fy, z: f.z, r: 3.6, t: 10, by: 0, team: 0 }); const hp0 = f.hp; L.steps(30 * 3); out.burn = Math.round(hp0 - f.hp); out.fireRun = !!(f.ai.fireRun);
  f.rootT = 0; f.ai.think = 0; L.steps(30 * 3); out.fled = Math.round(Math.hypot(f.x - (sp.x + 40), f.z - sp.z) * 10) / 10; X.fires.length = 0; L.used.delete(f.i);
  // مولوتوف حقيقي يذب ويصيب الگاع
  me.nades = { molo: 1 }; me.nadeSel = 'molo'; T.throwNade(me, 'molo', [12, 4, 0], 0); L.steps(60); out.moloFire = X.fires.length === 1 && Math.hypot(X.fires[0].x - sp.x, X.fires[0].z - sp.z) > 5; X.fires.length = 0;
  return out;
});
ok(r5.smoke && !r5.seenInSmoke && r5.seenClear && r5.blindA >= 2.4 && r5.blindB >= 2.4 && r5.blindAway < r5.blindA && r5.burn >= 30 && r5.burn <= 42 && r5.fireRun && r5.fled > 3.6 && r5.moloFire,
  `(5) الدخان 9م/20ث: ما شافه الآلي جوّه الدخان، وبعد ما راح شافه · الصاعقة: اللي يباوعها ${r5.blindA}/${r5.blindB} ث، واللي ظهره إلها ${r5.blindAway} ث · المولوتوف: احترگ ${r5.burn} بـ 3 ث، والآلي هرب ${r5.fled} م · الرمية الحقيقية ولّعت نار`);

// (6) 🤖 الآلي يذب رمانة على اللي مختبي، ويهرب من رمانة طاحت يمّه
const r6 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, me = X.P[0], out = {};
  const sp = L.flat(me.x - 300, me.z - 300); L.me(sp.x + 300, sp.z); L.clean(); L.calm(sp.x, sp.z);
  const b = L.foe(sp.x, sp.z), q = L.foe(sp.x + 20, sp.z + 3); b.skill = 1; b.nades = { frag: 2 }; b.ai.foe = q.i; b.ai.foeVisT = X.t - 2; b.ai.foeX = q.x; b.ai.foeZ = q.z; b.ai.nadeT = 0;
  const n0 = X.nades.length; let thrown = false; for (let k = 0; k < 8 && !thrown; k++) { b.ai.nadeT = 0; thrown = T.botNade(b, q); } const n = X.nades[X.nades.length - 1];
  out.thrown = thrown && X.nades.length > n0 && n.type === 'frag'; out.fuse = n ? +n.fuse.toFixed(1) : 0; for (let k = 0; k < 90 && n && !n.n; k++) L.steps(1); out.land = n ? +Math.hypot(n.x - q.x, n.z - q.z).toFixed(1) : null; X.nades.length = 0;
  // يهرب: رمانة بأرضه وفتيلها 2.5
  b.rootT = 0; b.ai.think = 0; const y = W.G.H(b.x + 1, b.z); X.nades.push({ type: 'frag', x: b.x + 1, y: y + 0.05, z: b.z, vx: 0, vy: 0, vz: 0, fuse: 2.5, by: q.i, team: q.team, t: 0, rest: true, n: 0 }); const x0 = b.x, z0 = b.z; L.steps(30 * 2.6);
  out.ran = Math.round(Math.hypot(b.x - x0, b.z - z0) * 10) / 10; out.alive = b.mode === 'walk' ? Math.round(b.hp) : b.mode; L.used.delete(b.i); L.used.delete(q.i); return out;
});
ok(r6.thrown && r6.land !== null && r6.land < 5 && r6.ran > 5, `(6) الآلي ذب رمانة (فتيل ${r6.fuse} ث) وأول ما طاحت چانت ${r6.land} م من المختبي · ورمانة يمّه: هرب ${r6.ran} م (دمه ${r6.alive})`);

// (7) 🧺 حدود الزبيل (القنابل والعلاج حسب مستواه)
const r7 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, me = X.P[0], T = W.match.test, NW = self.NattaWorld3D, out = {};
  me.zbl = 1; me.nades = {}; me.heals = {}; const o = (k, extra) => { const q = { k, x: me.x, y: me.y, z: me.z, taken: false, i: 90000 + Math.random(), ...extra }; const key = Math.floor(me.x / 32) + ',' + Math.floor(me.z / 32); let c = X.lootG.get(key); if (!c) X.lootG.set(key, (c = [])); c.push(q); return q; };
  for (let k = 0; k < 6; k++) o('nade', { n: 'frag' }); for (let k = 0; k < 6; k++) o('heal', { h: 'band' }); T.lootTick(me); out.l1 = [NW.nadeCount(me), me.heals.band || 0];
  me.zbl = 3; T.lootTick(me); out.l3 = [NW.nadeCount(me), me.heals.band || 0]; { const key = Math.floor(me.x / 32) + ',' + Math.floor(me.z / 32); X.lootG.set(key, X.lootG.get(key).filter((q) => q.i < 90000)); } me.zbl = 1; me.nades = { frag: 1, smoke: 1 }; me.heals = { band: 5, kit: 1, drink: 1 }; return out;
});
ok(r7.l1[0] === 3 && r7.l1[1] === 10 && r7.l3[0] === 5 && r7.l3[1] === 16, `(7) الزبيل الصغير: ${r7.l1[0]} قنابل و${r7.l1[1]} ضماد (حدّه)، الكبير (حده 5 و20): ${r7.l3[0]} قنابل و${r7.l3[1]} ضماد (خلصت الغنائم)`);

// (8) 💵 الفلوس: لگية غرض، وگعة، طرد، إنعاش، حماية الحامل، والغنائم المتفرّقة تنلقط وحدها
const r8 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, me = X.P[0], NW = self.NattaWorld3D, C = NW.CASH, out = {};
  const sp = L.flat(me.x + 200, me.z + 400); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z); me.cash = 0;
  const it = X.items.find((q) => !q.taken && q.tier === 1); W.match.onPick(it); out.pick = me.cash;
  const f = L.foe(sp.x + 5, sp.z); T.knock(f, me); out.knock = me.cash - out.pick; T.eliminate(f, me); out.out = me.cash - out.pick - out.knock; f.mode = 'walk'; f.hp = 100; f.outT = 0; L.used.delete(f.i);
  const mate = X.P[X.teams[0].members[1]]; L.place(mate, sp.x + 1.5, sp.z); mate.hp = 0; T.knock(mate, null); const c0 = me.cash; T.startRevive(me, mate); L.steps(30 * 6.3); out.revive = me.cash - c0;
  // غنيمة فلوس بالگاع: تمشي عليها
  const lp = X.loot.find((q) => !q.taken && q.k === 'cash'); const c1 = me.cash; L.me(lp.x, lp.z); L.steps(12); out.loot = me.cash - c1; out.lootV = lp.v; out.lootTaken = lp.taken;
  out.lootN = X.loot.length; out.kinds = {}; for (const q of X.loot) out.kinds[q.k] = (out.kinds[q.k] || 0) + 1; return out;
});
ok(r8.pick === 150 && r8.knock === 100 && r8.out === 150 && r8.revive === 75 && r8.loot === r8.lootV && r8.lootTaken && r8.lootN >= 1500,
  `(8) 💵 لگيت نادر +${r8.pick}، وگّعت +${r8.knock}، طردت +${r8.out}، أنعشت +${r8.revive} · غنيمة فلوس +${r8.loot} انلقطت وحدها · ${r8.lootN} غنيمة بالجزيرة ${JSON.stringify(r8.kinds)}`);

// (9) 🏪 البسطات: 8 بأرض مستوية، تفتح الشيت، تشتري (والفلوس تنقص)، الأفعى وحدة للفريق، والرصاص ببلاش
const r9 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, MA = W.match, me = X.P[0], G0 = W.G, out = {};
  out.n = X.stalls.length; out.dry = X.stalls.every((s) => s.y - G0.SEA > 0.7 && !G0.water(s.x, s.z, s.y + 0.05));
  const st = X.stalls[0]; L.me(st.x + 1.6, st.z); L.clean(); L.calm(st.x, st.z, 120); W.step(1 / 60, {}); const n = W.nearInteract(); out.label = n && n.label; out.id = n && n.id;
  const ev = []; W.interact('mshop'); ev.push(...W.step(1 / 60, {}));
  me.cash = 1300; me.vest = { l: 1, d: 200 }; out.buyV3 = MA.buy('vest3'); out.vest = me.vest.l; out.cashLeft = me.cash; out.noCash = MA.buy('helm3');
  me.ammo = { a762: 3, a12: 1, a9: 2 }; out.ammo = MA.buy('ammo'); out.ammoNow = JSON.stringify(me.ammo);
  me.cash = 5000; out.awm = MA.buy('awm'); out.gun = me.guns[me.cur].id; out.a300 = me.ammo.a300;
  const mate = X.P[X.teams[0].members[1]]; L.place(mate, st.x - 1.5, st.z); mate.cash = 5000; out.awm2 = T.buy(mate, 'awm', st);
  out.far = (() => { L.me(st.x + 40, st.z); return MA.buy('frag'); })();
  me.guns[me.cur] = { id: 'akm', mag: 30, scope: '2x' }; delete me.ammo.a300; return out;
});
ok(r9.n === 8 && r9.dry && r9.id === 'mshop' && r9.buyV3 === true && r9.vest === 3 && r9.cashLeft === 100 && r9.noCash === 'cash' && r9.ammo === true && r9.ammoNow === '{"a762":150,"a12":30,"a9":60}' && r9.awm === true && r9.gun === 'awm' && r9.a300 === 10 && r9.awm2 === 'teamawm' && r9.far === 'far',
  `(9) 🏪 ${r9.n} بسطات بأرض يابسة · «${r9.label}» · سترة 3 بـ 1200 (باقي ${r9.cashLeft}) · بلا فلوس: ${r9.noCash} · الرصاص ببلاش ← ${r9.ammoNow} · الأفعى بإيدك (${r9.a300} طلقة) وصاحبك: ${r9.awm2} · من بعيد: ${r9.far}`);
await page.waitForTimeout(100);
await G(() => { const W = window.__natta.WD, X = W.match.X, st = X.stalls[0], L = window.__lh; L.me(st.x + 1.6, st.z, Math.PI); X.P[0].cash = 2650; W.step(1 / 60, {}); W.interact('mshop'); W.cam.init = false; });
await fast(1); await wait(700); await shot('01-shop'); await fast(1e-6);
const r9b = await G(() => ({ open: !document.getElementById('shopSheet').hidden, items: document.querySelectorAll('#shopList .si').length, cash: document.getElementById('shopCash').textContent, hud: document.getElementById('mCash').textContent }));
await page.tap('#shopList [data-b="smoke"]', { force: true }); await wait(300);
const r9c = await G(() => ({ smoke: window.__natta.WD.match.X.P[0].nades.smoke || 0, cash: window.__natta.WD.match.X.P[0].cash }));
await G(() => { const W = window.__natta.WD, st = W.match.X.stalls[0], L = window.__lh; L.me(st.x + 60, st.z); for (let k = 0; k < 4; k++) W.step(1 / 30, {}); });
await fast(1); await wait(400); await fast(1e-6);
const r9d = await G(() => document.getElementById('shopSheet').hidden);
ok(r9b.open && r9b.items >= 18 && /2,650/.test(r9b.cash) && r9c.cash === 2500 && r9c.smoke >= 1 && r9d, `(9ب) شيت البسطة: ${r9b.items} غرض، ${r9b.cash} — اشتريت دخان (باقي ${r9c.cash}) وتسكر لمن تبتعد`);

// (10) 🪂 رجّع صاحبك، 💉 الإنعاش الذاتي، 🎯 المطلوب، 🪁 الطيارة
const r10 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, MA = W.match, me = X.P[0], NW = self.NattaWorld3D, out = {};
  const st = X.stalls[1]; L.me(st.x + 1.6, st.z); L.clean(); L.calm(st.x, st.z, 300);
  const mate = X.P[X.teams[0].members[2]]; T.eliminate(mate, null); mate.outT = 80; me.cash = 2600; out.bb = MA.buy('buyback'); L.steps(30); out.mateMode = mate.mode; out.cashBB = me.cash;
  // الإنعاش الذاتي
  me.cash = 1800; me.landT = 40; L.calm(me.x, me.z, 900); out.sr = MA.buy('selfrev'); out.has = me.selfRev; me.hp = 1; T.knock(me, null); W.step(1 / 60, {}); const n = W.nearInteract(); out.srLabel = n && n.id; W.interact('mselfrev'); L.steps(30 * 4); T.hurt(me, 1, null); L.steps(5); out.interrupted = me.mode === 'down' && me.selfRevT < 0; W.interact('mselfrev'); L.steps(30 * 8.3); out.up = me.mode; out.used = me.selfRev; W.S.hero.mode = 'walk'; L.clean();
  // المطلوب
  L.me(st.x + 1.6, st.z); out.w = MA.buy('wanted'); out.wLeft = me.wanted ? Math.round(me.wanted.until - X.t) : -1; W.step(1, {}); L.steps(30); out.marked = (X.marks || []).some((m) => m.i === 0 && m.wanted);
  const m2 = X.P[X.teams[0].members[3]]; T.eliminate(m2, null); m2.outT = Infinity; me.cash = 0; L.calm(me.x, me.z, 600); me.wanted.until = X.t + 3; // (نختصر الـ 3 دقايق)
  for (let k = 0; k < 30 * 5; k++) { W.step(1 / 30, {}); if (me.hp < 100) me.hp = 100; }
  out.wDone = !me.wanted; out.wCash = me.cash; out.m2 = m2.mode;
  // الطيارة
  const e = X.P.find((q) => q.team !== 0 && q.bot && q.mode === 'walk'); L.place(e, me.x + 120, me.z); me.cash = 3100; L.me(st.x + 1.6, st.z); e.x = me.x + 120; e.z = me.z; out.kite = MA.buy('kite'); const k = X.kites[X.kites.length - 1]; out.kiteN = k ? k.marks.length : 0; out.kiteHas = k && k.marks.some((m) => m.i === e.i); out.kite2 = MA.buy('kite');
  return out;
});
ok(r10.wLeft === 180 && r10.bb === true && r10.mateMode !== 'out' && r10.cashBB === 100 && r10.sr === true && r10.srLabel === 'mselfrev' && r10.interrupted && r10.up === 'walk' && r10.used === 0 && r10.w === true && r10.marked && r10.wDone && r10.wCash === 1500 && r10.m2 !== 'out' && r10.kite === true && r10.kiteHas && r10.kite2 === 'cd',
  `(10) ${JSON.stringify(r10).length > 0 && !(r10.bb === true) ? JSON.stringify(r10) : ''}رجّعت صاحبك (${r10.mateMode}) · الإنعاش الذاتي: انقطع بالضربة وبعدين گمت (${r10.up}) · المطلوب: مكشوف، صمد 3 د ← +${r10.wCash} وصاحبي المطرود رجع (${r10.m2}) · الطيارة كشفت ${r10.kiteN} عدو، والثانية: ${r10.kite2}`);

// (11) 📦 صناديق الإمداد بالدقيقة 12 و20: تنزل بمظلة، وتنفتح
const r11 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0], MT = self.NattaWorld3D.MT, out = {};
  out.at = MT.DROPS.join('/'); X.t = Math.max(X.t, MT.DROPS[0] - 1); X.dropN = 0; X.drops.length = 0; const ev = []; for (let k = 0; k < 60; k++) ev.push(...W.step(1 / 30, {})); out.spawned = X.drops.length; const d = X.drops[0]; out.y0 = d ? Math.round(d.y - d.gy) : 0;
  for (let k = 0; k < 30 * 34; k++) W.step(1 / 30, {}); out.landed = d && d.landed; out.ev = ev.some((e) => e[0] === 'mDrop');
  if (d && !d.open) { L.calm(d.x, d.z, 300); L.me(d.x + 1.2, d.z); L.clean(); me.helm = { l: 1, d: 80 }; W.step(1 / 60, {}); const n = W.nearInteract(); out.label = n && n.id; W.interact('msupply'); out.kind = d.kind; out.got = d.kind === 'lvl3' ? me.helm.l + me.vest.l : me.guns[me.cur].id; out.open = d.open; }
  if (me.guns[me.cur].id === 'awm') { me.guns[me.cur] = { id: 'akm', mag: 30, scope: '2x' }; delete me.ammo.a300; }
  return out;
});
ok(r11.spawned === 1 && r11.y0 > 150 && r11.landed && r11.ev && r11.label === 'msupply' && r11.open && (r11.got === 6 || r11.got === 'awm'), `(11) 📦 الإمداد (${r11.at} ث): نزل من ${r11.y0} م بمظلة ووصل — فتحته (${r11.kind} ← ${r11.got})`);
await G(() => { const W = window.__natta.WD, X = W.match.X, L = window.__lh; const d = W.match.test.spawnDrop(); d.y = d.gy + 7; L.me(d.x + 13, d.z + 3, Math.atan2(-3, -13)); W.cam.init = false; W.cam.pitch = -0.12; });
await fast(1); await wait(900); await shot('02-supply'); await fast(1e-6);

// (12) 📍 أوامر الفريق: احمِ هنا، شيل الأسطوري، محتاج علاج/رصاص، يلا نهجم، انسحبوا، والعلامة الذكية
const r12 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, L = window.__lh, T = W.match.test, MA = W.match, me = X.P[0], out = {};
  const sp = L.flat(me.x - 200, me.z + 500); L.me(sp.x, sp.z); L.clean(); L.calm(sp.x, sp.z, 400);
  const mates = X.teams[0].members.slice(1).map((i) => X.P[i]); mates.forEach((q, k) => { L.place(q, sp.x + 20 + k * 3, sp.z + 10); Object.assign(q, { hp: 100, rootT: 0, outT: 0 }); q.ai.think = 0; q.ai.goal = null; q.ai.scanT = 1e9; });
  MA.ping('hold', { x: sp.x - 15, z: sp.z, y: W.G.H(sp.x - 15, sp.z) }); L.steps(30 * 8); out.hold = mates.map((q) => Math.round(Math.hypot(q.x - (sp.x - 15), q.z - sp.z))).join(',');
  mates[0].bag = { [X.c.orders[0].id]: 1 }; me.bag = {}; MA.ping('carry'); L.steps(30 * 10); out.carry = me.bag[X.c.orders[0].id] || 0;
  me.heals = { band: 2 }; mates.forEach((q) => { q.heals = { band: 2 }; }); mates[1].heals = { kit: 2, band: 6 }; MA.ping('heal'); L.steps(30 * 10); out.heal = me.heals.kit || 0;
  me.ammo.a762 = 10; mates[2].ammo.a762 = 120; MA.ping('ammo'); L.steps(30 * 10); out.ammo = me.ammo.a762;
  const e = L.foe(sp.x + 60, sp.z, { rootT: 999 }); e.helm = null; MA.ping('push'); L.steps(30 * 2); out.push = mates.filter((q) => q.ai.goal === 'fight' && q.ai.target === e.i).length; L.used.delete(e.i); e.x += 2000;
  MA.ping('cancel'); out.cancel = mates.every((q) => !q.ai.order);
  // العلامة الذكية على عدو بمؤشر الشاشة
  mates.forEach((q) => L.place(q, sp.x - 40, sp.z + 40)); const f = L.foe(sp.x + 10, sp.z); const o = [sp.x, me.y + 1.5, sp.z], c = [f.x - o[0], f.y + 1.1 - o[1], f.z - o[2]], l = Math.hypot(...c); MA.setAim(o, c.map((v) => v / l)); out.smart = MA.smartPing(); L.used.delete(f.i);
  MA.setAim(o, [0.7, -0.7, 0]); out.place = MA.smartPing();
  return out;
});
ok(r12.hold.split(',').every((d) => +d < 9) && r12.carry === 1 && r12.heal >= 1 && r12.ammo > 10 && r12.push >= 2 && r12.cancel && r12.smart === 'enemy' && r12.place === 'place',
  `(12) احمِ هنا: بُعدهم ${r12.hold} م · شيل الأسطوري: وصلني ${r12.carry} · علاج: ⛑️×${r12.heal} · رصاص: ${r12.ammo} · يلا نهجم: ${r12.push} هجموا · ألغِ ✓ · العلامة الذكية: ${r12.smart} / ${r12.place}`);

// (14) 🎛️ الواجهة: زر القنبلة (نقرة = تختار، مسكة = تسحب الحلقة وتشوف القوس، شيل = ترمي)، زر العلامات (مسكة = الأوامر)، والفلوس
await G(() => { const W = window.__natta.WD, X = W.match.X, L = window.__lh, me = X.P[0]; const sp = L.flat(me.x + 250, me.z - 120); L.me(sp.x, sp.z, 0); L.clean(); L.calm(sp.x, sp.z, 300); me.nades = { frag: 2, smoke: 1, molo: 1 }; me.nadeSel = 'frag'; W.cam.init = false; W.cam.pitch = -0.25; });
await fast(1); await wait(700);
const bx = await G(() => { const r = document.getElementById('nadeBtn').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, vis: !document.getElementById('nadeBtn').hidden && r.width > 0 }; });
await page.mouse.move(bx.x, bx.y); await page.mouse.down(); await wait(60); await page.mouse.up(); await wait(250);
const u1 = await G(() => ({ wheel: !document.getElementById('nadeWheel').hidden, n: document.querySelectorAll('#nadeWheel button:not([disabled])').length }));
if (u1.wheel) await page.tap('#nadeWheel [data-n="molo"]', { force: true }); else { console.log('    (عجلة القنابل ما انفتحت)', JSON.stringify(bx)); await G(() => window.__natta.WD.match.nadeSel('molo')); } await wait(150);
const u2 = await G(() => window.__natta.WD.match.X.P[0].nadeSel);
await page.mouse.move(bx.x, bx.y); await page.mouse.down(); await until(() => !!window.__natta.WD.match.X.P[0].cook && !document.getElementById('nadeX').hidden && document.querySelector('#cbtProg b').textContent.length > 0, 5000);
const u3 = await G(() => ({ cook: !!window.__natta.WD.match.X.P[0].cook, x: !document.getElementById('nadeX').hidden, prog: document.querySelector('#cbtProg b').textContent }));
await shot('03-arc');
const n0 = await G(() => window.__natta.WD.match.X.nades.length + window.__natta.WD.match.X.fires.length);
await page.mouse.up(); await until(() => window.__natta.WD.match.X.nades.length + window.__natta.WD.match.X.fires.length > 0, 8000); await G(() => { const W = window.__natta.WD, X = W.match.X; for (let k = 0; k < 30 * 6 && !X.fires.length; k++) W.step(1 / 30, {}); }); // (المتصفح الوهمي بطيء: نمشي وقت اللعبة لحد ما تطيح)
const u4 = await G(() => { const X = window.__natta.WD.match.X; return { n: X.nades.length + X.fires.length, fires: X.fires.length, cook: !!X.P[0].cook, molo: X.P[0].nades.molo || 0 }; });
await shot('04-fire');
await page.mouse.move(bx.x, bx.y); await page.mouse.down(); await until(() => !!window.__natta.WD.match.X.P[0].cook && !document.getElementById('nadeX').hidden, 5000);
const bxX = await G(() => { const r = document.getElementById('nadeX').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await page.mouse.move(bxX.x, bxX.y, { steps: 4 }); await page.mouse.up(); await wait(200);
const u5 = await G(() => ({ cook: !!window.__natta.WD.match.X.P[0].cook, frag: window.__natta.WD.match.X.P[0].nades.frag || 0 }));
const pb = await G(() => { const r = document.getElementById('pingBtn').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await page.mouse.move(pb.x, pb.y); await page.mouse.down(); await until(() => !document.getElementById('pingMenu').hidden, 4000); await page.mouse.up(); await wait(200);
const u6 = await G(() => ({ menu: !document.getElementById('pingMenu').hidden, n: document.querySelectorAll('#pingMenu [data-ping]').length, cash: document.getElementById('mCash').textContent }));
await shot('05-ping');
await page.tap('#pingMenu [data-ping="push"]', { force: true }); await wait(200);
const u7 = await G(() => document.getElementById('pingMenu').hidden);
if (!(u4.fires >= 1 && !u4.cook && u4.molo === 0 && !u5.cook && u7 && bx.vis)) console.log('    ', JSON.stringify({ bx, u4, u5, u7 }));
ok(bx.vis && u1.wheel && u1.n === 3 && u2 === 'molo' && u3.cook && u3.x && /مولوتوف|بإيدك/.test(u3.prog) && u4.fires >= 1 && !u4.cook && u4.molo === 0 && !u5.cook && u5.frag === 2 && u6.menu && u6.n === 13 && /💵/.test(u6.cash) && u7,
  `(14) الواجهة: نقرة القنبلة فتحت ${u1.n} أنواع، اخترت ${u2} · مسكة: الحلقة مسحوبة («${u3.prog}») وشيل = انذبت وولّعت نار · سحبتها على ✕: رجعت (رمانات ${u5.frag}) · مسكة العلامات: ${u6.n} أمر/كلام · ${u6.cash}`);
await fast(1e-6);

// (15) 🎒 جنطتي: كل عدّتك بمكان واحد — تحمل سلاح، تبدّل منظار، تستعمل علاج، وتختار قنبلة
await G(() => { const W = window.__natta.WD, X = W.match.X, me = X.P[0], L = window.__lh; L.clean(); me.hp = 60; me.heals = { band: 4, kit: 1, drink: 1 }; me.cur = 0; me.swapT = 0; me.nades = { frag: 2, smoke: 1 }; me.nadeSel = 'frag'; me.selfRev = 1; });
await fast(1); await wait(500);
await page.tap('#vBag', { force: true }); await until(() => !document.getElementById('invSheet').hidden, 5000); await wait(400);
const i1 = await G(() => { const b = document.getElementById('invBody'); return { open: !document.getElementById('invSheet').hidden, guns: b.querySelectorAll('.iw').length, names: [...b.querySelectorAll('.iw')].map((e) => e.textContent.slice(0, 14)).join(' | '), ammo: b.querySelectorAll('.ic2 i').length, cash: document.getElementById('invCash').textContent, txt: b.textContent }; });
await shot('07-inv');
await page.tap('#invBody [data-w="1"]', { force: true }); await wait(300);
const i2 = await G(() => window.__natta.WD.match.X.P[0].cur);
const sc0 = await G(() => window.__natta.WD.match.X.P[0].guns[1].scope); await page.tap('#invBody [data-s="1"]', { force: true }); await wait(250); const sc1 = await G(() => window.__natta.WD.match.X.P[0].guns[1].scope);
await page.tap('#invBody [data-n="smoke"]', { force: true }); await wait(250); const i3 = await G(() => window.__natta.WD.match.X.P[0].nadeSel);
await page.tap('#invBody [data-h="band"]', { force: true }); await wait(250); const i4 = await G(() => { const p = window.__natta.WD.match.X.P[0]; return p.healing && p.healing.id; });
await page.tap('#invX', { force: true }); await wait(200); const i5 = await G(() => document.getElementById('invSheet').hidden);
await fast(1e-6);
ok(i1.open && i1.guns === 3 && /الأسلحة/.test(i1.txt) && /الرصاص/.test(i1.txt) && /الدروع/.test(i1.txt) && /القنابل/.test(i1.txt) && /العلاج/.test(i1.txt) && /الزبيل/.test(i1.txt) && /إنعاش ذاتي/.test(i1.txt) && i2 === 1 && sc1 !== sc0 && i3 === 'smoke' && i4 === 'band' && i5,
  `(15) 🎒 جنطتي: ${i1.guns} أسلحة (${i1.names}) + الرصاص والدروع والقنابل والعلاج والزبيل (${i1.cash}) · حملت الثاني، بدّلت منظاره ${sc0}←${sc1}، اخترت ${i3}، واستعملت ${i4}`);

// (13) 🎒 تبدّل عدّتك وانت مطرود: ترجع بالجديدة
const r13 = await G(() => {
  const W = window.__natta.WD, X = W.match.X, T = W.match.test, MA = W.match, me = X.P[0], out = {};
  T.eliminate(me, null); out.mode = me.mode; out.r = MA.setKit({ prim: ['vector', 'm24'], sc: { m24: '6x' }, nades: ['stun', 'stun'] }); me.outT = 0.05; const ev = []; for (let k = 0; k < 10; k++) ev.push(...W.step(1 / 30, {}));
  out.guns = me.guns.map((g) => g.id + ':' + g.scope).join(' '); out.nades = JSON.stringify(me.nades); out.ev = ev.some((e) => e[0] === 'mKitOn'); return out;
});
ok(r13.r === 'next' && r13.guns === 'vector:red m24:6x pistol:1x' && r13.nades === '{"stun":2}' && r13.ev, `(13) بدّلت العدّة وانت مطرود ← رجعت بـ ${r13.guns} وقنابل ${r13.nades}`);
await fast(1); await wait(800);
const u8 = await G(() => !document.getElementById('kitBtn').hidden);
if (u8) { await page.tap('#kitBtn', { force: true }); await wait(300); }
const u9 = await G(() => !document.getElementById('kitSheet').hidden && /الجاية/.test(document.getElementById('kitWhen').textContent));
await shot('06-kit-out'); await page.tap('#kitX', { force: true }); await fast(1e-6);
ok(u8 && u9, '(13ب) وانت مطرود يطلع زر «بدّل عدّتك» ويفتح شيت العدّة (تنط بيها الجاية)');

ok(errors.length === 0, `ماكو أخطاء بالصفحة${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close(); server.close();
console.log(fails ? `\n❌ ${fails} فحص فشل` : '\nكلشي تمام ✅');
process.exit(fails ? 1 : 0);
