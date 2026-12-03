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
    #[cfg(target_os = "windows")]
    {
        if let Ok(appdata) = std::env::var("APPDATA") {
            let venv_py = Path::new(&appdata)
                .join("AIDT")
                .join("image-venv")
                .join("Scripts")
                .join("python.exe");
            if venv_py.is_file() {
                return venv_py.to_string_lossy().to_string();
            }
        }
        let local_venv = root_dir
            .join("image-engine")
            .join(".venv")
            .join("Scripts")
            .join("python.exe");
        if local_venv.is_file() {
            return local_venv.to_string_lossy().to_string();
        }
        if let Some(path_os) = std::env::var_os("PATH") {
            for dir in std::env::split_paths(&path_os) {
                let dir_lower = dir.to_string_lossy().to_lowercase();
                if dir_lower.contains("windowsapps") {
                    continue;
                }
                let cand = dir.join("python.exe");
                if cand.is_file() {
                    return cand.to_string_lossy().to_string();
                }
            }
        }
        "python".to_string()
    }
    #[cfg(not(target_os = "windows"))]
    {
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
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }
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

#[derive(Debug, Clone)]
pub struct SdParams {
    pub steps: i64,
    pub guidance_scale: f64,
    pub width: Option<i64>,
    pub height: Option<i64>,
    pub seed: Option<i64>,
    pub prompt_prefix: String,
    pub negative_prompt: String,
}

impl Default for SdParams {
    fn default() -> Self {
        Self {
            steps: 6,
            guidance_scale: 2.0,
            width: None,
            height: None,
            seed: None,
            prompt_prefix: String::new(),
            negative_prompt: String::new(),
        }
    }
}

fn clamp_dim(v: i64) -> i64 {
    (v.clamp(256, 1024) / 8) * 8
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
    sd_params: &SdParams,
    ollama_model: &str,
    ollama_port: u16,
) -> Result<Value, String> {
    let _ = prototype_type;
    let scenario_subject = match scenario {
        "storyboard" => "4-panel 2x2 grid user journey storyboard comic panels on bright white page, sequential scenes showing user pain point, discovering the solution, using the product happily, positive outcome",
        "app" => "mobile app screens showing cards, map pin, profile avatars, action buttons",
        "web" => "web dashboard interface with sidebar navigation, clean data cards, matching list, colorful status tags",
        "service" => "welcoming community service space with interactive kiosk, wayfinding board, people collaborating",
        "video" => "sequential human-centered story scenes showing a user discovering and enjoying the solution",
        "product" => "ergonomic smart physical device with tactile controls and clean minimal form",
        "event" => "bright interactive pop-up workshop booth with colorful sticky-note wall and smiling participants",
        _ => "clean design thinking prototype layout",
    };

    let (style_prefix, style_negative, width, height) = match style {
        "wireframe" => (
            "flat 2D top-down UX wireframe sketch on bright white paper, crisp black fineliner ink drawing, neat UI layout boxes, clean icons, subtle warm highlighter accents, bright even daylight",
            "dark background, black background, 3d render, monitor, laptop, desk, hand, mouse, gloomy, vignette, blurry, messy, photo, watermark",
            768,
            512,
        ),
        "modern-ui" => (
            "flat 2D UI UX interface design screenshot, full-bleed bright white light-mode screen, Dribbble Behance featured SaaS web and app design, crisp rounded white cards, vibrant indigo and warm coral accent buttons, clean vector charts and avatars, ultra bright clean layout",
            "3d render, computer monitor, screen bezel, laptop, desk, table, hand, mouse, keyboard, dark mode, dark background, black theme, gloomy, vignette, shadow, moody lighting, photograph, blurry, low contrast, watermark",
            768,
            512,
        ),
        "industrial" => (
            "bright high-key white seamless studio product photography, Dieter Rams minimalist industrial design, matte warm white and brushed aluminum materials, subtle coral accent button, soft studio softbox lighting, crisp clean silhouette",
            "dark background, black background, gloomy, cluttered room, blurry, low quality, distorted, watermark, text",
            768,
            512,
        ),
        "storyboard" => (
            "clean 2x2 storyboard panels on bright white page, warm modern editorial animation illustration, friendly characters using the product in bright daylight, vibrant clean colors, crisp ink outlines",
            "dark, gloomy, horror, text, letters, speech bubbles, subtitles, blurry, deformed, watermark",
            768,
            768,
        ),
        "illustration" => (
            "bright modern editorial concept illustration, Notion and Airbnb illustration style, warm sunlit pastel palette, friendly diverse people collaborating, clean white background, crisp flat vector and gouache texture",
            "dark background, black background, 3d render, gloomy, moody, blurry, distorted faces, watermark, text",
            768,
            512,
        ),
        "photorealistic" => (
            "bright natural daylight documentary lifestyle photography, airy sunlit modern campus or community space, smiling people naturally interacting together, clean Fujifilm colors, sharp focus, high brightness",
            "dark, gloomy, night, neon, moody shadow, blurry, deformed hands, ugly, watermark, text",
            768,
            512,
        ),
        _ => (
            "flat 2D UI UX interface design screenshot, bright white light-mode screen, Dribbble featured clean layout, crisp cards and colorful accent buttons, flat vector design",
            "3d render, monitor, desk, hand, dark background, gloomy, vignette, blurry, watermark",
            768,
            512,
        ),
    };

    // Ask local LLM ONLY to translate the user's specific content/iteration into 10-16 crisp English visual keywords (never overriding our locked style/lighting!)
    let subject_tags = if !ollama_model.trim().is_empty() {
        let user_msg = format!(
            "Extract ONLY 10 to 16 concise English visual keywords (comma-separated nouns/visual elements, NO style words, NO monitor/desk words, NO Chinese, NO explanations) describing what should appear visually in this design prototype:\nIdea: {idea}\nPurpose: {purpose}\nDetails: {description}\nUser tweak: {iteration_note}"
        );
        ollama::generate_text(
            ollama_model,
            ollama_port,
            "Output ONLY comma-separated English visual content keywords (max 18 words). No sentences, no quotes, no markdown.",
            &user_msg,
            None,
            0.25,
            60,
        )
        .await
        .ok()
        .map(|s| s.trim().trim_matches('"').replace('\n', ", "))
        .filter(|s| !s.is_empty() && s.len() < 220)
        .unwrap_or_else(|| scenario_subject.to_string())
    } else {
        scenario_subject.to_string()
    };

    let prefix_clean = sd_params.prompt_prefix.trim();
    let english_prompt = if prefix_clean.is_empty() {
        format!("{style_prefix}, {scenario_subject}, {subject_tags}")
    } else {
        format!("{prefix_clean}, {style_prefix}, {scenario_subject}, {subject_tags}")
    };

    let neg_extra = sd_params.negative_prompt.trim();
    let negative_prompt = if neg_extra.is_empty() {
        style_negative.to_string()
    } else {
        format!("{style_negative}, {neg_extra}")
    };

    let eff_width = clamp_dim(sd_params.width.unwrap_or(width));
    let eff_height = clamp_dim(sd_params.height.unwrap_or(height));
    let eff_steps = sd_params.steps.clamp(4, 12);
    let eff_guidance = sd_params.guidance_scale.clamp(0.5, 8.0);
    let eff_seed = sd_params.seed.filter(|&s| s >= 0);

    let mut payload = json!({
        "prompt": english_prompt,
        "negative_prompt": negative_prompt,
        "width": eff_width,
        "height": eff_height,
        "steps": eff_steps,
        "guidance_scale": eff_guidance
    });
    if let Some(seed) = eff_seed {
        payload["seed"] = json!(seed);
    }

    let client = loopback_client(120);
    let res = client
        .post(format!("http://127.0.0.1:{port}/api/generate"))
        .json(&payload)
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
        "model": body.get("model").and_then(|v| v.as_str()).unwrap_or("SD 1.5 + LCM"),
        "params": {
            "width": eff_width,
            "height": eff_height,
            "steps": eff_steps,
            "guidanceScale": eff_guidance,
            "seed": eff_seed
        }
    }))
}
