/* =====================================================================
   سَما (SAMA) — الرجعة للسما: سباق أبو جاسم، 100 لاعب
   اللوبي، الواجهة، التحكم، الصوت (مصممة لسفاري على الآيفون: طولي وعرضي)
   ===================================================================== */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;
  const rand32 = () => (Math.random() * 4294967296) >>> 0;

  // ---------------------------------------------------------------- الحفظ
  const KEY = 'natta.v1';
  const DEF = { best: 0, coins: 0, owned: ['green'], skin: 'green', control: 'touch', sound: true, music: true, tut: false, games: 0, a2hs: false, hero: false };
  let save;
  try { save = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { save = Object.assign({}, DEF); }
  save.owned = Array.isArray(save.owned) ? save.owned.slice() : ['green'];
  if (!save.owned.includes('green')) save.owned.unshift('green');
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* وضع التصفح الخاص */ } }

  // ---------------------------------------------------------------- الشخصيات
  const SKINS = [
    { id: 'green', name: 'نطّوط', body: '#5BD16B', dark: '#2C8F43', belly: '#C4F7BC', price: 0 },
    { id: 'orange', name: 'برتقالة', body: '#FF9F3D', dark: '#C9620F', belly: '#FFDDB0', price: 60, acc: 'leaf' },
    { id: 'ghost', name: 'شبح', body: '#F2F5FF', dark: '#9AA6D6', belly: '#FFFFFF', price: 150, acc: 'blush' },
    { id: 'ninja', name: 'نينجا', body: '#30354A', dark: '#14172A', belly: '#565C7A', price: 300, acc: 'band' },
    { id: 'alien', name: 'فضائي', body: '#A4F07F', dark: '#4FA637', belly: '#E1FFD2', price: 500, acc: 'antenna' },
    { id: 'fire', name: 'ناري', body: 'fire', dark: '#8E1A00', belly: '#FFF1A8', price: 700 }, // نفس نطّوط بس جسمه يلتهب
    { id: 'king', name: 'الملك', body: '#FFD23F', dark: '#C99300', belly: '#FFF2B3', price: 900, acc: 'crown' },
    { id: 'rainbow', name: 'أسطورة', body: 'rainbow', dark: '#6C3FA0', belly: '#FFFFFF', unlockScore: 5000, acc: 'star' },
    { id: 'explorer', name: 'المغامر', body: '#E9B872', dark: '#9A6326', belly: '#FFF1D6', story: true, acc: 'hat' }, // جائزة التاجر بنهاية المغامرة
  ];
  const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

  // ---------------------------------------------------------------- الصوت (كله مولّد، بدون ملفات)
  const mf = (m) => 440 * Math.pow(2, (m - 69) / 12); // رقم النوتة ← تردد

  /** مُركّب أصوات صغير: يشتغل على الصوت الحقيقي، أو على OfflineAudioContext للفحص وتسجيل العينات */
  function createSynth(ac, dest, irSec = 1.4) {
    const out = ac.createGain(); out.gain.value = 1.1;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 12; comp.ratio.value = 4;
    out.connect(comp); comp.connect(dest || ac.destination);
    // صدى غرفة خفيف (reverb) يخلي الأصوات أنعم وأحلى
    const len = Math.floor(ac.sampleRate * irSec), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const conv = ac.createConvolver(); conv.buffer = ir;
    const revIn = ac.createGain(); revIn.gain.value = 0.5; revIn.connect(conv); conv.connect(comp);
    // صدى يتكرر (echo) — للشبح
    const echoIn = ac.createGain(), dl = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter();
    dl.delayTime.value = 0.21; fb.gain.value = 0.38; lp.type = 'lowpass'; lp.frequency.value = 2200;
    echoIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(comp);
    const noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

    const D = { rev: 0.12, echo: 0, t0: 0, gain: 1 };
    const at = (o) => ac.currentTime + D.t0 + (o.t || 0);
    /** صوت يمشي من جهة لجهة (يمين/يسار) إذا الجهاز يدعم */
    function pan(g, o, t, dur) {
      if (o.pan == null || !ac.createStereoPanner) return g;
      const p = ac.createStereoPanner(); p.pan.setValueAtTime(o.pan, t);
      if (o.pan1 != null) p.pan.linearRampToValueAtTime(o.pan1, t + dur);
      g.connect(p); return p;
    }
    function route(g, o) {
      g.connect(out);
      const r = o.rev != null ? o.rev : D.rev, e = o.echo != null ? o.echo : D.echo;
      if (r > 0) { const s = ac.createGain(); s.gain.value = r; g.connect(s); s.connect(revIn); }
      if (e > 0) { const s = ac.createGain(); s.gain.value = e; g.connect(s); s.connect(echoIn); }
    }
    function env(g, t, a, v, dur) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, a + 0.01));
    }
    function voice(o) {
      if (!(o.vol * D.gain > 0.0002) || !(o.dur > 0)) return; // نوتة صامتة: ما نعزفها
      const t = at(o), dur = o.dur, osc = ac.createOscillator();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f, t);
      if (o.f1 && o.f1 !== o.f) osc.frequency.exponentialRampToValueAtTime(o.f1, t + (o.glide || dur));
      if (o.detune) osc.detune.value = o.detune;
      let node = osc;
      if (o.vib) {
        const l = ac.createOscillator(), lg = ac.createGain();
        l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1];
        l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.05);
      }
      if (o.filter) {
        const fl = ac.createBiquadFilter(); fl.type = o.filter[0];
        fl.frequency.setValueAtTime(o.filter[1], t);
        if (o.filter[2]) fl.frequency.exponentialRampToValueAtTime(o.filter[2], t + dur);
        fl.Q.value = o.filter[3] || 0.7; node.connect(fl); node = fl;
      }
      const g = ac.createGain(); env(g, t, o.attack || 0.006, o.vol * D.gain, dur);
      node.connect(g); route(pan(g, o, t, dur), o);
      osc.start(t); osc.stop(t + dur + 0.05);
    }
    function noise(o) {
      if (!(o.vol * D.gain > 0.0002) || !(o.dur > 0)) return null;
      const t = at(o), dur = o.dur, s = ac.createBufferSource(), fl = ac.createBiquadFilter();
      s.buffer = noiseBuf; s.loop = true;
      fl.type = o.type || 'lowpass'; fl.frequency.setValueAtTime(o.f, t);
      if (o.f1) fl.frequency.exponentialRampToValueAtTime(o.f1, t + (o.glide || dur));
      fl.Q.value = o.q || 0.8;
      const g = ac.createGain(); env(g, t, o.attack || 0.01, o.vol * D.gain, dur);
      s.connect(fl); fl.connect(g); route(pan(g, o, t, dur), o);
      s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
      return { s, g };
    }
    /** طقطقة نار */
    function crackle(n, span, vol, t0 = 0) {
      for (let i = 0; i < n; i++) {
        noise({ t: t0 + Math.random() * span, dur: 0.012 + Math.random() * 0.012, type: 'highpass', f: 2500 + Math.random() * 3000, vol: vol * (0.4 + Math.random() * 0.6), attack: 0.001, rev: 0.05 });
      }
    }
    return { ac, D, voice, noise, crackle };
  }

  // آلات صغيرة تستعملها الشخصيات
  const pluck = (S, f, t = 0, vol = 0.12, dur = 0.5) =>            // وتر مثل الكوتو الياباني
    S.voice({ type: 'sawtooth', f, t, dur, vol, attack: 0.003, filter: ['lowpass', Math.min(f * 8, 9000), f * 1.2, 1.5] });
  const brass = (S, f, t = 0, dur = 0.2, vol = 0.1, vib) => {       // بوق ملكي
    S.voice({ type: 'sawtooth', f: f * 0.96, f1: f, glide: 0.04, t, dur, vol, attack: 0.025, filter: ['lowpass', Math.min(f * 6, 9000), f * 2, 1.2], vib });
    S.voice({ type: 'square', f, t, dur, vol: vol * 0.3, attack: 0.03, filter: ['lowpass', Math.min(f * 3, 9000), f * 1.5] });
  };
  const bell = (S, f, t = 0, vol = 0.16, dur = 0.7) => {             // جرس سحري
    S.voice({ f, t, dur, vol, attack: 0.003 });
    S.voice({ f: f * 2, t, dur: dur * 0.5, vol: vol * 0.35, attack: 0.003 });
    S.voice({ f: f * 3, t, dur: dur * 0.25, vol: vol * 0.15, attack: 0.002 });
    S.voice({ f: f * 4, t, dur: dur * 0.35, vol: vol * 0.08, detune: 9, attack: 0.003 });
  };

  /**
   * أصوات كل شخصية: jump (كل قفزة، نوتاتها تمشي على سلّم موسيقي حتى تطلع لحن)،
   * boost (نابض/ترامبولين)، lose (الخسارة)، hello (لما تختارها بالمتجر)
   */
  const PACKS = {
    // نطّوط: «بوينغ» مطاطي مرح
    green: {
      rev: 0.12, scale: [67, 69, 72, 74, 76, 79],
      gain: { jump: 0.82, boost: 1.0, lose: 0.62, hello: 0.82 },
      jump(S, f) { S.voice({ f: f * 0.7, f1: f * 1.5, dur: 0.15, vol: 0.26 }); S.voice({ type: 'triangle', f: f * 0.35, f1: f * 0.75, dur: 0.1, vol: 0.1 }); },
      boost(S, k) { S.voice({ f: 200 * k, f1: 950 * k, glide: 0.35, dur: 0.5, vol: 0.26, vib: [16, 35] }); S.voice({ type: 'triangle', f: 100 * k, f1: 480 * k, glide: 0.3, dur: 0.35, vol: 0.1 }); },
      lose(S) { S.voice({ f: 660, dur: 0.2, vol: 0.2, vib: [6, 8] }); S.voice({ f: 494, f1: 180, glide: 0.7, t: 0.2, dur: 0.8, vol: 0.22, vib: [6, 10] }); },
      hello(S) { [72, 79].forEach((m, i) => S.voice({ f: mf(m) * 0.7, f1: mf(m) * 1.5, t: i * 0.13, dur: 0.16, vol: 0.24 })); },
    },
    // برتقالة: «بلوب» عصيري مثل قطرة
    orange: {
      rev: 0.14, scale: [69, 72, 74, 76, 79, 81],
      gain: { jump: 0.6, boost: 0.94, lose: 1.2, hello: 0.88 },
      jump(S, f) {
        S.voice({ f: f * 2.2, f1: f * 0.8, dur: 0.045, vol: 0.2, attack: 0.002 });
        S.voice({ f: f * 0.8, f1: f * 1.6, t: 0.035, dur: 0.09, vol: 0.24 });
        S.noise({ type: 'bandpass', f: 2800, q: 2, dur: 0.04, vol: 0.06 });
      },
      boost(S, k) { S.noise({ f: 3500, f1: 300, dur: 0.35, vol: 0.2 }); [0, 0.07, 0.14].forEach((t, i) => S.voice({ f: (350 + i * 220) * k, f1: (700 + i * 400) * k, t, dur: 0.09, vol: 0.18 })); },
      lose(S) { S.noise({ f: 1500, f1: 120, dur: 0.4, vol: 0.28 }); S.voice({ f: 300, f1: 70, dur: 0.4, vol: 0.2 }); S.voice({ f: 520, f1: 260, t: 0.35, dur: 0.5, vol: 0.12, vib: [5, 6] }); },
      hello(S) { [0, 0.09, 0.18].forEach((t, i) => { const f = mf(72 + i * 4); S.voice({ f: f * 2, f1: f * 0.8, t, dur: 0.04, vol: 0.16 }); S.voice({ f: f * 0.8, f1: f * 1.6, t: t + 0.03, dur: 0.09, vol: 0.2 }); }); },
    },
    // شبح: «ووووو» هوائي مع صدى
    ghost: {
      rev: 0.35, echo: 0.35, scale: [62, 65, 67, 69, 72, 74],
      gain: { jump: 1.15, boost: 0.95, lose: 0.86, hello: 1.25 },
      jump(S, f) { S.voice({ f: f * 0.92, f1: f * 1.15, dur: 0.38, vol: 0.13, attack: 0.05, vib: [5, f * 0.015] }); S.noise({ type: 'bandpass', f: f * 3, q: 6, dur: 0.3, vol: 0.03, attack: 0.05 }); },
      boost(S, k) { S.voice({ f: 280 * k, f1: 720 * k, glide: 0.6, dur: 0.85, vol: 0.16, attack: 0.08, vib: [5.5, 9] }); S.voice({ type: 'triangle', f: 420 * k, f1: 1080 * k, glide: 0.6, dur: 0.7, vol: 0.05, attack: 0.1 }); },
      lose(S) { S.voice({ f: 520, f1: 170, glide: 1.1, dur: 1.3, vol: 0.17, attack: 0.08, vib: [4.5, 10] }); S.noise({ type: 'bandpass', f: 900, f1: 300, q: 4, dur: 1.1, vol: 0.04 }); },
      hello(S) { S.voice({ f: mf(62), f1: mf(69), glide: 0.35, dur: 0.5, vol: 0.14, attack: 0.08, vib: [5, 6] }); S.voice({ f: mf(69), f1: mf(65), t: 0.45, glide: 0.4, dur: 0.6, vol: 0.13, attack: 0.08, vib: [5, 6] }); },
    },
    // نينجا: «شّش» سيف بالهوا ووتر ياباني
    ninja: {
      rev: 0.1, scale: [64, 65, 69, 71, 72, 76],
      gain: { jump: 2.5, boost: 1.8, lose: 1.04, hello: 1.05 },
      jump(S, f) { S.noise({ type: 'bandpass', f: 5000, f1: 1200, q: 1.4, dur: 0.11, vol: 0.2, attack: 0.004 }); S.voice({ type: 'triangle', f: f * 2, dur: 0.05, vol: 0.12, attack: 0.002 }); },
      boost(S, k) {
        S.noise({ type: 'bandpass', f: 6000, f1: 900, q: 1.2, dur: 0.22, vol: 0.22 });
        const f = 2400 * k; // «شِنغ!» معدني
        S.voice({ f, t: 0.05, dur: 0.6, vol: 0.06, attack: 0.002 }); S.voice({ f: f * 1.51, t: 0.05, dur: 0.45, vol: 0.04, attack: 0.002 }); S.voice({ f: f * 2.24, t: 0.05, dur: 0.3, vol: 0.03, attack: 0.002 });
      },
      lose(S) { S.noise({ f: 500, f1: 150, dur: 0.18, vol: 0.3 }); [76, 72, 69, 64].forEach((m, i) => pluck(S, mf(m), 0.12 + i * 0.16, 0.13, 0.6)); },
      hello(S) { [64, 69, 71, 76].forEach((m, i) => pluck(S, mf(m), i * 0.08, 0.12, 0.5)); S.noise({ type: 'bandpass', f: 5000, f1: 1500, q: 1.4, t: 0.32, dur: 0.12, vol: 0.18 }); },
    },
    // فضائي: «بيووو» خيال علمي
    alien: {
      rev: 0.16, scale: [60, 62, 64, 66, 68, 70, 72],
      gain: { jump: 2.4, boost: 2.5, lose: 1.03, hello: 2.6 },
      jump(S, f) { S.voice({ type: 'square', f, f1: f * 2.4, dur: 0.12, vol: 0.07, vib: [32, f * 0.08], filter: ['lowpass', 3500] }); S.voice({ f: f * 2, f1: f * 4, dur: 0.08, vol: 0.06 }); },
      boost(S, k) { S.voice({ type: 'sawtooth', f: 300 * k, f1: 1800 * k, glide: 0.45, dur: 0.55, vol: 0.08, vib: [12, 60], filter: ['lowpass', 4000, 1500, 3] }); S.voice({ f: 600 * k, f1: 2400 * k, glide: 0.45, dur: 0.5, vol: 0.07 }); },
      lose(S) { S.voice({ f: 520, f1: 110, glide: 1, dur: 1.1, vol: 0.18, vib: [7, 35] }); S.voice({ type: 'square', f: 260, f1: 55, glide: 1, dur: 1.1, vol: 0.04, vib: [7, 18], filter: ['lowpass', 1500] }); },
      hello(S) { [72, 79, 67, 84, 76].forEach((m, i) => S.voice({ type: 'square', f: mf(m), f1: mf(m) * (i % 2 ? 0.8 : 1.25), t: i * 0.07, dur: 0.065, vol: 0.06, filter: ['lowpass', 4000] })); },
    },
    // ناري: «فووش» لهب وطقطقة، وبالخسارة «تشّش» مثل نار انطفت
    fire: {
      rev: 0.16, scale: [57, 60, 62, 64, 67, 69],
      gain: { jump: 1.6, boost: 1.26, lose: 1.0, hello: 1.0 },
      jump(S, f) { S.noise({ f: 350, f1: 2600, glide: 0.08, dur: 0.2, vol: 0.2, q: 1.5 }); S.voice({ type: 'triangle', f: f * 0.5, f1: f * 0.75, dur: 0.14, vol: 0.14 }); S.crackle(3, 0.15, 0.12); },
      boost(S, k) { S.noise({ f: 250, f1: 5000 * k, glide: 0.25, dur: 0.6, vol: 0.28, q: 1.2 }); S.voice({ f: 70, f1: 140, dur: 0.5, vol: 0.2 }); S.crackle(8, 0.5, 0.14); },
      lose(S) { S.noise({ type: 'highpass', f: 5000, f1: 1500, dur: 1.2, vol: 0.12, attack: 0.02 }); S.noise({ type: 'bandpass', f: 3000, f1: 800, q: 2, dur: 1.0, vol: 0.08 }); S.voice({ f: 220, f1: 55, glide: 0.9, dur: 1.0, vol: 0.16 }); S.crackle(6, 0.4, 0.1); },
      hello(S) { S.crackle(10, 0.25, 0.14); S.noise({ f: 300, f1: 4500, glide: 0.3, t: 0.15, dur: 0.55, vol: 0.26, q: 1.3 }); S.voice({ f: 90, f1: 160, t: 0.15, dur: 0.45, vol: 0.16 }); },
    },
    // الملك: أبواق ملكية، وبالخسارة «واه واه واااه» الحزينة
    king: {
      rev: 0.22, scale: [60, 64, 67, 72, 76, 79],
      gain: { jump: 2.25, boost: 1.6, lose: 1.46, hello: 1.75 },
      jump(S, f) { brass(S, f, 0, 0.16, 0.09); },
      boost(S, k) { brass(S, mf(67) * k, 0, 0.12, 0.09); brass(S, mf(72) * k, 0.13, 0.42, 0.1, [5.5, 4]); },
      lose(S) { [70, 69, 68].forEach((m, i) => brass(S, mf(m) * 0.5, i * 0.3, 0.28, 0.1)); brass(S, mf(67) * 0.5, 0.9, 0.9, 0.1, [6, 3]); },
      hello(S) { [60, 64, 67].forEach((m, i) => brass(S, mf(m), i * 0.11, 0.1, 0.09)); brass(S, mf(72), 0.33, 0.55, 0.1, [5.5, 5]); },
    },
    // أسطورة: أجراس سحرية تعزف لحن وإنت تصعد
    rainbow: {
      rev: 0.38, scale: [72, 74, 76, 79, 81, 84, 86, 88],
      gain: { jump: 0.85, boost: 0.57, lose: 0.6, hello: 0.7 },
      jump(S, f) { bell(S, f, 0, 0.14, 0.6); },
      boost(S, k) { [72, 76, 79, 84, 88, 91].forEach((m, i) => bell(S, mf(m) * k, i * 0.045, 0.1, 0.6)); },
      lose(S) { [88, 84, 81, 79, 76, 72, 69].forEach((m, i) => bell(S, mf(m), i * 0.11, 0.11, 0.8)); },
      hello(S) { [72, 76, 79, 84].forEach((m, i) => bell(S, mf(m), i * 0.07, 0.12, 0.7)); [72, 76, 79].forEach((m) => bell(S, mf(m + 12), 0.35, 0.06, 1.0)); },
    },
    // المغامر: صفّارة خشب ونقرة طبل صغير، مثل رحّالة بالبر
    explorer: {
      rev: 0.2, scale: [67, 69, 71, 74, 76, 79],
      gain: { jump: 1, boost: 1, lose: 1, hello: 1 },
      jump(S, f) {
        S.voice({ f: f * 0.92, f1: f * 1.04, glide: 0.05, dur: 0.14, vol: 0.2, attack: 0.012, vib: [7, f * 0.01] });
        S.noise({ type: 'bandpass', f: Math.min(f * 2, 8000), q: 9, dur: 0.1, vol: 0.03, attack: 0.01 });
        S.voice({ type: 'triangle', f: 520, f1: 380, dur: 0.04, vol: 0.12, attack: 0.002 });
      },
      boost(S, k) { [67, 71, 74, 79].forEach((m, i) => S.voice({ f: mf(m) * k, t: i * 0.07, dur: i === 3 ? 0.4 : 0.1, vol: 0.18, attack: 0.012, vib: [6, 5] })); S.voice({ type: 'triangle', f: 300, f1: 180, dur: 0.08, vol: 0.14 }); },
      lose(S) { S.voice({ f: mf(79), f1: mf(67), glide: 0.7, dur: 0.8, vol: 0.17, attack: 0.02, vib: [5, 7] }); S.voice({ f: mf(67), f1: mf(60), t: 0.75, glide: 0.5, dur: 0.6, vol: 0.15, attack: 0.02, vib: [5, 6] }); },
      hello(S) { [74, 79, 76, 83].forEach((m, i) => S.voice({ f: mf(m), t: i * 0.1, dur: i === 3 ? 0.35 : 0.09, vol: 0.18, attack: 0.01, vib: [6, 5] })); },
    },
  };
  /** أصوات عالم النار العامة (تستعملها اللعبة والفحص) */
  const FXS = {
    boom(S, s = 1) {
      S.D.rev = 0.25; const v = 0.3 * Math.min(1.3, s);
      S.noise({ f: 900 * s + 200, f1: 60, dur: 0.55 + 0.3 * s, vol: v, q: 0.7, attack: 0.004 });
      S.voice({ f: 110, f1: 32, dur: 0.5 + 0.2 * s, vol: v, attack: 0.004 });
      S.crackle(Math.round(6 * s), 0.35, 0.12);
    },
    lavaPop(S) { S.D.rev = 0.2; S.voice({ f: 180, f1: 520, dur: 0.08, vol: 0.12 }); S.noise({ type: 'bandpass', f: 900, q: 3, dur: 0.05, vol: 0.05 }); },
    /** رعد: «طق» حاد إذا قريب، وبعده هدير يتدحرج */
    /** وضع الحماس: صعود قوي وبعده كورد لامع */
    fever(S) {
      S.D.rev = 0.35;
      S.noise({ type: 'bandpass', f: 300, f1: 4000, glide: 0.5, dur: 0.6, vol: 0.18, attack: 0.45, q: 1.5 });
      [0, 4, 7, 12].forEach((k, i) => S.voice({ type: 'sawtooth', f: mf(62 + k), t: 0.45 + i * 0.05, dur: 0.6, vol: 0.06, attack: 0.01, filter: ['lowpass', 4000, 1200, 1] }));
      S.voice({ type: 'square', f: mf(74), t: 0.45, dur: 0.5, vol: 0.05, vib: [7, 8], filter: ['lowpass', 3000] });
    },
    feverEnd(S) { S.D.rev = 0.3; S.voice({ type: 'sawtooth', f: 600, f1: 150, dur: 0.5, vol: 0.06, filter: ['lowpass', 2000, 400] }); S.noise({ type: 'bandpass', f: 3000, f1: 300, dur: 0.5, vol: 0.08, q: 1.2 }); },
    combo(S, n = 5) { S.D.rev = 0.25; const b = 72 + Math.min(12, (n / 5 - 1) * 2); [0, 4, 7].forEach((k, i) => S.voice({ type: 'triangle', f: mf(b + k), t: i * 0.05, dur: 0.25, vol: 0.1, attack: 0.003 })); },
    slowmo(S) { S.D.rev = 0.5; S.voice({ f: 220, f1: 70, dur: 0.6, vol: 0.18, attack: 0.02 }); S.noise({ f: 1200, f1: 200, dur: 0.6, vol: 0.12, attack: 0.25 }); },
    warn(S) { S.D.rev = 0.15; [0, 0.1].forEach((t) => S.voice({ type: 'square', f: 1320, t, dur: 0.06, vol: 0.045, attack: 0.002, filter: ['lowpass', 4000] })); },
    /** بداية حدث: «ووش» وبعده صفارة للخطر أو نغمة حلوة للهدايا */
    event(S, danger = 0) {
      S.D.rev = 0.35; S.noise({ type: 'highpass', f: 800, f1: 5000, dur: 0.45, vol: 0.12, attack: 0.3 });
      if (danger) [880, 660, 880, 660].forEach((f, i) => S.voice({ type: 'square', f, t: 0.35 + i * 0.16, dur: 0.14, vol: 0.05, filter: ['lowpass', 3000] }));
      else [76, 79, 84].forEach((m, i) => S.voice({ f: mf(m), t: 0.35 + i * 0.08, dur: 0.4, vol: 0.12, attack: 0.003 }));
    },
    revive(S) { S.D.rev = 0.45; [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => S.voice({ type: 'triangle', f: mf(m), t: i * 0.05, dur: 0.5, vol: 0.1, attack: 0.003 })); S.noise({ type: 'highpass', f: 3000, f1: 8000, dur: 0.6, vol: 0.06, attack: 0.3 }); },
    mission(S) { S.D.rev = 0.35; [79, 84, 88, 91].forEach((m, i) => { S.voice({ f: mf(m), t: i * 0.07, dur: 0.6, vol: 0.12, attack: 0.003 }); S.voice({ f: mf(m) * 2, t: i * 0.07, dur: 0.3, vol: 0.04, attack: 0.002 }); }); },
    // ---- أصوات المغامرة
    flag(S) { S.D.rev = 0.35; S.voice({ f: 140, f1: 60, dur: 0.25, vol: 0.3 }); [67, 72, 76, 79, 84].forEach((m, i) => S.voice({ type: 'triangle', f: mf(m), t: 0.15 + i * 0.09, dur: i === 4 ? 0.7 : 0.2, vol: 0.12 })); },
    wind(S, dur = 9) {
      S.D.rev = 0.4;
      S.noise({ type: 'bandpass', f: 280, f1: 1400, glide: dur, dur, vol: 0.13, attack: dur * 0.8, q: 3 });
      S.noise({ type: 'bandpass', f: 650, f1: 2400, glide: dur, dur, vol: 0.08, attack: dur * 0.85, q: 7, t: 0.3 });
    },
    gust(S) { S.D.rev = 0.4; S.noise({ f: 2600, f1: 200, dur: 1.8, vol: 0.42, attack: 0.04, q: 0.7 }); S.noise({ type: 'highpass', f: 3200, f1: 800, dur: 1.2, vol: 0.15, attack: 0.02 }); S.voice({ f: 60, f1: 35, dur: 1.2, vol: 0.2 }); },
    chute(S) { S.D.rev = 0.2; S.noise({ type: 'bandpass', f: 900, q: 1, dur: 0.18, vol: 0.3, attack: 0.003 }); S.noise({ type: 'bandpass', f: 600, q: 1, t: 0.08, dur: 0.25, vol: 0.2, attack: 0.003 }); S.voice({ f: 90, f1: 60, dur: 0.25, vol: 0.2 }); },
    creak(S, v = 1) { S.D.rev = 0.2; S.voice({ type: 'sawtooth', f: 210, f1: 140, dur: 0.38, vol: 0.06 * v }); S.voice({ type: 'triangle', f: 330, f1: 260, dur: 0.3, vol: 0.05 * v }); S.noise({ f: 1400, f1: 600, dur: 0.12, vol: 0.05 * v }); }, // 🚪 صرير الباب
    thud(S) { S.D.rev = 0.15; S.voice({ f: 120, f1: 50, dur: 0.25, vol: 0.3 }); S.noise({ f: 800, f1: 200, dur: 0.2, vol: 0.15 }); },
    step(S, k = 0) { S.D.rev = 0.05; S.noise({ type: 'bandpass', f: 700 + k * 300, q: 0.8, dur: 0.07, vol: 0.22 + k * 0.1, attack: 0.004 }); S.voice({ f: 130, f1: 70, dur: 0.05, vol: 0.08 + k * 0.04, attack: 0.003 }); },
    snort(S) { S.D.rev = 0.2; S.noise({ type: 'bandpass', f: 1500, f1: 600, q: 1.2, dur: 0.2, vol: 0.55, attack: 0.012 }); S.noise({ type: 'bandpass', f: 900, f1: 500, q: 1.2, t: 0.22, dur: 0.14, vol: 0.35, attack: 0.01 }); },
    catchIt(S) { S.D.rev = 0.3; S.noise({ type: 'bandpass', f: 1500, f1: 4000, q: 2, dur: 0.3, vol: 0.12 }); [72, 76, 79, 84].forEach((m, i) => S.voice({ type: 'triangle', f: mf(m), t: 0.25 + i * 0.07, dur: 0.3, vol: 0.1 })); },
    splash(S) { S.D.rev = 0.1; S.noise({ type: 'bandpass', f: 1900, f1: 650, q: 1.1, dur: 0.17, vol: 0.2, attack: 0.004 }); S.noise({ type: 'highpass', f: 3200, t: 0.03, dur: 0.08, vol: 0.06, attack: 0.003 }); },
    talk(S) { S.D.rev = 0.1; for (let i = 0; i < 3; i++) S.voice({ type: 'square', f: 170 + Math.random() * 110, t: i * 0.06, dur: 0.05, vol: 0.03, attack: 0.004, filter: ['lowpass', 1500] }); },
    reward(S) {
      S.D.rev = 0.35;
      for (let i = 0; i < 14; i++) S.voice({ type: 'square', f: 1100 + Math.random() * 900, t: i * 0.05, dur: 0.08, vol: 0.04, filter: ['lowpass', 6000] });
      [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => S.voice({ type: 'triangle', f: mf(m), t: 0.2 + i * 0.07, dur: 0.5, vol: 0.1 }));
    },
    count(S, n = 1) { S.D.rev = 0.2; S.voice({ type: 'square', f: n ? 660 : 1320, dur: n ? 0.12 : 0.3, vol: 0.07, attack: 0.003, filter: ['lowpass', 4000] }); },
    /** طيارة نفاثة تعبر: هدير يعلى ويوطى (دوبلر) ويمشي من جهة لجهة */
    jet(S, dir = 1) {
      S.D.rev = 0.3; const d = dir >= 0 ? 1 : -1;
      S.noise({ type: 'bandpass', f: 450, f1: 1500, dur: 1.5, vol: 0.13, q: 1.1, attack: 1.2, pan: -0.85 * d, pan1: 0 });
      S.noise({ type: 'bandpass', f: 1500, f1: 350, t: 1.3, dur: 1.7, vol: 0.13, q: 1.1, attack: 0.06, pan: 0, pan1: 0.85 * d });
      S.voice({ type: 'sawtooth', f: 92, f1: 60, dur: 3, vol: 0.05, attack: 1.2, filter: ['lowpass', 380], pan: -0.6 * d, pan1: 0.6 * d });
    },
    whoosh(S) { S.D.rev = 0.3; S.noise({ type: 'highpass', f: 1200, f1: 4500, dur: 0.5, vol: 0.18, attack: 0.08 }); S.noise({ type: 'bandpass', f: 900, f1: 300, t: 0.15, dur: 0.9, vol: 0.12 }); },
    coin(S) { S.voice({ type: 'square', f: 988, dur: 0.06, vol: 0.06, filter: ['lowpass', 5000] }); S.voice({ type: 'square', f: 1319, t: 0.06, dur: 0.22, vol: 0.06, filter: ['lowpass', 5000] }); },
    // ---- أصوات الجبل
    howl(S) { S.D.rev = 0.55; S.voice({ type: 'triangle', f: 330, f1: 560, dur: 1.5, vol: 0.13, attack: 0.3, vib: [5, 10], filter: ['lowpass', 1800] }); S.voice({ type: 'sine', f: 335, f1: 545, t: 0.05, dur: 1.4, vol: 0.08, attack: 0.35, vib: [5.5, 8] }); S.noise({ type: 'bandpass', f: 900, q: 6, dur: 1.2, vol: 0.03, attack: 0.3 }); },
    growl(S) { S.D.rev = 0.15; S.voice({ type: 'sawtooth', f: 78, f1: 66, dur: 0.7, vol: 0.12, attack: 0.05, vib: [22, 7], filter: ['lowpass', 520] }); S.noise({ type: 'bandpass', f: 260, q: 3, dur: 0.6, vol: 0.2, attack: 0.05 }); },
    grunt(S) { S.D.rev = 0.12; [0, 0.2].forEach((t) => { S.noise({ type: 'bandpass', f: 420, f1: 230, q: 2.2, t, dur: 0.16, vol: 0.38, attack: 0.008 }); S.voice({ type: 'sawtooth', f: 120, f1: 85, t, dur: 0.15, vol: 0.06, filter: ['lowpass', 700] }); }); },
    creak(S) { S.D.rev = 0.12; S.voice({ type: 'sawtooth', f: 210 + Math.random() * 60, f1: 150, dur: 0.32, vol: 0.035, attack: 0.04, vib: [28, 18], filter: ['lowpass', 1300] }); },
    toll(S) { S.D.rev = 0.7; [[1, 0.2, 3.2], [2, 0.09, 2.2], [2.4, 0.07, 1.6], [3, 0.05, 1.3], [4.2, 0.03, 0.9], [0.5, 0.12, 3.6]].forEach(([k, v, d]) => S.voice({ f: 330 * k, dur: d, vol: v, attack: 0.002 })); S.noise({ type: 'highpass', f: 2500, dur: 0.05, vol: 0.08, attack: 0.001 }); },
    pour(S) { S.D.rev = 0.15; S.noise({ type: 'bandpass', f: 1300, f1: 2600, q: 4, dur: 1.0, vol: 0.13, attack: 0.08 }); [0, 1.1].forEach((t) => S.voice({ f: 2600, t, dur: 0.18, vol: 0.05, attack: 0.002 })); },
    hurt(S) { S.D.rev = 0.15; S.noise({ f: 1100, f1: 200, dur: 0.18, vol: 0.28 }); S.voice({ type: 'square', f: 420, f1: 140, dur: 0.22, vol: 0.07, filter: ['lowpass', 2500] }); },
    fallW(S) { S.D.rev = 0.3; S.voice({ type: 'sine', f: 1000, f1: 280, dur: 0.9, vol: 0.1, attack: 0.01 }); },
    thunder(S, near = 1, delay = 0) {
      S.D.rev = 0.4;
      if (near) S.noise({ type: 'highpass', f: 2600, f1: 700, t: delay, dur: 0.16, vol: 0.3, attack: 0.002 });
      S.noise({ f: 420, f1: 70, t: delay + 0.03, dur: 2.2, vol: near ? 0.4 : 0.28, attack: 0.04, q: 0.6 });
      S.noise({ f: 200, f1: 55, t: delay + 0.4, dur: 1.7, vol: near ? 0.26 : 0.18, attack: 0.12 });
      S.voice({ f: 58, f1: 30, t: delay, dur: 1.9, vol: near ? 0.24 : 0.15, attack: 0.02 });
      S.crackle(near ? 9 : 3, 0.5, 0.11, delay);
    },
  };
  const packOf = (id) => PACKS[id] || PACKS.green;
  /** يجهّز صدى الشخصية وتوازن صوتها (gain) حتى كل الشخصيات تطلع بنفس العلو تقريباً */
  const usePack = (S, id, kind) => { const p = packOf(id); S.D.rev = p.rev; S.D.echo = p.echo || 0; S.D.gain = (p.gain && p.gain[kind]) || 1; return p; };

  const Sfx = (() => {
    let ac = null, S = null, rocketNode = null;
    const noteIdx = {};
    function init() {
      if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      // ambient = يحترم زر الصامت بالآيفون وما يوقف أغانيك
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* */ }
      ac = new AC();
      S = createSynth(ac);
      Music.attach(ac);
      const b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, 22050); b.connect(ac.destination); b.start(0); // يفك قفل الصوت بسفاري
      if (ac.state !== 'running') ac.resume().catch(() => {});
    }
    const ok = () => save.sound && S && ac.state !== 'closed';
    /** النوتة الجاية: تمشي خطوة لفوك أو لجوه على سلّم الشخصية، فالقفزات تطلع لحن */
    function nextNote(id, p) {
      let i = noteIdx[id] != null ? noteIdx[id] : p.scale.length >> 1;
      i += pick([-1, 1, 1, -2, 2, -1, 1]);
      if (i < 0) i = 1; else if (i >= p.scale.length) i = p.scale.length - 2;
      noteIdx[id] = i;
      return mf(Music.snap(p.scale[i])); // القفزة تنعزف من نغمات الكورد الحالي
    }
    const plain = () => { S.D.rev = 0.12; S.D.echo = 0; S.D.gain = 1; return S; };
    const api = {
      init,
      jump(id) { if (!ok()) return; const p = usePack(S, id, 'jump'); p.jump(S, nextNote(id, p)); },
      boost(id, kind) { if (!ok()) return; usePack(S, id, 'boost').boost(S, kind === 'tramp' ? 1.25 : 1); },
      lose(id, how) {
        if (!ok()) return;
        if (how === 'hit') plain().noise({ f: 900, f1: 200, dur: 0.15, vol: 0.25 });
        usePack(S, id, 'lose').lose(S);
      },
      hello(id) { if (!ok()) return; usePack(S, id, 'hello').hello(S); },
      coin() { if (ok()) FXS.coin(plain()); },
      brk() { if (!ok()) return; const s = plain(); s.noise({ f: 1400, f1: 300, dur: 0.2, vol: 0.24 }); s.voice({ type: 'triangle', f: 200, f1: 70, dur: 0.18, vol: 0.18 }); },
      vanish() { if (!ok()) return; plain().voice({ f: 1200, f1: 400, dur: 0.14, vol: 0.12 }); },
      rocket() {
        if (!ok()) return; api.rocketStop(); const s = plain();
        rocketNode = s.noise({ type: 'bandpass', f: 500, f1: 1400, dur: 3.2, vol: 0.14 });
        s.voice({ type: 'sawtooth', f: 90, f1: 260, dur: 3.2 * 0.9, vol: 0.04 });
      },
      rocketStop() {
        if (!rocketNode) return;
        try { rocketNode.g.gain.cancelScheduledValues(ac.currentTime); rocketNode.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05); rocketNode.s.stop(ac.currentTime + 0.3); } catch (e) { /* */ }
        rocketNode = null;
      },
      shield() { if (!ok()) return; const s = plain(); [660, 880, 1320].forEach((f, i) => s.voice({ f, t: i * 0.06, dur: 0.18, vol: 0.14 })); },
      shieldBreak() { if (!ok()) return; const s = plain(); s.noise({ type: 'highpass', f: 3000, dur: 0.3, vol: 0.17 }); s.voice({ f: 900, f1: 200, dur: 0.3, vol: 0.15 }); },
      stomp() { if (!ok()) return; const s = plain(); s.voice({ type: 'square', f: 520, f1: 140, dur: 0.14, vol: 0.1 }); s.voice({ f: 300, f1: 1000, t: 0.05, dur: 0.18, vol: 0.2 }); },
      record() { if (!ok()) return; const s = plain(); [523, 659, 784, 1047, 1319].forEach((f, i) => s.voice({ type: 'square', f, t: i * 0.08, dur: i === 4 ? 0.35 : 0.12, vol: 0.07, filter: ['lowpass', 5000] })); },
      milestone() { if (!ok()) return; const s = plain(); [784, 1047].forEach((f, i) => s.voice({ type: 'triangle', f, t: i * 0.09, dur: 0.16, vol: 0.16 })); },
      /** انفجار: s = الحجم */
      boom(s = 1) { if (ok()) { FXS.boom(plain(), s); if (s >= 0.6) Music.duck(0.55, 0.3); } },
      lavaPop() { if (ok()) FXS.lavaPop(plain()); },
      thunder(near, delay) { if (ok()) FXS.thunder(plain(), near ? 1 : 0, delay || 0); },
      jet(dir) { if (ok()) FXS.jet(plain(), dir); },
      fever() { if (ok()) FXS.fever(plain()); }, feverEnd() { if (ok()) FXS.feverEnd(plain()); },
      combo(n) { if (ok()) FXS.combo(plain(), n); }, slowmo() { if (ok()) FXS.slowmo(plain()); },
      warn() { if (ok()) FXS.warn(plain()); }, event(danger) { if (ok()) FXS.event(plain(), danger ? 1 : 0); },
      revive() { if (ok()) FXS.revive(plain()); }, mission() { if (ok()) FXS.mission(plain()); }, count(n) { if (ok()) FXS.count(plain(), n); },
      flag() { if (ok()) FXS.flag(plain()); }, wind(d) { if (ok()) FXS.wind(plain(), d); }, gust() { if (ok()) FXS.gust(plain()); },
      chute() { if (ok()) FXS.chute(plain()); }, thud() { if (ok()) FXS.thud(plain()); }, creak(v) { if (ok()) FXS.creak(plain(), v); }, step(k) { if (ok()) FXS.step(plain(), k); },
      snort() { if (ok()) FXS.snort(plain()); }, catchIt() { if (ok()) FXS.catchIt(plain()); }, talk() { if (ok()) FXS.talk(plain()); }, splash() { if (ok()) FXS.splash(plain()); }, reward() { if (ok()) FXS.reward(plain()); },
      whoosh() { if (ok()) FXS.whoosh(plain()); },
      howl() { if (ok()) FXS.howl(plain()); }, growl() { if (ok()) FXS.growl(plain()); }, grunt() { if (ok()) FXS.grunt(plain()); }, creak() { if (ok()) FXS.creak(plain()); },
      toll() { if (ok()) FXS.toll(plain()); }, pour() { if (ok()) FXS.pour(plain()); }, hurt() { if (ok()) FXS.hurt(plain()); }, fallW() { if (ok()) FXS.fallW(plain()); },
      click() { if (!ok()) return; plain().voice({ f: 620, f1: 820, dur: 0.06, vol: 0.12, rev: 0 }); },
      /** 🔫 صوت الرمي حسب السلاح والمسافة (البعيد واطي ومكتوم)، بحد أقصى حتى ما يزحم */
      gun(id, d = 0) {
        if (!ok()) return; const now = ac.currentTime; api._gq = (api._gq || []).filter((x) => now - x < 0.25); if (d > 0 && api._gq.length > 5) return; api._gq.push(now);
        const s = plain(), k = d <= 0 ? 1 : Math.max(0.05, 1 - d / 340), lp = d <= 0 ? 9000 : Math.max(500, 6000 - d * 16);
        const cls = (self.NattaWorld3D && self.NattaWorld3D.GUNS[id] || {}).cls;
        if (id === 'awm') { s.noise({ type: 'lowpass', f: Math.min(lp, 3200), f1: 90, dur: 0.6, vol: 0.5 * k, rev: 0.3 }); s.noise({ type: 'highpass', f: 2400, dur: 0.06, vol: 0.24 * k }); s.voice({ type: 'triangle', f: 70, f1: 28, dur: 0.32, vol: 0.36 * k }); }
        else if (cls === 'sg') { s.noise({ type: 'lowpass', f: Math.min(lp, 2600), f1: 180, dur: 0.32, vol: 0.46 * k, rev: 0.15 }); s.noise({ type: 'bandpass', f: Math.min(lp, 900), dur: 0.12, vol: 0.26 * k }); s.voice({ type: 'triangle', f: 80, f1: 34, dur: 0.2, vol: 0.3 * k }); }
        else if (cls === 'dmr') { s.noise({ type: 'bandpass', f: Math.min(lp, 2800), f1: 420, dur: 0.16, vol: 0.36 * k, rev: 0.12 }); s.voice({ type: 'triangle', f: 112, f1: 44, dur: 0.12, vol: 0.27 * k }); }
        else if (cls === 'lmg' || id === 'akm') { s.noise({ type: 'bandpass', f: Math.min(lp, 1700), f1: 320, dur: 0.095, vol: 0.35 * k }); s.voice({ type: 'triangle', f: 108, f1: 46, dur: 0.08, vol: 0.27 * k }); }
        else if (id === 'vector') { s.noise({ type: 'bandpass', f: Math.min(lp, 2100), f1: 450, dur: 0.06, vol: 0.24 * k }); s.voice({ type: 'triangle', f: 150, f1: 70, dur: 0.05, vol: 0.17 * k }); }
        else if (id === 'kar' || id === 'm24') { s.noise({ type: 'lowpass', f: Math.min(lp, 4000), f1: 120, dur: 0.42, vol: 0.42 * k, rev: 0.25 }); s.noise({ type: 'highpass', f: 2600, dur: 0.05, vol: 0.2 * k }); s.voice({ type: 'triangle', f: 95, f1: 40, dur: 0.22, vol: 0.3 * k }); }
        else if (id === 'pistol') { s.noise({ type: 'bandpass', f: Math.min(lp, 2400), f1: 500, dur: 0.08, vol: 0.28 * k }); s.voice({ type: 'triangle', f: 160, f1: 70, dur: 0.06, vol: 0.18 * k }); }
        else if (id === 'ump') { s.noise({ type: 'bandpass', f: Math.min(lp, 1500), f1: 320, dur: 0.075, vol: 0.27 * k }); s.voice({ type: 'triangle', f: 120, f1: 55, dur: 0.06, vol: 0.2 * k }); }
        else { s.noise({ type: 'bandpass', f: Math.min(lp, 2000), f1: 380, dur: 0.085, vol: 0.32 * k }); s.voice({ type: 'triangle', f: 130, f1: 55, dur: 0.07, vol: 0.24 * k }); }
      },
      hitm(head) { if (!ok()) return; const s = plain(); s.voice({ type: 'square', f: head ? 2400 : 1500, f1: head ? 1900 : 1200, dur: 0.045, vol: 0.09, rev: 0 }); if (head) s.voice({ type: 'triangle', f: 3200, t: 0.03, dur: 0.12, vol: 0.08 }); },
      reload() { if (!ok()) return; const s = plain(); s.noise({ type: 'bandpass', f: 1800, dur: 0.04, vol: 0.18 }); s.noise({ type: 'bandpass', f: 1200, t: 0.32, dur: 0.05, vol: 0.2 }); s.voice({ type: 'square', f: 300, f1: 180, t: 0.33, dur: 0.04, vol: 0.06 }); },
      buy() { if (!ok()) return; const s = plain(); [880, 1175, 1568].forEach((f, i) => s.voice({ type: 'square', f, t: i * 0.07, dur: 0.1, vol: 0.07, filter: ['lowpass', 5000] })); },
      /** 💣 أصوات القنابل: سحب الحلقة، الصاعقة، الدخان، النار، وطنين الأذن */
      pin() { if (!ok()) return; const s = plain(); s.noise({ type: 'highpass', f: 3800, dur: 0.035, vol: 0.16 }); s.voice({ type: 'triangle', f: 2600, f1: 1900, t: 0.03, dur: 0.06, vol: 0.06, rev: 0 }); },
      bang(k = 1) { if (!ok()) return; const s = plain(); s.noise({ type: 'highpass', f: 1800, dur: 0.18, vol: 0.5 * k, rev: 0.4 }); s.noise({ type: 'lowpass', f: 900, f1: 120, dur: 0.4, vol: 0.32 * k }); if (k > 0.6) Music.duck(0.4, 0.6); },
      hiss(k = 1) { if (!ok()) return; const s = plain(); s.noise({ type: 'bandpass', f: 2600, f1: 1400, dur: 1.6, vol: 0.12 * k }); s.noise({ type: 'lowpass', f: 500, dur: 0.1, vol: 0.18 * k }); },
      burn(k = 1) { if (!ok()) return; const s = plain(); s.noise({ type: 'lowpass', f: 1400, f1: 300, dur: 0.9, vol: 0.26 * k, rev: 0.2 }); s.noise({ type: 'highpass', f: 3000, dur: 0.08, vol: 0.14 * k }); },
      ring(d = 3) { if (!ok()) return; const s = plain(); s.voice({ type: 'sine', f: 3400, f1: 3300, dur: Math.min(4, d + 0.5), vol: 0.035, rev: 0 }); },
      // 🚙 البكي: باب، تشغيل، هورن، ضربة
      door() { if (!ok()) return; const s = plain(); s.noise({ type: 'lowpass', f: 900, dur: 0.08, vol: 0.22 }); s.voice({ type: 'square', f: 140, f1: 70, dur: 0.07, vol: 0.12, filter: ['lowpass', 600] }); },
      carStart() { if (!ok()) return; const s = plain(); for (let i = 0; i < 4; i++) s.noise({ type: 'bandpass', f: 220, t: i * 0.13, dur: 0.09, vol: 0.18 }); s.voice({ type: 'sawtooth', f: 40, f1: 75, t: 0.5, dur: 0.35, vol: 0.12, filter: ['lowpass', 700] }); },
      crash(v = 6) { if (!ok()) return; const s = plain(), k = Math.min(1, v / 16); s.noise({ type: 'lowpass', f: 600, f1: 120, dur: 0.35, vol: 0.18 + k * 0.25 }); s.noise({ type: 'bandpass', f: 2400, f1: 900, dur: 0.22, vol: 0.06 + k * 0.12 }); s.voice({ type: 'triangle', f: 90, f1: 40, dur: 0.3, vol: 0.2 * k + 0.08 }); },
      horn(on) {
        if (!ok() || !ac) return;
        if (on && !api._horn) { const g = ac.createGain(); g.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.connect(g); g.connect(ac.destination); const os = [415, 520].map((f) => { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(lp); o.start(); return o; }); g.gain.setTargetAtTime(0.06, ac.currentTime, 0.01); api._horn = { g, os }; }
        else if (!on && api._horn) { const h = api._horn; api._horn = null; h.g.gain.setTargetAtTime(0, ac.currentTime, 0.02); h.os.forEach((o) => o.stop(ac.currentTime + 0.15)); }
      },
      /** صوت المحرك المستمر (3 سلندر تيربو): الدورة تحدد النغمة، البنزين يفتح الصوت، وفوكها صفير التيربو وطگة التنفيس، صوت التايرات على الأرض، وتزحيط */
      engine(p) {
        if (!ac || !save.sound) p = null;
        if (!p) { if (api._eng) { const e = api._eng; api._eng = null; e.out.gain.setTargetAtTime(0, ac.currentTime, 0.12); setTimeout(() => e.nodes.forEach((n) => { try { n.stop(); } catch (er) { /* */ } }), 900); } return; }
        if (!api._eng) api._eng = makeEngine(ac);
        api._eng.set(p);
      },
      /** للفحص والفيديو: يسجّل صوت البكي بدون سماعات — كل لقطة [وقت، حالة المحرك أو null، [أصوات بوقتها]] */
      renderCar(timeline, seconds) {
        const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, oac = new OAC(1, Math.ceil(44100 * seconds), 44100), live = [ac, S, api._eng, save.sound];
        ac = oac; S = createSynth(oac); api._eng = null; save.sound = true;
        for (const [t, p, evs] of timeline) oac.suspend(t).then(() => { for (const [k, a] of evs || []) api[k](...(a || [])); api.engine(p); oac.resume(); });
        return oac.startRendering().then((buf) => { [ac, S, api._eng, save.sound] = live; return buf.getChannelData(0); });
      },
    };
    function makeEngine(ac) {
      const T = () => ac.currentTime, out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.4; lp.connect(out);
      const osc = (type, g0) => { const o = ac.createOscillator(); o.type = type; const g = ac.createGain(); g.gain.value = g0; o.connect(g); g.connect(lp); o.start(); return { o, g }; };
      const o1 = osc('sawtooth', 0.42), o2 = osc('square', 0.3), o3 = osc('sawtooth', 0.16);
      const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      const noiseVia = (type, f, Q) => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.6; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; const g = ac.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(out); s.start(); return { s, b, g }; };
      const intake = noiseVia('bandpass', 700, 0.9), tire = noiseVia('lowpass', 500, 0.7), skid = noiseVia('bandpass', 1400, 2.2);
      const tw = ac.createOscillator(); tw.type = 'sine'; const twg = ac.createGain(); twg.gain.value = 0; tw.connect(twg); twg.connect(out); tw.start();
      let lastThr = 0, lastRpm = 0;
      return {
        out, nodes: [o1.o, o2.o, o3.o, intake.s, tire.s, skid.s, tw],
        set({ rpm, thr, speed, slip, kind, on }) {
          const t = T(), f = Math.max(18, (rpm / 60) * 1.5), k = 0.06;
          o1.o.frequency.setTargetAtTime(f, t, k); o2.o.frequency.setTargetAtTime(f / 2, t, k); o3.o.frequency.setTargetAtTime(f * 2.01, t, k);
          lp.frequency.setTargetAtTime(260 + rpm * 0.11 + thr * 900, t, 0.08);
          out.gain.setTargetAtTime(on ? 0.16 + 0.1 * thr : 0, t, on ? 0.1 : 0.25);
          intake.b.frequency.setTargetAtTime(380 + rpm * 0.24, t, 0.1); intake.g.gain.setTargetAtTime(on ? 0.03 + thr * 0.07 * (rpm / 8000) : 0, t, 0.08);
          tw.frequency.setTargetAtTime(1700 + rpm * 0.45, t, 0.15); twg.gain.setTargetAtTime(on ? thr * (rpm / 8000) ** 2 * 0.022 : 0, t, 0.2);
          const surf = { sand: 1.25, dune: 1.3, track: 1.1, water: 1.6, grass: 0.85, forest: 0.9, trail: 1, path: 1, rock: 1.1, plaza: 0.35, asphalt: 0.3, pavers: 0.5, cobble: 0.8 }[kind] || 1, hard = kind === 'plaza' || kind === 'asphalt' || kind === 'pavers' || kind === 'cobble';
          tire.b.frequency.setTargetAtTime(hard ? (kind === 'cobble' ? 620 : 900) : 420, t, 0.2); tire.g.gain.setTargetAtTime(Math.min(0.16, speed * 0.0075) * surf, t, 0.12); // الإسفلت يهمس، والحجر يدگدگ
          skid.b.frequency.setTargetAtTime(hard ? 1900 : 750, t, 0.1); skid.g.gain.setTargetAtTime(Math.min(0.14, Math.max(0, slip - 1.1) * 0.06) * (hard ? 1.4 : 0.8), t, 0.06); // صرير التايرات عالإسفلت
          if (lastThr > 0.6 && thr < 0.1 && lastRpm > 5200) { const s = plain(); s.noise({ type: 'highpass', f: 2600, f1: 1400, dur: 0.32, vol: 0.07 }); } // طگة التيربو
          lastThr = thr; lastRpm = rpm;
        },
      };
    }
    return api;
  })();

  /** للفحص: يسجّل أصوات بدون سماعات ويرجّع العينات */
  function renderSounds(list, seconds) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const sr = 44100, oac = new OAC(1, Math.ceil(sr * seconds), sr), S = createSynth(oac);
    for (const [id, kind, t, note] of list) {
      if (id === 'fx') { S.D.echo = 0; S.D.gain = 1; S.D.t0 = t; FXS[kind](S, note != null ? note : 1); continue; }
      const p = usePack(S, id, kind); S.D.t0 = t;
      if (kind === 'jump') p.jump(S, mf(p.scale[note != null ? note : 2]));
      else if (kind === 'boost') p.boost(S, 1);
      else p[kind](S);
    }
    return oac.startRendering().then((buf) => buf.getChannelData(0));
  }
  const vibrate = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* */ } };

  // ================================================================ موسيقى الخلفية 🎵 (تتولد وتتكيف مع اللعب)
  // - كل ما تصعد: تدخل آلات جديدة (طبل، باص، لحن…) والسرعة تزيد شوية شوية
  // - اللحن والمقام يتغيرون ويا السما: نهار ← غروب ← ليل ← فضاء، وعالم «ناري» مقام حجاز بإيقاع مقسوم
  // - الصاروخ يرفع الحماس، قرب الرقم القياسي يطلع صوت «تصاعد»، ولما تكسره الموسيقى تصعد نغمتين
  // - الإيقاف يكتم الموسيقى (كأنها جاية من ورا باب)، والطيحة توقفها مثل شريط كاسيت
  // - قفزات الشخصية تنعزف من نغمات الكورد الحالي، فتصير جزء من الموسيقى
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    hijaz: [0, 1, 4, 5, 7, 8, 10], // مقام الحجاز: ري مي♭ فا# صول لا سي♭ دو
  };
  const MI = { // آلات الموسيقى
    padSoft(S, f, d, v) { S.voice({ type: 'triangle', f, dur: d, vol: v, attack: d * 0.25 }); S.voice({ f: f * 2, dur: d, vol: v * 0.3, attack: d * 0.3, detune: 6 }); },
    padWarm(S, f, d, v) { S.voice({ type: 'sawtooth', f, dur: d, vol: v * 0.6, attack: d * 0.2, filter: ['lowpass', 1300, 700, 0.6], detune: -7 }); S.voice({ type: 'sawtooth', f, dur: d, vol: v * 0.6, attack: d * 0.2, filter: ['lowpass', 1300, 700, 0.6], detune: 7 }); },
    padGlass(S, f, d, v) { S.voice({ f, dur: d, vol: v, attack: d * 0.35 }); S.voice({ f: f * 3, dur: d * 0.8, vol: v * 0.12, attack: d * 0.4, detune: 5 }); },
    padDark(S, f, d, v) { S.voice({ type: 'sawtooth', f, dur: d, vol: v * 0.8, attack: d * 0.15, filter: ['lowpass', 800, 450, 1] }); },
    pluck(S, f, d, v, pan) { S.voice({ type: 'square', f, dur: Math.max(0.12, d), vol: v, attack: 0.003, filter: ['lowpass', Math.min(f * 6, 8000), f * 1.1, 1.2], pan }); },
    bell(S, f, d, v, pan) { S.voice({ f, dur: 0.5, vol: v, attack: 0.003, pan }); S.voice({ f: f * 2, dur: 0.25, vol: v * 0.3, attack: 0.002, pan }); },
    qanun(S, f, d, v, pan) { S.voice({ type: 'sawtooth', f, dur: 0.35, vol: v, attack: 0.002, filter: ['lowpass', Math.min(f * 7, 8000), f * 1.3, 2], pan }); },
    bass(S, f, d, v) { S.voice({ f, dur: d, vol: v, attack: 0.006 }); S.voice({ type: 'triangle', f: f * 2, dur: d * 0.6, vol: v * 0.25, attack: 0.006 }); },
    bassDist(S, f, d, v) { S.voice({ type: 'sawtooth', f, dur: d, vol: v * 0.55, attack: 0.005, filter: ['lowpass', 520, 180, 3] }); S.voice({ f: f / 2, dur: d, vol: v * 0.5, attack: 0.005 }); },
    leadBell(S, f, d, v) { S.voice({ type: 'triangle', f, dur: d + 0.25, vol: v, attack: 0.004 }); S.voice({ f: f * 2, dur: d * 0.6, vol: v * 0.25, attack: 0.003 }); },
    leadSquare(S, f, d, v) { S.voice({ type: 'square', f, dur: d + 0.1, vol: v * 0.55, attack: 0.02, vib: [5.5, f * 0.012], filter: ['lowpass', 2600] }); },
    leadEcho(S, f, d, v) { S.voice({ f, dur: d + 0.3, vol: v, attack: 0.03, vib: [5, f * 0.01], echo: 0.45 }); },
    leadGlass(S, f, d, v) { S.voice({ f, dur: d + 0.5, vol: v * 0.9, attack: 0.04, rev: 0.6 }); S.voice({ f: f * 2.01, dur: d + 0.3, vol: v * 0.2, attack: 0.05, rev: 0.6 }); },
    // مزمار: نفخة مع «سحبة» صغيرة لفوك وترعيشة، مثل النايات والمزامير الشرقية
    leadFlute(S, f, d, v) { S.voice({ f, dur: d + 0.15, vol: v * 0.9, attack: 0.05, vib: [5, f * 0.012] }); S.noise({ type: 'bandpass', f: Math.min(f * 2, 8000), q: 8, dur: Math.min(0.3, d + 0.05), vol: v * 0.08, attack: 0.03 }); },
    leadMizmar(S, f, d, v) { S.voice({ type: 'sawtooth', f: f * 0.94, f1: f, glide: 0.06, dur: d + 0.12, vol: v * 0.5, attack: 0.03, vib: [6.2, f * 0.016], filter: ['lowpass', Math.min(f * 5, 6000), f * 2.5, 2] }); },
  };
  const DR = { // طبول
    kick(S, v) { S.voice({ f: 150, f1: 45, glide: 0.12, dur: 0.28, vol: 0.55 * v, attack: 0.002, rev: 0.02 }); S.noise({ f: 2000, dur: 0.02, vol: 0.12 * v, attack: 0.001, rev: 0 }); },
    snare(S, v) { S.noise({ type: 'bandpass', f: 1900, q: 0.8, dur: 0.16, vol: 0.26 * v, attack: 0.002 }); S.voice({ type: 'triangle', f: 190, f1: 150, dur: 0.09, vol: 0.16 * v, attack: 0.002 }); },
    clap(S, v) { for (let i = 0; i < 3; i++) S.noise({ type: 'bandpass', f: 1400, q: 1.2, t: i * 0.011, dur: 0.06 + i * 0.03, vol: 0.18 * v, attack: 0.001 }); },
    hat(S, v, open, pan) { S.noise({ type: 'highpass', f: 7500, dur: open ? 0.16 : 0.035, vol: 0.08 * v, attack: 0.001, rev: 0.05, pan }); },
    crash(S, v) { S.noise({ type: 'highpass', f: 4500, f1: 3000, dur: 1.6, vol: 0.13 * v, attack: 0.003, rev: 0.3 }); },
    dum(S, v) { S.voice({ f: 120, f1: 68, glide: 0.1, dur: 0.3, vol: 0.5 * v, attack: 0.002 }); S.noise({ f: 600, dur: 0.06, vol: 0.12 * v, attack: 0.001 }); },
    tek(S, v, pan) { S.noise({ type: 'bandpass', f: 3200, q: 2.5, dur: 0.06, vol: 0.24 * v, attack: 0.001, pan }); S.voice({ type: 'triangle', f: 980, f1: 700, dur: 0.035, vol: 0.07 * v, attack: 0.001, pan }); },
    ka(S, v, pan) { S.noise({ type: 'bandpass', f: 2600, q: 2, dur: 0.04, vol: 0.13 * v, attack: 0.001, pan }); },
    riq(S, v, pan) { S.noise({ type: 'bandpass', f: 8000, q: 1.5, dur: 0.05, vol: 0.06 * v, attack: 0.001, pan }); },
    taiko(S, v) { S.voice({ f: 85, f1: 38, glide: 0.3, dur: 0.7, vol: 0.5 * v, attack: 0.003 }); S.noise({ f: 400, f1: 80, dur: 0.4, vol: 0.18 * v }); },
  };
  /** الأنماط: مقام، تتابع الكوردات (درجات بالمقام)، السرعة، الإيقاع، والآلات */
  const STY = {
    day: { key: 60, scale: 'major', prog: [0, 4, 5, 3], bpm: [100, 120], beat: 'pop', rev: 0.22, pad: 'padSoft', arp: 'pluck', lead: 'leadBell', bass: 'bass' },
    sunset: { key: 57, scale: 'minor', prog: [0, 5, 2, 6], bpm: [104, 122], beat: 'pop', rev: 0.28, pad: 'padWarm', arp: 'pluck', lead: 'leadSquare', bass: 'bass' },
    night: { key: 62, scale: 'dorian', prog: [0, 3, 0, 6], bpm: [106, 124], beat: 'half', rev: 0.38, pad: 'padWarm', arp: 'bell', lead: 'leadEcho', bass: 'bass' },
    space: { key: 64, scale: 'minor', prog: [0, 5, 3, 4], bpm: [96, 112], beat: 'half', rev: 0.55, pad: 'padGlass', arp: 'bell', lead: 'leadGlass', bass: 'bass', sev: true },
    summit: { key: 65, scale: 'major', prog: [0, 3, 5, 4], bpm: [80, 100], beat: 'half', rev: 0.5, pad: 'padGlass', arp: 'bell', lead: 'leadGlass', bass: 'bass' },
    valley: { key: 67, scale: 'major', prog: [0, 4, 5, 3], bpm: [100, 116], beat: 'pop', rev: 0.25, pad: 'padSoft', arp: 'pluck', lead: 'leadFlute', bass: 'bass' },
    forest: { key: 62, scale: 'dorian', prog: [0, 3, 4, 0], bpm: [96, 112], beat: 'pop', rev: 0.35, pad: 'padWarm', arp: 'pluck', lead: 'leadFlute', bass: 'bass' },
    fire: { key: 62, scale: 'hijaz', prog: [0, 1, 0, 6], bpm: [112, 138], beat: 'maqsum', rev: 0.24, pad: 'padDark', arp: 'qanun', lead: 'leadMizmar', bass: 'bassDist' },
  };
  const BASS = { pop: [[0, 0], [6, 0], [8, 0], [11, 7], [14, 12]], half: [[0, 0], [10, 7]], maqsum: [[0, 0], [3, 0], [6, 0], [8, 0], [12, 7]] };
  const RHY = [[1, 0, 1, 1, 0, 1, 0, 0], [1, 1, 0, 1, 0, 1, 1, 0], [1, 0, 0, 1, 1, 0, 1, 0], [1, 0, 1, 0, 1, 1, 0, 0], [1, 1, 1, 0, 1, 0, 0, 0], [0, 1, 1, 0, 1, 1, 0, 1]];

  function noteAt(m, sty, deg) {
    const sc = SCALES[sty.scale], n = sc.length, oct = Math.floor(deg / n), d = ((deg % n) + n) % n;
    return sty.key + m.mod + sc[d] + 12 * oct;
  }
  /** لحن صغير (8 نوطات ثُمن) يتكرر بشكل A A B A حتى ينحفظ بالذاكرة، ويتجدد كل 8 بارات */
  function genMotif(r) {
    const tones = [-3, 0, 2, 4, 7];
    const snapTone = (d) => tones.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a));
    const mk = (rh, start) => {
      let d = start;
      return rh.map((on, i) => {
        if (!on) return null;
        if (i > 0) d += [-2, -1, -1, 1, 1, 2, 0][(r() * 7) | 0];
        d = clamp(d, -2, 7);
        if (i % 4 === 0) d = snapTone(d);
        return d;
      });
    };
    const holds = (a) => a.map((v, i) => { if (v == null) return 0; let k = i + 1; while (k < a.length && a[k] == null) k++; return Math.min(3, k - i); });
    const a = mk(RHY[(r() * RHY.length) | 0], [0, 2, 4][(r() * 3) | 0]);
    const b = mk(RHY[(r() * RHY.length) | 0], [2, 4][(r() * 2) | 0]);
    const a2 = a.slice(); for (let i = a2.length - 1; i >= 0; i--) if (a2[i] != null) { a2[i] = 0; break; } // نهاية تستقر
    return { a, b, a2, ha: holds(a), hb: holds(b), ha2: holds(a2) };
  }

  /** محرك موسيقى على AudioContext (حقيقي أو Offline للفحص) */
  function createMusic(ac, dest) {
    const bus = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 16000; lp.Q.value = 0.5;
    bus.connect(lp); lp.connect(dest);
    const m = { ac, bus, lp, S: createSynth(ac, bus, 1.1), style: 'day', wantStyle: 'day', inten: 0.6, bpm: 96, mod: 0, modNext: 0,
      step: 0, nextT: 0, motif: null, section: -1, riser: false, fill: false, crashNext: false, chord: [60, 64, 67], rnd: mulberry32((Math.random() * 1e9) | 0) };
    const w = (th) => clamp(m.inten - th + 0.5, 0, 1); // وزن الطبقة: تدخل بالتدريج حوالين العتبة th
    function onBar(barN, T, sty) {
      if (m.wantStyle !== m.style) { m.style = m.wantStyle; m.section = -1; if (m.inten > 1) m.crashNext = true; }
      if (m.modNext !== m.mod) { m.mod = m.modNext; m.crashNext = true; }
      const sec = barN >> 3;
      if (sec !== m.section || !m.motif) { m.section = sec; m.motif = genMotif(m.rnd); }
    }
    function playStep(step, T) {
      const s = step & 15, barN = step >> 4;
      let sty = STY[m.style];
      if (s === 0) { onBar(barN, T, sty); sty = STY[m.style]; }
      const S = m.S, I = m.inten, b16 = 60 / m.bpm / 4, bar = b16 * 16;
      S.D.t0 = Math.max(0, T - ac.currentTime); S.D.gain = 1; S.D.echo = 0; S.D.rev = sty.rev;
      const deg = sty.prog[barN % sty.prog.length];
      const chord = [0, 2, 4].concat(sty.sev ? [6] : []).map((k) => noteAt(m, sty, deg + k));
      if (s === 0) m.chord = chord;
      // كوردات خلفية
      if (s === 0) chord.forEach((n) => MI[sty.pad](S, mf(n - 12), bar * 0.98, I < 1 ? 0.07 : 0.045));
      if (s === 0 && m.crashNext) { DR.crash(S, 1); m.crashNext = false; }
      // أربيجو
      const aw = w(0.6);
      const sixteen = I >= 3;
      if (aw > 0 && (sixteen || s % 2 === 0)) {
        const idx = sixteen ? s : s >> 1, n = chord[idx % chord.length] + 12 * ((idx / chord.length) % 2 < 1 ? 0 : 1);
        MI[sty.arp](S, mf(n), b16 * 1.5, 0.05 * aw, idx % 2 ? 0.3 : -0.3);
        if (I >= 3.8 && s % 4 === 2) MI[sty.arp](S, mf(n + 12), b16, 0.025 * w(3.8), 0);
      }
      // باص
      const bw = w(1.2);
      if (bw > 0) for (const [st, off] of BASS[sty.beat]) if (st === s) MI[sty.bass](S, mf(chord[0] - 24 + off), b16 * (sty.beat === 'half' ? 6 : 2.5), 0.16 * bw);
      // طبول
      if (sty.beat === 'maqsum') { // دُم تك . تك دُم . تك .
        if (s === 0 || s === 8) DR.dum(S, w(1.2));
        if ((s === 2 || s === 6 || s === 12) && w(1.4) > 0) DR.tek(S, w(1.4), s === 6 ? 0.25 : -0.15);
        if ((s === 4 || s === 10 || s === 14 || s === 15) && w(3) > 0) DR.ka(S, w(3) * (s === 15 ? 0.6 : 1), 0.3);
        if (w(2.4) > 0 && s % 2 === 1) DR.riq(S, w(2.4), -0.3);
        if (s === 0 && barN % 2 === 0 && w(3.5) > 0) DR.taiko(S, w(3.5));
      } else if (sty.beat === 'half') {
        if (s === 0 || (s === 10 && I >= 3)) DR.kick(S, w(1.2));
        if (s === 8 && w(2) > 0) DR.clap(S, w(2));
        if (s % 2 === 0 && w(2.5) > 0) DR.hat(S, w(2.5) * (s % 4 === 2 ? 1 : 0.5), false, 0.2);
        if (s % 2 === 1 && w(3.5) > 0) DR.riq(S, w(3.5), -0.2);
      } else {
        if (s === 0 || s === 8 || (s === 10 && I >= 3.2)) DR.kick(S, w(1.2));
        if ((s === 4 || s === 12) && w(2) > 0) DR.snare(S, w(2));
        if (w(2) > 0 && (s % 2 === 0 || I >= 3)) DR.hat(S, w(2) * (s % 4 === 2 ? 1 : 0.55), s === 14 && I >= 3.5, 0.2);
      }
      // «فل» طبول آخر البار (عند كل 1000 نقطة)
      if (m.fill && s >= 12) { DR[sty.beat === 'maqsum' ? 'tek' : 'snare'](S, 0.5 + (s - 12) * 0.15); if (s === 15) { m.fill = false; m.crashNext = true; } }
      // صوت تصاعد قرب الرقم القياسي
      if (m.riser && s === 0 && barN % 2 === 0) S.noise({ type: 'bandpass', f: 400, f1: 5000, glide: bar * 2, dur: bar * 2, vol: 0.07, attack: bar * 1.8, q: 2, rev: 0.3 });
      // اللحن
      const lw = w(1.8);
      if (lw > 0 && s % 2 === 0) {
        const slot = s >> 1, pb = barN % 4, mo = m.motif;
        const arr = pb === 2 ? mo.b : pb === 3 ? mo.a2 : mo.a, hd = pb === 2 ? mo.hb : pb === 3 ? mo.ha2 : mo.ha;
        if (arr[slot] != null) MI[sty.lead](S, mf(noteAt(m, sty, deg + arr[slot]) + 12), hd[slot] * b16 * 2 * 0.9, 0.085 * lw);
      }
    }
    m.scheduleUntil = (until) => { while (m.nextT < until) { playStep(m.step, m.nextT); m.nextT += 60 / m.bpm / 4; m.step++; } };
    return m;
  }

  const MUSIC_VOL = 0.27; // أوطى من المؤثرات حتى تبقى خلفية
  const Music = (() => {
    let m = null, ac = null, mode = 'home', want = -1, duckUntil = 0;
    const LP = { home: 9000, play: 16000, pause: 650, over: 1300 };
    function attach(a) { ac = a; m = createMusic(ac, ac.destination); m.bus.gain.value = 0.0001; m.nextT = ac.currentTime + 0.1; }
    const active = () => m && save.sound && save.music && ac.state === 'running';
    function setGain(g, tc = 0.3) { const t = ac.currentTime; m.bus.gain.cancelScheduledValues(t); m.bus.gain.setTargetAtTime(Math.max(0.0001, g), t, tc); }
    function setLp(f, tc = 0.15) { const t = ac.currentTime; m.lp.frequency.cancelScheduledValues(t); m.lp.frequency.setTargetAtTime(f, t, tc); }
    return {
      attach,
      setMode(md) { mode = md; if (m) setLp(LP[md] || 16000); want = -1; },
      /** كل فريم: نحدّث النمط والحماس والسرعة ونجدول النوطات الجاية */
      update(dt, info) {
        if (!m) return;
        const target = active() ? MUSIC_VOL * (mode === 'pause' ? 0.5 : mode === 'over' ? 0.6 : 1) : 0;
        if (Math.abs(target - want) > 0.001 && ac.currentTime > duckUntil) { setGain(target); want = target; }
        if (!active()) { m.nextT = ac.currentTime + 0.1; m.step = (m.step + 15) & ~15; return; }
        m.wantStyle = info.style;
        m.inten += clamp(info.intensity - m.inten, -dt * 0.7, dt * 0.7);
        m.bpm += (info.bpm - m.bpm) * Math.min(1, dt * 0.4);
        m.riser = !!info.riser;
        if (m.nextT < ac.currentTime - 0.25) { m.nextT = ac.currentTime + 0.05; m.step = (m.step + 15) & ~15; }
        m.scheduleUntil(ac.currentTime + 0.16);
      },
      /** يوطّي الموسيقى لحظة حتى يبين صوت انفجار/رعد */
      duck(depth = 0.4, hold = 0.35) {
        if (!active() || want <= 0) return;
        const t = ac.currentTime; m.bus.gain.cancelScheduledValues(t);
        m.bus.gain.setTargetAtTime(want * depth, t, 0.03); m.bus.gain.setTargetAtTime(want, t + hold, 0.4);
        duckUntil = t + hold + 0.8;
      },
      /** إيقاف مثل الكاسيت لما تطيح */
      tapeStop() {
        if (!m) return; const t = ac.currentTime;
        m.lp.frequency.cancelScheduledValues(t); m.lp.frequency.setValueAtTime(m.lp.frequency.value, t); m.lp.frequency.exponentialRampToValueAtTime(220, t + 0.7);
        m.bus.gain.cancelScheduledValues(t); m.bus.gain.setTargetAtTime(Math.max(0.0001, want * 0.35), t, 0.25);
        duckUntil = t + 0.9; mode = 'over';
      },
      fill() { if (m) m.fill = true; },
      /** الحركة البطيئة: الموسيقى تنكتم لحظة وترجع */
      slowmo() { if (!m) return; const t = ac.currentTime; m.lp.frequency.cancelScheduledValues(t); m.lp.frequency.setTargetAtTime(900, t, 0.05); m.lp.frequency.setTargetAtTime(LP[mode] || 16000, t + 0.45, 0.2); },
      celebrate() { if (m) { m.modNext = m.mod + 2; m.fill = true; } },
      reset() { if (m) { m.mod = 0; m.modNext = 0; m.section = -1; m.inten = Math.min(m.inten, 1); m.crashNext = true; m.fill = false; } },
      /** نوتة القفزة: أقرب نغمة من الكورد اللي ينعزف هسه */
      snap(midi) {
        if (!active()) return midi;
        const pcs = m.chord.map((n) => ((n % 12) + 12) % 12);
        let best = midi, bd = 99;
        for (let d = -6; d <= 6; d++) { const pc = (((midi + d) % 12) + 12) % 12; if (pcs.includes(pc) && Math.abs(d) < bd) { bd = Math.abs(d); best = midi + d; } }
        return best;
      },
    };
  })();

  /** للفحص وتسجيل عيّنة: يعزف خطة (نمط/حماس/سرعة على الزمن) بدون سماعات */
  function renderMusic(timeline, seconds) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const sr = 44100, oac = new OAC(2, Math.ceil(sr * seconds), sr), m = createMusic(oac, oac.destination);
    m.bus.gain.value = MUSIC_VOL; m.nextT = 0.05;
    let ti = 0;
    while (m.nextT < seconds - 1) {
      while (ti < timeline.length && timeline[ti][0] <= m.nextT) {
        const c = timeline[ti][1];
        if (c.style) m.wantStyle = c.style;
        if (c.intensity != null) m.inten = c.intensity;
        if (c.bpm) m.bpm = c.bpm;
        if (c.riser != null) m.riser = c.riser;
        if (c.celebrate) { m.modNext = m.mod + 2; m.fill = true; }
        if (c.fill) m.fill = true;
        ti++;
      }
      m.scheduleUntil(m.nextT + 0.001);
    }
    return oac.startRendering().then((b) => [b.getChannelData(0), b.getChannelData(1)]);
  }

  // ---------------------------------------------------------------- الشاشة

  // ---------------------------------------------------------------- الشاشة (تدور وحدها: طولي/عرضي)
  const cvs = $('game');
  const ctx = cvs.getContext('2d'); // شفاف، فوك الرسم ثلاثي الأبعاد
  let cssW = 0, cssH = 0, dpr = 1, S = 1, viewH = 860, LW = 400; // LW: عرض الشاشة بوحدات الواجهة (400 بالطولي، أعرض بالعرضي)
  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    cssW = vw; cssH = vh;
    const st = document.documentElement.style, land = vw > vh * 1.05;
    st.setProperty('--app-w', cssW + 'px'); st.setProperty('--app-h', cssH + 'px');
    document.documentElement.classList.toggle('land', land); document.documentElement.classList.toggle('port', !land);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cvs.width = Math.round(cssW * dpr); cvs.height = Math.round(cssH * dpr);
    S = land ? Math.min(cssH / 400, cssW / 700) : cssW / 400; LW = cssW / S; viewH = cssH / S;
    if (WD && WS) WD.setSize(cssW, cssH, gfxPR()); // (سفاري يبعث resize كل ما يطلع/يختفي شريط العنوان: لازم نحافظ على الدقة المختارة)
    if (LB.lobby && RR) { RR.setPixelRatio(window.__r3dPR || Math.min(window.devicePixelRatio || 1, 1.75)); RR.setSize(cssW, cssH, false); LB.lobby.resize(cssW, cssH); }
    applyHud();
  }
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, h / 2, w / 2);
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // ---------------------------------------------------------------- السما


  let shake = 0, keyL = false, keyR = false;
  const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function star(g, x, y, R, r, col) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rad = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
    g.closePath(); g.fillStyle = col; g.fill();
  }

  // ---------------------------------------------------------------- اللمس والكيبورد (داخل الجولة)
  cvs.addEventListener('pointerdown', (e) => { Sfx.init(); if (state === 'world') { e.preventDefault(); valleyPointer('down', e); } });
  cvs.addEventListener('pointermove', (e) => { if (state === 'world') valleyPointer('move', e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => cvs.addEventListener(ev, (e) => valleyPointer('up', e)));
  cvs.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (state === 'lobby' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); startMatch(); return; }
    if (state === 'world' && e.code === 'Space') { e.preventDefault(); keyHand = true; mtJump(); return; }
    if (state === 'world' && e.code === 'KeyX') { keyBrake = true; return; }
    if (state === 'world' && e.code === 'KeyH') { Sfx.horn(true); return; }
    if (state === 'world' && (e.code === 'KeyF' || e.code === 'Enter')) { e.preventDefault(); mtAction(); return; }
    // 🔫 الكيبورد: G رمي (ضغط)، R تعبئة، V منظار، 1/2/3 الأسلحة، T علاج
    if (state === 'world' && WD && WD.S.match && !e.repeat) { const MA = matchApi();
      if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); if ($('invSheet').hidden) openInv(); else $('invSheet').hidden = true; return; }
      if (e.code === 'KeyB') { if (!e.repeat && MA.nadeHold(true)) { CB.ndKey = true; } return; } if (e.code === 'KeyN') { nadeNext(); return; }
      if (e.code === 'KeyG') { MA.trigger(true); return; } if (e.code === 'KeyR') { MA.reload(); return; } if (e.code === 'KeyV' && WS) { WS.ads = !WS.ads; return; } if (e.code === 'KeyT') { MA.heal(); return; }
      if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') { MA.swap(+e.code.slice(5) - 1); return; } }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') keyU = true;
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') keyD = true;
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') keyL = true;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') keyR = true;
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keySh = true;
    else if (e.code === 'KeyC' && state === 'world') setPose(POSE.p === 'crouch' ? 'stand' : 'crouch');
    else if (e.code === 'KeyZ' && state === 'world') setPose(POSE.p === 'prone' ? 'stand' : 'prone');
    else if (e.code === 'KeyQ') keyQ = true;
    else if (e.code === 'KeyE') keyE = true;
    else if (e.code === 'KeyM' && state === 'world' && WS) { if (WS.mapOpen) closeMap(); else openMap(); }
    else if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'world') pause(); else if (state === 'pause') resume(); }
    else return;
    Sfx.init();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyG' && WD && WD.S.match) WD.match.trigger(false);
    if (e.code === 'KeyB' && WD && WD.S.match && CB.ndKey) { CB.ndKey = false; WD.match.nadeHold(false); }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keyL = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keyR = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') keyU = false;
    if (e.code === 'Space') keyHand = false;
    if (e.code === 'KeyX') keyBrake = false;
    if (e.code === 'KeyH') Sfx.horn(false);
    if (e.code === 'ArrowDown' || e.code === 'KeyS') keyD = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keySh = false;
    if (e.code === 'KeyQ') keyQ = false;
    if (e.code === 'KeyE') keyE = false;
  });
  // منع الزوم والسحب بسفاري
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  // (القوائم اللي تنزل — لوحة الطلبات، الإعدادات، النتائج، الخزانة — لازم تتحرك بالإصبع؛ الباقي ثابت حتى الصفحة ما تهتز)
  const SCROLLS = '.grid,.bwrap,.sh-box,.mbox,#over .card,.lb-panel';
  document.addEventListener('touchmove', (e) => { if (!e.target.closest || !e.target.closest(SCROLLS)) e.preventDefault(); }, { passive: false });

  // ---------------------------------------------------------------- الحالة والشاشات
  let state = 'lobby';
  const SCREENS = ['lobby', 'pause', 'ward', 'howto', 'settings'];
  function show(id) { for (const s of SCREENS) { const el = $(s); if (el) el.hidden = s !== id; } }
  let toastT = 0;
  function toast(text, ms = 1300) {
    const el = $('toast'); el.textContent = text; el.classList.toggle('long', [...text].length > 18); el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms);
  }
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  let bannerTimer = 0;
  function banner(icon, title, sub, cls = '', ms = 2300) {
    const b = $('banner');
    $('bnIcon').textContent = icon; $('bnTitle').textContent = title; $('bnSub').textContent = sub || '';
    $('bnSub').hidden = !sub;
    b.className = cls; void b.offsetWidth; b.classList.add('show');
    clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), ms);
  }
  let countTimer = 0;
  function startCountdown() {
    show(null); $('vbar').hidden = false; $('jumpBtn').hidden = false; if (WD && WD.S.match) showMatchHud(true);
    state = 'countdown';
    let n = 3; const el = $('count');
    const showN = () => { el.hidden = false; el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); Sfx.count(1); };
    showN();
    const tick = () => {
      if (state !== 'countdown') { el.hidden = true; return; }
      n--;
      if (n > 0) { showN(); countTimer = setTimeout(tick, 520); return; }
      el.hidden = true; Sfx.count(0);
      state = resumeTo; lastT = performance.now(); Music.setMode('play');
      if (state === 'world' && WS && WS.dlg) $('dlg').hidden = false;
    };
    clearTimeout(countTimer); countTimer = setTimeout(tick, 520);
  }

  let resumeTo = 'world';
  function updateDialog(dt, v = WS) {
    if (!v || !v.dlg) return;
    const d = v.dlg, chars = [...d.text];
    d.shown = Math.min(chars.length, d.shown + dt * 38);
    const n = Math.floor(d.shown);
    $('dlgText').textContent = chars.slice(0, n).join('');
    if (n - d.blip >= 4 && n < chars.length) { d.blip = n; Sfx.talk(); }
    d.t -= dt;
    if (d.t <= 0) { v.dlg = null; $('dlg').classList.remove('show'); setTimeout(() => { if (!WS || !WS.dlg) $('dlg').hidden = true; }, 300); }
  }
  function say(text, sec = 5, who) {
    const h = WS; if (!h) return;
    h.dlg = { text, t: sec, shown: 0, blip: 0, who: who === MERCHANT ? 'merchant' : who ? 'npc' : 'merchant' };
    if (who) { if (who === MERCHANT && WS && WS.portrait) $('dlgWho').innerHTML = WS.portrait; else $('dlgWho').textContent = who[0]; $('dlgName').textContent = who[1]; }
    $('dlg').hidden = false; $('dlgText').textContent = '';
    $('dlg').classList.remove('show'); void $('dlg').offsetWidth; $('dlg').classList.add('show');
  }
  let r3State = 'none', WD = null, WS = null, RR = null;
  // 📡 التحديث الحي لطلبات أبو جاسم: live/orders.json (طلب اليوم، مضاعف، رسالة) — تعدّله بالموقع بلا تحديث للتطبيق
  let LIVE = window.__live || {};
  if (!window.__live) try { fetch('live/orders.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).then((j) => { if (j && typeof j === 'object') LIVE = j; }).catch(() => {}); } catch (e) { /* أوفلاين */ }
  function want3D() {
    if (r3State !== 'none' || window.__no3d) return;
    r3State = 'loading';
    const sc = document.createElement('script');
    sc.src = 'world3d.js'; sc.async = true;
    sc.onload = () => { try { r3State = self.NattaWorld3D && self.NattaWorld3D.supported() ? 'ready' : 'failed'; } catch (e) { r3State = 'failed'; } };
    sc.onerror = () => { r3State = 'failed'; };
    document.head.appendChild(sc);
  }
  const inWorld = () => !!WS && (state === 'world' || state === 'pause' || state === 'countdown');
  const fmtTime = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const TEA_SELLER = ['🧔🏻‍♂️', 'أبو علي الچايچي'], GUESTS = ['👳🏻‍♂️', 'زوار القمة'], MERCHANT = ['👳🏻‍♂️', 'أبو جاسم التاجر'];
  // ================================================================ ⚙️ جودة الرسم: تلقائية حسب سرعة جهازك (أو تختارها بالإعدادات)
  // الآيفون شاشته دقيقة هواية (×3): نرسم بدقة أوطى شوية ونشيل التنعيم، ونراقب الفريمات — إذا ثگلت ننزّل الدقة، وبعدين الظل والحشيش ومدى الرؤية، وإذا خفّت نرجّعها
  const GFX_T = [
    { id: 'high', name: 'عالية', shadow: 2048, every: 1, grass: true, far: 1, pr: [1.25, 2] },
    { id: 'mid', name: 'متوسطة', shadow: 1024, every: 2, grass: true, far: 0.85, pr: [1, 1.6] },
    { id: 'low', name: 'خفيفة', shadow: 0, every: 1, grass: false, far: 0.7, pr: [0.8, 1.25] },
  ];
  const GFX = { tier: 0, pr: 1, acc: 0, n: 0, good: 0, last: 0, drops: 0 };
  const gfxHiDpi = () => (window.devicePixelRatio || 1) >= 2;
  function gfxInit() {
    const pref = save.gfx || 'auto', maxPR = Math.min(window.devicePixelRatio || 1, 2);
    GFX.tier = pref === 'high' ? 0 : pref === 'mid' ? 1 : pref === 'low' ? 2 : gfxHiDpi() ? 1 : 0;
    const T = GFX_T[GFX.tier]; GFX.pr = clamp(pref === 'auto' ? (gfxHiDpi() ? 1.5 : maxPR) : T.pr[1], Math.min(T.pr[0], maxPR), Math.min(T.pr[1], maxPR)); GFX.acc = GFX.n = GFX.good = 0; GFX.last = performance.now();
  }
  const gfxPR = () => window.__r3dPR || GFX.pr;
  function gfxApply() { if (!WD) return; const T = GFX_T[GFX.tier]; WD.view.setQuality({ shadow: T.shadow, every: T.every, grass: T.grass, far: T.far }); if (WS) WD.setSize(cssW, cssH, gfxPR()); }
  /** كل ثانيتين: معدّل الفريم — أبطأ من ~47 فريم ننزّل، وثابت على 60 ثماني ثواني نرجّع درجة */
  function gfxTick(raw) {
    if ((save.gfx && save.gfx !== 'auto') || window.__r3dPR || state !== 'world' || !WS || !(raw > 0) || raw > 0.25 || document.hidden) return;
    GFX.acc += raw; GFX.n++; if (GFX.acc < 2) return; const avg = (GFX.acc / GFX.n) * 1000; GFX.acc = GFX.n = 0; const now = performance.now(); if (now - GFX.last < 3000) return;
    const T = GFX_T[GFX.tier], maxPR = Math.min(window.devicePixelRatio || 1, 2), lo = Math.min(T.pr[0], maxPR), hi = Math.min(T.pr[1], maxPR);
    if (avg > 21) { GFX.good = 0; if (GFX.pr > lo + 0.01) GFX.pr = Math.max(lo, +(GFX.pr - 0.2).toFixed(2)); else if (GFX.tier < 2) { GFX.tier++; GFX.pr = Math.min(GFX.pr, GFX_T[GFX.tier].pr[1]); } else return; GFX.drops++; GFX.last = now; gfxApply(); }
    else if (avg < 17.6) { if (++GFX.good >= 4) { GFX.good = 0; if (GFX.pr < hi - 0.01) GFX.pr = Math.min(hi, +(GFX.pr + 0.15).toFixed(2)); else if (GFX.tier > (gfxHiDpi() ? 1 : 0) && GFX.drops < 4) { GFX.tier--; GFX.pr = Math.max(GFX.pr, GFX_T[GFX.tier].pr[0]); } else return; GFX.last = now; gfxApply(); } }
    else GFX.good = 0;
  }
  let glLost = 0;
  function sharedRenderer() {
    if (!RR) {
      gfxInit(); RR = self.NattaWorld3D.makeRenderer($('g3d'), save.gfx === 'high' || (!gfxHiDpi() && save.gfx !== 'low')); // (التنعيم بس للشاشات العادية، أو إذا اخترت «عالية»)
      // 🛟 الآيفون أحياناً يسحب الرسم (لمن تطلع من سفاري أو الذاكرة تمتلي): ما نطلّعك، نحفظ ونوكّف ونرجّعه
      $('g3d').addEventListener('webglcontextlost', (e) => { e.preventDefault(); glLost = performance.now(); if (WS) { saveWorld(); if (state === 'world') pause(); } $('glLost').hidden = false; });
      $('g3d').addEventListener('webglcontextrestored', () => { glLost = 0; $('glLost').hidden = true; if (WS) { WD.view.IV.warm(WD.S.hero.x, WD.S.hero.z, WD.S.hero.y + 3); toast('✅ رجع الرسم — اضغط «كمّل ▶»', 2600); } });
      setInterval(() => { // إذا ما رجع وحده: نحفظ ونعيد تحميل الصفحة وترجع لنفس مكانك
        if (!glLost || document.hidden) { if (glLost && document.hidden) glLost = performance.now(); return; }
        if (performance.now() - glLost > 6000) { glLost = 0; if (WS) saveWorld(); try { sessionStorage.setItem('natta.resume', '1'); } catch (e) { /* خاص */ } location.reload(); }
      }, 1000);
    }
    return RR;
  }

  // ---------------------------------------------------------------- 🕹️ التحكم (مثل ببجي موبايل)
  // إبهام يسار = جويستك (دفعة خفيفة مشي هادئ، دفعة كاملة ركض)، إصبع يمين = تلف الكاميرا. كيبورد: WASD/الأسهم، Shift هادئ، Q/E كاميرا، المسافة نطة، F فعالية، M خريطة
  const JOY_R = 52;
  const J = { id: null, cx: 0, cy: 0, x: 0, y: 0 }, CAMD = { id: null, x: 0, y: 0, dx: 0, dy: 0, sx: 0, sy: 0 };
  const driving = () => !!(WS && WD && WD.S.hero && WD.S.hero.mode === 'drive');
  // 🧎 الوضعية: واگف / منحني / منبطح (أزرار للآيفون، وC/Z بالكيبورد)، والميلان (يبيّن وانت منحني)
  const POSE = { p: 'stand', lean: 0 };
  function setPose(p) { POSE.p = p; if (p === 'prone') POSE.lean = 0; $('crBtn').classList.toggle('on', p === 'crouch'); $('prBtn').classList.toggle('on', p === 'prone'); $('leanRow').hidden = p !== 'crouch'; if (p !== 'crouch') { POSE.lean = 0; $('lnL').classList.remove('on'); $('lnR').classList.remove('on'); } }
  let keyU = false, keyD = false, keySh = false, keyQ = false, keyE = false, keyHand = false, keyBrake = false;
  const LAND = () => LW > viewH * 1.3; // الشاشة عرضية
  // ================================================================ 🎛️ تخطيط الواجهة: كل زر بمكانه، ويتحرّك ويكبر حسب اللاعب (العرضي والطولي كل وحده لحالها)
  // الخريطة الصغيرة زر مثل الباقي، وعمود المعلومات (الوقت والفريق والناقص) يروح للجهة الثانية منها وحده
  const SA = { t: 0, r: 0, b: 0, l: 0 };
  const saProbe = document.createElement('div'); saProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(saProbe);
  function readSA() { const cs = getComputedStyle(saProbe); SA.t = parseFloat(cs.paddingTop) || 0; SA.r = parseFloat(cs.paddingRight) || 0; SA.b = parseFloat(cs.paddingBottom) || 0; SA.l = parseFloat(cs.paddingLeft) || 0; }
  const CTL = [ // [المفتاح، العنصر، الاسم، العرض، الارتفاع]
    ['fire', 'fireBtn', 'الرمي', 80, 80], ['fireL', 'fireL', 'رمي يسار', 62, 62], ['ads', 'adsBtn', 'المنظار', 52, 52], ['rel', 'relBtn', 'التعبئة', 44, 44], ['heal', 'healBtn', 'العلاج', 48, 48],
    ['jump', 'jumpBtn', 'النطة', 62, 62], ['crouch', 'crBtn', 'انحني', 50, 50], ['prone', 'prBtn', 'انبطح', 50, 50], ['lean', 'leanRow', 'الميلان', 90, 40],
    ['atk', 'atkBtn', 'الضربة', 62, 62, 'fire'], ['tool', 'toolBtn', 'الأداة', 50, 50], ['toolN', 'toolNext', 'بدّل الأداة', 34, 34], ['ping', 'pingBtn', 'علامات الفريق', 44, 44], ['nade', 'nadeBtn', 'القنبلة', 48, 48],
    ['act', 'actBtn', 'التفاعل', 170, 44], ['brake', 'brakeBtn', 'البريك', 62, 62, 'crouch'], ['horn', 'hornBtn', 'الهورن', 48, 48, 'prone'],
    ['guns', 'gunBar', 'الأسلحة', 324, 44], ['hp', 'hpBox', 'الدم', 300, 22], ['mini', null, 'الخريطة', 104, 104],
  ].map(([k, id, nm, w, h, alias]) => ({ k, id, nm, w, h, alias })); // alias: ياخذ مكان زر ثاني (الضربة بلا سلاح = مكان الرمي، البريك والهورن بالسيارة = مكان الانحناء والانبطاح)
  const HUD_DEF = { // مركز كل زر من حافة الشاشة الآمنة: [r/l/c، المسافة، b/t/c، المسافة]
    port: { fire: ['r', 86, 'b', 200], fireL: ['l', 60, 'b', 420], ads: ['r', 176, 'b', 196], rel: ['r', 50, 'b', 286], heal: ['r', 126, 'b', 290], jump: ['r', 42, 'b', 122], crouch: ['r', 112, 'b', 108], prone: ['r', 170, 'b', 108], lean: ['l', 70, 'b', 252],
      atk: ['r', 86, 'b', 200], tool: ['r', 240, 'b', 156], toolN: ['r', 268, 'b', 204], ping: ['l', 34, 'b', 336], nade: ['r', 180, 'b', 262], act: ['r', 118, 'b', 360], brake: ['r', 112, 'b', 108], horn: ['r', 176, 'b', 112], guns: ['c', 0, 'b', 54], hp: ['c', 0, 'b', 14], mini: ['r', 58, 't', 62] },
    land: { fire: ['r', 74, 'b', 152], fireL: ['l', 118, 'b', 196], ads: ['r', 160, 'b', 200], rel: ['r', 196, 'b', 140], heal: ['r', 240, 'b', 42], jump: ['r', 44, 'b', 52], crouch: ['r', 114, 'b', 42], prone: ['r', 172, 'b', 42], lean: ['r', 150, 'b', 92],
      atk: ['r', 74, 'b', 152], tool: ['r', 168, 'b', 262], toolN: ['r', 222, 'b', 282], ping: ['l', 36, 'b', 122], nade: ['r', 252, 'b', 202], act: ['c', -24, 'b', 112], brake: ['r', 114, 'b', 42], horn: ['r', 176, 'b', 46], guns: ['c', -40, 'b', 46], hp: ['c', -40, 'b', 13], mini: ['r', 62, 't', 64] },
  };
  if (!save.hud || typeof save.hud !== 'object') save.hud = { port: {}, land: {} };
  for (const o of ['port', 'land']) if (!save.hud[o] || typeof save.hud[o] !== 'object') save.hud[o] = {};
  const HUD = { ori: 'port', pos: {}, W: 390, H: 844, mini: { x: 330, y: 120, r: 52 }, cmpY: 70, cmpW: 200 };
  const hudScale = () => clamp(+save.ctlS || 1, 0.8, 1.3);
  function ctlPos(c, ori = HUD.ori, lay = save.hud) {
    if (c.alias) return ctlPos(CTL.find((q) => q.k === c.alias), ori, lay);
    if (ori === 'land' && (c.k === 'guns' || c.k === 'hp') && !(lay[ori] || {}).guns && !(lay[ori] || {})[c.k]) { // العرضي: الأسلحة والدم يسار زر العلاج دائماً (حتى بالشاشات الضيقة)
      const hl = ctlPos(CTL.find((q) => q.k === 'heal'), ori, lay), d = HUD_DEF.land[c.k], g = CTL.find((q) => q.k === 'guns'), sc0 = hudScale(), room = hl.x - 24 * hl.s - 12 - SA.l - 8, sc = clamp(Math.min(sc0, room / g.w), 0.78, sc0);
      const x = clamp(Math.min(HUD.W / 2 - 40, hl.x - 24 * hl.s - 12 - (g.w * sc) / 2), SA.l + (g.w * sc) / 2 + 8, HUD.W);
      return { x, y: HUD.H - SA.b - d[3], s: sc * (c.k === 'hp' ? 1 : 1) };
    }
    const u = (lay[ori] || {})[c.k], d = HUD_DEF[ori][c.k], ax = u ? u.ax : d[0], x = u ? u.x : d[1], ay = u ? u.ay : d[2], y = u ? u.y : d[3];
    const W = HUD.W, H = HUD.H, px = ax === 'l' ? SA.l + x : ax === 'r' ? W - SA.r - x : W / 2 + x, py = ay === 't' ? SA.t + y : ay === 'b' ? H - SA.b - y : H / 2 + y;
    let sc = (u && u.s ? u.s : 1) * (c.k === 'mini' ? clamp(+save.mini || 1, 0.7, 1.4) : hudScale()); if (c.w > 200) sc = Math.min(sc, (W - SA.l - SA.r - 16) / c.w); // (الشريط العريض لازم يوسع بالشاشة)
    return { x: clamp(px, 8, W - 8), y: clamp(py, 8, H - 8), s: sc };
  }
  function toAnchor(px, py) {
    const W = HUD.W, H = HUD.H, ax = px < W * 0.36 ? 'l' : px > W * 0.64 ? 'r' : 'c', ay = py < H * 0.36 ? 't' : py > H * 0.64 ? 'b' : 'c';
    return { ax, x: Math.round(ax === 'l' ? px - SA.l : ax === 'r' ? W - SA.r - px : px - W / 2), ay, y: Math.round(ay === 't' ? py - SA.t : ay === 'b' ? H - SA.b - py : py - H / 2) };
  }
  function applyHud() {
    readSA(); HUD.W = cssW || window.innerWidth; HUD.H = cssH || window.innerHeight; HUD.ori = HUD.W > HUD.H * 1.05 ? 'land' : 'port';
    const app = $('app'), st = app.style, land = HUD.ori === 'land';
    st.setProperty('--hudA', clamp(+save.hudA || 1, 0.35, 1)); st.setProperty('--sat', SA.t + 'px'); st.setProperty('--sab', SA.b + 'px');
    for (const c of CTL) { const p = ctlPos(c); HUD.pos[c.k] = p; if (!c.id) continue; const el = $(c.id); el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.setProperty('--s', p.s.toFixed(3)); }
    const m = HUD.pos.mini; HUD.mini = { x: m.x, y: m.y, r: (104 * m.s) / 2 };
    const right = m.x < HUD.W / 2, colW = Math.min(land ? 230 : 210, HUD.W * 0.46); app.classList.toggle('colR', right);
    st.setProperty('--colX', (right ? SA.r : SA.l) + 10 + 'px'); st.setProperty('--colY', SA.t + 10 + 'px'); st.setProperty('--colW', colW + 'px');
    st.setProperty('--statX', m.x + 'px'); st.setProperty('--statY', m.y + HUD.mini.r + 8 + 'px');
    // البوصلة بالنص فوك: عرضها بين عمود المعلومات والخريطة
    HUD.cmpY = SA.t + (land ? 20 : 24);
    { const cx = HUD.W / 2, miniEdge = Math.abs(m.x - cx) - HUD.mini.r - 12, colEdge = cx - (land ? 136 : 128) - (right ? SA.r : SA.l); HUD.cmpW = clamp(2 * Math.min(miniEdge, colEdge, land ? 150 : 110), 110, land ? 280 : 210); }
    const bnY = land ? SA.t + 50 : Math.max(HUD.H * 0.29, m.y + HUD.mini.r + 76), bnW = land ? Math.min(460, HUD.W - 2 * (colW + 24)) : Math.min(440, HUD.W - 24);
    st.setProperty('--bnY', bnY + 'px'); st.setProperty('--bnW', Math.max(240, bnW) + 'px');
    st.setProperty('--toastY', (land ? bnY + 72 : HUD.H * 0.4) + 'px'); st.setProperty('--progY', HUD.H / 2 + (land ? 58 : 70) + 'px');
    st.setProperty('--dlgB', SA.b + (land ? 96 : 108) + 'px'); st.setProperty('--postB', SA.b + (land ? 96 : 112) + 'px');
    app.classList.toggle('noFeed', save.feed === false);
  }
  const MINI = { x: () => HUD.mini.x / S, y: () => HUD.mini.y / S, get r() { return HUD.mini.r / S; } };

  // ---------------------------------------------------------------- 🎛️ محرّر الأزرار: تسحب كل زر لمكانه، وتكبّره وتصغّره، وتحفظ
  const HE = { on: false, lay: null, sel: null, drag: null, from: null, ghosts: {} };
  function openHudEdit(from) {
    if (HE.on) return; applyHud(); HE.on = true; HE.from = from || state; HE.lay = JSON.parse(JSON.stringify(save.hud)); HE.sel = null; HE.dirty = false;
    HE.alpha = clamp(+save.hudA || 1, 0.35, 1);
    const st = $('heStage'); st.innerHTML = ''; HE.ghosts = {};
    for (const c of CTL) {
      if ((c.k === 'fireL' && !save.fireL) || c.alias) continue;
      const g = document.createElement('div'); g.dataset.k = c.k;
      if (c.k === 'mini') { g.className = 'ghost mini'; g.innerHTML = '<svg><use href="#i-map"/></svg>'; }
      else if (c.k === 'guns') { g.className = 'ghost gbar'; g.innerHTML = ['الصقر', 'البرنو', 'الفرد'].map((n, i) => `<div class="gs${i === 0 ? ' on' : ''}"><span class="nm">${n}</span><i>${['4×', '8×', 'بلا منظار'][i]}</i><b>${[30, 5, 15][i]}<u>/${[90, 20, 45][i]}</u></b></div>`).join(''); }
      else if (c.k === 'hp') { g.className = 'ghost hpb'; g.innerHTML = '<span class="arm"><svg><use href="#i-helm"/></svg>1</span><div class="bars"><div class="hp"><i></i></div><div class="en"><i style="width:40%"></i></div></div><b class="tx">100</b><span class="arm"><svg><use href="#i-vest"/></svg>1</span>'; }
      else if (c.k === 'lean') { g.className = 'ghost lean'; g.innerHTML = $('leanRow').innerHTML; }
      else if (c.k === 'act') { g.className = 'ghost actg'; g.textContent = 'التفاعل'; }
      else { const src = $(c.id); g.className = 'ghost cb' + (src.classList.contains('fire') ? ' fire' : ''); g.style.width = c.w + 'px'; g.style.height = c.h + 'px'; g.innerHTML = src.innerHTML; }
      g.insertAdjacentHTML('beforeend', `<span class="lb">${c.nm}</span>`);
      st.appendChild(g); HE.ghosts[c.k] = g;
      g.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); heSelect(c.k); const p = heGet(c); HE.drag = { id: e.pointerId, k: c.k, dx: p.x - e.clientX, dy: p.y - e.clientY }; try { g.setPointerCapture(e.pointerId); } catch (er) { /* */ } });
      g.addEventListener('pointermove', (e) => { const d = HE.drag; if (!d || d.id !== e.pointerId) return; heSet(c, { x: e.clientX + d.dx, y: e.clientY + d.dy }); });
      ['pointerup', 'pointercancel'].forEach((ev) => g.addEventListener(ev, (e) => { if (HE.drag && HE.drag.id === e.pointerId) { HE.drag = null; heCheck(); } }));
    }
    $('heOri').textContent = HUD.ori === 'land' ? '· الشاشة العرضية' : '· الشاشة الطولية';
    $('heAlpha').value = HE.alpha; $('heAlphaV').textContent = Math.round(HE.alpha * 100) + '%'; $('hudEdit').style.setProperty('--hudA', HE.alpha);
    $('heSize').disabled = true; $('heSizeV').textContent = ''; $('heSel').textContent = 'اسحب أي زر لمكانه · دوس عليه حتى تغيّر حجمه';
    { const he = $('hudEdit'); he.style.setProperty('--heY', (HUD.ori === 'land' ? SA.t + 8 : Math.round(HUD.H * 0.34)) + 'px'); }
    HE.hid = ['pause', 'settings'].filter((id) => !$(id).hidden); for (const id of HE.hid) $(id).hidden = true;
    heRender(); $('hudEdit').hidden = false; Sfx.click(); requestAnimationFrame(() => $('hudEdit').style.setProperty('--heH', $('heTop').offsetHeight + 6 + 'px'));
  }
  function heGet(c) { return ctlPos(c, HUD.ori, HE.lay); }
  function heSet(c, p) {
    const W = HUD.W, H = HUD.H, cur = heGet(c), hw = (c.w * cur.s) / 2, hh = (c.h * cur.s) / 2;
    const x = clamp(Math.round(p.x / 2) * 2, SA.l + hw + 2, W - SA.r - hw - 2), y = clamp(Math.round(p.y / 2) * 2, SA.t + hh + 2, H - SA.b - hh - 2);
    const u = HE.lay[HUD.ori][c.k] || {}; HE.lay[HUD.ori][c.k] = Object.assign({}, u, toAnchor(x, y), { s: u.s || 1 }); HE.dirty = true; heRender();
  }
  function heRender() { for (const c of CTL) { const g = HE.ghosts[c.k]; if (!g) continue; const p = heGet(c); g.style.left = p.x + 'px'; g.style.top = p.y + 'px'; g.style.setProperty('--s', p.s.toFixed(3)); } heCheck(); }
  function heCheck() { // الأزرار اللي فوك بعض: حدّها أحمر (البريك والهورن والضربة تتبادل وياهم، فما نحسبها)
    const boxes = CTL.filter((c) => HE.ghosts[c.k]).map((c) => { const p = heGet(c), w = c.w * p.s, h = c.h * p.s; return { k: c.k, x0: p.x - w / 2, x1: p.x + w / 2, y0: p.y - h / 2, y1: p.y + h / 2 }; });
    for (const a of boxes) { const bad = boxes.some((b) => b !== a && a.x0 < b.x1 - 2 && b.x0 < a.x1 - 2 && a.y0 < b.y1 - 2 && b.y0 < a.y1 - 2); HE.ghosts[a.k].classList.toggle('bad', bad); }
  }
  function heSelect(k) {
    HE.sel = k; for (const g of Object.values(HE.ghosts)) g.classList.toggle('sel', g.dataset.k === k);
    const c = CTL.find((q) => q.k === k), u = HE.lay[HUD.ori][k], s = u && u.s ? u.s : 1;
    $('heSel').textContent = c.nm; $('heSize').disabled = false; $('heSize').value = s; $('heSizeV').textContent = Math.round(s * 100) + '%';
  }
  function closeHudEdit(saveIt) {
    if (!HE.on) return; HE.on = false; $('hudEdit').hidden = true; $('heStage').innerHTML = ''; HE.ghosts = {}; for (const id of HE.hid || []) $(id).hidden = false; HE.hid = [];
    if (saveIt) { save.hud = HE.lay; save.hudA = HE.alpha; persist(); toast('✅ انحفظ ترتيب الأزرار', 1400); }
    applyHud(); Sfx.click();
  }
  $('heSize').addEventListener('input', () => { if (!HE.sel) return; const v = +$('heSize').value, u = HE.lay[HUD.ori][HE.sel]; const c = CTL.find((q) => q.k === HE.sel);
    if (u) u.s = v; else { const p = heGet(c), a = toAnchor(p.x, p.y); HE.lay[HUD.ori][HE.sel] = Object.assign(a, { s: v }); }
    $('heSizeV').textContent = Math.round(v * 100) + '%'; HE.dirty = true; heRender(); });
  $('heAlpha').addEventListener('input', () => { HE.alpha = +$('heAlpha').value; $('heAlphaV').textContent = Math.round(HE.alpha * 100) + '%'; $('hudEdit').style.setProperty('--hudA', HE.alpha); HE.dirty = true; });
  $('heReset').onclick = () => { HE.lay[HUD.ori] = {}; HE.alpha = 1; $('heAlpha').value = 1; $('heAlphaV').textContent = '100%'; $('hudEdit').style.setProperty('--hudA', 1); HE.sel = null; for (const g of Object.values(HE.ghosts)) g.classList.remove('sel'); $('heSize').disabled = true; $('heSizeV').textContent = ''; $('heSel').textContent = 'رجعت للترتيب الافتراضي — اضغط «حفظ»'; heRender(); Sfx.click(); };
  $('heCancel').onclick = () => closeHudEdit(false);
  $('heSave').onclick = () => closeHudEdit(true);
  $('heStage').addEventListener('pointerdown', (e) => { if (e.target === $('heStage')) { HE.sel = null; for (const g of Object.values(HE.ghosts)) g.classList.remove('sel'); $('heSize').disabled = true; $('heSizeV').textContent = ''; $('heSel').textContent = 'اسحب أي زر لمكانه · دوس عليه حتى تغيّر حجمه'; } });
  window.addEventListener('resize', () => { if (HE.on) setTimeout(() => { applyHud(); $('heOri').textContent = HUD.ori === 'land' ? '· الشاشة العرضية' : '· الشاشة الطولية'; heRender(); }, 60); });
  const toLogical = (e) => { const r = cvs.getBoundingClientRect(); return { x: (e.clientX - r.left) / S, y: (e.clientY - r.top) / S }; };
  function valleyPointer(type, e) {
    const h = WS; if (!h) return;
    const q = toLogical(e);
    if (type === 'down') {
      if (h.mapOpen) return;
      if (h.map && Math.hypot(q.x - MINI.x(), q.y - MINI.y()) < MINI.r + 8) { openMap(); return; }
      if (q.x < LW * 0.5 && J.id === null) { Object.assign(J, { id: e.pointerId, cx: q.x, cy: q.y, x: q.x, y: q.y }); h.usedJ = true; }
      else if (CAMD.id === null) { Object.assign(CAMD, { id: e.pointerId, x: q.x, y: q.y, sx: q.x, sy: q.y }); h.usedCam = true; }
      try { cvs.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    } else if (type === 'move') {
      if (e.pointerId === J.id) { J.x = q.x; J.y = q.y; }
      else if (e.pointerId === CAMD.id) { CAMD.dx += q.x - CAMD.x; CAMD.dy += q.y - CAMD.y; CAMD.x = q.x; CAMD.y = q.y; }
    } else {
      if (e.pointerId === J.id) J.id = null;
      if (e.pointerId === CAMD.id) CAMD.id = null;
    }
  }
  const SENS = () => clamp(+(WS && WS.ads ? save.sensA : save.sens) || 1, 0.4, 2); // حساسية الكاميرا والمنظار (من الإعدادات)
  function valleyInput(dt) {
    let jx = 0, jy = 0, mag = 0;
    if (J.id !== null) {
      let dx = J.x - J.cx, dy = J.y - J.cy, l = Math.hypot(dx, dy);
      if (l > JOY_R) { J.cx += (dx / l) * (l - JOY_R); J.cy += (dy / l) * (l - JOY_R); dx = J.x - J.cx; dy = J.y - J.cy; l = JOY_R; }
      if (l > 4) { const k = Math.min(1, l / JOY_R); jx = (dx / l) * k; jy = (-dy / l) * k; mag = k; }
    } else if (keyL || keyR || keyU || keyD) {
      jx = (keyR ? 1 : 0) - (keyL ? 1 : 0); jy = (keyU ? 1 : 0) - (keyD ? 1 : 0);
      var kx = jx, ky = jy; // للسواقة: بنزين ودركسون سوا
      const l = Math.hypot(jx, jy) || 1; jx /= l; jy /= l; mag = keySh ? 0.5 : 1;
    }
    if (driving()) { // 🚙 مثل ببجي: الجويستك سرعة بس، وتلف الكاميرا (سحب الشاشة باليمين) والبكي يلف ويروح صوب وين تباوع
      jy = J.id !== null ? clamp((J.cy - J.y) / JOY_R, -1, 1) : jy; if (Math.abs(jy) < 0.08) jy = 0; mag = Math.abs(jy);
      const dyaw = CAMD.dx * 0.0085 * SENS() + ((keyE ? 1 : 0) - (keyQ ? 1 : 0)) * 1.9 * dt, dpitch = CAMD.dy * 0.006 * SENS(); CAMD.dx = 0; CAMD.dy = 0;
      const car = WD.S.car, cam = WD.cam; cam.dragT = 9; if (!WS.drvCam) { WS.drvCam = 1; cam.yaw = car.yaw; } // أول ما تركب: الكاميرا ورا البكي // الكاميرا ما ترجع وحدها: انت توجّهها والبكي يلحگها
      let d = cam.yaw + dyaw - car.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      jx = clamp(d * 3, -1, 1) * (car.vf < -0.5 ? -1 : 1); // بالريوس الدركسون ينعكس حتى يبقى الوجه صوب الكاميرا
      return { jx, jy, mag, sneak: false, dyaw, dpitch, kx, ky, hand: keyHand || (WS && WS.hand), brake: keyBrake || !!(WS && WS.brake) };
    }
    if (WS) WS.drvCam = 0;
    const dyaw = CAMD.dx * 0.0085 * SENS() + ((keyE ? 1 : 0) - (keyQ ? 1 : 0)) * 1.9 * dt + GYRO.yaw, dpitch = CAMD.dy * 0.006 * SENS() + GYRO.pitch;
    CAMD.dx = 0; CAMD.dy = 0; GYRO.yaw = 0; GYRO.pitch = 0;
    return { jx, jy, mag, sneak: keySh, dyaw, dpitch, kx, ky, hand: keyHand || (WS && WS.hand), brake: keyBrake || !!(WS && WS.brake), pose: POSE.p, lean: POSE.lean, ads: !!(WS && WS.ads), autoFire: !!save.autoFire, noAssist: save.assist === false };
  }
  const uparts = [];
  function sparkleAt(x, y, z, colors, kind = 'star', n = 8, spd = 1) {
    if (!WD) return;
    const q = WD.project(x, y, z); if (!q.vis) return;
    const sx = q.x * LW, sy = q.y * viewH;
    for (let i = 0; i < n; i++) { const life = rnd(0.55, 1.2); uparts.push({ x: sx, y: sy, vx: rnd(-90, 90) * spd, vy: rnd(-200, -40) * spd, g: 300, life, max: life, r: rnd(2.6, 4.6), c: pick(colors), kind, rot: rnd(0, 6) }); }
  }

  // ---------------------------------------------------------------- البداية والنهاية
  /** opts.at: 'summit' | 'valley' (نازل بالمظلة) | بلا = سفح الجبل */
  function startWorld(opts = {}) {
    Sfx.init(); want3D();
    if (r3State === 'failed' || window.__no3d) { toast('⚠️ جهازك ما يدعم الرسم ثلاثي الأبعاد', 3000); goHome(); return; }
    if (r3State !== 'ready' || !WD) {
      state = 'warp'; show(null); toast(r3State === 'ready' ? '⏳ نبني العالم…' : '⏳ نجهّز العالم…', 3000);
      const t0 = performance.now();
      const go = () => {
        if (state !== 'warp') return;
        if (r3State === 'ready') {
          if (!WD) { try { WD = self.NattaWorld3D.createWorld(null, { renderer: sharedRenderer(), sign: 'خيمة أبو جاسم' }); } catch (e) { console.warn('world', e); r3State = 'failed'; goHome(); return; } }
          startWorld(opts);
        } else if (r3State === 'failed' || performance.now() - t0 > 15000) { toast('⚠️ ما گدرنا نحمّل اللعبة — جرّب مرة ثانية', 3000); goHome(); } else setTimeout(go, 150);
      };
      setTimeout(go, 60); return;
    }
    if (WS) leaveWorld(); LB.on = false;
    WS = { t: 0, fade: 1, fadeCol: '255,255,255', warp: !!opts.warp, paid: 0, jumpBuf: 0, dlg: null, act: null, threat: 0, warned: {}, usedJ: false, usedCam: false, landedT: 0, pins: [], mapOpen: false, map: null, fog: null, lastReveal: null, revealed: 0, delivered: false, endT: 0, obj: '', hurtT: 0, mapHi: false, portrait: null, phase: 'walk', trail: [], saveT: 0 };
    WD.setSize(cssW, cssH, gfxPR()); gfxApply(); setTimeout(() => { if (WD) WD.view.prewarm(); }, 400); setTimeout(() => { if (WD) WD.view.prewarm(); }, 2500); // ⚙️ الجودة + نبني الشيدرز مقدّماً (ومرة ثانية بعد ما تنضاف أشياء الجولة)
    const sn = !opts.fresh && !opts.at && !opts.warp && save.ws && save.ws.v === 1 && Date.now() - (save.ws.at || 0) < 30 * 864e5 ? save.ws : null; // 💾 رحلة محفوظة؟
    const seed = sn ? sn.seed : window.__seed != null ? window.__seed : (Math.random() * 4294967295) >>> 0;
    WD.setTools(save.tools || {});
    WS.info = WD.enter(skinById(save.skin), { at: opts.at, seed, live: LIVE, day: window.__day });
    WS.resumed = !!(sn && WD.restore(sn));
    if (save.safariBest && !WD.S.lap.best) WD.S.lap.best = save.safariBest; // 🏆 أحسن لفّة سفاري
    WS.match = opts.match || null; WS.resShown = false; WS.resPending = false; WS.spec = null; showMatchHud(!!opts.match); $('clipBtn').hidden = true;
    if (opts.match) { WD.match.start({ ...opts.match, live: LIVE }); WD.cam.yaw = WD.S.hero.face; WD.cam.init = false; }
    if (WS.resumed) { WS.paid = WD.S.coinsGot; WS.trail = (sn.trail || []).slice(); } else if (save.ws) { save.ws = null; persist(); }
    state = 'world'; resumeTo = 'world';
    clearTimeout(toastT); $('toast').classList.remove('show'); // رسالة «نجهّز العالم» تختفي أول ما يبين
    show(null); $('banner').classList.remove('show'); $('count').hidden = true;
    $('g3d').hidden = false; $('vign').hidden = false; $('app').classList.add('v3d');
    $('vbar').hidden = false; $('vMap').hidden = false; $('jumpBtn').hidden = false; $('actBtn').hidden = true; $('skip').hidden = true;
    J.id = null; CAMD.id = null; uparts.length = 0;
    WS.map = null; WS.preTrail = WS.trail.slice(); WS.zone = null; WS.zoneSeen = {};
    try { WS.portrait = `<img alt="" src="${WD.portrait()}">`; } catch (e) { WS.portrait = null; }
    Music.reset(); Music.setMode('play'); Sfx.click();
    if (WS.resumed) { const zz = WD.G.zoneAt(WD.S.hero.x, WD.S.hero.z); banner('🔄', 'رجعت لرحلتك', zz && zz.name ? `📍 ${zz.name}` : 'نفس مكانك وطلباتك', 'gold', 2800); WS.zone = zz && zz.id; }
    else if (opts.at === 'summit') toast('🚀 للقمة!', 1300);
    else if (opts.at === 'valley') toast('🚀 للوادي!', 1300);
    else if (!window.__noSky && !opts.noSky) { // 🏝️☁️ كل رحلة جديدة تبدي من ساحة السماء
      WD.sim.enterSky(); WD.cam.yaw = WD.S.hero.face; WD.cam.init = false;
      banner('☁️', 'ساحة السماء', 'جزيرة عايمة فوك نطّة — اقرا لوحة الطلبات 📜 وبعدين نط من منصة 🪂', 'gold', 4200);
      setTimeout(() => { if (WS && state === 'world' && WD.S.hero.mode === 'sky') toast(WD.S.boardRead ? '🕹️ امشِ لأي منصة بالحافة (🪂) ونط منها — وما تگدر ترجع لفوك' : '📜 قدّامك لوحة طلبات أبو جاسم — اضغط «اقرا لوحة الطلبات»', 3800); }, 4600);
    } else {
      banner('🏝️', 'جزيرة نطّة', '🌅 ساحة الفجر — طلبات أبو جاسم 📜 عنده بالقمة 🏔️', 'gold', 3600);
      setTimeout(() => { if (WS && state === 'world' && !WS.usedJ) toast('🕹️ إبهامك اليسار يمشي، ودفعة كاملة = ركض', 3400); }, 7600);
    }
  }
  function makeMap() {
    WS.map = WD.mapShot(1024); WS.mapHi = true;
    if (!WS.fog) { WS.fog = document.createElement('canvas'); WS.fog.width = WS.map.canvas.width; WS.fog.height = WS.map.canvas.height; const fg = WS.fog.getContext('2d'); fg.fillStyle = 'rgba(14,20,38,0.55)'; fg.fillRect(0, 0, WS.fog.width, WS.fog.height); }
    for (const [x, z, r] of WS.preTrail || []) revealAt(x, z, r || 130); WS.preTrail = [];
  }
  /** 💾 يحفظ الرحلة بالجهاز (مكانك، الطلبات، الأغراض، الخريطة) */
  function saveWorld() {
    if (!WS || !WD || !WD.S.hero) return;
    if (WD.S.match) return; // ⚔️ السباق ما ينحفظ (جولة وحدة)
    try { payCoins(); const sn = WD.snapshot(); if (!sn) return; sn.at = Date.now(); sn.trail = WS.trail.slice(-3000); save.ws = sn; WS.saveT = 0; persist(); } catch (e) { console.warn('save', e); }
  }
  function payCoins() { const S3 = WD.S, due = Math.max(0, S3.coinsGot - WS.paid); if (due) { save.coins += due; WS.paid += due; persist(); } return due; }
  function leaveWorld() {
    if (!WS) return;
    saveWorld(); payCoins(); Sfx.engine(null); Sfx.horn(false);
    if (WD.S.match) { WD.match.stop(); showMatchHud(false); $('mres').hidden = true; }
    if (WS.mapOpen) closeMap();
    WS.boardOpen = false; WS.shopOpen = false; $('mboard').hidden = true; $('mshop').hidden = true;
    WD.S.scope = false;
    WS = null; J.id = null; CAMD.id = null; uparts.length = 0;
    $('jumpBtn').hidden = true; $('posBtns').hidden = true; $('jumpBtn').classList.remove('on'); $('actBtn').hidden = true; $('skip').hidden = true; $('dlg').hidden = true;
    $('vbar').hidden = true; $('g3d').hidden = true; $('vign').hidden = true; $('app').classList.remove('v3d');
  }
  function mtJump() { if (WS && state === 'world') WS.jumpBuf = 0.18; }
  function mtAction() {
    if (!WS || state !== 'world') return;
    const S3 = WD.S, id = S3.scope ? 'scope' : WS.act;
    if (!id) return;
    Sfx.click();
    switch (id) {
      case 'tea': {
        const heal = S3.hero.hp < S3.hero.maxHp; WD.interact('tea'); Sfx.pour(); WS.tea = (WS.tea || 0) + 1;
        say(WS.tea === 1 ? 'هلا بالبطل! ☕ تفضّل استكان شاي مهيّل… حار ويرد الروح بعد هالطلعة 😄' : pick(['ثاني استكان؟ 😄 تدلل، الشاي هنا ما يخلص ☕', 'اشرب على راحتك… بس انتبه، الهوا هنا يقلب الدنيا فجأة 💨', 'الشاي بالقمة غير طعم! ☕✨']), 5, TEA_SELLER);
        if (heal) setTimeout(() => toast('❤️ الشاي رجّعلك صحتك!', 2000), 900);
        break;
      }
      case 'chat': WD.interact('chat'); Sfx.talk(); say(pick(['شفت الوادي بالتلسكوب؟ 🔭 يكولون بيه غزال 🦌 محد كدر يلزمه!', 'إحنا كل جمعة نصعد هنا… بس الريح بالقمة ما تتأمّن 💨', 'دك الجرس 🔔 حظ حلو! وارمي عملة بالنافورة وتمنّى ✨', 'الطريق المتاهة ضيّعنا ساعة 😅 اللافتات تساعد، بس مو بكل مكان', 'الوادي يم الجبل، تنزله مشي من السهل أو… تطير 😉']), 5.5, GUESTS); break;
      case 'bell': WD.interact('bell'); Sfx.toll(); shake = 0.05; break;
      case 'scope': if (WD.interact('scope')) toast('👆 حرّك إصبعك حتى تباوع… شوف الوادي والبحر من جبل الهيبة ⛰️', 2600); Sfx.whoosh(); break;
      case 'fountain': { // 💧 عين ماء ساحة الچنار: ماي بارد يرجّع الصحة
        const F = WD.info.M.sites && WD.info.M.sites.plaza && WD.info.M.sites.plaza.fountain; Sfx.splash();
        if (F) sparkleAt(F.x, WD.info.M.plaza.y + 1.0, F.z, ['#BDE8FF', '#FFFFFF', '#7FD1FF'], 'star', 10, 0.7);
        WD.interact('tea'); toast(pick(['💧 ماي العين بارد… يرد الروح ✨', '💧 ماي جبل صافي! ❤️ رجعت صحتك', '💧 أطيب ماي بالجزيرة 😄']), 2400);
        break;
      }
      default: WD.interact(id); // 🚡 حبل، 🧗 تسلّق، 🎣 صيد، 🛒 دكان
    }
  }
  function onWorldEvent(type, a) {
    const S3 = WD.S, m = WS, h = S3.hero;
    if (type.length > 1 && type[0] === 'm' && type[1] >= 'A' && type[1] <= 'Z') { onMatchEvent(type, a); return; }
    switch (type) {
      case 'jump': if (h.mode === 'walk') Sfx.jump(save.skin); break;
      case 'pose': if (a[0] !== POSE.p) setPose(a[0]); break; // (النطة توگّفك)
      case 'palm': if (a[0] === 'top') toast('🌴 فوك النخلة: تشوف بعيد… بس إنت مكشوف', 2000); else if (a[0] === 'slip') { toast('🌴 انضربت! انزلقت من النخلة', 1600); Sfx.thud(); } break;
      case 'vault': Sfx.thud(); break;
      case 'land': Sfx.step(1); break;
      // 🚙 البكي
      case 'carDoor': Sfx.door(); break;
      case 'carStart': Sfx.carStart(); if (!save.carTips) { save.carTips = 1; persist(); toast('🕹️ الجويستك = السرعة (لفوك بنزين، لتحت فرامل وريوس) · 👆 لف الشاشة بإيدك اليمين والبكي يروح وين تباوع · 🅿️ فرامل يد', 6000); } else toast('🚙 يلا!', 900); break;
      case 'carOff': break;
      case 'carCrash': Sfx.crash(a[0]); shake = Math.max(shake, Math.min(0.5, a[0] * 0.03)); if (a[0] > 13) toast('💥 ضربة قوية!', 1300); break;
      case 'carLand': Sfx.thud(); shake = Math.max(shake, Math.min(0.4, a[0] * 0.03)); if (a[0] > 6) toast(a[0] > 9 ? '💥 نزلة قوية!' : '🦘 طيران!', 900); break;
      // 🏁 وقت لفّة السفاري
      case 'lapStart': Sfx.click(); toast(a[0] === 'reset' ? '🔁 لفّة جديدة — مرّ بالتفتيش 1، 2، 3 بالترتيب' : '🏁 بدت اللفّة! مرّ بالتفتيش 1، 2، 3 وارجع للقوس', 2200); WS.lapShow = 0; break;
      case 'lapCp': Sfx.flag(); toast(`✅ تفتيش ${a[0]}/${a[2]} · ${lapFmt(a[1])}`, 1300); break;
      case 'lapDone': { Sfx.mission(); const [tt, best, isBest] = a; toast(isBest ? `🏆 لفّة ${lapFmt(tt)} — أحسن وقت!` : `🏁 لفّة ${lapFmt(tt)} · الأحسن ${lapFmt(best)}`, 2800); WS.lapShow = 4; if (isBest) { save.safariBest = tt; persist(); } saveWorld(); break; }
      case 'lapCancel': toast('⏱️ انلغت اللفّة (طلعت من المسار)', 1400); break;
      case 'carFlip': Sfx.thud(); toast('🔄 البكي انقلب… ورجع عدل', 2000); break;
      case 'carTow': toast('🛻 سحبنا البكي للكراج', 2200); break;
      case 'carSplash': Sfx.splash(); shake = Math.max(shake, 0.2); if (!save.amphiTip) { save.amphiTip = 1; persist(); toast('🌊 البكي برمائي! يطوف ويمشي بالماي (~35 كم/س) ويطلع للشاطئ وحده', 3400); } else toast('🌊 شلپ!', 700); break;
      case 'gate': if (a[0]) { toast('🚧 بوابة القمة انفتحت — أبو جاسم ينتظر طلبك فوك 🏔️', 2800); Sfx.reward && Sfx.reward(); } else toast('🚧 بوابة القمة مسدودة: بس للي جايب طلب كامل لأبو جاسم (أو الغزال وياه) — كمّل طلبك وارجع', 3600); break;
      case 'carNo': toast('🦌 الغزال بعيد! جيبه يمّ البكي حتى يركب ويّاك', 2200); break;
      case 'gzLoad': Sfx.snort(); toast('🦌 نط الغزال لصندوق البكي! سوق على كيفك 😉', 2600); break;
      case 'gzUnload': Sfx.snort(); toast('🦌 نزل الغزال ويمشي وراك', 1600); break;
      case 'landStone': Sfx.step(1); Sfx.splash(); break;
      case 'step': Sfx.step(a[0] ? 1 : 0); if (a[1] === 'bridge' && Math.random() < 0.4) Sfx.creak(); break;
      case 'splash': Sfx.splash(); break;
      case 'coin': { Sfx.coin(); const c = a[0]; sparkleAt(c.x, c.y, c.z, ['#FFD23F', '#FFF6C4'], 'star', 7); break; }
      case 'hurt': m.hurtT = 0.5; shake = Math.max(shake, Math.min(0.35, a[0] / 120)); if (a[1] === 'crash' || a[1] === 'land') toast(`🤕 -${a[0]} ❤️`, 1200); else if (a[1] === 'fall') { Sfx.thud(); toast(a[0] >= 40 ? `😵 وكعة قوية! -${a[0]} ❤️` : `🤕 -${a[0]} ❤️`, 1500); } else Sfx.hurt(); break;
      case 'faint': Sfx.fallW(); toast('😵 غِبت عن الوعي…', 1600); m.fade = 0.01; m.fadeCol = '18,22,40'; break;
      case 'swept': Sfx.splash(); toast('💦 الساقية سحبتك!', 1800); break;
      case 'respawn': m.fade = 0.85; m.fadeCol = '18,22,40'; toast(a[1] ? `🚩 صحيت بـ «${a[0]}» وخسرت ${a[1]} 🪙` : `🚩 رجعت لـ «${a[0]}»`, 2200); break;
      case 'rest': Sfx.mission(); banner('🚩', 'نقطة استراحة', a[0], '', 2000); saveWorld(); break;
      case 'growl': Sfx.growl(); if (!m.warned.wolf) { m.warned.wolf = 1; toast('🐺 ذيب! اركض بعيد عنه', 2400); } break;
      case 'howl': Sfx.howl(); break;
      case 'grunt': Sfx.grunt(); if (!m.warned.boar) { m.warned.boar = 1; toast('🐗 خنزير بري! يهجم بخط مستقيم… تنحّى عن طريقه', 2800); } break;
      case 'bitten': shake = 0.3; toast(`${a[0] === 'wolf' ? '🐺' : '🐗'} لزمك! -${a[1]} ❤️`, 1800); break;
      case 'summit': {
        const first = a[1], tm = a[0];
        let sub = `قمة الهيبة · ${Math.round(WD.info.M.HS - WD.G.SEA)} م فوك البحر`;
        if (first) {
          if (!m.warp) {
            const rec = !save.mtBest || tm < save.mtBest;
            save.mtSummits = (save.mtSummits || 0) + 1; save.coins += 200; if (rec) save.mtBest = Math.round(tm);
            sub = `⏱️ ${fmtTime(tm)}${rec ? ' — رقم قياسي! 🏆' : ''}   +200 🪙`;
          } else sub = 'انتقال سريع 🚀';
          payCoins(); persist();
          Sfx.flag(); Music.celebrate(); shake = 0.1;
          sparkleAt(h.x, h.y + 1.5, h.z, ['#FFD23F', '#FF5D8F', '#7FD1FF', '#8DE26B'], 'star', 26, 1.4);
        }
        banner('🏔️', 'وصلت القمة!', sub, 'gold', 4200);
        setTimeout(() => { if (WS && state === 'world' && WD.S.summit && WD.S.vq.met && !WS.dlg) say('هلا بيك بالقمة يا بطل! 🏔️ تعال اشرب استكان شاي ☕ ويرد الروح بعد هالطلعة 😄', 6, TEA_SELLER); }, 2600);
        break;
      }
      case 'windStart': Sfx.wind(9); banner('💨', 'الريح هبّت!', 'كلشي ديتحرك… تمسّك!', 'danger', 3200); if (m.dlg) m.dlg.t = Math.min(m.dlg.t, 0.5); break;
      case 'lift': Sfx.gust(); Sfx.whoosh(); shake = 0.25; banner('🌪️', 'الريح شالتك!', 'رايح وين؟! 😱', '', 2600); break;
      case 'carry': Sfx.whoosh(); break;
      case 'chute': Sfx.chute(); if (WD.S.hero.skyGlide) banner('🪂', 'انفتحت المظلة!', 'لف بالإبهام اليسار 🕹️ — لقدّام أسرع، لورا أبطأ. انزل وين ما تريد', '', 3200); else banner('🪂', 'انفتحت المظلة!', 'وجّه بالإبهام اليسار 🕹️ واجمع العملات', '', 2600); break;
      case 'skyStart': break;
      case 'skyJump': toast('🪂 سقوط حر! وجّه بالإبهام، واضغط «افتح المظلة» وين ما تريد (تنفتح وحدها قريب الأرض)', 3400); break;
      case 'skyLand': { const zz = WD.G.zoneAt(WD.S.hero.x, WD.S.hero.z); banner('🪂', 'نزلت بالجزيرة!', zz && zz.name ? `📍 ${zz.name}` : 'وين ما ردت', 'gold', 3000); } break;
      case 'landChute':
        Sfx.thud(); shake = 0.15; m.landedT = m.t;
        banner('🏞️', 'وادي الغزلان', 'دوّر على الغزال 🦌 وعلى خيمة التاجر 🏕️', 'gold', 3200);
        setTimeout(() => { if (WS && state === 'world' && !WD.S.vq.caught) toast('🗺️ الخريطة فوك: أشّر بيها الأماكن اللي تلگاها', 3400); }, 3600);
        break;
      case 'snort': Sfx.snort(); break;
      case 'board': openBoard(); break;
      case 'chanStart': Sfx.click(); break;
      case 'chanStop': toast('✋ ابتعدت… التفتيش انقطع', 1400); break;
      case 'cpick': { // 📦 غرض من عقد اليوم
        const o = self.NattaWorld3D.orders.byId[a[0]], T = self.NattaWorld3D.orders.TIERS[o.tier]; Sfx.coin(); Sfx.mission();
        sparkleAt(h.x, h.y + 1.2, h.z, [T.color, '#FFF6C4', '#FFD23F'], 'star', 10 + o.tier * 6);
        if (a[4]) banner('🎆', 'عقد اليوم كامل!', 'أخذت الشعلة الذهبية: أطلقها وارجع للسما ☁️ (أو سلّم بالقمة)', 'gold', 4200);
        else if (a[1] >= a[2]) banner(o.icon, `${T.dot} كمّلت: ${o.name}`, 'شوف باقي العقد بلوحة الطلبات 📜', 'gold', 2600);
        else toast(`${o.icon} ${o.name} ${a[1]}/${a[2]} 🎒`, 1800);
        saveWorld(); break;
      }
      case 'flareFire': Sfx.whoosh(); Sfx.reward && Sfx.reward(); shake = 0.15; banner('🎆', 'أطلقت الشعلة الذهبية!', `الجزيرة العايمة جايتك (~${a[0]} ث) — اثبت واحمي نفسك`, 'gold', 3600); break;
      case 'basketDown': Sfx.whoosh(); toast('✨ الجزيرة فتحت شعاعها… دا ينزل', 2200); break;
      case 'basketLand': Sfx.thud(); banner('✨', 'الشعاع وصل الأرض!', 'وگف بيه والجزيرة تسحبك للسما ☁️', 'gold', 2600); break;
      case 'basketGone': toast('✨ الشعاع انطفى… أطلق الشعلة مرة ثانية', 2600); break;
      case 'basketUp': Sfx.gust(); Music.celebrate && Music.celebrate(); banner('⬆️', 'راجع للسما!', 'الشعاع يسحبك ✨', 'gold', 2400); break;
      case 'ropeDeny': toast('✨ الشعاع بس يسحب اللي عقده كامل', 2200); break;
      case 'contract': {
        const firstC = !(save.contracts > 0) && !save.owned.includes('explorer');
        save.coins += a[0] + (firstC ? 500 : 0); save.contracts = (save.contracts || 0) + 1; if (firstC) save.owned.push('explorer'); persist(); Sfx.reward(); Music.celebrate();
        if (firstC) setTimeout(() => { if (WS && state === 'world') banner('🎁', 'أول عقد!', '+500 🪙 فوگ فلوسه، وشخصية «المغامر» 🤠', 'gold', 3800); }, 4300);
        if (a[3] === 'sky') { banner('☁️', 'رجعت للسما!', `+${a[0].toLocaleString('en')} 🪙 — مكافأة الرجعة ×1.5`, 'gold', 4200); say('هلا بالبطل الراجع! ☁️ نزلت من السما وجبت العقد كامل ورجعت… هاي فلوسك ونص 💰'); sparkleAt(h.x, h.y + 1.7, h.z, ['#FFD23F', '#FFB703'], 'coin', 36, 1.6); }
        else { banner('💰', 'سلّمت عقد اليوم!', `+${a[0].toLocaleString('en')} 🪙 (منها ${a[2].toLocaleString('en')} مكافأة التكميل)`, 'gold', 3800);
          say('الله يبارك بيك! 📦 الست أغراض كلهن… هاي فلوسك دفعة وحدة، وباچر عندي عقد غيره 🌅');
          const mw = S3.vq.merW; sparkleAt(mw.x, h.y + 1.7, mw.z, ['#FFD23F', '#FFB703'], 'coin', 30, 1.5); }
        saveWorld(); break;
      }
      case 'pick': {
        const t = S3.tasks.find((q) => q.id === a[0]), d = t.def; Sfx.coin(); Sfx.mission();
        sparkleAt(h.x, h.y + 1.2, h.z, ['#FFD23F', '#FFF6C4', '#8DE26B'], 'star', 12);
        if (a[1] >= a[2]) banner(d.icon, `كمّلت: ${d.name}!`, 'رجّعه لأبو جاسم بساحة السماء ☁️', 'gold', 3200);
        else toast(`${d.icon} ${d.name} ${a[1]}/${a[2]} 🎒`, 1800);
        saveWorld(); break;
      }
      case 'handIn': {
        const t = S3.tasks.find((q) => q.id === a[0]), d = t.def, rw = a[1];
        save.coins += rw; save.reqs = (save.reqs || 0) + 1; persist(); Sfx.reward(); Music.celebrate();
        banner('🎁', 'سلّمت الطلب!', `${d.icon} ${d.name}   +${rw} 🪙`, 'gold', 3000);
        say({ thyme: 'الله! ريحة الزعتر البري 🌿 هذا أطيب من كل السوق… هاي حقّك', pearl: 'يا سلام! 🦪 لؤلؤ حقيقي من شاطئ اللؤلؤ… تعبك ما يروح', honey: 'عسل بري! 🍯 سلمت إيدك، والخنازير ما لزمتك؟ 😄', feather: 'ريشة صقر! 🪶 وصلت لعش الصقر بجبل الصقور؟ إنت بطل صدگ', fish: 'سمچ طازة! 🐟 الليلة عشانا سمچ مسگوف 😋' }[a[0]] + ` +${rw} 🪙`, 5.5, MERCHANT);
        const mw = S3.vq.merW; sparkleAt(mw.x, h.y + 1.7, mw.z, ['#FFD23F', '#FFB703'], 'coin', 22, 1.3);
        saveWorld(); break;
      }
      case 'zipStart': Sfx.whoosh(); Sfx.gust(); banner('🚡', a[0], 'تمسّك زين! ' + a[1], 'gold', 2600); break;
      case 'zipEnd': Sfx.thud(); shake = 0.12; toast(`🚡 وصلت! (${a[0]})`, 1800); break;
      case 'cableStart': Sfx.creak && Sfx.creak(); banner('🚡', a[0], `دقيقة بالهوا (${a[1]} ث) — مكشوف! انتبه للي تحت`, 'gold', 2600); break;
      case 'cableEnd': Sfx.thud(); toast(`🚡 وصلت ${a[0].replace('التلفريك ← ', '')}`, 1800); break;
      case 'climbStart': Sfx.whoosh(); toast(`🧗 تتسلّق ${a[0]} (${a[1]} م)…`, 2000); break;
      case 'climbEnd': Sfx.step(1); toast('🧗 فوك!', 1400); break;
      case 'needTool': toast(a[0] === 'rope' ? '🧗 تحتاج «حبل التسلّق» من دكان أبو جاسم' : '🎣 تحتاج «سنارة» من دكان أبو جاسم بالقمة', 2800); break;
      case 'fishStart': Sfx.splash(); toast('🎣 انتظر… لمن السمچة تعض', 2200); break;
      case 'fishStop': toast('🎣 تركت الصيد', 1200); break;
      case 'fish': Sfx.splash(); Sfx.coin(); toast(`🐟 صدت سمچة! (عندك ${a[0]})`, 2000); break;
      case 'shop': openShop3d(); break;
      case 'farSea': toast('🌊 بعيد كلش عن الساحل… ارجع للجزيرة', 2200); break;
      case 'tired': toast('الغزال تعب! 😮‍💨 هسه فرصتك', 2400); break;
      case 'call': say('يا هلا! 👋 آني أبو جاسم التاجر… تعال يمّي، شفت طلباتي على لوحة ساحة الفجر؟ 📜🎁', 6, MERCHANT); break;
      case 'meet':
        say((S3.boardRead ? 'هلا بيك يا بطل! 🤝 شفت لوحتي 📜؟' : 'هلا بيك يا بطل! 🤝 آني أبو جاسم التاجر.') + ' جيبلي عقد اليوم كامل وأنطيك فلوسه دفعة وحدة 💰 — وأول عقد تسلّمه إلك فوگها 500 عملة وقبعة المغامر 🤠. وزر «📜 طلباتي» يبيّنلك بأي مكان شنو خلّصت وشنو ضل.', 9, MERCHANT);
        setTimeout(() => { if (WS && state === 'world') toast('📜 اضغط «طلباتي» فوك وتتبّع أي طلب باقي 🧭', 3200); }, 9500);
        break;
      case 'catch': {
        Sfx.catchIt(); shake = 0.12;
        banner('🦌', 'لزمته!', 'رجّعه لأبو جاسم بساحة السماء ☁️', 'gold', 3000);
        const g = WD.sim.gz; sparkleAt(g.x, g.y + 1.2, g.z, ['#FF5D8F', '#FFD23F', '#FFFFFF'], 'heart', 14);
        break;
      }
      case 'deliver': {
        m.delivered = true; m.endT = 0;
        const got = payCoins();
        save.coins += 500; m.endCoins = 500 + got;
        if (!save.owned.includes('explorer')) save.owned.push('explorer');
        save.adventures = (save.adventures || 0) + 1; persist();
        Sfx.reward(); Music.celebrate();
        say('تسلم إيدك يا بطل! 🙌 هاي جائزتك: 500 عملة 💰 وقبعة المغامر 🤠. وباقي طلباتي عندي هنا (اضغط 🛒 الدكان) وعلى لوحة ساحة السماء 📜 — والسنارة والحبل والجزمة عندي بالدكان 🛒', 7, MERCHANT);
        banner('🎁', 'الجائزة!', '+500 🪙  وشخصية «المغامر» 🤠', 'gold', 3600);
        const mw = S3.vq.merW; sparkleAt(mw.x, h.y + 1.7, mw.z, ['#FFD23F', '#FFB703'], 'coin', 34, 1.5);
        break;
      }
    }
  }
  function revealAt(x, z, radM) {
    const mp = WS.map, g = WS.fog.getContext('2d'), Wd = WS.fog.width, Hh = WS.fog.height, ppm = Wd / (mp.z1 - mp.z0);
    const u = ((z - mp.z0) / (mp.z1 - mp.z0)) * Wd, vv = ((mp.x1 - x) / (mp.x1 - mp.x0)) * Hh, rad = radM * ppm;
    g.save(); g.globalCompositeOperation = 'destination-out';
    const gr = g.createRadialGradient(u, vv, rad * 0.45, u, vv, rad); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(u, vv, rad, 0, TAU); g.fill(); g.restore();
  }
  function revealFog() {
    const h = WD.S.hero;
    if (WS.lastReveal && Math.hypot(h.x - WS.lastReveal[0], h.z - WS.lastReveal[1]) < 10) return;
    WS.lastReveal = [h.x, h.z]; WS.revealed++;
    const r = 130 + Math.max(0, h.y - WD.G.SEA - 60) * 0.6; // من فوك تشوف أبعد
    { const lt = WS.trail[WS.trail.length - 1]; if (!lt || Math.hypot(h.x - lt[0], h.z - lt[1]) > 30) WS.trail.push([Math.round(h.x), Math.round(h.z), Math.round(r)]); }
    if (!WS.map) { WS.preTrail.push([h.x, h.z]); return; }
    revealAt(h.x, h.z, r);
  }
  /** 🏷️ دخلت منطقة: اسمها يطلع، وأول مرة تنحسب «منطقة جديدة» */
  function onZone(zz) {
    if (!zz || zz.id === 'wild' || zz.id === 'coast' || zz.id === 'sea') return;
    save.zones = save.zones || [];
    const total = WD.G.I.zones.length, now = WS.t;
    if (zz.river) { if (!WS.zoneSeen[zz.id] || now - WS.zoneSeen[zz.id] > 60) toast(`${zz.icon} ${zz.name}`, 1800); WS.zoneSeen[zz.id] = now; return; }
    if (!save.zones.includes(zz.id)) { save.zones.push(zz.id); persist(); Sfx.mission(); banner(zz.icon, zz.name, `✨ منطقة جديدة — ${save.zones.length}/${total}`, 'gold', 3000); }
    else if (!WS.zoneSeen[zz.id] || now - WS.zoneSeen[zz.id] > 45) banner(zz.icon, zz.name, zz.sub || '', '', 2200);
    WS.zoneSeen[zz.id] = now;
  }
  function updateWorld(dt) {
    const m = WS, S3 = WD.S;
    m.t += dt; m.saveT += dt; if (m.saveT > 5 && state === 'world') saveWorld();
    if (m.fade > 0 && !(S3.hero.mode === 'faint')) m.fade = Math.max(0, m.fade - dt * (m.fadeCol === '255,255,255' ? 1.1 : 1.6));
    else if (S3.hero.mode === 'faint') m.fade = Math.min(0.9, m.fade + dt * 1.2);
    m.hurtT = Math.max(0, m.hurtT - dt);
    if (state === 'world' && !m.mapOpen && !m.shopOpen && (!m.boardOpen || S3.match)) { // بالسباق الوقت ما يوگف (حتى لو فاتح الطلبات)
      const inp = m.boardOpen ? { jx: 0, jy: 0, mag: 0, dyaw: 0, dpitch: 0 } : valleyInput(dt);
      const n = Math.min(2, Math.max(1, Math.ceil(dt / (1 / 60) - 0.01))), hs = dt / n; // (لمن الجهاز بطيء: خطوتين بالكثير، حتى ما يدخل بدوّامة: أبطأ ← خطوات أكثر ← أبطأ)
      for (let i = 0; i < n; i++) {
        inp.jump = m.jumpBuf > 0;
        const ev = WD.step(hs, inp); inp.dyaw = 0; inp.dpitch = 0;
        m.jumpBuf = Math.max(0, m.jumpBuf - hs);
        for (const e of ev) { if (e === 'jump') m.jumpBuf = 0; if (Array.isArray(e)) onWorldEvent(e[0], e.slice(1)); else onWorldEvent(e, []); }
        if (!WS) return;
      }
    }
    if (!m.map && !WD.view.hiLeft && m.t > 2) makeMap(); // الخريطة تنبني لمن تخلص الأرض القريبة
    m.zoneT = (m.zoneT || 0) - dt;
    if (m.zoneT <= 0 && S3.hero.mode === 'walk' && state === 'world') { m.zoneT = 0.5; const zz = WD.G.zoneAt(S3.hero.x, S3.hero.z); if (zz.id !== m.zone) { m.zone = zz.id; if (m.t > 4) onZone(zz); } }
    // زر الفعالية والنطة والتخطّي
    const it = state === 'world' ? WD.nearInteract() : null;
    m.act = it ? it.id : null;
    const label = S3.scope ? '🔭 طلّع من التلسكوب' : it ? it.label : '';
    const ab = $('actBtn');
    if (state === 'world' && label) { if (ab.hidden || ab.textContent !== label) { ab.textContent = label; ab.hidden = false; const p = HUD.pos.act || { x: cssW / 2, s: 1 }, hw = (ab.offsetWidth * p.s) / 2; ab.style.left = clamp(p.x, hw + 8 + SA.l, cssW - hw - 8 - SA.r) + 'px'; } } else if (!ab.hidden) ab.hidden = true;
    const drv = S3.hero.mode === 'drive';
    $('jumpBtn').hidden = !(state === 'world' && !S3.scope && (S3.hero.mode === 'walk' || S3.hero.mode === 'palm' || drv) && !(S3.summit && S3.summit.phase !== 'wait'));
    { const pl = S3.hero.mode === 'palm'; if (m.jbPalm !== pl) { m.jbPalm = pl; if (!drv) $('jumpBtn').innerHTML = pl ? '<svg><use href="#i-down"/></svg>' : '<svg><use href="#i-jump"/></svg>'; } }
    $('posBtns').hidden = !(state === 'world' && !S3.scope && S3.hero.mode === 'walk' && !drv && !(S3.summit && S3.summit.phase !== 'wait'));
    if (S3.hero.mode !== 'walk' && POSE.p !== 'stand') setPose('stand');
    if (m.jbDrive !== drv) { m.jbDrive = drv; $('jumpBtn').innerHTML = drv ? '<svg><use href="#i-hand"/></svg>' : '<svg><use href="#i-jump"/></svg>'; $('jumpBtn').classList.toggle('hb', drv); $('jumpBtn').setAttribute('aria-label', drv ? 'فرامل يد' : 'نطة'); }
    $('hornBtn').hidden = !(state === 'world' && drv); $('brakeBtn').hidden = !(state === 'world' && drv);
    { // 📜 عدّاد الطلبات على الزر: كم خلّصت من كم
      const C = S3.contract, el = $('vOrdN'); let txt = '';
      if (C && C.c) { const tot = C.c.orders.length, dn = C.c.orders.filter((q) => (C.got[q.id] || 0) >= q.need).length; txt = dn + '/' + tot; el.classList.toggle('all', dn === tot); }
      if (el.textContent !== txt) el.textContent = txt;
    }
    { // 🪂 شاشة النزول (مثل ببجي): الارتفاع والسرعة وشلون تتحكم
      const hm = S3.hero.mode, falling = state === 'world' && (hm === 'skyfall' || (hm === 'glide' && S3.hero.skyGlide)), fh = $('fallHud');
      if (falling) { const h = S3.hero, v = Math.round(Math.hypot(h.vx, h.vy, h.vz) * 3.6), alt = Math.max(0, Math.round(h.agl || 0)), key = alt + '|' + v + hm;
        if (fh.hidden) fh.hidden = false;
        if (m.fallKey !== key) { m.fallKey = key; fh.innerHTML = `<b>⬇️ ${alt} م</b><b>💨 ${v} كم/س</b><small>${hm === 'skyfall' ? '🎯 باوع على المكان وادفع لقدّام · للأفق = تطير لبعيد · لتحت = غطسة · 🪂 افتح بأي وقت' : '🎯 باوع وين تريد تنزل وادفع — المظلة تلف صوبه · لتحت = أسرع'}</small>`; } }
      else if (!fh.hidden) fh.hidden = true;
    }
    // 🔊 صوت المحرك
    const car = S3.car, near = car && car.engine && (car.x - S3.hero.x) ** 2 + (car.z - S3.hero.z) ** 2 < 120 * 120;
    Sfx.engine(near && state === 'world' ? { rpm: car.rpm, thr: Math.abs(car.throttle), speed: Math.hypot(car.vx, car.vz), slip: car.slip, kind: car.kind, on: true } : null);
    const sk = state === 'world' && S3.windStory && S3.summit && S3.summit.phase === 'wait' && S3.summit.t > 3;
    if ($('skip').hidden === !!sk) $('skip').hidden = !sk;
    const obj = WD.objective(); if (m.obj !== obj) { m.obj = obj; $('vobj').textContent = obj; }
    if (WD.S.match) updateMatchHud(dt);
    m.threat = WD.threats().length;
    revealFog();
    updateDialog(dt, m);
    for (let i = uparts.length - 1; i >= 0; i--) {
      const q = uparts[i]; q.life -= dt;
      if (q.life <= 0) { uparts[i] = uparts[uparts.length - 1]; uparts.pop(); continue; }
      q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += dt * 5;
    }
    shake = Math.max(0, shake - dt);
  }

  // ================================================================ ⚔️ سباق أبو جاسم — الواجهة
  const MP = { mode: 'squad', time: 'day', weather: 'clear' }; // ☀️ نهار وصافي دائماً (منو يصعد بالشعاع يقرره اللعب نفسه)
  document.querySelectorAll('#mpick .opts').forEach((g) => g.querySelectorAll('button').forEach((b) => { b.onclick = () => { g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); MP[g.dataset.k] = b.dataset.v; Sfx.click(); }; }));
  function startMatch() {
    startWorld({ fresh: true, noSky: true, match: { mode: MP.mode, night: false, weather: 'clear', seed: window.__mseed, kit: JSON.parse(JSON.stringify(save.kit)) } });
  }
  function showMatchHud(on) { for (const id of ['mhud', 'mbtns', 'pingBar', 'cbt', 'mTeam', 'mBag', 'vBag']) $(id).hidden = !on; if (!on) { $('pingMenu').hidden = true; $('healWheel').hidden = true; $('nadeWheel').hidden = true; $('nadeX').hidden = true; $('shopSheet').hidden = true; $('invSheet').hidden = true; $('kitBtn').hidden = true; if (KS.from !== 'lobby') $('kitSheet').hidden = true; $('mBlind').style.opacity = '0'; CB.nd = null; } if (!on) { $('mbtns').classList.remove('mc'); $('actBtn').classList.remove('mc'); if (WS) WS.ads = false; } if (!on) { $('mstorm').style.opacity = 0; $('mrain').style.opacity = 0; } }
  const matchApi = () => WD && WD.S.match ? WD.match : null;
  // ================================================================ 🔫 القتال: زر الرمي (تسحب منه وتصوّب)، المنظار، التعبئة، العلاج، الأسلحة، والمؤشر والعلامات
  const CB = { t: 0, hits: [], dirs: [], snd: [], feed: [], flashT: 0, drag: null, wheelT: 0, healHold: null, key: '' };
  // 🎒 العدّة: سلاحين رئيسيين + منظار لكل سلاح + قنبلتين (النسخة القديمة كانت مصفوفة سلاحين)
  if (Array.isArray(save.kit)) save.kit = { prim: save.kit.slice(0, 2), sc: {}, nades: ['frag', 'smoke'] };
  if (!save.kit || typeof save.kit !== 'object' || !Array.isArray(save.kit.prim) || save.kit.prim.length !== 2) save.kit = { prim: ['m416', 'kar'], sc: {}, nades: ['frag', 'smoke'] };
  if (!save.kit.sc || typeof save.kit.sc !== 'object') save.kit.sc = {}; if (!Array.isArray(save.kit.nades) || save.kit.nades.length !== 2) save.kit.nades = ['frag', 'smoke'];
  if (save.assist == null) save.assist = true;
  const NW = () => self.NattaWorld3D;
  /** إعلان طويل: عنوان قصير وتحته التفاصيل (نقسم عند — أو ! أو ، أو … الأقرب للنص) */
  function splitAnn(tx) { if (tx.length <= 40) return [tx, '']; let best = -1; for (const sep of [' — ', '! ', '… ', '، ', ': ']) { let i = tx.indexOf(sep); while (i > 0) { const k = i + sep.trimEnd().length; if (k >= 10 && k <= 48 && (best < 0 || Math.abs(k - 26) < Math.abs(best - 26))) best = k; i = tx.indexOf(sep, i + 1); } } if (best < 0) return [tx, '']; const t1 = tx.slice(0, best).replace(/\s*—\s*$/, '').trim(), t2 = tx.slice(best).replace(/^\s*[—،:]\s*/, '').trim(); return [t1, t2]; }
  function pushFeed(ai, bi, wid, head) {
    const X = WD.match.X, P = X.P, G3 = NW().GUNS, a = ai >= 0 ? P[ai] : null, b = P[bi];
    const ic = wid === 'bleed' ? '🩸' : wid === 'boom' ? '💥' : wid === 'car' ? '🚗' : wid && G3[wid] ? G3[wid].icon : wid === 'hit' || wid === 'hand' || wid === 'stick' ? '👊' : '💀';
    const nm = (q) => (q.i === 0 ? 'إنت' : q.name);
    CB.feed.unshift({ t: CB.t, txt: `${a ? nm(a) + ' ' : ''}${ic}${head ? '🎯' : ''} ${nm(b)}`, cls: bi === 0 ? 'me' : ai === 0 ? 'mine' : '' }); if (CB.feed.length > 5) CB.feed.length = 5;
    $('kfeed').innerHTML = CB.feed.map((f) => `<div class="${f.cls}">${f.txt}</div>`).join('');
  }
  function fireDown(btn, e) {
    e.preventDefault(); Sfx.init(); const MA = matchApi(); if (!MA || !MA.X) return; const p = MA.X.P[0], G3 = NW().GUNS;
    if (!p.guns.some((g) => g.mag > 0 || (p.ammo[G3[g.id].ammo] || 0) > 0)) { MA.attack(); return; } // بلا رصاص: لكمة
    MA.trigger(true); btn.classList.add('on'); try { btn.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    CB.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, btn };
  }
  function fireMove(e) { const d = CB.drag; if (!d || e.pointerId !== d.id) return; CAMD.dx += (e.clientX - d.x) / S; CAMD.dy += (e.clientY - d.y) / S; d.x = e.clientX; d.y = e.clientY; if (WS) WS.usedCam = true; }
  function fireUp(btn, e) { if (CB.drag && e.pointerId === CB.drag.id) CB.drag = null; const MA = matchApi(); if (MA) MA.trigger(false); btn.classList.remove('on'); }
  for (const id of ['fireBtn', 'fireL']) { const b = $(id); b.addEventListener('pointerdown', (e) => fireDown(b, e)); b.addEventListener('pointermove', fireMove); ['pointerup', 'pointercancel'].forEach((ev) => b.addEventListener(ev, (e) => fireUp(b, e))); }
  $('adsBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); if (!WS) return; WS.ads = !WS.ads; Sfx.click(); });
  $('relBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); const MA = matchApi(); if (MA && !MA.reload()) { const s = MA.slot(), g = MA.gun(); if (s && g && s.mag >= g.mag) toast('🔸 المخزن مليان', 900); else toast('🔸 ماكو رصاص لهالسلاح', 1200); } });
  $('healBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); CB.healHold = setTimeout(() => { CB.healHold = null; openHealWheel(); }, 380); });
  ['pointerup', 'pointercancel'].forEach((ev) => $('healBtn').addEventListener(ev, (e) => { e.preventDefault(); if (CB.healHold) { clearTimeout(CB.healHold); CB.healHold = null; const MA = matchApi(); if (!MA) return; const p = MA.X.P[0];
    if (p.healing) { MA.cancelHeal(); toast('✋ وگّفت العلاج', 900); } else if (!MA.heal()) toast(Object.keys(p.heals).length ? (p.hp >= 100 ? '❤️ دمك كامل' : '💊 هالعلاج ما ينفع هسه (الضماد والإسعاف لحد 75)') : '💊 ماعندك علاج — فتّش الصناديق والأكياس', 1500); } }));
  function openHealWheel() {
    const MA = matchApi(); if (!MA) return; const p = MA.X.P[0], H = NW().HEALS, w = $('healWheel');
    w.innerHTML = Object.keys(H).map((k) => `<button data-h="${k}" ${p.heals[k] && NW().healOK(p, k) ? '' : 'disabled'}><span>${H[k].icon} ${H[k].name}</span><b>×${p.heals[k] || 0}</b></button>`).join('');
    w.hidden = false; CB.wheelT = 4; Sfx.click();
    { const r = $('healBtn').getBoundingClientRect(), ww = w.offsetWidth, wh = w.offsetHeight, left = r.left + r.width / 2 > cssW / 2 ? r.left - ww - 10 : r.right + 10; w.style.left = clamp(left, 6, cssW - ww - 6) + 'px'; w.style.top = clamp(r.top + r.height / 2 - wh / 2, 6, cssH - wh - 6) + 'px'; }
    w.querySelectorAll('button').forEach((b) => { b.onpointerdown = (e) => { e.preventDefault(); MA.heal(b.dataset.h); w.hidden = true; }; });
  }
  $('gunBar').addEventListener('pointerdown', (e) => { const el = e.target.closest('.gs'); if (!el) return; e.preventDefault(); const MA = matchApi(); if (!MA) return; const p = MA.X.P[0], k = +el.dataset.k;
    if (k === p.cur) { const ids = NW().SCOPE_IDS, cur = p.guns[k].scope, nx = ids[(ids.indexOf(cur) + 1) % ids.length]; MA.setScope(k, nx); toast(`🔭 ${NW().SCOPES[nx].name} على ${NW().GUNS[p.guns[k].id].name}`, 1000); Sfx.click(); }
    else MA.swap(k); });
  // ================================================================ 🎒 العدّة من أبو جاسم (باللوبي، ووقت الانتظار بعد الطرد)
  const GUN_UI = { m416: ['🦅', 'الصقر'], akm: ['🐺', 'الكلاشن'], ump: ['🐝', 'الزنبور'], vector: ['🦟', 'الدبّور'], s1897: ['🦬', 'الچفت'], s12k: ['🐗', 'الشوزن'], mini14: ['🦌', 'الميني'], sks: ['🐆', 'السيمينوف'], slr: ['🦁', 'الفال'], kar: ['🎯', 'البرنو'], m24: ['🦉', 'الشاهين'], pistol: ['🔫', 'الفرد'] };
  const NADE_UI = { frag: '💣', smoke: '🌫️', stun: '⚡', molo: '🔥' };
  const SC_SHORT = { '1x': 'بلا', red: 'نقطة', '2x': '2×', '4x': '4×', '6x': '6×', '8x': '8×' };
  function kitSummary() { const k = save.kit, g = (id) => (GUN_UI[id] ? GUN_UI[id].join(' ') : id); return `${g(k.prim[0])} + ${g(k.prim[1])} + 🔫 · ${k.nades.map((n) => NADE_UI[n] || '💣').join('')}`; }
  const KS = { from: 'lobby', kit: null };
  function openKit(from) {
    if (!NW()) { toast('⏳ دا يحمّل العالم… جرّب بعد ثواني', 1500); return; }
    KS.from = from; KS.kit = NW().normKit(JSON.parse(JSON.stringify(save.kit))); renderKit(); $('kitSheet').classList.toggle('lob', from === 'lobby'); $('kitWhen').textContent = from === 'out' ? 'تنط بيها الجاية' : ''; $('kitWhen').hidden = from !== 'out'; $('kitSheet').hidden = false;
  }
  function renderKit() {
    const N = NW(), K = KS.kit, G3 = N.GUNS, CL = N.CLASS_NAME, order = ['ar', 'smg', 'sg', 'dmr', 'sr'];
    const guns = N.PRIMARY.slice().sort((a, b) => order.indexOf(G3[a].cls) - order.indexOf(G3[b].cls));
    let h = `<h4>سلاحين رئيسيين <em>(الثالث يبدّل الأقدم)</em></h4><div class="kg">${guns.map((id) => { const W = G3[id], k = K.prim.indexOf(id); return `<button class="kw${k >= 0 ? ' on' : ''}" data-g="${id}">${k >= 0 ? `<u>${k + 1}</u>` : ''}<span class="ic">${W.icon}</span>${W.name}<small>${CL[W.cls]} · ${W.real}</small></button>`; }).join('')}</div>`;
    h += `<h4>المناظير <em>(لكل سلاح منظاره)</em></h4>` + [...K.prim, 'pistol'].map((id) => { const W = G3[id], ok = id === 'pistol' ? ['1x', 'red'] : N.SCOPE_IDS; return `<div class="ks"><span>${W.icon} ${W.name}</span><div class="kc">${ok.map((sc) => `<button data-s="${id}" data-v="${sc}" class="${K.sc[id] === sc ? 'on' : ''}">${SC_SHORT[sc] || N.SCOPES[sc].name}</button>`).join('')}</div></div>`; }).join('');
    h += `<h4>قنبلتين</h4>` + [0, 1].map((i) => `<div class="ks"><span>القنبلة ${i + 1}</span><div class="kc n">${N.NADE_IDS.map((n) => `<button data-n="${i}" data-v="${n}" class="${K.nades[i] === n ? 'on' : ''}"><i>${N.NADES[n].icon}</i>${N.NADES[n].name}</button>`).join('')}</div></div>`).join('');
    const am = (id) => N.CLS_AMMO[G3[id].cls];
    h += `<div class="kst">+ 🔫 الفرد دائماً، ودرع مستوى 1 وعلاج البداية · رصاصك: ${K.prim.map((id) => `${G3[id].name} ${am(id)}`).join('، ')}، الفرد ${am('pistol')} · 🐍 الأفعى و🐻 أبو صحن بالبسطات بس</div>`;
    $('kitBody').innerHTML = h;
    $('kitBody').querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { const g = b.dataset.g; if (!K.prim.includes(g)) { K.prim = [K.prim[1], g]; if (!K.sc[g]) K.sc[g] = G3[g].scope; } Sfx.click(); renderKit(); }; });
    $('kitBody').querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { K.sc[b.dataset.s] = b.dataset.v; Sfx.click(); renderKit(); }; });
    $('kitBody').querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { K.nades[+b.dataset.n] = b.dataset.v; Sfx.click(); renderKit(); }; });
  }
  function closeKit(saveIt) {
    $('kitSheet').hidden = true; if (!saveIt || !KS.kit) return; const K = KS.kit, sc = {}; for (const id of [...K.prim, 'pistol']) sc[id] = K.sc[id]; save.kit = { prim: K.prim.slice(), sc, nades: K.nades.slice() }; persist();
    if (KS.from === 'out' || KS.from === 'match') { const MA = matchApi(); const r = MA && MA.setKit(save.kit); toast(r === 'now' ? `🎒 عدّتك: ${kitSummary()}` : `🎒 تمام — تنط بالعدّة الجديدة: ${kitSummary()}`, 2200); }
    else { refreshLobby(); toast(`🎒 عدّتك: ${kitSummary()}`, 1800); }
  }
  $('kitOk').onclick = () => { Sfx.click(); closeKit(true); }; $('kitX').onclick = () => { Sfx.click(); closeKit(false); };
  $('kitBtn').onclick = () => { Sfx.click(); openKit('out'); };
  // ================================================================ 🏪 بسطة أبو جاسم (شيت تحت، واللعب ما يوگف)
  const BUY_FAIL = { cash: '💵 فلوسك ما تكفي', full: '🧺 زبيلك مليان من هالشي', have: '✋ عندك نفسه أو أحسن', teamawm: '🐍 الأفعى عند واحد من جماعتك — وحدة للفريق', cd: '🪁 الطيارة بعدها ما رجعت (مرة كل 3 دقايق للفريق)', late: '⏰ فات وقته', none: '🪂 ماكو أحد من جماعتك مطرود ينتظر', solo: '👥 بالفرق بس', team: '🎯 واحد من جماعتك هو المطلوب هسه', far: '🏪 لازم تكون يم البسطة', bad: '✋ ما ينفع هسه' };
  function openShop(i) { const MA = matchApi(); if (!MA || !MA.X) return; $('invSheet').hidden = true; const st = MA.X.stalls[i]; $('shopT').textContent = `🏪 بسطة أبو جاسم${st ? ' — ' + st.name : ''}`; renderShop(); $('shopSheet').hidden = false; Sfx.click(); }
  function renderShop() {
    const MA = matchApi(); if (!MA || !MA.X) return; const p = MA.X.P[0], c = p.cash || 0, N = NW();
    $('shopCash').textContent = `💵 ${c.toLocaleString('en')}`;
    $('shopList').innerHTML = N.SHOP.filter((q) => !(q.id === 'selfrev' && MA.X.size === 1) && !(q.id === 'buyback' && MA.X.size === 1)).map((q) => `<button class="si${c < q.price ? ' no' : ''}" data-b="${q.id}"><span class="ic">${q.icon}</span><span class="tx">${q.name}${q.note ? `<small>${q.note}</small>` : ''}<b class="pr">${q.price ? '💵 ' + q.price.toLocaleString('en') : 'ببلاش'}</b></span></button>`).join('');
    $('shopList').querySelectorAll('[data-b]').forEach((b) => { b.onclick = () => { const r = MA.buy(b.dataset.b); if (r === true) { b.classList.add('ok'); setTimeout(renderShop, 260); } else if (r === 'cash' || r === 'far') { toast(BUY_FAIL[r], 1500); Sfx.click(); } }; });
  }
  $('shopX').onclick = () => { Sfx.click(); $('shopSheet').hidden = true; };
  // ================================================================ 🎒 جنطتي: كل اللي عندك بمكان واحد (الأسلحة والرصاص والدروع والقنابل والعلاج والزبيل)
  const INV = { key: '' };
  function invKey(X, p) { return JSON.stringify([p.cur, p.guns.map((g) => g.id + ':' + g.mag + ':' + g.scope), p.ammo, p.nades, p.nadeSel, p.heals, p.helm && [p.helm.l, Math.round(p.helm.d)], p.vest && [p.vest.l, Math.round(p.vest.d)], p.bag, p.zbl, p.cash, p.selfRev, p.wanted && Math.ceil(p.wanted.until - X.t), p.tools, p.healing && p.healing.id]); }
  function openInv() { const MA = matchApi(); if (!MA || !MA.X) return; $('shopSheet').hidden = true; INV.key = ''; renderInv(); $('invSheet').hidden = false; Sfx.click(); }
  function renderInv() {
    const MA = matchApi(); if (!MA || !MA.X) return; const X = MA.X, p = X.P[0], N = NW(), G3 = N.GUNS, cap = N.ammoCap(p), O = N.orders.byId, TL = N.TOOLS; INV.key = invKey(X, p);
    $('invCash').textContent = `💵 ${(p.cash || 0).toLocaleString('en')}`;
    let h = `<h4>الأسلحة <em>دوس عليه تحمله</em></h4><div class="ig">` + p.guns.map((g, k) => { const W = G3[g.id], r = p.ammo[W.ammo] || 0; return `<button class="iw${k === p.cur ? ' on' : ''}${g.mag + r === 0 ? ' low' : ''}" data-w="${k}">${k === p.cur ? '<span class="tag">بإيدك</span>' : ''}<span class="ic">${W.icon}</span>${W.name}<small>${N.CLASS_NAME[W.cls]} · ${W.real}</small><b>${g.mag}<u>/${r}</u></b><span class="sc" data-s="${k}">🔭 ${N.SCOPES[g.scope].name}</span></button>`; }).join('') + '</div>';
    h += `<h4>الرصاص <em>لحد المخزون المليان</em></h4><div class="ir">` + Object.keys(cap).map((k) => { const n = p.ammo[k] || 0; return `<span class="ic2${n >= cap[k] ? ' full' : n === 0 ? ' no' : ''}"><i>🔸</i>${N.AMMO[k].name}<b>${n}/${cap[k]}</b></span>`; }).join('') + '</div>';
    const arm = (slot, ic, nm) => { const a = p[slot], mx = a ? N.ARMOR[slot][a.l] : 1; return `<div class="ab${a ? '' : ' x'}">${ic} ${nm} ${a ? `مستوى ${a.l}` : '— ماكو'}<div class="bar"><i style="width:${a ? Math.round(100 * clamp(a.d / mx, 0, 1)) : 0}%"></i></div></div>`; };
    h += `<h4>الدروع <em>الشريط = شگد باقي تحمّلها</em></h4><div class="ar">${arm('helm', '🪖', 'خوذة')}${arm('vest', '🦺', 'سترة')}</div>`;
    h += `<h4>القنابل <em>${N.nadeCount(p)} من ${N.limOf(p, 'nades')} (حد زبيلك)</em></h4><div class="ir">` + N.NADE_IDS.map((k) => `<button class="ic2${p.nadeSel === k && p.nades[k] ? ' on' : ''}${p.nades[k] ? '' : ' no'}" data-n="${k}"><i>${N.NADES[k].icon}</i>${N.NADES[k].name}<b>×${p.nades[k] || 0}</b></button>`).join('') + '</div>';
    h += `<h4>العلاج <em>دوس عليه تستعمله</em></h4><div class="ir">` + Object.keys(N.HEALS).map((k) => { const H = N.HEALS[k]; return `<button class="ic2${p.heals[k] ? '' : ' no'}${p.healing && p.healing.id === k ? ' on' : ''}" data-h="${k}"><i>${H.icon}</i>${H.name}<b>${p.heals[k] || 0}/${N.limOf(p, k)}</b></button>`; }).join('') + '</div>';
    const nb = Object.values(p.bag).reduce((a, b) => a + b, 0), capN = N.MT.ZBL[Math.max(0, Math.min(2, (p.zbl || 1) - 1))];
    h += `<h4>الزبيل (أغراض العقد) <em>${nb} من ${capN}</em></h4><div class="ir">` + (nb ? Object.entries(p.bag).map(([k, n]) => `<span class="ic2"><i>${O[k].icon}</i>${O[k].name}<b>×${n}</b></span>`).join('') : '<span class="kst">فاضي — اجمع أغراض العقد 📜</span>') + '</div>';
    const ex = []; if (p.selfRev) ex.push('<span class="ic2"><i>💉</i>إنعاش ذاتي<b>×1</b></span>'); if (p.wanted) ex.push(`<span class="ic2 on"><i>🎯</i>إنت المطلوب<b>${Math.max(0, Math.ceil(p.wanted.until - X.t))} ث</b></span>`); for (const t of p.tools || []) if (TL[t]) ex.push(`<span class="ic2"><i>${TL[t].icon}</i>${TL[t].name}</span>`);
    if (ex.length) h += `<h4>أشياء ثانية</h4><div class="ir">${ex.join('')}</div>`;
    $('invBody').innerHTML = h;
  }
  $('invBody').addEventListener('click', (e) => { const MA = matchApi(); if (!MA || !MA.X) return; const p = MA.X.P[0], N = NW();
    const sc = e.target.closest('[data-s]'); if (sc) { const k = +sc.dataset.s, ids = N.SCOPE_IDS, nx = ids[(ids.indexOf(p.guns[k].scope) + 1) % ids.length]; MA.setScope(k, nx); Sfx.click(); renderInv(); return; }
    const w = e.target.closest('[data-w]'); if (w) { const k = +w.dataset.w; if (k !== p.cur) { MA.swap(k); Sfx.click(); } renderInv(); return; }
    const n = e.target.closest('[data-n]'); if (n) { if (!MA.nadeSel(n.dataset.n)) toast('💣 ماعندك من هالقنبلة', 1200); else Sfx.click(); renderInv(); return; }
    const hl = e.target.closest('[data-h]'); if (hl) { const id = hl.dataset.h; if (!p.heals[id]) toast(`${N.HEALS[id].icon} ماعندك ${N.HEALS[id].name}`, 1200); else if (!MA.heal(id)) toast(p.hp >= 100 && !N.HEALS[id].en ? '❤️ دمك كامل' : '💊 هالعلاج ما ينفع هسه (الضماد والإسعاف لحد 75)', 1500); else Sfx.click(); renderInv(); } });
  $('invX').onclick = () => { Sfx.click(); $('invSheet').hidden = true; };
  $('vBag').onclick = () => { if ($('invSheet').hidden) openInv(); else { $('invSheet').hidden = true; Sfx.click(); } };
  $('mBag').addEventListener('click', () => openInv());
  /** حالة القتال بالواجهة: الأزرار، الأسلحة، الدم والدرع، والتقدّم (تعبئة/علاج/إنعاش) */
  function updateCombatHud(dt) {
    const MA = matchApi(); if (!MA || !MA.X) return; const X = MA.X, p = X.P[0], S3 = WD.S, h = S3.hero, G3 = NW().GUNS, A3 = NW().AMMO;
    CB.t += dt; CB.flashT = Math.max(0, CB.flashT - dt);
    const inGame = !X.over && p.mode !== 'sky' && p.mode !== 'out' && p.mode !== 'won' && h.mode !== 'sky';
    $('cbt').hidden = !inGame; if (!inGame) { if (WS.ads) WS.ads = false; return; }
    const armed = !!S3.armed, show = (id, on) => { const el = $(id); if (el.hidden === on) el.hidden = !on; };
    if (!armed && WS.ads) WS.ads = false;
    const drv = h.mode === 'drive'; show('fireBtn', armed); show('fireL', armed && !!save.fireL); show('adsBtn', armed); show('relBtn', armed); show('healBtn', p.mode !== 'down' && !drv); show('gunBar', p.mode !== 'down' && !drv);
    $('mbtns').classList.add('mc'); $('actBtn').classList.add('mc');
    const g = p.guns[p.cur], W = G3[g.id], res = p.ammo[W.ammo] || 0;
    $('fireBtn').classList.toggle('empty', g.mag <= 0 && res <= 0); { const t = String(g.mag); if ($('fireIc').textContent !== t) $('fireIc').textContent = t; }
    $('adsBtn').classList.toggle('on', !!WS.ads); { const t = NW().SCOPES[g.scope].name; if ($('adsTxt').textContent !== t) $('adsTxt').textContent = t; }
    const key = p.guns.map((q, k) => `${q.id}${q.mag}/${p.ammo[G3[q.id].ammo] || 0}${q.scope}${k === p.cur ? '*' : ''}`).join('|');
    if (key !== CB.key) { CB.key = key; $('gunBar').innerHTML = p.guns.map((q, k) => { const w = G3[q.id], r = p.ammo[w.ammo] || 0; return `<div class="gs${k === p.cur ? ' on' : ''}${q.mag <= Math.ceil(w.mag * 0.2) ? ' low' : ''}" data-k="${k}"><span class="nm">${w.name}</span><i>${NW().SCOPES[q.scope].name}</i><b>${q.mag}<u>/${r}</u></b></div>`; }).join(''); }
    const down = p.mode === 'down', hp = down ? Math.max(0, p.bleed) : p.hp;
    $('hpFill').style.width = `${Math.max(0, Math.min(100, hp))}%`; const hb = $('hpFill').parentElement; hb.classList.toggle('low', !down && hp < 35); hb.classList.toggle('down', down);
    { const t = down ? `🩸 ${Math.ceil(p.bleed / Math.max(p.bleedRate, 0.01))} ث` : `${Math.ceil(hp)}`; if ($('hpTxt').textContent !== t) $('hpTxt').textContent = t; }
    $('enFill').style.width = `${p.en}%`;
    for (const [id, a, ic, mx] of [['armH', p.helm, 'helm', 'helm'], ['armV', p.vest, 'vest', 'vest']]) { const el = $(id), t = a ? String(a.l) : '–'; if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = `<svg><use href="#i-${ic}"/></svg>${t}`; } el.classList.toggle('x', !a); el.classList.toggle('w', !!a && a.d < NW().ARMOR[mx][a.l] * 0.3); }
    { const n = Object.values(p.heals).reduce((s, v) => s + v, 0), t = `${n}`; if ($('healN').textContent !== t) $('healN').textContent = t; $('healBtn').classList.toggle('on', !!p.healing); }
    if (CB.wheelT > 0) { CB.wheelT -= dt; if (CB.wheelT <= 0) $('healWheel').hidden = true; }
    if (CB.nwT > 0) { CB.nwT -= dt; if (CB.nwT <= 0) $('nadeWheel').hidden = true; }
    { // 💣 زر القنبلة: النوع المختار وعدده، ودائرة العدّ وانت ساحب الحلقة
      const N3 = NW().NADES, tot = NW().nadeCount(p), sel = p.nadeSel, n = p.nades[sel] || 0, ck = p.cook, ok = (p.mode === 'walk' || p.mode === 'ride') && !drv;
      show('nadeBtn', ok); const nb = $('nadeBtn'); nb.classList.toggle('none', !tot); nb.classList.toggle('cook', !!ck);
      const left = ck ? MA.cookLeft() : null, ic = ck && left >= 0 ? left.toFixed(1) : (N3[sel] || N3.frag).icon; if ($('nadeIc').textContent !== ic) $('nadeIc').textContent = ic; $('nadeIc').style.fontSize = ck && left >= 0 ? '15px' : '';
      { const t = tot ? String(n) : '0'; if ($('nadeN').textContent !== t) $('nadeN').textContent = t; }
      if (ck && N3[ck.type].fuse) nb.style.setProperty('--k', `${Math.round(clamp(1 - left / N3[ck.type].fuse, 0, 1) * 100)}%`);
      if (!ck && !$('nadeX').hidden && !CB.nd) $('nadeX').hidden = true; }
    // التقدّم: تعبئة، علاج، إنعاش، أو دا ينعشوك
    let prog = null;
    if (p.cook) { const T3 = NW().NADES[p.cook.type], left = MA.cookLeft(); prog = T3.fuse ? [1 - left / T3.fuse, `${T3.icon} الحلقة مسحوبة — ارمِ قبل لا تنفجر (${left.toFixed(1)})`] : [1, `${T3.icon} ${T3.name} بإيدك — شيل إصبعك وارمِ`]; }
    else if (p.relT > 0) prog = [1 - p.relT / W.reload, `🔄 تعبئة ${W.name}`];
    else if (p.healing) prog = [p.healing.t / p.healing.dur, `${NW().HEALS[p.healing.id].icon} ${NW().HEALS[p.healing.id].name}`];
    else if (p.reviving >= 0) prog = [p.revT / NW().BLOOD.REVIVE, `🤝 تنعش ${X.P[p.reviving].name}`];
    else if (down && X.t - (p.revByT || -9) < 0.3) { const r = X.P.find((q) => q.reviving === 0); if (r) prog = [r.revT / NW().BLOOD.REVIVE, `🤝 ${r.name} دا ينعشك`]; }
    const pe = $('cbtProg'); if (!prog) { if (!pe.hidden) pe.hidden = true; } else { if (pe.hidden) pe.hidden = false; pe.querySelector('u').style.width = `${Math.round(Math.max(0, Math.min(1, prog[0])) * 100)}%`; const pb = pe.querySelector('b'); if (pb.textContent !== prog[1]) pb.textContent = prog[1]; }
    if (CB.feed.length && CB.t - CB.feed[CB.feed.length - 1].t > 9) { CB.feed.pop(); $('kfeed').innerHTML = CB.feed.map((f) => `<div class="${f.cls}">${f.txt}</div>`).join(''); }
  }
  /** المؤشر، علامات الإصابة، اتجاه الضربة، الأصوات المرئية، والمنظار */
  function drawCombat(t) {
    const MA = matchApi(); if (!MA || !MA.X) return; const X = MA.X, p = X.P[0], S3 = WD.S, h = S3.hero, cx = LW / 2, cy = viewH / 2, G3 = NW().GUNS;
    const fov = (WD.camera.fov * Math.PI) / 180, pxA = (a) => (Math.tan(a) / Math.tan(fov / 2)) * (viewH / 2), yaw = WD.cam.yaw;
    const g = p.guns[p.cur], W = G3[g.id], sc = NW().SCOPES[g.scope];
    ctx.save();
    if (S3.armed && S3.ads && WD.view.camFP) { // 🔭 المنظار: دايرة سودة وحواليها، وخطوط التصويب، وعلامات النزول (4× و8×)
      const r = Math.min(LW, viewH) * 0.46;
      ctx.fillStyle = '#05070D'; ctx.beginPath(); ctx.rect(-4, -4, LW + 8, viewH + 8); ctx.arc(cx, cy, r, 0, TAU, true); ctx.fill();
      const gr = ctx.createRadialGradient(cx, cy, r * 0.78, cx, cy, r); gr.addColorStop(0, 'rgba(5,7,13,0)'); gr.addColorStop(1, 'rgba(5,7,13,.8)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(10,10,10,.92)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx - 9, cy); ctx.moveTo(cx + 9, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy - 9); ctx.moveTo(cx, cy + 9); ctx.lineTo(cx, cy + r); ctx.stroke();
      ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx - r * 0.55, cy); ctx.moveTo(cx + r * 0.55, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy + r * 0.55); ctx.lineTo(cx, cy + r); ctx.stroke();
      ctx.fillStyle = '#FF3030'; ctx.beginPath(); ctx.arc(cx, cy, 1.8, 0, TAU); ctx.fill();
      if (sc.marks) { ctx.font = '800 10px Readex,-apple-system,system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(10,10,10,.92)'; ctx.fillStyle = 'rgba(10,10,10,.92)'; ctx.lineWidth = 1.4;
        for (const d of [100, 200, 300, 400]) { const y = cy + pxA(Math.atan(NW().dropAt(W.v, d) / d)); if (y - cy < 3) continue; const w = 14 - d / 50; ctx.beginPath(); ctx.moveTo(cx - w, y); ctx.lineTo(cx + w, y); ctx.stroke(); ctx.fillText(String(d / 100), cx + w + 3, y); } }
      ctx.strokeStyle = 'rgba(201,161,59,.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.stroke();
      if (sc.z >= 4) { ctx.font = '900 12px Readex,-apple-system,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; // 📍 مسافة العلامة اللي أشّرها صاحبك
        for (const pg of X.pings || []) { if (X.t - pg.t > 15) continue; const q = WD.project(pg.x, (pg.y || h.y) + 1, pg.z); if (!q.vis) continue; const x = q.x * LW, y = q.y * viewH; if (Math.hypot(x - cx, y - cy) > r - 10) continue; const d = Math.round(Math.hypot(pg.x - h.x, pg.z - h.z));
          ctx.fillStyle = 'rgba(20,26,54,.75)'; rr(ctx, x - 30, y - 24, 60, 18, 8); ctx.fill(); ctx.fillStyle = '#FFE7A8'; ctx.fillText(`${pg.icon || '📍'} ${d}م`, x, y - 15); } }
    } else if (S3.armed && !S3.ads && p.mode !== 'down') { // ➕ المؤشر: يكبر ويّا التشتت (الحركة، الطلقات المتتالية)
      const mv = (h.speed || 0) > 3 ? 2.2 : (h.speed || 0) > 0.5 ? 1.4 : 1, pk = h.pose === 'crouch' ? 0.8 : h.pose === 'prone' ? 0.6 : 1, cone = W.hip * mv * pk + p.spray * W.bloom;
      const r = Math.max(6, pxA(cone)) + (CB.flashT > 0 ? 2 : 0), L = 7; ctx.strokeStyle = save.xh || '#FFFFFF'; ctx.lineWidth = 2; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 2;
      ctx.beginPath(); ctx.moveTo(cx - r - L, cy); ctx.lineTo(cx - r, cy); ctx.moveTo(cx + r, cy); ctx.lineTo(cx + r + L, cy); ctx.moveTo(cx, cy - r - L); ctx.lineTo(cx, cy - r); ctx.moveTo(cx, cy + r); ctx.lineTo(cx, cy + r + L); ctx.stroke();
      ctx.fillStyle = save.xh || '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 1.4, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    } else if (S3.armed && S3.ads) { ctx.fillStyle = sc.dot ? '#FF2A2A' : '#FFFFFF'; ctx.shadowColor = sc.dot ? 'rgba(255,0,0,.8)' : 'rgba(0,0,0,.6)'; ctx.shadowBlur = 6; ctx.beginPath(); ctx.arc(cx, cy, sc.dot ? 3 : 2.2, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
      if (!sc.dot) { ctx.strokeStyle = save.xh || '#FFFFFF'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(cx - 14, cy); ctx.lineTo(cx - 5, cy); ctx.moveTo(cx + 5, cy); ctx.lineTo(cx + 14, cy); ctx.moveTo(cx, cy + 5); ctx.lineTo(cx, cy + 14); ctx.stroke(); } }
    // ✖️ علامات الإصابة: بيضة للجسم، حمرة للراس، وكبيرة للوگعة/الطرد
    CB.hits = CB.hits.filter((q) => CB.t - q.t < (q.big ? 0.6 : 0.3));
    for (const q of CB.hits) { const k = 1 - (CB.t - q.t) / (q.big ? 0.6 : 0.3), s = q.big ? 14 : 9, o = q.big ? 6 : 4; ctx.globalAlpha = k; ctx.strokeStyle = q.kill ? '#FF3B3B' : q.big ? '#FF9A3A' : q.head ? '#FF4D4D' : q.down ? '#C8C8C8' : '#FFFFFF'; ctx.lineWidth = q.big ? 3.2 : 2.4;
      ctx.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(cx + a * o, cy + b * o); ctx.lineTo(cx + a * (o + s), cy + b * (o + s)); } ctx.stroke(); }
    ctx.globalAlpha = 1;
    // 🔴 اتجاه الضربة اللي تجيك
    CB.dirs = CB.dirs.filter((q) => CB.t - q.t < 1.4); const R0 = Math.min(LW, viewH) * 0.2;
    for (const q of CB.dirs) { const dx = q.x - h.x, dz = q.z - h.z, f = dx * Math.cos(yaw) + dz * Math.sin(yaw), rgt = -dx * Math.sin(yaw) + dz * Math.cos(yaw), a = Math.atan2(rgt, f), k = 1 - (CB.t - q.t) / 1.4;
      ctx.strokeStyle = `rgba(255,40,40,${0.85 * k})`; ctx.lineWidth = 6 + q.k * 5; ctx.beginPath(); ctx.arc(cx, cy, R0, a - Math.PI / 2 - 0.32, a - Math.PI / 2 + 0.32); ctx.stroke(); }
    // 👣💥🚗 الأصوات المرئية (ضمن 80 م): على حافة الشاشة باتجاهها
    CB.snd = CB.snd.filter((q) => CB.t - q.t < 1.3); const marks = CB.snd.map((q) => ({ x: q.x, z: q.z, ic: '💥', k: 1 - (CB.t - q.t) / 1.3 }));
    for (const q of X.P) { if (q.team === 0 || q.mode !== 'walk' || (q.speed || 0) < 3.2) continue; const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < 40 && d > 3) marks.push({ x: q.x, z: q.z, ic: '👣', k: 0.8 * (1 - d / 40) + 0.2 }); }
    for (const c of X.cars) { if (c.dead || c.linked || c.driver < 0 || Math.abs(c.v) < 2 || X.P[c.driver].team === 0) continue; const d = Math.hypot(c.x - h.x, c.z - h.z); if (d < NW().MT.HEAR) marks.push({ x: c.x, z: c.z, ic: c.kind === 'boat' ? '🚤' : '🚗', k: 1 - d / 100 }); }
    if (marks.length) { const Rx = LW * 0.44, Ry = viewH * 0.4; ctx.font = '20px Readex,-apple-system,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const m of marks.slice(0, 10)) { const dx = m.x - h.x, dz = m.z - h.z, f = dx * Math.cos(yaw) + dz * Math.sin(yaw), rgt = -dx * Math.sin(yaw) + dz * Math.cos(yaw), a = Math.atan2(rgt, f); ctx.globalAlpha = Math.max(0.25, Math.min(1, m.k)); ctx.fillText(m.ic, cx + Math.sin(a) * Rx, cy - Math.cos(a) * Ry); }
      ctx.globalAlpha = 1; }
    ctx.restore();
  }
  $('atkBtn').onpointerdown = (e) => { e.preventDefault(); const MA = matchApi(); if (MA) MA.attack(); };
  $('toolBtn').onpointerdown = (e) => { e.preventDefault(); const MA = matchApi(); if (MA && !MA.useTool()) { const p = MA.X.P[0]; if (!p.tools.length) toast('🧰 ماعندك أدوات — دوّر على الصناديق الحمرة', 1800); } };
  $('toolNext').onpointerdown = (e) => { e.preventDefault(); const MA = matchApi(); if (MA) { MA.nextTool(); Sfx.click(); } };
  // 📍 زر العلامات: نقرة = علامة ذكية وين ما يأشر المؤشر (عدو/غرض/مكان)، وضغطة طويلة = أوامر الفريق والكلام السريع
  const PING_TX = { enemy: '⚠️ علّمت عدو', item: '🎒 علّمت غرض', place: '📍 علّمت مكان', come: '📣 اتبعوني', hold: '🏰 احموا هنا', guard: '🛡️ احموني', carry: '🟡 جيبوا الأغراض إلي', flare: '🎆 طلّعوا الشعلة', cancel: '✋ لغيت الأمر', retreat: '🏃 انسحبوا!', push: '⚔️ يلا نهجم!', heal: '🩹 محتاج علاج', ammo: '🔸 محتاج رصاص', ok: '👍 زين' };
  function closePing() { $('pingMenu').hidden = true; $('pingBtn').classList.remove('on'); }
  document.querySelectorAll('#pingBar [data-ping]').forEach((b) => { b.onclick = () => { const MA = matchApi(); if (MA && MA.X) { const k = b.dataset.ping; MA.ping(k, b.dataset.aim ? MA.aimNow() : null); toast(PING_TX[k] || '📍', 1100); Sfx.click(); } closePing(); }; });
  function openPingMenu() { const mn = $('pingMenu'); mn.hidden = false; $('pingBtn').classList.add('on'); Sfx.click(); const r = $('pingBtn').getBoundingClientRect(), w = mn.offsetWidth, h = mn.offsetHeight, left = r.left + r.width / 2 < cssW / 2 ? r.right + 10 : r.left - w - 10; mn.style.left = clamp(left, 6, cssW - w - 6) + 'px'; mn.style.top = clamp(r.top + r.height / 2 - h / 2, 6, cssH - h - 6) + 'px'; clearTimeout(CB.pingT); CB.pingT = setTimeout(closePing, 6000); }
  $('pingBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); Sfx.init(); if (!$('pingMenu').hidden) { closePing(); CB.pingHold = null; return; } CB.pingHold = setTimeout(() => { CB.pingHold = null; openPingMenu(); }, 380); });
  ['pointerup', 'pointercancel'].forEach((ev) => $('pingBtn').addEventListener(ev, (e) => { e.preventDefault(); if (!CB.pingHold) return; clearTimeout(CB.pingHold); CB.pingHold = null; const MA = matchApi(); if (!MA || !MA.X) return; const k = MA.smartPing(); if (k) { toast(PING_TX[k], 1100); Sfx.click(); } }));
  // 💣 زر القنبلة: ضغطة سريعة = تختار النوع، تضغط وتمسك = تسحب الحلقة (اسحب إصبعك تصوّب، وشوف القوس) وتشيل = ترمي، وتسحبه على ✕ = ترجّع الحلقة
  function nadeNext() { const MA = matchApi(); if (!MA || !MA.X) return; const p = MA.X.P[0], ids = NW().NADE_IDS.filter((k) => p.nades[k] > 0); if (!ids.length) { toast('💣 ماعندك قنابل — بالصناديق والغنائم والبسطات', 1600); return; } const nx = ids[(ids.indexOf(p.nadeSel) + 1) % ids.length]; if (MA.nadeSel(nx)) { Sfx.click(); toast(`${NW().NADES[nx].icon} ${NW().NADES[nx].name}`, 800); } }
  function openNadeWheel() {
    const MA = matchApi(); if (!MA) return; const p = MA.X.P[0], N3 = NW().NADES, w = $('nadeWheel');
    w.innerHTML = NW().NADE_IDS.map((k) => `<button data-n="${k}" class="${p.nadeSel === k ? 'on' : ''}" ${p.nades[k] ? '' : 'disabled'}><span>${N3[k].icon} ${N3[k].name}</span><b>×${p.nades[k] || 0}</b></button>`).join('');
    w.hidden = false; CB.nwT = 4; Sfx.click();
    { const r = $('nadeBtn').getBoundingClientRect(), ww = w.offsetWidth, wh = w.offsetHeight, left = r.left + r.width / 2 > cssW / 2 ? r.left - ww - 10 : r.right + 10; w.style.left = clamp(left, 6, cssW - ww - 6) + 'px'; w.style.top = clamp(r.top + r.height / 2 - wh / 2, 6, cssH - wh - 6) + 'px'; }
    w.querySelectorAll('button').forEach((b) => { b.onpointerdown = (e) => { e.preventDefault(); MA.nadeSel(b.dataset.n); w.hidden = true; Sfx.click(); }; });
  }
  const nadeXHot = (x, y) => { const el = $('nadeX'); if (el.hidden) return false; const r = el.getBoundingClientRect(); return Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) < r.width * 0.62; };
  $('nadeBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); Sfx.init(); const MA = matchApi(); if (!MA || !MA.X) return; $('nadeWheel').hidden = true; try { $('nadeBtn').setPointerCapture(e.pointerId); } catch (er) { /* */ }
    CB.nd = { id: e.pointerId, x: e.clientX, y: e.clientY, cook: false, t: setTimeout(() => { const d = CB.nd; if (!d) return; d.t = null; const p = MA.X.P[0];
      if (!(p.nades[p.nadeSel] > 0)) { toast(NW().nadeCount(p) ? '💣 خلص هالنوع — بدّل (ضغطة سريعة)' : '💣 ماعندك قنابل — بالصناديق والغنائم والبسطات', 1600); return; }
      if (MA.nadeHold(true)) { d.cook = true; const r = $('nadeBtn').getBoundingClientRect(), x = $('nadeX'); x.hidden = false; const up = r.top > cssH * 0.45; x.style.left = clamp(r.left + r.width / 2 - 32 + (r.left > cssW / 2 ? -40 : 40), 6, cssW - 70) + 'px'; x.style.top = clamp(up ? r.top - 150 : r.bottom + 60, 6, cssH - 70) + 'px'; x.classList.remove('hot'); } }, 200) }; });
  $('nadeBtn').addEventListener('pointermove', (e) => { const d = CB.nd; if (!d || e.pointerId !== d.id || !d.cook) return; CAMD.dx += (e.clientX - d.x) / S; CAMD.dy += (e.clientY - d.y) / S; d.x = e.clientX; d.y = e.clientY; if (WS) WS.usedCam = true; $('nadeX').classList.toggle('hot', nadeXHot(e.clientX, e.clientY)); });
  ['pointerup', 'pointercancel'].forEach((ev) => $('nadeBtn').addEventListener(ev, (e) => { e.preventDefault(); const d = CB.nd; if (!d || e.pointerId !== d.id) return; CB.nd = null; const MA = matchApi();
    if (d.t) { clearTimeout(d.t); openNadeWheel(); return; }
    if (!d.cook || !MA) return; if (ev === 'pointercancel' || nadeXHot(e.clientX, e.clientY)) MA.nadeCancel(); else MA.nadeHold(false); $('nadeX').hidden = true; }));
  $('specBtn').onclick = () => { if (!WS) return; WS.spec = (WS.spec == null ? -1 : WS.spec) + 1; Sfx.click(); };
  /** 🎬 إعادة اللقطة: نسجّل الشاشة وقت اللحظات الكبيرة (السلّة، عراك الحبل، الفوز) وتگدر تشاركها */
  const CLIP = { rec: null, chunks: [], url: null, blob: null, stopT: 0 };
  function clipStart(sec) {
    try {
      if (CLIP.rec) { CLIP.stopT = Math.max(CLIP.stopT, performance.now() + sec * 1000); return; }
      const cv = $('g3d'); if (!cv.captureStream || !window.MediaRecorder) return;
      const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(cv.captureStream(30), type ? { mimeType: type, videoBitsPerSecond: 4e6 } : undefined);
      CLIP.chunks = []; rec.ondataavailable = (e) => { if (e.data && e.data.size) CLIP.chunks.push(e.data); };
      rec.onstop = () => { CLIP.blob = new Blob(CLIP.chunks, { type: rec.mimeType || 'video/webm' }); if (CLIP.url) URL.revokeObjectURL(CLIP.url); CLIP.url = URL.createObjectURL(CLIP.blob); CLIP.rec = null; $('clipBtn').hidden = false; toast('🎬 اللقطة جاهزة! اضغط «اللقطة» وشاركها', 2600); };
      rec.start(500); CLIP.rec = rec; CLIP.stopT = performance.now() + sec * 1000;
    } catch (e) { CLIP.rec = null; }
  }
  function clipTick() { if (CLIP.rec && performance.now() > CLIP.stopT) { try { CLIP.rec.stop(); } catch (e) { CLIP.rec = null; } } }
  $('clipBtn').onclick = async () => {
    if (!CLIP.blob) return; const ext = CLIP.blob.type.includes('mp4') ? 'mp4' : 'webm', file = new File([CLIP.blob], `natta-clip.${ext}`, { type: CLIP.blob.type });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'نطّة — لقطتي بسباق أبو جاسم' }); return; } } catch (e) { /* ألغى */ }
    const a = document.createElement('a'); a.href = CLIP.url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  };
  function celebrate(rank) {
    const MA = matchApi(); if (MA) MA.X.cheerUntil = MA.X.t + 14;
    banner('🏆', `${['المركز الأول', 'المركز الثاني', 'المركز الثالث'][rank - 1]}!`, 'رجعتوا للسما وسلّمتوا عقد أبو جاسم 💰', 'gold', 5200);
    Sfx.reward(); Music.celebrate && Music.celebrate(); setTimeout(() => Sfx.reward(), 600); setTimeout(() => Sfx.coin(), 1100);
    say(['هلا بالأبطال! ☁️ نزلتوا من السما ورجعتوا بالعقد كامل… أنتو الأوائل!', 'عفيه عليكم! 🏆 ثاني فريق يرجع — تعبكم ما راح', 'لحگتوا! 🥉 ثالث فريق، والأماكن خلصت — مبروك'][rank - 1], 6, 'أبو جاسم');
    WS.fireworks = 7; clipStart(10);
  }
  function onMatchEvent(type, a) {
    const S3 = WD.S, h = S3.hero, MA = WD.match, X = MA.X, P = X && X.P, me = 0;
    switch (type) {
      case 'mAnn': { const [ic, tx, kind] = a; if (kind === 'gold' || kind === 'red') { Sfx.mission(); const [t1, t2] = splitAnn(tx); banner(ic, t1, t2, kind === 'red' ? 'danger' : 'gold', 3400); } else toast(`${ic} ${tx}`, 3000); break; }
      case 'mSwing': if (a[0] === me) Sfx.whoosh(); break;
      // 🔫 القتال
      case 'mFire': { const [i, wid, x, y, z] = a; if (i === me) { Sfx.gun(wid, 0); CB.flashT = 0.06; break; } const d = Math.hypot(x - h.x, z - h.z); if (d < 340) Sfx.gun(wid, d); if (d < self.NattaWorld3D.MT.HEAR && P[i].team !== 0) CB.snd.push({ x, z, k: 'shot', t: CB.t }); break; }
      case 'mDmg': { const [ai, bi, amt, reg, kind, down, broke, ax, az] = a;
        if (ai === me && bi !== me) { CB.hits.push({ t: CB.t, head: reg === 'head', down: !!down, big: false }); Sfx.hitm(reg === 'head'); if (broke) toast(broke === 'helm' ? '🪖 كسرت خوذته!' : '🦺 كسرت سترته!', 1200); }
        if (bi === me) { WS.hurtT = Math.min(0.7, 0.18 + amt / 90); shake = Math.min(0.35, amt / 120); if (ai >= 0 && ai !== me) CB.dirs.push({ x: ax, z: az, t: CB.t, k: Math.min(1, amt / 40) }); if (amt > 2) Sfx.hurt(); if (broke) toast(broke === 'helm' ? '🪖 انكسرت خوذتك!' : '🦺 انكسرت سترتك!', 1600); }
        break; }
      case 'mDown': { const [bi, ai, wid, head] = a;
        if (bi === me) { banner('😵', 'وگعت!', 'تنزف… ازحف ورا ساتر، وصاحبك ينعشك', '', 2600); POSE.p = 'stand'; }
        else if (ai === me) { CB.hits.push({ t: CB.t, head: !!head, down: false, big: true }); toast(`💥 وگّعت ${P[bi].name}${head ? ' (راسية)' : ''}!`, 1800); Sfx.mission(); }
        else if (P[bi].team === 0) toast(`😵 ${P[bi].name} وگع! أنعشه`, 2200);
        break; }
      case 'mOut': { const [bi, ai, wid, head] = a; pushFeed(ai, bi, wid, head);
        if (ai === me && bi !== me) { CB.hits.push({ t: CB.t, head: !!head, down: false, big: true, kill: true }); toast(`💀 طردت ${P[bi].name}! +20 ⚡ طاقة`, 2000); Sfx.mission(); }
        break; }
      case 'mReload': Sfx.reload(); break;
      case 'mSwap': Sfx.click(); break;
      case 'mNoAmmo': toast('🔸 خلص رصاص هالسلاح — بدّل أو فتّش الصناديق', 1600); break;
      case 'mHealStart': toast(`${self.NattaWorld3D.HEALS[a[0]].icon} دا تتعالج… (${self.NattaWorld3D.HEALS[a[0]].t} ث)`, 1200); break;
      case 'mHealed': if (a[0] === me) { Sfx.revive(); toast(`${self.NattaWorld3D.HEALS[a[1]].icon} تمام`, 900); } break;
      case 'mReviveStart': toast(`🤝 دا تنعش ${P[a[0]].name}… لا تتحرك (6 ث)`, 1600); break;
      case 'mReviveStop': toast('✋ انقطع الإنعاش', 1000); break;
      case 'mRevived': if (a[0] === me) banner('💪', 'قمت!', `${P[a[1]].name} أنعشك — تعالج بسرعة`, 'gold', 2200); else if (a[1] === me) { toast(`🤝 أنعشت ${P[a[0]].name}!`, 1600); Sfx.revive(); } else if (P[a[0]].team === 0) toast(`💪 ${P[a[0]].name} قام`, 1400); break;
      case 'mDrag': toast(`🫳 دا تسحب ${P[a[0]].name} — وصّله لساتر وأنعشه`, 1800); break;
      case 'mLoot': toast(`🎁 ${a[0]}`, 1800); Sfx.coin(); break;
      case 'mCarFire': if (X.cars[a[0]] && (X.cars[a[0]].linked || X.cars[a[0]].pass.includes(0))) banner('🔥', 'السيارة دا تحترگ!', 'انزل بسرعة قبل لا تنفجر', '', 2200); break;
      case 'mBoom': { const d = Math.hypot(a[0] - h.x, a[2] - h.z); if (d < 400) { Sfx.boom(Math.max(0.3, 1 - d / 400)); if (d < 60) shake = Math.max(shake, 0.4 * (1 - d / 60)); } break; }
      case 'mCarBoard': toast(`🚗 ${P[a[0]].name} ركب وياك`, 1400); break;
      case 'mRide': toast('🚗 ركبت — ترمي بالمسدس والرشاشة بس، والسايق ما يرمي', 2000); break;
      case 'mUnride': break;
      case 'mWin': if (a[0] === 0) celebrate(a[1]); else { Sfx.mission(); } break;
      case 'mEnd': setTimeout(showMatchResults, 2600); break;
      case 'mFlare': Sfx.whoosh(); if (a[0] === 0) banner('🎆', 'أطلقتوا الشعلة الذهبية!', 'الجزيرة جاية — احموا الحامل', 'gold', 3200); break;
      case 'mComing': if (a[0] === 0) toast('☁️ الجزيرة العايمة جاية لشعلتكم!', 2400); break;
      case 'mBasketLand': if (a[0] === 0 || a[0] === -1) { banner('✨', 'الشعاع نزل!', 'اللي يوگف بيه لازم يكون وياهم العقد كامل', 'gold', 2600); clipStart(28); } break;
      case 'mLift': if (a[0].includes(0)) { Sfx.gust(); clipStart(20); } break;
      case 'mGrab': if (a[0] === me) { banner('✨', 'دخلت الشعاع!', 'إذا عقدكم ناقص يطيحك على 25 م', 'gold', 2200); clipStart(16); } break;
      case 'mBoard': toast('✨ دخلت الشعاع… الجزيرة تسحبك', 1600); break;
      case 'mKicked': if (a[0] === me) banner('✨', 'الشعاع طردك!', 'عقدكم ناقص… انزل بالمظلة 🪂', '', 2600); break;
      case 'mRopeFall': if (a[0] === me) banner('🪂', 'وگعت من الشعاع!', 'طاحت أغراضك تحت', '', 2400); break;
      case 'mGuarded': if (a[0] === me) toast('🛡️ حرس أبو جاسم: ممنوع الضرب يم الشعاع', 1800); break;
      case 'mGuardKick': banner('🛡️', 'حرس أبو جاسم طلّعك', 'عقدكم ناقص — ما تگدر تبقى يم الشعاع', '', 2400); break;
      case 'mGuardCar': toast('🛡️ السيارات ممنوعة يم الشعاع — نزلت', 2000); break;
      case 'mFlareCD': toast(`🎆 شعلتكم فشلت… تگدرون تطلقون وحدة ثانية بعد ${a[0]} ث`, 2200); break;
      case 'mFlareBad': toast('🎆 هنا ما يصلح للشعلة (ماي أو جرف) — روح لأرض مستوية', 2200); break;
      case 'mBeamWind': toast('🌬️ ريح الشعاع تدفعك بعيد — ما تنزل يم شعاع شغّال', 2000); break;
      case 'mBagChan': Sfx.whoosh(); break;
      case 'mDoor': { const h = WD && WD.S.hero, d = h ? Math.hypot(h.x - a[1], h.z - a[2]) : 99; if (d < 30) Sfx.creak(Math.max(0.15, 1 - d / 30)); break; } // 🚪 تسمع الصرير إذا قريب
      case 'mDoorBlocked': toast('🚪 أكو أحد بالباب', 1200); break;
      case 'mZbl': toast(`🧺 زبيل أكبر! هسه يوسع ${a[0]} قطع`, 2000); Sfx.reward(); break;
      case 'mBagFull': toast('🧺 زبيلك مليان — أعطِ قطع لزميلك أو دوّر زبيل أكبر بالدواليب', 2400); break;
      case 'mTool': { const T = self.NattaWorld3D.TOOLS[a[0]]; toast(`🧰 أخذت ${T.icon} ${T.name}`, 1800); Sfx.coin(); break; }
      case 'mLocked': toast(`🎆 الشعلات تنفتح بالدقيقة ${self.NattaWorld3D.MT.FLARES / 60} (باقي ${Math.ceil(a[0] / 60)} د)`, 2000); break;
      case 'mDockHint': toast('⛰️ الجزيرة راسية فوك القمة — اطلع ووگف بالشعاع ✨', 2200); break;
      case 'mForceJump': toast('🪂 خلص وقت القفز — انطردت!', 2000); break;
      case 'mRejump': banner('☁️', 'تگدر تنط من جديد', 'امشِ لمنصة 🪂', 'gold', 2600); break;
      case 'mGive': if (a[0] === me || a[1] === me) { Sfx.coin(); toast(a[0] === me ? `🎒 أعطيت ${a[2]} أغراض لـ ${P[a[1]].name}` : `🎒 ${P[a[0]].name} أعطاك ${a[2]} أغراض`, 2000); } break;
      case 'mChat': toast(`💬 ${P[a[0]].name}: ${a[1]}`, 2400); break;
      case 'mSpecGot': Sfx.coin(); toast('🎯 خذيته! وصّله لأقرب بسطة لأبو جاسم 🟧', 2400); break;
      case 'mEye': Sfx.mission(); break;
      case 'mPts': break;
      // 💵 الفلوس والبسطات
      case 'mCash': { const [n, why] = a, el = $('mCash'); el.classList.remove('up'); void el.offsetWidth; el.classList.add('up'); if (why !== 'loot') toast(`💵 +${n} ${{ pick: 'لگيت غرض', steal: 'سرقة', knock: 'وگّعت عدو', out: 'طردت عدو', revive: 'أنعشت صاحبك', protect: 'حميت الحامل', special: 'الطلب الخاص', wanted: 'صمدت مطلوب' }[why] || ''}`, 1300); Sfx.coin(); if (!$('shopSheet').hidden) renderShop(); break; }
      case 'mShop': openShop(a[0]); break;
      case 'mBuy': { Sfx.buy(); const q = NW().SHOP_BY[a[0]]; toast(`✅ ${q.icon} ${q.name}${a[1] ? ` (−${a[1]})` : ''}`, 1400); if (!$('shopSheet').hidden) renderShop(); break; }
      case 'mBuyFail': toast(BUY_FAIL[a[1]] || BUY_FAIL.bad, 1700); break;
      case 'mBuyback': toast(`🪂 ${P[a[0]].name} رجع للمعركة!`, 2000); break;
      case 'mKite': Sfx.reward(); break;
      case 'mWanted': if (a[0] === me) { if (a[1]) banner('🎯', 'صرت المطلوب!', 'مكانك مكشوف للكل 3 دقايق — اصمد', 'danger', 3200); else if (a[2]) banner('🎯', 'صمدت!', `+${NW().CASH.wanted} وجماعتك المطرودين رجعوا`, 'gold', 3200); } break;
      case 'mDrop': Sfx.mission(); break;
      case 'mDropLand': { const d = Math.hypot(a[1] - h.x, a[2] - h.z); if (d < 700) toast(`📦 صندوق الإمداد نزل (${Math.round(d)} م)`, 2000); break; }
      case 'mGift': if (a[1] === me) { Sfx.coin(); toast(`🎁 ${P[a[0]].name} أعطاك ${a[2]}`, 1800); } break;
      case 'mKitOn': toast(`🎒 نطيت بعدّتك الجديدة`, 1600); break;
      case 'mSelfRev': toast('💉 دا تنعش نفسك… لا تنضرب (8 ث)', 1800); break;
      case 'mSelfRevStop': toast('✋ انقطع الإنعاش الذاتي — حاول مرة ثانية', 1600); break;
      // 💣 القنابل
      case 'mCook': Sfx.pin(); break;
      case 'mCookOff': toast('✋ رجّعت الحلقة', 900); break;
      case 'mCookBoom': banner('💥', 'انفجرت بإيدك!', 'الرمانة تنفجر بعد 4.5 ث من تسحب الحلقة', '', 2200); break;
      case 'mThrow': { const [i, , x, , z] = a; if (i === me) Sfx.whoosh(); else if (Math.hypot(x - h.x, z - h.z) < 30 && P[i].team !== 0) { CB.snd.push({ x, z, k: 'nade', t: CB.t }); } break; }
      case 'mNade': { const [k, x, y, z] = a, d = Math.hypot(x - h.x, z - h.z);
        if (k === 'frag' && d < 450) { Sfx.boom(Math.max(0.25, 1 - d / 450)); if (d < 40) shake = Math.max(shake, 0.5 * (1 - d / 40)); if (d < 60 && d > 3) CB.snd.push({ x, z, k: 'boom', t: CB.t }); }
        else if (k === 'stun' && d < 200) Sfx.bang(Math.max(0.2, 1 - d / 200)); else if (k === 'smoke' && d < 150) Sfx.hiss(Math.max(0.2, 1 - d / 150)); else if (k === 'molo' && d < 150) Sfx.burn(Math.max(0.2, 1 - d / 150)); break; }
      case 'mNadeSplash': if (Math.hypot(a[0] - h.x, a[2] - h.z) < 60) Sfx.splash(); break;
      case 'mBlind': { const el = $('mBlind'), dur = a[0]; el.style.transition = 'none'; el.style.opacity = '1'; void el.offsetWidth; el.style.transition = `opacity ${dur.toFixed(2)}s cubic-bezier(.7,0,.9,.6)`; requestAnimationFrame(() => { el.style.opacity = '0'; }); Sfx.ring(dur); break; }
      default: break;
    }
  }
  const pad2 = (n) => String(Math.floor(n)).padStart(2, '0');
  function updateMatchHud(dt) {
    const MA = matchApi(); if (!MA) return; const X = MA.X; if (!X) return;
    const p = X.P[0], T = X.teams[0], left = Math.max(0, Math.ceil(self.NattaWorld3D.MT.END - X.t)); // ⏱️ باقي الجولة (40 دقيقة)
    $('mTime').textContent = `${Math.floor(left / 60)}:${pad2(left % 60)}`; $('mPhase').textContent = MA.PHASE_NAME[X.phase]; $('mWins').textContent = `🏆 ${X.winners.length}/3`;
    const out = Math.hypot(p.x - X.storm.x, p.z - X.storm.z) > X.storm.r;
    $('mStorm').textContent = X.storm.r < 6000 ? (out ? '🌪️ بالعجاجة!' : `🌪️ ${Math.round(X.storm.r)}م`) : X.eye ? '👁️ عين أبو جاسم' : '';
    $('mstorm').style.opacity = out && (p.mode === 'walk' || p.mode === 'drive') ? 1 : 0;
    $('mrain').style.opacity = X.weather === 'rain' && p.mode !== 'sky' && p.mode !== 'won' ? 0.85 : 0;
    const tk = T.members.length < 2 ? '' : T.members.map((i) => { const q = X.P[i], n = Object.values(q.bag).reduce((a, b) => a + b, 0), dn = q.mode === 'down', hp = dn ? Math.max(0, q.bleed) : q.mode === 'out' ? 0 : q.hp;
      return `<div class="mm${i === 0 ? ' me' : ''}${dn ? ' dn' : ''}${q.mode === 'out' ? ' out' : ''}${q.mode === 'won' ? ' won' : ''}"><span class="dt"></span>${i === 0 ? 'إنت' : q.name}${dn ? ' · واگع' : q.mode === 'out' ? ' · مطرود' : ''}${n ? `<em>${n}</em>` : ''}<u><i style="width:${Math.round(clamp(hp, 0, 100) / 5) * 5}%"></i></u></div>`; }).join('');
    if (WS.mTeam !== tk) { WS.mTeam = tk; $('mTeam').innerHTML = tk; }
    const O = self.NattaWorld3D.orders.byId, TL = self.NattaWorld3D.TOOLS;
    const nb = Object.values(p.bag).reduce((a, b) => a + b, 0), capN = [6, 9, 12][Math.max(0, (p.zbl || 1) - 1)];
    const bag = `<svg><use href="#i-bag"/></svg><span>${nb}/${capN}${nb ? ' · ' + Object.entries(p.bag).map(([k, n]) => O[k].icon + (n > 1 ? n : '')).join(' ') : ' فاضي'}</span>`; // الزبيل: كم شايل من سعته
    if (WS.mBag !== bag) { WS.mBag = bag; $('mBag').innerHTML = bag; }
    const tid = p.tools[p.tool], tb = tid ? TL[tid].icon : '➖'; if (WS.mTool !== tb + p.tools.length) { WS.mTool = tb + p.tools.length; $('toolBtn').innerHTML = `${tb}<small>${p.tools.length ? (p.tool + 1) + '/' + p.tools.length : ''}</small>`; }
    { const st = p.tools.includes('stick'); if (WS.mAtk !== st) { WS.mAtk = st; $('atkBtn').innerHTML = st ? '<span style="font-size:24px">🪵</span>' : '<svg><use href="#i-fist"/></svg>'; } }
    const canFight = p.mode === 'walk' || p.mode === 'rope'; $('mbtns').hidden = !canFight;
    { const nt = p.tools.length; if ($('toolBtn').hidden === (nt > 0)) $('toolBtn').hidden = !(nt > 0); if ($('toolNext').hidden === (nt > 1)) $('toolNext').hidden = !(nt > 1); }
    updateCombatHud(dt);
    const spec = T.won || p.mode === 'out' || X.over; $('specBtn').hidden = !spec;
    { const t = p.mode === 'sky' && X.t < self.NattaWorld3D.MT.LOBBY ? '' : `💵 ${(p.cash || 0).toLocaleString('en')}`; if ($('mCash').textContent !== t) $('mCash').textContent = t; }
    { const k = p.mode === 'out' && !T.won && !X.over; if ($('kitBtn').hidden === k) $('kitBtn').hidden = !k; if (!k && !$('kitSheet').hidden && KS.from === 'out') $('kitSheet').hidden = true; }
    if (!$('shopSheet').hidden && (!MA.shopNear() || p.mode !== 'walk')) $('shopSheet').hidden = true;
    if (!$('invSheet').hidden && invKey(X, p) !== INV.key) renderInv(); // 🎒 تتحدّث وهي مفتوحة
    if (spec && WS.spec != null && WS.spec >= 0) { const list = X.P.filter((q) => q.bot && (q.mode === 'walk' || q.mode === 'rope' || q.mode === 'glide' || q.mode === 'drive')); const q = list.sort((a, b) => (a.team === 0 ? -1 : 0) - (b.team === 0 ? -1 : 0))[WS.spec % Math.max(1, list.length)]; if (q) { WD.S.focus = { t: 0.5, x: q.x, z: q.z, y: q.y, dist: 10 / 0.85, yaw: (WD.S.focus && WD.S.focus.yaw) || q.face + Math.PI }; if (WS.specName !== q.name) { WS.specName = q.name; toast(`👁️ تتفرّج على ${q.name}${q.team === 0 ? ' (زميلك)' : ''}`, 1600); } } }
    if (WS.fireworks > 0) { WS.fireworks -= dt; WS.fwT = (WS.fwT || 0) - dt; if (WS.fwT <= 0) { WS.fwT = 0.35; const hh = WD.S.hero, a = Math.random() * 6.28, r = 6 + Math.random() * 14; sparkleAt(hh.x + Math.cos(a) * r, hh.y + 8 + Math.random() * 10, hh.z + Math.sin(a) * r, [['#FFD23F', '#FF5A5F'], ['#4CC9F0', '#F72585'], ['#B5E48C', '#FFFFFF']][Math.floor(Math.random() * 3)], 'star', 22, 2.2); Sfx.coin(); } }
    clipTick();
    if (X.over && !WS.resShown && !WS.resPending) { WS.resPending = true; setTimeout(showMatchResults, 2600); }
  }
  function showMatchResults() {
    const MA = matchApi(); if (!WS || !MA || WS.resShown) return; const X = MA.X, R = X.result; if (!R) return; WS.resShown = true;
    const mine = R.mine, me = mine.shares.find((s) => s.i === 0), rankTxt = mine.won ? ['🥇 المركز الأول', '🥈 المركز الثاني', '🥉 المركز الثالث'][mine.won - 1] : `المركز ${mine.rank} من ${R.teams.length}`;
    $('mResIcon').textContent = mine.won ? ['🥇', '🥈', '🥉'][mine.won - 1] : mine.rank <= 6 ? '💪' : '☁️';
    $('mResRank').textContent = rankTxt;
    $('mResSub').innerHTML = `${mine.won ? `جائزة الفريق ${mine.pot.toLocaleString('en')} 🪙 — تنقسم حسب المساهمة (أرضية 10% لكل نشيط)` : 'ما رجعتوا للسما هالمرة… مكافأة مشاركة حسب جهدك'}${mine.bonus ? `<br>🎯 مكافأة الطلب الخاص +${mine.bonus}` : ''}<br>💰 حصتك: <b>${me.coins.toLocaleString('en')} 🪙</b>`;
    $('mResTbl').innerHTML = '<tr><th>اللاعب</th><th>لگى</th><th>سرق</th><th>وگّع</th><th>نقاط</th><th>🪙</th></tr>' + mine.shares.map((s) => `<tr${s.i === 0 ? ' style="color:#FFE7A8;font-weight:900"' : ''}><td>${s.i === 0 ? 'إنت' : s.name}${s.afk ? ' 💤' : ''}</td><td>${s.stats.picks}</td><td>${s.stats.steals}</td><td>${s.stats.knocks}</td><td>${Math.round(s.pts)}</td><td>${s.coins}</td></tr>`).join('') + `<tr><td colspan="6" style="opacity:.8">🏆 الفايزين: ${R.winners.length ? R.winners.map((t, k) => ['🥇', '🥈', '🥉'][k] + (t === 0 ? ' فريقك' : ' فريق ' + (t + 1))).join(' · ') : 'محد رجع للسما'}</td></tr>`;
    save.coins += me.coins; save.matches = (save.matches || 0) + 1; if (mine.won) save.matchWins = (save.matchWins || 0) + 1; save.xp = (save.xp || 0) + 150 + (mine.won ? [600, 450, 350][mine.won - 1] : 0) + Math.round((me.coins || 0) / 20); persist();
    $('mres').hidden = false; Sfx.reward();
  }
  $('mResAgain').onclick = () => { $('mres').hidden = true; startMatch(); };
  $('mResHome').onclick = () => { $('mres').hidden = true; goHome(); };

  // ---------------------------------------------------------------- 🛒 دكان أبو جاسم: أدوات تفتح طرق، وبيع السمچ
  function openShop3d() {
    if (!WS || state !== 'world') return;
    WS.shopOpen = true; J.id = null; CAMD.id = null; Sfx.click(); refreshShop3d(); $('mshop').hidden = false;
    say(pick(['هلا بيك! 🛒 شوف شنو تحتاج… كل أداة تفتحلك طريق جديد', 'تفضّل يا بطل 🤝 الحبل للجروف، الجزمة للمنحدرات، والسنارة للسمچ']), 4, MERCHANT);
  }
  function closeShop3d() { if (!WS) return; WS.shopOpen = false; $('mshop').hidden = true; }
  function refreshShop3d() {
    const tools = save.tools || {}, S3 = WD.S;
    $('mshopCoins').textContent = `عندك ${save.coins} 🪙`;
    document.querySelectorAll('#mshop [data-tool]').forEach((b) => { const own = tools[b.dataset.tool]; b.disabled = !!own || save.coins < +b.dataset.price; b.textContent = own ? '✅ عندك' : `${b.dataset.price} 🪙`; });
    const sell = $('mshopSell');
    if (S3.fish > 0) { sell.hidden = false; sell.textContent = `🐟 بيع السمچ (${S3.fish} × 30 🪙)`; sell.dataset.mode = 'sell'; }
    else sell.hidden = true;
  }
  document.querySelectorAll('#mshop [data-tool]').forEach((b) => { b.onclick = () => {
    const price = +b.dataset.price, k = b.dataset.tool; save.tools = save.tools || {};
    if (save.tools[k] || save.coins < price) return;
    save.coins -= price; save.tools[k] = true; persist(); WD.setTools(save.tools); Sfx.reward();
    toast({ rope: '🧗 حبل التسلّق صار عندك! دوّر على العلامات الحمرة بالجروف', boots: '🥾 لبست جزمة الجبل! المنحدرات صارت أسهل', rod: '🎣 السنارة عندك! روح للبحيرة أو البحر' }[k], 3000);
    refreshShop3d();
  }; });
  $('mshopSell').onclick = () => {
    const S3 = WD.S;
    { const n = S3.fish; S3.fish = 0; save.coins += n * 30; Sfx.coin(); toast(`🐟 بعت ${n} سمچات (+${n * 30} 🪙)`, 2000); }
    persist(); refreshShop3d();
  };
  $('mshopX').onclick = () => { Sfx.click(); closeShop3d(); };
  $('mshopOrders').onclick = () => { closeShop3d(); WD.interact('board'); };

  // ---------------------------------------------------------------- 📜 لوحة طلبات أبو جاسم (ساحة السماء، أو من دكانه بالقمة): تقراها وتختار شتتبع
  function openBoard() {
    if (!WS || state !== 'world') return;
    WS.boardOpen = true; J.id = null; CAMD.id = null; Sfx.click(); renderBoard(); $('mboard').hidden = false; clearTimeout(toastT); $('toast').classList.remove('show');
  }
  function closeBoard() { if (!WS) return; WS.boardOpen = false; $('mboard').hidden = true; }
  let boardTab = 'c';
  /** 📦 عقد اليوم: 6 أغراض بندرات مختلفة، تلميح بدل التأشير، والبوصلة تدلّك عالمنطقة بس */
  function renderContract() {
    const S3 = WD.S, C = S3.contract, O = self.NattaWorld3D.orders, el = $('mboardC');
    if (!C) { el.innerHTML = '<div class="chead">ماكو عقد اليوم</div>'; return; }
    const pins = ['#E63946', '#2A9D8F', '#457B9D', '#F4A261', '#8E44AD', '#E9C46A'], all = C.c.orders.every((q) => C.got[q.id] >= q.need);
    const d = String(C.day), date = `${d.slice(6)}/${d.slice(4, 6)}`;
    let h = C.match ? `<div class="chead">⚔️ عقد السباق — كل الفرق تدوّر على نفس الأغراض! الأسطوري 3 قطع بس 🟡<br>كمّلوا العقد ← 🎆 الشعلة (من الدقيقة ${self.NattaWorld3D.MT.FLARES / 60}) ← ✨ شعاع الجزيرة ← ☁️ ارجعوا للسما${C.c.message ? `<div class="msg">🗣️ ${C.c.message}</div>` : ''}</div>` : `<div class="chead">📅 عقد يوم ${date} — جيب الست أغراض <u>كلهن</u> وسلّمهن لأبو جاسم <u>دفعة وحدة</u><br>💰 <b>${C.pay.total.toLocaleString('en')}</b> 🪙 <span style="opacity:.8">(${C.pay.base.toLocaleString('en')} + مكافأة التكميل ${C.pay.bonus.toLocaleString('en')})</span>${C.c.message ? `<div class="msg">🗣️ ${C.c.message}</div>` : ''}</div>`;
    if (C.delivered) h += '<div class="cdone">✔ سلّمت عقد اليوم! باچر أبو جاسم يطلب غيره 🌅</div>';
    h += '<div class="bgrid">' + C.c.orders.map((q, i) => {
      const o = O.byId[q.id], T = O.TIERS[o.tier], n = C.got[q.id], done = n >= q.need, on = !done && S3.track === 'c:' + q.id, zn = (WD.G.I.zones.find((z) => z.id === o.zones[0]) || {}).name || '';
      const btn = done || C.delivered ? '' : `<button class="btn ${on ? '' : 'primary'} tr" data-ctrack="${q.id}">${on ? '✅ تتبعه هسه' : '🧭 المنطقة'}</button>`;
      return `<div class="note${on ? ' on' : ''}${done ? ' done' : ''}${C.c.featured === q.id ? ' feat' : ''}" style="--r:${((i * 37) % 7 - 3) * 0.6}deg;--pin:${pins[i % pins.length]};--tc:${T.color}"><span class="tier">${T.dot} ${T.name}</span>${done ? '<span class="st" style="color:#2E8C3C">✔</span>' : ''}<div class="ic">${o.icon}</div><div class="nm">${o.name}${C.c.featured === q.id ? ' ⭐' : ''}</div><div class="how">${O.HOW[o.how].label}</div><div class="zn">📍 ${zn}</div><div class="ds">«${o.hint}»</div><div class="pg"><i style="width:${Math.round((n / q.need) * 100)}%"></i></div><div class="rw">${n}/${q.need}${q.bonus > 1 ? ` · ×${q.bonus}` : ''}</div>${btn}</div>`;
    }).join('') + '</div>';
    if (all && !C.delivered) h += '<div class="cdone">📦 العقد كامل! روح لأبو جاسم بالقمة 🏔️ — بالسيارة (البوابة تنفتحلك) أو مشي</div>';
    el.innerHTML = h;
    el.querySelectorAll('[data-ctrack]').forEach((b) => { b.onclick = () => {
      const o = O.byId[b.dataset.ctrack]; WD.setTrack('c:' + o.id); Sfx.coin(); renderBoard();
      toast(`🧭 البوصلة تدلّك على منطقة ${o.icon} ${o.name} — والباقي عليك 🔎`, 2800); setTimeout(closeBoard, 350);
    }; });
  }
  function renderBoard() { renderContract(); } // (طلبات القصة انشالت: بس عقد اليوم)
  $('mboardX').onclick = () => { Sfx.click(); closeBoard(); };
  $('mboardTopX').onclick = () => { Sfx.click(); closeBoard(); };

  // ---------------------------------------------------------------- 🗺️ الخريطة: العالم كله، تنكشف بس اللي مشيت بيه، وإنت تحط العلامات
  const PIN_ICON = { camp: '🏕️', gazelle: '🦌', flag: '📍' };
  let pinTool = 'camp';
  const mapUV = (m, x, z) => [(z - m.z0) / (m.z1 - m.z0), (m.x1 - x) / (m.x1 - m.x0)];
  function openMap() {
    if (!WS || state !== 'world') return;
    if (!WS.map) makeMap();
    WS.mapOpen = true; J.id = null; CAMD.id = null;
    const h = WD.S.hero, [u, v] = mapUV(WS.map, h.x, h.z); WS.mz = WS.mz || 3; WS.mc = [u, v]; // تنفتح على مكانك، وبالأصابع تكبّر وتصغّر
    $('mapv').hidden = false; Sfx.click();
    drawFullMap();
  }
  function closeMap() { if (!WS) return; WS.mapOpen = false; $('mapv').hidden = true; }
  /** إطار الخريطة بالشاشة، والتكبير والتحريك */
  function mapFit() {
    const cv = $('mapC'), m = WS.map, r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
    const k = Math.min(cv.width / m.canvas.width, cv.height / m.canvas.height), fw = m.canvas.width * k, fh = m.canvas.height * k, fx = (cv.width - fw) / 2, fy = (cv.height - fh) / 2;
    const Z = WS.mz || 1, W = fw * Z, H = fh * Z;
    const cu = clamp(WS.mc ? WS.mc[0] : 0.5, 0.5 / Z, 1 - 0.5 / Z), cvv = clamp(WS.mc ? WS.mc[1] : 0.5, 0.5 / Z, 1 - 0.5 / Z); if (WS.mc) { WS.mc[0] = cu; WS.mc[1] = cvv; }
    return { cv, d, k, fx, fy, fw, fh, W, H, ox: fx + fw / 2 - cu * W, oy: fy + fh / 2 - cvv * H, Z };
  }
  function drawFullMap() {
    if (!WS || !WS.mapOpen) return;
    const m = WS.map, f = mapFit(), g = f.cv.getContext('2d'), p = WD.S.hero;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, f.cv.width, f.cv.height);
    g.save(); rr(g, f.fx, f.fy, f.fw, f.fh, 18 * f.d); g.clip();
    g.imageSmoothingEnabled = true; g.drawImage(m.canvas, f.ox, f.oy, f.W, f.H); g.drawImage(WS.fog, f.ox, f.oy, f.W, f.H);
    const at = (x, z) => { const [u, v] = mapUV(m, x, z); return [f.ox + u * f.W, f.oy + v * f.H]; };
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const zz of WD.G.I.zones) { // 🏷️ أسماء المناطق
      const px = zz.r / (m.x1 - m.x0) * f.W; if (px < 16 * f.d && zz.r < 600) continue;
      if (zz.id === 'shoulder' && f.Z < 4) continue;
      const [x, y] = at(zz.x, zz.z), fs = clamp(px / 9, 10 * f.d, 15 * f.d);
      g.font = `900 ${fs}px Readex,-apple-system,system-ui,sans-serif`; g.strokeStyle = 'rgba(16,24,48,.85)'; g.lineWidth = 3.2 * f.d; g.fillStyle = '#FFFFFF';
      const yy = zz.id === 'mount' ? y + 34 * f.d : y; const t = `${zz.icon} ${zz.name}`;
      g.strokeText(t, x, yy); g.fillText(t, x, yy);
    }
    for (const pin of WS.pins) { const [x, y] = at(pin.x, pin.z); g.font = `${24 * f.d}px Readex,-apple-system,system-ui,sans-serif`; g.fillText(PIN_ICON[pin.type], x, y - 10 * f.d); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + 3 * f.d, 6 * f.d, 2.5 * f.d, 0, 0, TAU); g.fill(); g.fillStyle = '#FFFFFF'; }
    for (const t of WD.S.tasks) { // 📜 الطلبات: علامة بمنطقة كل طلب، والمتتبَّع بحلقة صفرة
      if (t.done) continue; const d = t.def, tg = WD.trackTarget(), on = WD.S.track === t.id || (tg && tg.icon === d.icon), [x, y] = at(d.at.x, d.at.z);
      if (on) { g.strokeStyle = '#FFD23F'; g.lineWidth = 3 * f.d; g.beginPath(); g.arc(x, y, 17 * f.d, 0, TAU); g.stroke(); }
      g.fillStyle = 'rgba(90,55,32,.88)'; g.beginPath(); g.arc(x, y, 13 * f.d, 0, TAU); g.fill(); g.font = `${15 * f.d}px Readex,-apple-system,system-ui,sans-serif`; g.fillStyle = '#FFFFFF'; g.fillText(d.icon, x, y + 1);
    }
    { const g0 = WD.G.I.safari.gates[0], [x, y] = at(g0.x, g0.z); g.font = `${16 * f.d}px Readex,-apple-system,system-ui,sans-serif`; g.fillText('🏁', x, y - 10 * f.d); } // بداية السفاري
    { const gg = WD.G.I.garage, [x, y] = at(gg.x, gg.z); g.font = `${15 * f.d}px Readex,-apple-system,system-ui,sans-serif`; g.fillText('🔧', x, y); const c = WD.S.car; if (c && WD.S.hero.mode !== 'drive' && Math.hypot(c.x - gg.x, c.z - gg.z) > 15) { const [cx2, cy2] = at(c.x, c.z); g.fillText('🚙', cx2, cy2); } }
    for (const q of matchMapMarks()) { const [x, y] = at(q.x, q.z); if (q.dot) { g.fillStyle = q.dot; g.beginPath(); g.arc(x, y, 5 * f.d, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.2 * f.d; g.stroke(); g.fillStyle = '#FFFFFF'; } else { g.font = `${17 * f.d}px Readex,-apple-system,system-ui,sans-serif`; g.fillText(q.ic, x, y); } }
    const [px, py] = at(p.x, p.z);
    drawArrow(g, px, py, p.face, 11 * f.d, '#FFD23F');
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2 * f.d; rr(g, f.fx, f.fy, f.fw, f.fh, 18 * f.d); g.stroke();
    g.font = `900 ${13 * f.d}px Readex,-apple-system,system-ui,sans-serif`; g.fillStyle = '#FFFFFF'; g.textAlign = 'center';
    g.fillText('⬆ ش', f.cv.width / 2, f.fy + 16 * f.d);
    g.font = `${11 * f.d}px Readex,-apple-system,system-ui,sans-serif`; g.fillStyle = 'rgba(255,255,255,.8)';
    g.fillText(`🔍 ×${f.Z.toFixed(1)} — اسحب وكبّر بإصبعين`, f.cv.width / 2, f.fy + f.fh - 14 * f.d);
  }
  function drawArrow(g, x, y, face, s, col) {
    const a = Math.atan2(-Math.cos(face), Math.sin(face));
    g.save(); g.translate(x, y); g.rotate(a);
    g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.7, s * 0.65); g.lineTo(-s * 0.35, 0); g.lineTo(-s * 0.7, -s * 0.65); g.closePath();
    g.fillStyle = col; g.fill(); g.lineWidth = s * 0.22; g.strokeStyle = '#24305e'; g.stroke();
    g.restore();
  }
  function mapTap(e) {
    if (!WS || !WS.mapOpen) return;
    const f = mapFit(), r = f.cv.getBoundingClientRect(), m = WS.map;
    const cx = (e.clientX - r.left) * f.d, cy = (e.clientY - r.top) * f.d;
    if (cx < f.fx || cx > f.fx + f.fw || cy < f.fy || cy > f.fy + f.fh) return;
    const u = (cx - f.ox) / f.W, v = (cy - f.oy) / f.H;
    if (u < 0 || u > 1 || v < 0 || v > 1) return;
    const z = m.z0 + u * (m.z1 - m.z0), x = m.x1 - v * (m.x1 - m.x0);
    const near = WS.pins.findIndex((pin) => { const [pu, pv] = mapUV(m, pin.x, pin.z); return Math.hypot((pu - u) * f.W, (pv - v) * f.H) < 28 * f.d; });
    if (near >= 0 && (pinTool === 'del' || WS.pins[near].type === pinTool)) { WS.pins.splice(near, 1); Sfx.click(); }
    else if (pinTool !== 'del') {
      if (pinTool === 'camp') WS.pins = WS.pins.filter((pin) => pin.type !== 'camp');
      WS.pins.push({ type: pinTool, x, z }); Sfx.coin();
    }
    drawFullMap();
  }
  // لمس الخريطة: ضغطة = علامة، سحب = تحريك، إصبعين = تكبير/تصغير
  const mptr = new Map(); let mpMoved = false, mpPinch = 0;
  $('mapC').addEventListener('pointerdown', (e) => { e.preventDefault(); try { $('mapC').setPointerCapture(e.pointerId); } catch (er) { /* */ } mptr.set(e.pointerId, [e.clientX, e.clientY]); if (mptr.size === 1) mpMoved = false; else { const [a, b] = [...mptr.values()]; mpPinch = Math.hypot(a[0] - b[0], a[1] - b[1]); mpMoved = true; } });
  $('mapC').addEventListener('pointermove', (e) => {
    if (!WS || !WS.mapOpen || !mptr.has(e.pointerId)) return;
    const prev = mptr.get(e.pointerId), dx = e.clientX - prev[0], dy = e.clientY - prev[1]; mptr.set(e.pointerId, [e.clientX, e.clientY]);
    const f = mapFit();
    if (mptr.size >= 2) { const [a, b] = [...mptr.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (mpPinch > 0) WS.mz = clamp((WS.mz || 1) * dd / mpPinch, 1, 10); mpPinch = dd; }
    else if (Math.abs(dx) + Math.abs(dy) > 0.5) { if (!mpMoved && Math.hypot(dx, dy) < 3) return; mpMoved = true; WS.mc[0] -= (dx * f.d) / f.W; WS.mc[1] -= (dy * f.d) / f.H; }
    drawFullMap();
  });
  const mpUp = (e) => { if (!mptr.has(e.pointerId)) return; const was = mptr.size; mptr.delete(e.pointerId); if (was === 1 && !mpMoved) mapTap(e); if (mptr.size < 2) mpPinch = 0; };
  $('mapC').addEventListener('pointerup', mpUp); $('mapC').addEventListener('pointercancel', (e) => mptr.delete(e.pointerId));
  $('mapC').addEventListener('wheel', (e) => { if (!WS || !WS.mapOpen) return; e.preventDefault(); WS.mz = clamp((WS.mz || 1) * Math.exp(-e.deltaY * 0.0015), 1, 10); drawFullMap(); }, { passive: false });
  $('mapX').onclick = () => { Sfx.click(); closeMap(); };
  $('vMap').onclick = () => { if (WS && state === 'world') openMap(); };
  $('vOrders').onclick = () => { if (WS && state === 'world') { if (WS.boardOpen) closeBoard(); else { boardTab = 'c'; openBoard(); } } }; // 📜 طلباتي: شنو خلّصت، شنو ضل، وتتبّع الباقي — من أي مكان
  document.querySelectorAll('#mapv .pin').forEach((b) => { b.onclick = () => { pinTool = b.dataset.t; document.querySelectorAll('#mapv .pin').forEach((o) => o.classList.toggle('on', o === b)); Sfx.click(); }; });

  // ---------------------------------------------------------------- الرسم فوك المشهد: جويستك، بوصلة، خريطة صغيرة، صحة، تهديدات
  function drawUParts() {
    for (const q of uparts) {
      ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
      if (q.kind === 'star') star(ctx, q.x, q.y, q.r * 1.5, q.r * 0.6, q.c);
      else if (q.kind === 'heart') { ctx.fillStyle = q.c; ctx.font = `${q.r * 3.2}px Readex,-apple-system,system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♥', q.x, q.y); }
      else { ctx.save(); ctx.translate(q.x, q.y); ctx.scale(Math.abs(Math.cos(q.rot)), 1); ctx.fillStyle = '#E09B00'; ctx.beginPath(); ctx.arc(0, 0, q.r * 1.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#FFD23F'; ctx.beginPath(); ctx.arc(0, 0, q.r * 1.2, 0, TAU); ctx.fill(); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
  }
  /** 🏎️ عدّاد السرعة (كم/س) والدورة والگير */
  const lapFmt = (t) => { const m = Math.floor(t / 60), sec = t - m * 60; return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`; };
  /** ⏱️ وقت اللفّة فوك العداد: الوقت الحالي، نقطة التفتيش الجاية، وأحسن وقت */
  function drawLap(L, dt) {
    if (WS.lapShow > 0) WS.lapShow -= dt;
    if (!L || (!L.on && !(WS.lapShow > 0))) return;
    const t = L.on ? L.t : L.last || 0, cx = LW / 2, y = 138, txt = `⏱️ ${lapFmt(t)}`, sub = L.on ? `تفتيش ${Math.min(L.next, 3)}/3${L.best ? ` · 🏆 ${lapFmt(L.best)}` : ''}` : L.best === L.last ? '🏆 أحسن وقت' : `🏆 ${lapFmt(L.best)}`;
    ctx.save(); ctx.font = '900 22px Readex,-apple-system,system-ui,sans-serif'; const w = Math.max(ctx.measureText(txt).width, 120) + 34;
    ctx.fillStyle = 'rgba(14,20,38,.72)'; rr(ctx, cx - w / 2, y - 22, w, 46, 14); ctx.fill(); ctx.strokeStyle = L.on ? 'rgba(255,210,63,.85)' : 'rgba(124,242,154,.9)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, cx, y - 5);
    ctx.font = '800 11px Readex,-apple-system,system-ui,sans-serif'; ctx.fillStyle = '#FFD23F'; ctx.fillText(sub, cx, y + 13); ctx.restore();
  }
  function drawSpeedo(car) {
    const land = HUD.ori === 'land', cx = (HUD.W * 0.3) / S, cy = (HUD.H - SA.b - (land ? 84 : 78)) / S, R = 50, kmh = Math.abs(car.vf) * 3.6, a0 = Math.PI * 0.75, sweep = Math.PI * 1.5, max = 160;
    ctx.save();
    ctx.fillStyle = 'rgba(14,20,38,.62)'; ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, TAU); ctx.fill();
    ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(cx, cy, R - 4, a0, a0 + sweep); ctx.stroke();
    const k = Math.min(1, kmh / max), gr = ctx.createLinearGradient(cx - R, cy, cx + R, cy); gr.addColorStop(0, '#5EE7FF'); gr.addColorStop(0.6, '#FFD23F'); gr.addColorStop(1, '#FF4D4D');
    if (k > 0.005) { ctx.strokeStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, R - 4, a0, a0 + sweep * k); ctx.stroke(); }
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.font = '700 9px Readex,-apple-system,system-ui,sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let v = 0; v <= max; v += 10) { const a = a0 + sweep * (v / max), big = v % 40 === 0, r1 = R - 12, r2 = big ? R - 19 : R - 15; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke(); if (big && v % 40 === 0) ctx.fillText(String(v), cx + Math.cos(a) * (R - 28), cy + Math.sin(a) * (R - 28)); }
    const rk = Math.min(1, car.rpm / 8000); ctx.lineWidth = 3; ctx.strokeStyle = rk > 0.9 ? '#FF4D4D' : '#FF9A3A'; ctx.beginPath(); ctx.arc(cx, cy, R + 4, a0, a0 + sweep * rk); ctx.stroke(); // الدورة
    const na = a0 + sweep * k; ctx.strokeStyle = '#FF5A1F'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - Math.cos(na) * 6, cy - Math.sin(na) * 6); ctx.lineTo(cx + Math.cos(na) * (R - 10), cy + Math.sin(na) * (R - 10)); ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.font = '900 24px Readex,-apple-system,system-ui,sans-serif'; ctx.fillText(String(Math.round(kmh)), cx, cy + 16);
    ctx.font = '700 9px Readex,-apple-system,system-ui,sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText('كم/س', cx, cy + 33);
    const gear = car.gear || 'N', gc = gear === 'R' ? '#FF6B6B' : gear === 'D' ? '#7CF29A' : '#C9D3E8';
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, cx - 11, cy - 30, 22, 20, 6); ctx.fill(); ctx.fillStyle = gc; ctx.font = '900 14px Readex,-apple-system,system-ui,sans-serif'; ctx.fillText(gear, cx, cy - 19.5);
    if (car.hand) { ctx.fillStyle = '#FF6B6B'; ctx.font = '900 11px Readex,-apple-system,system-ui,sans-serif'; ctx.fillText('🅿️', cx + 30, cy - 20); }
    ctx.restore();
  }
  function drawJoystick(t, h = WS) {
    if (J.id !== null) {
      const dx = J.x - J.cx, dy = J.y - J.cy, l = Math.hypot(dx, dy), k = l > JOY_R ? JOY_R / l : 1, run = l > JOY_R * 0.62;
      ctx.save(); ctx.globalAlpha = clamp(+save.hudA || 1, 0.45, 1);
      ctx.fillStyle = 'rgba(10,13,18,.22)'; ctx.beginPath(); ctx.arc(J.cx, J.cy, JOY_R, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(J.cx, J.cy, JOY_R * 0.62, 0, TAU); ctx.stroke();
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 6; ctx.fillStyle = run ? 'rgba(242,184,75,.92)' : 'rgba(255,255,255,.88)'; ctx.beginPath(); ctx.arc(J.cx + dx * k, J.cy + dy * k, 19, 0, TAU); ctx.fill(); ctx.restore();
    } else if (!h.usedJ || h.t - (h.landedT || 0) < 12) {
      const a = 0.22 + 0.1 * Math.sin(t * 3), x = 74, y = viewH - 170;
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, JOY_R, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); ctx.fill(); ctx.restore();
      if (!h.usedCam) { ctx.save(); ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 3); ctx.font = '500 12px Readex,-apple-system,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 4; ctx.fillText('اسحب هنا حتى تلف الكاميرا', LW * 0.7, viewH * 0.36); ctx.restore(); }
    }
  }
  function drawCompass() {
    if (save.cmp === false) return;
    const hd = WD.heading(), cx = LW / 2, y = HUD.cmpY / S, w = HUD.cmpW / S, ppd = w / 100, p = WD.S.hero;
    ctx.save();
    { const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); g.addColorStop(0, 'rgba(10,13,18,0)'); g.addColorStop(0.2, 'rgba(10,13,18,.34)'); g.addColorStop(0.8, 'rgba(10,13,18,.34)'); g.addColorStop(1, 'rgba(10,13,18,0)'); ctx.fillStyle = g; ctx.fillRect(cx - w / 2, y - 12, w, 24); }
    ctx.beginPath(); ctx.rect(cx - w / 2, y - 20, w, 40); ctx.clip();
    const lab = { 0: 'ش', 90: 'ق', 180: 'ج', 270: 'غ' };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 3;
    for (let a = 0; a < 360; a += 5) {
      const d = ((a - hd + 540) % 360) - 180; if (Math.abs(d) > 52) continue;
      const x = cx + d * ppd, fade = 1 - Math.max(0, Math.abs(d) - 34) / 18;
      ctx.globalAlpha = Math.max(0, fade);
      if (lab[a] != null) { ctx.font = '600 12px Readex,-apple-system,system-ui,sans-serif'; ctx.fillStyle = a === 0 ? '#FFD98C' : '#FFFFFF'; ctx.fillText(lab[a], x, y); }
      else if (a % (ppd * 15 > 24 ? 15 : 45) === 0) { ctx.font = '500 8.5px Readex,-apple-system,system-ui,sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.fillText(String(a), x, y + 1); }
      else { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y - 2.5); ctx.lineTo(x, y + 2.5); ctx.stroke(); }
    }
    ctx.globalAlpha = 1; ctx.font = '13px Readex,-apple-system,system-ui,sans-serif';
    const marks = [...WS.pins.map((pin) => [pin.x, pin.z, PIN_ICON[pin.type]])];
    const tg = WD.trackTarget(); if (tg) marks.push([tg.x, tg.z, tg.icon]); // 🧭 الطلب اللي تتبعه
    { const c = WD.S.car, hh = WD.S.hero; if (c && hh.mode !== 'drive' && (c.x - hh.x) ** 2 + (c.z - hh.z) ** 2 > 30 * 30) marks.push([c.x, c.z, '🚙']); }
    if (!WD.S.boardRead && WD.S.hero.mode !== 'sky') { const M = WD.info.M; marks.push([M.x, M.z, '📜']); }
    for (const [mx, mz, ic] of marks) { const b = ((Math.atan2(mz - p.z, mx - p.x) * 180) / Math.PI + 360) % 360, d = ((b - hd + 540) % 360) - 180; if (Math.abs(d) > 50) continue; ctx.fillText(ic, cx + d * ppd, y - 14); }
    ctx.restore();
    ctx.save(); ctx.fillStyle = '#FFD98C'; ctx.beginPath(); ctx.moveTo(cx, y + 9); ctx.lineTo(cx - 4, y + 14); ctx.lineTo(cx + 4, y + 14); ctx.closePath(); ctx.fill();
    ctx.font = '600 10px Readex,-apple-system,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 3; ctx.fillText(String(Math.round(hd) % 360), cx, y + 22); ctx.restore();
  }
  /** علامات السباق عالخرائط: البسطات، صناديق الإمداد، المطلوب، أعداء الطيارة، وجماعتك */
  function matchMapMarks() {
    const MA = WD && WD.S.match ? WD.match : null, X = MA && MA.X; if (!X) return []; const out = [];
    for (const st of X.stalls || []) out.push({ x: st.x, z: st.z, ic: '🏪', edge: false });
    for (const d of X.drops || []) if (!d.open) out.push({ x: d.x, z: d.z, ic: '📦', edge: true });
    for (const m of X.marks || []) if (m.wanted && m.i !== 0) out.push({ x: m.x, z: m.z, ic: '🎯', edge: true });
    for (const k of X.kites || []) if (k.team === 0) for (const m of k.marks) out.push({ x: m.x, z: m.z, dot: '#FF3B3B', edge: false });
    for (const i of X.teams[0].members) { const q = X.P[i]; if (i === 0 || q.mode === 'out' || q.mode === 'sky' || q.mode === 'won') continue; out.push({ x: q.x, z: q.z, dot: q.mode === 'down' ? '#FF8A3D' : X.teams[0].color, edge: true }); }
    return out;
  }
  /** 🗺️ الخريطة الصغيرة: نرسم محتواها (الخريطة والضباب والعلامات) بكانفس صغير 10 مرات بالثانية بس، وكل فريم ننسخه ونرسم فوكه السهم والمخروط — الإيموجي والصور الكبيرة كل فريم چانت تثگّل */
  const MM = { cv: null, t: -9, x: 1e9, z: 0, r: 0, sz: 0 };
  function drawMinimap() {
    const m = WS.map; if (!m) return;
    const cx = MINI.x(), cy = MINI.y(), r = MINI.r, p = WD.S.hero, k = S * dpr, sz = Math.ceil((r * 2 + 6) * k);
    if (!MM.cv) MM.cv = document.createElement('canvas');
    if (MM.sz !== sz) { MM.cv.width = MM.cv.height = sz; MM.sz = sz; MM.t = -9; }
    if (time - MM.t > 0.1 || time < MM.t || MM.r !== r || Math.hypot(p.x - MM.x, p.z - MM.z) > 3) {
      MM.t = time; MM.x = p.x; MM.z = p.z; MM.r = r; const g = MM.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, sz, sz); g.setTransform(k, 0, 0, k, sz / 2, sz / 2);
      drawMiniContent(g, 0, 0, r, p, m);
    }
    const hs = sz / k / 2; ctx.drawImage(MM.cv, cx - hs, cy - hs, hs * 2, hs * 2);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
    const yaw = (WD.heading() * Math.PI) / 180, ca = Math.atan2(-Math.cos(yaw), Math.sin(yaw));
    const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, ca - 0.45, ca + 0.45); ctx.closePath(); ctx.fill();
    ctx.restore();
    drawArrow(ctx, cx, cy, p.face, 7, '#FFD98C');
    ctx.save(); ctx.globalAlpha = clamp(+save.hudA || 1, 0.5, 1);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r + 1.5, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    ctx.font = '600 10px Readex,-apple-system,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10,13,18,.75)'; ctx.beginPath(); ctx.arc(cx, cy - r, 7, 0, TAU); ctx.fill(); ctx.fillStyle = '#FFD98C'; ctx.fillText('ش', cx, cy - r + 0.5); ctx.restore();
  }
  function drawMiniContent(g, cx, cy, r, p, m) {
    const Wd = m.canvas.width, Hh = m.canvas.height;
    const ppmMap = Wd / (m.z1 - m.z0), view = 140, sc = r / view / ppmMap;
    const [u, v] = mapUV(m, p.x, p.z);
    g.save();
    g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fillStyle = 'rgba(16,20,24,.88)'; g.fill(); g.clip();
    g.translate(cx, cy); g.scale(sc, sc); g.translate(-u * Wd, -v * Hh);
    g.drawImage(m.canvas, 0, 0); g.drawImage(WS.fog, 0, 0);
    g.restore();
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.clip();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '15px Readex,-apple-system,system-ui,sans-serif';
    for (const pin of WS.pins) { let dx = (pin.z - p.z) * (r / view), dy = -(pin.x - p.x) * (r / view); const l = Math.hypot(dx, dy); if (l > r - 9) { dx *= (r - 9) / l; dy *= (r - 9) / l; } g.fillText(PIN_ICON[pin.type], cx + dx, cy + dy); }
    g.font = '13px Readex,-apple-system,system-ui,sans-serif';
    { const c = WD.S.car; if (c && WD.S.hero.mode !== 'drive' && Math.abs(c.x - p.x) < view && Math.abs(c.z - p.z) < view) { const dx = (c.z - p.z) * (r / view), dy = -(c.x - p.x) * (r / view); if (Math.hypot(dx, dy) < r - 6) g.fillText('🚙', cx + dx, cy + dy); } }
    for (const it of WD.S.items) { if (it.taken || Math.abs(it.x - p.x) > view || Math.abs(it.z - p.z) > view) continue; const dx = (it.z - p.z) * (r / view), dy = -(it.x - p.x) * (r / view); if (Math.hypot(dx, dy) < r - 6) g.fillText(WD.S.tasks.find((q) => q.id === it.task).def.icon, cx + dx, cy + dy); }
    { const tg = WD.trackTarget(); if (tg) { let dx = (tg.z - p.z) * (r / view), dy = -(tg.x - p.x) * (r / view); const l = Math.hypot(dx, dy); if (l > r - 10) { dx *= (r - 10) / l; dy *= (r - 10) / l; g.fillStyle = 'rgba(255,210,63,.9)'; g.beginPath(); g.arc(cx + dx, cy + dy, 9, 0, TAU); g.fill(); g.fillStyle = '#FFFFFF'; g.font = '12px Readex,-apple-system,system-ui,sans-serif'; g.fillText(tg.icon, cx + dx, cy + dy + 0.5); } } }
    { const mk = matchMapMarks(); if (mk.length) { g.font = '13px Readex,-apple-system,system-ui,sans-serif'; // 🏪📦🎯⚠️ علامات السباق (المهمّة تلزم الحافة إذا بعيدة)
      for (const q of mk) { let dx = (q.z - p.z) * (r / view), dy = -(q.x - p.x) * (r / view); const l = Math.hypot(dx, dy); if (l > r - 9) { if (!q.edge) continue; dx *= (r - 9) / l; dy *= (r - 9) / l; }
        if (q.dot) { g.fillStyle = q.dot; g.beginPath(); g.arc(cx + dx, cy + dy, 3.6, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.stroke(); } else g.fillText(q.ic, cx + dx, cy + dy); } } }
    g.restore();
  }
  function drawStatus() { // صحة، عملات، ارتفاع (كل شارة لحالها حتى ما تتلخبط الأرقام ويه العربي)
    const h = WD.S.hero, y = 104;
    ctx.save(); ctx.font = '900 13px Readex,-apple-system,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const chip = (txt, cx, w) => { w = w || ctx.measureText(txt).width + 22; ctx.fillStyle = 'rgba(20,28,56,.5)'; rr(ctx, cx - w / 2, y, w, 26, 13); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.fillText(txt, cx, y + 13.5); };
    // الصحة
    const hw = 96, hx = LW / 2 - 60, k = clamp(h.hp / h.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(20,28,56,.5)'; rr(ctx, hx - hw / 2, y, hw, 26, 13); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, hx - hw / 2 + 24, y + 9, hw - 32, 8, 4); ctx.fill();
    ctx.fillStyle = k > 0.5 ? '#5BD46B' : k > 0.25 ? '#FFC23D' : '#FF4D4D'; if (k > 0) { rr(ctx, hx - hw / 2 + 24, y + 9, (hw - 32) * k, 8, 4); ctx.fill(); }
    ctx.fillText(WS.hurtT > 0 && Math.sin(time * 40) > 0 ? '💔' : '❤️', hx - hw / 2 + 13, y + 13.5);
    chip(`🪙 ${WD.S.coinsGot}`, LW / 2 + 22);
    chip(`⛰️ ${Math.max(0, Math.round(h.y - WD.G.SEA))}م`, LW / 2 + 84); // الارتفاع فوك البحر
    // 🎒 الجنطة: شگد جمعت من كل طلب
    const bag = []; for (const t of WD.S.tasks) { if (t.done || t.id === 'gazelle') continue; const n = WD.have(t); if (t.id === 'fish' ? WD.S.fish > 0 : n > 0) bag.push(t.id === 'fish' ? `🐟 ${WD.S.fish}` : `${t.def.icon} ${n}/${t.def.need}`); }
    bag.forEach((txt, i) => { const w = ctx.measureText(txt).width + 22; ctx.fillStyle = 'rgba(20,28,56,.5)'; rr(ctx, 14, y + 34 + i * 30, w, 26, 13); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(txt, 14 + w / 2, y + 47.5 + i * 30); });
    ctx.restore();
  }
  function drawAltitude() { // شريط الارتفاع على اليمين: من البحر لقمة السحاب (395 م)
    const h = WD.S.hero, M = WD.info.M, SEA = WD.G.SEA, TOP = M.HS - SEA; if (WD.S.summit) return;
    const alt = clamp((h.y - SEA) / TOP, 0, 1), x = LW - 24, y0 = LAND() ? 168 : 240, y1 = LAND() ? 300 : 430, cy = (k) => y1 - (y1 - y0) * k;
    ctx.save();
    ctx.fillStyle = 'rgba(20,28,56,.42)'; rr(ctx, x - 9, y0 - 26, 18, y1 - y0 + 40, 9); ctx.fill();
    const g = ctx.createLinearGradient(0, y1, 0, y0); g.addColorStop(0, '#4FB86A'); g.addColorStop(0.6, '#9BD86B'); g.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = g; rr(ctx, x - 4, cy(alt), 8, Math.max(4, y1 - cy(alt)), 4); ctx.fill();
    for (const c of M.rest) { if (!c.flag) continue; const k = clamp((c.y - SEA) / TOP, 0, 1); ctx.fillStyle = WD.S.reached.has(c.id) ? '#FFD23F' : 'rgba(255,255,255,.55)'; ctx.fillRect(x - 8, cy(k) - 1, 16, 2.5); }
    ctx.font = '15px Readex,-apple-system,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🏔️', x, y0 - 14);
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x, cy(alt), 6.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#FF7A3D'; ctx.beginPath(); ctx.arc(x, cy(alt), 4, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawThreats(t) {
    const th = WD.threats(); if (!th.length) return;
    ctx.save();
    const a = 0.18 + 0.12 * Math.sin(t * 10), gr = ctx.createRadialGradient(LW / 2, viewH / 2, Math.min(LW, viewH) * 0.35, LW / 2, viewH / 2, Math.max(LW, viewH) * 0.75);
    gr.addColorStop(0, 'rgba(255,40,40,0)'); gr.addColorStop(1, `rgba(255,40,40,${a})`); ctx.fillStyle = gr; ctx.fillRect(0, 0, LW, viewH);
    ctx.font = '26px Readex,-apple-system,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const b of th) {
      const q = WD.project(b.x, b.y + 0.8, b.z);
      if (q.vis && q.x > 0.04 && q.x < 0.96 && q.y > 0.08 && q.y < 0.92) { if (b.state === 'notice') ctx.fillText('❗', q.x * LW, q.y * viewH - 34); continue; }
      let dx = q.x - 0.5, dy = q.y - 0.5; if (!q.vis) { dx = -dx; dy = -dy; }
      const k = Math.min(0.42 / Math.abs(dx || 1e-3), 0.42 / Math.abs(dy || 1e-3)), sx = LW * (0.5 + dx * k), sy = viewH * (0.5 + dy * k);
      ctx.fillStyle = 'rgba(200,30,30,.85)'; ctx.beginPath(); ctx.arc(sx, sy, 22, 0, TAU); ctx.fill();
      ctx.fillText(b.kind === 'wolf' ? '🐺' : '🐗', sx, sy + 1);
    }
    ctx.restore();
  }
  function drawScopeMask() {
    const r = Math.min(LW, viewH) * 0.47, cx = LW / 2, cy = viewH / 2;
    ctx.save(); ctx.fillStyle = '#05070D'; ctx.beginPath(); ctx.rect(-4, -4, LW + 8, viewH + 8); ctx.arc(cx, cy, r, 0, TAU, true); ctx.fill();
    const g = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r); g.addColorStop(0, 'rgba(5,7,13,0)'); g.addColorStop(1, 'rgba(5,7,13,.85)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - 16, cy); ctx.lineTo(cx + 16, cy); ctx.moveTo(cx, cy - 16); ctx.lineTo(cx, cy + 16); ctx.stroke();
    ctx.strokeStyle = 'rgba(201,161,59,.9)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  function renderWorld() {
    const m = WS, t = time, S3 = WD.S, h = S3.hero;
    WD.render(t, { shake, dlg: m.dlg });
    ctx.setTransform(S * dpr, 0, 0, S * dpr, 0, 0);
    ctx.clearRect(-10, -10, LW + 20, viewH + 20);
    if (PF.no2D) return;
    if (S3.scope) drawScopeMask();
    drawUParts();
    const live = state === 'world' && !S3.scope && !m.mapOpen && !m.shopOpen && !m.boardOpen && ['walk', 'glide', 'fish', 'climb', 'drive'].includes(h.mode);
    const liveM = live || (state === 'world' && S3.match && !m.mapOpen && ['down', 'ride', 'boat'].includes(h.mode));
    if (liveM) { if (h.mode === 'walk') drawThreats(t); drawCompass(); drawMinimap(); if (!S3.match) { drawStatus(); drawAltitude(); } drawJoystick(t, m); if (h.mode === 'drive') { drawSpeedo(S3.car); drawLap(S3.lap, 1 / 60); } }
    if (S3.match && state === 'world' && !m.mapOpen) drawCombat(t);
    if (m.hurtT > 0) { ctx.fillStyle = `rgba(255,30,30,${m.hurtT * 0.45})`; ctx.fillRect(-4, -4, LW + 8, viewH + 8); }
    if (m.fade > 0) { ctx.fillStyle = `rgba(${m.fadeCol},${m.fade})`; ctx.fillRect(-4, -4, LW + 8, viewH + 8); }
  }
  $('jumpBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); Sfx.init(); mtJump(); if (WS) WS.hand = true; $('jumpBtn').classList.add('on'); });
  $('crBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); Sfx.click(); setPose(POSE.p === 'crouch' ? 'stand' : 'crouch'); });
  $('prBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); Sfx.click(); setPose(POSE.p === 'prone' ? 'stand' : 'prone'); });
  for (const [id, v] of [['lnL', -1], ['lnR', 1]]) { $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); POSE.lean = v; $(id).classList.add('on'); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => $(id).addEventListener(ev, () => { if (POSE.lean === v) POSE.lean = 0; $(id).classList.remove('on'); })); } // تمسك الزر: تطلّ
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => $('jumpBtn').addEventListener(ev, () => { if (WS) WS.hand = false; $('jumpBtn').classList.remove('on'); }));
  $('brakeBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); Sfx.init(); if (WS) WS.brake = true; $('brakeBtn').classList.add('on'); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => $('brakeBtn').addEventListener(ev, () => { if (WS) WS.brake = false; $('brakeBtn').classList.remove('on'); }));
  $('hornBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); Sfx.init(); Sfx.horn(true); $('hornBtn').classList.add('on'); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => $('hornBtn').addEventListener(ev, () => { Sfx.horn(false); $('hornBtn').classList.remove('on'); }));
  $('actBtn').onclick = () => mtAction();


  // ================================================================ ☁️ اللوبي (مثل ببجي: الشخصية بالنص، والجولة يمين، والقوائم يسار)
  const LB = { on: true, lobby: null, drag: null, t: 0, sized: false };
  const WARD = [ // 👕 الخزانة: نفس هيئات الشخصية بالجولة
    { id: 'green', name: 'الكشّاف', price: 0 }, { id: 'orange', name: 'البستاني', price: 300 }, { id: 'ghost', name: 'الغيمة', price: 600 },
    { id: 'alien', name: 'الهور', price: 900 }, { id: 'ninja', name: 'الظل', price: 1400 }, { id: 'fire', name: 'الجمرة', price: 2000 },
    { id: 'king', name: 'الشيخ', price: 2800 }, { id: 'explorer', name: 'المغامر', price: 0, win: true }, { id: 'rainbow', name: 'قوس السما', price: 5000 },
  ];
  const owns = (id) => save.owned.includes(id) || id === 'green' || (id === 'explorer' && (save.matchWins || 0) > 0);
  function level() { let x = save.xp || 0, lv = 1, need = 400; while (x >= need) { x -= need; lv++; need = Math.round(need * 1.2); } return { lv, x, need }; }
  const NEWS = [
    ['☁️', 'الرجعة للسما', 'اجمع عقد أبو جاسم، أطلق الشعلة الذهبية، ووگف بشعاع الجزيرة — بس 3 فرق ترجع وتقبض'],
    ['🌿', 'حشيش طويل للكمين', 'اختبي بالحشيش الطويل على سفوح الجبل — محد يشوفك إلا من قريب'],
    ['🪂', 'نزول مثل المحترفين', 'باوع على المكان اللي تريده وادفع لقدّام: راسك يتبع نظرك — للأفق تطير لبعيد، لتحت غطسة — والدائرة الصفرة تأشّر وين دا تباوع'],
    ['🎯', 'الطلب الخاص', 'بالدقيقة 18 أبو جاسم يطلب 3 قطع قرب بسطاته: +1000 للي يسبق'],
    ['👁️', 'عين أبو جاسم', 'من الدقيقة 16 تنكشف أماكن حاملي القطع الغالية كل دقيقة ونص'],
  ];
  let newsI = 0;
  function setNews() { const [i, t, s] = NEWS[newsI % NEWS.length]; $('lbNewsI').textContent = i; $('lbNewsT').textContent = t; $('lbNewsS').textContent = s; }
  function refreshLobby() {
    $('lbCoins').textContent = (save.coins || 0).toLocaleString('en');
    $('lbWins').textContent = (save.matchWins || 0).toLocaleString('en');
    const L = level(); $('lbLv').textContent = L.lv; $('lbXp').style.width = Math.round((L.x / L.need) * 100) + '%';
    $('lbName').textContent = save.name || 'بطل السما';
    document.querySelectorAll('#lbMode button').forEach((b) => b.classList.toggle('on', b.dataset.v === MP.mode));
    document.querySelectorAll('.opts[data-k]').forEach((g) => g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === MP[g.dataset.k])));
    $('lbModeTxt').textContent = { solo: 'فردي · 100 فريق', duo: 'ثنائي · 50 فريق', squad: 'رباعي · 25 فريق' }[MP.mode];
    $('a2hs').hidden = !(isIOS && !standalone && !save.a2hs);
    $('setA2hs').hidden = !(isIOS && !standalone);
    $('setGyro').classList.toggle('on', !!save.gyro); $('setAuto').classList.toggle('on', !!save.autoFire); $('setFireL').classList.toggle('on', !!save.fireL); $('setAssist').classList.toggle('on', save.assist !== false);
    { const t = kitSummary(); if ($('lbKitSum').textContent !== t) $('lbKitSum').textContent = t; }
    $('setSnd').classList.toggle('on', !!save.sound); $('setMus').classList.toggle('on', !!(save.music && save.sound)); $('setName').value = save.name || '';
    refreshSettings();
    setNews();
  }
  function goHome() {
    if (WS) leaveWorld();
    clearTimeout(countTimer); state = 'lobby'; show('lobby');
    $('mres').hidden = true; $('dlg').hidden = true; $('count').hidden = true; $('vbar').hidden = true; $('jumpBtn').hidden = true; $('posBtns').hidden = true; $('actBtn').hidden = true;
    $('g3d').hidden = !LB.lobby; LB.on = true; LB.sized = false; refreshLobby(); resize();
    Music.setMode('home'); Music.reset();
  }
  function renderLobby(dt) {
    LB.t += dt;
    if (!LB.lobby && r3State === 'ready') { try { LB.lobby = self.NattaWorld3D.createLobby(sharedRenderer()); LB.lobby.setSkin(save.skin || 'green'); LB.sized = false; } catch (e) { console.warn('lobby', e); LB.lobby = false; } }
    if (!LB.lobby || state !== 'lobby' && state !== 'warp') return;
    if (!LB.sized) { LB.sized = true; RR.setPixelRatio(window.__r3dPR || Math.min(window.devicePixelRatio || 1, 1.75)); RR.setSize(cssW, cssH, false); LB.lobby.resize(cssW, cssH); $('g3d').hidden = false; $('lobby').classList.add('l3d'); }
    LB.lobby.render(LB.t, dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cvs.width, cvs.height);
  }
  // اسحب حتى تلف الشخصية
  $('lbStage').addEventListener('pointerdown', (e) => { LB.drag = { id: e.pointerId, x: e.clientX }; if (LB.lobby) LB.lobby.dragging = true; try { $('lbStage').setPointerCapture(e.pointerId); } catch (er) { /* */ } Sfx.init(); });
  $('lbStage').addEventListener('pointermove', (e) => { if (!LB.drag || LB.drag.id !== e.pointerId) return; const dx = e.clientX - LB.drag.x; LB.drag.x = e.clientX; if (LB.lobby) LB.lobby.rotate(dx); });
  ['pointerup', 'pointercancel'].forEach((ev) => $('lbStage').addEventListener(ev, () => { LB.drag = null; if (LB.lobby) LB.lobby.dragging = false; }));

  function pause() {
    if (WS && WS.mapOpen) closeMap();
    J.id = null; CAMD.id = null;
    if (state !== 'world' && state !== 'countdown') return;
    resumeTo = 'world';
    $('jumpBtn').hidden = true; $('posBtns').hidden = true; $('actBtn').hidden = true; $('skip').hidden = true; $('brakeBtn').hidden = true; $('hornBtn').hidden = true;
    clearTimeout(countTimer); $('count').hidden = true; $('vbar').hidden = true; $('dlg').hidden = true; showMatchHud(false);
    state = 'pause'; show('pause'); Sfx.engine(null); Sfx.horn(false); keyL = keyR = false; Music.setMode('pause');
  }
  function resume() { if (state !== 'pause') return; startCountdown(); }

  // ---------------------------------------------------------------- الأزرار
  $('lbStart').onclick = () => { Sfx.init(); Sfx.click(); startMatch(); };
  document.querySelectorAll('#lbMode button').forEach((b) => { b.onclick = () => { MP.mode = b.dataset.v; Sfx.click(); refreshLobby(); }; });
  document.querySelectorAll('.opts[data-k]').forEach((g) => g.querySelectorAll('button').forEach((b) => { b.onclick = () => { MP[g.dataset.k] = b.dataset.v; Sfx.click(); refreshLobby(); }; }));
  $('lbWard').onclick = () => { Sfx.click(); buildWard(); show('ward'); };
  $('lbHow').onclick = () => { Sfx.click(); show('howto'); };
  $('lbSet').onclick = () => { Sfx.click(); setFrom = 'lobby'; refreshLobby(); show('settings'); };
  $('lbNews').onclick = () => { newsI++; setNews(); Sfx.click(); };
  setInterval(() => { if (state === 'lobby') { newsI++; setNews(); } }, 7000);
  document.querySelectorAll('[data-back]').forEach((b) => { b.onclick = () => { Sfx.click(); if (state === 'pause' && setFrom === 'pause') { setFrom = 'lobby'; show('pause'); return; } show('lobby'); refreshLobby(); }; });
  $('setSnd').onclick = () => { Sfx.init(); save.sound = !save.sound; persist(); refreshLobby(); Sfx.click(); };
  $('setAuto').onclick = () => { save.autoFire = !save.autoFire; persist(); refreshLobby(); Sfx.click(); };
  $('setFireL').onclick = () => { save.fireL = !save.fireL; persist(); refreshLobby(); Sfx.click(); };
  $('setAssist').onclick = () => { save.assist = save.assist === false; persist(); refreshLobby(); Sfx.click(); };
  // ⚙️ الإعدادات الجديدة: تبويبات، حساسية، شفافية وحجم الأزرار، الخريطة، لون المؤشر، وتخصيص الأزرار
  let setFrom = 'lobby';
  function refreshSettings() {
    const rng = (id, v, fmt) => { const el = $(id); if (document.activeElement !== el) el.value = v; $(id + 'V').textContent = fmt(v); };
    rng('setSens', clamp(+save.sens || 1, 0.4, 2), (v) => (+v).toFixed(2) + '×'); rng('setSensA', clamp(+save.sensA || 1, 0.4, 2), (v) => (+v).toFixed(2) + '×');
    rng('setHudA', clamp(+save.hudA || 1, 0.35, 1), (v) => Math.round(v * 100) + '%'); rng('setCtlS', clamp(+save.ctlS || 1, 0.8, 1.3), (v) => Math.round(v * 100) + '%');
    document.querySelectorAll('#setMini button').forEach((b) => b.classList.toggle('on', Math.abs(+b.dataset.v - (+save.mini || 1)) < 0.01));
    document.querySelectorAll('#setGfx button').forEach((b) => b.classList.toggle('on', b.dataset.v === (save.gfx || 'auto'))); $('setGfxN').textContent = RR ? `(هسه: ${GFX_T[GFX.tier].name} · دقة ×${gfxPR().toFixed(2)})` : '';
    document.querySelectorAll('#setXh button').forEach((b) => b.classList.toggle('on', b.dataset.v === (save.xh || '#FFFFFF')));
    $('setCmp').classList.toggle('on', save.cmp !== false); $('setFeed').classList.toggle('on', save.feed !== false);
  }
  document.querySelectorAll('#setTabs button').forEach((b) => { b.onclick = () => { document.querySelectorAll('#setTabs button').forEach((x) => x.classList.toggle('on', x === b)); document.querySelectorAll('#settings .set-pane').forEach((pn) => { pn.hidden = pn.dataset.p !== b.dataset.t; }); Sfx.click(); }; });
  for (const [id, key] of [['setSens', 'sens'], ['setSensA', 'sensA'], ['setHudA', 'hudA'], ['setCtlS', 'ctlS']]) $(id).addEventListener('input', () => { save[key] = +$(id).value; persist(); refreshSettings(); applyHud(); });
  document.querySelectorAll('#setGfx button').forEach((b) => { b.onclick = () => { const was = save.gfx || 'auto'; save.gfx = b.dataset.v; persist(); gfxInit(); gfxApply(); refreshSettings(); Sfx.click(); if (save.gfx === 'high' && was !== 'high' && gfxHiDpi()) toast('✨ التنعيم يشتغل من تفتح اللعبة مرة ثانية', 2200); }; });
  document.querySelectorAll('#setMini button').forEach((b) => { b.onclick = () => { save.mini = +b.dataset.v; persist(); refreshSettings(); applyHud(); Sfx.click(); }; });
  document.querySelectorAll('#setXh button').forEach((b) => { b.onclick = () => { save.xh = b.dataset.v; persist(); refreshSettings(); Sfx.click(); }; });
  $('setCmp').onclick = () => { save.cmp = save.cmp === false; persist(); refreshSettings(); Sfx.click(); };
  $('setFeed').onclick = () => { save.feed = save.feed === false; persist(); refreshSettings(); applyHud(); Sfx.click(); };
  $('setLayout').onclick = () => openHudEdit('settings');
  $('pLayout').onclick = () => openHudEdit('pause');
  $('pSet').onclick = () => { Sfx.click(); setFrom = 'pause'; refreshLobby(); show('settings'); };
  $('setGyro').onclick = () => { const on = !save.gyro; const done = (ok) => { save.gyro = on && ok; persist(); refreshLobby(); Sfx.click(); if (on && !ok) toast('📱 الجهاز ما سمح بالجيروسكوب', 1800); };
    if (on && window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().then((r) => done(r === 'granted')).catch(() => done(false)); else done(true); };
  /** 📱 الجيروسكوب: لمن تكون مسلّح، تمييل التلفون يلف الكاميرا (حسب اتجاه الشاشة) */
  const GYRO = { yaw: 0, pitch: 0 };
  window.addEventListener('devicemotion', (e) => { if (!save.gyro || !WD || !WD.S.armed) return; const r = e.rotationRate; if (!r) return; const dt = Math.min(0.05, (e.interval || 16) / (e.interval > 1 ? 1000 : 1)), ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0, k = Math.PI / 180;
    const a = r.alpha || 0, b = r.beta || 0, g = r.gamma || 0; let yaw, pitch; if (ang === 90) { yaw = b; pitch = -g; } else if (ang === -90 || ang === 270) { yaw = -b; pitch = g; } else { yaw = -g; pitch = -b; }
    GYRO.yaw += yaw * k * dt * (WD.S.ads ? 0.6 : 1); GYRO.pitch += pitch * k * dt * (WD.S.ads ? 0.6 : 1); void a; });
  $('lbKitBtn').onclick = () => { Sfx.init(); Sfx.click(); openKit('lobby'); };
  $('setMus').onclick = () => { Sfx.init(); save.music = !save.music; if (save.music) save.sound = true; persist(); refreshLobby(); Sfx.click(); };
  $('setName').addEventListener('change', () => { save.name = $('setName').value.trim().slice(0, 18); persist(); refreshLobby(); });
  $('a2hsX').onclick = () => { save.a2hs = true; persist(); refreshLobby(); };
  // ---------------------------------------------------------------- 💾 الحفظ الآمن والتحديثات
  // سفاري يمسح بيانات المواقع اللي ما تنفتح 7 أيام (التطبيق المثبّت بالشاشة الرئيسية إله عدّاد خاص)، فنطلب حفظ دائم ونعطي كود نسخة احتياطية
  let askedPersist = false;
  function askPersist() { if (askedPersist) return; askedPersist = true; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* قديم */ } }
  document.addEventListener('pointerdown', askPersist, { once: true, capture: true });
  function sum32(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function backupCode() {
    const o = {}; for (const k in save) if (k !== 'ws' && save[k] != null) o[k] = save[k]; // كل التقدّم (عدا الرحلة المفتوحة)
    const j = JSON.stringify(o), b = btoa(unescape(encodeURIComponent(j))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return 'SAMA1.' + b + '.' + sum32(j);
  }
  function readBackup(code) {
    const m = String(code || '').trim().match(/^SAMA1\.([A-Za-z0-9_-]+)\.([0-9a-z]+)$/); if (!m) return null;
    try { const b = m[1].replace(/-/g, '+').replace(/_/g, '/'), j = decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4)))); if (sum32(j) !== m[2]) return null; const o = JSON.parse(j); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
  }
  $('bkCopy').onclick = async () => {
    Sfx.click(); const code = backupCode(); let done = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(code); done = true; } } catch (e) { /* ممنوع */ }
    if (!done) { try { window.prompt('انسخ الكود واحتفظ بيه:', code); done = true; } catch (e) { /* */ } }
    toast(done ? '💾 انسخ الكود — احفظه برسالة لنفسك' : '💾 ما گدرت أنسخ — جرّب مرة ثانية', 2600);
  };
  $('bkLoad').onclick = () => {
    Sfx.click(); let code = null; try { code = window.prompt('الصق كود النسخة الاحتياطية:'); } catch (e) { /* */ } if (!code) return;
    const o = readBackup(code); if (!o) { toast('❌ الكود مو صحيح', 2200); return; }
    // ندمج بلا ما نخسر شي: الأكثر فلوس وأحسن نتيجة، والشخصيات كلها
    for (const k in o) { if (k === 'ws') continue; const a = save[k], b = o[k];
      if (typeof b === 'number' && typeof a === 'number') save[k] = Math.max(a, b); // الأكثر (فلوس، نتائج، عدّادات)
      else if (Array.isArray(b)) save[k] = [...new Set([...(Array.isArray(a) ? a : []), ...b])]; // الشخصيات والأدوات كلها
      else if (b && typeof b === 'object' && a && typeof a === 'object') save[k] = Object.assign({}, b, a);
      else if (a == null || a === false || a === DEF[k]) save[k] = b; }
    persist(); refreshLobby(); toast('✅ رجعت النسخة الاحتياطية', 2400);
  };
  // 🔢 النسخة ورسالة «اكو تحديث»: نقرا رقم النسخة من sw.js وننتبه إذا تغيّر وإنت فاتح اللعبة
  let VER = null;
  async function readVer() { try { const r = await fetch('sw.js', { cache: 'no-store' }); if (!r.ok) return null; const m = (await r.text()).match(/natta-([0-9a-f]{6,})/); return m ? m[1] : null; } catch (e) { return null; } }
  readVer().then((v) => { VER = v; $('setVer').textContent = `🔢 النسخة: ${v ? v.slice(0, 7) : 'بدون انترنت'}`; });
  async function checkUpdate() { if (!VER || document.hidden) return; const v = await readVer(); if (v && v !== VER) $('updBar').hidden = false; }
  setInterval(checkUpdate, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  $('updBar').onclick = () => { Sfx.click(); try { if (WS) saveWorld(); persist(); } catch (e) { /* */ } location.reload(); };
  function buildWard() {
    $('wardGrid').innerHTML = WARD.map((w) => { const o = owns(w.id), on = (save.skin || 'green') === w.id, O = (self.NattaWorld3D && self.NattaWorld3D.OUTFITS || {})[w.id] || {};
      const sw = O.shirt === 'rainbow' ? 'linear-gradient(135deg,#ff5e5e,#ffd23f,#5bd16b,#3aa0ff,#a35bff)' : O.shirt || '#888';
      return `<button class="wcard${on ? ' on' : ''}${o ? '' : ' lock'}" data-w="${w.id}"><i style="background:${sw}"><u style="background:${O.pants || '#333'}"></u></i><b>${w.name}</b><small>${on ? '✔ لابسها' : o ? 'البس' : w.win ? '🏆 أول فوز' : '🪙 ' + w.price.toLocaleString('en')}</small></button>`; }).join('');
    $('wardCoins').textContent = (save.coins || 0).toLocaleString('en');
    $('wardGrid').querySelectorAll('.wcard').forEach((b) => { b.onclick = () => {
      const w = WARD.find((q) => q.id === b.dataset.w);
      if (!owns(w.id)) { if (w.win) { toast('🏆 تنفتح بأول فوز بالسباق', 1800); return; } if ((save.coins || 0) < w.price) { toast(`🪙 تحتاج ${(w.price - save.coins).toLocaleString('en')} بعد`, 1600); return; } save.coins -= w.price; save.owned.push(w.id); Sfx.reward(); toast(`✨ اشتريت «${w.name}»`, 1500); }
      else Sfx.click();
      save.skin = w.id; persist(); if (LB.lobby) LB.lobby.setSkin(w.id); buildWard(); }; });
  }
  $('resume').onclick = () => { Sfx.click(); resume(); };
  $('quit').onclick = () => { Sfx.click(); if (state !== 'pause') return; goHome(); };
  $('skip').onclick = () => { if (state === 'world' && WD) { WD.skipWait(); Sfx.click(); } };
  $('vPause').onclick = () => { Sfx.click(); pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.addEventListener('pointerdown', () => Sfx.init()); // أول لمسة تشغّل الصوت (سفاري يحتاج لمسة)
  window.addEventListener('pagehide', pause);
  window.addEventListener('resize', resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => { setTimeout(resize, 120); setTimeout(resize, 450); });
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', () => setTimeout(resize, 120));

  /** شنو لازم تعزف الموسيقى هسه */
  function musicInfo() {
    if (inWorld()) {
      const S3 = WD.S, h = S3.hero, chase = WS.threat > 0, alt = clamp((h.y - WD.G.SEA) / 395, 0, 1);
      if (h.mode === 'sky' || h.mode === 'skyfall' || (h.mode === 'glide' && h.skyGlide)) return { style: 'summit', intensity: 1.3, bpm: 92 };
      return { style: 'forest', intensity: 1.4 + alt * 1.5 + (chase ? 1.3 : 0), bpm: 96 + alt * 12 + (chase ? 12 : 0), riser: chase };
    }
    return { style: 'sunset', intensity: 0.9, bpm: 88 };
  }
  let lastT = performance.now(), time = 0;
  const PF = { on: false, n: 0, upd: 0, tot: 0, no2D: false }; // ⏱️ قياس وقت الفريم (للـ‎?bench‎ بس)
  function frame(now) {
    requestAnimationFrame(frame); const f0 = PF.on ? performance.now() : 0;
    let dt = (now - lastT) / 1000; lastT = now; gfxTick(dt);
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    if (window.__timeScale) dt *= window.__timeScale; // للتصوير البطيء فقط
    const frozen = state === 'pause' || state === 'countdown' || state === 'warp';
    if (!frozen) { time += dt; if (inWorld()) updateWorld(dt); }
    const f1 = PF.on ? performance.now() : 0;
    Music.update(dt, musicInfo());
    if (inWorld()) renderWorld(); else renderLobby(dt);
    if (PF.on) { PF.n++; PF.upd += f1 - f0; PF.tot += performance.now() - f0; }
  }

  // ---------------------------------------------------------------- تشغيل
  resize();
  goHome();
  setTimeout(want3D, 60); // نحمّل الرسم ثلاثي الأبعاد من البداية (اللوبي والجولة)
  requestAnimationFrame((t) => { lastT = t; frame(t); });
  try { if (sessionStorage.getItem('natta.resume')) sessionStorage.removeItem('natta.resume'); } catch (e) { /* خاص */ }

  // ⏱️ قياس السرعة على جهازك: افتح الرابط وبآخره ?bench — يبدي سباق، يقدّم الوقت لحد ما البوتات تنزل وتلعب،
  // ويمر على 8 أماكن (6 ث بكل مكان، الكاميرا تدور) ويطلع جدول: الفريمات بالثانية، أسوأ فريمات، الرسمات والمثلثات
  if (/[?&]bench\b/.test(location.search)) (async () => {
    const box = document.createElement('div'); box.id = 'benchBox';
    box.style.cssText = 'position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:9999;background:rgba(10,14,20,.92);color:#fff;font:600 13px/1.5 Readex,-apple-system,system-ui,sans-serif;padding:10px 12px;border-radius:14px;direction:rtl;pointer-events:auto;max-height:80vh;overflow:auto';
    document.body.appendChild(box); const say = (t) => { box.innerHTML = t; };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f) => { while (!f()) await sleep(200); };
    say('⏱️ قياس السرعة: ننتظر الرسم ثلاثي الأبعاد…'); want3D(); await until(() => r3State === 'ready');
    MP.mode = 'squad'; startMatch(); await until(() => state === 'world' && WD && WD.S.match);
    const X = () => WD.match.X, hero = () => WD.S.hero, put = (x, z) => { const h = hero(), p = X().P[0]; Object.assign(h, { mode: 'walk', x, z, y: WD.G.H(x, z) + 0.05, air: false, vx: 0, vz: 0, vy: 0 }); Object.assign(p, { mode: 'walk', x, z, y: h.y, landT: 9999 }); };
    const G = WD.G, I = G.I, zone = (id) => I.zones.find((q) => q.id === id) || I.fajr;
    put(I.fajr.x + 10, I.fajr.z + 10);
    for (let k = 0; X().t < 300 && k < 400; k++) { for (let i = 0; i < 25; i++) WD.step(0.1, {}); put(I.fajr.x + 10, I.fajr.z + 10); say(`⏱️ تجهيز الجولة (البوتات تنزل وتلعب)… ${Math.round(X().t / 3)}٪`); await sleep(0); }
    const spots = [['ساحة الفجر', I.fajr.x + 10, I.fajr.z + 10], ['قرية الطين', zone('village').x, zone('village').z], ['البحيرة', zone('lake').x + zone('lake').r + 20, zone('lake').z], ['الحنطة', zone('wheat').x, zone('wheat').z], ['غابة البلوط', zone('oaks').x, zone('oaks').z], ['ساحة الچنار', G.M.plaza.x, G.M.plaza.z], ['القمة', G.M.x - 6, G.M.z + 4]];
    if (G.CABLE) spots.push(['محطة التلفريك', G.CABLE.stations[0].x + 12, G.CABLE.stations[0].z + 8]);
    const rows = [], R = WD.view.renderer, gl = R.getContext(), step0 = WD.step, render0 = WD.render; let simAcc = 0, r3Acc = 0, gpuAcc = 0, gpuProbe = false;
    WD.step = (...a) => { const t = performance.now(), r = step0(...a); simAcc += performance.now() - t; return r; }; // ⏱️ وقت المحاكاة والرسم (المعالج) بكل فريم
    WD.render = (...a) => { const t = performance.now(), r = render0(...a), t1 = performance.now(); r3Acc += t1 - t; if (gpuProbe) { gl.finish(); gpuAcc += performance.now() - t1; } return r; };
    const measure = async (x, z, secs) => { const ft = [], calls = [], tris = []; let last = performance.now(), on = true; const t0 = last; simAcc = r3Acc = gpuAcc = 0; Object.assign(PF, { on: true, n: 0, upd: 0, tot: 0 });
      const tick = (now) => { if (!on) return; ft.push(now - last); last = now; calls.push(R.info.render.calls); tris.push(R.info.render.triangles); WD.cam.yaw += 0.008; put(x, z); requestAnimationFrame(tick); };
      requestAnimationFrame(tick); await sleep(secs * 1000); on = false; PF.on = false;
      const sec = (last - t0) / 1000, sorted = ft.slice(1).sort((a, b) => a - b), med = (a) => a.slice().sort((p, q) => p - q)[Math.floor(a.length / 2)] || 0, n = Math.max(1, PF.n), fr = sec * 1000 / Math.max(1, ft.length);
      const sim = simAcc / n, r3 = r3Acc / n, tot = PF.tot / n, ui = PF.upd / n - sim, r2 = tot - PF.upd / n - r3;
      return { fps: Math.round(ft.length / sec), low: Math.round(1000 / (sorted[Math.floor(sorted.length * 0.95)] || 16)), calls: med(calls), ktri: Math.round(med(tris) / 1000), js: Math.round(sim + r3),
        fr: Math.round(fr), sim: Math.round(sim), ui: Math.round(ui), r3: Math.round(r3), r2: Math.round(r2), wait: Math.round(fr - tot), gpu: Math.round(gpuAcc / n) }; };
    for (const [name, x, z] of spots) {
      put(x, z); WD.cam.pitch = 0.25; say(`⏱️ ${name}: ننتظر يرسم…`); await sleep(2500);
      say(`⏱️ ${name}: نقيس (6 ث)…`); rows.push({ name, ...(await measure(x, z, 6)) });
    }
    // 🔬 تشخيص: وين يروح الوقت؟ (بغابة البلوط) — بلا ظلال، بلا حشيش، نص الدقة، بلا محاكاة
    const diag = [], dz = zone('oaks'), pr0 = WD.view.pr; put(dz.x, dz.z); await sleep(2000);
    const variants = [['عادي', () => {}, () => {}], ['وقت كرت الرسم', () => { gpuProbe = true; }, () => { gpuProbe = false; }], ['بلا رسم 3D', () => { WD.render = () => {}; }, () => { WD.render = render0; }], ['بلا واجهة 2D', () => { PF.no2D = true; }, () => { PF.no2D = false; }],
      ['بلا ظلال', () => { R.shadowMap.autoUpdate = false; }, () => { R.shadowMap.autoUpdate = true; }], ['بلا حشيش', () => WD.view.IV.MEAD.setVisible(false), () => WD.view.IV.MEAD.setVisible(true)],
      ['دقة ¾', () => WD.view.setSize(innerWidth, innerHeight, Math.max(0.5, pr0 * 0.75)), () => WD.view.setSize(innerWidth, innerHeight, pr0)], ['بلا محاكاة', () => { WD.step = () => []; }, () => { WD.step = (...a) => { const t = performance.now(), r = step0(...a); simAcc += performance.now() - t; return r; }; }]];
    const wrapR = WD.render; for (const [vn, on, off] of variants) { say(`🔬 تشخيص: ${vn}…`); on(); await sleep(1000); diag.push({ vn, ...(await measure(dz.x, dz.z, 5)) }); off(); if (vn === 'بلا رسم 3D') WD.render = wrapR; }
    WD.step = step0; WD.render = render0;
    const avg = Math.round(rows.reduce((a, r) => a + r.fps, 0) / rows.length), low = Math.min(...rows.map((r) => r.low));
    const dev = `${(navigator.userAgent.match(/OS (\d+[_\d]*)/) || [])[1] || ''}`.replace(/_/g, '.'), info = `شاشة ${innerWidth}×${innerHeight} · DPR ${devicePixelRatio} · دقة الرسم ${WD.view.pr.toFixed(2)}${dev ? ' · iOS ' + dev : ''}`;
    const brk = (r) => `إطار ${r.fr} = محاكاة ${r.sim} + واجهة ${r.ui} + 3D ${r.r3} + 2D ${r.r2} + انتظار ${r.wait}${r.gpu ? ' · كرت ' + r.gpu : ''}`;
    const txt = rows.map((r) => `${r.name}: ${r.fps} فريم/ث (أسوأ ${r.low}) · ${r.calls} رسمة · ${r.ktri}k مثلث · ${brk(r)}`).join('\n') + `\nالمعدل ${avg} فريم/ث · أسوأ ${low}\n🔬 ` + diag.map((d) => `${d.vn} ${d.fps} (${brk(d)})`).join('\n') + `\n${info}`;
    say(`<b>⏱️ نتيجة قياس السرعة</b><br>${rows.map((r) => `${r.fps >= 50 ? '🟢' : r.fps >= 30 ? '🟡' : '🔴'} ${r.name}: <b>${r.fps}</b> فريم/ث <span style="opacity:.7">(أسوأ ${r.low} · ${r.calls} رسمة · ${r.ktri}k مثلث)<br>${brk(r)}</span>`).join('<br>')}<br><b>المعدل ${avg} فريم/ث</b><br>🔬 ${diag.map((d) => `${d.vn}: <b>${d.fps}</b> <span style="opacity:.7">(${brk(d)})</span>`).join('<br>')}<br><span style="opacity:.7">${info}</span><br><button id="benchCopy" style="margin-top:8px;font:700 14px system-ui;padding:6px 14px;border-radius:10px;border:0;background:#C9A13B;color:#111">📋 انسخ النتيجة</button> <button id="benchX" style="margin-top:8px;font:700 14px system-ui;padding:6px 14px;border-radius:10px;border:0;background:#444;color:#fff">✕</button>`);
    document.getElementById('benchCopy').onclick = () => { try { navigator.clipboard.writeText(txt); toast('📋 انسخت', 1200); } catch (e) { /* */ } };
    document.getElementById('benchX').onclick = () => box.remove();
    window.__bench = { rows, avg, low, info, diag };
  })();
  window.__natta = { get state() { return state; }, save, goHome, startMatch, Sfx, Music, renderSounds, renderMusic, SKINS, MP, want3D, get r3State() { return r3State; }, openMap, closeMap, get J() { return J; }, startWorld, leaveWorld, worldEvent: (t, a) => onWorldEvent(t, a || []), get WD() { return WD; }, get WS() { return WS; }, get LB() { return LB; }, mtJump, mtAction, drawMap: () => drawFullMap(), refreshLobby, pause, resume, toast, banner, openHudEdit, closeHudEdit, applyHud, HUD, CTL };
})();
