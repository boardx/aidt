use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use uuid::Uuid;

fn find_pdf_binary(root_dir: &Path) -> Result<PathBuf, String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(env_bin) = std::env::var("AIDT_PDF_BIN") {
        if !env_bin.trim().is_empty() {
            candidates.push(PathBuf::from(env_bin));
        }
    }
    candidates.push(root_dir.join("runtime").join("aidt-pdf"));
    if let Some(parent) = root_dir.parent() {
        candidates.push(parent.join("runtime").join("aidt-pdf"));
    }
    for c in candidates {
        if c.is_file() {
            return Ok(c);
        }
    }
    Err("未找到原生 PDF 渲染工具 aidt-pdf。".to_string())
}

pub fn render_html_to_pdf_bytes(
    root_dir: &Path,
    html: &str,
    format: &str,
    base_url: &str,
) -> Result<Vec<u8>, String> {
    let bin = find_pdf_binary(root_dir)?;
    let id = Uuid::new_v4().simple().to_string();
    let tmp_dir = std::env::temp_dir();
    let html_path = tmp_dir.join(format!("aidt-pdf-{id}.html"));
    let pdf_path = tmp_dir.join(format!("aidt-pdf-{id}.pdf"));

    fs::write(&html_path, html).map_err(|e| format!("写入临时 HTML 失败：{e}"))?;

    let fmt = match format {
        "a4-portrait" | "a1-landscape" | "a4-landscape" => format,
        _ => "a4-landscape",
    };

    let output = Command::new(&bin)
        .arg("--in")
        .arg(&html_path)
        .arg("--out")
        .arg(&pdf_path)
        .arg("--base-url")
        .arg(base_url)
        .arg("--format")
        .arg(fmt)
        .output();

    let _ = fs::remove_file(&html_path);

    let out = output.map_err(|e| {
        let _ = fs::remove_file(&pdf_path);
        format!("执行 aidt-pdf 失败：{e}")
    })?;

    if !out.status.success() {
        let _ = fs::remove_file(&pdf_path);
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("PDF 渲染失败：{}", stderr.trim()));
    }

    let bytes = fs::read(&pdf_path).map_err(|e| format!("读取生成的 PDF 失败：{e}"))?;
    let _ = fs::remove_file(&pdf_path);

    if bytes.len() < 5 || &bytes[..5] != b"%PDF-" {
        return Err("生成的 PDF 文件头校验失败。".to_string());
    }
    Ok(bytes)
}
