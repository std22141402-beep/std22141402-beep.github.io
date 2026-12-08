// ☁️ فحص «سَما»: الاسم، اللوبي والشخصية، الخزانة، الإعدادات، شلون تلعب، الدوران طولي/عرضي، وبدء السباق والرجوع
// التشغيل: node natta/tests/app.mjs   (الصور بـ /tmp/sama-app)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = '/tmp/sama-app';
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
await page.addInitScript(() => { window.__noSky = true;  window.__r3dPR = 1; window.__seed = 7; if (!localStorage.getItem('natta.v1')) localStorage.setItem('natta.v1', JSON.stringify({ coins: 1000 })); });

let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png` });
const wait = (ms) => page.waitForTimeout(ms);
const G = (fn, a) => page.evaluate(fn, a);
const until = async (fn, ms = 20000, a) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await G(fn, a)) return true; await wait(60); } return false; };
// المتصفح الوهمي يرسم بالمعالج (~2 لقطة بالثانية)، فنسرّع وقت اللعبة بالخطوات اللي تعتمد على الوقت
const fast = (k) => G((k) => { window.__timeScale = k; }, k);
const H = () => G(() => { const h = window.__natta.WD.S.hero; return { x: h.x, y: h.y, z: h.z, hp: h.hp, air: h.air, mode: h.mode }; });

await page.goto(`http://localhost:${server.address().port}/natta/`);
await wait(400);
ok(await until(() => window.__natta.r3State === 'ready', 30000), 'ملف الرسم نزل');
// الاسم والبيانات
const meta = await G(async () => ({ title: document.title, app: document.querySelector('meta[name="apple-mobile-web-app-title"]').content, man: await (await fetch('manifest.webmanifest')).json() }));
ok(meta.title.includes('سَما') && meta.app === 'سَما' && meta.man.short_name === 'سَما' && meta.man.orientation === 'any', `🏷️ الاسم «${meta.app}» — «${meta.title}»، والتطبيق يدور طولي/عرضي (orientation: ${meta.man.orientation})`);
// كل الأوضاع الثانية انشالت
const gone = await G(() => ['home', 'playJump', 'play', 'playMatch', 'over', 'shop', 'code', 'revive', 'missions', 'ending', 'hud', 'turbo', 'mpick'].filter((id) => document.getElementById(id)).concat(window.NattaCore ? ['core'] : []));
ok(gone.length === 0, `🗑️ وضع القفز، البطل، والعالم المفتوح انحذفوا (باقي: ${gone.join(',') || 'ماكو'})`);
// اللوبي طولي
ok(await until(() => window.__natta.state === 'lobby' && window.__natta.LB.lobby && !document.getElementById('g3d').hidden, 15000), '☁️ اللوبي: الشخصية ثلاثية الأبعاد على المنصة');
await wait(800); await shot('01-lobby-portrait');
const lb = await G(() => ({ port: document.documentElement.classList.contains('port'), coins: document.getElementById('lbCoins').textContent, modes: document.querySelectorAll('#lbMode button').length, start: document.getElementById('lbStart').getBoundingClientRect() }));
ok(lb.port && lb.coins === '1,000' && lb.modes === 3 && lb.start.bottom <= 844 && lb.start.width > 200, `📱 طولي: العملات ${lb.coins}، فردي/ثنائي/رباعي، وزر «ابدأ» تحت`);
// اسحب حتى تلف الشخصية
const y0 = await G(() => window.__natta.LB.lobby.yaw);
const box = await page.locator('#lbStage').boundingBox();
await page.mouse.move(box.x + 200, box.y + 400); await page.mouse.down(); await page.mouse.move(box.x + 300, box.y + 400, { steps: 6 }); await page.mouse.up();
ok(Math.abs((await G(() => window.__natta.LB.lobby.yaw)) - y0) > 0.5, '↔ تسحب بإصبعك والشخصية تلف');
// الخزانة
await page.tap('#lbWard', { force: true }); await wait(250);
ok(await G(() => !document.getElementById('ward').hidden && document.querySelectorAll('.wcard').length === 9), '👕 الخزانة: 9 هيئات');
await shot('02-wardrobe');
await page.tap('.wcard[data-w="orange"]', { force: true }); await wait(200);
ok(await G(() => window.__natta.save.skin === 'orange' && window.__natta.save.owned.includes('orange') && window.__natta.save.coins === 700), '🪙 اشترى «البستاني» بـ 300 ولبسها');
await page.tap('.wcard[data-w="rainbow"]', { force: true }); await wait(200);
ok(await G(() => window.__natta.save.skin === 'orange' && !window.__natta.save.owned.includes('rainbow')), '🔒 الغالية ما تنشرى بلا عملات كافية');
await page.tap('#ward [data-back]', { force: true }); await wait(200);
// الإعدادات
await page.tap('#lbSet', { force: true }); await wait(200);
await page.fill('#setName', 'أبو حيدر'); await page.dispatchEvent('#setName', 'change');
await page.tap('#setMus', { force: true }); await wait(100);
ok(await G(() => !document.getElementById('settings').hidden && window.__natta.save.name === 'أبو حيدر' && window.__natta.save.music === false), '⚙️ الإعدادات: الاسم والموسيقى');
await shot('03-settings');
await page.tap('#settings [data-back]', { force: true }); await wait(200);
ok(await G(() => document.getElementById('lbName').textContent === 'أبو حيدر'), '🙋 الاسم يطلع باللوبي');
await page.tap('#lbHow', { force: true }); await wait(200);
ok(await G(() => document.querySelectorAll('#howto .how-grid > div').length === 9), '📖 «شلون تلعب»: 9 بطاقات (ويّا عدّتك والدم والسواتر والمركبات)'); await shot('04-howto');
await page.tap('#howto [data-back]', { force: true }); await wait(200);
// عرضي
await page.setViewportSize({ width: 844, height: 390 }); await wait(700);
const ld = await G(() => { const r = (id) => document.getElementById(id).getBoundingClientRect(); return { land: document.documentElement.classList.contains('land'), w: window.__natta.WD ? 0 : 1, start: r('lbStart'), side: r('lbWard'), news: r('lbNews'), cvs: document.getElementById('g3d').width }; });
ok(ld.land && ld.start.right <= 844 && ld.start.bottom <= 390 && ld.side.left < 120 && ld.start.left > 500, '📱↔ عرضي: الواجهة تتظبط وحدها (القوائم يسار، والجولة يمين)');
await shot('05-lobby-landscape');
// نبدي جولة بالعرضي
await page.tap('#lbMode [data-v="duo"]', { force: true }); await G(() => { window.__mseed = 3; });
await page.tap('#lbStart', { force: true });
ok(await until(() => window.__natta.state === 'world' && window.__natta.WD.S.match, 60000), '▶ «ابدأ» يبدي السباق');
await fast(1e-6);
const mt = await G(() => { const W = window.__natta.WD, X = W.match.X; return { n: X.P.length, size: X.size, hud: !document.getElementById('mhud').hidden, jump: !document.getElementById('jumpBtn').hidden }; });
ok(mt.n === 100 && mt.size === 2 && mt.hud, `👥 ثنائي: 100 لاعب = 50 فريق، والواجهة تبين (${JSON.stringify(mt)})`);
await G(() => { const W = window.__natta.WD, X = W.match.X, h = W.S.hero; while (X.t < 151) W.step(1 / 30, {}); for (let k = 0; k < 30 * 200 && h.mode !== 'walk'; k++) W.step(1 / 30, {}); for (let k = 0; k < 30 * 4; k++) W.step(1 / 30, {}); W.cam.init = false; });
await fast(1); await wait(1500); await fast(1e-6); await shot('06-match-landscape');
const hud = await G(() => { const J = document.getElementById('jumpBtn').getBoundingClientRect(), M = window.__natta.HUD.mini, bad = [];
  document.querySelectorAll('.ctl').forEach((e) => { if (e.hidden || e.offsetParent === null) return; const b = e.getBoundingClientRect(); if (b.width < 1) return; const nx = Math.max(b.left, Math.min(M.x, b.right)), ny = Math.max(b.top, Math.min(M.y, b.bottom)); if (Math.hypot(nx - M.x, ny - M.y) < M.r || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || b.left < -1 || b.top < -1) bad.push(e.id); });
  return { J, bad, vis: !document.getElementById('jumpBtn').hidden }; });
ok(hud.vis && hud.J.bottom <= 390 && hud.J.right <= 844 && !hud.bad.length, '🎮 بالعرضي: الأزرار تحت يمين، كلها بالشاشة، وما تغطّي الخريطة الصغيرة' + (hud.bad.length ? ' ' + hud.bad.join(',') : ''));
await page.setViewportSize({ width: 390, height: 844 }); await wait(600); await shot('07-match-portrait');
ok(await G(() => document.documentElement.classList.contains('port')), '📱 ترجع طولي وسط الجولة بلا مشاكل');
// إيقاف ← اللوبي
await page.tap('#vPause', { force: true }); await wait(200);
ok(await G(() => !document.getElementById('pause').hidden), '⏸ الإيقاف');
await page.tap('#quit', { force: true }); await wait(500);
{ const okq = await until(() => window.__natta.state === 'lobby' && !window.__natta.WS && !document.getElementById('g3d').hidden, 8000); const dq = okq ? '' : ' ' + JSON.stringify(await G(() => ({ st: window.__natta.state, ws: !!window.__natta.WS, g3d: document.getElementById('g3d').hidden, lb: !!window.__natta.LB.lobby, pause: document.getElementById('pause').hidden, edit: document.getElementById('hudEdit').hidden }))); ok(okq, '🏠 «طلع للوبي» يرجعك للشخصية' + dq); }
await wait(400); await shot('08-back');

console.log(errors.length ? '  ✗ أخطاء: ' + errors.slice(0, 5).join(' | ') : '  ✓ بلا أخطاء بالصفحة');
if (errors.length) fails++;
await browser.close(); server.close();
console.log(fails ? `\n✗ ${fails} فشل` : '\nكلشي تمام ✅');
process.exit(fails ? 1 : 0);
