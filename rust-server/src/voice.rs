use base64::Engine;
use reqwest::Client;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;
use uuid::Uuid;

static MANAGED_VOICE: Mutex<Option<(u16, Child)>> = Mutex::new(None);
static TTS_CACHE: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();
const MODEL_LABEL: &str = "SenseVoice-Small INT8 (内置中英离线实时语音)";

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

pub fn find_sensevoice_runtime(root_dir: &Path) -> Option<(PathBuf, PathBuf, PathBuf)> {
    let mut dirs: Vec<PathBuf> = Vec::new();
    if let Ok(env_dir) = std::env::var("AIDT_STT_RUNTIME") {
        if !env_dir.trim().is_empty() {
            dirs.push(PathBuf::from(env_dir));
        }
    }
    dirs.push(root_dir.join("stt-runtime"));
    if let Some(p) = root_dir.parent() {
        dirs.push(p.join("stt-runtime"));
    }
    dirs.push(root_dir.join("third_party").join("stt-runtime-macos"));

    #[cfg(target_os = "windows")]
    let bin_name = "sherpa-onnx-offline.exe";
    #[cfg(not(target_os = "windows"))]
    let bin_name = "sherpa-onnx-offline";

    for d in dirs {
        let bin = if d.join(bin_name).is_file() {
            d.join(bin_name)
        } else if d.join("bin").join(bin_name).is_file() {
            d.join("bin").join(bin_name)
        } else {
            continue;
        };

        let sv_model = d.join("sensevoice").join("model.int8.onnx");
        let sv_tokens = d.join("sensevoice").join("tokens.txt");
        if sv_model.is_file() && sv_tokens.is_file() {
            return Some((bin, sv_model, sv_tokens));
        }

        let flat_model = d.join("model.int8.onnx");
        let flat_tokens = d.join("tokens.txt");
        if flat_model.is_file() && flat_tokens.is_file() {
            return Some((bin, flat_model, flat_tokens));
        }
    }
    None
}

fn strip_sensevoice_tags(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(start) = rest.find("<|") {
        out.push_str(&rest[..start]);
        if let Some(end) = rest[start + 2..].find("|>") {
            rest = &rest[start + 2 + end + 2..];
        } else {
            out.push_str(&rest[start..]);
            rest = "";
            break;
        }
    }
    out.push_str(rest);
    out.trim().to_string()
}

fn parse_sherpa_output(combined: &str, wav_path: &Path) -> String {
    // sherpa-onnx-offline v2 prints a JSON object containing `"text": "..."` to stdout.
    for line in combined.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('{') && trimmed.ends_with('}') {
            if let Ok(val) = serde_json::from_str::<Value>(trimmed) {
                if let Some(txt) = val.get("text").and_then(|v| v.as_str()) {
                    return strip_sensevoice_tags(txt);
                }
            }
        }
    }

    // Fallback for older CLI formats: locate the line containing the wav path and take the next non-empty line.
    let wav_str = wav_path.to_string_lossy();
    let wav_name = wav_path
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_default();
    let mut after_wav = false;
    for line in combined.lines() {
        let trimmed = line.trim();
        if !after_wav {
            if trimmed.contains(wav_str.as_ref()) || (!wav_name.is_empty() && trimmed.contains(&wav_name)) {
                after_wav = true;
            }
            continue;
        }
        if trimmed.is_empty()
            || trimmed.starts_with("----")
            || trimmed.starts_with("num threads:")
            || trimmed.starts_with("decoding method:")
            || trimmed.starts_with("Elapsed seconds:")
            || trimmed.starts_with("Real time factor")
        {
            continue;
        }
        if trimmed.starts_with('{') {
            if let Ok(val) = serde_json::from_str::<Value>(trimmed) {
                if let Some(txt) = val.get("text").and_then(|v| v.as_str()) {
                    return strip_sensevoice_tags(txt);
                }
            }
        }
        return strip_sensevoice_tags(trimmed);
    }
    String::new()
}

pub async fn transcribe_local_audio(root_dir: &Path, audio_b64: &str) -> Result<String, String> {
    if audio_b64.len() > 20 * 1024 * 1024 {
        return Err("音频 Base64 体积过大（上限 15 MB），请缩短单次录音时长。".to_string());
    }
    let (bin_path, model_path, tokens_path) = find_sensevoice_runtime(root_dir)
        .ok_or_else(|| "未检测到内置 SenseVoice 离线语音运行时".to_string())?;

    let payload = audio_b64
        .trim()
        .split_once(";base64,")
        .map(|(_, b64)| b64)
        .unwrap_or_else(|| audio_b64.trim());
    let wav_bytes = base64::engine::general_purpose::STANDARD
        .decode(payload)
        .map_err(|e| format!("音频 Base64 解码失败：{e}"))?;
    if wav_bytes.len() <= 44 {
        return Ok(String::new());
    }

    let tmp_wav = std::env::temp_dir().join(format!("aidt-stt-{}.wav", Uuid::new_v4().simple()));
    fs::write(&tmp_wav, &wav_bytes).map_err(|e| format!("写入临时音频文件失败：{e}"))?;

    let wav_for_task = tmp_wav.clone();
    let res = tokio::task::spawn_blocking(move || {
        let bin_dir = bin_path
            .parent()
            .map(Path::to_path_buf)
            .unwrap_or_else(|| PathBuf::from("."));

        let mut cmd = Command::new(&bin_path);
        cmd.arg(format!("--sense-voice-model={}", model_path.display()))
            .arg(format!("--tokens={}", tokens_path.display()))
            .arg("--sense-voice-use-itn=true")
            .arg("--num-threads=4")
            .arg(&wav_for_task)
            .current_dir(&bin_dir)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());

        #[cfg(target_os = "macos")]
        {
            let lib_dir = bin_dir.join("lib");
            let dyld = if lib_dir.is_dir() {
                format!("{}:{}", bin_dir.display(), lib_dir.display())
            } else {
                bin_dir.display().to_string()
            };
            cmd.env("DYLD_LIBRARY_PATH", dyld);
        }

        #[cfg(target_os = "linux")]
        {
            let lib_dir = bin_dir.join("lib");
            let ld = if lib_dir.is_dir() {
                format!("{}:{}", bin_dir.display(), lib_dir.display())
            } else {
                bin_dir.display().to_string()
            };
            cmd.env("LD_LIBRARY_PATH", ld);
        }

        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        let output = cmd
            .output()
            .map_err(|e| format!("启动 SenseVoice 离线识别失败：{e}"))?;

        let stdout = String::from_utf8_lossy(&output.stdout);
        let stderr = String::from_utf8_lossy(&output.stderr);
        if !output.status.success() {
            let err_tail = stderr
                .lines()
                .rev()
                .take(4)
                .collect::<Vec<_>>()
                .into_iter()
                .rev()
                .collect::<Vec<_>>()
                .join(" | ");
            return Err(format!(
                "SenseVoice 离线识别返回错误 ({}): {}",
                output.status, err_tail
            ));
        }

        let combined = format!("{stdout}\n{stderr}");
        Ok(parse_sherpa_output(&combined, &wav_for_task))
    })
    .await
    .map_err(|e| format!("SenseVoice 识别任务异常：{e}"))?;

    let _ = fs::remove_file(&tmp_wav);
    res
}

pub async fn check_voice_engine(root_dir: &Path, port: u16) -> Value {
    let stt_ready = find_sensevoice_runtime(root_dir).is_some();
    let kokoro_ready = find_kokoro_runtime(root_dir).is_some();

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
                    "sttReady": stt_ready,
                    "kokoroReady": kokoro_ready,
                    "message": format!("全双工语音就绪 · {model}")
                });
            }
        }
    }

    if stt_ready {
        return json!({
            "ok": true,
            "mode": "sensevoice-local",
            "port": port,
            "model": "SenseVoice-Small INT8 (内置中英离线实时语音)",
            "duplex": true,
            "sttReady": true,
            "kokoroReady": kokoro_ready,
            "message": "内置中英离线实时语音已就绪 · SenseVoice-Small INT8"
        });
    }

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
        "sttReady": stt_ready,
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

fn is_predominantly_english(text: &str) -> bool {
    let mut ascii_alpha = 0usize;
    let mut cjk = 0usize;
    for ch in text.chars() {
        if ch.is_ascii_alphabetic() {
            ascii_alpha += 1;
        } else if ('\u{4E00}'..='\u{9FFF}').contains(&ch) {
            cjk += 1;
        }
    }
    ascii_alpha > 12 && ascii_alpha > cjk * 3
}

pub fn synthesize_local_speech(root_dir: &Path, text: &str, speed: f32) -> Result<String, String> {
    let no_urls: String = text
        .split_whitespace()
        .filter(|tok| !tok.starts_with("http://") && !tok.starts_with("https://"))
        .collect::<Vec<_>>()
        .join(" ");
    let stripped: String = no_urls
        .replace("（2-1）", "")
        .replace("（2-2）", "")
        .replace("（3-1）", "")
        .replace("（3-2）", "")
        .replace("（4-1）", "")
        .replace("（5-1）", "")
        .replace("（6-1）", "")
        .replace("（6-2）", "")
        .replace('→', "，")
        .replace(" · ", "，")
        .replace('\n', "，")
        .chars()
        .filter(|c| {
            !matches!(
                c,
                '#' | '*' | '`' | '>' | '_' | '~' | '✓' | '•' | '·'
                    | '📌' | '🎙' | '📷' | '✨' | '⚠' | '⏱' | '🔄' | '⬇' | '⏸' | '▶' | '⏹'
                    | '🎨' | '🧊' | '🎞' | '💡' | '🚀' | '🏆' | '📦' | '🖨' | '📐' | '💾' | '🔍'
            )
        })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");

    // Truncate cleanly at a natural sentence boundary within 280 chars
    let clean: String = if stripped.chars().count() > 280 {
        let prefix: String = stripped.chars().take(280).collect();
        if let Some(pos) = prefix.rfind(|c| matches!(c, '。' | '！' | '？' | '!' | '?' | '.')) {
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

    let effective_speed = if speed <= 0.0 { 0.96 } else { speed };
    let clamped_speed = effective_speed.clamp(0.75, 1.35);
    let speed_str = format!("{:.2}", clamped_speed);
    let cache_key = format!("{speed_str}|{clean}");
    let cache = TTS_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    if let Ok(guard) = cache.lock() {
        if let Some(hit) = guard.get(&cache_key) {
            return Ok(hit.clone());
        }
    }

    let tmp_wav = std::env::temp_dir().join(format!("aidt-tts-{}.wav", Uuid::new_v4().simple()));
    let english_mode = is_predominantly_english(&clean);

    // Use Kokoro neural Chinese TTS for Chinese/mixed text; route pure English to native English voice for natural prosody & 50x faster speed!
    if !english_mode {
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
                                let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
                                if let Ok(mut guard) = cache.lock() {
                                    if guard.len() >= 64 {
                                        guard.clear();
                                    }
                                    guard.insert(cache_key, encoded.clone());
                                }
                                return Ok(encoded);
                            }
                        }
                    }
                }
            }
            let _ = fs::remove_file(&tmp_wav);
        }
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let safe_wav = tmp_wav.to_string_lossy().replace('\'', "''");
        let safe_text = clean.replace('\'', "''");
        let culture = if english_mode { "en-US" } else { "zh-CN" };
        let ps_script = format!(
            "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $v = $s.GetInstalledVoices() | Where-Object {{ $_.Enabled -and $_.VoiceInfo.Culture.Name -like '{culture}*' }} | Select-Object -First 1; if ($v) {{ $s.SelectVoice($v.VoiceInfo.Name) }}; $s.Rate = 1; $s.SetOutputToWaveFile('{safe_wav}'); $s.Speak('{safe_text}'); $s.Dispose()"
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
        let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
        if let Ok(mut guard) = cache.lock() {
            if guard.len() >= 64 {
                guard.clear();
            }
            guard.insert(cache_key, encoded.clone());
        }
        Ok(encoded)
    }

    #[cfg(not(target_os = "windows"))]
    {
        // Fallback to macOS /usr/bin/say (Samantha for natural English, Tingting for Chinese)
        if !Path::new("/usr/bin/say").is_file() {
            return Err("缺少 Kokoro 语音运行时与本机 say 语音合成".to_string());
        }
        let voice_name = if english_mode { "Samantha" } else { "Tingting" };
        let rate_wpm = (185.0 * clamped_speed).round() as i32;
        let status = Command::new("/usr/bin/say")
            .args(["-v", voice_name, "-r", &rate_wpm.to_string(), "-o"])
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
        let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
        if let Ok(mut guard) = cache.lock() {
            if guard.len() >= 64 {
                guard.clear();
            }
            guard.insert(cache_key, encoded.clone());
        }
        Ok(encoded)
    }
}
