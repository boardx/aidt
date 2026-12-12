//! Alibaba Cloud Bailian (DashScope) Qwen3-TTS narrator with on-disk cache and graceful local fallback.
use serde_json::{json, Value};
use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::time::Duration;

pub const MODEL: &str = "qwen3-tts-flash";
const ENDPOINT: &str = "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation";

/// Supported Bailian voice ids (lower-case, prefixed "bl:" on the wire).
pub const VOICES: &[&str] = &[
    "cherry", "ethan", "serena", "elias", "neil", "vincent", "arthur", "kai", "moon", "maia", "seren", "nofish",
    "jennifer", "dylan", "sunny", "eric", "jada", "rocky", "kiki",
];

fn settings_path(data_dir: &Path) -> PathBuf {
    data_dir.parent().unwrap_or_else(|| Path::new(".")).join("cloud-voice.json")
}

fn home_env_file() -> Option<PathBuf> {
    std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(|h| PathBuf::from(h).join(".aidt").join("dashscope.env"))
}

/// Returns (api_key, source)
pub fn load_key(data_dir: &Path) -> Option<(String, &'static str)> {
    if let Ok(raw) = fs::read_to_string(settings_path(data_dir)) {
        if let Ok(v) = serde_json::from_str::<Value>(&raw) {
            if let Some(k) = v.get("dashscopeApiKey").and_then(|x| x.as_str()).map(str::trim).filter(|k| !k.is_empty()) {
                return Some((k.to_string(), "settings"));
            }
        }
    }
    if let Ok(k) = std::env::var("DASHSCOPE_API_KEY") {
        let k = k.trim().trim_matches('"').to_string();
        if !k.is_empty() {
            return Some((k, "env"));
        }
    }
    if let Some(p) = home_env_file() {
        if let Ok(raw) = fs::read_to_string(p) {
            for line in raw.lines() {
                let line = line.trim().trim_start_matches("export ").trim();
                if let Some(rest) = line.strip_prefix("DASHSCOPE_API_KEY=") {
                    let k = rest.trim().trim_matches('"').trim_matches('\'').to_string();
                    if !k.is_empty() {
                        return Some((k, "file"));
                    }
                }
            }
        }
    }
    None
}

pub fn save_key(data_dir: &Path, key: &str) -> Result<(), String> {
    let p = settings_path(data_dir);
    if key.trim().is_empty() {
        let _ = fs::remove_file(&p);
        return Ok(());
    }
    fs::write(&p, serde_json::to_vec_pretty(&json!({ "dashscopeApiKey": key.trim() })).unwrap_or_default()).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&p, fs::Permissions::from_mode(0o600));
    }
    Ok(())
}

pub fn mask(key: &str) -> String {
    let n = key.chars().count();
    if n <= 8 {
        return "****".into();
    }
    let head: String = key.chars().take(3).collect();
    let tail: String = key.chars().skip(n - 4).collect();
    format!("{head}…{tail}")
}

pub fn status(data_dir: &Path) -> Value {
    match load_key(data_dir) {
        Some((k, src)) => json!({ "configured": true, "source": src, "masked": mask(&k), "model": MODEL, "voices": VOICES }),
        None => json!({ "configured": false, "model": MODEL, "voices": VOICES }),
    }
}

fn cache_dir(data_dir: &Path) -> PathBuf {
    let d = data_dir.parent().unwrap_or_else(|| Path::new(".")).join("tts-cache").join("bailian");
    let _ = fs::create_dir_all(&d);
    d
}

fn voice_name(id: &str) -> String {
    let id = id.trim().trim_start_matches("bl:").to_lowercase();
    let id = if VOICES.contains(&id.as_str()) { id } else { "cherry".to_string() };
    let mut c = id.chars();
    match c.next() {
        Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
        None => "Cherry".into(),
    }
}

pub async fn synthesize(data_dir: &Path, text: &str, voice: &str, english: bool) -> Result<Vec<u8>, String> {
    let (key, _) = load_key(data_dir).ok_or("未配置阿里云百炼 API Key")?;
    let vname = voice_name(voice);
    let mut h = DefaultHasher::new();
    (MODEL, &vname, text).hash(&mut h);
    let cache_file = cache_dir(data_dir).join(format!("{:016x}.wav", h.finish()));
    if let Ok(bytes) = fs::read(&cache_file) {
        if bytes.len() > 1000 {
            return Ok(bytes);
        }
    }
    let client = reqwest::Client::builder().timeout(Duration::from_secs(40)).build().map_err(|e| e.to_string())?;
    let body = json!({
        "model": MODEL,
        "input": { "text": text, "voice": vname, "language_type": if english { "English" } else { "Chinese" } }
    });
    let resp = client.post(ENDPOINT).bearer_auth(&key).json(&body).send().await.map_err(|e| format!("百炼语音请求失败：{e}"))?;
    let status = resp.status();
    let v: Value = resp.json().await.map_err(|e| format!("百炼语音响应解析失败：{e}"))?;
    if !status.is_success() {
        return Err(format!(
            "百炼语音合成失败（{}）：{}",
            status.as_u16(),
            v.get("message").and_then(|m| m.as_str()).unwrap_or("未知错误")
        ));
    }
    let url = v.pointer("/output/audio/url").and_then(|u| u.as_str()).ok_or("百炼语音未返回音频地址")?;
    let bytes = client.get(url).send().await.map_err(|e| format!("下载百炼音频失败：{e}"))?.bytes().await.map_err(|e| e.to_string())?.to_vec();
    if bytes.len() < 1000 {
        return Err("百炼返回的音频为空".into());
    }
    let _ = fs::write(&cache_file, &bytes);
    Ok(bytes)
}
