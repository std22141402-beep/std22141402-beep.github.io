// فحص البرنامج الحقيقي بعد البناء (CI): يشغّل خادم الشبكة المحلية داخل البرنامج ويجرّب كل الـ API.
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const B = 'http://127.0.0.1:8787', K = '111111';
let fails = 0;
const ok = (name, cond, info = '') => { console.log((cond ? '✓ ' : '✗ ') + name + (info ? '  ' + info : '')); if (!cond) fails++; };
const H = { 'content-type': 'application/json', 'x-daftar-key': K };
const j = async (p, o = {}) => { const r = await fetch(B + p, o); return { st: r.status, body: r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text(), ct: r.headers.get('content-type') }; };
const push = (rows) => j('/api/docs', { method: 'POST', headers: H, body: JSON.stringify({ rows }) });
const pull = (s) => j('/api/docs?since=' + s, { headers: H });

let up = false;
for (let i = 0; i < 60 && !up; i++) { try { up = (await fetch(B + '/api/ping')).ok; } catch { await new Promise((r) => setTimeout(r, 1000)); } }
ok('LAN server up', up);
if (!up) process.exit(1);

ok('no key → 401', (await j('/api/docs?since=0')).st === 401);
ok('wrong key → 401', (await j('/api/docs?since=0', { headers: { 'x-daftar-key': '000000' } })).st === 401);

const idx = await j('/');
ok('index served', idx.st === 200 && String(idx.body).includes('window.DAFTAR_LAN=true') && String(idx.body).includes('sync.js'));
ok('sync.js served', (await j('/sync.js')).st === 200);
ok('zxing bundled', (await j('/vendor/zxing.min.js')).st === 200);
ok('fonts bundled', (await j('/vendor/fonts/fonts.css')).st === 200);

const p0 = await pull(0);
ok('pull empty', p0.st === 200 && Array.isArray(p0.body.rows), JSON.stringify(p0.body).slice(0, 80));

// تحديث فوري (SSE)
const ac = new AbortController();
let got = false;
const sse = fetch(B + '/api/events?k=' + K, { signal: ac.signal }).then(async (r) => {
  const rd = r.body.getReader(); const td = new TextDecoder();
  while (true) { const { value, done } = await rd.read(); if (done) break; if (/data: \d+/.test(td.decode(value))) { got = true; break; } }
}).catch(() => {});
await new Promise((r) => setTimeout(r, 500));

const item = { id: 1700000000000, name: 'رز بسمتي', qty: 10, cost: 20000, price: 25000, w: { 0: 10 } };
const a = await push([{ col: 'items', id: String(item.id), data: item }, { col: 'app', id: 'meta', data: { co: 'محل تجربة', wh: [{ id: 0, name: 'المخزن الرئيسي' }] } }, { col: 'evil', id: 'x', data: { a: 1 } }]);
ok('push', a.st === 200 && a.body.seq >= 2, JSON.stringify(a.body));
await new Promise((r) => setTimeout(r, 1500));
ok('SSE live event', got);
ac.abort();

const p1 = await pull(0);
const it = p1.body.rows.find((r) => r.col === 'items');
ok('pull returns item', it && it.data.name === 'رز بسمتي' && it.data.qty === 10, JSON.stringify(it));
ok('unknown collection rejected', !p1.body.rows.some((r) => r.col === 'evil'));

const again = await push([{ col: 'items', id: String(item.id), data: item }]);
ok('unchanged push = no new seq', again.body.seq === a.body.seq, a.body.seq + ' → ' + again.body.seq);

const s1 = again.body.seq;
await push([{ col: 'items', id: String(item.id), data: { ...item, qty: 9 } }]);
const p2 = await pull(s1);
ok('incremental pull', p2.body.rows.length === 1 && p2.body.rows[0].data.qty === 9);

const s2 = p2.body.seq;
await push([{ col: 'items', id: String(item.id), data: null, deleted: true }]);
const p3 = await pull(s2);
ok('delete propagates', p3.body.rows.length === 1 && p3.body.rows[0].deleted === true);
ok('first pull skips deleted', !(await pull(0)).body.rows.some((r) => r.col === 'items'));

await push([{ col: 'items', id: '5', data: { id: 5, name: 'سكر' } }]);
const rs = await j('/api/reset', { method: 'POST', headers: H });
ok('reset', rs.st === 200 && (await pull(0)).body.rows.length === 0);

// النسخ الاحتياطية بمجلد المستندات/Daftar/backups
const dirs = [join(homedir(), 'Documents', 'Daftar', 'backups'), join(homedir(), 'Daftar', 'backups')];
const bd = dirs.find((d) => existsSync(d));
const files = bd ? readdirSync(bd) : [];
ok('backup before restore', files.some((f) => f.includes('قبل-الاسترجاع')), bd + ' ' + files.join(', '));

if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('ALL OK');
