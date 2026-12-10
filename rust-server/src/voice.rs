use base64::Engine;
use reqwest::Client;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;
use uuid::Uuid;

struct KokoroDaemon {
    child: Child,
    stdin: ChildStdin,
    stdout: BufReader<ChildStdout>,
}

static MANAGED_VOICE: Mutex<Option<(u16, Child)>> = Mutex::new(None);
static KOKORO_DAEMON: Mutex<Option<KokoroDaemon>> = Mutex::new(None);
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
    dirs.push(root_dir.join("third_party").join("kokoro-tts-macos"));

    for d in dirs {
        let bin = d.join(if cfg!(windows) { "aidt-kokoro.exe" } else { "aidt-kokoro" });
        if bin.is_file() && d.join("model").join("model.int8.onnx").is_file() {
            return Some((d, bin));
        }
    }
    None
}

fn kokoro_speaker_id(speaker: &str, is_en: bool) -> i32 {
    if is_en {
        return match speaker.to_lowercase().as_str() {
            "ryan" | "aiden" => 64,
            "uncle_fu" | "dylan" | "eric" => 58,
            "serena" | "vivian" | "ono_anna" | "sohee" => 0,
            _ => 58,
        };
    }
    match speaker.to_lowercase().as_str() {
        "uncle_fu" => 58, // zm_009 warm mature Chinese male
        "dylan" => 60,    // zm_011 crisp Chinese male
        "eric" => 62,     // zm_013 expressive Chinese male
        "serena" => 3,    // zf_001 gentle Chinese female
        "vivian" => 4,    // zf_002 clear bright Chinese female
        "ryan" => 64,     // zm_015 resonant male
        "aiden" => 66,    // zm_017 friendly male
        "ono_anna" => 6,  // zf_004 lively female
        "sohee" => 8,     // zf_006 warm female
        _ => 58,
    }
}

fn synthesize_with_kokoro_daemon(
    dir: &Path,
    bin: &Path,
    sid: i32,
    text: &str,
    wav: &Path,
) -> Result<Vec<u8>, String> {
    let mut guard = KOKORO_DAEMON.lock().map_err(|_| "TTS 锁异常".to_string())?;
    let need_spawn = match guard.as_mut() {
        Some(d) => d.child.try_wait().ok().flatten().is_some(),
        None => true,
    };
    if need_spawn {
        if let Some(mut old) = guard.take() {
            let _ = old.child.kill();
            let _ = old.child.wait();
        }
        let mut cmd = Command::new(bin);
        cmd.arg("--daemon")
            .current_dir(dir)
            .env_remove("DYLD_INSERT_LIBRARIES")
            .env_remove("DYLD_LIBRARY_PATH")
            .env_remove("DYLD_FALLBACK_LIBRARY_PATH")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        let mut child = cmd.spawn().map_err(|e| format!("启动 Kokoro 语音引擎失败：{e}"))?;
        let stdin = child.stdin.take().ok_or("Kokoro stdin 不可用")?;
        let stdout = child.stdout.take().ok_or("Kokoro stdout 不可用")?;
        let mut reader = BufReader::new(stdout);
        let mut ready = String::new();
        reader.read_line(&mut ready).map_err(|e| format!("Kokoro 初始化失败：{e}"))?;
        if !ready.trim().eq_ignore_ascii_case("READY") {
            let _ = child.kill();
            return Err("Kokoro 引擎未就绪".to_string());
        }
        *guard = Some(KokoroDaemon { child, stdin, stdout: reader });
    }

    let safe_text = text.replace(['\t', '\r', '\n'], " ");
    let line = format!("{sid}\t1.0\t{}\t{safe_text}\n", wav.to_string_lossy());
    if let Some(d) = guard.as_mut() {
        if d.stdin.write_all(line.as_bytes()).is_err() || d.stdin.flush().is_err() {
            let _ = d.child.kill();
            *guard = None;
            return Err("Kokoro 写入请求失败".to_string());
        }
        let mut resp = String::new();
        if d.stdout.read_line(&mut resp).is_err() || resp.trim() != "OK" {
            let _ = d.child.kill();
            *guard = None;
            return Err("Kokoro 合成返回异常".to_string());
        }
    }
    fs::read(wav).map_err(|e| format!("读取 Kokoro 音频失败：{e}"))
}

pub fn find_qwen_runtime(root_dir: &Path) -> Option<(PathBuf, PathBuf)> {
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
        let bin = d.join(if cfg!(windows) { "speech.exe" } else { "speech" });
        if bin.is_file() && d.join("model.gguf").is_file() {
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
    transcribe_local_audio_with_lang(root_dir, audio_b64, "auto").await
}

pub async fn transcribe_local_audio_with_lang(
    root_dir: &Path,
    audio_b64: &str,
    lang: &str,
) -> Result<String, String> {
    if audio_b64.len() > 64 * 1024 * 1024 {
        return Err("音频体积过大（上限 45 MB），请分段上传。".to_string());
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

    let tmp_id = Uuid::new_v4().simple().to_string();
    let is_wav = wav_bytes.len() >= 12 && &wav_bytes[0..4] == b"RIFF" && &wav_bytes[8..12] == b"WAVE";
    let is_16k_mono_pcm = is_wav
        && wav_bytes.len() >= 36
        && u16::from_le_bytes([wav_bytes[20], wav_bytes[21]]) == 1
        && u16::from_le_bytes([wav_bytes[22], wav_bytes[23]]) == 1
        && u32::from_le_bytes([wav_bytes[24], wav_bytes[25], wav_bytes[26], wav_bytes[27]]) == 16000;

    let raw_ext = if is_wav {
        "wav"
    } else if wav_bytes.len() >= 12 && &wav_bytes[4..8] == b"ftyp" {
        "m4a"
    } else if wav_bytes.len() >= 3 && (&wav_bytes[0..3] == b"ID3" || (wav_bytes[0] == 0xFF && (wav_bytes[1] & 0xE0) == 0xE0)) {
        "mp3"
    } else if wav_bytes.len() >= 4 && &wav_bytes[0..4] == b"OggS" {
        "ogg"
    } else if wav_bytes.len() >= 4 && &wav_bytes[0..4] == b"fLaC" {
        "flac"
    } else if wav_bytes.len() >= 4 && &wav_bytes[0..4] == b"\x1A\x45\xDF\xA3" {
        "webm"
    } else if wav_bytes.len() >= 6 && &wav_bytes[0..6] == b"#!AMR\n" {
        "amr"
    } else {
        "m4a"
    };
    let tmp_raw = std::env::temp_dir().join(format!("aidt-stt-raw-{tmp_id}.{raw_ext}"));
    let tmp_wav = std::env::temp_dir().join(format!("aidt-stt-{tmp_id}.wav"));

    fn wrap_pcm16_16k_mono(pcm: &[u8]) -> Vec<u8> {
        let mut std_wav = Vec::with_capacity(44 + pcm.len());
        std_wav.extend_from_slice(b"RIFF");
        std_wav.extend_from_slice(&((36 + pcm.len()) as u32).to_le_bytes());
        std_wav.extend_from_slice(b"WAVE");
        std_wav.extend_from_slice(b"fmt ");
        std_wav.extend_from_slice(&16u32.to_le_bytes());
        std_wav.extend_from_slice(&1u16.to_le_bytes());
        std_wav.extend_from_slice(&1u16.to_le_bytes());
        std_wav.extend_from_slice(&16000u32.to_le_bytes());
        std_wav.extend_from_slice(&32000u32.to_le_bytes());
        std_wav.extend_from_slice(&2u16.to_le_bytes());
        std_wav.extend_from_slice(&16u16.to_le_bytes());
        std_wav.extend_from_slice(b"data");
        std_wav.extend_from_slice(&(pcm.len() as u32).to_le_bytes());
        std_wav.extend_from_slice(pcm);
        std_wav
    }

    fn extract_wav_data_pcm(raw_wav: &[u8]) -> Option<Vec<u8>> {
        if raw_wav.len() <= 44 || &raw_wav[0..4] != b"RIFF" {
            return None;
        }
        let mut pos = 12usize;
        while pos + 8 <= raw_wav.len() {
            let chunk_id = &raw_wav[pos..pos + 4];
            let chunk_sz = u32::from_le_bytes([
                raw_wav[pos + 4],
                raw_wav[pos + 5],
                raw_wav[pos + 6],
                raw_wav[pos + 7],
            ]) as usize;
            if chunk_id == b"data" {
                let end = (pos + 8 + chunk_sz).min(raw_wav.len());
                if end > pos + 8 {
                    return Some(raw_wav[pos + 8..end].to_vec());
                }
            }
            if chunk_sz == 0 {
                break;
            }
            pos += 8 + chunk_sz + (chunk_sz % 2);
        }
        None
    }

    let pcm_all: Vec<u8> = if is_16k_mono_pcm {
        extract_wav_data_pcm(&wav_bytes).unwrap_or_else(|| wav_bytes[44..].to_vec())
    } else {
        fs::write(&tmp_raw, &wav_bytes).map_err(|e| format!("写入临时音频文件失败：{e}"))?;
        let mut converted = false;
        #[cfg(target_os = "macos")]
        {
            if Path::new("/usr/bin/afconvert").is_file() {
                if let Ok(st) = Command::new("/usr/bin/afconvert")
                    .args(["-f", "WAVE", "-d", "LEI16@16000", "-c", "1"])
                    .arg(&tmp_raw)
                    .arg(&tmp_wav)
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .status()
                {
                    if st.success() && tmp_wav.is_file() {
                        converted = true;
                    }
                }
            }
        }
        if !converted {
            if let Ok(st) = Command::new("ffmpeg")
                .args(["-y", "-i"])
                .arg(&tmp_raw)
                .args(["-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le"])
                .arg(&tmp_wav)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status()
            {
                if st.success() && tmp_wav.is_file() {
                    converted = true;
                }
            }
        }
        let _ = fs::remove_file(&tmp_raw);
        if converted {
            let raw_wav = fs::read(&tmp_wav).map_err(|e| format!("读取转码音频失败：{e}"))?;
            let _ = fs::remove_file(&tmp_wav);
            extract_wav_data_pcm(&raw_wav).unwrap_or_default()
        } else if is_wav {
            extract_wav_data_pcm(&wav_bytes).unwrap_or_else(|| wav_bytes[44..].to_vec())
        } else {
            return Err("当前音频格式无法直接解码，请上传 WAV / M4A / MP3 / AAC / OGG / WebM 文件。".to_string());
        }
    };

    if pcm_all.len() < 3200 {
        return Ok(String::new());
    }

    // Split long recordings into 25-second PCM16 chunks (25 * 16000 * 2 = 800,000 bytes)
    // so SenseVoice-Small INT8 transcribes multi-minute interviews completely without truncation!
    const CHUNK_BYTES: usize = 25 * 16000 * 2;
    let mut chunk_files: Vec<PathBuf> = Vec::new();
    let mut offset = 0usize;
    let mut part_idx = 0usize;
    while offset < pcm_all.len() {
        let end = (offset + CHUNK_BYTES).min(pcm_all.len());
        let slice = &pcm_all[offset..end];
        if slice.len() >= 1600 {
            let p = std::env::temp_dir().join(format!("aidt-stt-{tmp_id}-p{part_idx}.wav"));
            fs::write(&p, wrap_pcm16_16k_mono(slice)).map_err(|e| format!("写入分片音频失败：{e}"))?;
            chunk_files.push(p);
            part_idx += 1;
        }
        offset = end;
    }

    let chunks_for_task = chunk_files.clone();
    let sv_lang = match lang.trim().to_lowercase().as_str() {
        "zh" | "zh-cn" | "zh-tw" => "zh",
        "en" | "en-us" | "en-gb" => "en",
        _ => "auto",
    }
    .to_string();
    let res = tokio::task::spawn_blocking(move || {
        let bin_dir = bin_path
            .parent()
            .map(Path::to_path_buf)
            .unwrap_or_else(|| PathBuf::from("."));

        let mut parts_text: Vec<String> = Vec::new();
        for wav_for_task in &chunks_for_task {
            let mut cmd = Command::new(&bin_path);
            cmd.arg(format!("--sense-voice-model={}", model_path.display()))
                .arg(format!("--tokens={}", tokens_path.display()))
                .arg("--sense-voice-use-itn=true")
                .arg(format!("--sense-voice-language={sv_lang}"))
                .arg("--num-threads=4")
                .arg(wav_for_task)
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
            let seg = parse_sherpa_output(&combined, wav_for_task);
            if !seg.trim().is_empty() {
                parts_text.push(seg.trim().to_string());
            }
        }
        Ok(parts_text.join("\n"))
    })
    .await
    .map_err(|e| format!("SenseVoice 识别任务异常：{e}"))?;

    for p in chunk_files {
        let _ = fs::remove_file(&p);
    }
    res
}

pub async fn check_voice_engine(root_dir: &Path, port: u16) -> Value {
    let stt_ready = find_sensevoice_runtime(root_dir).is_some();
    let qwen_ready = find_qwen_runtime(root_dir).is_some();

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
                    "qwenReady": qwen_ready,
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
            "qwenReady": qwen_ready,
            "message": "内置中英离线实时语音已就绪 · SenseVoice-Small INT8"
        });
    }

    #[cfg(target_os = "windows")]
    let has_native_tts = true;
    #[cfg(not(target_os = "windows"))]
    let has_native_tts = Path::new("/usr/bin/say").is_file();
    json!({
        "ok": false,
        "mode": if qwen_ready { "qwen3-tts-q5-k" } else if has_native_tts { "fallback-local-speech" } else { "browser-speech" },
        "port": port,
        "model": if qwen_ready { "Qwen3-TTS Q5_K (开源神经中文语音 · 音色 Dylan / Vivian)" } else { MODEL_LABEL },
        "duplex": false,
        "sttReady": stt_ready,
        "qwenReady": qwen_ready,
        "message": if qwen_ready {
            format!("开源神经语音 Qwen3-TTS Q5_K 已就绪（MiniCPM-o 4.5 全双工端口 {port} 未启动）")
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
        "未能在端口 {port} 连接到 MiniCPM-o 4.5 (4-bit) 服务。请先在「模型管理」下载模型并按 voice/README.md 安装依赖，期间可继续使用 Qwen 开源神经语音。"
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

pub fn synthesize_local_speech(root_dir: &Path, text: &str, speaker: &str) -> Result<String, String> {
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

    let key = format!("{speaker}|{clean}");
    let cache = TTS_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    if let Some(hit) = cache.lock().ok().and_then(|g| g.get(&key).cloned()) { return Ok(hit); }

    // Persistent disk cache so repeated step intros & activity guides play in <5ms
    let cache_dir = root_dir.join("data").join("tts-cache");
    let key_hash = {
        let mut h: u64 = 14695981039346656037;
        for b in key.as_bytes() {
            h ^= *b as u64;
            h = h.wrapping_mul(1099511628211);
        }
        format!("{:016x}", h)
    };
    let disk_wav = cache_dir.join(format!("kokoro-{key_hash}.wav"));
    if disk_wav.is_file() {
        if let Ok(bytes) = fs::read(&disk_wav) {
            if bytes.len() > 256 {
                let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
                if let Ok(mut g) = cache.lock() {
                    if g.len() >= 128 { g.clear(); }
                    g.insert(key, encoded.clone());
                }
                return Ok(encoded);
            }
        }
    }

    let language = if is_predominantly_english(&clean) { "en" } else { "zh" };
    let wav = std::env::temp_dir().join(format!("aidt-{}.wav", Uuid::new_v4()));

    let bytes_result: Result<Vec<u8>, String> = if let Some((dir, bin)) = find_kokoro_runtime(root_dir) {
        let sid = kokoro_speaker_id(speaker, language == "en");
        synthesize_with_kokoro_daemon(&dir, &bin, sid, &clean, &wav)
    } else if let Some((dir, bin)) = find_qwen_runtime(root_dir) {
        let qwen_speaker = match speaker.to_lowercase().as_str() {
            "uncle_fu" => "Uncle_Fu",
            "eric" => "Eric",
            "dylan" => "Dylan",
            "vivian" => "Vivian",
            "serena" => "Serena",
            "ryan" => "Ryan",
            "aiden" => "Aiden",
            "ono_anna" => "Ono_Anna",
            "sohee" => "Sohee",
            _ => "Uncle_Fu",
        };
        Command::new(bin)
            .arg("tts")
            .arg(dir.join("model.gguf"))
            .args(["--voice", qwen_speaker, "--language", language, "--seed", "42", "-o"])
            .arg(&wav)
            .args(["--", &clean])
            .status()
            .map_err(|e| e.to_string())
            .and_then(|status| {
                if !status.success() {
                    return Err("Qwen 播报生成失败".into());
                }
                fs::read(&wav).map_err(|e| e.to_string())
            })
    } else {
        #[cfg(target_os = "macos")]
        {
            if Path::new("/usr/bin/say").is_file() {
                let aiff = std::env::temp_dir().join(format!("aidt-{}.aiff", Uuid::new_v4()));
                let mac_voice = if language == "en" {
                    match speaker.to_lowercase().as_str() {
                        "ryan" | "aiden" | "uncle_fu" | "dylan" | "eric" => "Daniel",
                        _ => "Samantha",
                    }
                } else {
                    "Tingting"
                };
                let say_ok = Command::new("/usr/bin/say")
                    .args(["-v", mac_voice, "-o"])
                    .arg(&aiff)
                    .arg(&clean)
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .status()
                    .map(|s| s.success())
                    .unwrap_or(false);
                let say_final = if say_ok && aiff.is_file() {
                    true
                } else {
                    Command::new("/usr/bin/say")
                        .args(["-o"])
                        .arg(&aiff)
                        .arg(&clean)
                        .stdin(Stdio::null())
                        .stdout(Stdio::null())
                        .stderr(Stdio::null())
                        .status()
                        .map(|s| s.success() && aiff.is_file())
                        .unwrap_or(false)
                };
                let res = if say_final {
                    let conv_ok = Command::new("/usr/bin/afconvert")
                        .args(["-f", "WAVE", "-d", "LEI16@22050", "-c", "1"])
                        .arg(&aiff)
                        .arg(&wav)
                        .stdin(Stdio::null())
                        .stdout(Stdio::null())
                        .stderr(Stdio::null())
                        .status()
                        .map(|s| s.success() && wav.is_file())
                        .unwrap_or(false);
                    if conv_ok {
                        fs::read(&wav).map_err(|e| e.to_string())
                    } else {
                        Err("本机音频转码失败".into())
                    }
                } else {
                    Err("本机语音合成失败".into())
                };
                let _ = fs::remove_file(&aiff);
                res
            } else {
                Err("缺少本地语音合成运行时".into())
            }
        }
        #[cfg(not(target_os = "macos"))]
        {
            Err("缺少 Qwen Q5_K 播报运行时".into())
        }
    };
    let _ = fs::remove_file(&wav);
    let raw_bytes = bytes_result?;
    if find_kokoro_runtime(root_dir).is_some() && raw_bytes.len() > 256 {
        let _ = fs::create_dir_all(&cache_dir);
        let _ = fs::write(&disk_wav, &raw_bytes);
    }
    let encoded = base64::engine::general_purpose::STANDARD.encode(raw_bytes);
    if let Ok(mut g) = cache.lock() {
        if g.len() >= 128 { g.clear(); }
        g.insert(key, encoded.clone());
    }
    Ok(encoded)
}
