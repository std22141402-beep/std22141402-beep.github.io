/**
 * 📦 طلبات أبو جاسم: كتالوج 62 طلب، وعقد يومي (6 أغراض)، وتحديث حي من live/orders.json
 *
 * الندرة (tier): 0 عادي ⚪ · 1 نادر 🔵 · 2 ملحمي 🟣 · 3 أسطوري 🟡
 * الطريقة (how): شنو تسوي حتى تحصّله — والوقت (ثواني) يزيد ويّا الندرة
 * المناطق (zones): وين ينولد (أول وحدة هي الأساسية)
 * التلميح (hint): لغز بدل التأشير على الخريطة — بحث وتدقيق واستراتيجية
 *
 * ⚠️ لإضافة طلب جديد: سطر واحد هنا، والعقد والولادة والواجهة تشتغل وحدها.
 */
export const TIERS = [
  { id: 0, name: 'عادي', dot: '⚪', color: '#9AA5B1', unit: 60, chan: 1.2 },
  { id: 1, name: 'نادر', dot: '🔵', color: '#3A86FF', unit: 180, chan: 2.0 },
  { id: 2, name: 'ملحمي', dot: '🟣', color: '#9B5DE5', unit: 420, chan: 3.0 },
  { id: 3, name: 'أسطوري', dot: '🟡', color: '#F4B400', unit: 950, chan: 4.0 },
];
export const HOW = {
  pick: { label: '🤲 التقط', verb: 'تلتقط' },
  cut: { label: '✂️ اقطف', verb: 'تقطف' },
  dig: { label: '⛏️ احفر', verb: 'تحفر' },
  shore: { label: '🐚 دوّر بالرمل', verb: 'تدوّر' },
  nest: { label: '🪺 دوّر بالعش', verb: 'تدوّر' },
  hive: { label: '🍯 افتح الخلية', verb: 'تفتح' },
  chest: { label: '🗝️ افتح الصندوق', verb: 'تفتح' },
  fish: { label: '🎣 اصطاد', verb: 'تصطاد' },
};
const O = (id, icon, name, tier, how, zones, qty, hint) => ({ id, icon, name, tier, how, zones, qty, hint });
export const CATALOG = [
  // ⚪ عادي
  O('thyme_b', '🌿', 'باقة زعتر بري', 0, 'cut', ['thyme', 'kohl'], 3, 'ريحته تسبقه… بين صخور التلال اللي الشمس ما تفارقها'),
  O('dates', '🌴', 'عذق رطب', 0, 'cut', ['groves'], 3, 'تحت السعف العالي، وين الساقية تسقي النخل'),
  O('reeds', '🎋', 'حزمة قصب', 0, 'cut', ['marsh', 'mudhif'], 3, 'وين الماي واطي والمشاحيف تمشي'),
  O('wheat', '🌾', 'شدّة سنابل', 0, 'cut', ['wheat'], 3, 'ذهب يتمايل ويّا الهوا… بالسهل الواسع'),
  O('clay', '🏺', 'طين أحمر للفخار', 0, 'dig', ['village'], 2, 'البيوت مبنية منه… احفر قرب القرية'),
  O('shells', '🐚', 'صدف ملوّن', 0, 'shore', ['pearl', 'bay'], 3, 'الموج يرميه عالرمل كل صبح'),
  O('acorns', '🌰', 'بلّوط', 0, 'pick', ['oaks'], 3, 'الخنازير تحبه… انتبه منها'),
  O('pinecone', '🌲', 'كوز صنوبر', 0, 'pick', ['shadows', 'huts'], 3, 'تحت الشجر الطويل اللي يخلّي النهار ليل'),
  O('firewood', '🪵', 'حطب يابس', 0, 'pick', ['huts', 'oaks'], 3, 'الحطّابين يجمعوه يم أكواخهم'),
  O('mint', '🍃', 'نعناع بري', 0, 'cut', ['falls', 'lake'], 3, 'يحب الماي البارد ورذاذ الشلال'),
  O('gull_f', '🪶', 'ريش نوارس', 0, 'pick', ['gulls', 'light'], 3, 'فوك الجرف وين الطيور تصيح'),
  O('salt', '🧂', 'ملح بحري', 0, 'dig', ['bay', 'light'], 2, 'الشمس تنشّف البحر وتخلّي أبيض'),
  O('pebbles', '🪨', 'حصى ملساء', 0, 'pick', ['falls', 'valley'], 3, 'الماي صقلها سنين… بمجرى الوادي'),
  O('mushroom', '🍄', 'فطر بري', 0, 'pick', ['shadows', 'oaks'], 3, 'بالرطوبة والظل، تحت الشجر الچبير'),
  O('chamomile', '🌼', 'بابونج', 0, 'cut', ['wheat', 'plateau'], 3, 'وردة صغيرة صفرة وبيضة بين الحشيش'),
  O('palm_fiber', '🧵', 'ليف النخل', 0, 'cut', ['groves'], 2, 'يتلف حوالين جذع النخلة'),
  O('sumac', '🍂', 'سمّاق', 0, 'cut', ['kohl', 'thyme'], 3, 'عناقيد حمرة حامضة على السفوح الصخرية'),
  O('duck_eggs', '🥚', 'بيض بط', 0, 'nest', ['marsh'], 2, 'بين القصب، وين البط يعشعش'),
  O('cattail', '🌾', 'بردي', 0, 'cut', ['lake', 'marsh'], 3, 'سيقان بنية على حافة الماي الراكد'),
  O('charcoal', '⚫', 'فحم الحطّابين', 0, 'chest', ['huts'], 2, 'بصناديق الحطّابين… بس لا تنوصخ'),
  O('horseshoe', '🧲', 'نعل خيل', 0, 'dig', ['plateau'], 2, 'الخيّالة مرّوا من هنا زمان'),
  O('rose', '🌹', 'ورد جوري', 0, 'cut', ['village', 'fajr'], 3, 'بحدايق البيوت، ريحته تدلّك'),
  // 🔵 نادر
  O('pearl_s', '🦪', 'محارة بيها لؤلؤة', 1, 'shore', ['pearl'], 2, 'مو كل محارة بيها… دوّر بالشاطئ الجنوبي'),
  O('honeycomb', '🍯', 'شهد عسل', 1, 'hive', ['oaks'], 1, 'اتبع الطنين بنص الغابة'),
  O('saffron', '🌸', 'زعفران', 1, 'cut', ['plateau'], 2, 'أغلى من الذهب… على الهضبة العالية'),
  O('coral', '🪸', 'مرجان أحمر', 1, 'shore', ['birds', 'gulls'], 1, 'البحر يطلّعه قرب جزيرة الطيور'),
  O('amber', '🟠', 'حجر كهرمان', 1, 'dig', ['marsh'], 1, 'دمعة شجرة قديمة… مدفونة بطين الهور'),
  O('silver_coin', '🪙', 'عملة فضية قديمة', 1, 'dig', ['fort'], 2, 'الحرس دفنوا رواتبهم يم السور'),
  O('truffle', '🟤', 'چمة (كمأة)', 1, 'dig', ['safari', 'wheat'], 2, 'بعد المطر تشگ الأرض… دوّر عالشقوق'),
  O('indigo', '🫐', 'صبغة نيلية', 1, 'chest', ['village'], 1, 'الصبّاغ خبّاها ببيته'),
  O('owl_f', '🦉', 'ريشة بومة', 1, 'nest', ['shadows'], 1, 'اللي تسهر بالليل تنام بالغابة المظلمة'),
  O('silver_fish', '🐟', 'سمچة فضية', 1, 'fish', ['lake'], 2, 'تلمع تحت ضوي القمر بالبحيرة'),
  O('kohl_stone', '⚫', 'حجر الكحل', 1, 'dig', ['kohl'], 2, 'الجبل الأسود يعطيك سرّه إذا حفرت'),
  O('frankincense', '🪔', 'لبان', 1, 'chest', ['mudhif', 'fort'], 1, 'ريحة المضيف… بصندوق الشيخ'),
  O('lamp_oil', '🛢️', 'دهن فانوس', 1, 'chest', ['light'], 1, 'حارس المنارة يخزنه فوك'),
  O('date_syrup', '🍯', 'دبس تمر', 1, 'chest', ['groves', 'village'], 1, 'جرّة حلوة بمخزن البستان'),
  O('rosewater', '🌹', 'ماي ورد', 1, 'chest', ['village'], 1, 'العطّار يقطّره ويخبيه'),
  O('falls_crystal', '💎', 'بلّورة الشلال', 1, 'dig', ['falls'], 1, 'المرايا تنعكس… تحت الصخر المبلول'),
  O('herbs', '🌿', 'حزمة أعشاب طبية', 1, 'cut', ['valley'], 2, 'الغزلان تعرف وين تنبت'),
  O('gaymar', '🧀', 'گيمر جاموس', 1, 'chest', ['mudhif'], 1, 'فطور المعدان… بصندوق قرب المضيف'),
  // 🟣 ملحمي
  O('falcon_f', '🪶', 'ريشة صقر', 2, 'nest', ['falcons'], 1, 'بعش فوك أعلى صخرة بجبل الصقور'),
  O('black_pearl', '⚫', 'لؤلؤة سودة', 2, 'shore', ['pearl', 'birds'], 1, 'وحدة بالألف… الغطّاسين يحلفون بيها'),
  O('royal_jelly', '👑', 'غذاء ملكات', 2, 'hive', ['oaks'], 1, 'بقلب أقدم خلية بالغابة'),
  O('sword_hilt', '🗡️', 'قبضة سيف أثري', 2, 'dig', ['fort'], 1, 'آخر فارس وگع بالأطلال'),
  O('gold_fish', '🐠', 'سمچة ذهبية', 2, 'fish', ['lake', 'bay'], 1, 'تطلع بس للي صبره طويل'),
  O('eagle_egg', '🥚', 'بيضة عقاب', 2, 'nest', ['kohl', 'falcons'], 1, 'العقاب يعشعش وين محد يوصل'),
  O('ship_bell', '🔔', 'جرس سفينة غارقة', 2, 'dig', ['light', 'bay'], 1, 'الموج دفنه قرب المنارة'),
  O('orchid', '🌺', 'سحلبية الشلال', 2, 'cut', ['falls'], 1, 'وردة نادرة ورا ستارة الماي'),
  O('star_map', '🗺️', 'خريطة نجوم قديمة', 2, 'chest', ['mudhif'], 1, 'البحّارة القدماء رسموها'),
  O('sumer_jar', '🏺', 'جرّة سومرية', 2, 'dig', ['village', 'fort'], 1, 'عمرها أكثر من خمس آلاف سنة'),
  O('oud', '🪵', 'عود هندي', 2, 'chest', ['huts', 'shadows'], 1, 'خشب ريحته تملي المجلس'),
  O('ostrich_f', '🪶', 'ريشة نعام', 2, 'pick', ['safari'], 1, 'بالسفاري… إذا لحگت عليها'),
  // 🟡 أسطوري (ينولد قطع قليلة بس — هذا اللي يحدد منو يكمّل)
  O('sun_pearl', '☀️', 'لؤلؤة الشمس', 3, 'shore', ['pearl'], 1, 'تلمع حتى بالظل… الشاطئ يعرف مكانها'),
  O('moon_stone', '🌙', 'حجر القمر', 3, 'fish', ['lake'], 1, 'البحيرة أخذت اسمها منه'),
  O('falcon_crown', '👑', 'تاج الصقر', 3, 'nest', ['falcons'], 1, 'ملك الصقور يحرسه فوك الغيم'),
  O('sumer_seal', '🔱', 'ختم سومري', 3, 'dig', ['fort'], 1, 'ختم ملك… تحت أطلال الحصن'),
  O('gold_dates', '✨', 'عذق الرطب الذهبي', 3, 'cut', ['groves'], 1, 'نخلة وحدة بس تثمر ذهب'),
  O('storm_glass', '🌪️', 'زجاجة العاصفة', 3, 'chest', ['gulls', 'light'], 1, 'الريح محبوسة بيها… فوك الجرف'),
  O('phoenix_f', '🔥', 'ريشة العنقاء', 3, 'nest', ['kohl'], 1, 'نار ما تحرق… بالجبل الأسود'),
  O('jasim_ring', '💍', 'خاتم جد أبو جاسم', 3, 'dig', ['marsh'], 1, 'ضاع بالهور من ستين سنة'),
  O('sky_shard', '🌀', 'شظية الجزيرة العايمة', 3, 'pick', ['plateau'], 1, 'وگعت من السما على الهضبة'),
  O('river_heart', '💧', 'قلب النهر', 3, 'fish', ['valley', 'falls'], 1, 'النهر يخبّي قلبه بأعمق نقطة'),
];
export const byId = Object.fromEntries(CATALOG.map((o) => [o.id, o]));

/** رقم ثابت لكل يوم (بتوقيت بغداد): نفس العقد لكل اللاعبين بنفس اليوم */
export function dayKey(now = Date.now()) { const d = new Date(now + 3 * 3600e3); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); }
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/**
 * يسوي عقد: 2 عادي + 2 نادر + 1 ملحمي + 1 أسطوري
 * - كل غرض من منطقة غير، والأغراض موزّعة على 3 جهات من الجزيرة على الأقل (ماكو مكان واحد يجمع كلشي)
 * - live: { featured, off: [], bonus: {id: x}, message } — إنت تعدّله من live/orders.json
 */
export function makeContract(seed, zones, live = {}) {
  const R = rng(seed * 2654435761), zc = (id) => zones.find((z) => z.id === id), off = new Set(live.off || []);
  const sector = (o) => { const z = zc(o.zones[0]); return z ? Math.floor(((Math.atan2(z.z, z.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2)) : 0; };
  const pool = (t) => CATALOG.filter((o) => o.tier === t && !off.has(o.id) && zc(o.zones[0]));
  const plan = [0, 0, 1, 1, 2, 3];
  for (let tries = 0; tries < 400; tries++) {
    const pick = [], used = new Set();
    const feat = live.featured && byId[live.featured] && !off.has(live.featured) ? byId[live.featured] : null;
    if (feat) { pick.push(feat); used.add(feat.zones[0]); }
    for (const t of plan) {
      if (feat && pick.filter((o) => o.tier === t).length >= plan.filter((q) => q === t).length) continue;
      const c = pool(t).filter((o) => !pick.includes(o) && !used.has(o.zones[0]));
      if (!c.length) break; const o = c[Math.floor(R() * c.length)]; pick.push(o); used.add(o.zones[0]);
    }
    if (pick.length !== 6) continue;
    if (new Set(pick.map(sector)).size < (live.compact ? 2 : 3)) continue; // التوزيع على الجهات
    if (live.compact) { const zs = pick.map((o) => zc(o.zones[0])); let far = 0; for (const a of zs) for (const b of zs) far = Math.max(far, Math.hypot(a.x - b.x, a.z - b.z)); if (far > live.compact) continue; } // الجولة: مسافات تنگطع بـ 20 دقيقة
    pick.sort((a, b) => a.tier - b.tier);
    return { seed, featured: feat ? feat.id : null, message: live.message || '', orders: pick.map((o) => ({ id: o.id, need: o.qty, bonus: (live.bonus && live.bonus[o.id]) || 1 })) };
  }
  return null;
}
/** فلوس العقد كله (دفعة وحدة): قيمة الأغراض + 30% مكافأة تكميل */
export function contractPay(c) {
  const base = c.orders.reduce((s, q) => s + TIERS[byId[q.id].tier].unit * q.need * q.bonus, 0);
  return { base: Math.round(base), bonus: Math.round(base * 0.3), total: Math.round(base * 1.3) };
}

/**
 * يولّد الأغراض بأماكنها الحقيقية (حسب الطريقة: عش بالعالي، صدف بالساحل، صيد يم الماي…)
 * copies: كم نسخة من كل غرض (بالوضع الفردي: ضعف الحاجة؛ بالتنافس: حسب الندرة — الأسطوري 3 قطع بس)
 */
export function spawnContract(G, c, seed, copies = (o, need) => (o.tier === 3 ? 1 : o.tier === 2 ? 2 : need * 2), spread = 0.85, centers = null, gap = 22, primary = false, ok = null) {
  const R = rng(seed * 40503 + 17), I = G.I, SEA = G.SEA, out = [];
  const near = (x, z, r) => out.some((p) => Math.hypot(p.x - x, p.z - z) < r);
  for (const q of c.orders) {
    const o = byId[q.id], n = copies(o, q.need);
    for (let k = 0; k < n; k++) {
      const zone = centers ? centers[k % centers.length] : I.zones.find((z) => z.id === o.zones[primary ? 0 : k % o.zones.length]) || I.zones.find((z) => z.id === o.zones[0]);
      let best = null, bs = -1e9;
      for (let t = 0; t < 480 && !(best && t >= 160); t++) { // إذا المنطقة ضيّقة نوسّع شوية شوية (ما يضيع غرض)
        const grow = 1 + Math.floor(t / 160), a = R() * Math.PI * 2, r = Math.sqrt(R()) * Math.max(Math.min(zone.r * spread, 700), 90) * grow, x = zone.x + Math.cos(a) * r, z = zone.z + Math.sin(a) * r;
        if (Math.abs(x) > G.HALF - 60 || Math.abs(z) > G.HALF - 60) continue;
        const y = G.H(x, z), al = y - SEA; if (al < 0.25) continue;
        if (I.reserved(x, z) || near(x, z, gap)) continue;
        const rq = I.nearRoad(x, z); if (rq && rq.d < rq.hw + 2.5) continue;
        if (G.water(x, z, y + 0.05)) continue;
        const sl = G.slope(x, z), wet = !!G.water(x + 3, z, y - 0.6) || !!G.water(x - 3, z, y - 0.6) || !!G.water(x, z + 3, y - 0.6) || !!G.water(x, z - 3, y - 0.6);
        let s;
        if (o.how === 'nest') s = al * 0.08 + Math.min(sl, 0.8) * 4 - (sl > 0.95 ? 60 : 0); // عالي وصخري… بس يوصله الماشي
        else if (o.how === 'shore') s = al < 3.5 && I.coastS(x, z) < 40 ? 10 - al : -50; // رمل الساحل
        else if (o.how === 'fish') s = wet ? 10 : al < 3 && I.coastS(x, z) < 25 ? 6 : -40; // حافة ماي
        else s = sl < 0.55 ? 5 - sl * 4 + R() * 3 : -20; // أرض مستوية (مخفية شوية)
        if (s > bs && (!ok || ok(x, z))) { bs = s; best = { x, z, y }; } // ok: فحص الوصول (ما تنزل قطعة بمكان ما ينوصل)
      }
      if (best) out.push({ ...best, order: o.id, tier: o.tier, how: o.how, taken: false });
    }
  }
  return out;
}
