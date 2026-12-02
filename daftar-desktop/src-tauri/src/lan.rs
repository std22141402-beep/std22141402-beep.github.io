//! الشبكة المحلية (LAN): الحاسبة تصير «سيرفر» المحل.
//! أي موبايل أو لابتوب على نفس الشبكة يفتح http://IP:PORT ويشتغل على نفس قاعدة البيانات.
//! كل طلب يحتاج «رمز الشبكة»، والتغييرات توصل للكل فوراً (Server-Sent Events).

use crate::db::{Db, Row};
use axum::{
    body::Body,
    extract::{Query, State},
    http::{header, HeaderMap, StatusCode, Uri},
    response::{
        sse::{Event, KeepAlive, Sse},
        IntoResponse, Response,
    },
    routing::{get, post},
    Json, Router,
};
use futures_util::stream::Stream;
use serde::Deserialize;
use serde_json::json;
use std::convert::Infallible;
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};
use tokio::sync::oneshot;
use tokio_stream::{wrappers::BroadcastStream, StreamExt};

pub struct Lan {
    pub key: RwLock<String>,
    pub port: RwLock<u16>,
    pub err: RwLock<String>,
    stop: Mutex<Option<oneshot::Sender<()>>>,
    fails: Mutex<Vec<Instant>>,
}

impl Lan {
    pub fn new() -> Self {
        Lan {
            key: RwLock::new(String::new()),
            port: RwLock::new(8787),
            err: RwLock::new(String::new()),
            stop: Mutex::new(None),
            fails: Mutex::new(Vec::new()),
        }
    }
    pub fn running(&self) -> bool {
        self.stop.lock().unwrap().is_some()
    }
    pub fn stop(&self) {
        if let Some(tx) = self.stop.lock().unwrap().take() {
            let _ = tx.send(());
        }
    }
}

pub fn new_key() -> String {
    use rand::Rng;
    format!("{:06}", rand::thread_rng().gen_range(0..1_000_000))
}

pub fn ips() -> Vec<String> {
    let mut v: Vec<String> = local_ip_address::list_afinet_netifas()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|(_, ip)| match ip {
            std::net::IpAddr::V4(a) if !a.is_loopback() && !a.is_link_local() && !a.is_unspecified() => Some(a.to_string()),
            _ => None,
        })
        .collect();
    v.sort_by_key(|a| if a.starts_with("192.168.") { 0 } else if a.starts_with("10.") { 1 } else { 2 });
    v.dedup();
    v
}

#[derive(Clone)]
struct Shared {
    db: Arc<Db>,
    lan: Arc<Lan>,
    app: AppHandle,
}

fn authed(s: &Shared, h: &HeaderMap, q: Option<&str>) -> Result<(), Response> {
    {
        let mut f = s.lan.fails.lock().unwrap();
        f.retain(|t| t.elapsed() < Duration::from_secs(60));
        if f.len() >= 20 {
            return Err((StatusCode::TOO_MANY_REQUESTS, "too many attempts").into_response());
        }
    }
    let key = s.lan.key.read().unwrap().clone();
    let got = h.get("x-daftar-key").and_then(|v| v.to_str().ok()).or(q).unwrap_or("");
    if !key.is_empty() && got == key {
        return Ok(());
    }
    s.lan.fails.lock().unwrap().push(Instant::now());
    Err((StatusCode::UNAUTHORIZED, "bad key").into_response())
}

#[derive(Deserialize)]
struct SinceQ {
    since: Option<i64>,
}
#[derive(Deserialize)]
struct KeyQ {
    k: Option<String>,
}
#[derive(Deserialize)]
struct PushBody {
    rows: Vec<Row>,
}

async fn ping() -> impl IntoResponse {
    Json(json!({"app":"daftar","v":1}))
}

async fn pull(State(s): State<Shared>, h: HeaderMap, Query(q): Query<SinceQ>) -> Response {
    if let Err(r) = authed(&s, &h, None) {
        return r;
    }
    match s.db.pull(q.since.unwrap_or(0)) {
        Ok(p) => Json(p).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn push(State(s): State<Shared>, h: HeaderMap, Json(b): Json<PushBody>) -> Response {
    if let Err(r) = authed(&s, &h, None) {
        return r;
    }
    match s.db.write(&b.rows, true, false) {
        Ok(seq) => Json(json!({ "seq": seq })).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn reset(State(s): State<Shared>, h: HeaderMap) -> Response {
    if let Err(r) = authed(&s, &h, None) {
        return r;
    }
    crate::backup_named(&s.app, &s.db, "قبل-الاسترجاع");
    match s.db.reset() {
        Ok(seq) => Json(json!({ "seq": seq })).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn events(State(s): State<Shared>, h: HeaderMap, Query(q): Query<KeyQ>) -> Response {
    if let Err(r) = authed(&s, &h, q.k.as_deref()) {
        return r;
    }
    let rx = s.db.tx.subscribe();
    let st: std::pin::Pin<Box<dyn Stream<Item = Result<Event, Infallible>> + Send>> = Box::pin(
        BroadcastStream::new(rx).filter_map(|m| m.ok()).map(|seq| Ok::<_, Infallible>(Event::default().data(seq.to_string()))),
    );
    Sse::new(st).keep_alive(KeepAlive::new().interval(Duration::from_secs(20))).into_response()
}

/// ملفات التطبيق نفسها (نفس اللي داخل البرنامج) حتى الجهاز الثاني يفتحها من المتصفح
async fn asset(State(s): State<Shared>, uri: Uri) -> Response {
    let mut path = uri.path().trim_start_matches('/').to_string();
    if path.is_empty() {
        path = "index.html".into();
    }
    let Some(a) = s.app.asset_resolver().get(path.clone()) else {
        return (StatusCode::NOT_FOUND, "not found").into_response();
    };
    let mime = a.mime_type().to_string();
    let mut bytes = a.bytes().to_vec();
    if path == "index.html" {
        let html = String::from_utf8_lossy(&bytes).replacen(
            "<script src=\"sync.js\"></script>",
            "<script>window.DAFTAR_LAN=true</script><script src=\"sync.js\"></script>",
            1,
        );
        bytes = html.into_bytes();
    }
    Response::builder()
        .header(header::CONTENT_TYPE, if path.ends_with(".html") { "text/html; charset=utf-8".to_string() } else { mime })
        .header(header::CACHE_CONTROL, "no-cache")
        .body(Body::from(bytes))
        .unwrap()
}

pub async fn start(app: AppHandle, db: Arc<Db>, lan: Arc<Lan>) -> Result<(), String> {
    lan.stop();
    let port = *lan.port.read().unwrap();
    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port))
        .await
        .map_err(|e| format!("ما گدرت أفتح المنفذ {port}: {e}"))?;
    let (tx, rx) = oneshot::channel::<()>();
    *lan.stop.lock().unwrap() = Some(tx);
    *lan.err.write().unwrap() = String::new();
    let sh = Shared { db, lan: lan.clone(), app };
    let r = Router::new()
        .route("/api/ping", get(ping))
        .route("/api/docs", get(pull).post(push))
        .route("/api/reset", post(reset))
        .route("/api/events", get(events))
        .fallback(get(asset))
        .with_state(sh);
    let lan2 = lan.clone();
    tauri::async_runtime::spawn(async move {
        let res = axum::serve(listener, r)
            .with_graceful_shutdown(async move {
                let _ = rx.await;
            })
            .await;
        if let Err(e) = res {
            *lan2.err.write().unwrap() = e.to_string();
        }
    });
    Ok(())
}
