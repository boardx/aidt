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
                let load_error = info
                    .get("load_error")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim();
                if !load_error.is_empty() {
                    return json!({
                        "ok": false,
                        "port": port,
                        "model": model,
                        "device": device,
                        "loadError": load_error,
                        "message": format!("图片引擎依赖异常：{load_error}（点击「启动 SD 1.5 + LCM」将尝试使用隔离环境重启）")
                    });
                }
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

fn resolve_image_python(root_dir: &Path) -> String {
    if let Ok(env_py) = std::env::var("AIDT_IMAGE_PYTHON") {
        if !env_py.trim().is_empty() && Path::new(&env_py).is_file() {
            return env_py;
        }
    }
    if let Ok(home) = std::env::var("HOME") {
        let app_support_py = Path::new(&home)
            .join("Library/Application Support/AIDT/image-venv/bin/python");
        if app_support_py.is_file() {
            return app_support_py.to_string_lossy().to_string();
        }
    }
    let venv_py = root_dir.join("image-engine").join(".venv").join("bin").join("python3");
    if venv_py.is_file() {
        return venv_py.to_string_lossy().to_string();
    }
    "python3".to_string()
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
    let py = resolve_image_python(root_dir);
    {
        let mut guard = MANAGED_IMAGE.lock().map_err(|_| "锁异常".to_string())?;
        if let Some((_, child)) = guard.as_mut() {
            let _ = child.kill();
            let _ = child.wait();
            *guard = None;
        }
        let mut cmd = Command::new(&py);
        cmd.arg(&script)
            .arg("--host")
            .arg("127.0.0.1")
            .arg("--port")
            .arg(port.to_string())
            .env("PYTHONUNBUFFERED", "1")
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        if let Ok(models_dir) = std::env::var("AIDT_MODELS_DIR") {
            let sd_local = Path::new(&models_dir).join("sd15-lcm");
            if sd_local.join(".complete.json").is_file() || sd_local.join("model_index.json").is_file() {
                cmd.env("SD15_LCM_MODEL", &sd_local);
                cmd.env("SD15_LOCAL_FILES_ONLY", "1");
            }
        }
        let child = cmd
            .spawn()
            .map_err(|e| format!("启动 SD 1.5 + LCM 失败：{e}"))?;
        *guard = Some((port, child));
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
    scenario: &str,
    style: &str,
    iteration_note: &str,
    steps: i64,
    ollama_model: &str,
    ollama_port: u16,
) -> Result<Value, String> {
    let scenario_cue = match scenario {
        "app" => "mobile smartphone app UI screens, clean modern mobile interface mockup",
        "web" => "desktop web application dashboard UI interface mockup, crisp layout",
        "service" => "offline service experience blueprint and physical space scene, people interacting warmly",
        "video" => "cinematic short film storyboard frames, expressive camera angles and lighting",
        "product" => "industrial physical product hardware design prototype on clean studio table",
        "event" => "interactive community workshop installation and participatory pop-up space",
        _ => match prototype_type {
            1 => "industrial product and service concept prototype",
            2 => "3x3 grid comic storyboard illustration, 9 square panels",
            _ => "clean modern UI interface mockup",
        },
    };

    let (style_cue, width, height) = match style {
        "wireframe" => (
            "hand-drawn marker and pencil UI wireframe sketch on crisp white design paper, clean lines, minimal shading, no readable text",
            768,
            512,
        ),
        "modern-ui" => (
            "ultra-clean modern minimalist product UI high-fidelity mockup, soft neutral background, refined typography shapes, Apple and Linear design aesthetic, no garbled text",
            768,
            512,
        ),
        "industrial" => (
            "studio industrial product design 3D render, matte materials, soft global illumination, clean minimal backdrop, architectural quality",
            768,
            512,
        ),
        "storyboard" => (
            "warm cinematic storyboard illustration, sequential visual storytelling frames, expressive lighting, clean composition, NO text, NO subtitles",
            768,
            768,
        ),
        "illustration" => (
            "warm editorial hand-drawn concept illustration, gouache and ink accents, inviting human-centered design mood, clean background",
            768,
            512,
        ),
        "photorealistic" => (
            "authentic documentary lifestyle photography, natural daylight, real people interacting naturally in a bright contemporary space, shallow depth of field",
            768,
            512,
        ),
        _ => match prototype_type {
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
        },
    };

    let fallback_prompt = format!(
        "{scenario_cue}, {style_cue}, human-centered design thinking prototype concept"
    );

    let english_prompt = if !ollama_model.trim().is_empty() {
        let user_msg = format!(
            "Convert this design-thinking prototype brief into ONE concise English Stable Diffusion 1.5 prompt (max 55 words, comma-separated visual tags, no Chinese, no markdown):\nScenario: {scenario_cue}\nVisual style: {style_cue}\nCore idea: {idea}\nPrototype purpose: {purpose}\nVisual details: {description}\nLatest user iteration request: {iteration_note}"
        );
        ollama::generate_text(
            ollama_model,
            ollama_port,
            "You output only a single concise English Stable Diffusion 1.5 prompt with rich visual details and no explanations.",
            &user_msg,
            None,
            0.35,
            130,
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
