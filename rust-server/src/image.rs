use crate::ollama;
use reqwest::Client;
use serde_json::{json, Value};
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;

static MANAGED_IMAGE: Mutex<Option<(u16, Child)>> = Mutex::new(None);

fn loopback_client(timeout_secs: u64) -> Client {
    Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(timeout_secs))
        .build()
        .unwrap_or_else(|_| Client::new())
}

pub async fn check_image_engine(port: u16) -> Value {
    let client = loopback_client(3);
    if let Ok(res) = client.get(format!("http://127.0.0.1:{port}/health")).send().await {
        if res.status().is_success() {
            if let Ok(info) = res.json::<Value>().await {
                let model = info
                    .get("model")
                    .and_then(|v| v.as_str())
                    .unwrap_or("SD 1.5 + LCM");
                let device = info.get("device").and_then(|v| v.as_str()).unwrap_or("mps");
                return json!({
                    "ok": true,
                    "port": port,
                    "model": model,
                    "device": device,
                    "message": format!("本地图片引擎就绪 · {model} ({device})")
                });
            }
        }
    }
    json!({
        "ok": false,
        "port": port,
        "model": "SD 1.5 + LCM (4-6步加速)",
        "device": "",
        "message": format!("未检测到 127.0.0.1:{port} 的 SD 1.5 + LCM 图片引擎")
    })
}

pub async fn start_image_engine(root_dir: &Path, port: u16) -> Result<Value, String> {
    let existing = check_image_engine(port).await;
    if existing.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
        return Ok(existing);
    }
    let script = root_dir.join("image-engine").join("sd15_lcm_server.py");
    if !script.is_file() {
        return Err("缺少 image-engine/sd15_lcm_server.py 启动脚本。".to_string());
    }
    let venv_py = root_dir.join("image-engine").join(".venv").join("bin").join("python3");
    let py = if venv_py.is_file() {
        venv_py.to_string_lossy().to_string()
    } else {
        "python3".to_string()
    };
    {
        let mut guard = MANAGED_IMAGE.lock().map_err(|_| "锁异常".to_string())?;
        if let Some((bound, child)) = guard.as_mut() {
            if *bound != port {
                let _ = child.kill();
                let _ = child.wait();
                *guard = None;
            }
        }
        if guard.is_none() {
            let child = Command::new(&py)
                .arg(&script)
                .arg("--host")
                .arg("127.0.0.1")
                .arg("--port")
                .arg(port.to_string())
                .env("PYTHONUNBUFFERED", "1")
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| format!("启动 SD 1.5 + LCM 失败：{e}"))?;
            *guard = Some((port, child));
        }
    }
    for _ in 0..25 {
        tokio::time::sleep(Duration::from_millis(400)).await;
        let st = check_image_engine(port).await;
        if st.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
            return Ok(st);
        }
    }
    Err(format!(
        "未能在端口 {port} 连接到 SD 1.5 + LCM 服务。请先在「模型管理」下载模型并按 image-engine/README.md 安装依赖。"
    ))
}

pub async fn generate_prototype_image(
    port: u16,
    prototype_type: i64,
    purpose: &str,
    description: &str,
    idea: &str,
    steps: i64,
    ollama_model: &str,
    ollama_port: u16,
) -> Result<Value, String> {
    let (style_cue, width, height) = match prototype_type {
        1 => (
            "isometric architectural and industrial product concept illustration, bright studio lighting, clean diagram, no text",
            768,
            512,
        ),
        2 => (
            "3x3 grid comic storyboard illustration, 9 square panels, warm modern animation illustration style, NO text, NO subtitles, NO speech bubbles",
            768,
            768,
        ),
        _ => (
            "clean modern UI dashboard wireframe mockup, flat vector interface design, crisp minimal layout, soft neutral background, high readability",
            768,
            512,
        ),
    };

    let fallback_prompt = format!(
        "{style_cue}, design thinking prototype concept for modern smart campus and collaborative service"
    );

    let english_prompt = if !ollama_model.trim().is_empty() {
        let user_msg = format!(
            "Convert this Chinese design-thinking prototype brief into ONE concise English Stable Diffusion 1.5 prompt (max 50 words, comma-separated visual tags, no Chinese, no markdown):\nIdea: {idea}\nPurpose: {purpose}\nVisual description: {description}\nRequired style: {style_cue}"
        );
        ollama::generate_text(
            ollama_model,
            ollama_port,
            "You output only a single concise English Stable Diffusion prompt with no explanations.",
            &user_msg,
            None,
            0.3,
            120,
        )
        .await
        .ok()
        .filter(|s| !s.is_empty())
        .unwrap_or(fallback_prompt)
    } else {
        fallback_prompt
    };

    let client = loopback_client(120);
    let res = client
        .post(format!("http://127.0.0.1:{port}/api/generate"))
        .json(&json!({
            "prompt": english_prompt,
            "negative_prompt": "blurry, low quality, distorted, watermark, ugly, text, letters, subtitle",
            "width": width,
            "height": height,
            "steps": steps.clamp(4, 8),
            "guidance_scale": 1.5
        }))
        .send()
        .await
        .map_err(|_| format!("未检测到 127.0.0.1:{port} 上的 SD 1.5 + LCM 本地图片引擎，请先在右上角「本地引擎」或「模型管理」中启动。"))?;

    if !res.status().is_success() {
        return Err(format!("SD 1.5 + LCM 返回 HTTP {}", res.status()));
    }
    let body: Value = res.json().await.map_err(|e| e.to_string())?;
    let b64 = body
        .get("image_base64")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "图片引擎未返回图像数据".to_string())?;
    let mime = body
        .get("mime_type")
        .and_then(|v| v.as_str())
        .unwrap_or("image/png");
    Ok(json!({
        "dataUrl": format!("data:{mime};base64,{b64}"),
        "englishPrompt": english_prompt,
        "elapsedMs": body.get("elapsed_ms").and_then(|v| v.as_u64()).unwrap_or(0),
        "model": body.get("model").and_then(|v| v.as_str()).unwrap_or("SD 1.5 + LCM")
    }))
}
