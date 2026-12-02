//! قاعدة البيانات المحلية (SQLite): كل سجل (مادة، فاتورة، زبون...) صف مستقل.
//! seq رقم يزيد مع كل تغيير حتى الأجهزة تسحب «شنو تغيّر من آخر مرة» بس.
//! dirty = تغيير محلي ما وصل للسحابة بعد.

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::sync::broadcast;

pub const COLS: &[&str] = &["items", "parties", "inv", "vou", "exp", "chq", "app"];

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Row {
    pub col: String,
    pub id: String,
    #[serde(default)]
    pub data: Value,
    #[serde(default)]
    pub deleted: bool,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct Pull {
    pub seq: i64,
    pub rows: Vec<Row>,
}

pub struct Db {
    conn: Mutex<Connection>,
    pub tx: broadcast::Sender<i64>,
    pub path: PathBuf,
}

pub fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

fn ok_row(r: &Row) -> bool {
    COLS.contains(&r.col.as_str()) && !r.id.is_empty() && r.id.len() <= 64
}

impl Db {
    pub fn open(path: &Path) -> rusqlite::Result<Db> {
        let c = Connection::open(path)?;
        c.execute_batch(
            "PRAGMA journal_mode=WAL;
             PRAGMA synchronous=NORMAL;
             PRAGMA busy_timeout=5000;
             CREATE TABLE IF NOT EXISTS docs(
               col TEXT NOT NULL,
               id TEXT NOT NULL,
               data TEXT,
               deleted INTEGER NOT NULL DEFAULT 0,
               seq INTEGER NOT NULL,
               dirty INTEGER NOT NULL DEFAULT 1,
               updated_at INTEGER NOT NULL,
               PRIMARY KEY(col,id));
             CREATE INDEX IF NOT EXISTS docs_seq ON docs(seq);
             CREATE INDEX IF NOT EXISTS docs_dirty ON docs(dirty);
             CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL);",
        )?;
        let (tx, _) = broadcast::channel(256);
        Ok(Db { conn: Mutex::new(c), tx, path: path.to_path_buf() })
    }

    fn top(c: &Connection) -> rusqlite::Result<i64> {
        c.query_row("SELECT COALESCE(MAX(seq),0) FROM docs", [], |r| r.get(0))
    }

    /// كل اللي تغيّر بعد since (أول مرة since=0 يرجع كل البيانات بدون المحذوف)
    pub fn pull(&self, since: i64) -> rusqlite::Result<Pull> {
        let c = self.conn.lock().unwrap();
        let mut st = c.prepare("SELECT col,id,data,deleted FROM docs WHERE seq>?1 ORDER BY seq")?;
        let mut rows = Vec::new();
        let it = st.query_map([since], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, Option<String>>(2)?, r.get::<_, i64>(3)? != 0))
        })?;
        for x in it {
            let (col, id, data, deleted) = x?;
            if since == 0 && deleted {
                continue;
            }
            let data = data.and_then(|d| serde_json::from_str(&d).ok()).unwrap_or(Value::Null);
            rows.push(Row { col, id, data, deleted });
        }
        let seq = Self::top(&c)?.max(since);
        Ok(Pull { seq, rows })
    }

    /// كتابة سجلات. dirty=true للتغييرات المحلية (تنرسل للسحابة)، false للجاية من السحابة.
    /// keep_dirty=true: إذا السجل عنده تغيير محلي ما انرسل، ما ينكتب فوگه.
    pub fn write(&self, rows: &[Row], dirty: bool, keep_dirty: bool) -> rusqlite::Result<i64> {
        let mut c = self.conn.lock().unwrap();
        let tx = c.transaction()?;
        let start = Self::top(&tx)?;
        let mut s = start;
        let now = now_ms();
        for r in rows.iter().filter(|r| ok_row(r)) {
            let del = r.deleted || r.data.is_null();
            let data = if del { None } else { Some(serde_json::to_string(&r.data).unwrap_or_default()) };
            let cur: Option<(Option<String>, i64, i64)> = tx
                .query_row("SELECT data,deleted,dirty FROM docs WHERE col=?1 AND id=?2", params![r.col, r.id], |x| {
                    Ok((x.get(0)?, x.get(1)?, x.get(2)?))
                })
                .optional()?;
            if let Some((cd, cdel, cdirty)) = &cur {
                if keep_dirty && *cdirty != 0 {
                    continue;
                }
                if (*cdel != 0) == del && *cd == data {
                    if !dirty && *cdirty != 0 {
                        tx.execute("UPDATE docs SET dirty=0 WHERE col=?1 AND id=?2", params![r.col, r.id])?;
                    }
                    continue;
                }
            } else if del {
                continue;
            }
            s += 1;
            tx.execute(
                "INSERT INTO docs(col,id,data,deleted,seq,dirty,updated_at) VALUES(?1,?2,?3,?4,?5,?6,?7)
                 ON CONFLICT(col,id) DO UPDATE SET data=excluded.data,deleted=excluded.deleted,seq=excluded.seq,dirty=excluded.dirty,updated_at=excluded.updated_at",
                params![r.col, r.id, data, del as i64, s, dirty as i64, now],
            )?;
        }
        tx.commit()?;
        if s > start {
            let _ = self.tx.send(s);
        }
        Ok(s)
    }

    /// استرجاع نسخة: كل السجلات تنحذف (والحذف يوصل للسحابة والأجهزة)، وبعدها التطبيق يرفع النسخة
    pub fn reset(&self) -> rusqlite::Result<i64> {
        let mut c = self.conn.lock().unwrap();
        let tx = c.transaction()?;
        let start = Self::top(&tx)?;
        let mut s = start;
        let keys: Vec<(String, String)> = {
            let mut st = tx.prepare("SELECT col,id FROM docs WHERE deleted=0 ORDER BY seq")?;
            let v = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<Vec<_>, _>>()?;
            v
        };
        let now = now_ms();
        for (col, id) in keys {
            s += 1;
            tx.execute(
                "UPDATE docs SET data=NULL,deleted=1,dirty=1,seq=?1,updated_at=?2 WHERE col=?3 AND id=?4",
                params![s, now, col, id],
            )?;
        }
        tx.commit()?;
        if s > start {
            let _ = self.tx.send(s);
        }
        Ok(s)
    }

    pub fn dirty(&self, limit: i64) -> rusqlite::Result<Vec<(Row, i64)>> {
        let c = self.conn.lock().unwrap();
        let mut st = c.prepare("SELECT col,id,data,deleted,seq FROM docs WHERE dirty=1 ORDER BY seq LIMIT ?1")?;
        let v = st
            .query_map([limit], |r| {
                let data: Option<String> = r.get(2)?;
                Ok((
                    Row {
                        col: r.get(0)?,
                        id: r.get(1)?,
                        data: data.and_then(|d| serde_json::from_str(&d).ok()).unwrap_or(Value::Null),
                        deleted: r.get::<_, i64>(3)? != 0,
                    },
                    r.get::<_, i64>(4)?,
                ))
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(v)
    }

    pub fn dirty_count(&self) -> i64 {
        let c = self.conn.lock().unwrap();
        c.query_row("SELECT COUNT(*) FROM docs WHERE dirty=1", [], |r| r.get(0)).unwrap_or(0)
    }

    pub fn mark_clean(&self, done: &[(String, String, i64)]) -> rusqlite::Result<()> {
        let mut c = self.conn.lock().unwrap();
        let tx = c.transaction()?;
        for (col, id, seq) in done {
            tx.execute("UPDATE docs SET dirty=0 WHERE col=?1 AND id=?2 AND seq=?3", params![col, id, seq])?;
        }
        tx.commit()
    }

    /// كل السجلات المحذوفة تبقى صفوف حتى الحذف يوصل للكل. هاي تشيل المحذوف القديم اللي وصل.
    pub fn vacuum_deleted(&self, older_than_ms: i64) {
        let c = self.conn.lock().unwrap();
        let _ = c.execute("DELETE FROM docs WHERE deleted=1 AND dirty=0 AND updated_at<?1", [now_ms() - older_than_ms]);
    }

    pub fn kv_get(&self, k: &str) -> Option<String> {
        let c = self.conn.lock().unwrap();
        c.query_row("SELECT v FROM kv WHERE k=?1", [k], |r| r.get(0)).optional().ok().flatten()
    }

    pub fn kv_set(&self, k: &str, v: &str) {
        let c = self.conn.lock().unwrap();
        let _ = c.execute("INSERT INTO kv(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=excluded.v", params![k, v]);
    }

    pub fn kv_json(&self, k: &str) -> Value {
        self.kv_get(k).and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(Value::Null)
    }

    /// نسخة احتياطية بنفس صيغة نسخ التطبيق (تنفتح من «استرجاع نسخة» بأي جهاز)
    pub fn backup_json(&self) -> rusqlite::Result<String> {
        let p = self.pull(0)?;
        let mut data = Map::new();
        for g in ["items", "parties", "inv", "vou", "exp", "chq"] {
            let mut v: Vec<&Row> = p.rows.iter().filter(|r| r.col == g).collect();
            v.sort_by(|a, b| {
                let x = a.id.parse::<f64>().unwrap_or(0.0);
                let y = b.id.parse::<f64>().unwrap_or(0.0);
                x.partial_cmp(&y).unwrap_or(std::cmp::Ordering::Equal)
            });
            data.insert(g.to_string(), Value::Array(v.into_iter().map(|r| r.data.clone()).collect()));
        }
        if let Some(m) = p.rows.iter().find(|r| r.col == "app" && r.id == "meta") {
            if let Value::Object(o) = &m.data {
                for (k, v) in o {
                    data.insert(k.clone(), v.clone());
                }
            }
        }
        let co = data.get("co").cloned().unwrap_or(Value::String(String::new()));
        let out = serde_json::json!({
            "app": "daftar", "v": 2,
            "at": chrono::Utc::now().to_rfc3339(),
            "co": co, "src": "desktop", "data": Value::Object(data)
        });
        Ok(out.to_string())
    }

    pub fn has_data(&self) -> bool {
        let c = self.conn.lock().unwrap();
        c.query_row("SELECT COUNT(*) FROM docs WHERE deleted=0", [], |r| r.get::<_, i64>(0)).unwrap_or(0) > 0
    }
}
