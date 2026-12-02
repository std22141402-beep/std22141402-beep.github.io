// يجهّز واجهة البرنامج من نفس تطبيق دفتر (../daftar) حتى الحاسبة والموبايل يبقون نسخة وحدة.
// ويدمج الخطوط ومكتبة قارئ الباركود داخل البرنامج حتى يشتغل كامل بدون إنترنت.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const src = join(root, '..', 'daftar');
const out = join(root, 'dist');
const nm = join(root, 'node_modules');

rmSync(out, { recursive: true, force: true });
cpSync(src, out, { recursive: true, filter: (p) => !/README\.md$/.test(p) });

let html = readFileSync(join(out, 'index.html'), 'utf8');
const must = (cond, what) => { if (!cond) { console.error('✗ ' + what); process.exit(1); } };
must(html.includes('<script src="sync.js"></script>'), 'index.html لازم يحمّل sync.js');
must(existsSync(join(out, 'sync.js')), 'sync.js موجود');

// مكتبة قارئ الباركود (ZXing) محلية أول شي
const zx = join(nm, '@zxing', 'library', 'umd', 'index.min.js');
if (existsSync(zx)) {
  mkdirSync(join(out, 'vendor'), { recursive: true });
  cpSync(zx, join(out, 'vendor', 'zxing.min.js'));
  const a = "const ZXU=['https://cdn.jsdelivr.net";
  must(html.includes(a), 'رابط ZXing');
  html = html.replace(a, "const ZXU=['vendor/zxing.min.js','https://cdn.jsdelivr.net");
  console.log('✓ ZXing محلي');
}

// الخطوط محلية (نفس الخطوط: IBM Plex Sans Arabic و Reem Kufi)
const fonts = [['ibm-plex-sans-arabic', ['400', '600']], ['reem-kufi', ['500', '700']]];
if (fonts.every(([p]) => existsSync(join(nm, '@fontsource', p)))) {
  let css = '';
  for (const [p, ws] of fonts) {
    const d = join(nm, '@fontsource', p);
    cpSync(join(d, 'files'), join(out, 'vendor', 'fonts', p), { recursive: true });
    for (const w of ws) css += readFileSync(join(d, w + '.css'), 'utf8').replaceAll('./files/', './' + p + '/') + '\n';
  }
  writeFileSync(join(out, 'vendor', 'fonts', 'fonts.css'), css);
  const g = /<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]*" rel="stylesheet">/;
  must(g.test(html), 'رابط الخطوط');
  html = html.replace(g, '<link href="vendor/fonts/fonts.css" rel="stylesheet">')
    .replace('<link rel="preconnect" href="https://fonts.googleapis.com">\n', '')
    .replace('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n', '');
  console.log('✓ الخطوط محلية (' + readdirSync(join(out, 'vendor', 'fonts')).length + ')');
}

writeFileSync(join(out, 'index.html'), html);
console.log('✓ الواجهة جاهزة: ' + out);
