//! المزامنة ويا السحابة (Supabase / PostgreSQL): الشغل كله محلي (SQLite)،
//! وبالخلفية كل كم ثانية يرسل اللي تغيّر ويسحب تغييرات الأجهزة الثانية.
//! إذا ماكو إنترنت يكمل عادي ويرسل بعدين.

use crate::db::{now_ms, Db, Pull, Row};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::Notify;

#[derive(Serialize, Deserialize, Clone, Default, Debug)]
pub struct Cfg {
    #[serde(default)]
    pub on: bool,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub key: String,
    #[serde(default)]
    pub shop: String,
    #[serde(default)]
    pub secret: String,
}

pub fn cfg(db: &Db) -> Cfg {
    serde_json::from_value(db.kv_json("cloud")).unwrap_or_default()
}

fn set_status(db: &Db, ok: bool, err: &str) {
    let s = json!({"ok": ok, "err": err, "at": now_ms(), "pending": db.dirty_count()});
    db.kv_set("cloud_status", &s.to_string());
}

async fn rpc(cl: &reqwest::Client, c: &Cfg, f: &str, mut body: Value) -> Result<Value, String> {
    body["p_shop"] = json!(c.shop);
    body["p_secret"] = json!(c.secret);
    let url = format!("{}/rest/v1/rpc/{}", c.url.trim_end_matches('/'), f);
    let r = cl
        .post(url)
        .header("apikey", &c.key)
        .header("Authorization", format!("Bearer {}", c.key))
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("ماكو اتصال بالسحابة: {e}"))?;
    let st = r.status();
    let t = r.text().await.unwrap_or_default();
    if !st.is_success() {
        if t.contains("bad_secret") {
            return Err("رمز المحل السري غلط".into());
        }
        if st.as_u16() == 404 {
            return Err("قاعدة السحابة ما مجهّزة: شغّل schema.sql بمشروع Supabase".into());
        }
        return Err(format!("السحابة رجّعت {st}: {}", t.chars().take(160).collect::<String>()));
    }
    serde_json::from_str(&t).map_err(|e| e.to_string())
}

async fn once(cl: &reqwest::Client, db: &Db, c: &Cfg) -> Result<(), String> {
    // 1) إرسال التغييرات المحلية
    loop {
        let d = db.dirty(400).map_err(|e| e.to_string())?;
        if d.is_empty() {
            break;
        }
        let rows: Vec<&Row> = d.iter().map(|(r, _)| r).collect();
        rpc(cl, c, "daftar_push", json!({ "p_rows": rows })).await?;
        let done: Vec<(String, String, i64)> = d.iter().map(|(r, s)| (r.col.clone(), r.id.clone(), *s)).collect();
        db.mark_clean(&done).map_err(|e| e.to_string())?;
        if d.len() < 400 {
            break;
        }
    }
    // 2) سحب تغييرات الأجهزة الثانية
    let key = format!("cloud_seq:{}|{}", c.url, c.shop);
    let mut since: i64 = db.kv_get(&key).and_then(|s| s.parse().ok()).unwrap_or(0);
    loop {
        let v = rpc(cl, c, "daftar_pull", json!({ "p_since": since })).await?;
        let p: Pull = serde_json::from_value(v).map_err(|e| e.to_string())?;
        let n = p.rows.len();
        if n > 0 {
            db.write(&p.rows, false, true).map_err(|e| e.to_string())?;
        }
        since = p.seq.max(since);
        db.kv_set(&key, &since.to_string());
        if n < 2000 {
            break;
        }
    }
    Ok(())
}

pub async fn run(db: Arc<Db>, kick: Arc<Notify>) {
    let cl = reqwest::Client::builder()
        .timeout(Duration::from_secs(25))
        .connect_timeout(Duration::from_secs(8))
        .build()
        .expect("http client");
    loop {
        tokio::select! {
            _ = tokio::time::sleep(Duration::from_secs(6)) => {},
            _ = kick.notified() => { tokio::time::sleep(Duration::from_millis(700)).await; },
        }
        let c = cfg(&db);
        if !c.on || c.url.is_empty() || c.shop.is_empty() {
            continue;
        }
        match once(&cl, &db, &c).await {
            Ok(()) => set_status(&db, true, ""),
            Err(e) => set_status(&db, false, &e),
        }
    }
}
