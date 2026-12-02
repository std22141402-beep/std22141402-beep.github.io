# دفتر للحاسبة (Windows / macOS)

نفس تطبيق **دفتر** بكل ميزاته، كبرنامج للحاسبة واللابتوب. يشتغل بدون إنترنت، ويخدم أجهزة المحل على الشبكة المحلية، ويتزامن ويا السحابة إذا تريد.

**التنزيل:** [releases/tag/daftar-desktop](https://github.com/std22141402-beep/std22141402-beep.github.io/releases/tag/daftar-desktop)
(ينبني تلقائياً من GitHub Actions كل ما يتغيّر `daftar/` أو `daftar-desktop/`).

## الهيكلية

```
                 ┌──────────────────────────── الحاسبة (Tauri 2 · Rust) ───────────────────────────┐
                 │  الواجهة: daftar/index.html (نفسها بالضبط) + sync.js                              │
 موبايل/لابتوب ──LAN──►  خادم axum  :8787  (/api/docs  /api/events  + ملفات الواجهة)                 │
 (http://IP:8787)│            │                                                                    │
                 │            ▼                                                                    │
                 │   SQLite (daftar.db · WAL)  ◄──►  مزامنة بالخلفية  ──HTTPS──►  Supabase / PostgreSQL │
                 │   نسخ احتياطية يومية: المستندات/Daftar/backups                                  │
                 └─────────────────────────────────────────────────────────────────────────────────┘
 أي جهاز بأي مكان (Remote Access) ──HTTPS──► Supabase (نفس «رمز المحل»)
```

| الطلب | التنفيذ |
|---|---|
| Offline | SQLite محلي (`rusqlite` = نفس محرّك Better-SQLite3) · كل الواجهة والخطوط وقارئ الباركود مدمجة داخل البرنامج |
| Desktop – Rust → Tauri | Tauri 2 · ويندوز (`.exe` / `.msi`) وماك (`.dmg` لـ Intel و Apple Silicon) |
| Data Cloud | Supabase (PostgreSQL) · `supabase/schema.sql` · دوال RPC محمية برمز سري لكل محل · Row Level Security |
| شبكة داخلية LAN | خادم axum داخل البرنامج · رمز شبكة من 6 أرقام · تحديث فوري (Server-Sent Events) |
| Remote Access | نفس التطبيق من أي مكان عن طريق السحابة |
| Backend | Rust (Tauri commands + axum + reqwest) |
| Frontend | تطبيق دفتر نفسه (HTML/CSS/JS) بدون أي تغيير بالميزات |

### المزامنة
- كل سجل (مادة، فاتورة، زبون، سند…) صف مستقل برقم تغيير `seq`. كل جهاز يسحب «شنو تغيّر من آخر مرة» بس.
- `daftar/sync.js` يختار الطريقة وحده: **desktop** (Tauri) · **lan** (مفتوح من الحاسبة) · **cloud** (Supabase) · **local** (الموبايل لوحده مثل قبل).
- بدون اتصال: الجهاز يكمل شغل، والتغييرات تنحفظ بطابور وتنرسل وحدها لما يرجع الاتصال.
- استرجاع نسخة احتياطية من أي جهاز مربوط يبدّل بيانات كل الأجهزة (وقبلها تنحفظ نسخة «قبل-الاسترجاع» بالحاسبة).

## السحابة (اختياري)
1. سوّي مشروع مجاني على [supabase.com](https://supabase.com).
2. SQL Editor ← الصق `supabase/schema.sql` ← Run.
3. بالبرنامج: الإعدادات ← 🔗 الربط ← السحابة: رابط المشروع، المفتاح العام (anon)، رمز المحل، ورمز سري (أول مرة ينسجل المحل بيه).

## ماك
البناء التلقائي على GitHub يطلع ملفات ويندوز. حساب GitHub الحالي ما بيه أجهزة ماك للبناء، فالـ `.dmg` إما:
- تشغّل الـ workflow يدوياً ويا خيار **mac** (إذا صار الحساب يدعم أجهزة ماك)، أو
- على أي جهاز ماك: `cd daftar-desktop && npm install && npm run icons && npm run build` (يحتاج Rust و Xcode Command Line Tools).

## التطوير
```bash
cd daftar-desktop
npm install
npm run icons
npm run dev      # يشغّل البرنامج
npm run build    # ملفات التنصيب
```
