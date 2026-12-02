use crate::ollama;
use crate::voice;
use futures_util::StreamExt;
use reqwest::Client;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::fs::OpenOptions;
use tokio::io::AsyncWriteExt;
use tokio::sync::Mutex;
use tokio::task::JoinHandle;

#[derive(Clone)]
pub struct CatalogItem {
    pub id: &'static str,
    pub name: &'static str,
    pub category: &'static str,
    pub category_label: &'static str,
    pub provider: &'static str, // "ollama" | "hf-repo" | "bundled"
    pub ollama_model: &'static str,
    pub repo: &'static str,
    pub local_subdir: &'static str,
    pub description: &'static str,
    pub size_label: &'static str,
    pub estimated_bytes: u64,
    pub recommended: bool,
}

pub const CATALOG: &[CatalogItem] = &[
    // FutureLab official curated Ollama model list
    CatalogItem {
        id: "ollama:hf.co/unsloth/Qwen3.5-9B-GGUF:Q4_K_M",
        name: "Qwen3.5 9B · Q4_K_M",
        category: "llm",
        category_label: "文本大模型 (Ollama)",
        provider: "ollama",
        ollama_model: "hf.co/unsloth/Qwen3.5-9B-GGUF:Q4_K_M",
        repo: "",
        local_subdir: "",
        description: "FutureLab 默认推荐（Unsloth GGUF · 8K 上下文）· 约 6.6 GB",
        size_label: "约 6.6 GB",
        estimated_bytes: 7_086_696_038,
        recommended: true,
    },
    CatalogItem {
        id: "ollama:qwen3.5:4b",
        name: "Qwen3.5 4B",
        category: "llm",
        category_label: "文本大模型 (Ollama)",
        provider: "ollama",
        ollama_model: "qwen3.5:4b",
        repo: "",
        local_subdir: "",
        description: "更低的内存和时延（Ollama 官方权重）· 约 3.4 GB",
        size_label: "约 3.4 GB",
        estimated_bytes: 3_650_722_201,
        recommended: true,
    },
    CatalogItem {
        id: "ollama:qwen3.5:2b",
        name: "Qwen3.5 2B",
        category: "llm",
        category_label: "文本大模型 (Ollama)",
        provider: "ollama",
        ollama_model: "qwen3.5:2b",
        repo: "",
        local_subdir: "",
        description: "轻量选项 · 约 2.7 GB",
        size_label: "约 2.7 GB",
        estimated_bytes: 2_899_102_924,
        recommended: false,
    },
    CatalogItem {
        id: "ollama:mimo-v2.6:9b-q4_K_M",
        name: "MiMo-V2.6-Distill-Qwen-9B · Q4_K_M",
        category: "llm",
        category_label: "文本大模型 (Ollama)",
        provider: "ollama",
        ollama_model: "mimo-v2.6:9b-q4_K_M",
        repo: "",
        local_subdir: "",
        description: "FutureLab 试用模型 · 约 6.6 GB",
        size_label: "约 6.6 GB",
        estimated_bytes: 7_086_696_038,
        recommended: false,
    },
    CatalogItem {
        id: "ollama:razoring/bonsai-2.5:27b",
        name: "Bonsai 2.5 27B",
        category: "llm",
        category_label: "文本大模型 (Ollama)",
        provider: "ollama",
        ollama_model: "razoring/bonsai-2.5:27b",
        repo: "",
        local_subdir: "",
        description: "FutureLab 试用模型（Ollama 社区分发）· 约 8.3 GB",
        size_label: "约 8.3 GB",
        estimated_bytes: 8_912_057_139,
        recommended: false,
    },
    CatalogItem {
        id: "ollama:qwen3.5:4b-mlx",
        name: "Qwen3.5 4B MLX",
        category: "llm",
        category_label: "文本大模型 (Ollama)",
        provider: "ollama",
        ollama_model: "qwen3.5:4b-mlx",
        repo: "",
        local_subdir: "",
        description: "Apple Silicon MLX 加速版 · 约 4.0 GB",
        size_label: "约 4.0 GB",
        estimated_bytes: 4_294_967_296,
        recommended: false,
    },
    // Local voice & image models (HTTP Range resumable)
    CatalogItem {
        id: "minicpm-o-4.5-4bit",
        name: "MiniCPM-o 4.5 (4-bit 量化版)",
        category: "voice",
        category_label: "实时全双工语音模型",
        provider: "hf-repo",
        ollama_model: "",
        repo: "openbmb/MiniCPM-o-4_5-int4",
        local_subdir: "minicpm-o-4.5-4bit",
        description: "端到端全双工实时语音 · 约 5.5 GB · 需 8GB+ 显存或 Apple Silicon 16GB+",
        size_label: "约 5.5 GB",
        estimated_bytes: 5_905_580_032,
        recommended: true,
    },
    CatalogItem {
        id: "kokoro-v1.1-zh",
        name: "Kokoro v1.1-zh (开源神经中文语音)",
        category: "voice",
        category_label: "开源神经语音播报",
        provider: "bundled",
        ollama_model: "",
        repo: "hexgrad/Kokoro-82M-v1.1-zh",
        local_subdir: "kokoro-v1.1-zh",
        description: "已随 AIDT.app 内置的高品质开源神经中文语音（音色 zf_001 · Apache 2.0）",
        size_label: "约 200 MB",
        estimated_bytes: 209_715_200,
        recommended: true,
    },
    CatalogItem {
        id: "sd15-lcm",
        name: "SD 1.5 + LCM 加速 (LCM Dreamshaper v7)",
        category: "image",
        category_label: "本地原型图片引擎",
        provider: "hf-repo",
        ollama_model: "",
        repo: "SimianLuo/LCM_Dreamshaper_v7",
        local_subdir: "sd15-lcm",
        description: "第 05 步原型极速出图 · 4～6 步 LCM 加速 · 约 3.4 GB",
        size_label: "约 3.4 GB",
        estimated_bytes: 3_650_722_201,
        recommended: true,
    },
];

#[derive(Clone, Default)]
pub struct TaskState {
    pub status: String, // idle | downloading | paused | completed | error
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    pub speed_bps: u64,
    pub current_file: String,
    pub error: String,
}

pub struct ModelManager {
    tasks: Arc<Mutex<HashMap<String, TaskState>>>,
    handles: Arc<Mutex<HashMap<String, JoinHandle<()>>>>,
}

impl ModelManager {
    pub fn new() -> Self {
        Self {
            tasks: Arc::new(Mutex::new(HashMap::new())),
            handles: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    fn find_item(id: &str) -> Option<&'static CatalogItem> {
        CATALOG.iter().find(|c| c.id == id)
    }

    fn dir_bytes_and_parts(dir: &Path) -> (u64, bool, bool) {
        let mut total = 0u64;
        let mut has_part = false;
        let complete = dir.join(".complete.json").is_file();
        fn walk(p: &Path, total: &mut u64, has_part: &mut bool) {
            if let Ok(entries) = fs::read_dir(p) {
                for e in entries.flatten() {
                    let ep = e.path();
                    if ep.is_dir() {
                        walk(&ep, total, has_part);
                    } else if let Ok(meta) = e.metadata() {
                        *total += meta.len();
                        if ep.extension().and_then(|x| x.to_str()) == Some("part") {
                            *has_part = true;
                        }
                    }
                }
            }
        }
        if dir.is_dir() {
            walk(dir, &mut total, &mut has_part);
        }
        (total, has_part, complete)
    }

    pub async fn get_catalog_status(&self, root_dir: &Path, models_dir: &Path, ollama_port: u16) -> Vec<Value> {
        let installed_ollama: Vec<String> = ollama::list_local_models(ollama_port)
            .await
            .unwrap_or_default()
            .into_iter()
            .filter_map(|m| m.get("name").and_then(|v| v.as_str()).map(String::from))
            .collect();
        let kokoro_bundled = voice::find_kokoro_runtime(root_dir).is_some();
        let tasks = self.tasks.lock().await;

        CATALOG
            .iter()
            .map(|item| {
                let t = tasks.get(item.id).cloned().unwrap_or_default();
                let mut installed = false;
                let mut resumable = false;
                let mut local_path = String::new();
                let mut downloaded = t.downloaded_bytes;
                let total = if t.total_bytes > 0 { t.total_bytes } else { item.estimated_bytes };
                let mut status = if t.status.is_empty() { "idle".to_string() } else { t.status.clone() };

                if item.provider == "ollama" {
                    installed = installed_ollama.iter().any(|n| n == item.ollama_model);
                    if installed && status != "downloading" {
                        status = "completed".to_string();
                        downloaded = total;
                    }
                } else if item.provider == "bundled" {
                    installed = kokoro_bundled;
                    if installed {
                        status = "completed".to_string();
                        downloaded = total;
                        local_path = "内置 Kokoro v1.1-zh 运行时".to_string();
                    }
                } else {
                    let dir = models_dir.join(item.local_subdir);
                    local_path = dir.to_string_lossy().to_string();
                    let (bytes, has_part, complete) = Self::dir_bytes_and_parts(&dir);
                    if complete {
                        installed = true;
                        status = "completed".to_string();
                        downloaded = bytes.max(total);
                    } else if status != "downloading" && (has_part || bytes > 0) {
                        resumable = true;
                        downloaded = bytes;
                        if status == "idle" {
                            status = "paused".to_string();
                        }
                    }
                }

                let percent = if total > 0 {
                    ((downloaded as f64 / total as f64) * 100.0).min(100.0)
                } else {
                    0.0
                };

                json!({
                    "id": item.id,
                    "name": item.name,
                    "category": item.category,
                    "categoryLabel": item.category_label,
                    "provider": item.provider,
                    "ollamaModel": item.ollama_model,
                    "repo": item.repo,
                    "description": item.description,
                    "sizeLabel": item.size_label,
                    "recommended": item.recommended,
                    "installed": installed,
                    "status": status,
                    "downloadedBytes": downloaded,
                    "totalBytes": total,
                    "percent": (percent * 10.0).round() / 10.0,
                    "speedBps": t.speed_bps,
                    "currentFile": t.current_file,
                    "resumable": resumable || status == "paused",
                    "localPath": local_path,
                    "error": t.error
                })
            })
            .collect()
    }

    pub async fn start_download(
        &self,
        id: &str,
        models_dir: PathBuf,
        ollama_port: u16,
        mirror: String,
    ) -> Result<Value, String> {
        let item = Self::find_item(id).ok_or_else(|| format!("未找到模型：{id}"))?;
        if item.provider == "bundled" {
            return Ok(json!({ "id": id, "status": "completed" }));
        }

        // Abort any existing task for this id cleanly
        self.pause_download(id).await;

        let clean_mirror = if mirror == "https://huggingface.co" {
            "https://huggingface.co".to_string()
        } else {
            "https://hf-mirror.com".to_string()
        };

        {
            let mut tasks = self.tasks.lock().await;
            tasks.insert(
                id.to_string(),
                TaskState {
                    status: "downloading".to_string(),
                    downloaded_bytes: 0,
                    total_bytes: item.estimated_bytes,
                    speed_bps: 0,
                    current_file: "准备连接…".to_string(),
                    error: String::new(),
                },
            );
        }

        let tasks_arc = self.tasks.clone();
        let id_str = id.to_string();
        let item_clone = item.clone();

        let handle = tokio::spawn(async move {
            let res = if item_clone.provider == "ollama" {
                pull_ollama_model(item_clone.ollama_model, ollama_port, &id_str, tasks_arc.clone()).await
            } else {
                download_hf_repo_resumable(&item_clone, &models_dir, &clean_mirror, tasks_arc.clone()).await
            };
            let mut tasks = tasks_arc.lock().await;
            if let Some(st) = tasks.get_mut(&id_str) {
                match res {
                    Ok(()) => {
                        st.status = "completed".to_string();
                        st.speed_bps = 0;
                        st.error.clear();
                    }
                    Err(e) => {
                        st.status = "error".to_string();
                        st.speed_bps = 0;
                        st.error = e;
                    }
                }
            }
        });

        let mut handles = self.handles.lock().await;
        handles.insert(id.to_string(), handle);

        Ok(json!({ "id": id, "status": "downloading" }))
    }

    pub async fn pause_download(&self, id: &str) -> Value {
        if let Some(h) = self.handles.lock().await.remove(id) {
            h.abort();
        }
        let mut tasks = self.tasks.lock().await;
        if let Some(st) = tasks.get_mut(id) {
            if st.status == "downloading" {
                st.status = "paused".to_string();
                st.speed_bps = 0;
            }
        }
        json!({ "id": id, "status": "paused" })
    }

    pub async fn delete_model(&self, id: &str, models_dir: &Path, ollama_port: u16) -> Result<(), String> {
        self.pause_download(id).await;
        let item = Self::find_item(id).ok_or_else(|| format!("未找到模型：{id}"))?;
        if item.provider == "ollama" {
            let client = Client::builder().no_proxy().timeout(Duration::from_secs(15)).build().unwrap_or_else(|_| Client::new());
            let _ = client
                .delete(format!("http://127.0.0.1:{ollama_port}/api/delete"))
                .json(&json!({ "name": item.ollama_model }))
                .send()
                .await;
        } else if item.provider == "hf-repo" {
            let dir = models_dir.join(item.local_subdir);
            if dir.exists() {
                let _ = fs::remove_dir_all(&dir);
            }
        }
        self.tasks.lock().await.remove(id);
        Ok(())
    }
}

async fn pull_ollama_model(
    model_name: &str,
    port: u16,
    id: &str,
    tasks: Arc<Mutex<HashMap<String, TaskState>>>,
) -> Result<(), String> {
    let client = Client::builder()
        .no_proxy()
        .build()
        .map_err(|e| e.to_string())?;
    let res = client
        .post(format!("http://127.0.0.1:{port}/api/pull"))
        .json(&json!({ "name": model_name, "stream": true }))
        .send()
        .await
        .map_err(|e| format!("无法连接本机 Ollama（端口 {port}）：{e}"))?;
    if !res.status().is_success() {
        return Err(format!("Ollama 拉取失败 HTTP {}", res.status()));
    }

    let mut stream = res.bytes_stream();
    let mut buf = String::new();
    let mut last_tick = Instant::now();
    let mut last_bytes = 0u64;

    while let Some(chunk) = stream.next().await {
        let bytes = chunk.map_err(|e| e.to_string())?;
        buf.push_str(&String::from_utf8_lossy(&bytes));
        while let Some(pos) = buf.find('\n') {
            let line = buf[..pos].trim().to_string();
            buf = buf[pos + 1..].to_string();
            if line.is_empty() {
                continue;
            }
            if let Ok(v) = serde_json::from_str::<Value>(&line) {
                if let Some(err) = v.get("error").and_then(|x| x.as_str()) {
                    return Err(err.to_string());
                }
                let status_str = v.get("status").and_then(|x| x.as_str()).unwrap_or("");
                let completed = v.get("completed").and_then(|x| x.as_u64()).unwrap_or(0);
                let total = v.get("total").and_then(|x| x.as_u64()).unwrap_or(0);
                let elapsed = last_tick.elapsed().as_secs_f64();
                let mut speed = 0u64;
                if elapsed >= 0.5 && completed >= last_bytes {
                    speed = ((completed - last_bytes) as f64 / elapsed) as u64;
                    last_tick = Instant::now();
                    last_bytes = completed;
                }
                let mut map = tasks.lock().await;
                if let Some(st) = map.get_mut(id) {
                    st.current_file = status_str.to_string();
                    if total > 0 {
                        st.total_bytes = total;
                        st.downloaded_bytes = completed;
                    }
                    if speed > 0 {
                        st.speed_bps = speed;
                    }
                }
            }
        }
    }
    Ok(())
}

async fn download_hf_repo_resumable(
    item: &CatalogItem,
    models_dir: &Path,
    mirror: &str,
    tasks: Arc<Mutex<HashMap<String, TaskState>>>,
) -> Result<(), String> {
    let target_dir = models_dir.join(item.local_subdir);
    fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;

    let client = Client::builder()
        .redirect(reqwest::redirect::Policy::limited(10))
        .build()
        .map_err(|e| e.to_string())?;

    let tree_url = format!("{mirror}/api/models/{}/tree/main?recursive=true", item.repo);
    let tree_res = client
        .get(&tree_url)
        .send()
        .await
        .map_err(|e| format!("获取模型清单失败：{e}"))?;
    if !tree_res.status().is_success() {
        return Err(format!("获取模型清单失败 HTTP {}", tree_res.status()));
    }
    let tree: Vec<Value> = tree_res.json().await.map_err(|e| e.to_string())?;

    let files: Vec<(String, u64)> = tree
        .into_iter()
        .filter(|e| e.get("type").and_then(|v| v.as_str()) == Some("file"))
        .filter_map(|e| {
            let p = e.get("path").and_then(|v| v.as_str())?.to_string();
            let sz = e.get("size").and_then(|v| v.as_u64()).unwrap_or(0);
            let keep = p.ends_with(".safetensors")
                || p.ends_with(".json")
                || p.ends_with(".txt")
                || p.ends_with(".model")
                || p.ends_with(".bin");
            if keep && !p.starts_with('.') {
                Some((p, sz))
            } else {
                None
            }
        })
        .collect();

    if files.is_empty() {
        return Err("模型仓库未返回可下载文件。".to_string());
    }

    let total_all: u64 = files.iter().map(|(_, s)| *s).sum();
    let mut completed_prefix: u64 = 0;

    {
        let mut map = tasks.lock().await;
        if let Some(st) = map.get_mut(item.id) {
            if total_all > 0 {
                st.total_bytes = total_all;
            }
        }
    }

    for (rel_path, expected_size) in &files {
        let final_path = target_dir.join(rel_path);
        if let Some(parent) = final_path.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        if final_path.is_file() {
            let sz = fs::metadata(&final_path).map(|m| m.len()).unwrap_or(0);
            if *expected_size == 0 || sz >= *expected_size {
                completed_prefix += sz;
                continue;
            }
        }

        let part_path = PathBuf::from(format!("{}.part", final_path.display()));
        let existing_part = fs::metadata(&part_path).map(|m| m.len()).unwrap_or(0);

        let dl_url = format!("{mirror}/{}/resolve/main/{rel_path}", item.repo);
        let mut req = client.get(&dl_url);
        if existing_part > 0 {
            req = req.header("Range", format!("bytes={existing_part}-"));
        }

        let res = req.send().await.map_err(|e| format!("下载 {rel_path} 失败：{e}"))?;
        let status = res.status();
        let append_mode = status == reqwest::StatusCode::PARTIAL_CONTENT && existing_part > 0;
        if !status.is_success() && status != reqwest::StatusCode::PARTIAL_CONTENT {
            return Err(format!("下载 {rel_path} 返回 HTTP {status}"));
        }

        let mut file = if append_mode {
            OpenOptions::new()
                .create(true)
                .append(true)
                .open(&part_path)
                .await
                .map_err(|e| e.to_string())?
        } else {
            OpenOptions::new()
                .create(true)
                .write(true)
                .truncate(true)
                .open(&part_path)
                .await
                .map_err(|e| e.to_string())?
        };

        let mut file_bytes = if append_mode { existing_part } else { 0 };
        let mut stream = res.bytes_stream();
        let mut last_tick = Instant::now();
        let mut tick_bytes = 0u64;

        while let Some(chunk) = stream.next().await {
            let data = chunk.map_err(|e| format!("读取 {rel_path} 中断：{e}"))?;
            file.write_all(&data).await.map_err(|e| e.to_string())?;
            file_bytes += data.len() as u64;
            tick_bytes += data.len() as u64;

            let elapsed = last_tick.elapsed().as_secs_f64();
            if elapsed >= 0.4 {
                let speed = (tick_bytes as f64 / elapsed) as u64;
                last_tick = Instant::now();
                tick_bytes = 0;
                let mut map = tasks.lock().await;
                if let Some(st) = map.get_mut(item.id) {
                    st.current_file = rel_path.clone();
                    st.downloaded_bytes = completed_prefix + file_bytes;
                    st.speed_bps = speed;
                }
            }
        }
        file.flush().await.map_err(|e| e.to_string())?;
        drop(file);

        fs::rename(&part_path, &final_path).map_err(|e| e.to_string())?;
        completed_prefix += file_bytes;
    }

    fs::write(
        target_dir.join(".complete.json"),
        serde_json::to_string_pretty(&json!({ "id": item.id, "repo": item.repo, "completed": true }))
            .unwrap_or_default(),
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}
