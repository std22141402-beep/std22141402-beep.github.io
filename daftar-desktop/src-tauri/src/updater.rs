//! التحديث التلقائي لبرنامج الحاسبة.
//! يفحص صفحة الإصدار الثابتة على GitHub (releases/tag/daftar-desktop) عند التشغيل وكل 6 ساعات.
//! إذا أكو نسخة أحدث: يبلّغ الواجهة، ولما تضغط «تحديث الآن» ينزّل ملف التنصيب (HTTPS من GitHub بس)
//! ويشغّله بوضع التحديث (/P /R): شريط تقدّم بس، وبعدها البرنامج يرجع ينفتح وحده. البيانات ما تتأثر.

use serde::Serialize;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

const API: &str = "https://api.github.com/repos/std22141402-beep/std22141402-beep.github.io/releases/tags/daftar-desktop";

#[derive(Serialize, Clone, Default)]
pub struct Info {
    pub current: String,
    pub latest: String,
    pub available: bool,
    pub supported: bool,
    pub err: String,
    #[serde(skip)]
    pub url: String,
}

pub struct Upd(pub Mutex<Info>);

fn ver(s: &str) -> Vec<u64> {
    s.split('.').map(|x| x.trim().parse::<u64>().unwrap_or(0)).collect()
}

fn newer(a: &str, b: &str) -> bool {
    let (x, y) = (ver(a), ver(b));
    for i in 0..x.len().max(y.len()) {
        let (p, q) = (*x.get(i).unwrap_or(&0), *y.get(i).unwrap_or(&0));
        if p != q {
            return p > q;
        }
    }
    false
}

fn client() -> reqwest::Client {
    reqwest::Client::builder()
        .user_agent("Daftar-Desktop-Updater")
        .timeout(Duration::from_secs(120))
        .connect_timeout(Duration::from_secs(10))
        .build()
        .expect("http client")
}

pub async fn check(app: &AppHandle) -> Info {
    let current = app.package_info().version.to_string();
    let mut info = Info { current: current.clone(), supported: cfg!(target_os = "windows"), ..Default::default() };
    let r = async {
        let v: serde_json::Value = client()
            .get(API)
            .header("Accept", "application/vnd.github+json")
            .send()
            .await
            .map_err(|e| format!("ماكو اتصال: {e}"))?
            .error_for_status()
            .map_err(|e| e.to_string())?
            .json()
            .await
            .map_err(|e| e.to_string())?;
        let assets = v["assets"].as_array().cloned().unwrap_or_default();
        for a in assets {
            let name = a["name"].as_str().unwrap_or("");
            if let Some(rest) = name.strip_prefix("Daftar-") {
                if let Some(vs) = rest.strip_suffix("-Windows-Setup.exe") {
                    let url = a["browser_download_url"].as_str().unwrap_or("").to_string();
                    return Ok::<(String, String), String>((vs.to_string(), url));
                }
            }
        }
        Err("ماكو ملف تحديث بصفحة الإصدار".to_string())
    }
    .await;
    match r {
        Ok((latest, url)) => {
            info.available = info.supported && newer(&latest, &current) && url.starts_with("https://github.com/");
            info.latest = latest;
            info.url = url;
        }
        Err(e) => info.err = e,
    }
    if let Some(st) = app.try_state::<Upd>() {
        *st.0.lock().unwrap() = info.clone();
    }
    if info.available {
        let _ = app.emit("update-available", info.clone());
    }
    info
}

pub async fn run(app: AppHandle) {
    tokio::time::sleep(Duration::from_secs(8)).await;
    loop {
        check(&app).await;
        tokio::time::sleep(Duration::from_secs(6 * 3600)).await;
    }
}

/// ينزّل ملف التنصيب ويشغّله بوضع التحديث، وبعدها يسد البرنامج حتى المنصّب يبدّله
pub async fn install(app: AppHandle) -> Result<(), String> {
    let mut info = app.try_state::<Upd>().map(|s| s.0.lock().unwrap().clone()).unwrap_or_default();
    if !info.available {
        info = check(&app).await;
    }
    if !info.supported {
        return Err("التحديث التلقائي لويندوز بس".into());
    }
    if !info.available {
        return Err(if info.err.is_empty() { "عندك آخر نسخة".into() } else { info.err });
    }
    let bytes = client()
        .get(&info.url)
        .send()
        .await
        .map_err(|e| format!("تعذّر التنزيل: {e}"))?
        .error_for_status()
        .map_err(|e| format!("تعذّر التنزيل: {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("تعذّر التنزيل: {e}"))?;
    if bytes.len() < 500_000 || &bytes[..2] != b"MZ" {
        return Err("ملف التحديث مو صحيح".into());
    }
    let p = std::env::temp_dir().join(format!("Daftar-{}-Setup.exe", info.latest));
    std::fs::write(&p, &bytes).map_err(|e| e.to_string())?;
    if let Some(st) = app.try_state::<crate::Ctx>() {
        crate::backup_named(&app, &st.db, "قبل-التحديث");
    }
    std::process::Command::new(&p).args(["/P", "/R"]).spawn().map_err(|e| format!("تعذّر تشغيل التحديث: {e}"))?;
    tokio::time::sleep(Duration::from_millis(600)).await;
    app.exit(0);
    Ok(())
}
