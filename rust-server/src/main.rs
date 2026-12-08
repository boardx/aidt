mod forma;
mod image;
mod models;
mod ollama;
mod pdf;
mod store;
mod voice;
mod workflow;

use axum::{
    extract::{DefaultBodyLimit, Path as AxumPath, Query, State},
    http::{header, HeaderMap, HeaderValue, StatusCode, Uri},
    response::{IntoResponse, Response},
    routing::{get, post, put},
    Json, Router,
};
use models::ModelManager;
use percent_encoding::{utf8_percent_encode, NON_ALPHANUMERIC};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs;
use std::net::SocketAddr;
use std::sync::Arc;
use store::Store;

struct AppState {
    store: Store,
    models: ModelManager,
    port: u16,
    started_at: std::time::Instant,
}

async fn api_health(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    Json(json!({
        "ok": true,
        "server": "aidt-rust",
        "version": env!("CARGO_PKG_VERSION"),
        "uptimeSecs": state.started_at.elapsed().as_secs(),
        "sttReady": voice::find_sensevoice_runtime(&state.store.root_dir).is_some(),
        "qwenReady": voice::find_qwen_runtime(&state.store.root_dir).is_some(),
        "formaReady": forma::find_forma_binary(&state.store.root_dir).is_some()
    }))
}

fn json_err(status: StatusCode, msg: impl Into<String>) -> Response {
    (status, Json(json!({ "error": msg.into() }))).into_response()
}

fn extract_engine(body: &Value, ws: &Value) -> (String, u16) {
    let model = body
        .pointer("/engine/model")
        .and_then(|v| v.as_str())
        .or_else(|| ws.pointer("/engine/model").and_then(|v| v.as_str()))
        .unwrap_or("")
        .to_string();
    let port = body
        .pointer("/engine/port")
        .and_then(|v| v.as_u64())
        .or_else(|| ws.pointer("/engine/port").and_then(|v| v.as_u64()))
        .unwrap_or(11434) as u16;
    (model, port)
}

async fn api_engine_status(Query(q): Query<HashMap<String, String>>) -> impl IntoResponse {
    let port: u16 = q.get("port").and_then(|s| s.parse().ok()).unwrap_or(11434);
    let model = q.get("model").map(|s| s.as_str()).unwrap_or("");
    Json(ollama::check_engine(port, model).await)
}

async fn api_engine_start(Json(body): Json<Value>) -> Response {
    let port = body.get("port").and_then(|v| v.as_u64()).unwrap_or(11434) as u16;
    match ollama::start_local_engine(port).await {
        Ok(st) => Json(st).into_response(),
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    }
}

async fn api_voice_status(
    State(state): State<Arc<AppState>>,
    Query(q): Query<HashMap<String, String>>,
) -> impl IntoResponse {
    let port: u16 = q.get("port").and_then(|s| s.parse().ok()).unwrap_or(8088);
    Json(voice::check_voice_engine(&state.store.root_dir, port).await)
}

async fn api_voice_start(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Value>,
) -> Response {
    let port = body.get("port").and_then(|v| v.as_u64()).unwrap_or(8088) as u16;
    match voice::start_minicpm_voice(&state.store.root_dir, port).await {
        Ok(st) => Json(st).into_response(),
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    }
}

async fn api_voice_tts(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Value>,
) -> Response {
    let text = body.get("text").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
    let speaker = if body["voice"] == "vivian" { "vivian" } else { "dylan" };
    if text.is_empty() {
        return json_err(StatusCode::BAD_REQUEST, "缺少朗读文本");
    }
    let root = state.store.root_dir.clone();
    match tokio::task::spawn_blocking(move || voice::synthesize_local_speech(&root, &text, speaker)).await {
        Ok(Ok(b64)) => Json(json!({ "audioBase64": b64, "mimeType": "audio/wav" })).into_response(),
        Ok(Err(e)) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

async fn api_voice_stt(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Value>,
) -> Response {
    let audio_b64 = body
        .get("audioBase64")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim();
    if audio_b64.is_empty() {
        return json_err(StatusCode::BAD_REQUEST, "缺少音频数据");
    }
    match voice::transcribe_local_audio(&state.store.root_dir, audio_b64).await {
        Ok(text) => Json(json!({ "ok": true, "text": text })).into_response(),
        Err(e) if e.contains("Base64") || e.contains("解码失败") => json_err(StatusCode::BAD_REQUEST, e),
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    }
}

async fn api_forma_status(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut status = forma::check_forma_engine(&state.store.root_dir);
    status["templates"] = forma::sand3d_prototype_templates();
    Json(status)
}

async fn api_engine_test(Json(body): Json<Value>) -> Response {
    let port = body.get("port").and_then(|v| v.as_u64()).unwrap_or(11434) as u16;
    let requested_model = body
        .get("model")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let status = ollama::check_engine(port, &requested_model).await;
    if !status.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
        let msg = status
            .get("message")
            .and_then(|v| v.as_str())
            .unwrap_or("本地 Ollama 服务未就绪");
        return json_err(StatusCode::BAD_GATEWAY, msg);
    }
    let model = if !requested_model.is_empty() {
        requested_model
    } else {
        status
            .get("activeModel")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string()
    };
    if model.is_empty() {
        return json_err(StatusCode::BAD_REQUEST, "未找到可用的本地模型，请先在「模型管理」下载模型。");
    }
    let started = std::time::Instant::now();
    match ollama::generate_text(
        &model,
        port,
        "You are a concise health-check assistant. Reply in one short sentence.",
        "请简短回复：AIDT 本地模型连接正常。",
        None,
        0.1,
        40,
    )
    .await
    {
        Ok(reply) => Json(json!({
            "ok": true,
            "model": model,
            "port": port,
            "elapsedMs": started.elapsed().as_millis() as u64,
            "reply": reply.trim()
        }))
        .into_response(),
        Err(e) => json_err(StatusCode::BAD_GATEWAY, format!("模型推理测试失败：{e}")),
    }
}

async fn api_image_test(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Value>,
) -> Response {
    let port = body.get("port").and_then(|v| v.as_u64()).unwrap_or(8090) as u16;
    let status = image::check_image_engine(port).await;
    if !status.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
        if let Err(e) = image::start_image_engine(&state.store.root_dir, port).await {
            return json_err(StatusCode::BAD_GATEWAY, e);
        }
        let recheck = image::check_image_engine(port).await;
        if !recheck.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
            let msg = recheck
                .get("message")
                .and_then(|v| v.as_str())
                .unwrap_or("图片引擎尚未就绪");
            return json_err(StatusCode::BAD_GATEWAY, msg);
        }
    }
    let client = reqwest::Client::builder()
        .no_proxy()
        .timeout(std::time::Duration::from_secs(120))
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());
    let payload = json!({
        "prompt": "bright sunlit ceramic coffee mug on a clean wooden desk, minimalist product photo, high key studio lighting, crisp sharp focus",
        "negative_prompt": "black, dark, blurry, lowres, watermark",
        "width": 512,
        "height": 512,
        "steps": 4,
        "guidance_scale": 1.5
    });
    let started = std::time::Instant::now();
    let res = match client
        .post(format!("http://127.0.0.1:{port}/api/generate"))
        .json(&payload)
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => return json_err(StatusCode::BAD_GATEWAY, format!("连接图片引擎失败：{e}")),
    };
    if !res.status().is_success() {
        return json_err(
            StatusCode::BAD_GATEWAY,
            format!("图片引擎返回 HTTP {}", res.status()),
        );
    }
    let Ok(val) = res.json::<Value>().await else {
        return json_err(StatusCode::BAD_GATEWAY, "图片引擎返回了无效 JSON");
    };
    let Some(b64) = val.get("image_base64").and_then(|v| v.as_str()) else {
        return json_err(StatusCode::BAD_GATEWAY, "图片引擎未返回图像数据");
    };
    let mime = val
        .get("mime_type")
        .and_then(|v| v.as_str())
        .unwrap_or("image/png");
    let is_black = val.get("is_black").and_then(|v| v.as_bool()).unwrap_or(false);
    Json(json!({
        "ok": !is_black,
        "isBlack": is_black,
        "dataUrl": format!("data:{mime};base64,{b64}"),
        "elapsedMs": val.get("elapsed_ms").and_then(|v| v.as_u64()).unwrap_or(started.elapsed().as_millis() as u64),
        "model": val.get("model").and_then(|v| v.as_str()).unwrap_or("SD 1.5 + LCM"),
        "device": val.get("device").and_then(|v| v.as_str()).unwrap_or(""),
        "message": if is_black {
            "检测到测试生图结果全黑（可能是旧进程仍在使用 fp16），请重启应用以加载 float32 修复版。"
        } else {
            "本地生图测试通过，图像色彩与结构正常。"
        }
    }))
    .into_response()
}

async fn api_image_status(Query(q): Query<HashMap<String, String>>) -> impl IntoResponse {
    let port: u16 = q.get("port").and_then(|s| s.parse().ok()).unwrap_or(8090);
    Json(image::check_image_engine(port).await)
}

async fn api_image_start(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Value>,
) -> Response {
    let port = body.get("port").and_then(|v| v.as_u64()).unwrap_or(8090) as u16;
    match image::start_image_engine(&state.store.root_dir, port).await {
        Ok(st) => Json(st).into_response(),
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    }
}

async fn api_models_catalog(
    State(state): State<Arc<AppState>>,
    Query(q): Query<HashMap<String, String>>,
) -> impl IntoResponse {
    let port: u16 = q.get("port").and_then(|s| s.parse().ok()).unwrap_or(11434);
    let models = state
        .models
        .get_catalog_status(&state.store.root_dir, &state.store.models_dir, port)
        .await;
    let hardware = models::detect_hardware_recommendation();
    Json(json!({
        "ok": true,
        "models": models,
        "modelsDir": state.store.models_dir.to_string_lossy(),
        "hardware": hardware
    }))
}

async fn api_models_download(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Value>,
) -> Response {
    let id = body.get("id").and_then(|v| v.as_str()).unwrap_or("");
    let port = body.get("port").and_then(|v| v.as_u64()).unwrap_or(11434) as u16;
    let mirror = body
        .get("mirror")
        .and_then(|v| v.as_str())
        .unwrap_or("https://hf-mirror.com")
        .to_string();
    match state
        .models
        .start_download(id, state.store.models_dir.clone(), port, mirror)
        .await
    {
        Ok(task) => Json(json!({ "ok": true, "task": task })).into_response(),
        Err(e) => json_err(StatusCode::BAD_REQUEST, e),
    }
}

async fn api_models_pause(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Value>,
) -> impl IntoResponse {
    let id = body.get("id").and_then(|v| v.as_str()).unwrap_or("");
    let task = state.models.pause_download(id).await;
    Json(json!({ "ok": true, "task": task }))
}

async fn api_models_delete(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Value>,
) -> Response {
    let id = body.get("id").and_then(|v| v.as_str()).unwrap_or("");
    let port = body.get("port").and_then(|v| v.as_u64()).unwrap_or(11434) as u16;
    match state
        .models
        .delete_model(id, &state.store.models_dir, port)
        .await
    {
        Ok(()) => Json(json!({ "ok": true, "id": id, "deleted": true })).into_response(),
        Err(e) => json_err(StatusCode::BAD_REQUEST, e),
    }
}

async fn api_export_pdf(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Value>,
) -> Response {
    let html = body.get("html").and_then(|v| v.as_str()).unwrap_or("").to_string();
    if html.trim().is_empty() {
        return json_err(StatusCode::BAD_REQUEST, "缺少要导出的 HTML 内容");
    }
    let format = body
        .get("format")
        .and_then(|v| v.as_str())
        .unwrap_or("a4-landscape")
        .to_string();
    let raw_name = body
        .get("filename")
        .and_then(|v| v.as_str())
        .unwrap_or("aidt-export.pdf")
        .trim()
        .replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_");
    let safe_name = if raw_name.is_empty() {
        "aidt-export.pdf".to_string()
    } else if raw_name.to_lowercase().ends_with(".pdf") {
        raw_name
    } else {
        format!("{raw_name}.pdf")
    };
    let workshop_id = body.get("workshopId").and_then(|v| v.as_str()).map(String::from);
    let base_url = format!("http://127.0.0.1:{}/", state.port);
    let root = state.store.root_dir.clone();

    let res = tokio::task::spawn_blocking(move || {
        pdf::render_html_to_pdf_bytes(&root, &html, &format, &base_url)
    })
    .await;

    match res {
        Ok(Ok(bytes)) => {
            if let Some(ws_id) = workshop_id {
                let safe_ws: String = ws_id
                    .chars()
                    .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
                    .collect();
                if !safe_ws.is_empty() {
                    let dir = state.store.output_dir.join(safe_ws);
                    let _ = fs::create_dir_all(&dir);
                    let _ = fs::write(dir.join(&safe_name), &bytes);
                }
            }
            let encoded = utf8_percent_encode(&safe_name, NON_ALPHANUMERIC).to_string();
            let mut headers = HeaderMap::new();
            headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/pdf"));
            headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
            if let Ok(cd) = HeaderValue::from_str(&format!(
                "attachment; filename=\"aidt-export.pdf\"; filename*=UTF-8''{encoded}"
            )) {
                headers.insert(header::CONTENT_DISPOSITION, cd);
            }
            (StatusCode::OK, headers, bytes).into_response()
        }
        Ok(Err(e)) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

async fn api_list_workshops(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let active = state.store.get_or_create_default();
    let workshops = state.store.list_workshops();
    Json(json!({ "workshops": workshops, "active": active }))
}

async fn api_create_workshop(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Value>,
) -> Response {
    let team_name = body.get("teamName").and_then(|v| v.as_str()).unwrap_or("").trim();
    let members = body.get("members").and_then(|v| v.as_str()).unwrap_or("").trim();
    let raw_title = body.get("title").and_then(|v| v.as_str()).unwrap_or("").trim();
    let title = if !raw_title.is_empty() {
        raw_title.to_string()
    } else if !team_name.is_empty() {
        format!("{team_name} · 设计思维工作坊")
    } else {
        format!("设计思维工作坊 · 第 {} 轮", state.store.list_workshops().len() + 1)
    };
    let mut ws = state.store.create_empty_workshop(&title, team_name, members);
    if let Some(port) = body.pointer("/engine/port").and_then(|v| v.as_u64()) {
        ws["engine"]["port"] = json!(port);
    }
    if let Some(model) = body.pointer("/engine/model").and_then(|v| v.as_str()) {
        ws["engine"]["model"] = json!(model);
    }
    match state.store.save_workshop(&mut ws) {
        Ok(saved) => Json(json!({ "workshop": saved, "workshops": state.store.list_workshops() })).into_response(),
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    }
}

async fn api_get_workshop(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
) -> Response {
    match state.store.load_workshop(&id) {
        Some(ws) => Json(json!({ "workshop": ws })).into_response(),
        None => json_err(StatusCode::NOT_FOUND, "未找到对应的工作坊"),
    }
}

async fn api_patch_workshop(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
    Json(body): Json<Value>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到对应的工作坊");
    };
    if let Some(title) = body.get("title").and_then(|v| v.as_str()).map(str::trim).filter(|s| !s.is_empty()) {
        ws["title"] = json!(title);
    }
    if let Some(team) = body.get("teamName").and_then(|v| v.as_str()) {
        ws["teamName"] = json!(team.trim());
    }
    if let Some(mem) = body.get("members").and_then(|v| v.as_str()) {
        ws["members"] = json!(mem.trim());
    }
    if let Some(port) = body.pointer("/engine/port").and_then(|v| v.as_u64()) {
        ws["engine"]["port"] = json!(port);
    }
    if let Some(model) = body.pointer("/engine/model").and_then(|v| v.as_str()) {
        ws["engine"]["model"] = json!(model);
    }
    match state.store.save_workshop(&mut ws) {
        Ok(saved) => Json(json!({ "workshop": saved, "workshops": state.store.list_workshops() })).into_response(),
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    }
}

async fn api_delete_workshop(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
) -> impl IntoResponse {
    state.store.delete_workshop(&id);
    let active = state.store.get_or_create_default();
    let workshops = state.store.list_workshops();
    Json(json!({ "active": active, "workshops": workshops }))
}

async fn api_step_enter(
    State(state): State<Arc<AppState>>,
    AxumPath((id, idx)): AxumPath<(String, usize)>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到工作坊");
    };
    if !workflow::is_unlocked(&ws, idx) {
        return (StatusCode::FORBIDDEN, Json(json!({ "error": "前序步骤尚未确认，当前步骤已锁定。", "unlocked": false }))).into_response();
    }
    workflow::sync_step_handoff(&mut ws, idx);
    // If entering Step 05 and local SD 1.5 + LCM model is already downloaded, auto-start image engine in background!
    if idx == 4 && state.store.models_dir.join("sd15-lcm").join(".complete.json").is_file() {
        let root_clone = state.store.root_dir.clone();
        tokio::spawn(async move {
            let _ = image::start_image_engine(&root_clone, 8090).await;
        });
    }
    let _ = state.store.save_workshop(&mut ws);
    Json(json!({ "workshop": ws, "unlocked": true })).into_response()
}

async fn api_step_message(
    State(state): State<Arc<AppState>>,
    AxumPath((id, idx)): AxumPath<(String, usize)>,
    Json(body): Json<Value>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到工作坊");
    };
    let raw_msg = body.get("message").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
    let (model, port) = extract_engine(&body, &ws);
    if let Some(lang) = body.pointer("/engine/lang").and_then(|v| v.as_str()) {
        ws["engine"]["lang"] = json!(lang);
    }

    // Handle optional attached images sent together with the message!
    let mut attached_urls: Vec<String> = Vec::new();
    let mut attached_names: Vec<String> = Vec::new();
    if let Some(imgs) = body.get("images").and_then(|v| v.as_array()) {
        let (_, max_imgs) = ollama::inspect_model_vision(port, &model).await;
        let cap = if max_imgs > 0 { max_imgs } else { 4 };
        for (i, item) in imgs.iter().take(cap).enumerate() {
            let durl = item.get("dataUrl").and_then(|v| v.as_str()).unwrap_or("").trim();
            if durl.is_empty() || durl.len() > 8 * 1024 * 1024 {
                continue;
            }
            let name = item
                .get("name")
                .and_then(|v| v.as_str())
                .unwrap_or("附件图片.jpg")
                .trim()
                .to_string();
            attached_urls.push(durl.to_string());
            attached_names.push(if name.is_empty() { format!("附件图片{}.jpg", i + 1) } else { name });
        }
    }

    let mut effective_msg = raw_msg.clone();
    if !attached_urls.is_empty() && idx < 6 {
        let vision_prompt = match idx {
            0 => "请仔细识别所有附件图片中的白板与便利贴文字，逐条完整转写，重点提取「目标用户」「具体场景」「遇到的问题」。",
            1 => "请识别所有附件图片中的访谈笔记、用户原话与关键行为。",
            2 => "请识别所有附件图片中的用户画像、核心需求、阻碍与 HMW 草稿。",
            3 => "请识别所有附件图片中的创意点子、草图说明与投票标记。",
            4 => "请识别所有附件图片中的原型草图、分镜与交互说明。",
            _ => "请识别所有附件图片中的测试反馈、问题与改进建议。",
        };
        let ocr_text = ollama::analyze_images(
            &model,
            port,
            "你是设计思维工作坊的视觉助教。请准确、完整地识别所有附件图片中的便利贴或白板文字，按条目输出中文纯文本，不要编造图片中没有的内容。",
            vision_prompt,
            &attached_urls,
            650,
        )
        .await
        .unwrap_or_default();

        if ws["steps"][idx].get("boardPhotos").and_then(|v| v.as_array()).is_none() {
            ws["steps"][idx]["boardPhotos"] = json!([]);
        }
        if let Some(arr) = ws["steps"][idx]["boardPhotos"].as_array_mut() {
            for (durl, name) in attached_urls.iter().zip(attached_names.iter()) {
                arr.push(json!({
                    "id": uuid::Uuid::new_v4().to_string(),
                    "dataUrl": durl,
                    "name": name,
                    "caption": raw_msg,
                    "ocrText": ocr_text,
                    "uploadedAt": chrono::Utc::now().to_rfc3339()
                }));
            }
        }

        if !ocr_text.trim().is_empty() {
            effective_msg = if raw_msg.is_empty() {
                format!("📷 已发送 {} 张附件图片，识别内容如下：\n{ocr_text}", attached_urls.len())
            } else {
                format!("{raw_msg}\n\n【附件图片识别内容（共 {} 张）】\n{ocr_text}", attached_urls.len())
            };
        } else if raw_msg.is_empty() {
            effective_msg = format!("📷 已上传 {} 张附件图片（当前模型不支持识图或未识别到文字）", attached_urls.len());
        }
    }

    match workflow::process_step_message(&mut ws, idx, &effective_msg, &model, port).await {
        Ok(mut extra) => {
            let _ = state.store.save_workshop(&mut ws);
            if let Some(obj) = extra.as_object_mut() {
                obj.insert("workshop".to_string(), ws);
            }
            Json(extra).into_response()
        }
        Err(e) => json_err(StatusCode::BAD_REQUEST, e),
    }
}

async fn api_step_voice_duplex(
    State(state): State<Arc<AppState>>,
    AxumPath((id, idx)): AxumPath<(String, usize)>,
    Json(body): Json<Value>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到工作坊");
    };
    if !workflow::is_unlocked(&ws, idx) {
        return json_err(StatusCode::FORBIDDEN, "前序步骤尚未确认，无法操作当前步骤。");
    }
    let voice_port = body.get("voicePort").and_then(|v| v.as_u64()).unwrap_or(8088) as u16;
    let audio_b64 = body.get("audioBase64").and_then(|v| v.as_str()).unwrap_or("");
    let fields = ws.pointer(&format!("/steps/{idx}/fields")).cloned().unwrap_or_else(|| json!({}));
    let ctx = format!("当前步骤：第 0{} 步\n已收集字段：{fields}", idx + 1);
    match voice::duplex_turn_minicpm(
        voice_port,
        audio_b64,
        "你是中国传媒大学设计思维学院 AIDT 工作坊的现场语音引导师。小组围坐在摆满便利贴和大白板的桌旁，请用亲切、清晰、简短的中文口语引导他们一步步完成任务。",
        &ctx,
    )
    .await
    {
        Ok(duplex) => {
            let user_text = duplex.get("transcript").and_then(|v| v.as_str()).filter(|s| !s.is_empty()).unwrap_or("（现场语音发言）");
            let reply_text = duplex.get("replyText").and_then(|v| v.as_str()).filter(|s| !s.is_empty()).unwrap_or("已收到小组发言，请继续讨论并把关键点贴到白板上。");
            if let Some(notes) = ws.pointer_mut(&format!("/steps/{idx}/notes")).and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": format!("🎙️ {user_text}"),
                    "reply": reply_text,
                    "aiPowered": true,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
            let _ = state.store.save_workshop(&mut ws);
            Json(json!({
                "workshop": ws,
                "transcript": user_text,
                "reply": reply_text,
                "replyAudioBase64": duplex.get("replyAudioBase64").and_then(|v| v.as_str()).unwrap_or(""),
                "mimeType": duplex.get("mimeType").and_then(|v| v.as_str()).unwrap_or("audio/wav"),
                "model": duplex.get("model").and_then(|v| v.as_str()).unwrap_or("MiniCPM-o 4.5 (4-bit)")
            }))
            .into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    }
}

static ASYNC_JOBS: std::sync::OnceLock<std::sync::Mutex<HashMap<String, Value>>> = std::sync::OnceLock::new();

fn async_jobs_map() -> &'static std::sync::Mutex<HashMap<String, Value>> {
    ASYNC_JOBS.get_or_init(|| std::sync::Mutex::new(HashMap::new()))
}

fn set_async_job(job_id: &str, val: Value) {
    if let Ok(mut map) = async_jobs_map().lock() {
        if map.len() > 64 {
            let done_keys: Vec<String> = map
                .iter()
                .filter(|(_, v)| v.get("status").and_then(|s| s.as_str()) != Some("running"))
                .map(|(k, _)| k.clone())
                .take(32)
                .collect();
            for k in done_keys {
                map.remove(&k);
            }
        }
        map.insert(job_id.to_string(), val);
    }
}

async fn api_get_job(AxumPath(job_id): AxumPath<String>) -> Response {
    let entry = {
        if let Ok(mut map) = async_jobs_map().lock() {
            let is_done = map
                .get(&job_id)
                .and_then(|v| v.get("status"))
                .and_then(|s| s.as_str())
                .map(|s| s != "running")
                .unwrap_or(false);
            if is_done {
                map.remove(&job_id)
            } else {
                map.get(&job_id).cloned()
            }
        } else {
            None
        }
    };
    match entry {
        Some(v) => Json(v).into_response(),
        None => json_err(StatusCode::NOT_FOUND, "任务不存在或已过期"),
    }
}

async fn api_step4_generate_image(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
    Json(body): Json<Value>,
) -> Response {
    if body.get("asyncJob").and_then(|v| v.as_bool()).unwrap_or(false) {
        let job_id = uuid::Uuid::new_v4().to_string();
        set_async_job(&job_id, json!({ "status": "running" }));
        let job_id_bg = job_id.clone();
        tokio::spawn(async move {
            let resp = api_step4_generate_image_sync(state, id, body).await;
            let status = resp.status();
            let bytes = axum::body::to_bytes(resp.into_body(), 40 * 1024 * 1024)
                .await
                .unwrap_or_default();
            let parsed: Value = serde_json::from_slice(&bytes).unwrap_or_else(|_| json!({}));
            if status.is_success() {
                set_async_job(&job_id_bg, json!({ "status": "done", "result": parsed }));
            } else {
                let err_msg = parsed
                    .get("error")
                    .and_then(|v| v.as_str())
                    .unwrap_or("生图任务执行失败")
                    .to_string();
                set_async_job(&job_id_bg, json!({ "status": "error", "error": err_msg }));
            }
        });
        return (StatusCode::ACCEPTED, Json(json!({ "jobId": job_id, "status": "running" }))).into_response();
    }
    api_step4_generate_image_sync(state, id, body).await
}

async fn api_step4_generate_image_sync(
    state: Arc<AppState>,
    id: String,
    body: Value,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到工作坊");
    };
    if !workflow::is_unlocked(&ws, 4) {
        return json_err(StatusCode::FORBIDDEN, "请先完成前四步，再生成原型主图。");
    }
    let img_port = body.get("imagePort").and_then(|v| v.as_u64()).unwrap_or(8090) as u16;
    let p_type = body
        .get("prototypeType")
        .and_then(|v| v.as_i64())
        .or_else(|| ws.pointer("/steps/4/prototypeImage").and_then(|v| v.as_i64()))
        .unwrap_or(0);
    let scenario = body
        .get("scenario")
        .and_then(|v| v.as_str())
        .or_else(|| ws.pointer("/steps/4/prototypeScenario").and_then(|v| v.as_str()))
        .unwrap_or("app")
        .to_string();
    let style = body
        .get("style")
        .and_then(|v| v.as_str())
        .or_else(|| ws.pointer("/steps/4/prototypeStyle").and_then(|v| v.as_str()))
        .unwrap_or("modern-ui")
        .to_string();
    let iteration_note = body
        .get("iterationNote")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let sd_obj = body.get("sdParams");
    let steps = sd_obj
        .and_then(|p| p.get("steps"))
        .and_then(|v| v.as_i64())
        .or_else(|| body.get("steps").and_then(|v| v.as_i64()))
        .unwrap_or(6);
    let guidance_scale = sd_obj
        .and_then(|p| p.get("guidanceScale"))
        .and_then(|v| v.as_f64())
        .unwrap_or(2.0);
    let width = sd_obj
        .and_then(|p| p.get("width"))
        .and_then(|v| v.as_i64())
        .filter(|&w| w > 0);
    let height = sd_obj
        .and_then(|p| p.get("height"))
        .and_then(|v| v.as_i64())
        .filter(|&h| h > 0);
    let seed = sd_obj
        .and_then(|p| p.get("seed"))
        .and_then(|v| v.as_i64())
        .filter(|&s| s >= 0);
    let prompt_prefix = sd_obj
        .and_then(|p| p.get("promptPrefix"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let negative_prompt = sd_obj
        .and_then(|p| p.get("negativePrompt"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let sd_params = image::SdParams {
        steps,
        guidance_scale,
        width,
        height,
        seed,
        prompt_prefix,
        negative_prompt,
    };
    let (model, port) = extract_engine(&body, &ws);
    if let Some(lang) = body.pointer("/engine/lang").and_then(|v| v.as_str()) {
        ws["engine"]["lang"] = json!(lang);
    }
    let _ = image::start_image_engine(&state.store.root_dir, img_port).await;

    let purpose = ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let desc = ws.pointer("/steps/4/fields/展示图说明").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let idea = ws.pointer("/steps/3/fields/一句话点子").and_then(|v| v.as_str()).unwrap_or("").to_string();

    match image::generate_prototype_image(
        img_port,
        p_type,
        &purpose,
        &desc,
        &idea,
        &scenario,
        &style,
        &iteration_note,
        &sd_params,
        &model,
        port,
    )
    .await
    {
        Ok(res) => {
            let data_url = res.get("dataUrl").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let prompt = res.get("englishPrompt").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let elapsed = res.get("elapsedMs").and_then(|v| v.as_u64()).unwrap_or(0);
            let ver_id = uuid::Uuid::new_v4().to_string();
            if ws["steps"][4].get("prototypeGallery").and_then(|v| v.as_array()).is_none() {
                ws["steps"][4]["prototypeGallery"] = json!([]);
            }
            let next_ver = ws["steps"][4]["prototypeGallery"]
                .as_array()
                .map(|a| a.len() + 1)
                .unwrap_or(1);
            if let Some(arr) = ws["steps"][4]["prototypeGallery"].as_array_mut() {
                arr.push(json!({
                    "id": ver_id,
                    "version": next_ver,
                    "dataUrl": data_url,
                    "englishPrompt": prompt,
                    "scenario": scenario,
                    "style": style,
                    "note": iteration_note,
                    "elapsedMs": elapsed,
                    "createdAt": chrono::Utc::now().to_rfc3339()
                }));
            }
            ws["steps"][4]["prototypeScenario"] = json!(scenario);
            ws["steps"][4]["prototypeStyle"] = json!(style);
            ws["steps"][4]["prototypeImage"] = json!(p_type);
            ws["steps"][4]["customPrototypeImage"] = json!(data_url);
            ws["steps"][4]["selectedPrototypeId"] = json!(ver_id);
            ws["steps"][4]["generatedPrompt"] = json!(prompt);
            if ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("").is_empty() && !idea.is_empty() {
                ws["steps"][4]["fields"]["原型用途"] = json!(format!("验证「{idea}」核心交互与体验"));
            }
            if ws.pointer("/steps/4/fields/展示图说明").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
                let desc_auto = if !iteration_note.is_empty() {
                    format!("SD 1.5 + LCM 生成原型 V{next_ver}（{scenario} / {style}）：{iteration_note}")
                } else {
                    format!("SD 1.5 + LCM 生成原型 V{next_ver}（场景：{scenario} · 风格：{style}）")
                };
                ws["steps"][4]["fields"]["展示图说明"] = json!(desc_auto);
            }
            ws["steps"][4]["canConfirm"] = json!(true);
            if let Some(notes) = ws.pointer_mut("/steps/4/notes").and_then(|v| v.as_array_mut()) {
                let user_label = if !iteration_note.is_empty() {
                    format!("🎨 SD 迭代原型 V{next_ver}：{iteration_note}")
                } else {
                    format!("🎨 使用本地 SD 1.5 + LCM 生成原型 V{next_ver}（{scenario} · {style}）")
                };
                notes.push(json!({
                    "value": user_label,
                    "reply": format!("已由本机 SD 1.5 + LCM 生成原型 V{next_ver}（耗时 {:.1} 秒），右侧原型展示板（5-1）已自动更新！你可以在下方继续发消息微调画面（如改风格、加模块），或在版本画廊中选择最满意的一版作为最终产物。", elapsed as f64 / 1000.0),
                    "aiPowered": true,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
            let _ = state.store.save_workshop(&mut ws);
            Json(json!({
                "workshop": ws,
                "dataUrl": res.get("dataUrl"),
                "englishPrompt": res.get("englishPrompt"),
                "elapsedMs": elapsed,
                "version": next_ver,
                "model": res.get("model"),
                "params": res.get("params")
            }))
            .into_response()
        }
        Err(e) => json_err(StatusCode::BAD_GATEWAY, e),
    }
}

fn default_storyboard_frames(ws: &Value, count: usize) -> Vec<Value> {
    let target_count = count.clamp(3, 12);
    let idea = ws
        .pointer("/steps/3/fields/一句话点子")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim();
    let usage = ws
        .pointer("/steps/3/fields/使用过程")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim();
    let purpose = ws
        .pointer("/steps/4/fields/原型用途")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim();
    let pain = ws
        .pointer("/steps/1/fields/发现")
        .and_then(|v| v.as_str())
        .or_else(|| ws.pointer("/steps/2/hmwChoice").and_then(|v| v.as_str()))
        .unwrap_or("")
        .trim();
    let solution_label = if !idea.is_empty() {
        idea
    } else if !purpose.is_empty() {
        purpose
    } else {
        "新设计方案"
    };
    let templates: Vec<(&str, String)> = vec![
        (
            "痛点场景",
            if !pain.is_empty() {
                format!("用户在日常情境中遇到核心痛点：{pain}")
            } else {
                "用户在原有流程中遇到困扰与阻力，急需更省心的体验".to_string()
            },
        ),
        (
            "触发契机",
            format!("突发需求或关键场景出现，用户意识到需要寻找新工具来解决眼前问题"),
        ),
        (
            "首次接触",
            format!("用户在关键时刻发现并打开「{solution_label}」，入口清晰、一目了然"),
        ),
        (
            "快速上手",
            format!("通过简明引导，用户无需复杂学习即可完成首次配置或选择"),
        ),
        (
            "核心操作",
            if !usage.is_empty() {
                format!("用户顺畅完成核心操作：{usage}")
            } else {
                format!("用户使用「{solution_label}」的核心功能，关键任务流畅推进")
            },
        ),
        (
            "智能协同",
            format!("方案在关键节点给出贴心提示或实时辅助，显著降低用户的决策负担"),
        ),
        (
            "突破痛点",
            format!("原本耗时费力的卡点被顺利化解，用户直观看到立即可用的阶段成果"),
        ),
        (
            "满意成果",
            format!("用户轻松达成目标并露出满意笑容，整体体验顺畅、安心且有成就感"),
        ),
        (
            "持续分享",
            format!("用户将「{solution_label}」融入日常习惯，并乐于向同伴与社区推荐"),
        ),
        (
            "延伸场景",
            format!("用户在新的使用情境下再次调用「{solution_label}」，体验依然稳定"),
        ),
        (
            "反馈迭代",
            format!("用户记录使用感受并提出微调建议，帮助方案持续进化"),
        ),
        (
            "长期价值",
            format!("方案带来持续的效率与体验提升，成为用户信赖的日常伙伴"),
        ),
    ];

    templates
        .into_iter()
        .take(target_count)
        .enumerate()
        .map(|(i, (title, desc))| {
            let num = format!("{:02}", i + 1);
            json!({
                "index": i,
                "title": format!("{num} · {title}"),
                "desc": desc,
                "imagePrompt": format!("第{num}格单场景画面：{title}，{desc}，人物外观与真实环境前后一致，自然明亮日光，电影感写实故事板插画")
            })
        })
        .collect()
}

async fn generate_storyboard_frames_llm(
    ws: &Value,
    count: usize,
    model: &str,
    port: u16,
) -> Vec<Value> {
    let target_count = count.clamp(3, 12);
    let fallback = default_storyboard_frames(ws, target_count);
    if model.trim().is_empty() {
        return fallback;
    }
    let hmw = ws.pointer("/steps/2/hmwChoice").and_then(|v| v.as_str()).unwrap_or("");
    let idea = ws.pointer("/steps/3/fields/一句话点子").and_then(|v| v.as_str()).unwrap_or("");
    let usage = ws.pointer("/steps/3/fields/使用过程").and_then(|v| v.as_str()).unwrap_or("");
    let purpose = ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("");
    let pain = ws.pointer("/steps/1/fields/发现").and_then(|v| v.as_str()).unwrap_or("");
    let prompt = format!(
        "请为以下设计思维项目规划一个恰好 {target_count} 步的连贯用户故事板分镜脚本（从痛点情境到首次接触、核心体验、问题解决到满意成果与分享）。\n\
        痛点发现：{pain}\n\
        HMW 命题：{hmw}\n\
        核心点子：{idea}\n\
        使用过程：{usage}\n\
        原型用途：{purpose}\n\n\
        严格只输出 JSON 数组，长度必须为 {target_count}，每项格式：{{\"title\":\"01 · 简短标题\",\"desc\":\"一句具体可视化的中文画面描述（20-45字）\"}}。不要输出任何解释或代码块标记。"
    );
    let Ok(raw) = ollama::generate_text(
        model,
        port,
        "你是资深用户体验与设计思维分镜师。只输出合法的 JSON 数组，不要输出 markdown 代码块或多余说明。",
        &prompt,
        None,
        0.55,
        1400,
    )
    .await
    else {
        return fallback;
    };
    let trimmed = raw.trim();
    let json_slice = if let (Some(s), Some(e)) = (trimmed.find('['), trimmed.rfind(']')) {
        &trimmed[s..=e]
    } else {
        trimmed
    };
    let Ok(arr) = serde_json::from_str::<Vec<Value>>(json_slice) else {
        return fallback;
    };
    if arr.is_empty() {
        return fallback;
    }
    let mut out = Vec::with_capacity(target_count);
    for i in 0..target_count {
        let num = format!("{:02}", i + 1);
        if let Some(item) = arr.get(i) {
            let raw_title = item
                .get("title")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim();
            let desc = item
                .get("desc")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim();
            let title = if raw_title.is_empty() {
                fallback[i]["title"].as_str().unwrap_or(&num).to_string()
            } else if raw_title.starts_with(&num) {
                raw_title.to_string()
            } else {
                format!("{num} · {raw_title}")
            };
            let final_desc = if desc.is_empty() {
                fallback[i]["desc"].as_str().unwrap_or("").to_string()
            } else {
                desc.to_string()
            };
            out.push(json!({ "index": i, "title": title, "desc": final_desc }));
        } else {
            out.push(fallback[i].clone());
        }
    }
    out
}

async fn api_step4_generate_storyboard_frame(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
    Json(body): Json<Value>,
) -> Response {
    if body.get("asyncJob").and_then(|v| v.as_bool()).unwrap_or(false) {
        let job_id = uuid::Uuid::new_v4().to_string();
        set_async_job(&job_id, json!({ "status": "running" }));
        let job_id_bg = job_id.clone();
        tokio::spawn(async move {
            let resp = api_step4_generate_storyboard_frame_sync(state, id, body).await;
            let status = resp.status();
            let bytes = axum::body::to_bytes(resp.into_body(), 40 * 1024 * 1024)
                .await
                .unwrap_or_default();
            let parsed: Value = serde_json::from_slice(&bytes).unwrap_or_else(|_| json!({}));
            if status.is_success() {
                set_async_job(&job_id_bg, json!({ "status": "done", "result": parsed }));
            } else {
                let err_msg = parsed
                    .get("error")
                    .and_then(|v| v.as_str())
                    .unwrap_or("分镜生图任务执行失败")
                    .to_string();
                set_async_job(&job_id_bg, json!({ "status": "error", "error": err_msg }));
            }
        });
        return (StatusCode::ACCEPTED, Json(json!({ "jobId": job_id, "status": "running" }))).into_response();
    }
    api_step4_generate_storyboard_frame_sync(state, id, body).await
}

async fn api_step4_generate_storyboard_frame_sync(
    state: Arc<AppState>,
    id: String,
    body: Value,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到该工作坊");
    };
    let frame_index = body.get("frameIndex").and_then(|v| v.as_u64()).unwrap_or(0) as usize;
    if frame_index >= 12 {
        return json_err(StatusCode::BAD_REQUEST, "分镜序号超出范围（0-11）");
    }
    let total_frames = body.get("totalFrames").and_then(|v| v.as_u64()).unwrap_or(9).clamp(1, 12) as usize;
    let use_prev_ref = body.get("usePrevRef").and_then(|v| v.as_bool()).unwrap_or(true);
    let img2img_strength = body.get("strength").and_then(|v| v.as_f64()).unwrap_or(0.74);
    let style = body
        .get("style")
        .and_then(|v| v.as_str())
        .or_else(|| ws.pointer("/steps/4/prototypeStyle").and_then(|v| v.as_str()))
        .unwrap_or("storyboard")
        .to_string();
    let iteration_note = body
        .get("iterationNote")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let img_port = body.get("imagePort").and_then(|v| v.as_u64()).unwrap_or(8090) as u16;
    let sd_obj = body.get("sdParams");
    let steps = sd_obj
        .and_then(|p| p.get("steps"))
        .or_else(|| body.get("steps"))
        .and_then(|v| v.as_i64())
        .unwrap_or(6);
    let guidance_scale = sd_obj
        .and_then(|p| p.get("guidanceScale"))
        .and_then(|v| v.as_f64())
        .unwrap_or(2.0);
    let width = sd_obj.and_then(|p| p.get("width")).and_then(|v| v.as_i64());
    let height = sd_obj.and_then(|p| p.get("height")).and_then(|v| v.as_i64());
    let seed = sd_obj.and_then(|p| p.get("seed")).and_then(|v| v.as_i64());
    let prompt_prefix = sd_obj
        .and_then(|p| p.get("promptPrefix"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let negative_prompt = sd_obj
        .and_then(|p| p.get("negativePrompt"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let sd_params = image::SdParams {
        steps,
        guidance_scale,
        width,
        height,
        seed,
        prompt_prefix,
        negative_prompt,
    };
    let (model, port) = extract_engine(&body, &ws);
    let _ = image::start_image_engine(&state.store.root_dir, img_port).await;

    // Ensure storyboardFrames exists
    if ws["steps"][4]
        .get("storyboardFrames")
        .and_then(|v| v.as_array())
        .map(|a| a.is_empty())
        .unwrap_or(true)
    {
        ws["steps"][4]["storyboardFrames"] = json!(default_storyboard_frames(&ws, 9));
    }

    let existing_title = ws
        .pointer(&format!("/steps/4/storyboardFrames/{frame_index}/title"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let existing_desc = ws
        .pointer(&format!("/steps/4/storyboardFrames/{frame_index}/desc"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let frame_title = body
        .get("frameTitle")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| {
            if !existing_title.is_empty() {
                existing_title
            } else {
                format!("第 {} 步", frame_index + 1)
            }
        });
    let frame_desc = body
        .get("frameDesc")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or(existing_desc);

    let existing_prompt = ws
        .pointer(&format!("/steps/4/storyboardFrames/{frame_index}/imagePrompt"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let explicit_image_prompt = body
        .get("imagePrompt")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or(existing_prompt);
    let story_anchor = body
        .get("storyAnchor")
        .and_then(|v| v.as_str())
        .or_else(|| ws.pointer("/steps/4/storyboardAnchor").and_then(|v| v.as_str()))
        .unwrap_or("")
        .to_string();
    let prev_frame_data_url: Option<String> = if use_prev_ref && frame_index > 0 {
        ws.pointer(&format!("/steps/4/storyboardFrames/{}/dataUrl", frame_index - 1))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string())
            .filter(|s| !s.is_empty())
    } else {
        None
    };

    let purpose = ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let idea = ws.pointer("/steps/3/fields/一句话点子").and_then(|v| v.as_str()).unwrap_or("").to_string();

    match image::generate_storyboard_frame_image(
        img_port,
        frame_index,
        total_frames,
        &frame_title,
        &frame_desc,
        &explicit_image_prompt,
        &story_anchor,
        prev_frame_data_url.as_deref(),
        img2img_strength,
        &idea,
        &purpose,
        &style,
        &iteration_note,
        &sd_params,
        &model,
        port,
    )
    .await
    {
        Ok(frame) => {
            if let Some(arr) = ws["steps"][4]["storyboardFrames"].as_array_mut() {
                while arr.len() <= frame_index {
                    let i = arr.len();
                    arr.push(json!({ "index": i, "title": format!("第 {} 步", i + 1), "desc": "" }));
                }
                arr[frame_index] = frame.clone();
            }
            ws["steps"][4]["prototypeScenario"] = json!("storyboard");
            ws["steps"][4]["prototypeStyle"] = json!(style);
            ws["steps"][4]["prototypeImage"] = json!(2);
            ws["steps"][4]["storyApproved"] = json!(true);
            if ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("").is_empty() && !idea.is_empty() {
                ws["steps"][4]["fields"]["原型用途"] = json!(format!("用逐格分镜故事板验证「{idea}」的完整用户旅程"));
            }
            if ws.pointer("/steps/4/fields/展示图说明").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
                ws["steps"][4]["fields"]["展示图说明"] = json!(format!("逐格高清分镜故事板（共 {total_frames} 步 · 每步独立 SD 1.5 + LCM 单场景渲染）"));
            }
            ws["steps"][4]["canConfirm"] = json!(true);
            if frame_index + 1 >= total_frames {
                if let Some(notes) = ws.pointer_mut("/steps/4/notes").and_then(|v| v.as_array_mut()) {
                    notes.push(json!({
                        "value": format!("🎞️ 逐格生成分镜故事板（共 {total_frames} 步单场景图）"),
                        "reply": format!("已完成全部 {total_frames} 格高清单场景故事板并同步至右侧原型卡（5-1）！可对任意单格微调文案并单独重绘。"),
                        "aiPowered": true,
                        "timestamp": chrono::Utc::now().to_rfc3339()
                    }));
                }
            }
            let _ = state.store.save_workshop(&mut ws);
            Json(json!({ "workshop": ws, "frame": frame })).into_response()
        }
        Err(e) => json_err(StatusCode::BAD_GATEWAY, e),
    }
}

async fn api_step4_forma_options(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
    Json(body): Json<Value>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到该工作坊");
    };
    let force = body.get("force").and_then(|v| v.as_bool()).unwrap_or(false);
    if !force {
        if let Some(existing) = ws["steps"][4].get("forma3dOptions").and_then(|v| v.as_array()) {
            if !existing.is_empty() {
                return Json(json!({ "workshop": ws, "options": existing })).into_response();
            }
        }
    }
    let (model, port) = extract_engine(&body, &ws);
    let title = ws.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let hmw = ws.pointer("/steps/2/hmwChoice").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let idea = ws.pointer("/steps/3/fields/一句话点子").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let purpose = ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let desc = ws.pointer("/steps/4/fields/展示图说明").and_then(|v| v.as_str()).unwrap_or("").to_string();

    let options = forma::generate_contextual_3d_options(&title, &hmw, &idea, &purpose, &desc, &model, port).await;
    ws["steps"][4]["forma3dOptions"] = json!(options);
    let _ = state.store.save_workshop(&mut ws);
    Json(json!({ "workshop": ws, "options": options })).into_response()
}

async fn api_step4_generate_3d(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
    Json(body): Json<Value>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到该工作坊");
    };
    let template_id = body
        .get("templateId")
        .and_then(|v| v.as_str())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty());
    let custom_script = body
        .get("customScript")
        .and_then(|v| v.as_str())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty());
    let iteration_note = body
        .get("iterationNote")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let (model, port) = extract_engine(&body, &ws);
    let purpose = ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let base_desc = ws.pointer("/steps/4/fields/展示图说明").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let idea = ws.pointer("/steps/3/fields/一句话点子").and_then(|v| v.as_str()).unwrap_or("").to_string();

    let opt_name = body.pointer("/selectedOption/name").and_then(|v| v.as_str()).unwrap_or("").trim();
    let opt_desc = body.pointer("/selectedOption/description").and_then(|v| v.as_str()).unwrap_or("").trim();
    let opt_dims = body.pointer("/selectedOption/dimensions").and_then(|v| v.as_str()).unwrap_or("").trim();
    let desc = if !opt_name.is_empty() {
        format!("选定3D方案：{opt_name}；结构特征：{opt_desc}；建议尺寸：{opt_dims}；补充说明：{base_desc}")
    } else {
        base_desc
    };

    let out_dir = state.store.data_dir.join(&id).join("3d");
    match forma::generate_3d_prototype(
        &state.store.root_dir,
        &out_dir,
        &idea,
        &purpose,
        &desc,
        &iteration_note,
        custom_script,
        template_id,
        &model,
        port,
    )
    .await
    {
        Ok(res) => {
            let preview = res.get("previewDataUrl").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let script = res.get("script").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let glb_file = res.get("glbFile").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let stl_file = res.get("stlFile").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let blueprint_file = res.get("blueprintFile").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let elapsed = res.get("elapsedMs").and_then(|v| v.as_u64()).unwrap_or(0);
            let repaired = res.get("repaired").and_then(|v| v.as_bool()).unwrap_or(false);
            let used_tpl = res.get("templateId").and_then(|v| v.as_str()).unwrap_or("").to_string();

            if ws["steps"][4].get("forma3dGallery").and_then(|v| v.as_array()).is_none() {
                ws["steps"][4]["forma3dGallery"] = json!([]);
            }
            let next_ver = ws["steps"][4]["forma3dGallery"]
                .as_array()
                .map(|a| a.len() + 1)
                .unwrap_or(1);
            let ver_id = uuid::Uuid::new_v4().to_string();
            let entry = json!({
                "id": ver_id,
                "version": next_ver,
                "templateId": used_tpl,
                "note": iteration_note,
                "script": script,
                "previewDataUrl": preview,
                "glbFile": glb_file,
                "stlFile": stl_file,
                "blueprintFile": blueprint_file,
                "elapsedMs": elapsed,
                "repaired": repaired,
                "createdAt": chrono::Utc::now().to_rfc3339()
            });
            if let Some(arr) = ws["steps"][4]["forma3dGallery"].as_array_mut() {
                arr.push(entry.clone());
            }
            ws["steps"][4]["prototypeScenario"] = json!("3d-forma");
            ws["steps"][4]["selectedForma3dId"] = json!(ver_id);
            ws["steps"][4]["customPrototypeImage"] = json!(preview);
            ws["steps"][4]["prototypeImage"] = json!(1);
            ws["steps"][4]["canConfirm"] = json!(true);
            if ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("").is_empty() && !idea.is_empty() {
                ws["steps"][4]["fields"]["原型用途"] = json!(format!("用 3D 实体模型验证「{idea}」的造型结构与人机尺度"));
            }
            if ws.pointer("/steps/4/fields/展示图说明").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
                ws["steps"][4]["fields"]["展示图说明"] = json!(format!("Forma + Sand3D 参数化 3D 原型 V{next_ver}（含四视图渲染、GLB 交互模型与 STL 3D 打印文件）"));
            }
            if let Some(notes) = ws.pointer_mut("/steps/4/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": if !iteration_note.is_empty() { format!("🧊 3D 原型 V{next_ver}：{iteration_note}") } else { format!("🧊 生成 3D 实体原型 V{next_ver}（Forma + Sand3D）") },
                    "reply": format!("已由内置 Forma 引擎生成 3D 实体原型 V{next_ver}（耗时 {elapsed} ms，零显卡），右侧原型板（5-1）已更新四视图！支持下载 .STL 直接 3D 打印或 .GLB 展示。"),
                    "aiPowered": true,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
            let _ = state.store.save_workshop(&mut ws);
            Json(json!({ "workshop": ws, "model": entry })).into_response()
        }
        Err(e) if e.contains("语法错误") => json_err(StatusCode::BAD_REQUEST, e),
        Err(e) => json_err(StatusCode::BAD_GATEWAY, e),
    }
}

async fn api_step4_get_3d_asset(
    State(state): State<Arc<AppState>>,
    AxumPath((id, filename)): AxumPath<(String, String)>,
) -> Response {
    if filename.contains("..") || filename.contains('/') || filename.contains('\\') {
        return json_err(StatusCode::BAD_REQUEST, "无效的文件名");
    }
    let path = state.store.data_dir.join(&id).join("3d").join(&filename);
    let Ok(bytes) = fs::read(&path) else {
        return json_err(StatusCode::NOT_FOUND, "未找到该 3D 文件");
    };
    let mime = if filename.ends_with(".glb") {
        "model/gltf-binary"
    } else if filename.ends_with(".stl") {
        "model/stl"
    } else if filename.ends_with(".svg") {
        "image/svg+xml; charset=utf-8"
    } else if filename.ends_with(".png") {
        "image/png"
    } else {
        "application/octet-stream"
    };
    let mut headers = HeaderMap::new();
    headers.insert(header::CONTENT_TYPE, HeaderValue::from_static(mime));
    headers.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=86400"));
    if !filename.ends_with(".svg") {
        if let Ok(disp) = HeaderValue::from_str(&format!("attachment; filename=\"{filename}\"")) {
            headers.insert(header::CONTENT_DISPOSITION, disp);
        }
    }
    (StatusCode::OK, headers, bytes).into_response()
}

async fn api_step_action(
    State(state): State<Arc<AppState>>,
    AxumPath((id, idx)): AxumPath<(String, usize)>,
    Json(body): Json<Value>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到工作坊");
    };
    if !workflow::is_unlocked(&ws, idx) {
        return json_err(StatusCode::FORBIDDEN, "前序步骤尚未确认，无法操作当前步骤。");
    }
    let action = body.get("action").and_then(|v| v.as_str()).unwrap_or("");
    let (model, port) = extract_engine(&body, &ws);
    if let Some(lang) = body.pointer("/engine/lang").and_then(|v| v.as_str()) {
        ws["engine"]["lang"] = json!(lang);
    }

    match (action, idx) {
        ("rechoose_topic", 0) => {
            ws["steps"][0]["ready"] = json!(false);
            ws["steps"][0]["confirmed"] = json!(false);
            ws["steps"][0]["chosen"] = Value::Null;
        }
        ("choose_topic", 0) => {
            let i = body.get("index").and_then(|v| v.as_u64()).unwrap_or(0) as usize;
            let chosen = ws.pointer(&format!("/steps/0/candidates/{i}")).and_then(|v| v.as_str()).map(String::from);
            let Some(topic) = chosen else {
                return json_err(StatusCode::BAD_REQUEST, "候选命题不存在");
            };
            let was_confirmed = ws.pointer("/steps/0/confirmed").and_then(|v| v.as_bool()).unwrap_or(false);
            ws["steps"][0]["chosen"] = json!(topic);
            ws["steps"][0]["fields"]["本轮命题"] = json!(topic);
            ws["steps"][0]["ready"] = json!(true);
            ws["steps"][0]["confirmed"] = json!(true);
            ws["steps"][0]["needsReview"] = json!(false);
            if was_confirmed {
                workflow::invalidate_downstream(&mut ws, 0);
            }
            if let Some(notes) = ws.pointer_mut("/steps/0/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": format!("选用命题 {}", i + 1),
                    "reply": "已确认本轮命题，右侧已生成问题方向卡（1-1），并解锁第 02 步「共情用户」。",
                    "aiPowered": false,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("confirm_guide", 1) => {
            let draft = ws.pointer("/steps/1/guideDraft").cloned().unwrap_or(Value::Null);
            if draft.is_null() {
                return json_err(StatusCode::BAD_REQUEST, "尚未生成访谈提纲草稿");
            }
            if let (Some(fields), Some(d_obj)) = (ws.pointer_mut("/steps/1/fields").and_then(|v| v.as_object_mut()), draft.as_object()) {
                for (k, v) in d_obj {
                    fields.insert(k.clone(), v.clone());
                }
            }
            ws["steps"][1]["ready"] = json!(true);
            let ver = ws.pointer("/steps/1/guideVersion").and_then(|v| v.as_i64()).unwrap_or(1);
            if let Some(notes) = ws.pointer_mut("/steps/1/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": format!("确认访谈提纲 V{ver}"),
                    "reply": "右侧已生成访谈提纲（2-1）。现在可以开启现场访谈录音并提交，再点选受访者引言并补充情境描述。",
                    "aiPowered": false,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("submit_interview_recording", 1) => {
            let transcript = body.get("transcript").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
            if transcript.is_empty() {
                return json_err(StatusCode::BAD_REQUEST, "访谈录音记录不能为空");
            }
            let topic = ws.pointer("/steps/0/chosen").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let interviewee = ws.pointer("/steps/1/fields/访谈对象").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let (quotes, ai) = workflow::extract_interview_quotes(&transcript, &topic, &interviewee, &model, port).await;
            let quote_count = quotes.len();
            ws["steps"][1]["interviewTranscript"] = json!(transcript);
            ws["steps"][1]["interviewQuotes"] = json!(quotes);
            if let Some(notes) = ws.pointer_mut("/steps/1/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": "提交访谈录音记录",
                    "reply": format!("已从访谈记录中提炼出 {} 条代表性受访者原话。请在下方点选最打动你的一句引言，再补充当时情境描述。", quote_count),
                    "aiPowered": ai,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("select_interview_quote", 1) => {
            let quote = body.get("quote").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
            if quote.is_empty() {
                return json_err(StatusCode::BAD_REQUEST, "请选择一句有效的受访者引言");
            }
            ws["steps"][1]["fields"]["一句原话"] = json!(quote);
            let has_scene = !ws.pointer("/steps/1/fields/当时情境").and_then(|v| v.as_str()).unwrap_or("").is_empty();
            ws["steps"][1]["canConfirm"] = json!(has_scene);
            if let Some(notes) = ws.pointer_mut("/steps/1/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": format!("选用受访者引言：「{quote}」"),
                    "reply": "已将该引言填入右侧人物发现卡（2-2）。请继续补充或核对「当时情境」与现场照片。",
                    "aiPowered": false,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("submit_discovery_description", 1) => {
            let scene = body.get("scene").and_then(|v| v.as_str()).unwrap_or("").trim();
            let behavior = body.get("behavior").and_then(|v| v.as_str()).unwrap_or("").trim();
            if !scene.is_empty() {
                ws["steps"][1]["fields"]["当时情境"] = json!(scene);
            }
            if !behavior.is_empty() {
                ws["steps"][1]["fields"]["观察到的行为"] = json!(behavior);
            }
            let has_q = !ws.pointer("/steps/1/fields/一句原话").and_then(|v| v.as_str()).unwrap_or("").is_empty();
            let has_s = !ws.pointer("/steps/1/fields/当时情境").and_then(|v| v.as_str()).unwrap_or("").is_empty();
            ws["steps"][1]["canConfirm"] = json!(has_q && has_s);
            if let Some(notes) = ws.pointer_mut("/steps/1/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": "更新当时情境与行为描述",
                    "reply": "右侧人物发现卡（2-2）已实时更新！核对无误后可点击「确认本步成果」。",
                    "aiPowered": false,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("upload_discovery_photo", 1) => {
            let data_url = body.get("dataUrl").and_then(|v| v.as_str()).unwrap_or("");
            ws["steps"][1]["discoveryPhoto"] = json!(data_url);
        }
        ("choose_persona_focus", 2) => {
            let focus = body.get("focus").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
            let (details, ai) = workflow::generate_persona_details(&ws, &focus, &model, port).await;
            ws["steps"][2]["personaChosen"] = json!(focus);
            ws["steps"][2]["personaDetails"] = details;
            if let Some(notes) = ws.pointer_mut("/steps/2/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": format!("确认画像侧重点 · {focus}"),
                    "reply": "已生成 A1 横版用户画像卡（3-1）。请继续核对字段并发送「HMW 原稿：……」。",
                    "aiPowered": ai,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("choose_hmw", 2) => {
            let text = body.get("text").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
            ws["steps"][2]["hmwChoice"] = json!(text);
            let has_persona = ws.pointer("/steps/2/personaChosen").and_then(|v| v.as_str()).is_some();
            if has_persona && !text.is_empty() {
                ws["steps"][2]["ready"] = json!(true);
                ws["steps"][2]["canConfirm"] = json!(true);
            }
            if let Some(notes) = ws.pointer_mut("/steps/2/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": format!("选定本轮 HMW：{text}"),
                    "reply": format!("已定稿本轮 HMW：「{text}」。右侧已同步 HMW 卡（3-2），核对无误后点击「确认本步成果」解锁第 04 步创意发散！"),
                    "aiPowered": false,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("ideas_phase", 3) => {
            let phase = body.get("phase").and_then(|v| v.as_str()).unwrap_or("start");
            ws["steps"][3]["ideas"]["phase"] = json!(phase);
        }
        ("ideas_seed", 3) => {
            let seed = body.get("seed").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
            let method = ws.pointer("/steps/3/ideas/method").and_then(|v| v.as_str()).unwrap_or("S · 替换").to_string();
            let hmw = ws.pointer("/steps/2/hmwChoice").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let (q, _) = workflow::generate_scamper_question(&seed, &method, &hmw, &model, port).await;
            ws["steps"][3]["ideas"]["seed"] = json!(seed);
            ws["steps"][3]["ideas"]["phase"] = json!("scamper");
            ws["steps"][3]["ideas"]["scamperQuestion"] = json!(q);
        }
        ("ideas_scamper_method", 3) => {
            let method = body.get("method").and_then(|v| v.as_str()).unwrap_or("S · 替换").to_string();
            let seed = ws.pointer("/steps/3/ideas/seed").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let hmw = ws.pointer("/steps/2/hmwChoice").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let (q, _) = workflow::generate_scamper_question(&seed, &method, &hmw, &model, port).await;
            ws["steps"][3]["ideas"]["method"] = json!(method);
            ws["steps"][3]["ideas"]["scamperQuestion"] = json!(q);
        }
        ("ideas_vote", 3) => {
            let text = body.get("text").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let delta = body.get("delta").and_then(|v| v.as_i64()).unwrap_or(1);
            if let Some(votes) = ws.pointer_mut("/steps/3/ideas/votes").and_then(|v| v.as_object_mut()) {
                let cur = votes.get(&text).and_then(|v| v.as_i64()).unwrap_or(0);
                votes.insert(text, json!((cur + delta).max(0)));
            }
        }
        ("ideas_select_winner", 3) => {
            let text = body.get("text").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
            ws["steps"][3]["fields"]["一句话点子"] = json!(text);
            ws["steps"][3]["ideas"]["phase"] = json!("usage");
            if let Some(notes) = ws.pointer_mut("/steps/3/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": format!("选定胜出点子：{text}"),
                    "reply": format!("已选定「{text}」作为本轮收敛方案！接下来请用大白话写下「用户怎么一步步用这个方案」——例如：第 1 步怎么打开或遇到什么 → 第 2 步点哪里或怎么操作 → 第 3 步得到什么结果（写 3–4 步即可）。"),
                    "aiPowered": false,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("set_prototype_config", 4) => {
            if let Some(sc) = body.get("scenario").and_then(|v| v.as_str()) {
                ws["steps"][4]["prototypeScenario"] = json!(sc);
                if sc == "storyboard" {
                    let is_empty = ws["steps"][4]
                        .get("storyboardFrames")
                        .and_then(|v| v.as_array())
                        .map(|a| a.is_empty())
                        .unwrap_or(true);
                    if is_empty {
                        ws["steps"][4]["storyboardFrames"] = json!(default_storyboard_frames(&ws, 9));
                    }
                }
            }
            if let Some(st_val) = body.get("style").and_then(|v| v.as_str()) {
                ws["steps"][4]["prototypeStyle"] = json!(st_val);
            }
        }
        ("update_storyboard_frames", 4) => {
            if let Some(frames) = body.get("frames").and_then(|v| v.as_array()) {
                if !frames.is_empty() && frames.len() <= 12 {
                    ws["steps"][4]["storyboardFrames"] = json!(frames);
                }
            }
        }
        ("regenerate_storyboard_frames", 4) => {
            let count = body
                .get("count")
                .and_then(|v| v.as_u64())
                .unwrap_or(9) as usize;
            let mut frames = generate_storyboard_frames_llm(&ws, count, &model, port).await;
            let pairs: Vec<(String, String)> = frames
                .iter()
                .map(|f| {
                    (
                        f.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                        f.get("desc").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                    )
                })
                .collect();
            let idea = ws.pointer("/steps/3/fields/一句话点子").and_then(|v| v.as_str()).unwrap_or("");
            let purpose = ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("");
            let hmw = ws.pointer("/steps/2/hmwChoice").and_then(|v| v.as_str()).unwrap_or("");
            let style = ws.pointer("/steps/4/prototypeStyle").and_then(|v| v.as_str()).unwrap_or("storyboard");
            let lang = body.get("lang").and_then(|v| v.as_str()).unwrap_or("zh");
            let (anchor, prompts) = image::translate_storyboard_prompts(&pairs, idea, purpose, hmw, style, lang, &model, port).await;
            for (i, f) in frames.iter_mut().enumerate() {
                if let Some(p) = prompts.get(i) {
                    f["imagePrompt"] = json!(p);
                }
            }
            ws["steps"][4]["storyboardAnchor"] = json!(anchor);
            ws["steps"][4]["storyboardFrames"] = json!(frames);
            ws["steps"][4]["prototypeScenario"] = json!("storyboard");
        }
        ("translate_storyboard_prompts", 4) => {
            if let Some(incoming) = body.get("frames").and_then(|v| v.as_array()) {
                if !incoming.is_empty() && incoming.len() <= 12 {
                    ws["steps"][4]["storyboardFrames"] = json!(incoming);
                }
            }
            if ws["steps"][4].get("storyboardFrames").and_then(|v| v.as_array()).map(|a| a.is_empty()).unwrap_or(true) {
                ws["steps"][4]["storyboardFrames"] = json!(default_storyboard_frames(&ws, 9));
            }
            let pairs: Vec<(String, String)> = ws["steps"][4]["storyboardFrames"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .map(|f| {
                            (
                                f.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                                f.get("desc").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                            )
                        })
                        .collect()
                })
                .unwrap_or_default();
            let idea = ws.pointer("/steps/3/fields/一句话点子").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let purpose = ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let hmw = ws.pointer("/steps/2/hmwChoice").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let style = body
                .get("style")
                .and_then(|v| v.as_str())
                .or_else(|| ws.pointer("/steps/4/prototypeStyle").and_then(|v| v.as_str()))
                .unwrap_or("storyboard")
                .to_string();
            let lang = body.get("lang").and_then(|v| v.as_str()).unwrap_or("zh");
            let (anchor, prompts) = image::translate_storyboard_prompts(&pairs, &idea, &purpose, &hmw, &style, lang, &model, port).await;
            ws["steps"][4]["storyboardAnchor"] = json!(anchor);
            if let Some(arr) = ws["steps"][4]["storyboardFrames"].as_array_mut() {
                for (i, f) in arr.iter_mut().enumerate() {
                    if let Some(p) = prompts.get(i) {
                        f["imagePrompt"] = json!(p);
                    }
                }
            }
        }
        ("regenerate_hmw", 2) => {
            let fields = ws["steps"][2]["fields"].clone();
            let orig = ws["steps"][2]
                .get("hmwOriginal")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            let seed_hmw = if !orig.is_empty() {
                orig
            } else {
                format!(
                    "我们如何帮助{}在{}克服{}，从而{}？",
                    fields.get("目标用户").and_then(|v| v.as_str()).unwrap_or("目标用户"),
                    fields.get("具体场景").and_then(|v| v.as_str()).unwrap_or("具体场景"),
                    fields.get("核心阻碍").and_then(|v| v.as_str()).unwrap_or("核心阻碍"),
                    fields.get("期望结果").and_then(|v| v.as_str()).unwrap_or("期望结果")
                )
            };
            let (rewrites, ai) = workflow::generate_hmw_rewrites(&fields, &seed_hmw, &model, port).await;
            ws["steps"][2]["hmwOriginal"] = json!(seed_hmw);
            ws["steps"][2]["hmwRewrites"] = json!(rewrites);
            if let Some(notes) = ws.pointer_mut("/steps/2/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": "🔄 重新生成三个 HMW 改写选项",
                    "reply": "已为你重新生成 3 个不同切入角度的开放式 HMW 改写版本，请在上方挑选最贴合的一条（或保留学生原稿）。",
                    "aiPowered": ai,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("select_forma_version", 4) => {
            let ver_id = body.get("versionId").and_then(|v| v.as_str()).unwrap_or("");
            let found = ws["steps"][4]
                .get("forma3dGallery")
                .and_then(|v| v.as_array())
                .and_then(|arr| arr.iter().find(|it| it.get("id").and_then(|v| v.as_str()) == Some(ver_id)))
                .cloned();
            if let Some(item) = found {
                let preview = item.get("previewDataUrl").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let ver_num = item.get("version").and_then(|v| v.as_u64()).unwrap_or(1);
                ws["steps"][4]["customPrototypeImage"] = json!(preview);
                ws["steps"][4]["selectedForma3dId"] = json!(ver_id);
                ws["steps"][4]["prototypeImage"] = json!(1);
                ws["steps"][4]["canConfirm"] = json!(true);
                if let Some(notes) = ws.pointer_mut("/steps/4/notes").and_then(|v| v.as_array_mut()) {
                    notes.push(json!({
                        "value": format!("选定 3D 实体原型 V{ver_num} 到右侧产物板"),
                        "reply": format!("已将 3D 原型 V{ver_num} 四视图锁定至原型说明卡（5-1）！"),
                        "aiPowered": false,
                        "timestamp": chrono::Utc::now().to_rfc3339()
                    }));
                }
            }
        }
        ("select_prototype_version", 4) => {
            let ver_id = body.get("versionId").and_then(|v| v.as_str()).unwrap_or("");
            let found = ws["steps"][4]
                .get("prototypeGallery")
                .and_then(|v| v.as_array())
                .and_then(|arr| arr.iter().find(|it| it.get("id").and_then(|v| v.as_str()) == Some(ver_id)))
                .cloned();
            if let Some(item) = found {
                let data_url = item.get("dataUrl").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let ver_num = item.get("version").and_then(|v| v.as_u64()).unwrap_or(1);
                let prompt = item.get("englishPrompt").and_then(|v| v.as_str()).unwrap_or("").to_string();
                ws["steps"][4]["customPrototypeImage"] = json!(data_url);
                ws["steps"][4]["selectedPrototypeId"] = json!(ver_id);
                ws["steps"][4]["generatedPrompt"] = json!(prompt);
                ws["steps"][4]["prototypeImage"] = json!(0);
                ws["steps"][4]["canConfirm"] = json!(true);
                if let Some(notes) = ws.pointer_mut("/steps/4/notes").and_then(|v| v.as_array_mut()) {
                    notes.push(json!({
                        "value": format!("选定原型版本 V{ver_num} 作为最终输出产物"),
                        "reply": format!("已将原型 V{ver_num} 锁定至右侧原型说明卡（5-1）！核对无误后即可点击「确认本步成果」进入第 06 步测试。"),
                        "aiPowered": false,
                        "timestamp": chrono::Utc::now().to_rfc3339()
                    }));
                }
            }
        }
        ("select_prototype_type", 4) => {
            let t_idx = body.get("typeIndex").and_then(|v| v.as_i64()).unwrap_or(0);
            ws["steps"][4]["prototypeImage"] = json!(t_idx);
            ws["steps"][4]["storyApproved"] = json!(false);
            let type_label = match t_idx {
                0 => "界面草图原型",
                1 => "实物/服务流程原型",
                _ => "九宫格故事板原型",
            };
            if t_idx == 2 {
                let (panels, _) = workflow::generate_storyboard_panels(&ws, &model, port).await;
                ws["steps"][4]["storyboardPanels"] = json!(panels);
            }
            let has_use = !ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("").is_empty();
            let has_desc = !ws.pointer("/steps/4/fields/展示图说明").and_then(|v| v.as_str()).unwrap_or("").is_empty();
            if has_use && has_desc {
                ws["steps"][4]["canConfirm"] = json!(true);
            }
            if let Some(notes) = ws.pointer_mut("/steps/4/notes").and_then(|v| v.as_array_mut()) {
                let hint = if t_idx == 2 {
                    "已生成九宫格故事板分镜草稿，请核对并点击「确认故事板」或用本地 SD 1.5 + LCM 生成分镜图。"
                } else {
                    "可点击「用本地 SD 1.5 + LCM 生成原型主图」或上传手绘原型照片，完成后点击确认本步。"
                };
                notes.push(json!({
                    "value": format!("选定原型形式：{type_label}"),
                    "reply": format!("已选定「{type_label}」。{hint}"),
                    "aiPowered": false,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("upload_prototype_image", 4) => {
            let data_url = body.get("dataUrl").and_then(|v| v.as_str()).unwrap_or("");
            ws["steps"][4]["customPrototypeImage"] = json!(data_url);
            if !data_url.is_empty() {
                if ws["steps"][4].get("boardPhotos").and_then(|v| v.as_array()).is_none() {
                    ws["steps"][4]["boardPhotos"] = json!([]);
                }
                if let Some(arr) = ws["steps"][4]["boardPhotos"].as_array_mut() {
                    arr.push(json!({
                        "id": uuid::Uuid::new_v4().to_string(),
                        "dataUrl": data_url,
                        "name": "第05步-原型草图.jpg",
                        "caption": "原型展示图",
                        "uploadedAt": chrono::Utc::now().to_rfc3339()
                    }));
                }
            }
        }
        ("approve_storyboard", 4) => {
            ws["steps"][4]["storyApproved"] = json!(true);
            let has_use = !ws.pointer("/steps/4/fields/原型用途").and_then(|v| v.as_str()).unwrap_or("").is_empty();
            let has_desc = !ws.pointer("/steps/4/fields/展示图说明").and_then(|v| v.as_str()).unwrap_or("").is_empty();
            if has_use && has_desc {
                ws["steps"][4]["canConfirm"] = json!(true);
            }
            if let Some(notes) = ws.pointer_mut("/steps/4/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": "确认九宫格故事板",
                    "reply": "九宫格故事板已定稿并同步至右侧原型说明卡（5-1），核对无误后即可点击「确认本步成果」进入第 06 步测试！",
                    "aiPowered": false,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("confirm_test_materials", 5) => {
            if ws.pointer("/steps/5/fields/测试目标").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
                return json_err(StatusCode::BAD_REQUEST, "请先确认测试目标");
            }
            ws["steps"][5]["ready"] = json!(true);
            if let Some(notes) = ws.pointer_mut("/steps/5/notes").and_then(|v| v.as_array_mut()) {
                notes.push(json!({
                    "value": "确认并导出测试材料",
                    "reply": "右侧已生成测试问题清单（6-1）与空白四格反馈表（6-2）。完成现场测试后，请提交「现场反馈」与「本轮改进」。",
                    "aiPowered": false,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("upload_board_photo", _) => {
            if idx >= 6 {
                return json_err(StatusCode::BAD_REQUEST, "无效的步骤编号");
            }
            let data_url = body.get("dataUrl").and_then(|v| v.as_str()).unwrap_or("").trim();
            if data_url.is_empty() {
                return json_err(StatusCode::BAD_REQUEST, "缺少照片数据");
            }
            if data_url.len() > 8 * 1024 * 1024 {
                return json_err(StatusCode::PAYLOAD_TOO_LARGE, "照片体积超过 8 MB，请压缩后重试");
            }
            let name = body
                .get("name")
                .and_then(|v| v.as_str())
                .unwrap_or("线下白板与便利贴照片.jpg")
                .trim()
                .to_string();
            let caption = body
                .get("caption")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            let photo_id = uuid::Uuid::new_v4().to_string();
            let vision_prompt = match idx {
                0 => "请仔细识别这张白板或便利贴照片中的所有手写或打印文字，逐条完整转写出来。重点提取其中关于「目标用户」「具体场景」「遇到的问题」的三要素信息，不要遗漏任何一张便利贴。",
                1 => "请仔细识别这张访谈笔记/白板便利贴照片中的所有文字，提取访谈发现、用户原话与关键行为。",
                2 => "请仔细识别这张白板照片中的用户画像、核心需求、阻碍与 HMW 问题草稿文字。",
                3 => "请仔细识别这张头脑风暴/Crazy 8s/便利贴照片中的所有创意点子与投票标记。",
                4 => "请仔细识别这张手绘原型/故事板草图照片中的界面元素、步骤文字与交互说明。",
                _ => "请仔细识别这张测试反馈网格/白板照片中的所有正面反馈、负面问题、疑问与新点子。",
            };
            let ocr_text = ollama::analyze_image(
                &model,
                port,
                "你是设计思维工作坊的视觉助教。请准确、完整地识别图片中的每一张便利贴或白板手写文字，按条目清晰输出中文纯文本，不要编造图片中没有的内容。",
                vision_prompt,
                data_url,
                500,
            )
            .await
            .unwrap_or_default();

            let photo_entry = json!({
                "id": photo_id,
                "dataUrl": data_url,
                "name": name,
                "caption": caption,
                "ocrText": ocr_text,
                "uploadedAt": chrono::Utc::now().to_rfc3339()
            });
            if ws["steps"][idx].get("boardPhotos").and_then(|v| v.as_array()).is_none() {
                ws["steps"][idx]["boardPhotos"] = json!([]);
            }
            if let Some(arr) = ws["steps"][idx]["boardPhotos"].as_array_mut() {
                arr.push(photo_entry);
            }
            if idx == 1 && ws["steps"][1].get("discoveryPhoto").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
                ws["steps"][1]["discoveryPhoto"] = json!(data_url);
            }
            if idx == 4 && ws["steps"][4].get("customPrototypeImage").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
                ws["steps"][4]["customPrototypeImage"] = json!(data_url);
            }

            let mut filled_keys: Vec<String> = Vec::new();
            if !ocr_text.trim().is_empty() {
                filled_keys = workflow::backfill_fields_from_activity_transcript(
                    &mut ws,
                    idx,
                    &ocr_text,
                    &model,
                    port,
                )
                .await;
            }
            if let Some(notes) = ws.pointer_mut(&format!("/steps/{idx}/notes")).and_then(|v| v.as_array_mut()) {
                let reply_msg = if !ocr_text.trim().is_empty() {
                    let fill_hint = if !filled_keys.is_empty() {
                        format!("\n\n✓ 已自动根据照片内容提取并回填字段：{}", filled_keys.join("、"))
                    } else {
                        String::new()
                    };
                    format!("已识别白板/便利贴照片中的文字内容：\n\n{ocr_text}{fill_hint}")
                } else {
                    "已归档小组线下白板与便利贴照片！你可以继续补充语音或文字讨论要点，或核对后确认本步产物。".to_string()
                };
                notes.push(json!({
                    "value": format!("📷 已上传线下白板/便利贴照片：{name}"),
                    "reply": reply_msg,
                    "aiPowered": !ocr_text.trim().is_empty(),
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("delete_board_photo", _) => {
            if idx >= 6 {
                return json_err(StatusCode::BAD_REQUEST, "无效的步骤编号");
            }
            let photo_id = body.get("photoId").and_then(|v| v.as_str()).unwrap_or("");
            if let Some(arr) = ws["steps"][idx].get_mut("boardPhotos").and_then(|v| v.as_array_mut()) {
                arr.retain(|item| item.get("id").and_then(|v| v.as_str()) != Some(photo_id));
            }
        }
        ("save_activity_transcript", _) => {
            if idx >= 6 {
                return json_err(StatusCode::BAD_REQUEST, "无效的步骤编号");
            }
            let transcript = body
                .get("transcript")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            ws["steps"][idx]["liveTranscript"] = json!(transcript);
            ws["steps"][idx]["liveTranscriptUpdatedAt"] = json!(chrono::Utc::now().to_rfc3339());
        }
        ("summarize_activity", _) => {
            if idx >= 6 {
                return json_err(StatusCode::BAD_REQUEST, "无效的步骤编号");
            }
            let transcript = body
                .get("transcript")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            let duration_secs = body
                .get("durationSeconds")
                .and_then(|v| v.as_u64())
                .unwrap_or(300);
            let activity_title = body
                .get("activityTitle")
                .and_then(|v| v.as_str())
                .unwrap_or("小组限时讨论")
                .trim()
                .to_string();
            // Gather OCR text from all uploaded whiteboard/sticky-note photos in this step (and lazily OCR any photo uploaded before v2.2.2)
            let mut photo_texts: Vec<String> = Vec::new();
            let photo_count = ws["steps"][idx]
                .get("boardPhotos")
                .and_then(|v| v.as_array())
                .map(|a| a.len())
                .unwrap_or(0);
            for pi in 0..photo_count {
                let existing_ocr = ws
                    .pointer(&format!("/steps/{idx}/boardPhotos/{pi}/ocrText"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim()
                    .to_string();
                if !existing_ocr.is_empty() {
                    photo_texts.push(existing_ocr);
                } else {
                    let durl = ws
                        .pointer(&format!("/steps/{idx}/boardPhotos/{pi}/dataUrl"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string();
                    if !durl.is_empty() && !model.trim().is_empty() {
                        if let Ok(ocr) = ollama::analyze_image(
                            &model,
                            port,
                            "你是设计思维工作坊的视觉助教。请准确识别图片中每一张便利贴或白板手写文字，按条目输出中文纯文本。",
                            "请识别这张白板/便利贴照片中的所有文字内容，重点提取关键要点，不要遗漏任何一张便利贴。",
                            &durl,
                            500,
                        )
                        .await
                        {
                            if !ocr.trim().is_empty() {
                                ws["steps"][idx]["boardPhotos"][pi]["ocrText"] = json!(ocr);
                                photo_texts.push(ocr);
                            }
                        }
                    }
                }
            }
            let combined_input = match (transcript.is_empty(), photo_texts.is_empty()) {
                (false, false) => format!(
                    "【语音讨论记录】\n{transcript}\n\n【已上传白板/便利贴照片识别内容】\n{}",
                    photo_texts.join("\n---\n")
                ),
                (true, false) => format!("【已上传白板/便利贴照片识别内容】\n{}", photo_texts.join("\n---\n")),
                _ => transcript.clone(),
            };

            let (mut summary, ai) = workflow::summarize_activity_discussion(
                &ws,
                idx,
                &combined_input,
                duration_secs,
                &activity_title,
                &model,
                port,
            )
            .await;
            let filled_keys = workflow::backfill_fields_from_activity_transcript(
                &mut ws,
                idx,
                &combined_input,
                &model,
                port,
            )
            .await;
            if !filled_keys.is_empty() {
                summary.push_str(&format!("\n\n✓ 已自动从讨论中提取并回填字段：{}", filled_keys.join("、")));
            }
            ws["steps"][idx]["liveTranscript"] = json!(transcript);
            if ws["steps"][idx].get("activityLogs").and_then(|v| v.as_array()).is_none() {
                ws["steps"][idx]["activityLogs"] = json!([]);
            }
            if let Some(arr) = ws["steps"][idx]["activityLogs"].as_array_mut() {
                arr.push(json!({
                    "id": uuid::Uuid::new_v4().to_string(),
                    "title": activity_title,
                    "durationSeconds": duration_secs,
                    "transcript": transcript,
                    "summary": summary,
                    "aiPowered": ai,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
            if let Some(notes) = ws.pointer_mut(&format!("/steps/{idx}/notes")).and_then(|v| v.as_array_mut()) {
                let user_msg = if transcript.is_empty() {
                    format!("⏱ 完成「{activity_title}」（计时结束）")
                } else {
                    format!("🎙 「{activity_title}」小组讨论录音转录：\n{transcript}")
                };
                notes.push(json!({
                    "value": user_msg,
                    "reply": summary,
                    "aiPowered": ai,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("confirm_step", _) => {
            ws["steps"][idx]["ready"] = json!(true);
            ws["steps"][idx]["confirmed"] = json!(true);
            ws["steps"][idx]["needsReview"] = json!(false);
            if let Some(arr) = body.get("artifacts").and_then(|v| v.as_array()) {
                for item in arr {
                    if let (Some(ci), Some(html)) = (
                        item.get("index").and_then(|v| v.as_u64()).map(|n| n as usize),
                        item.get("html").and_then(|v| v.as_str()),
                    ) {
                        if ci < 10 {
                            ws["artifacts"]["drafts"][ci] = json!(html);
                            ws["artifacts"]["saved"][ci] = json!(html);
                        }
                    }
                }
            }
            for next_i in (idx + 1)..6 {
                workflow::sync_step_handoff(&mut ws, next_i);
            }
        }
        ("update_field", _) => {
            if idx >= 6 {
                return json_err(StatusCode::BAD_REQUEST, "无效的步骤编号");
            }
            let key = body.get("key").and_then(|v| v.as_str()).unwrap_or("").trim();
            if key.is_empty() {
                return json_err(StatusCode::BAD_REQUEST, "缺少字段名称");
            }
            let value = body.get("value").and_then(|v| v.as_str()).unwrap_or("").trim();
            if let Some(fields) = ws
                .pointer_mut(&format!("/steps/{idx}/fields"))
                .and_then(|v| v.as_object_mut())
            {
                if value.is_empty() {
                    fields.remove(key);
                } else {
                    fields.insert(key.to_string(), json!(value));
                }
            }
            let can_confirm = if idx == 1 {
                let ready = ws.pointer("/steps/1/ready").and_then(|v| v.as_bool()).unwrap_or(false);
                let has_q = !ws
                    .pointer("/steps/1/fields/一句原话")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim()
                    .is_empty();
                let has_s = !ws
                    .pointer("/steps/1/fields/当时情境")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim()
                    .is_empty();
                ready && has_q && has_s
            } else {
                workflow::STEP_REQUIRED[idx].iter().all(|req_k| {
                    !ws.pointer(&format!("/steps/{idx}/fields/{req_k}"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .trim()
                        .is_empty()
                })
            };
            ws["steps"][idx]["canConfirm"] = json!(can_confirm);
            let was_confirmed = ws
                .pointer(&format!("/steps/{idx}/confirmed"))
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            if was_confirmed {
                ws["steps"][idx]["confirmed"] = json!(false);
                workflow::invalidate_downstream(&mut ws, idx);
            }
        }
        ("regenerate_candidates", 0) => {
            let fields = ws.pointer("/steps/0/fields").cloned().unwrap_or_else(|| json!({}));
            let (cands, ai) = workflow::generate_step1_candidates(&fields, &model, port).await;
            ws["steps"][0]["candidates"] = json!(cands);
            if let Some(notes) = ws.pointer_mut("/steps/0/notes").and_then(|v| v.as_array_mut()) {
                let reply = if ai {
                    "已由本地模型重新生成 3 个候选命题，请从下方重新挑选或继续补充自拟命题。"
                } else {
                    "已根据当前信息重新生成 3 个候选命题，请从下方重新挑选或继续补充自拟命题。"
                };
                notes.push(json!({
                    "value": "重新生成候选命题",
                    "reply": reply,
                    "aiPowered": ai,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("update_storyboard_panels", 4) => {
            let Some(arr) = body.get("panels").and_then(|v| v.as_array()) else {
                return json_err(StatusCode::BAD_REQUEST, "缺少故事板分镜数组");
            };
            let panels: Vec<Value> = arr
                .iter()
                .take(9)
                .map(|item| {
                    let title = item.get("title").and_then(|v| v.as_str()).unwrap_or("").trim();
                    let desc = item.get("desc").and_then(|v| v.as_str()).unwrap_or("").trim();
                    json!({ "title": title, "desc": desc })
                })
                .collect();
            ws["steps"][4]["storyboardPanels"] = json!(panels);
            ws["steps"][4]["storyApproved"] = json!(false);
        }
        ("resynthesize_feedback", 5) => {
            let (grid, ai) = workflow::generate_feedback_synthesis(&ws, &model, port).await;
            ws["steps"][5]["feedbackGrid"] = grid;
            if let Some(notes) = ws.pointer_mut("/steps/5/notes").and_then(|v| v.as_array_mut()) {
                let reply = if ai {
                    "已由本地模型重新整理四格反馈表，右侧卡片已同步更新。"
                } else {
                    "已根据当前现场反馈重新整理四格反馈表，右侧卡片已同步更新。"
                };
                notes.push(json!({
                    "value": "重新整理四格反馈表",
                    "reply": reply,
                    "aiPowered": ai,
                    "timestamp": chrono::Utc::now().to_rfc3339()
                }));
            }
        }
        ("sync_artifacts", _) => {
            if let Some(arr) = body.get("artifacts").and_then(|v| v.as_array()) {
                for item in arr {
                    if let (Some(ci), Some(html)) = (
                        item.get("index").and_then(|v| v.as_u64()).map(|n| n as usize),
                        item.get("html").and_then(|v| v.as_str()),
                    ) {
                        if ci < 10 {
                            ws["artifacts"]["drafts"][ci] = json!(html);
                            ws["artifacts"]["saved"][ci] = json!(html);
                        }
                    }
                }
            }
            for next_i in (idx + 1)..6 {
                workflow::sync_step_handoff(&mut ws, next_i);
            }
        }
        _ => return json_err(StatusCode::BAD_REQUEST, format!("不支持的操作：{action}")),
    }

    let _ = state.store.save_workshop(&mut ws);
    state.store.export_outputs(&ws);
    Json(json!({ "workshop": ws })).into_response()
}

async fn api_put_artifact(
    State(state): State<Arc<AppState>>,
    AxumPath((id, card_idx)): AxumPath<(String, usize)>,
    Json(body): Json<Value>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到工作坊");
    };
    let html = body.get("html").and_then(|v| v.as_str()).unwrap_or("");
    if card_idx < 10 {
        if !html.is_empty() {
            ws["artifacts"]["drafts"][card_idx] = json!(html);
            ws["artifacts"]["saved"][card_idx] = json!(html);
        }
        if let Some(md) = body.get("canvasMarkdown").and_then(|v| v.as_str()) {
            if ws["artifacts"].get("canvasMarkdown").and_then(|v| v.as_object()).is_none() {
                ws["artifacts"]["canvasMarkdown"] = json!({});
            }
            ws["artifacts"]["canvasMarkdown"][card_idx.to_string()] = json!(md);
        }
    }
    let owner_step = workflow::STEP_ARTIFACT_INDEXES
        .iter()
        .position(|list| list.contains(&card_idx));
    if let Some(owner) = owner_step {
        ws["steps"][owner]["confirmed"] = json!(false);
        workflow::invalidate_downstream(&mut ws, owner);
    }
    let _ = state.store.save_workshop(&mut ws);
    Json(json!({
        "workshop": ws,
        "ownerStep": owner_step.map(|i| i as i64).unwrap_or(-1)
    }))
    .into_response()
}

async fn api_report_fact(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
    Json(body): Json<Value>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到工作坊");
    };
    if !workflow::is_unlocked(&ws, 7) {
        return json_err(StatusCode::FORBIDDEN, "请先确认前六步。");
    }
    let fid = body.get("id").and_then(|v| v.as_str()).unwrap_or("").trim();
    if fid.is_empty() {
        return json_err(StatusCode::BAD_REQUEST, "缺少报告补充项编号");
    }
    let val = body.get("value").and_then(|v| v.as_str()).unwrap_or("待补");
    ws["report"]["facts"][fid] = json!(val);
    let _ = state.store.save_workshop(&mut ws);
    Json(json!({ "workshop": ws })).into_response()
}

async fn api_report_generate(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
    Json(body): Json<Value>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到工作坊");
    };
    let use_local = body.get("useLocalModel").and_then(|v| v.as_bool()).unwrap_or(true);
    let (model, port) = extract_engine(&body, &ws);
    if let Some(lang) = body.pointer("/engine/lang").and_then(|v| v.as_str()) {
        ws["engine"]["lang"] = json!(lang);
    }
    match workflow::generate_project_report(&ws, use_local, &model, port).await {
        Ok((md, ai)) => {
            ws["report"]["markdown"] = json!(md);
            ws["report"]["confirmed"] = json!(false);
            let _ = state.store.save_workshop(&mut ws);
            state.store.export_outputs(&ws);
            Json(json!({ "workshop": ws, "aiPowered": ai })).into_response()
        }
        Err(e) => json_err(StatusCode::FORBIDDEN, e),
    }
}

async fn api_report_put(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
    Json(body): Json<Value>,
) -> Response {
    let Some(mut ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到工作坊");
    };
    if !workflow::is_unlocked(&ws, 7) {
        return json_err(StatusCode::FORBIDDEN, "请先确认前六步。");
    }
    if let Some(md) = body.get("markdown").and_then(|v| v.as_str()) {
        ws["report"]["markdown"] = json!(md);
    }
    if let Some(conf) = body.get("confirmed").and_then(|v| v.as_bool()) {
        ws["report"]["confirmed"] = json!(conf);
    }
    let _ = state.store.save_workshop(&mut ws);
    let out_dir = state.store.export_outputs(&ws);
    Json(json!({ "workshop": ws, "outputDir": out_dir.to_string_lossy() })).into_response()
}

async fn api_report_markdown(
    State(state): State<Arc<AppState>>,
    AxumPath(id): AxumPath<String>,
) -> Response {
    let Some(ws) = state.store.load_workshop(&id) else {
        return json_err(StatusCode::NOT_FOUND, "未找到工作坊");
    };
    let Some(md) = ws
        .pointer("/report/markdown")
        .and_then(|v| v.as_str())
        .filter(|s| !s.trim().is_empty())
    else {
        return json_err(StatusCode::NOT_FOUND, "尚未生成项目报告");
    };
    let mut headers = HeaderMap::new();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("text/markdown; charset=utf-8"),
    );
    headers.insert(
        header::CONTENT_DISPOSITION,
        HeaderValue::from_static("attachment; filename=\"project-report.md\""),
    );
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    (StatusCode::OK, headers, md.to_string()).into_response()
}

fn mime_for(path: &std::path::Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase().as_str() {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "application/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "ico" => "image/x-icon",
        "wav" => "audio/wav",
        "m4a" => "audio/mp4",
        "mp3" => "audio/mpeg",
        _ => "application/octet-stream",
    }
}

async fn static_handler(State(state): State<Arc<AppState>>, uri: Uri) -> Response {
    let raw_path = uri.path();
    let rel = if raw_path == "/" { "index.html" } else { raw_path.trim_start_matches('/') };
    if rel.contains("..") {
        return StatusCode::BAD_REQUEST.into_response();
    }
    let candidates = [
        state.store.root_dir.join("dist").join(rel),
        state.store.root_dir.join("public").join(rel),
    ];
    for p in candidates {
        if p.is_file() {
            if let Ok(bytes) = fs::read(&p) {
                let mut headers = HeaderMap::new();
                headers.insert(header::CONTENT_TYPE, HeaderValue::from_static(mime_for(&p)));
                let cache_val = if rel.starts_with("assets/index-") {
                    "public, max-age=31536000, immutable"
                } else if rel.starts_with("academy-audio/") || rel.starts_with("assets/") {
                    "public, max-age=86400"
                } else {
                    "no-cache"
                };
                headers.insert(header::CACHE_CONTROL, HeaderValue::from_static(cache_val));
                headers.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
                return (StatusCode::OK, headers, bytes).into_response();
            }
        }
    }
    // Do not serve SPA index.html for missing binary/media/static asset files!
    let lower_rel = rel.to_ascii_lowercase();
    if [
        ".m4a", ".mp3", ".wav", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico", ".js", ".css",
        ".glb", ".stl", ".pdf", ".json", ".woff2",
    ]
    .iter()
    .any(|ext| lower_rel.ends_with(ext))
    {
        return (StatusCode::NOT_FOUND, "Asset Not Found").into_response();
    }
    let index_html = state.store.root_dir.join("dist").join("index.html");
    if let Ok(bytes) = fs::read(&index_html) {
        let mut headers = HeaderMap::new();
        headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("text/html; charset=utf-8"));
        return (StatusCode::OK, headers, bytes).into_response();
    }
    (StatusCode::NOT_FOUND, "Not Found (请先运行 npm run build)").into_response()
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            sig.recv().await;
        } else {
            std::future::pending::<()>().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    println!("收到退出信号，正在优雅关闭 AIDT 服务...");
}

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("AIDT_PORT")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(3456);

    let state = Arc::new(AppState {
        store: Store::new(),
        models: ModelManager::new(),
        port,
        started_at: std::time::Instant::now(),
    });

    // Auto-start local engines (Ollama LLM, SD 1.5 + LCM image engine, and optional MiniCPM-o voice)
    // in the background on app boot so users do not have to manually start them.
    {
        let root_for_img = state.store.root_dir.clone();
        let root_for_voice = state.store.root_dir.clone();
        let models_for_voice = state.store.models_dir.clone();
        tokio::spawn(async move {
            let _ = ollama::start_local_engine(11434).await;
        });
        tokio::spawn(async move {
            let _ = image::start_image_engine(&root_for_img, 8090).await;
        });
        tokio::spawn(async move {
            let minicpm_dir = models_for_voice.join("minicpm-o-4_5");
            if minicpm_dir.join(".complete.json").is_file() || minicpm_dir.is_dir() {
                let _ = voice::start_minicpm_voice(&root_for_voice, 8088).await;
            }
        });
    }

    let app = Router::new()
        .route("/api/health", get(api_health))
        .route("/api/engine/status", get(api_engine_status))
        .route("/api/engine/start", post(api_engine_start))
        .route("/api/engine/test", post(api_engine_test))
        .route("/api/voice/status", get(api_voice_status))
        .route("/api/voice/start", post(api_voice_start))
        .route("/api/voice/tts", post(api_voice_tts))
        .route("/api/voice/stt", post(api_voice_stt))
        .route("/api/forma/status", get(api_forma_status))
        .route("/api/image/status", get(api_image_status))
        .route("/api/image/start", post(api_image_start))
        .route("/api/image/test", post(api_image_test))
        .route("/api/jobs/:job_id", get(api_get_job))
        .route("/api/models/catalog", get(api_models_catalog))
        .route("/api/models/download", post(api_models_download))
        .route("/api/models/pause", post(api_models_pause))
        .route("/api/models/delete", post(api_models_delete))
        .route("/api/export/pdf", post(api_export_pdf))
        .route("/api/workshops", get(api_list_workshops).post(api_create_workshop))
        .route("/api/workshops/:id", get(api_get_workshop).patch(api_patch_workshop).delete(api_delete_workshop))
        .route("/api/workshops/:id/steps/:idx/enter", post(api_step_enter))
        .route("/api/workshops/:id/steps/:idx/message", post(api_step_message))
        .route("/api/workshops/:id/steps/:idx/action", post(api_step_action))
        .route("/api/workshops/:id/steps/:idx/voice-duplex", post(api_step_voice_duplex))
        .route("/api/workshops/:id/steps/4/generate-image", post(api_step4_generate_image))
        .route("/api/workshops/:id/steps/4/generate-storyboard-frame", post(api_step4_generate_storyboard_frame))
        .route("/api/workshops/:id/steps/4/forma-options", post(api_step4_forma_options))
        .route("/api/workshops/:id/steps/4/generate-3d", post(api_step4_generate_3d))
        .route("/api/workshops/:id/steps/4/3d/:filename", get(api_step4_get_3d_asset))
        .route("/api/workshops/:id/artifacts/:card_idx", put(api_put_artifact))
        .route("/api/workshops/:id/report/fact", post(api_report_fact))
        .route("/api/workshops/:id/report/generate", post(api_report_generate))
        .route("/api/workshops/:id/report/markdown", get(api_report_markdown))
        .route("/api/workshops/:id/report", put(api_report_put))
        .fallback(get(static_handler))
        .layer(DefaultBodyLimit::max(30 * 1024 * 1024))
        .with_state(state);

    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    println!("AIDT Rust 本地工作坊服务已启动：http://{addr}");
    let listener = tokio::net::TcpListener::bind(addr).await.expect("bind failed");
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("serve failed");
}
