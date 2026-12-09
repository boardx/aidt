use crate::ollama;
use reqwest::Client;
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;

static MANAGED_IMAGE: Mutex<Option<(u16, Child)>> = Mutex::new(None);

struct BootstrapState {
    running: bool,
    stage: String,
    error: Option<String>,
}

static IMAGE_BOOTSTRAP: Mutex<BootstrapState> = Mutex::new(BootstrapState {
    running: false,
    stage: String::new(),
    error: None,
});

fn set_bootstrap_stage(stage: impl Into<String>) {
    if let Ok(mut guard) = IMAGE_BOOTSTRAP.lock() {
        guard.running = true;
        guard.stage = stage.into();
        guard.error = None;
    }
}

fn finish_bootstrap(error: Option<String>) {
    if let Ok(mut guard) = IMAGE_BOOTSTRAP.lock() {
        guard.running = false;
        guard.stage.clear();
        guard.error = error;
    }
}

fn bootstrap_snapshot() -> (bool, String, Option<String>) {
    if let Ok(guard) = IMAGE_BOOTSTRAP.lock() {
        (guard.running, guard.stage.clone(), guard.error.clone())
    } else {
        (false, String::new(), None)
    }
}

fn configure_hidden_cmd(cmd: &mut Command) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = cmd;
    }
}

fn loopback_client(timeout_secs: u64) -> Client {
    Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(timeout_secs))
        .build()
        .unwrap_or_else(|_| Client::new())
}

async fn probe_image_health(port: u16) -> Option<Value> {
    let client = loopback_client(3);
    if let Ok(res) = client
        .get(format!("http://127.0.0.1:{port}/health"))
        .send()
        .await
    {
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
                    return Some(json!({
                        "ok": false,
                        "installing": false,
                        "port": port,
                        "model": model,
                        "device": device,
                        "loadError": load_error,
                        "message": format!("图片引擎依赖异常：{load_error}（点击「启动 SD 1.5 + LCM」将自动创建隔离环境并安装依赖）")
                    }));
                }
                return Some(json!({
                    "ok": true,
                    "installing": false,
                    "port": port,
                    "model": model,
                    "device": device,
                    "message": format!("本地图片引擎就绪 · {model} ({device})")
                }));
            }
        }
    }
    None
}

pub async fn check_image_engine(port: u16) -> Value {
    let (running, stage, last_error) = bootstrap_snapshot();
    if running {
        return json!({
            "ok": false,
            "installing": true,
            "port": port,
            "model": "SD 1.5 + LCM (4-6步加速)",
            "device": "",
            "message": if stage.is_empty() {
                "正在自动创建图片引擎隔离环境并安装依赖（首次约需 2–5 分钟）...".to_string()
            } else {
                stage
            }
        });
    }
    if let Some(st) = probe_image_health(port).await {
        if st.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
            if let Ok(mut guard) = IMAGE_BOOTSTRAP.lock() {
                guard.error = None;
            }
        }
        return st;
    }
    if let Some(err) = last_error {
        return json!({
            "ok": false,
            "installing": false,
            "port": port,
            "model": "SD 1.5 + LCM (4-6步加速)",
            "device": "",
            "message": format!("图片引擎隔离环境安装失败：{err}")
        });
    }
    json!({
        "ok": false,
        "installing": false,
        "port": port,
        "model": "SD 1.5 + LCM (4-6步加速)",
        "device": "",
        "message": format!("未检测到 127.0.0.1:{port} 的 SD 1.5 + LCM 图片引擎")
    })
}

fn user_image_venv_dir() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        std::env::var("APPDATA")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .map(|appdata| PathBuf::from(appdata).join("AIDT").join("image-venv"))
    }
    #[cfg(not(target_os = "windows"))]
    {
        std::env::var("HOME")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .map(|home| PathBuf::from(home).join("Library/Application Support/AIDT/image-venv"))
    }
}

fn venv_python_path(venv_dir: &Path) -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        venv_dir.join("Scripts").join("python.exe")
    }
    #[cfg(not(target_os = "windows"))]
    {
        let py = venv_dir.join("bin").join("python");
        if py.is_file() {
            py
        } else {
            venv_dir.join("bin").join("python3")
        }
    }
}

fn python_has_image_deps(py: &str) -> bool {
    let mut cmd = Command::new(py);
    cmd.args([
        "-c",
        "import torch, diffusers, transformers, accelerate, peft, PIL; from diffusers import DiffusionPipeline, LCMScheduler; from diffusers.utils import is_torch_available; assert is_torch_available(); assert not getattr(DiffusionPipeline, '_backends', None), 'DiffusionPipeline is DummyObject (torch version incompatible)'",
    ])
    .stdin(Stdio::null())
    .stdout(Stdio::null())
    .stderr(Stdio::null());
    configure_hidden_cmd(&mut cmd);
    cmd.status().map(|s| s.success()).unwrap_or(false)
}

fn find_base_python_candidates() -> Vec<String> {
    let mut candidates: Vec<String> = Vec::new();
    let mut push_unique = |s: String| {
        if !candidates.contains(&s) {
            candidates.push(s);
        }
    };
    #[cfg(target_os = "windows")]
    {
        if let Some(path_os) = std::env::var_os("PATH") {
            for dir in std::env::split_paths(&path_os) {
                let dir_lower = dir.to_string_lossy().to_lowercase();
                if dir_lower.contains("windowsapps") {
                    continue;
                }
                for name in ["python3.12.exe", "python3.11.exe", "python3.10.exe", "python.exe"] {
                    let cand = dir.join(name);
                    if cand.is_file() {
                        push_unique(cand.to_string_lossy().to_string());
                    }
                }
            }
        }
        push_unique("python".to_string());
    }
    #[cfg(not(target_os = "windows"))]
    {
        // Strongly prefer Python 3.12 / 3.11 / 3.10 because PyTorch wheels often lag behind 3.13+
        for p in [
            "/opt/homebrew/bin/python3.12",
            "/opt/homebrew/opt/python@3.12/bin/python3.12",
            "/usr/local/bin/python3.12",
            "/usr/local/opt/python@3.12/bin/python3.12",
            "/Library/Frameworks/Python.framework/Versions/3.12/bin/python3.12",
            "/opt/homebrew/bin/python3.11",
            "/opt/homebrew/opt/python@3.11/bin/python3.11",
            "/usr/local/bin/python3.11",
            "/usr/local/opt/python@3.11/bin/python3.11",
            "/Library/Frameworks/Python.framework/Versions/3.11/bin/python3.11",
            "/opt/homebrew/bin/python3.10",
            "/opt/homebrew/opt/python@3.10/bin/python3.10",
            "/usr/local/bin/python3.10",
            "/usr/local/opt/python@3.10/bin/python3.10",
            "/Library/Frameworks/Python.framework/Versions/3.10/bin/python3.10",
            "/opt/homebrew/bin/python3",
            "/usr/local/bin/python3",
            "/Library/Frameworks/Python.framework/Versions/Current/bin/python3",
            "/usr/bin/python3",
        ] {
            if Path::new(p).is_file() {
                push_unique(p.to_string());
            }
        }
        if let Some(path_os) = std::env::var_os("PATH") {
            for name in ["python3.12", "python3.11", "python3.10", "python3"] {
                for dir in std::env::split_paths(&path_os) {
                    let cand = dir.join(name);
                    if cand.is_file() {
                        push_unique(cand.to_string_lossy().to_string());
                    }
                }
            }
        }
        for name in ["python3.12", "python3.11", "python3.10", "python3"] {
            push_unique(name.to_string());
        }
    }
    candidates
}

fn python_version_tuple(py: &str) -> Option<(u32, u32)> {
    let mut cmd = Command::new(py);
    cmd.args([
        "-c",
        "import sys, venv; print(f'{sys.version_info[0]}.{sys.version_info[1]}')",
    ])
    .stdin(Stdio::null())
    .stderr(Stdio::null());
    configure_hidden_cmd(&mut cmd);
    let out = cmd.output().ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    let mut parts = text.trim().split('.');
    let major: u32 = parts.next()?.parse().ok()?;
    let minor: u32 = parts.next()?.parse().ok()?;
    Some((major, minor))
}

const STANDALONE_PY312_MAC_ARM64_URL: &str =
    "https://github.com/astral-sh/python-build-standalone/releases/download/20261208/cpython-3.12.16%2B20261208-aarch64-apple-darwin-install_only_stripped.tar.gz";
const STANDALONE_PY312_WIN_X64_URL: &str =
    "https://github.com/astral-sh/python-build-standalone/releases/download/20261208/cpython-3.12.16%2B20261208-x86_64-pc-windows-msvc-install_only_stripped.tar.gz";

fn user_standalone_python_dir() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        std::env::var("APPDATA")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .map(|appdata| PathBuf::from(appdata).join("AIDT").join("python-runtime"))
    }
    #[cfg(not(target_os = "windows"))]
    {
        std::env::var("HOME")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .map(|home| PathBuf::from(home).join("Library/Application Support/AIDT/python-runtime"))
    }
}

fn standalone_python_exe(base_dir: &Path) -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        let p1 = base_dir.join("python").join("python.exe");
        if p1.is_file() {
            return p1;
        }
        base_dir.join("python.exe")
    }
    #[cfg(not(target_os = "windows"))]
    {
        for rel in [
            "python/bin/python3.12",
            "python/bin/python3",
            "bin/python3.12",
            "bin/python3",
        ] {
            let p = base_dir.join(rel);
            if p.is_file() {
                return p;
            }
        }
        base_dir.join("python").join("bin").join("python3.12")
    }
}

fn find_bundled_or_cached_standalone_python() -> Option<String> {
    let mut dirs: Vec<PathBuf> = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            dirs.push(exe_dir.join("python-runtime"));
            if let Some(parent) = exe_dir.parent() {
                dirs.push(parent.join("python-runtime"));
                dirs.push(parent.join("Resources").join("python-runtime"));
            }
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        dirs.push(cwd.join("python-runtime"));
    }
    if let Some(user_dir) = user_standalone_python_dir() {
        dirs.push(user_dir);
    }
    for d in dirs {
        let py = standalone_python_exe(&d);
        if py.is_file() {
            return Some(py.to_string_lossy().to_string());
        }
    }
    None
}

fn download_standalone_python_312() -> Option<String> {
    let target_dir = user_standalone_python_dir()?;
    let existing = standalone_python_exe(&target_dir);
    if existing.is_file() {
        return Some(existing.to_string_lossy().to_string());
    }
    if std::fs::create_dir_all(&target_dir).is_err() {
        return None;
    }
    #[cfg(target_os = "windows")]
    let (url, curl_bin, tar_bin) = (STANDALONE_PY312_WIN_X64_URL, "curl.exe", "tar.exe");
    #[cfg(not(target_os = "windows"))]
    let (url, curl_bin, tar_bin) = (STANDALONE_PY312_MAC_ARM64_URL, "curl", "tar");

    let archive = target_dir.join("python-3.12-standalone.tar.gz");
    set_bootstrap_stage("正在自动下载内置独立 Python 3.12 运行时（仅约 22 MB，免手动安装）...");
    let mut dl = Command::new(curl_bin);
    dl.args(["-fL", "--retry", "3", "--connect-timeout", "15", "-o"])
        .arg(&archive)
        .arg(url)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    configure_hidden_cmd(&mut dl);
    if !dl.status().map(|s| s.success()).unwrap_or(false) {
        let _ = std::fs::remove_file(&archive);
        return None;
    }

    set_bootstrap_stage("正在解压独立 Python 3.12 运行时...");
    let mut ex = Command::new(tar_bin);
    ex.args(["-xzf"])
        .arg(&archive)
        .arg("-C")
        .arg(&target_dir)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    configure_hidden_cmd(&mut ex);
    let ok = ex.status().map(|s| s.success()).unwrap_or(false);
    let _ = std::fs::remove_file(&archive);
    if !ok {
        return None;
    }
    let py = standalone_python_exe(&target_dir);
    if py.is_file() {
        Some(py.to_string_lossy().to_string())
    } else {
        None
    }
}

fn find_usable_base_python() -> Option<(String, (u32, u32))> {
    // 1. Prefer bundled or cached zero-dependency standalone Python 3.12 first!
    if let Some(standalone) = find_bundled_or_cached_standalone_python() {
        if let Some((maj, min)) = python_version_tuple(&standalone) {
            if maj == 3 && (10..=12).contains(&min) {
                return Some((standalone, (maj, min)));
            }
        }
    }

    let mut fallback: Option<(String, (u32, u32))> = None;
    for cand in find_base_python_candidates() {
        if let Some((maj, min)) = python_version_tuple(&cand) {
            if maj == 3 && (10..=12).contains(&min) {
                return Some((cand, (maj, min)));
            }
            if maj == 3 && min >= 9 && fallback.is_none() {
                fallback = Some((cand, (maj, min)));
            }
        }
    }

    // 2. Auto-download official Astral standalone Python 3.12 (~22 MB) on BOTH Windows & macOS!
    if let Some(downloaded) = download_standalone_python_312() {
        if let Some((maj, min)) = python_version_tuple(&downloaded) {
            return Some((downloaded, (maj, min)));
        }
    }
    #[cfg(target_os = "macos")]
    {
        // If only Python 3.13+ (or none) is installed and Homebrew is available, install python@3.12 automatically
        for brew in ["/opt/homebrew/bin/brew", "/usr/local/bin/brew"] {
            if Path::new(brew).is_file() {
                set_bootstrap_stage("检测到本机缺少 Python 3.10–3.12，正在通过 Homebrew 自动安装 python@3.12...");
                let status = Command::new(brew)
                    .args(["install", "python@3.12"])
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .status();
                if status.map(|s| s.success()).unwrap_or(false) {
                    for p in [
                        "/opt/homebrew/bin/python3.12",
                        "/opt/homebrew/opt/python@3.12/bin/python3.12",
                        "/usr/local/bin/python3.12",
                        "/usr/local/opt/python@3.12/bin/python3.12",
                    ] {
                        if Path::new(p).is_file() {
                            if let Some(ver) = python_version_tuple(p) {
                                return Some((p.to_string(), ver));
                            }
                        }
                    }
                }
                break;
            }
        }
    }
    fallback
}

fn find_ready_image_python(root_dir: &Path) -> Option<String> {
    if let Ok(env_py) = std::env::var("AIDT_IMAGE_PYTHON") {
        let trimmed = env_py.trim();
        if !trimmed.is_empty() && Path::new(trimmed).is_file() && python_has_image_deps(trimmed) {
            return Some(trimmed.to_string());
        }
    }
    if let Some(venv_dir) = user_image_venv_dir() {
        let py = venv_python_path(&venv_dir);
        if py.is_file() {
            let s = py.to_string_lossy().to_string();
            if python_has_image_deps(&s) {
                return Some(s);
            }
        }
    }
    #[cfg(target_os = "windows")]
    let local_venv = root_dir
        .join("image-engine")
        .join(".venv")
        .join("Scripts")
        .join("python.exe");
    #[cfg(not(target_os = "windows"))]
    let local_venv = root_dir
        .join("image-engine")
        .join(".venv")
        .join("bin")
        .join("python3");
    if local_venv.is_file() {
        let s = local_venv.to_string_lossy().to_string();
        if python_has_image_deps(&s) {
            return Some(s);
        }
    }
    for cand in find_base_python_candidates() {
        if python_has_image_deps(&cand) {
            return Some(cand);
        }
    }
    None
}

fn cleanup_stale_image_server(port: u16) {
    if let Ok(mut guard) = MANAGED_IMAGE.lock() {
        if let Some((_, child)) = guard.as_mut() {
            let _ = child.kill();
            let _ = child.wait();
            *guard = None;
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let out = Command::new("lsof")
            .args([&format!("-tiTCP:{port}"), "-sTCP:LISTEN"])
            .stdin(Stdio::null())
            .stderr(Stdio::null())
            .output();
        if let Ok(out) = out {
            let pids = String::from_utf8_lossy(&out.stdout);
            let mut killed_any = false;
            for pid in pids.split_whitespace() {
                if !pid.chars().all(|c| c.is_ascii_digit()) {
                    continue;
                }
                let ps_out = Command::new("ps")
                    .args(["-p", pid, "-o", "command="])
                    .stdin(Stdio::null())
                    .stderr(Stdio::null())
                    .output();
                if let Ok(ps) = ps_out {
                    let cmdline = String::from_utf8_lossy(&ps.stdout);
                    if cmdline.contains("sd15_lcm_server") {
                        let _ = Command::new("kill").args(["-TERM", pid]).status();
                        killed_any = true;
                    }
                }
            }
            if killed_any {
                std::thread::sleep(Duration::from_millis(300));
                for pid in pids.split_whitespace() {
                    if pid.chars().all(|c| c.is_ascii_digit()) {
                        let _ = Command::new("kill").args(["-KILL", pid]).status();
                    }
                }
            }
        }
    }
    #[cfg(target_os = "windows")]
    {
        let _ = port;
        let mut cmd = Command::new("powershell");
        cmd.args([
            "-NoProfile",
            "-Command",
            "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*sd15_lcm_server.py*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }",
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
        configure_hidden_cmd(&mut cmd);
        let _ = cmd.status();
        std::thread::sleep(Duration::from_millis(300));
    }
}

fn summarize_cmd_stderr(stderr: &[u8], stdout: &[u8]) -> String {
    let raw = if !stderr.is_empty() {
        String::from_utf8_lossy(stderr).to_string()
    } else {
        String::from_utf8_lossy(stdout).to_string()
    };
    let tail: Vec<&str> = raw
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .rev()
        .take(3)
        .collect();
    tail.into_iter().rev().collect::<Vec<_>>().join(" | ")
}

fn bootstrap_image_venv_sync(venv_dir: &Path) -> Result<String, String> {
    set_bootstrap_stage("正在检测本机 Python 3.10–3.12 环境并准备图片引擎隔离环境...");
    let (base_py, (maj, min)) = find_usable_base_python().ok_or_else(|| {
        #[cfg(target_os = "windows")]
        {
            "自动获取内置 Python 3.12 运行时失败，请检查网络连接后重试（也可手动安装 Python 3.12 并勾选 Add to PATH）。".to_string()
        }
        #[cfg(not(target_os = "windows"))]
        {
            "自动获取内置 Python 3.12 运行时失败，请检查网络连接后重试（或运行 brew install python@3.12）。".to_string()
        }
    })?;

    if let Some(parent) = venv_dir.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("无法创建隔离环境目录 {}：{e}", parent.display()))?;
    }

    // If an existing venv was created with an incompatible Python (e.g. 3.13+) and we now have 3.10-3.12, recreate it
    let existing_venv_py = venv_python_path(venv_dir);
    if existing_venv_py.is_file() {
        let existing_ver = python_version_tuple(&existing_venv_py.to_string_lossy());
        let needs_recreate = match existing_ver {
            None => true,
            Some((emaj, emin)) => {
                (emaj != 3 || emin >= 13 || emin < 10) && (maj == 3 && (10..=12).contains(&min))
            }
        };
        if needs_recreate {
            set_bootstrap_stage(format!(
                "检测到旧隔离环境 Python 版本不兼容，正在使用 Python {maj}.{min} 重建隔离环境..."
            ));
            let _ = std::fs::remove_dir_all(venv_dir);
        }
    }

    let venv_py_path = venv_python_path(venv_dir);
    if !venv_py_path.is_file() {
        set_bootstrap_stage(format!(
            "正在使用 Python {maj}.{min} 创建独立隔离环境（image-venv）..."
        ));
        let mut cmd = Command::new(&base_py);
        cmd.args(["-m", "venv"])
            .arg(venv_dir)
            .stdin(Stdio::null());
        configure_hidden_cmd(&mut cmd);
        let out = cmd
            .output()
            .map_err(|e| format!("执行 venv 创建隔离环境失败：{e}"))?;
        if !out.status.success() {
            let detail = summarize_cmd_stderr(&out.stderr, &out.stdout);
            return Err(format!("创建隔离环境失败：{detail}"));
        }
    }

    let venv_py = venv_python_path(venv_dir).to_string_lossy().to_string();

    // Ensure pip exists inside image-venv (handles interrupted venv creation or missing ensurepip)
    let has_pip = |py: &str| -> bool {
        let mut c = Command::new(py);
        c.args(["-m", "pip", "--version"])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        configure_hidden_cmd(&mut c);
        c.status().map(|s| s.success()).unwrap_or(false)
    };
    if !has_pip(&venv_py) {
        set_bootstrap_stage("检测到隔离环境缺少 pip，正在通过 ensurepip 自动修复...");
        let mut ep = Command::new(&venv_py);
        ep.args(["-m", "ensurepip", "--upgrade", "--default-pip"])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        configure_hidden_cmd(&mut ep);
        let _ = ep.status();
    }
    if !has_pip(&venv_py) {
        // Venv itself is corrupted or half-built; wipe and recreate cleanly
        set_bootstrap_stage(format!(
            "隔离环境不完整，正在使用 Python {maj}.{min} 清理并重建 image-venv..."
        ));
        let _ = std::fs::remove_dir_all(venv_dir);
        let mut cmd = Command::new(&base_py);
        cmd.args(["-m", "venv", "--clear"])
            .arg(venv_dir)
            .stdin(Stdio::null());
        configure_hidden_cmd(&mut cmd);
        let out = cmd
            .output()
            .map_err(|e| format!("重建隔离环境失败：{e}"))?;
        if !out.status.success() {
            let detail = summarize_cmd_stderr(&out.stderr, &out.stdout);
            return Err(format!("重建隔离环境失败：{detail}"));
        }
        let mut ep = Command::new(&venv_py);
        ep.args(["-m", "ensurepip", "--upgrade", "--default-pip"])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        configure_hidden_cmd(&mut ep);
        let _ = ep.status();
        if !has_pip(&venv_py) {
            return Err(format!(
                "Python {maj}.{min} 创建的虚拟环境仍缺少 pip，请重新安装 Python 3.12（macOS 运行 brew reinstall python@3.12）后重试。"
            ));
        }
    }

    set_bootstrap_stage("正在更新隔离环境 pip（准备安装 PyTorch / Diffusers）...");
    let mut pip_up = Command::new(&venv_py);
    pip_up
        .args(["-m", "pip", "install", "--upgrade", "pip"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    configure_hidden_cmd(&mut pip_up);
    let _ = pip_up.status();

    #[cfg(target_os = "windows")]
    {
        let mut smi = Command::new("nvidia-smi");
        smi.stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        configure_hidden_cmd(&mut smi);
        if smi.status().map(|s| s.success()).unwrap_or(false) {
            set_bootstrap_stage("检测到 NVIDIA GPU，正在安装 CUDA 版 PyTorch（首次约需 2–5 分钟）...");
            let mut cuda_pip = Command::new(&venv_py);
            cuda_pip
                .args([
                    "-m",
                    "pip",
                    "install",
                    "--prefer-binary",
                    "torch",
                    "--index-url",
                    "https://download.pytorch.org/whl/cu121",
                ])
                .stdin(Stdio::null());
            configure_hidden_cmd(&mut cuda_pip);
            let _ = cuda_pip.output();
        }
    }

    set_bootstrap_stage(format!(
        "正在 Python {maj}.{min} 隔离环境中安装 PyTorch / Diffusers / Transformers（使用国内高速镜像，首次约需 2–4 分钟）..."
    ));
    let run_pip_args = |args: &[&str], use_mirror: bool| -> std::io::Result<std::process::Output> {
        let mut cmd = Command::new(&venv_py);
        cmd.args(["-m", "pip", "install", "--prefer-binary"]);
        if use_mirror {
            cmd.args([
                "-i",
                "https://pypi.tuna.tsinghua.edu.cn/simple",
                "--trusted-host",
                "pypi.tuna.tsinghua.edu.cn",
            ]);
        }
        cmd.args(args).stdin(Stdio::null());
        configure_hidden_cmd(&mut cmd);
        cmd.output()
    };

    // Tier 1: Try modern torch>=2.6 + latest diffusers (Tsinghua mirror first, then official PyPI)
    let tier1_pkgs = ["torch>=2.6", "diffusers", "transformers", "accelerate", "peft", "pillow"];
    let mut out = run_pip_args(&tier1_pkgs, true)
        .map_err(|e| format!("调用 pip 安装依赖失败：{e}"))?;
    if !out.status.success() {
        out = run_pip_args(&tier1_pkgs, false)
            .map_err(|e| format!("调用 pip 安装依赖失败：{e}"))?;
    }

    if !out.status.success() || !python_has_image_deps(&venv_py) {
        // Tier 2: Fallback for environments without torch>=2.6 wheels (e.g. older macOS / Intel x86_64)
        set_bootstrap_stage(format!(
            "正在 Python {maj}.{min} 隔离环境中安装兼容版 PyTorch + Diffusers（适配当前系统架构）..."
        ));
        let tier2_pkgs = [
            "--upgrade",
            "torch>=2.1,<2.6",
            "diffusers>=0.27,<0.33",
            "transformers>=4.38,<4.49",
            "accelerate>=0.28,<1.4",
            "peft>=0.10,<0.15",
            "numpy<2",
            "pillow",
        ];
        let mut compat_out = run_pip_args(&tier2_pkgs, true)
            .map_err(|e| format!("调用 pip 安装兼容版依赖失败：{e}"))?;
        if !compat_out.status.success() {
            compat_out = run_pip_args(&tier2_pkgs, false)
                .map_err(|e| format!("调用 pip 安装兼容版依赖失败：{e}"))?;
        }
        if !compat_out.status.success() {
            let detail = summarize_cmd_stderr(&compat_out.stderr, &compat_out.stdout);
            return Err(format!("安装 PyTorch/Diffusers 失败：{detail}"));
        }
    }

    if !python_has_image_deps(&venv_py) {
        return Err(format!(
            "依赖安装完成但 torch 与 diffusers 版本仍不兼容（当前 Python {maj}.{min}，推荐 Python 3.12）。"
        ));
    }

    Ok(venv_py)
}

async fn spawn_and_wait_image_server(root_dir: &Path, py: &str, port: u16) -> Result<Value, String> {
    let script = root_dir.join("image-engine").join("sd15_lcm_server.py");
    if !script.is_file() {
        return Err("缺少 image-engine/sd15_lcm_server.py 启动脚本。".to_string());
    }

    let _ = tokio::task::spawn_blocking(move || cleanup_stale_image_server(port)).await;

    {
        let mut guard = MANAGED_IMAGE.lock().map_err(|_| "锁异常".to_string())?;
        let mut cmd = Command::new(py);
        cmd.arg(&script)
            .arg("--host")
            .arg("127.0.0.1")
            .arg("--port")
            .arg(port.to_string())
            .env("PYTHONUNBUFFERED", "1")
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        configure_hidden_cmd(&mut cmd);
        if let Ok(models_dir) = std::env::var("AIDT_MODELS_DIR") {
            let sd_local = Path::new(&models_dir).join("sd15-lcm");
            if sd_local.join(".complete.json").is_file()
                || sd_local.join("model_index.json").is_file()
            {
                cmd.env("SD15_LCM_MODEL", &sd_local);
                cmd.env("SD15_LOCAL_FILES_ONLY", "1");
            }
        }
        let child = cmd
            .spawn()
            .map_err(|e| format!("启动 SD 1.5 + LCM 失败：{e}"))?;
        *guard = Some((port, child));
    }

    for _ in 0..30 {
        tokio::time::sleep(Duration::from_millis(400)).await;
        if let Some(st) = probe_image_health(port).await {
            if st.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
                return Ok(st);
            }
            if let Some(load_err) = st.get("loadError").and_then(|v| v.as_str()) {
                if !load_err.is_empty() {
                    return Err(format!("图片引擎启动后依赖仍异常：{load_err}"));
                }
            }
        }
    }
    Err(format!(
        "未能在端口 {port} 连接到 SD 1.5 + LCM 服务。请先在「模型管理」下载模型并确认 Python 3.10–3.12 环境可用。"
    ))
}

pub async fn start_image_engine(root_dir: &Path, port: u16) -> Result<Value, String> {
    let existing = check_image_engine(port).await;
    if existing.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
        return Ok(existing);
    }
    if existing
        .get("installing")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
    {
        return Ok(existing);
    }

    let script = root_dir.join("image-engine").join("sd15_lcm_server.py");
    if !script.is_file() {
        return Err("缺少 image-engine/sd15_lcm_server.py 启动脚本。".to_string());
    }

    let root_owned = root_dir.to_path_buf();
    let ready_py = tokio::task::spawn_blocking(move || find_ready_image_python(&root_owned))
        .await
        .map_err(|e| format!("检查 Python 环境失败：{e}"))?;

    if let Some(py) = ready_py {
        return spawn_and_wait_image_server(root_dir, &py, port).await;
    }

    let venv_dir = user_image_venv_dir()
        .ok_or_else(|| "无法确定用户配置目录，无法自动创建图片引擎隔离环境。".to_string())?;

    {
        let mut guard = IMAGE_BOOTSTRAP.lock().map_err(|_| "锁异常".to_string())?;
        if guard.running {
            return Ok(json!({
                "ok": false,
                "installing": true,
                "port": port,
                "model": "SD 1.5 + LCM (4-6步加速)",
                "device": "",
                "message": guard.stage.clone()
            }));
        }
        guard.running = true;
        guard.stage = "未检测到 PyTorch 依赖，正在后台自动创建隔离环境并安装（首次约需 2–5 分钟）..."
            .to_string();
        guard.error = None;
    }

    let root_clone = root_dir.to_path_buf();
    tokio::spawn(async move {
        let _ = tokio::task::spawn_blocking(move || cleanup_stale_image_server(port)).await;
        let venv_clone = venv_dir.clone();
        let res = tokio::task::spawn_blocking(move || bootstrap_image_venv_sync(&venv_clone)).await;
        match res {
            Ok(Ok(venv_py)) => {
                set_bootstrap_stage("隔离环境依赖安装完成，正在启动 SD 1.5 + LCM 图片引擎...");
                match spawn_and_wait_image_server(&root_clone, &venv_py, port).await {
                    Ok(_) => finish_bootstrap(None),
                    Err(e) => finish_bootstrap(Some(e)),
                }
            }
            Ok(Err(e)) => finish_bootstrap(Some(e)),
            Err(e) => finish_bootstrap(Some(format!("后台安装任务异常：{e}"))),
        }
    });

    Ok(json!({
        "ok": false,
        "installing": true,
        "port": port,
        "model": "SD 1.5 + LCM (4-6步加速)",
        "device": "",
        "message": "未检测到 PyTorch 依赖，正在后台自动创建隔离环境并安装（首次约需 2–5 分钟，可继续使用其他功能）..."
    }))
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
        "storyboard" => "single continuous widescreen user journey storyboard scene, friendly character experiencing a key moment with the solution in bright natural daylight, clear expressive posture and environment",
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
            "detailed architectural UX wireframe blueprint illustration, bold crisp dark ink UI layout cards and icons, vibrant warm coral and cobalt highlighter accents, clear focal interface diagram, high contrast, crisp clean details",
            "blank paper, empty page, monochrome gray, washed out, dark background, black background, 3d render, monitor, laptop, desk, hand, mouse, gloomy, vignette, blurry, messy, photo, watermark",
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
            "vibrant Studio Ghibli and Pixar concept art illustration, warm golden lighting, crisp clean details, rich colors, expressive character, clear focal point, masterpiece, high detail",
            "grid, split screen, multi-panel, collage, 2x2, 3x3, comic panels, comic strip, borders, frames, blank paper, empty page, monochrome gray, washed out, blurry, low contrast, text, watermark, speech bubbles, deformed hands, extra limbs, duplicate face",
            640,
            448,
        ),
        "illustration" => (
            "vibrant modern editorial concept art illustration, Studio Ghibli and Pixar inspired art style, warm golden sunlit palette, friendly expressive characters collaborating, rich detailed environment, crisp clean details, clear focal point, masterpiece, high detail",
            "blank paper, empty page, monochrome gray, washed out, dark background, black background, 3d render, gloomy, moody, blurry, low contrast, distorted faces, extra limbs, watermark, text",
            640,
            448,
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
    let subject_first = matches!(style, "storyboard" | "illustration" | "wireframe") || scenario == "storyboard";
    let base_prompt = if subject_first {
        format!("{subject_tags}, {scenario_subject}, {style_prefix}")
    } else {
        format!("{style_prefix}, {scenario_subject}, {subject_tags}")
    };
    let english_prompt = if prefix_clean.is_empty() {
        base_prompt
    } else {
        format!("{prefix_clean}, {base_prompt}")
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

    let (bootstrapping, stage, _) = bootstrap_snapshot();
    if bootstrapping {
        return Err(format!("图片引擎正在后台自动安装依赖，请稍候：{stage}"));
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

pub async fn translate_storyboard_prompts(
    frames: &[(String, String)],
    idea: &str,
    purpose: &str,
    hmw: &str,
    style: &str,
    lang: &str,
    ollama_model: &str,
    ollama_port: u16,
) -> (String, Vec<String>) {
    let is_en = lang.eq_ignore_ascii_case("en");
    let style_tag = if is_en {
        match style {
            "wireframe" => "clean UX storyboard ink line art, crisp architectural sketch, subtle coral and blue highlights",
            "modern-ui" => "clean modern editorial product storyboard illustration, bright daylight, crisp clear details",
            "industrial" => "realistic industrial design storyboard concept art, clean studio daylight, sharp focus",
            "photorealistic" => "realistic documentary lifestyle photograph, natural daylight, sharp focus, 35mm lens",
            _ => "clean modern cinematic storyboard illustration, consistent character design, clear environment, crisp details",
        }
    } else {
        match style {
            "wireframe" => "手绘线框分镜草图风格，清晰墨线，局部暖色高亮",
            "modern-ui" => "现代极简产品分镜插画风格，自然明亮日光，构图清晰",
            "industrial" => "写实工业设计概念分镜风格，柔和自然光，材质细节清晰",
            "photorealistic" => "真实纪实摄影风格，自然日光，35mm镜头质感，焦点清晰",
            _ => "电影感写实故事板插画风格，人物外观前后一致，环境真实清晰",
        }
    };

    let mut fallback_prompts: Vec<String> = frames
        .iter()
        .enumerate()
        .map(|(i, (title, desc))| {
            if is_en {
                format!("storyboard scene {}: {}, {}, {}", i + 1, title, desc, style_tag)
            } else {
                format!("第{}格画面：{}，{}，{}", i + 1, title, desc, style_tag)
            }
        })
        .collect();

    if ollama_model.trim().is_empty() || frames.is_empty() {
        return (String::new(), fallback_prompts);
    }

    let steps_list = frames
        .iter()
        .enumerate()
        .map(|(i, (t, d))| format!("{}. {} — {}", i + 1, t, d))
        .collect::<Vec<_>>()
        .join("\n");

    let (sys_prompt, user_msg) = if is_en {
        (
            "You are a Stable Diffusion 1.5 storyboard prompt director. Output ONLY strict JSON with keys 'anchor' (string) and 'prompts' (array of English strings matching the exact frame count). No markdown fences, no commentary.",
            format!(
                "Project context:\nHMW: {hmw}\nCore Solution: {idea}\nPrototype Purpose: {purpose}\n\n\
                Storyboard steps:\n{steps_list}\n\n\
                Task:\n\
                1. First define ONE concise English \"anchor\" (12-18 words) locking the SAME protagonist (age, gender, clothing color), SAME real-world location, and SAME key product/device across ALL frames.\n\
                2. Then for EACH of the {} steps, write ONE literal, concrete English visual prompt (22-38 words) that STARTS with the protagonist/setting anchor and describes the EXACT visible action, camera shot, and objects in that step. NO Chinese, NO text/captions in image.\n\n\
                Return ONLY valid JSON: {{\"anchor\":\"...\",\"prompts\":[\"frame 1 prompt\",\"frame 2 prompt\",...]}}",
                frames.len()
            ),
        )
    } else {
        (
            "你是资深设计思维分镜画面导演。严格只输出合法 JSON，包含 'anchor'（字符串）和 'prompts'（中文字符串数组，长度与分镜步数完全一致）。不要输出英文，不要输出 markdown 代码块或任何解释。",
            format!(
                "项目背景：\nHMW 命题：{hmw}\n核心方案：{idea}\n原型用途：{purpose}\n\n\
                分镜步骤：\n{steps_list}\n\n\
                任务：\n\
                1. 先提炼 1 句简明的中文「角色与场景锚点」（anchor，15-28字），锁定所有分镜中同一个主角（年龄、性别、服装颜色）、同一个真实环境地点和同一个核心产品/道具。\n\
                2. 再为全部 {} 个步骤分别撰写 1 条具体可视化的**纯中文**生图画面提示词（每条 25-45 字），开头包含主角与场景锚点，清楚写出本步的镜头景别、人物动作、表情与具体物品，不要出现英文、不要出现文字/字幕。\n\n\
                严格只返回 JSON：{{\"anchor\":\"...\",\"prompts\":[\"第1格中文画面提示词\",\"第2格中文画面提示词\",...]}}",
                frames.len()
            ),
        )
    };

    let llm_fut = ollama::generate_text(
        ollama_model,
        ollama_port,
        sys_prompt,
        &user_msg,
        None,
        0.3,
        1600,
    );

    let Ok(Ok(raw)) = tokio::time::timeout(Duration::from_secs(45), llm_fut).await else {
        return (String::new(), fallback_prompts);
    };

    let trimmed = raw.trim();
    let json_slice = if let (Some(s), Some(e)) = (trimmed.find('{'), trimmed.rfind('}')) {
        &trimmed[s..=e]
    } else {
        trimmed
    };

    let Ok(parsed) = serde_json::from_str::<Value>(json_slice) else {
        return (String::new(), fallback_prompts);
    };

    let anchor = parsed
        .get("anchor")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();

    if let Some(arr) = parsed.get("prompts").and_then(|v| v.as_array()) {
        for (i, item) in arr.iter().enumerate() {
            if i >= fallback_prompts.len() {
                break;
            }
            if let Some(p) = item.as_str().map(str::trim).filter(|s| !s.is_empty()) {
                let sep = if is_en { ", " } else { "，" };
                let anchor_prefix: String = anchor.chars().take(10).collect();
                let with_anchor = if !anchor.is_empty() && !p.to_lowercase().contains(&anchor_prefix.to_lowercase()) {
                    format!("{p}{sep}{anchor}{sep}{style_tag}")
                } else {
                    format!("{p}{sep}{style_tag}")
                };
                fallback_prompts[i] = with_anchor;
            }
        }
    }

    (anchor, fallback_prompts)
}

#[allow(dead_code)]
pub async fn generate_storyboard_frame_image(
    port: u16,
    frame_index: usize,
    total_frames: usize,
    frame_title: &str,
    frame_desc: &str,
    explicit_image_prompt: &str,
    story_anchor: &str,
    prev_frame_data_url: Option<&str>,
    img2img_strength: f64,
    idea: &str,
    purpose: &str,
    style: &str,
    iteration_note: &str,
    sd_params: &SdParams,
    ollama_model: &str,
    ollama_port: u16,
) -> Result<Value, String> {
    let total = total_frames.max(1);
    let step_num = frame_index + 1;

    let (style_prefix, style_name_en) = match style {
        "wireframe" => (
            "hand-drawn UX storyboard ink line sketch, clean dark ink lines on warm cream paper, subtle coral and blue accent wash",
            "hand-drawn ink line sketch",
        ),
        "modern-ui" => (
            "clean modern editorial flat vector illustration, bright natural light, crisp geometric shapes, clean minimal palette",
            "modern editorial vector illustration",
        ),
        "industrial" => (
            "industrial product design concept rendering, bright studio daylight, clean matte materials, crisp orthographic detail",
            "industrial product concept rendering",
        ),
        "illustration" => (
            "warm hand-drawn storybook watercolor illustration, soft gouache brushstrokes, cozy warm lighting, expressive illustrated character, picture book art",
            "warm hand-drawn storybook watercolor illustration",
        ),
        "photorealistic" => (
            "realistic documentary lifestyle photograph, natural window light, 35mm lens, candid real-world photography",
            "realistic documentary photograph",
        ),
        _ => (
            "cinematic film storyboard concept illustration, expressive framing, cohesive character design, clear visual storytelling",
            "cinematic storyboard concept illustration",
        ),
    };

    let base_negative = "grid, split screen, multi-panel, collage, 2x2, 3x3, comic panels, borders, frames, blurry, lowres, text, watermark, speech bubbles, deformed hands, extra limbs, duplicate face, bad anatomy, mutated fingers";

    let explicit_clean = explicit_image_prompt.trim();
    let has_cjk = |s: &str| s.chars().any(|c| ('\u{4E00}'..='\u{9FFF}').contains(&c));
    let display_prompt = if !explicit_clean.is_empty() {
        explicit_clean.to_string()
    } else {
        String::new()
    };
    let english_prompt = if !explicit_clean.is_empty() && !has_cjk(explicit_clean) {
        let tweak = iteration_note.trim();
        let prefix_clean = sd_params.prompt_prefix.trim();
        let mut parts: Vec<String> = Vec::new();
        if !prefix_clean.is_empty() {
            parts.push(prefix_clean.to_string());
        }
        parts.push(style_prefix.to_string());
        parts.push(explicit_clean.to_string());
        if !tweak.is_empty() {
            parts.push(tweak.to_string());
        }
        parts.join(", ")
    } else {
        // Never fall back to a generic city street; build a meaningful fallback from frame_title/desc if Ollama fails
        let fallback_scene = format!(
            "medium shot of East Asian protagonist in cozy indoor home setting, focused on concrete action, expressive face, single clear scene"
        );
        let subject_tags = if !ollama_model.trim().is_empty() {
            let anchor_hint = if !story_anchor.trim().is_empty() {
                format!("\nFixed Visual Bible (MUST keep exact character age, ethnicity, hair, clothes): {story_anchor}")
            } else {
                String::new()
            };
            let source_hint = if !explicit_clean.is_empty() {
                format!(
                    "Scene title: {frame_title}\nScene plot: {frame_desc}\nDetailed visual description to translate faithfully: {explicit_clean}"
                )
            } else {
                format!(
                    "Scene title: {frame_title}\nScene plot: {frame_desc}\nSolution: {idea}\nPurpose: {purpose}"
                )
            };
            let user_msg = format!(
                "Convert THIS SINGLE storyboard scene (Frame {step_num}/{total}) into ONE literal, vivid English Stable Diffusion 1.5 prompt (30-48 words, under 60 tokens).\n\
                STRICT RULES:\n\
                1. Start with exact camera shot (e.g. 'close-up of', 'medium shot of', 'wide shot of') + exact protagonist appearance (MUST explicitly specify ethnicity e.g. '70-year-old Chinese grandmother, East Asian, silver short hair, navy floral dress' if Chinese character!).\n\
                2. Clearly describe the EXACT visible action, facial expression, and specific props/objects mentioned in the scene (e.g. holding old smartphone, standing before closed wooden door, pressing glowing smart AI companion speaker on table).\n\
                3. Clearly describe the EXACT setting and lighting (e.g. dim rainy living room, warm sunlit table).\n\
                4. Target visual style is '{style_name_en}' — REMOVE any conflicting style words like 'photorealistic' or 'cinematic film' if target style is illustration/sketch.\n\
                5. Output ONLY comma-separated English visual tags/phrases. NO Chinese, NO quotes, NO markdown, NO panels/grids, NO text in image.{anchor_hint}\n{source_hint}\nUser tweak: {iteration_note}"
            );
            let fut = ollama::generate_text(
                ollama_model,
                ollama_port,
                "You are an expert Stable Diffusion 1.5 prompt engineer. Output ONLY one concise, literal English visual prompt (30-48 words) with exact shot type, character ethnicity/appearance, concrete action, key props, and setting. Zero Chinese, zero markdown, zero explanations.",
                &user_msg,
                None,
                0.2,
                140,
            );
            tokio::time::timeout(Duration::from_secs(45), fut)
                .await
                .ok()
                .and_then(|r| r.ok())
                .map(|s| {
                    s.trim()
                        .trim_matches('"')
                        .trim_start_matches("Prompt:")
                        .trim_start_matches("prompt:")
                        .replace('\n', ", ")
                        .trim()
                        .to_string()
                })
                .filter(|s| !s.is_empty() && !has_cjk(s) && s.len() < 520)
                .unwrap_or(fallback_scene)
        } else {
            fallback_scene
        };
        let prefix_clean = sd_params.prompt_prefix.trim();
        // Put style_prefix + subject_tags cleanly within SD 1.5's 77-token CLIP window!
        if prefix_clean.is_empty() {
            format!("{subject_tags}, {style_prefix}")
        } else {
            format!("{prefix_clean}, {subject_tags}, {style_prefix}")
        }
    };

    let neg_extra = sd_params.negative_prompt.trim();
    let negative_prompt = if neg_extra.is_empty() {
        base_negative.to_string()
    } else {
        format!("{base_negative}, {neg_extra}")
    };

    let eff_width = clamp_dim(sd_params.width.unwrap_or(512));
    let eff_height = clamp_dim(sd_params.height.unwrap_or(384));
    let eff_steps = sd_params.steps.clamp(4, 12);
    let eff_guidance = sd_params.guidance_scale.clamp(0.5, 8.0);
    // Deterministic per-frame seed offset so every panel changes composition/pose/camera angle cleanly
    // instead of cloning the exact same pose across all 9 frames!
    let base_seed = sd_params.seed.filter(|&s| s >= 0).unwrap_or(424242);
    let frame_seed = base_seed.saturating_add((frame_index as i64) * 137);
    let eff_seed = Some(frame_seed);

    let mut payload = json!({
        "prompt": english_prompt,
        "negative_prompt": negative_prompt,
        "width": eff_width,
        "height": eff_height,
        "steps": eff_steps,
        "guidance_scale": eff_guidance,
        "seed": frame_seed
    });
    if let Some(prev_img) = prev_frame_data_url.map(str::trim).filter(|s| !s.is_empty()) {
        payload["init_image_base64"] = json!(prev_img);
        payload["strength"] = json!(img2img_strength.clamp(0.45, 0.9));
    }

    let (bootstrapping, stage, _) = bootstrap_snapshot();
    if bootstrapping {
        return Err(format!("图片引擎正在后台自动安装依赖，请稍候：{stage}"));
    }

    let client = loopback_client(240);
    let res = client
        .post(format!("http://127.0.0.1:{port}/api/generate"))
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("调用 127.0.0.1:{port} 生图服务失败：{e}（请先在右上角「本地引擎」点击「测试生图」确认引擎状态）"))?;

    if !res.status().is_success() {
        let status = res.status();
        let err_txt = res.text().await.unwrap_or_default();
        return Err(format!("SD 1.5 + LCM 返回 HTTP {status}：{err_txt}"));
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
        "index": frame_index,
        "title": frame_title,
        "desc": frame_desc,
        "imagePrompt": if !display_prompt.is_empty() { display_prompt } else { english_prompt.clone() },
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
