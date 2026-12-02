import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolvePdfBinary() {
  const candidates = [
    process.env.AIDT_PDF_BIN ? path.resolve(process.env.AIDT_PDF_BIN) : '',
    path.resolve(__dirname, '..', 'runtime', 'aidt-pdf'),
    path.resolve(__dirname, '..', '..', 'runtime', 'aidt-pdf'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // continue searching
    }
  }

  throw new Error(
    `未找到 PDF 渲染工具 aidt-pdf，已检查路径：${candidates.join(', ')}`
  );
}

export async function renderHtmlToPdfBuffer({
  html,
  format = 'a4-landscape',
  baseUrl = 'http://127.0.0.1:3456/',
} = {}) {
  if (typeof html !== 'string' || !html.trim()) {
    throw new Error('缺少有效的 HTML 内容，无法导出 PDF');
  }

  const binPath = resolvePdfBinary();
  const token = crypto.randomBytes(8).toString('hex');
  const tmpHtml = path.join(os.tmpdir(), `aidt-export-${token}.html`);
  const tmpPdf = path.join(os.tmpdir(), `aidt-export-${token}.pdf`);

  try {
    await fs.promises.writeFile(tmpHtml, html, 'utf8');

    await execFileAsync(
      binPath,
      [
        '--in',
        tmpHtml,
        '--out',
        tmpPdf,
        '--base-url',
        String(baseUrl || 'http://127.0.0.1:3456/'),
        '--format',
        String(format || 'a4-landscape'),
      ],
      {
        timeout: 30_000,
        maxBuffer: 10 * 1024 * 1024,
      }
    );

    const pdfBuffer = await fs.promises.readFile(tmpPdf);
    if (
      pdfBuffer.length < 5 ||
      pdfBuffer.subarray(0, 5).toString('ascii') !== '%PDF-'
    ) {
      throw new Error('生成的 PDF 文件格式无效（缺少 %PDF- 文件头）');
    }

    return pdfBuffer;
  } catch (err) {
    if (err?.stderr && typeof err.stderr === 'string' && err.stderr.trim()) {
      throw new Error(`PDF 渲染失败：${err.stderr.trim()}`);
    }
    throw err;
  } finally {
    await Promise.all([
      fs.promises.rm(tmpHtml, { force: true }).catch(() => {}),
      fs.promises.rm(tmpPdf, { force: true }).catch(() => {}),
    ]);
  }
}
