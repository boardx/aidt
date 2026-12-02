import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import { fileURLToPath } from 'node:url';
import { listLocalModels } from './ollama.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_ROOT = process.env.AIDT_DATA_DIR
  ? path.dirname(path.resolve(process.env.AIDT_DATA_DIR))
  : path.join(ROOT_DIR, 'data');

export const MODELS_DIR = process.env.AIDT_MODELS_DIR
  ? path.resolve(process.env.AIDT_MODELS_DIR)
  : path.join(DATA_ROOT, 'models');

try {
  fs.mkdirSync(MODELS_DIR, { recursive: true });
} catch {
  // will retry lazily when writing
}

const DEFAULT_OLLAMA_PORT = 11434;
const DEFAULT_MIRROR = 'https://hf-mirror.com';
const ALLOWED_MIRRORS = new Set(['https://hf-mirror.com', 'https://huggingface.co']);
const MAX_REDIRECTS = 10;

export const CATALOG = [
  // --- 文本大模型 (Ollama · 引用 FutureLab 官方推荐模型列表) ---
  {
    id: 'ollama:hf.co/unsloth/Qwen3.5-9B-GGUF:Q4_K_M',
    name: 'Qwen3.5 9B · Q4_K_M',
    category: 'llm',
    categoryLabel: '文本大模型 (Ollama)',
    provider: 'ollama',
    ollamaModel: 'hf.co/unsloth/Qwen3.5-9B-GGUF:Q4_K_M',
    description: 'FutureLab 默认推荐（Unsloth GGUF · 8K 上下文）· 约 6.6 GB',
    sizeLabel: '约 6.6 GB',
    estimatedBytes: Math.round(6.6 * 1024 * 1024 * 1024),
    recommended: true,
  },
  {
    id: 'ollama:qwen3.5:4b',
    name: 'Qwen3.5 4B',
    category: 'llm',
    categoryLabel: '文本大模型 (Ollama)',
    provider: 'ollama',
    ollamaModel: 'qwen3.5:4b',
    description: '更低的内存和时延（Ollama 官方权重）· 约 3.4 GB',
    sizeLabel: '约 3.4 GB',
    estimatedBytes: Math.round(3.4 * 1024 * 1024 * 1024),
    recommended: true,
  },
  {
    id: 'ollama:qwen3.5:2b',
    name: 'Qwen3.5 2B',
    category: 'llm',
    categoryLabel: '文本大模型 (Ollama)',
    provider: 'ollama',
    ollamaModel: 'qwen3.5:2b',
    description: '轻量选项 · 约 2.7 GB',
    sizeLabel: '约 2.7 GB',
    estimatedBytes: Math.round(2.7 * 1024 * 1024 * 1024),
    recommended: false,
  },
  {
    id: 'ollama:mimo-v2.6:9b-q4_K_M',
    name: 'MiMo-V2.6-Distill-Qwen-9B · Q4_K_M',
    category: 'llm',
    categoryLabel: '文本大模型 (Ollama)',
    provider: 'ollama',
    ollamaModel: 'mimo-v2.6:9b-q4_K_M',
    description: 'FutureLab 试用模型 · 约 6.6 GB',
    sizeLabel: '约 6.6 GB',
    estimatedBytes: Math.round(6.6 * 1024 * 1024 * 1024),
    recommended: false,
  },
  {
    id: 'ollama:razoring/bonsai-2.5:27b',
    name: 'Bonsai 2.5 27B',
    category: 'llm',
    categoryLabel: '文本大模型 (Ollama)',
    provider: 'ollama',
    ollamaModel: 'razoring/bonsai-2.5:27b',
    description: 'FutureLab 试用模型（Ollama 社区分发）· 约 8.3 GB',
    sizeLabel: '约 8.3 GB',
    estimatedBytes: Math.round(8.3 * 1024 * 1024 * 1024),
    recommended: false,
  },
  {
    id: 'ollama:qwen3.5:4b-mlx',
    name: 'Qwen3.5 4B MLX',
    category: 'llm',
    categoryLabel: '文本大模型 (Ollama)',
    provider: 'ollama',
    ollamaModel: 'qwen3.5:4b-mlx',
    description: 'Apple Silicon MLX 加速版 · 约 4.0 GB',
    sizeLabel: '约 4.0 GB',
    estimatedBytes: Math.round(4.0 * 1024 * 1024 * 1024),
    recommended: false,
  },

  // --- 本地语音与图片模型 (HTTP Range 断点续传) ---
  {
    id: 'minicpm-o-4.5-4bit',
    name: 'MiniCPM-o 4.5 (4-bit 量化版)',
    category: 'voice',
    categoryLabel: '本地语音模型',
    provider: 'hf-repo',
    repo: 'openbmb/MiniCPM-o-4_5-int4',
    localSubdir: 'minicpm-o-4.5-4bit',
    description: '端到端全双工实时语音 · 约 5.5 GB · 需 8GB+ 显存或 Apple Silicon 16GB+',
    sizeLabel: '约 5.5 GB',
    estimatedBytes: Math.round(5.5 * 1024 * 1024 * 1024),
    recommended: false,
  },
  {
    id: 'sd15-lcm',
    name: 'SD 1.5 + LCM 加速 (LCM Dreamshaper v7)',
    category: 'image',
    categoryLabel: '本地图片模型',
    provider: 'hf-repo',
    repo: 'SimianLuo/LCM_Dreamshaper_v7',
    localSubdir: 'sd15-lcm',
    description: '本地原型极速出图 · 4～6 步 · 约 3.4 GB',
    sizeLabel: '约 3.4 GB',
    estimatedBytes: Math.round(3.4 * 1024 * 1024 * 1024),
    recommended: false,
  },
  {
    id: 'kokoro-v1.1-zh',
    name: 'Kokoro v1.1-zh (开源神经中文语音)',
    category: 'voice',
    categoryLabel: '本地语音模型',
    provider: 'bundled',
    repo: 'hexgrad/Kokoro-82M-v1.1-zh',
    localSubdir: 'kokoro-v1.1-zh',
    description: '约 200 MB · 已随安装包内置检测',
    sizeLabel: '约 200 MB',
    estimatedBytes: 200 * 1024 * 1024,
    recommended: true,
  },
];

// Active / recent download tasks keyed by catalog item id
const tasks = new Map();

class PauseAbortError extends Error {
  constructor() {
    super('下载已暂停');
    this.name = 'PauseAbortError';
  }
}

function normalizeMirror(mirror) {
  const raw = String(mirror || DEFAULT_MIRROR).trim().replace(/\/+$/, '');
  if (ALLOWED_MIRRORS.has(raw)) return raw;
  return DEFAULT_MIRROR;
}

function findCatalogItem(id) {
  return CATALOG.find((item) => item.id === id) || null;
}

function getModelLocalDir(item) {
  if (!item.localSubdir) return '';
  return path.join(MODELS_DIR, item.localSubdir);
}

function findKokoroRuntime() {
  const candidates = [
    process.env.AIDT_SPEECH_RUNTIME,
    path.join(MODELS_DIR, 'kokoro-v1.1-zh'),
    path.resolve(__dirname, '..', 'speech-output'),
    path.resolve(__dirname, '..', '..', 'speech-output'),
    '/Applications/FutureLab.app/Contents/Resources/speech-output',
  ].filter(Boolean);

  for (const dir of candidates) {
    try {
      const bin = path.join(dir, 'futurelab-kokoro');
      if (fs.existsSync(bin) && fs.statSync(bin).isFile()) {
        return { dir, bin };
      }
      const completeMarker = path.join(dir, '.complete.json');
      if (fs.existsSync(completeMarker) && fs.statSync(completeMarker).isFile()) {
        return { dir, bin: null };
      }
    } catch {
      // continue
    }
  }
  return null;
}

function computePercent(downloadedBytes, totalBytes) {
  if (!totalBytes || totalBytes <= 0) return 0;
  return Math.min(100, Math.round((downloadedBytes / totalBytes) * 1000) / 10);
}

function safeJoinUnder(baseDir, relPath) {
  const normalized = path.posix.normalize(String(relPath || '').replace(/\\/g, '/'));
  if (!normalized || normalized.startsWith('/') || normalized.startsWith('..') || normalized.includes('/../')) {
    throw new Error(`非法文件路径: ${relPath}`);
  }
  const full = path.resolve(baseDir, normalized);
  const resolvedBase = path.resolve(baseDir);
  if (full !== resolvedBase && !full.startsWith(resolvedBase + path.sep)) {
    throw new Error(`路径越界: ${relPath}`);
  }
  return full;
}

function encodeRepoPath(relPath) {
  return String(relPath)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function hasPartFilesRecursive(dir) {
  if (!dir || !fs.existsSync(dir)) return false;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (hasPartFilesRecursive(full)) return true;
    } else if (entry.isFile() && entry.name.endsWith('.part')) {
      return true;
    }
  }
  return false;
}

function sumDirectoryBytes(dir) {
  if (!dir || !fs.existsSync(dir)) return 0;
  let total = 0;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    if (entry.name === '.manifest.json' || entry.name === '.complete.json') continue;
    const full = path.join(dir, entry.name);
    try {
      if (entry.isDirectory()) {
        total += sumDirectoryBytes(full);
      } else if (entry.isFile()) {
        total += fs.statSync(full).size;
      }
    } catch {
      // skip
    }
  }
  return total;
}

function inspectLocalHfModel(item) {
  const dir = getModelLocalDir(item);
  const manifestPath = path.join(dir, '.manifest.json');
  const completePath = path.join(dir, '.complete.json');

  let manifest = null;
  try {
    if (fs.existsSync(manifestPath)) {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    }
  } catch {
    manifest = null;
  }

  let completeInfo = null;
  try {
    if (fs.existsSync(completePath)) {
      completeInfo = JSON.parse(fs.readFileSync(completePath, 'utf8'));
    }
  } catch {
    completeInfo = null;
  }

  const hasPart = hasPartFilesRecursive(dir);

  if (manifest && Array.isArray(manifest.files) && manifest.files.length > 0) {
    let totalBytes = 0;
    let downloadedBytes = 0;
    let allComplete = true;

    for (const f of manifest.files) {
      const fSize = Number(f.size || 0);
      totalBytes += fSize;
      try {
        const target = safeJoinUnder(dir, f.path);
        const part = `${target}.part`;
        if (fs.existsSync(target) && fs.statSync(target).isFile()) {
          const actual = fs.statSync(target).size;
          downloadedBytes += fSize > 0 ? Math.min(actual, fSize) : actual;
          if (fSize > 0 && actual < fSize) allComplete = false;
        } else if (fs.existsSync(part) && fs.statSync(part).isFile()) {
          const actual = fs.statSync(part).size;
          downloadedBytes += fSize > 0 ? Math.min(actual, fSize) : actual;
          allComplete = false;
        } else {
          allComplete = false;
        }
      } catch {
        allComplete = false;
      }
    }

    const installed = Boolean(completeInfo && allComplete && !hasPart);
    return {
      installed,
      hasPart,
      downloadedBytes,
      totalBytes: totalBytes || item.estimatedBytes || 0,
      localPath: dir,
    };
  }

  if (completeInfo) {
    const diskBytes = sumDirectoryBytes(dir);
    return {
      installed: diskBytes > 0,
      hasPart,
      downloadedBytes: diskBytes,
      totalBytes: Number(completeInfo.totalBytes || diskBytes || item.estimatedBytes || 0),
      localPath: dir,
    };
  }

  const diskBytes = sumDirectoryBytes(dir);
  return {
    installed: false,
    hasPart,
    downloadedBytes: diskBytes,
    totalBytes: item.estimatedBytes || 0,
    localPath: dir,
  };
}

function serializeTaskState(task) {
  return {
    id: task.id,
    status: task.status,
    downloadedBytes: task.downloadedBytes,
    totalBytes: task.totalBytes,
    percent: task.percent,
    speedBps: task.speedBps,
    currentFile: task.currentFile,
    resumable: task.status === 'paused' || (task.status === 'error' && task.downloadedBytes > 0),
    error: task.error || '',
    mirror: task.mirror,
    updatedAt: task.updatedAt,
  };
}

/**
 * Low-level HTTP/HTTPS GET with redirect support (301/302/303/307/308) and AbortSignal.
 * Preserves Range header across redirects.
 */
function httpGetWithRedirects(targetUrl, { headers = {}, signal, timeoutMs = 60000 } = {}, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new PauseAbortError());
      return;
    }

    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch {
      reject(new Error(`无效的下载地址: ${targetUrl}`));
      return;
    }

    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: 'GET',
        headers: {
          'User-Agent': 'AIDT-ModelManager/1.0',
          ...headers,
        },
        timeout: timeoutMs,
      },
      (res) => {
        const status = res.statusCode || 0;
        const location = res.headers.location;
        if ([301, 302, 303, 307, 308].includes(status) && location) {
          res.resume();
          cleanup();
          if (redirectCount >= MAX_REDIRECTS) {
            reject(new Error('重定向次数过多'));
            return;
          }
          const nextUrl = new URL(location, parsed).toString();
          httpGetWithRedirects(nextUrl, { headers, signal, timeoutMs }, redirectCount + 1)
            .then(resolve, reject);
          return;
        }
        cleanup();
        resolve({ res, req, finalUrl: targetUrl });
      }
    );

    const onAbort = () => {
      req.destroy(new PauseAbortError());
    };

    const cleanup = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    req.on('timeout', () => {
      cleanup();
      req.destroy(new Error('网络请求超时'));
    });

    req.on('error', (err) => {
      cleanup();
      if (signal?.aborted || err instanceof PauseAbortError) {
        reject(new PauseAbortError());
      } else {
        reject(err);
      }
    });

    req.end();
  });
}

async function fetchJson(targetUrl, { signal, timeoutMs = 30000 } = {}) {
  const { res } = await httpGetWithRedirects(targetUrl, {
    headers: { Accept: 'application/json' },
    signal,
    timeoutMs,
  });

  return new Promise((resolve, reject) => {
    const chunks = [];
    const onAbort = () => {
      res.destroy();
      reject(new PauseAbortError());
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });

    res.on('data', (c) => chunks.push(c));
    res.on('end', () => {
      if (signal) signal.removeEventListener('abort', onAbort);
      const raw = Buffer.concat(chunks).toString('utf8');
      if (res.statusCode !== 200) {
        reject(new Error(`获取模型清单失败 (HTTP ${res.statusCode}): ${raw.slice(0, 200)}`));
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error(`解析模型清单 JSON 失败: ${err.message}`));
      }
    });
    res.on('error', (err) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      if (signal?.aborted) reject(new PauseAbortError());
      else reject(err);
    });
  });
}

/**
 * Filter HF repository file tree to keep essential model weights/configs
 * while skipping duplicate formats (e.g. .bin alongside .safetensors, flax/tf/ckpt).
 */
function filterRepoFiles(entries, item) {
  const allowedExts = new Set([
    '.safetensors',
    '.json',
    '.txt',
    '.bin',
    '.model',
    '.py',
    '.tiktoken',
    '.onnx',
    '.pth',
  ]);

  const rawFiles = entries
    .filter((e) => e && e.type === 'file' && typeof e.path === 'string')
    .filter((e) => {
      const base = path.posix.basename(e.path);
      if (base.startsWith('.')) return false;
      if (/^(flax_model|tf_model)/i.test(base)) return false;
      if (/\.(ckpt|msgpack|h5|ot|md|png|jpg|jpeg|webp|gif|pdf)$/i.test(base)) return false;
      const ext = path.posix.extname(base).toLowerCase();
      return allowedExts.has(ext);
    })
    .map((e) => ({
      path: e.path,
      size: Number(e.lfs?.size || e.size || 0),
    }));

  // Group directories that already contain .safetensors weights
  const dirsWithSafetensors = new Set();
  for (const f of rawFiles) {
    if (f.path.endsWith('.safetensors')) {
      dirsWithSafetensors.add(path.posix.dirname(f.path));
    }
  }

  return rawFiles.filter((f) => {
    const dir = path.posix.dirname(f.path);
    const base = path.posix.basename(f.path);
    // Skip duplicate PyTorch .bin weight files if .safetensors exists in the same folder
    if (
      dirsWithSafetensors.has(dir) &&
      /^(pytorch_model|diffusion_pytorch_model|model).*\.bin$/i.test(base)
    ) {
      return false;
    }
    // Skip onnx duplicates for non-kokoro repos when safetensors exists
    if (item.id !== 'kokoro-v1.1-zh' && dirsWithSafetensors.has(dir) && base.endsWith('.onnx')) {
      return false;
    }
    return true;
  });
}

/**
 * Download a single file with true HTTP Range resumable `.part` file support.
 */
async function downloadFileResumable({
  url,
  targetPath,
  expectedSize,
  signal,
  onProgress,
}) {
  const partPath = `${targetPath}.part`;
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });

  // Already completed?
  if (fs.existsSync(targetPath)) {
    const st = fs.statSync(targetPath);
    if (st.isFile() && (expectedSize <= 0 || st.size === expectedSize)) {
      return st.size;
    }
  }

  let existingPartSize = 0;
  if (fs.existsSync(partPath)) {
    const st = fs.statSync(partPath);
    if (st.isFile()) {
      if (expectedSize > 0 && st.size === expectedSize) {
        fs.renameSync(partPath, targetPath);
        return expectedSize;
      }
      if (expectedSize > 0 && st.size > expectedSize) {
        fs.unlinkSync(partPath);
        existingPartSize = 0;
      } else {
        existingPartSize = st.size;
      }
    }
  }

  const headers = {};
  if (existingPartSize > 0) {
    headers.Range = `bytes=${existingPartSize}-`;
  }

  const { res } = await httpGetWithRedirects(url, {
    headers,
    signal,
    timeoutMs: 60000,
  });

  const status = res.statusCode || 0;

  if (status === 416) {
    res.resume();
    if (expectedSize > 0 && existingPartSize === expectedSize && fs.existsSync(partPath)) {
      fs.renameSync(partPath, targetPath);
      return expectedSize;
    }
    // Corrupt/stale range: reset .part and retry once from byte 0
    if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
    return downloadFileResumable({ url, targetPath, expectedSize, signal, onProgress });
  }

  if (status !== 200 && status !== 206) {
    res.resume();
    throw new Error(`文件下载失败 (HTTP ${status}): ${path.basename(targetPath)}`);
  }

  const isPartial = status === 206 && existingPartSize > 0;
  const startOffset = isPartial ? existingPartSize : 0;
  const contentLength = Number(res.headers['content-length'] || 0);
  const targetTotalSize =
    expectedSize > 0
      ? expectedSize
      : contentLength > 0
      ? startOffset + contentLength
      : 0;

  const writeStream = fs.createWriteStream(partPath, {
    flags: isPartial ? 'a' : 'w',
  });

  let writtenForFile = startOffset;

  await new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err) => {
      if (settled) return;
      settled = true;
      if (signal) signal.removeEventListener('abort', onAbort);
      if (err) reject(err);
      else resolve();
    };

    const onAbort = () => {
      // Destroy network stream first, then flush & close .part file cleanly (preserving bytes on disk!)
      res.destroy();
      writeStream.end(() => {
        finish(new PauseAbortError());
      });
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    res.on('data', (chunk) => {
      if (settled) return;
      writtenForFile += chunk.length;
      if (!writeStream.write(chunk)) {
        res.pause();
        writeStream.once('drain', () => {
          if (!settled) res.resume();
        });
      }
      if (onProgress) onProgress(chunk.length, writtenForFile);
    });

    res.on('end', () => {
      if (settled) return;
      writeStream.end(() => {
        finish(null);
      });
    });

    res.on('error', (err) => {
      if (settled) return;
      writeStream.end(() => {
        if (signal?.aborted || err instanceof PauseAbortError) {
          finish(new PauseAbortError());
        } else {
          finish(err);
        }
      });
    });

    writeStream.on('error', (err) => {
      res.destroy();
      finish(err);
    });
  });

  // Verify completeness before renaming .part -> final file
  const finalPartStat = fs.statSync(partPath);
  if (targetTotalSize > 0 && finalPartStat.size < targetTotalSize) {
    throw new Error(
      `连接提前中断（已保存 ${finalPartStat.size}/${targetTotalSize} 字节，支持断点续传）`
    );
  }

  fs.renameSync(partPath, targetPath);
  return finalPartStat.size;
}

async function runHfRepoDownload(item, task) {
  const signal = task.controller.signal;
  const mirror = task.mirror;
  const modelDir = getModelLocalDir(item);
  fs.mkdirSync(modelDir, { recursive: true });

  const manifestPath = path.join(modelDir, '.manifest.json');
  const completePath = path.join(modelDir, '.complete.json');

  task.currentFile = '正在获取模型文件清单...';
  task.updatedAt = new Date().toISOString();

  let files = null;
  // Prefer cached manifest if present and non-empty; otherwise fetch from mirror API
  if (fs.existsSync(manifestPath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (Array.isArray(cached?.files) && cached.files.length > 0) {
        files = cached.files;
      }
    } catch {
      files = null;
    }
  }

  if (!files) {
    const treeUrl = `${mirror}/api/models/${item.repo}/tree/main?recursive=true`;
    const treeEntries = await fetchJson(treeUrl, { signal, timeoutMs: 30000 });
    if (!Array.isArray(treeEntries) || treeEntries.length === 0) {
      throw new Error(`未能在镜像站获取到 ${item.repo} 的文件列表`);
    }
    files = filterRepoFiles(treeEntries, item);
    if (files.length === 0) {
      throw new Error(`模型仓库 ${item.repo} 中未找到可下载的权重文件`);
    }
    fs.writeFileSync(
      manifestPath,
      JSON.stringify(
        {
          id: item.id,
          repo: item.repo,
          mirror,
          fetchedAt: new Date().toISOString(),
          files,
        },
        null,
        2
      ),
      'utf8'
    );
  }

  // Compute initial total & already-downloaded bytes from disk
  const totalBytes = files.reduce((acc, f) => acc + Number(f.size || 0), 0);
  let completedBaseBytes = 0;
  for (const f of files) {
    const target = safeJoinUnder(modelDir, f.path);
    const part = `${target}.part`;
    if (fs.existsSync(target) && fs.statSync(target).isFile()) {
      completedBaseBytes += fs.statSync(target).size;
    } else if (fs.existsSync(part) && fs.statSync(part).isFile()) {
      completedBaseBytes += fs.statSync(part).size;
    }
  }

  task.totalBytes = totalBytes || item.estimatedBytes || 0;
  task.downloadedBytes = completedBaseBytes;
  task.percent = computePercent(task.downloadedBytes, task.totalBytes);
  task.updatedAt = new Date().toISOString();

  let sampleTime = Date.now();
  let sampleBytes = 0;

  for (const f of files) {
    if (signal.aborted) throw new PauseAbortError();
    const targetPath = safeJoinUnder(modelDir, f.path);
    const expectedSize = Number(f.size || 0);

    // Skip already completed files
    if (fs.existsSync(targetPath)) {
      const st = fs.statSync(targetPath);
      if (st.isFile() && (expectedSize <= 0 || st.size === expectedSize)) {
        continue;
      }
    }

    task.currentFile = f.path;
    task.updatedAt = new Date().toISOString();

    const fileUrl = `${mirror}/${item.repo}/resolve/main/${encodeRepoPath(f.path)}`;

    await downloadFileResumable({
      url: fileUrl,
      targetPath,
      expectedSize,
      signal,
      onProgress: (deltaBytes) => {
        task.downloadedBytes += deltaBytes;
        task.percent = computePercent(task.downloadedBytes, task.totalBytes);
        sampleBytes += deltaBytes;
        const now = Date.now();
        const elapsed = now - sampleTime;
        if (elapsed >= 400) {
          task.speedBps = Math.round((sampleBytes * 1000) / elapsed);
          sampleTime = now;
          sampleBytes = 0;
          task.updatedAt = new Date(now).toISOString();
        }
      },
    });
  }

  // Write completion marker
  fs.writeFileSync(
    completePath,
    JSON.stringify(
      {
        id: item.id,
        repo: item.repo,
        completedAt: new Date().toISOString(),
        totalBytes: task.totalBytes,
        fileCount: files.length,
      },
      null,
      2
    ),
    'utf8'
  );

  task.status = 'completed';
  task.downloadedBytes = task.totalBytes || task.downloadedBytes;
  task.percent = 100;
  task.speedBps = 0;
  task.currentFile = '';
  task.error = '';
  task.updatedAt = new Date().toISOString();
}

/**
 * Pull an Ollama model via POST http://127.0.0.1:<port>/api/pull (stream: true).
 * Ollama natively persists partial layer blobs and resumes on next pull.
 */
async function runOllamaPull(item, task) {
  const signal = task.controller.signal;
  const port = Number(task.ollamaPort) || DEFAULT_OLLAMA_PORT;

  task.currentFile = '正在连接本地 Ollama 拉取清单...';
  task.updatedAt = new Date().toISOString();

  await new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new PauseAbortError());
      return;
    }

    const payload = Buffer.from(
      JSON.stringify({ name: item.ollamaModel, stream: true }),
      'utf8'
    );

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: '/api/pull',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': payload.length,
        },
      },
      (res) => {
        if (res.statusCode !== 200) {
          const errChunks = [];
          res.on('data', (c) => errChunks.push(c));
          res.on('end', () => {
            const msg = Buffer.concat(errChunks).toString('utf8').slice(0, 240);
            reject(new Error(`Ollama 拉取失败 (HTTP ${res.statusCode}): ${msg}`));
          });
          return;
        }

        const layerProgress = new Map();
        let buffer = '';
        let lastSampleTime = Date.now();
        let lastSampleTotal = 0;

        const onAbort = () => {
          res.destroy();
          req.destroy();
          reject(new PauseAbortError());
        };
        signal.addEventListener('abort', onAbort, { once: true });

        res.on('data', (chunk) => {
          buffer += chunk.toString('utf8');
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            let evt;
            try {
              evt = JSON.parse(trimmed);
            } catch {
              continue;
            }
            if (evt.error) {
              signal.removeEventListener('abort', onAbort);
              res.destroy();
              reject(new Error(`Ollama 错误: ${evt.error}`));
              return;
            }
            if (evt.status) {
              task.currentFile = evt.status;
            }
            if (evt.digest && typeof evt.total === 'number' && evt.total > 0) {
              layerProgress.set(evt.digest, {
                total: evt.total,
                completed: Number(evt.completed || 0),
              });
              let sumTotal = 0;
              let sumCompleted = 0;
              for (const lp of layerProgress.values()) {
                sumTotal += lp.total;
                sumCompleted += lp.completed;
              }
              task.totalBytes = Math.max(sumTotal, item.estimatedBytes || 0);
              task.downloadedBytes = sumCompleted;
              task.percent = computePercent(sumCompleted, sumTotal);

              const now = Date.now();
              const elapsed = now - lastSampleTime;
              if (elapsed >= 400) {
                const delta = Math.max(0, sumCompleted - lastSampleTotal);
                task.speedBps = Math.round((delta * 1000) / elapsed);
                lastSampleTime = now;
                lastSampleTotal = sumCompleted;
                task.updatedAt = new Date(now).toISOString();
              }
            }
          }
        });

        res.on('end', () => {
          signal.removeEventListener('abort', onAbort);
          if (signal.aborted) {
            reject(new PauseAbortError());
            return;
          }
          resolve();
        });

        res.on('error', (err) => {
          signal.removeEventListener('abort', onAbort);
          if (signal.aborted) reject(new PauseAbortError());
          else reject(err);
        });
      }
    );

    const onAbortBeforeRes = () => {
      req.destroy(new PauseAbortError());
    };
    signal.addEventListener('abort', onAbortBeforeRes, { once: true });

    req.on('error', (err) => {
      signal.removeEventListener('abort', onAbortBeforeRes);
      if (signal.aborted || err instanceof PauseAbortError) {
        reject(new PauseAbortError());
      } else {
        reject(new Error(`无法连接本地 Ollama (127.0.0.1:${port}): ${err.message}`));
      }
    });

    req.write(payload);
    req.end();
  });

  task.status = 'completed';
  task.downloadedBytes = task.totalBytes || item.estimatedBytes || task.downloadedBytes;
  task.percent = 100;
  task.speedBps = 0;
  task.currentFile = '';
  task.error = '';
  task.updatedAt = new Date().toISOString();
}

function ollamaDeleteRequest(port, modelName) {
  return new Promise((resolve, reject) => {
    const payload = Buffer.from(JSON.stringify({ name: modelName }), 'utf8');
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: Number(port) || DEFAULT_OLLAMA_PORT,
        path: '/api/delete',
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': payload.length,
        },
        timeout: 15000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          if (res.statusCode === 200 || res.statusCode === 404) {
            resolve({ statusCode: res.statusCode, raw });
            return;
          }
          reject(new Error(`Ollama 删除失败 (HTTP ${res.statusCode}): ${raw.slice(0, 200)}`));
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('Ollama 删除请求超时')));
    req.on('error', (err) => reject(new Error(`无法连接本地 Ollama: ${err.message}`)));
    req.write(payload);
    req.end();
  });
}

function matchOllamaInstalled(installedModels, ollamaModel) {
  const target = String(ollamaModel || '').toLowerCase();
  return installedModels.find((m) => {
    const name = String(m.name || '').toLowerCase();
    return name === target || name === `${target}:latest`;
  });
}

/**
 * Returns list of all catalog items enriched with live installation & download status.
 */
export async function getCatalogStatus(ollamaPort = DEFAULT_OLLAMA_PORT) {
  const port = Number(ollamaPort) || DEFAULT_OLLAMA_PORT;

  let ollamaModels = [];
  try {
    ollamaModels = await listLocalModels(port);
  } catch {
    ollamaModels = [];
  }

  return CATALOG.map((item) => {
    const task = tasks.get(item.id);

    if (item.provider === 'ollama') {
      const matched = matchOllamaInstalled(ollamaModels, item.ollamaModel);
      const installed = Boolean(matched);
      const isActive = task && task.status === 'downloading';

      const status = isActive
        ? 'downloading'
        : installed
        ? 'completed'
        : task?.status || 'idle';

      const totalBytes = isActive
        ? task.totalBytes || item.estimatedBytes
        : matched?.size || task?.totalBytes || item.estimatedBytes;

      const downloadedBytes = isActive
        ? task.downloadedBytes
        : installed
        ? totalBytes
        : task?.downloadedBytes || 0;

      const percent = isActive
        ? task.percent
        : installed
        ? 100
        : computePercent(downloadedBytes, totalBytes);

      return {
        ...item,
        installed,
        status,
        downloadedBytes,
        totalBytes,
        percent,
        speedBps: isActive ? task.speedBps : 0,
        currentFile: isActive ? task.currentFile : '',
        resumable: !installed && (task?.status === 'paused' || task?.status === 'error'),
        localPath: `ollama://${item.ollamaModel}`,
        error: status === 'error' ? task?.error || '' : '',
      };
    }

    if (item.provider === 'bundled') {
      const kokoro = findKokoroRuntime();
      if (kokoro && (!task || task.status !== 'downloading')) {
        return {
          ...item,
          installed: true,
          status: 'completed',
          downloadedBytes: item.estimatedBytes,
          totalBytes: item.estimatedBytes,
          percent: 100,
          speedBps: 0,
          currentFile: '',
          resumable: false,
          localPath: kokoro.dir,
          error: '',
        };
      }
    }

    // HF repo model (or non-bundled fallback for kokoro)
    const disk = inspectLocalHfModel(item);
    const isActive = task && task.status === 'downloading';

    const installed = !isActive && disk.installed;
    const status = isActive
      ? 'downloading'
      : installed
      ? 'completed'
      : task?.status === 'paused'
      ? 'paused'
      : task?.status === 'error'
      ? 'error'
      : disk.hasPart || disk.downloadedBytes > 0
      ? 'paused'
      : 'idle';

    const totalBytes = isActive
      ? task.totalBytes || disk.totalBytes
      : disk.totalBytes || task?.totalBytes || item.estimatedBytes;

    const downloadedBytes = isActive
      ? task.downloadedBytes
      : installed
      ? totalBytes
      : Math.max(disk.downloadedBytes, task?.downloadedBytes || 0);

    const percent = isActive
      ? task.percent
      : installed
      ? 100
      : computePercent(downloadedBytes, totalBytes);

    const resumable =
      !installed &&
      (disk.hasPart ||
        status === 'paused' ||
        (status === 'error' && downloadedBytes > 0) ||
        downloadedBytes > 0);

    return {
      ...item,
      installed,
      status,
      downloadedBytes,
      totalBytes,
      percent,
      speedBps: isActive ? task.speedBps : 0,
      currentFile: isActive ? task.currentFile : '',
      resumable,
      localPath: disk.localPath,
      error: status === 'error' ? task?.error || '' : '',
    };
  });
}

/**
 * Starts or resumes downloading a catalog model asynchronously in the background.
 * Immediately returns the current task state.
 */
export async function startModelDownload({
  id,
  ollamaPort = DEFAULT_OLLAMA_PORT,
  mirror = DEFAULT_MIRROR,
} = {}) {
  const item = findCatalogItem(id);
  if (!item) {
    throw new Error(`未找到模型配置: ${id}`);
  }

  // If bundled model is already detected on disk, mark completed immediately
  if (item.provider === 'bundled') {
    const kokoro = findKokoroRuntime();
    if (kokoro) {
      const doneTask = {
        id: item.id,
        status: 'completed',
        downloadedBytes: item.estimatedBytes,
        totalBytes: item.estimatedBytes,
        percent: 100,
        speedBps: 0,
        currentFile: '',
        error: '',
        mirror: normalizeMirror(mirror),
        ollamaPort: Number(ollamaPort) || DEFAULT_OLLAMA_PORT,
        controller: null,
        updatedAt: new Date().toISOString(),
      };
      tasks.set(item.id, doneTask);
      return serializeTaskState(doneTask);
    }
  }

  const existing = tasks.get(item.id);
  if (existing && existing.status === 'downloading') {
    return serializeTaskState(existing);
  }

  const controller = new AbortController();
  const normalizedMirror = normalizeMirror(mirror);
  const port = Number(ollamaPort) || DEFAULT_OLLAMA_PORT;

  // Seed initial progress from disk if resuming an HF model
  let initialDownloaded = existing?.downloadedBytes || 0;
  let initialTotal = existing?.totalBytes || item.estimatedBytes || 0;
  if (item.provider !== 'ollama') {
    const disk = inspectLocalHfModel(item);
    initialDownloaded = disk.downloadedBytes;
    initialTotal = disk.totalBytes || item.estimatedBytes || 0;
  }

  const task = {
    id: item.id,
    status: 'downloading',
    downloadedBytes: initialDownloaded,
    totalBytes: initialTotal,
    percent: computePercent(initialDownloaded, initialTotal),
    speedBps: 0,
    currentFile: item.provider === 'ollama' ? '正在连接 Ollama...' : '准备断点续传...',
    error: '',
    mirror: normalizedMirror,
    ollamaPort: port,
    controller,
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  tasks.set(item.id, task);

  // Fire-and-forget background download
  const runner =
    item.provider === 'ollama'
      ? runOllamaPull(item, task)
      : runHfRepoDownload(item, task);

  runner.catch((err) => {
    if (err instanceof PauseAbortError || controller.signal.aborted) {
      task.status = 'paused';
      task.speedBps = 0;
      task.error = '';
      task.updatedAt = new Date().toISOString();
      return;
    }
    task.status = 'error';
    task.speedBps = 0;
    task.error = err?.message || '模型下载失败';
    task.updatedAt = new Date().toISOString();
  });

  return serializeTaskState(task);
}

/**
 * Pauses an active download by aborting its stream cleanly while preserving `.part` files on disk.
 */
export async function pauseModelDownload(id) {
  const item = findCatalogItem(id);
  if (!item) {
    throw new Error(`未找到模型配置: ${id}`);
  }

  const task = tasks.get(item.id);
  if (!task) {
    return {
      id: item.id,
      status: 'paused',
      downloadedBytes: 0,
      totalBytes: item.estimatedBytes || 0,
      percent: 0,
      speedBps: 0,
      currentFile: '',
      resumable: false,
      error: '',
    };
  }

  if (task.status === 'downloading') {
    task.status = 'paused';
    task.speedBps = 0;
    task.error = '';
    task.updatedAt = new Date().toISOString();
    if (task.controller) {
      task.controller.abort();
    }
  }

  return serializeTaskState(task);
}

/**
 * Deletes a model: pauses active download if any, then removes local directory / .part files
 * or invokes Ollama DELETE /api/delete.
 */
export async function deleteModel(id, ollamaPort = DEFAULT_OLLAMA_PORT) {
  const item = findCatalogItem(id);
  if (!item) {
    throw new Error(`未找到模型配置: ${id}`);
  }

  const task = tasks.get(item.id);
  if (task && task.status === 'downloading' && task.controller) {
    task.controller.abort();
    // Give stream handles a brief moment to flush & close before unlinking
    await new Promise((r) => setTimeout(r, 150));
  }

  if (item.provider === 'ollama') {
    await ollamaDeleteRequest(ollamaPort, item.ollamaModel);
  } else {
    const dir = getModelLocalDir(item);
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  tasks.delete(item.id);
  return { id: item.id, deleted: true };
}
