/* دفتر · طبقة الربط (Sync Layer)
   ───────────────────────────────────────────────────────────────
   نفس التطبيق يشتغل بأربع طرق، وهذا الملف يختار وحده:
   • desktop : برنامج الحاسبة (Tauri). البيانات بقاعدة SQLite على الجهاز، وتشتغل بدون إنترنت.
   • lan     : جهاز ثاني (موبايل/لابتوب) فاتح البرنامج من الحاسبة على الشبكة المحلية http://IP:8787
   • cloud   : أي جهاز بأي مكان (Remote Access) مربوط بالسحابة Supabase (PostgreSQL).
   • local   : هذا الجهاز بس (مثل قبل).
   يعطي التطبيق واجهة claude.use('db') اللي يستعملها للمزامنة سجل سجل (كل مادة، كل فاتورة...)
   ويحفظ التغييرات اللي ما وصلت (بدون نت) ويرسلها وحده لما يرجع الاتصال. */
(function () {
  'use strict';
  var TA = window.__TAURI__ && window.__TAURI__.core;
  var EV = window.__TAURI__ && window.__TAURI__.event;
  var LAN = !TA && window.DAFTAR_LAN === true;
  var LSg = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var LSs = function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };
  var cloud = null; try { cloud = JSON.parse(LSg('daftar:cloud') || 'null'); } catch (e) {}
  var CLOUD = !TA && !LAN && !!(cloud && cloud.on && cloud.url && cloud.key && cloud.shop && cloud.secret);
  var MODE = TA ? 'desktop' : LAN ? 'lan' : CLOUD ? 'cloud' : 'local';
  var REL = 'https://github.com/std22141402-beep/std22141402-beep.github.io/releases/tag/daftar-desktop';
  var G = ['items', 'parties', 'inv', 'vou', 'exp', 'chq'], COLS = G.concat(['app']);
  var st = { mode: MODE, ok: false, at: 0, err: '', live: false };
  var he = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  /* نص ثابت للسجل (المفاتيح مرتبة) حتى نقارن صح ويا الحاسبة والسحابة */
  var canon = function (v) { return JSON.stringify(v, function (k, x) { if (x && typeof x === 'object' && !Array.isArray(x)) { var o = {}; Object.keys(x).sort().forEach(function (y) { o[y] = x[y]; }); return o; } return x; }); };
  var toast = function (m, b) { try { window.T && T(m, b); } catch (e) {} };

  /* ===== الملفات بالحاسبة: النسخ والتصدير تنحفظ بمجلد Documents/Daftar ===== */
  var FILES = TA ? {
    save: function (o) {
      return new Promise(function (res, rej) {
        var r = new FileReader();
        r.onload = function () {
          var b64 = String(r.result).split(',')[1] || '';
          TA.invoke('save_file', { name: o.filename, b64: b64 }).then(function (p) { toast('✓ انحفظ: ' + p); res(p); }, function (e) { toast('تعذّر حفظ الملف: ' + e, 1); rej(e); });
        };
        r.onerror = rej; r.readAsDataURL(o.data);
      });
    }
  } : null;

  /* ===== الطباعة بالماك (WKWebView ما يطبع بـ window.print) ===== */
  if (TA && /Mac/i.test(navigator.platform || navigator.userAgent)) {
    window.print = function () {
      var pv = document.body.classList.contains('pv');
      if (pv) setTimeout(function () { document.body.classList.add('pv'); }, 0);
      setTimeout(function () {
        TA.invoke('print_page').catch(function (e) { toast('تعذّرت الطباعة: ' + e, 1); });
        if (pv) setTimeout(function () { addEventListener('pointerdown', function () { document.body.classList.remove('pv'); }, { once: true, capture: true }); }, 400);
      }, 60);
    };
  }

  if (MODE === 'local') {
    window.DSYNC = { mode: MODE, st: st, card: card, fill: fill, cloudSave: cloudSave };
    return;
  }

  /* ===== طرق الاتصال (كلها نفس الشكل: pull / push / reset) ===== */
  var T = {};
  if (TA) {
    T.pull = function (s) { return TA.invoke('docs_pull', { since: s }); };
    T.push = function (rows) { return TA.invoke('docs_push', { rows: rows }); };
    T.reset = function () { return TA.invoke('docs_reset'); };
  } else if (LAN) {
    var lk = function () { return LSg('daftar:lankey') || ''; };
    var req = function (m, u, b) {
      return fetch(u, { method: m, headers: { 'content-type': 'application/json', 'x-daftar-key': lk() }, body: b ? JSON.stringify(b) : undefined, cache: 'no-store' })
        .then(function (r) {
          if (r.status === 401) { needKey(); throw new Error('رمز الشبكة غلط'); }
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        });
    };
    T.pull = function (s) { return req('GET', '/api/docs?since=' + s); };
    T.push = function (rows) { return req('POST', '/api/docs', { rows: rows }); };
    T.reset = function () { return req('POST', '/api/reset', {}); };
  } else {
    var rpc = function (fn, a) {
      var body = { p_shop: cloud.shop, p_secret: cloud.secret }; for (var k in a) body[k] = a[k];
      return fetch(String(cloud.url).replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { 'content-type': 'application/json', apikey: cloud.key, authorization: 'Bearer ' + cloud.key }, body: JSON.stringify(body), cache: 'no-store' })
        .then(function (r) {
          if (r.ok) return r.json();
          return r.text().then(function (t) { throw new Error(/bad_secret|secret/i.test(t) ? 'رمز المحل غلط' : r.status === 404 ? 'قاعدة السحابة ما مجهّزة (شغّل schema.sql)' : 'HTTP ' + r.status); });
        });
    };
    T.pull = function (s) { return rpc('daftar_pull', { p_since: s }); };
    T.push = function (rows) { return rpc('daftar_push', { p_rows: rows }); };
    T.reset = function () { return rpc('daftar_reset', {}); };
  }

  /* ===== الذاكرة المحلية للمزامنة (IndexedDB) حتى يشتغل بدون اتصال ===== */
  var IDB = null;
  var idb = function () {
    if (IDB) return IDB;
    IDB = new Promise(function (res) {
      try {
        var r = indexedDB.open('daftar-sync', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('c'); };
        r.onsuccess = function () { res(r.result); }; r.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
    return IDB;
  };
  var cKey = MODE + ':' + (LAN ? location.host : CLOUD ? cloud.url + '|' + cloud.shop : 'pc');
  var idbGet = function () { return idb().then(function (d) { return d ? new Promise(function (res) { try { var q = d.transaction('c').objectStore('c').get(cKey); q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { res(null); }; } catch (e) { res(null); } }) : null; }); };
  var saveT = 0;
  var idbPut = function () {
    if (TA) return; clearTimeout(saveT);
    saveT = setTimeout(function () {
      var o = { seq: seq, c: {} }; COLS.forEach(function (c) { o.c[c] = Array.from(C[c].entries()); });
      idb().then(function (d) { if (d) try { d.transaction('c', 'readwrite').objectStore('c').put(o, cKey); } catch (e) {} });
    }, 400);
  };

  /* ===== قلب المزامنة ===== */
  var C = {}; COLS.forEach(function (c) { C[c] = new Map(); }); /* id → JSON */
  var seq = 0, subs = {}, metaSubs = [], booted = false, delivered = false, pulling = false, again = false;
  var OBK = 'daftar:outbox:' + cKey, outbox = [];
  try { outbox = JSON.parse(LSg(OBK) || '[]') || []; } catch (e) { outbox = []; }
  var saveOut = function () { LSs(OBK, outbox.length ? JSON.stringify(outbox) : null); };
  var pend = function (c, id) { for (var i = 0; i < outbox.length; i++) if (outbox[i].col === c && outbox[i].id === id) return true; return false; };

  function snap(c) {
    if (c === 'app') {
      var m = C.app.get('meta');
      metaSubs.forEach(function (cb) { try { cb({ exists: !!m, data: function () { return m ? JSON.parse(m) : undefined; } }); } catch (e) {} });
      return;
    }
    var arr = Array.from(C[c].values());
    (subs[c] || []).forEach(function (cb) { try { cb({ docs: arr.map(function (j) { return { data: function () { return JSON.parse(j); } }; }) }); } catch (e) {} });
  }
  function snapAll() { delivered = true; COLS.forEach(snap); }

  function apply(rows) {
    var ch = {};
    (rows || []).forEach(function (r) {
      var c = r.col; if (!C[c]) return;
      var id = String(r.id);
      if (pend(c, id)) return; /* تغيير محلي ما وصل بعد: يبقى المحلي */
      var j = r.deleted || r.data == null ? null : canon(r.data);
      var cur = C[c].has(id) ? C[c].get(id) : null;
      if (cur === j) return;
      if (j === null) C[c].delete(id); else C[c].set(id, j);
      ch[c] = 1;
    });
    return Object.keys(ch);
  }

  function pull() {
    if (pulling) { again = true; return Promise.resolve(); }
    pulling = true;
    return T.pull(seq).then(function (r) {
      var ch = apply(r && r.rows);
      if (r && r.seq != null) seq = +r.seq || seq;
      st.ok = true; st.at = Date.now(); st.err = '';
      if (!delivered) snapAll(); else ch.forEach(snap);
      if (ch.length || !delivered) idbPut();
      paint();
    }, function (e) {
      st.ok = false; st.err = String(e && e.message || e); paint();
      throw e;
    }).finally(function () { pulling = false; if (again) { again = false; setTimeout(pull, 0); } });
  }

  var flushT = 0, flushing = false;
  function queue(row) {
    outbox = outbox.filter(function (x) { return !(x.col === row.col && x.id === row.id); });
    outbox.push(row); saveOut();
    clearTimeout(flushT); flushT = setTimeout(flush, 40);
  }
  function flush() {
    if (flushing || !outbox.length) return;
    flushing = true;
    var rows = outbox.slice();
    T.push(rows).then(function () {
      outbox = outbox.filter(function (x) { return rows.indexOf(x) < 0; }); saveOut();
      st.ok = true; st.at = Date.now(); st.err = ''; paint();
      if (!TA) setTimeout(pull, 50);
    }, function (e) {
      st.ok = false; st.err = String(e && e.message || e); paint();
      setTimeout(flush, 4000);
    }).finally(function () { flushing = false; if (outbox.length) { clearTimeout(flushT); flushT = setTimeout(flush, 200); } });
  }

  function set(c, id, o) {
    id = String(id); var j = canon(o);
    if (C[c].get(id) === j) return Promise.resolve();
    C[c].set(id, j); idbPut(); queue({ col: c, id: id, data: o, deleted: false });
    return Promise.resolve();
  }
  function del(c, id) {
    id = String(id);
    if (!C[c].has(id)) return Promise.resolve();
    C[c].delete(id); idbPut(); queue({ col: c, id: id, data: null, deleted: true });
    return Promise.resolve();
  }

  function boot() {
    if (booted) return; booted = true;
    setTimeout(function () {
      var go = function () {
        pull().catch(function () { if (!delivered) setTimeout(go, 3000); });
      };
      if (TA) { go(); return; }
      idbGet().then(function (c) {
        if (c && c.c) { seq = +c.seq || 0; COLS.forEach(function (k) { (c.c[k] || []).forEach(function (e) { C[k].set(e[0], e[1]); }); }); snapAll(); }
        go();
      });
    }, 0);
    /* استقبال التغييرات من الأجهزة الثانية */
    if (TA && EV) EV.listen('docs-changed', function () { pull().catch(function () {}); });
    if (TA) updWatch();
    if (LAN) live();
    var every = TA ? 30000 : LAN ? 15000 : 4000;
    setInterval(function () { if (!document.hidden || TA) { pull().catch(function () {}); flush(); } }, every);
    addEventListener('online', function () { flush(); pull().catch(function () {}); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { flush(); pull().catch(function () {}); } });
    if (outbox.length) setTimeout(flush, 500);
  }
  function live() {
    try {
      var es = new EventSource('/api/events?k=' + encodeURIComponent(LSg('daftar:lankey') || ''));
      es.onmessage = function () { st.live = true; st.ev = (st.ev || 0) + 1; pull().catch(function () {}); };
      es.onopen = function () { st.live = true; pull().catch(function () {}); };
      es.onerror = function () { st.live = false; if (es.readyState === 2) { setTimeout(live, 3000); } };
    } catch (e) {}
  }

  var DBA = {
    collection: function (c) {
      return {
        doc: function (id) { return { set: function (o) { return set(c, id, o); }, delete: function () { return del(c, id); } }; },
        onSnapshot: function (cb) { (subs[c] = subs[c] || []).push(cb); boot(); if (delivered) snap(c); return function () {}; }
      };
    },
    doc: function () {
      return {
        set: function (o) { return set('app', 'meta', o); },
        delete: function () { return del('app', 'meta'); },
        onSnapshot: function (cb) { metaSubs.push(cb); boot(); if (delivered) snap('app'); return function () {}; }
      };
    }
  };

  /* بعد استرجاع نسخة احتياطية: النسخة تبدّل بيانات كل الأجهزة */
  var resetP = null;
  try { if (sessionStorage.getItem('daftar:syncReset')) { sessionStorage.removeItem('daftar:syncReset'); resetP = T.reset().then(function (r) { seq = r && r.seq != null ? +r.seq : seq; COLS.forEach(function (c) { C[c].clear(); }); outbox = []; saveOut(); delivered = true; idbPut(); }); } } catch (e) {}

  window.claude = {
    files: !!FILES,
    use: function (k) {
      if (k === 'db') return (resetP || Promise.resolve()).then(function () { if (resetP) setTimeout(function () { COLS.forEach(snap); }, 0); return DBA; }, function () { return DBA; });
      if (k === 'downloads') return Promise.resolve(FILES);
      return Promise.resolve(null);
    }
  };

  /* ===== التحديث التلقائي لبرنامج الحاسبة ===== */
  function updWatch() {
    if (EV) EV.listen('update-available', function (e) { updBanner(e.payload); });
    setTimeout(function () { TA.invoke('update_info').then(function (i) { if (i && i.available) updBanner(i); }, function () {}); }, 12000);
  }
  function updBanner(i) {
    if (!i || !i.available || document.getElementById('updb')) return;
    try { if (sessionStorage.getItem('daftar:updLater') === i.latest) return; } catch (e) {}
    if (!document.getElementById('updcss')) { var c = document.createElement('style'); c.id = 'updcss'; c.textContent = '.updb{position:fixed;top:calc(env(safe-area-inset-top) + 8px);left:50%;transform:translateX(-50%);z-index:70;display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;max-width:calc(100% - 16px);background:var(--card);color:var(--tx);border:1px solid var(--pri);border-radius:14px;padding:8px 12px;box-shadow:0 6px 24px rgba(0,0,0,.18);font-size:14px}.updb .btn{width:auto;margin:0;padding:8px 14px}'; document.head.appendChild(c); }
    var d = document.createElement('div'); d.id = 'updb'; d.className = 'updb';
    d.innerHTML = '<span>⬆️ تحديث جديد لبرنامج الحاسبة <b dir="ltr">' + he(i.latest) + '</b></span><button class="btn" id="updgo">تحديث الآن</button><button class="pb" id="updlt">لاحقاً</button>';
    document.body.appendChild(d);
    d.querySelector('#updgo').onclick = function () { updNow(this); };
    d.querySelector('#updlt').onclick = function () { try { sessionStorage.setItem('daftar:updLater', i.latest); } catch (e) {} d.remove(); };
  }
  function updNow(b) {
    try { if (typeof drPut === 'function') drPut(tab); } catch (e) {}
    if (b) { b.disabled = true; b.textContent = 'جاري التنزيل…'; }
    toast('⬆️ جاري تنزيل التحديث… البرنامج راح يسد ويرجع ينفتح وحده');
    TA.invoke('update_now').catch(function (e) { toast(String(e), 1); if (b) { b.disabled = false; b.textContent = 'تحديث الآن'; } });
  }

  /* ===== رمز الشبكة المحلية ===== */
  var asked = false;
  function needKey() {
    if (asked) return; asked = true;
    var show = function () {
      var d = document.createElement('div');
      d.className = 'dlg'; d.style.zIndex = 80;
      d.innerHTML = '<div class="card"><h2 style="margin-bottom:6px">📶 رمز الشبكة</h2><p class="mut" style="margin:0 0 10px">اكتب رمز الشبكة اللي يطلع ببرنامج الحاسبة (الإعدادات ← الربط).</p><label>رمز الشبكة<input id="lnk" inputmode="numeric" autocomplete="off"></label><button class="btn" id="lnkgo">ربط</button></div>';
      document.body.appendChild(d);
      var go = function () { var v = (d.querySelector('#lnk').value || '').trim(); if (!v) return; LSs('daftar:lankey', v); location.reload(); };
      d.querySelector('#lnkgo').onclick = go;
      d.querySelector('#lnk').onkeydown = function (e) { if (e.key === 'Enter') go(); };
      setTimeout(function () { d.querySelector('#lnk').focus(); }, 100);
    };
    if (document.body) show(); else addEventListener('DOMContentLoaded', show);
  }

  window.DSYNC = { mode: MODE, st: st, card: card, fill: fill, cloudSave: cloudSave, pull: pull, flush: flush, pending: function () { return outbox.length; }, updNow: updNow, updCard: updCard, dbg: function () { var o = { seq: seq, pulling: pulling, again: again, delivered: delivered, subs: Object.keys(subs).map(function (k) { return k + ':' + subs[k].length; }) }; COLS.forEach(function (c) { o[c] = C[c].size; }); return o; } };

  /* ===== بطاقة «الربط» بالإعدادات ===== */
  function paint() { var e = document.getElementById('dsyst'); if (e) e.innerHTML = stTxt(); }
  function stTxt() {
    if (MODE === 'local') return '';
    var t = st.at ? new Date(st.at).toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' }) : '';
    var n = outbox.length;
    return (st.ok ? '<b style="color:var(--grn)">● متصل</b>' + (t ? ' · آخر مزامنة ' + t : '') : '<b style="color:var(--red)">● ما متصل</b>' + (st.err ? ' · ' + he(st.err) : '') + ' · يشتغل عادي وراح يرسل التغييرات لما يرجع الاتصال') + (n ? ' · بانتظار الإرسال: ' + n : '');
  }
  function cloudSave(on) {
    var g = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    if (!on) { if (TA) return TA.invoke('cloud_set', { cfg: { on: false } }).then(function () { toast('انفصل عن السحابة'); fill(); }); LSs('daftar:cloud', null); location.reload(); return; }
    var c = { on: true, url: g('csu'), key: g('csk'), shop: g('css'), secret: g('csp') };
    if (!/^https:\/\//.test(c.url) || !c.key || !c.shop || c.secret.length < 6) return toast('أكمل بيانات السحابة: الرابط والمفتاح ورمز المحل، والرمز السري 6 أحرف أو أكثر', 1);
    if (TA) return TA.invoke('cloud_set', { cfg: c }).then(function () { toast('✓ انربط بالسحابة'); setTimeout(fill, 1500); }, function (e) { toast(String(e), 1); });
    LSs('daftar:cloud', JSON.stringify(c)); try { sessionStorage.setItem('daftar:msg', 'تم الربط بالسحابة ✓'); } catch (e) {} location.reload();
  }
  function cloudForm(c, on) {
    c = c || {};
    var i = function (id, l, v, x) { return '<label>' + l + '<input id="' + id + '" value="' + he(v || '') + '" autocomplete="off" autocapitalize="off" spellcheck="false" ' + (x || '') + '></label>'; };
    return '<details class="whd"' + (on ? '' : '') + '><summary><b>☁️ السحابة (Supabase): الوصول من أي مكان</b>' + (on ? '<span class="whn">مربوط</span>' : '') + '</summary><div style="padding:8px 2px 0">'
      + '<p class="mut" style="margin:0 0 8px;font-size:13px">كل الأجهزة المربوطة بنفس «رمز المحل» تشوف نفس البيانات من أي مكان بالإنترنت. مرة وحدة: سوّي مشروع مجاني على supabase.com وشغّل ملف <code>schema.sql</code> اللي ويا البرنامج.</p>'
      + i('csu', 'رابط المشروع (Project URL)', c.url, 'dir="ltr" placeholder="https://xxxx.supabase.co"') + i('csk', 'المفتاح العام (anon key)', c.key, 'dir="ltr"')
      + '<div class="row">' + i('css', 'رمز المحل', c.shop, 'dir="ltr" placeholder="shop1"') + i('csp', 'الرمز السري للمحل', c.secret, 'dir="ltr" type="password"') + '</div>'
      + '<div class="row"><button class="btn" onclick="DSYNC.cloudSave(1)">' + (on ? 'حفظ وإعادة الربط' : 'ربط بالسحابة') + '</button>' + (on ? '<button class="btn g" style="color:var(--red)" onclick="DSYNC.cloudSave(0)">فصل</button>' : '') + '</div></div></details>';
  }
  function card() {
    var title = { desktop: '🖥️ برنامج الحاسبة', lan: '📶 متصل بالحاسبة (شبكة محلية)', cloud: '☁️ متصل بالسحابة', local: '📱 هذا الجهاز فقط' }[MODE];
    var body = '<p style="margin:0 0 6px"><b>' + title + '</b></p><p class="mut" id="dsyst" style="margin:0 0 10px;font-size:13px">' + stTxt() + '</p><div id="dsy"></div>';
    setTimeout(fill, 0);
    return '<section class="card"><h2>🔗 الربط: الحاسبة والشبكة والسحابة</h2>' + body + '</section>';
  }
  function updCard(i) {
    var e = document.getElementById('updc'); if (!e || !i) return;
    e.innerHTML = '<p class="mut" style="font-size:13px;margin:0 0 6px">النسخة <b dir="ltr">' + he(i.current) + '</b>' + (i.available ? ' · <b style="color:var(--pri)">أكو تحديث: ' + he(i.latest) + '</b>' : i.latest ? ' · هاي آخر نسخة ✓' : '') + (i.err ? ' · ' + he(i.err) : '') + '</p>'
      + (!i.supported ? '<p class="mut" style="font-size:12px;margin:0">التحديث التلقائي لويندوز. بالماك نزّل النسخة الجديدة من صفحة الإصدار.</p>'
        : i.available ? '<button class="btn" onclick="DSYNC.updNow(this)">⬆️ تحديث الآن</button><p class="mut" style="font-size:12px;margin:6px 0 0">البرنامج يسد ويرجع ينفتح وحده، والبيانات ما تتأثر (وتنحفظ نسخة قبل التحديث).</p>'
        : '<button class="btn g" onclick="this.disabled=true;this.textContent=\'جاري الفحص…\';__TAURI__.core.invoke(\'update_check\').then(DSYNC.updCard,e=>T(String(e),1))">🔄 فحص التحديث</button>');
  }
  function fill() {
    var el = document.getElementById('dsy'); if (!el) return;
    if (MODE === 'local') {
      el.innerHTML = '<p class="mut" style="margin:0 0 8px;font-size:13px">البيانات محفوظة على هذا الجهاز بس. تكدر تربطه:</p>'
        + '<p style="margin:0 0 8px;font-size:14px">🖥️ <b>برنامج الحاسبة</b> (ويندوز وماك): يشتغل بدون إنترنت بقاعدة SQLite، ويخلي الموبايلات تتصل بيه بالشبكة المحلية. <a href="' + REL + '" target="_blank" rel="noopener">تنزيل البرنامج</a></p>'
        + cloudForm(cloud, false);
      return;
    }
    if (MODE === 'lan') {
      el.innerHTML = '<p class="mut" style="margin:0 0 8px;font-size:13px">البيانات محفوظة بالحاسبة (' + he(location.host) + ')، وهذا الجهاز يقرا ويكتب عليها مباشرة. إذا انقطعت الشبكة يكمل شغل والتغييرات توصل وحدها لما ترجع.</p><button class="btn g" onclick="localStorage.removeItem(\'daftar:lankey\');location.reload()">تغيير رمز الشبكة</button>';
      return;
    }
    if (MODE === 'cloud') {
      el.innerHTML = '<p class="mut" style="margin:0 0 8px;font-size:13px">رمز المحل: <b dir="ltr">' + he(cloud.shop) + '</b>. بدون إنترنت يكمل شغل والتغييرات توصل وحدها لما يرجع.</p>' + cloudForm(cloud, true);
      return;
    }
    el.innerHTML = '<p class="mut">جاري التحميل…</p>';
    TA.invoke('sys_info').then(function (s) {
      var lan = s.lan || {}, cl = s.cloud || {}, cs = s.cloud_status || {};
      var urls = (lan.ips || []).map(function (ip) { return 'http://' + ip + ':' + lan.port; });
      el.innerHTML = '<p class="mut" style="margin:0 0 8px;font-size:13px">قاعدة البيانات SQLite على هذا الجهاز وتشتغل بدون إنترنت:<br><code dir="ltr" style="word-break:break-all">' + he(s.db_path) + '</code><br>نسخة احتياطية تلقائية كل يوم بمجلد <code dir="ltr" style="word-break:break-all">' + he(s.backups_dir) + '</code></p>'
        + '<div class="row"><button class="btn g" onclick="__TAURI__.core.invoke(\'backup_now\').then(p=>T(\'✓ انحفظت: \'+p),e=>T(String(e),1))">💾 نسخة الآن</button><button class="btn g" onclick="__TAURI__.core.invoke(\'open_dir\',{which:\'backups\'})">📂 فتح مجلد النسخ</button></div>'
        + '<details class="whd" open><summary><b>📶 الشبكة المحلية (LAN)</b><span class="whn">' + (lan.on ? 'شغّالة' : 'طافية') + '</span></summary><div style="padding:8px 2px 0">'
        + (lan.on ? '<p style="margin:0 0 6px">من أي موبايل أو لابتوب على نفس الواي فاي افتح:</p>' + urls.map(function (u) { return '<p style="margin:0 0 4px"><b dir="ltr" style="font-size:17px">' + he(u) + '</b></p>'; }).join('') + '<p style="margin:8px 0">رمز الشبكة: <b dir="ltr" style="font-size:20px;letter-spacing:2px">' + he(lan.key) + '</b></p><p class="mut" style="font-size:13px;margin:0 0 8px">كل جهاز يدخل بمستخدمه (الاسم أو الرقم والرمز) ويشتغل على نفس بيانات الحاسبة مباشرة.</p>' + (lan.err ? '<p style="color:var(--red)">' + he(lan.err) + '</p>' : '')
          : '<p class="mut" style="margin:0 0 8px;font-size:13px">شغّلها حتى الموبايلات واللابتوبات بالمحل تشتغل على نفس بيانات هاي الحاسبة.</p>')
        + '<div class="row"><button class="btn' + (lan.on ? ' g' : '') + '" onclick="__TAURI__.core.invoke(\'lan_set\',{on:' + (!lan.on) + ',regen:false}).then(()=>DSYNC.fill(),e=>T(String(e),1))">' + (lan.on ? 'إطفاء الشبكة' : 'تشغيل الشبكة') + '</button>' + (lan.on ? '<button class="btn g" onclick="__TAURI__.core.invoke(\'lan_set\',{on:true,regen:true}).then(()=>DSYNC.fill())">رمز جديد</button>' : '') + '</div></div></details>'
        + cloudForm(cl, !!cl.on)
        + (cl.on ? '<p class="mut" style="font-size:13px;margin:8px 0 0">' + (cs.ok ? '<b style="color:var(--grn)">● السحابة متصلة</b>' : '<b style="color:var(--red)">● السحابة ما متصلة</b>' + (cs.err ? ' · ' + he(cs.err) : '')) + (cs.at ? ' · ' + new Date(cs.at).toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' }) : '') + (cs.pending ? ' · بانتظار الإرسال: ' + cs.pending : '') + ' <button class="pb" onclick="__TAURI__.core.invoke(\'cloud_sync_now\').then(()=>setTimeout(DSYNC.fill,1500))">مزامنة الآن</button></p>' : '')
        + '<div id="updc" style="margin-top:10px"><p class="mut" style="font-size:12px;margin:0">النسخة ' + he(s.version || '') + '</p></div>';
      TA.invoke('update_info').then(updCard, function () {});
    }, function (e) { el.innerHTML = '<p style="color:var(--red)">' + he(e) + '</p>'; });
  }
})();
