//! دفتر للحاسبة (Windows / macOS) — Tauri 2 (Rust)
//! • الواجهة: نفس تطبيق دفتر بالضبط (كل الميزات)، مدمجة داخل البرنامج وتشتغل بدون إنترنت.
//! • البيانات: SQLite على الجهاز (db.rs) + نسخة احتياطية تلقائية يومية بمجلد المستندات.
//! • الشبكة المحلية: الحاسبة تصير سيرفر للمحل (lan.rs).
//! • السحابة: مزامنة ويا Supabase / PostgreSQL للوصول من أي مكان (cloud.rs).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cloud;
mod db;
mod lan;
mod updater;

use base64::Engine;
use serde_json::{json, Value};
use std::path::PathBuf;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::sync::Notify;

pub struct Ctx {
    db: Arc<db::Db>,
    lan: Arc<lan::Lan>,
    kick: Arc<Notify>,
    docs: PathBuf,
}

type R<T> = Result<T, String>;
fn es<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

fn docs_dir(app: &AppHandle) -> PathBuf {
    let base = app.path().document_dir().or_else(|_| app.path().home_dir()).unwrap_or_else(|_| PathBuf::from("."));
    let d = base.join("Daftar");
    let _ = std::fs::create_dir_all(d.join("backups"));
    d
}

pub fn backup_named(app: &AppHandle, db: &db::Db, tag: &str) -> Option<PathBuf> {
    if !db.has_data() {
        return None;
    }
    let dir = docs_dir(app).join("backups");
    let now = chrono::Local::now();
    let name = format!("daftar-{}-{}.json", now.format("%Y-%m-%d_%H-%M"), tag);
    let p = dir.join(name);
    let j = db.backup_json().ok()?;
    std::fs::write(&p, j).ok()?;
    Some(p)
}

/// نسخة كل يوم (وتبقى آخر 30 نسخة يومية)
fn daily_backup(app: &AppHandle, db: &db::Db) {
    let dir = docs_dir(app).join("backups");
    let today = chrono::Local::now().format("%Y-%m-%d").to_string();
    let exists = std::fs::read_dir(&dir)
        .map(|r| r.flatten().any(|e| {
            let n = e.file_name().to_string_lossy().to_string();
            n.starts_with(&format!("daftar-{today}")) && n.contains("-يومية")
        }))
        .unwrap_or(false);
    if !exists {
        backup_named(app, db, "يومية");
    }
    if let Ok(rd) = std::fs::read_dir(&dir) {
        let mut v: Vec<PathBuf> = rd.flatten().map(|e| e.path()).filter(|p| p.to_string_lossy().contains("-يومية")).collect();
        v.sort();
        while v.len() > 30 {
            let _ = std::fs::remove_file(v.remove(0));
        }
    }
}

// ===== أوامر الواجهة =====
#[tauri::command]
fn docs_pull(st: State<Ctx>, since: i64) -> R<db::Pull> {
    st.db.pull(since).map_err(es)
}

#[tauri::command]
fn docs_push(st: State<Ctx>, rows: Vec<db::Row>) -> R<Value> {
    let s = st.db.write(&rows, true, false).map_err(es)?;
    Ok(json!({ "seq": s }))
}

#[tauri::command]
fn docs_reset(app: AppHandle, st: State<Ctx>) -> R<Value> {
    backup_named(&app, &st.db, "قبل-الاسترجاع");
    let s = st.db.reset().map_err(es)?;
    Ok(json!({ "seq": s }))
}

#[tauri::command]
fn sys_info(app: AppHandle, st: State<Ctx>) -> Value {
    let c = cloud::cfg(&st.db);
    json!({
        "version": app.package_info().version.to_string(),
        "db_path": st.db.path.to_string_lossy(),
        "backups_dir": st.docs.join("backups").to_string_lossy(),
        "lan": {
            "on": st.lan.running(),
            "port": *st.lan.port.read().unwrap(),
            "key": st.lan.key.read().unwrap().clone(),
            "ips": lan::ips(),
            "err": st.lan.err.read().unwrap().clone(),
        },
        "cloud": { "on": c.on, "url": c.url, "key": c.key, "shop": c.shop, "secret": c.secret },
        "cloud_status": st.db.kv_json("cloud_status"),
    })
}

fn save_lan_cfg(st: &Ctx, on: bool) {
    let cfg = json!({ "on": on, "port": *st.lan.port.read().unwrap(), "key": st.lan.key.read().unwrap().clone() });
    st.db.kv_set("lan", &cfg.to_string());
}

#[tauri::command]
async fn lan_set(app: AppHandle, st: State<'_, Ctx>, on: bool, regen: bool) -> R<()> {
    if regen || st.lan.key.read().unwrap().is_empty() {
        *st.lan.key.write().unwrap() = lan::new_key();
    }
    if on {
        if !st.lan.running() {
            lan::start(app.clone(), st.db.clone(), st.lan.clone()).await?;
        }
    } else {
        st.lan.stop();
    }
    save_lan_cfg(&st, on);
    Ok(())
}

#[tauri::command]
fn cloud_set(st: State<Ctx>, cfg: cloud::Cfg) -> R<()> {
    if cfg.on {
        if !cfg.url.starts_with("https://") || cfg.key.is_empty() || cfg.shop.trim().is_empty() || cfg.secret.len() < 6 {
            return Err("أكمل بيانات السحابة: الرابط (https) والمفتاح ورمز المحل، والرمز السري 6 أحرف أو أكثر".into());
        }
    }
    let old = cloud::cfg(&st.db);
    let mut c = cfg.clone();
    if !c.on {
        c = cloud::Cfg { on: false, ..old };
    }
    st.db.kv_set("cloud", &serde_json::to_string(&c).map_err(es)?);
    st.kick.notify_one();
    Ok(())
}

#[tauri::command]
fn cloud_sync_now(st: State<Ctx>) {
    st.kick.notify_one();
}

#[tauri::command]
fn backup_now(app: AppHandle, st: State<Ctx>) -> R<String> {
    backup_named(&app, &st.db, "يدوية")
        .map(|p| p.to_string_lossy().to_string())
        .ok_or_else(|| "ماكو بيانات بعد حتى تنحفظ".to_string())
}

fn reveal(p: &std::path::Path) {
    #[cfg(target_os = "windows")]
    let _ = std::process::Command::new("explorer").arg(p).spawn();
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg(p).spawn();
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let _ = std::process::Command::new("xdg-open").arg(p).spawn();
}

#[tauri::command]
fn open_dir(st: State<Ctx>, which: String) {
    let p = if which == "backups" { st.docs.join("backups") } else { st.docs.clone() };
    reveal(&p);
}

/// حفظ ملف (نسخة احتياطية، Excel، PDF...) بمجلد المستندات/Daftar
#[tauri::command]
fn save_file(st: State<Ctx>, name: String, b64: String) -> R<String> {
    let clean: String = name
        .chars()
        .map(|c| if "\\/:*?\"<>|".contains(c) || c.is_control() { '_' } else { c })
        .collect::<String>()
        .trim()
        .trim_start_matches('.')
        .to_string();
    let clean = if clean.is_empty() { "daftar-file".to_string() } else { clean };
    let bytes = base64::engine::general_purpose::STANDARD.decode(b64.as_bytes()).map_err(es)?;
    let mut p = st.docs.join(&clean);
    let mut n = 1;
    while p.exists() {
        let stem = std::path::Path::new(&clean).file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
        let ext = std::path::Path::new(&clean).extension().map(|s| format!(".{}", s.to_string_lossy())).unwrap_or_default();
        p = st.docs.join(format!("{stem} ({n}){ext}"));
        n += 1;
    }
    std::fs::write(&p, bytes).map_err(es)?;
    #[cfg(target_os = "windows")]
    let _ = std::process::Command::new("explorer").arg("/select,").arg(&p).spawn();
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg("-R").arg(&p).spawn();
    Ok(p.to_string_lossy().to_string())
}

#[tauri::command]
fn update_info(st: State<updater::Upd>) -> updater::Info {
    st.0.lock().unwrap().clone()
}

#[tauri::command]
async fn update_check(app: AppHandle) -> R<updater::Info> {
    Ok(updater::check(&app).await)
}

#[tauri::command]
async fn update_now(app: AppHandle) -> R<()> {
    updater::install(app).await
}

#[tauri::command]
fn print_page(window: tauri::WebviewWindow) -> R<()> {
    window.print().map_err(es)
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let h = app.handle().clone();
            let data = app.path().app_data_dir().expect("app data dir");
            std::fs::create_dir_all(&data)?;
            let db = Arc::new(db::Db::open(&data.join("daftar.db")).map_err(|e| e.to_string())?);
            let lan = Arc::new(lan::Lan::new());
            let kick = Arc::new(Notify::new());
            let docs = docs_dir(&h);

            // إعدادات الشبكة المحفوظة
            let lc = db.kv_json("lan");
            let key = lc["key"].as_str().map(|s| s.to_string()).filter(|s| !s.is_empty()).unwrap_or_else(lan::new_key);
            *lan.key.write().unwrap() = key;
            if let Some(p) = lc["port"].as_u64() {
                *lan.port.write().unwrap() = p as u16;
            }
            if lc["on"].as_bool().unwrap_or(false) {
                let (h2, d2, l2) = (h.clone(), db.clone(), lan.clone());
                tauri::async_runtime::spawn(async move {
                    if let Err(e) = lan::start(h2, d2, l2.clone()).await {
                        *l2.err.write().unwrap() = e;
                    }
                });
            }

            // كل تغيير بالقاعدة: نبلّغ الواجهة (حتى تسحب تغييرات الموبايلات والسحابة) ونحرّك المزامنة
            {
                let mut rx = db.tx.subscribe();
                let (h2, k2) = (h.clone(), kick.clone());
                tauri::async_runtime::spawn(async move {
                    loop {
                        match rx.recv().await {
                            Ok(seq) => {
                                let _ = h2.emit("docs-changed", seq);
                                k2.notify_one();
                            }
                            Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => {
                                let _ = h2.emit("docs-changed", 0);
                            }
                            Err(_) => break,
                        }
                    }
                });
            }
            tauri::async_runtime::spawn(cloud::run(db.clone(), kick.clone()));

            // نسخ احتياطية تلقائية + تنظيف المحذوف القديم
            {
                let (h2, d2) = (h.clone(), db.clone());
                tauri::async_runtime::spawn(async move {
                    tokio::time::sleep(std::time::Duration::from_secs(15)).await;
                    loop {
                        daily_backup(&h2, &d2);
                        d2.vacuum_deleted(90 * 24 * 3600 * 1000);
                        tokio::time::sleep(std::time::Duration::from_secs(3 * 3600)).await;
                    }
                });
            }

            app.manage(Ctx { db, lan, kick, docs });
            app.manage(updater::Upd(std::sync::Mutex::new(updater::Info { current: h.package_info().version.to_string(), supported: cfg!(target_os = "windows"), ..Default::default() })));
            tauri::async_runtime::spawn(updater::run(h.clone()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            docs_pull, docs_push, docs_reset, sys_info, lan_set, cloud_set, cloud_sync_now, backup_now, open_dir, save_file, print_page, update_info, update_check, update_now
        ])
        .on_window_event(|w, e| {
            if let tauri::WindowEvent::CloseRequested { .. } = e {
                if let Some(st) = w.app_handle().try_state::<Ctx>() {
                    daily_backup(w.app_handle(), &st.db);
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Daftar");
}
