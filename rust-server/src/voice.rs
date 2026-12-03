use base64::Engine;
use reqwest::Client;
use serde_json::{json, Value};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;
use uuid::Uuid;

static MANAGED_VOICE: Mutex<Option<(u16, Child)>> = Mutex::new(None);
const MODEL_LABEL: &str = "MiniCPM-o 4.5 (4-bit · ~5.5GB)";

fn loopback_client(timeout_secs: u64) -> Client {
    Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(timeout_secs))
        .build()
        .unwrap_or_else(|_| Client::new())
}

pub fn find_kokoro_runtime(root_dir: &Path) -> Option<(PathBuf, PathBuf)> {
    let mut dirs: Vec<PathBuf> = Vec::new();
    if let Ok(env_dir) = std::env::var("AIDT_SPEECH_RUNTIME") {
        if !env_dir.trim().is_empty() {
            dirs.push(PathBuf::from(env_dir));
        }
    }
    dirs.push(root_dir.join("speech-output"));
    if let Some(p) = root_dir.parent() {
        dirs.push(p.join("speech-output"));
    }
    dirs.push(PathBuf::from("/Applications/FutureLab.app/Contents/Resources/speech-output"));

    for d in dirs {
        let bin = d.join("futurelab-kokoro");
        if bin.is_file() {
            return Some((d, bin));
        }
    }
    None
}

pub async fn check_voice_engine(root_dir: &Path, port: u16) -> Value {
    let client = loopback_client(3);
    if let Ok(res) = client.get(format!("http://127.0.0.1:{port}/health")).send().await {
        if res.status().is_success() {
            if let Ok(info) = res.json::<Value>().await {
                let model = info
                    .get("model")
                    .and_then(|v| v.as_str())
                    .unwrap_or(MODEL_LABEL);
                return json!({
                    "ok": true,
                    "mode": "minicpm-o-4.5-4bit",
                    "port": port,
                    "model": model,
                    "duplex": true,
                    "kokoroReady": find_kokoro_runtime(root_dir).is_some(),
                    "message": format!("全双工语音就绪 · {model}")
                });
            }
        }
    }

    let kokoro_ready = find_kokoro_runtime(root_dir).is_some();
    #[cfg(target_os = "windows")]
    let has_native_tts = true;
    #[cfg(not(target_os = "windows"))]
    let has_native_tts = Path::new("/usr/bin/say").is_file();
    json!({
        "ok": false,
        "mode": if kokoro_ready { "kokoro-v1.1-zh" } else if has_native_tts { "fallback-local-speech" } else { "browser-speech" },
        "port": port,
        "model": if kokoro_ready { "Kokoro v1.1-zh (开源神经中文语音 · 音色 zf_001)" } else { MODEL_LABEL },
        "duplex": false,
        "kokoroReady": kokoro_ready,
        "message": if kokoro_ready {
            format!("开源神经语音 Kokoro v1.1-zh 已就绪（MiniCPM-o 4.5 全双工端口 {port} 未启动）")
        } else {
            format!("未检测到 127.0.0.1:{port} 的 MiniCPM-o 4.5 (4-bit) 服务，当前使用本机语音兜底模式")
        }
    })
}

pub async fn start_minicpm_voice(root_dir: &Path, port: u16) -> Result<Value, String> {
    let existing = check_voice_engine(root_dir, port).await;
    if existing.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
        return Ok(existing);
    }
    let script = root_dir.join("voice").join("minicpm_o_server.py");
    if !script.is_file() {
        return Err("缺少 voice/minicpm_o_server.py 启动脚本。".to_string());
    }
    {
        let mut guard = MANAGED_VOICE.lock().map_err(|_| "锁异常".to_string())?;
        if let Some((bound, child)) = guard.as_mut() {
            if *bound != port {
                let _ = child.kill();
                let _ = child.wait();
                *guard = None;
            }
        }
        if guard.is_none() {
            #[cfg(target_os = "windows")]
            let py_bin = {
                let mut found = "python".to_string();
                if let Some(path_os) = std::env::var_os("PATH") {
                    for dir in std::env::split_paths(&path_os) {
                        if dir.to_string_lossy().to_lowercase().contains("windowsapps") {
                            continue;
                        }
                        let cand = dir.join("python.exe");
                        if cand.is_file() {
                            found = cand.to_string_lossy().to_string();
                            break;
                        }
                    }
                }
                found
            };
            #[cfg(not(target_os = "windows"))]
            let py_bin = "python3".to_string();

            let mut cmd = Command::new(&py_bin);
            cmd.arg(&script)
                .arg("--host")
                .arg("127.0.0.1")
                .arg("--port")
                .arg(port.to_string())
                .env("PYTHONUNBUFFERED", "1")
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null());
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x08000000;
                cmd.creation_flags(CREATE_NO_WINDOW);
            }
            let child = cmd
                .spawn()
                .map_err(|e| format!("启动 MiniCPM-o 4.5 失败：{e}"))?;
            *guard = Some((port, child));
        }
    }
    for _ in 0..20 {
        tokio::time::sleep(Duration::from_millis(400)).await;
        let st = check_voice_engine(root_dir, port).await;
        if st.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
            return Ok(st);
        }
    }
    Err(format!(
        "未能在端口 {port} 连接到 MiniCPM-o 4.5 (4-bit) 服务。请先在「模型管理」下载模型并按 voice/README.md 安装依赖，期间可继续使用 Kokoro 开源神经语音。"
    ))
}

pub async fn duplex_turn_minicpm(
    port: u16,
    audio_b64: &str,
    system_prompt: &str,
    step_context: &str,
) -> Result<Value, String> {
    let client = loopback_client(120);
    let res = client
        .post(format!("http://127.0.0.1:{port}/api/duplex"))
        .json(&json!({
            "audio_base64": audio_b64,
            "system_prompt": system_prompt,
            "step_context": step_context
        }))
        .send()
        .await
        .map_err(|e| format!("MiniCPM-o 语音请求失败：{e}"))?;
    if !res.status().is_success() {
        return Err(format!("MiniCPM-o HTTP {}", res.status()));
    }
    res.json::<Value>().await.map_err(|e| e.to_string())
}

pub fn synthesize_local_speech(root_dir: &Path, text: &str, speed: f32) -> Result<String, String> {
    let stripped: String = text
        .replace("（2-1）", "")
        .replace("（2-2）", "")
        .replace("（3-1）", "")
        .replace("（3-2）", "")
        .replace("（4-1）", "")
        .replace("（5-1）", "")
        .replace("（6-1）", "")
        .replace("（6-2）", "")
        .replace('\n', "，")
        .chars()
        .filter(|c| {
            !matches!(
                c,
                '#' | '*' | '`' | '>' | '_' | '~' | '✓' | '•' | '·' | '📌' | '🎙' | '📷' | '✨' | '⚠' | '⏱' | '🔄' | '⬇' | '⏸' | '▶' | '⏹'
            )
        })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");

    // Truncate cleanly at a natural Chinese sentence boundary within 280 chars
    let clean: String = if stripped.chars().count() > 280 {
        let prefix: String = stripped.chars().take(280).collect();
        if let Some(pos) = prefix.rfind(|c| matches!(c, '。' | '！' | '？' | '!' | '?')) {
            prefix[..=pos + prefix[pos..].chars().next().map(|ch| ch.len_utf8()).unwrap_or(1) - 1].to_string()
        } else {
            prefix
        }
    } else {
        stripped
    };
    if clean.trim().is_empty() {
        return Err("朗读文本为空".to_string());
    }

    let tmp_wav = std::env::temp_dir().join(format!("aidt-tts-{}.wav", Uuid::new_v4().simple()));
    let effective_speed = if speed <= 0.0 { 0.92 } else { speed };
    let speed_str = format!("{:.2}", effective_speed.clamp(0.75, 1.35));

    if let Some((dir, bin)) = find_kokoro_runtime(root_dir) {
        if let Ok(mut child) = Command::new(&bin)
            .arg(&tmp_wav)
            .arg(&speed_str)
            .current_dir(&dir)
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
        {
            if let Some(mut stdin) = child.stdin.take() {
                let _ = stdin.write_all(clean.as_bytes());
            }
            if let Ok(status) = child.wait() {
                if status.success() {
                    if let Ok(bytes) = fs::read(&tmp_wav) {
                        let _ = fs::remove_file(&tmp_wav);
                        if bytes.len() > 44 {
                            return Ok(base64::engine::general_purpose::STANDARD.encode(bytes));
                        }
                    }
                }
            }
        }
        let _ = fs::remove_file(&tmp_wav);
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let safe_wav = tmp_wav.to_string_lossy().replace('\'', "''");
        let safe_text = clean.replace('\'', "''");
        let ps_script = format!(
            "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SetOutputToWaveFile('{safe_wav}'); $s.Speak('{safe_text}'); $s.Dispose()"
        );
        let status = Command::new("powershell.exe")
            .args(["-NoProfile", "-Command", &ps_script])
            .creation_flags(CREATE_NO_WINDOW)
            .status()
            .map_err(|e| format!("本机语音合成失败：{e}"))?;

        if !status.success() {
            let _ = fs::remove_file(&tmp_wav);
            return Err("本机语音合成返回错误".to_string());
        }
        let bytes = fs::read(&tmp_wav).map_err(|e| e.to_string())?;
        let _ = fs::remove_file(&tmp_wav);
        Ok(base64::engine::general_purpose::STANDARD.encode(bytes))
    }

    #[cfg(not(target_os = "windows"))]
    {
        // Fallback to macOS /usr/bin/say
        if !Path::new("/usr/bin/say").is_file() {
            return Err("缺少 Kokoro 语音运行时与本机 say 语音合成".to_string());
        }
        let status = Command::new("/usr/bin/say")
            .args(["-v", "Tingting", "-o"])
            .arg(&tmp_wav)
            .args(["--data-format=LEI16@22050", &clean])
            .status()
            .or_else(|_| {
                Command::new("/usr/bin/say")
                    .arg("-o")
                    .arg(&tmp_wav)
                    .args(["--data-format=LEI16@22050", &clean])
                    .status()
            })
            .map_err(|e| format!("本机语音合成失败：{e}"))?;

        if !status.success() {
            let _ = fs::remove_file(&tmp_wav);
            return Err("本机语音合成返回错误".to_string());
        }
        let bytes = fs::read(&tmp_wav).map_err(|e| e.to_string())?;
        let _ = fs::remove_file(&tmp_wav);
        Ok(base64::engine::general_purpose::STANDARD.encode(bytes))
    }
}
