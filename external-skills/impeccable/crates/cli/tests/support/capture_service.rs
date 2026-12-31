//! The host capture service as NATIVE-CAPTURE.md describes it: the engine
//! binary's `capture-server <registered-project> <ready-file>`, a host-generated
//! capability, and a client configured only through the port and capability.
use impeccable::capture_service::RemoteEntryRenderer;
use impeccable_common::seed::random_hex32;
use serde_json::Value;
use std::{
    collections::HashMap,
    io::{Read, Write},
    net::TcpStream,
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

pub struct CaptureService {
    child: Child,
    dir: PathBuf,
    pub port: u16,
    pub key: String,
}
impl CaptureService {
    /// `session` is the host-selected review session (outside the project).
    pub fn start(project: &Path, session: Option<&Path>) -> Self {
        let nonce = format!(
            "{}-{}",
            std::process::id(),
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
        );
        let dir = std::env::temp_dir().join(format!("capture-service-{nonce}"));
        std::fs::create_dir_all(&dir).unwrap();
        let ready = dir.join("ready.json");
        let key = format!("{}{}", random_hex32().expect("OS randomness"), random_hex32().expect("OS randomness"));
        let mut command = Command::new(env!("CARGO_BIN_EXE_impeccable"));
        command
            .arg("capture-server")
            .arg(project)
            .arg(&ready)
            .env("IMPECCABLE_CAPTURE_CAPABILITY", &key)
            .env_remove("IMPECCABLE_COMPONENT_REVIEW_PENDING")
            .env_remove("IMPECCABLE_CAPTURE_REVIEW_SESSION")
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::inherit());
        if let Some(session) = session {
            command.env("IMPECCABLE_CAPTURE_REVIEW_SESSION", session);
        }
        let mut child = command.spawn().expect("start capture-server");
        let started = Instant::now();
        let port = loop {
            if let Some(port) = std::fs::read(&ready)
                .ok()
                .and_then(|b| serde_json::from_slice::<Value>(&b).ok())
                .and_then(|v| v["port"].as_u64())
            {
                break port as u16;
            }
            let failure = match child.try_wait() {
                Ok(Some(status)) => Some(format!("capture-server exited before it was ready: {status}")),
                Err(e) => Some(format!("capture-server status unavailable: {e}")),
                Ok(None) if started.elapsed() > Duration::from_secs(60) => {
                    Some("capture-server never wrote its ready file".into())
                }
                Ok(None) => None,
            };
            if let Some(failure) = failure {
                let _ = child.kill();
                let _ = child.wait();
                let _ = std::fs::remove_dir_all(&dir);
                panic!("{failure}");
            }
            std::thread::sleep(Duration::from_millis(20));
        };
        Self { child, dir, port, key }
    }
    /// The client exactly as build-phase builds it from the host's environment.
    pub fn renderer(&self) -> RemoteEntryRenderer {
        let env = HashMap::from([
            ("IMPECCABLE_CAPTURE_PORT".to_string(), self.port.to_string()),
            ("IMPECCABLE_CAPTURE_CAPABILITY".to_string(), self.key.clone()),
        ]);
        RemoteEntryRenderer::from_env(&env).unwrap().expect("service configured")
    }
    /// A host request (the audit endpoint is the host adapter's, not the client's).
    pub fn post(&self, route: &str, body: &Value) -> Value {
        let body = serde_json::to_vec(body).unwrap();
        let mut stream = TcpStream::connect(("127.0.0.1", self.port)).unwrap();
        stream.set_read_timeout(Some(Duration::from_secs(150))).unwrap();
        write!(
            stream,
            "POST {route} HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Capture-Key: {}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            self.key,
            body.len()
        )
        .unwrap();
        stream.write_all(&body).unwrap();
        let mut bytes = Vec::new();
        stream.take((MAX_RESPONSE + 1) as u64).read_to_end(&mut bytes).unwrap();
        audit_response(&bytes).expect("invalid capture audit response")
    }
}
impl Drop for CaptureService {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
        let _ = std::fs::remove_dir_all(&self.dir);
    }
}

// Only the audit operation uses this test client. Match the server's JSON
// envelope and only expose evidence paths to the test.
const MAX_RESPONSE: usize = 64 * 1024 * 1024 + 8192;

fn audit_response(bytes: &[u8]) -> Option<Value> {
    if bytes.len() > MAX_RESPONSE {
        return None;
    }
    let split = bytes.windows(4).position(|w| w == b"\r\n\r\n").filter(|n| *n < 8192)?;
    let header = std::str::from_utf8(&bytes[..split]).ok()?;
    let body = &bytes[split + 4..];
    if body.len() > 64 * 1024 * 1024 || header != format!(
        "HTTP/1.1 200 Result\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close",
        body.len()
    ) {
        return None;
    }
    // Skip unrelated audit data without building a generic JSON tree.
    if body.iter().find(|b| !b.is_ascii_whitespace()) != Some(&b'{') {
        return None;
    }
    let reply: AuditReply = serde_json::from_slice(body).ok()?;
    reply.ok.then(|| serde_json::json!({"ok": true, "savedEvidence": reply.saved_evidence}))
}

#[derive(serde::Deserialize)]
struct AuditReply {
    ok: bool,
    #[serde(rename = "savedEvidence", deserialize_with = "evidence_paths")]
    saved_evidence: Vec<Value>,
}

fn evidence_paths<'de, D: serde::Deserializer<'de>>(de: D) -> Result<Vec<Value>, D::Error> {
    use serde::de::{Error, SeqAccess, Visitor};

    #[derive(serde::Deserialize)]
    struct Evidence {
        path: String,
    }

    // Derived structs also accept positional arrays. Require JSON objects here.
    struct Object(Evidence);
    impl<'de> serde::Deserialize<'de> for Object {
        fn deserialize<T: serde::Deserializer<'de>>(de: T) -> Result<Self, T::Error> {
            struct Entry;
            impl<'de> Visitor<'de> for Entry {
                type Value = Object;
                fn expecting(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                    f.write_str("an evidence object")
                }
                fn visit_map<M: serde::de::MapAccess<'de>>(self, map: M) -> Result<Object, M::Error> {
                    <Evidence as serde::Deserialize>::deserialize(serde::de::value::MapAccessDeserializer::new(map)).map(Object)
                }
            }
            de.deserialize_map(Entry)
        }
    }

    struct Paths;
    impl<'de> Visitor<'de> for Paths {
        type Value = Vec<Value>;

        fn expecting(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
            f.write_str("at most 4096 evidence paths")
        }

        fn visit_seq<A: SeqAccess<'de>>(self, mut seq: A) -> Result<Self::Value, A::Error> {
            let mut saved = Vec::new();
            while let Some(Object(Evidence { path })) = seq.next_element()? {
                if saved.len() >= 4096 || path.is_empty() || path.len() > 4096
                    || path.chars().any(char::is_control)
                {
                    return Err(A::Error::custom("invalid evidence list or path"));
                }
                saved.push(serde_json::json!({"path": path}));
            }
            Ok(saved)
        }
    }
    de.deserialize_seq(Paths)
}

#[test]
fn audit_response_requires_a_bounded_success_envelope() {
    let frame = |s: &str| format!(
        "HTTP/1.1 200 Result\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        s.len(), s
    );
    let good = frame(r#"{"ok":true,"savedEvidence":[{"path":"receipt.json"}]}"#);
    assert!(audit_response(good.as_bytes()).is_some());
    assert!(audit_response(&good.as_bytes()[..good.len()-1]).is_none());
    assert!(audit_response(frame(r#"{"ok":false,"savedEvidence":[]}"#).as_bytes()).is_none());
    assert!(audit_response(frame(r#"{"ok":true,"savedEvidence":[{}]}"#).as_bytes()).is_none());
    for invalid in [
        r#"[true,[]]"#,
        r#"{"ok":true,"savedEvidence":[["a"]]}"#,
        r#"{"ok":false,"ok":true,"savedEvidence":[]}"#,
        r#"{"ok":true,"savedEvidence":[],"savedEvidence":[]}"#,
        r#"{"ok":true,"savedEvidence":[{"path":"a","path":"b"}]}"#,
        r#"{"ok":true,"savedEvidence":[{"path":"a\nb"}]}"#,
    ] {
        assert!(audit_response(frame(invalid).as_bytes()).is_none());
    }
    let reply = |paths: Vec<Value>| {
        let data = serde_json::json!({"ok": true, "savedEvidence": paths, "extra": [1, 2]});
        audit_response(frame(&data.to_string()).as_bytes())
    };
    let entry = serde_json::json!({"path": "a", "extra": true});
    assert!(reply(vec![entry.clone(); 4097]).is_none());
    let accepted = reply(vec![entry; 4096]).unwrap();
    assert_eq!(accepted["savedEvidence"][0], serde_json::json!({"path": "a"}));
    assert!(reply(vec![serde_json::json!({"path": "a".repeat(4097)})]).is_none());
}
