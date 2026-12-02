import http from 'node:http';
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const DEFAULT_PORT = 11434;
const OLLAMA_PATHS = [
  '/Applications/Ollama.app/Contents/Resources/ollama',
  '/opt/homebrew/bin/ollama',
  '/usr/local/bin/ollama',
  '/usr/bin/ollama',
];

let managedChild = null;
let managedPort = null;

export function findOllamaBinary() {
  for (const p of OLLAMA_PATHS) {
    try {
      if (fs.statSync(p).isFile()) return p;
    } catch {
      // continue
    }
  }
  return null;
}

/**
 * Direct loopback HTTP request to local Ollama.
 * No proxies, no redirects, no remote/cloud fallback (mirrors FutureLab local_lab).
 */
export function ollamaRequest(port, path, body = null, timeoutMs = 180000) {
  return new Promise((resolve, reject) => {
    const payload = body ? Buffer.from(JSON.stringify(body), 'utf8') : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: Number(port) || DEFAULT_PORT,
        path,
        method: payload ? 'POST' : 'GET',
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': payload.length,
            }
          : {},
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          if (res.statusCode !== 200) {
            reject(new Error(`Ollama HTTP ${res.statusCode} (${path}): ${raw.slice(0, 200)}`));
            return;
          }
          try {
            resolve(JSON.parse(raw));
          } catch (err) {
            reject(new Error(`Ollama JSON parse failed: ${err.message}`));
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('本地模型响应超时'));
    });
    req.on('error', (err) => reject(err));
    if (payload) req.write(payload);
    req.end();
  });
}

export async function listLocalModels(port = DEFAULT_PORT) {
  const data = await ollamaRequest(port, '/api/tags', null, 5000);
  const models = Array.isArray(data?.models) ? data.models : [];
  return models
    .filter((item) => {
      if (!item?.name || !item?.size) return false;
      if (item.remote_host || item.remote_model) return false;
      if (/embed/i.test(item.name)) return false;
      return true;
    })
    .map((item) => ({
      name: item.name,
      size: item.size,
      digest: String(item.digest || '').slice(0, 12),
      modified_at: item.modified_at || '',
    }));
}

export async function checkEngine(port = DEFAULT_PORT, preferredModel = '') {
  try {
    const models = await listLocalModels(port);
    const activeModel =
      models.find((m) => m.name === preferredModel)?.name ||
      models.find((m) => m.name === 'qwen3.5:4b')?.name ||
      models.find((m) => m.name.startsWith('qwen3.5'))?.name ||
      models[0]?.name ||
      '';
    return {
      ok: true,
      port: Number(port),
      models,
      activeModel,
      message: activeModel
        ? `本地引擎就绪 · ${activeModel}`
        : '本地 Ollama 已连接，但未检测到对话模型权重',
    };
  } catch {
    return {
      ok: false,
      port: Number(port),
      models: [],
      activeModel: '',
      message: `未检测到 127.0.0.1:${port} 上的本地 Ollama 引擎`,
    };
  }
}

export async function startLocalEngine(port = DEFAULT_PORT) {
  const p = Number(port) || DEFAULT_PORT;
  const existing = await checkEngine(p);
  if (existing.ok) return existing;

  const bin = findOllamaBinary();
  if (!bin) {
    throw new Error('未在本机找到 Ollama 可执行文件，请先安装 Ollama。');
  }

  if (managedChild && !managedChild.killed && managedPort === p) {
    // wait briefly
  } else {
    if (managedChild && !managedChild.killed) {
      try {
        managedChild.kill();
      } catch {
        // ignore
      }
    }
    managedPort = p;
    managedChild = spawn(bin, ['serve'], {
      env: {
        ...process.env,
        OLLAMA_HOST: `127.0.0.1:${p}`,
        OLLAMA_NO_CLOUD: '1',
        OLLAMA_NOPRUNE: '1',
      },
      stdio: 'ignore',
      detached: false,
    });
  }

  for (let i = 0; i < 25; i++) {
    await new Promise((r) => setTimeout(r, 300));
    const status = await checkEngine(p);
    if (status.ok) return status;
  }
  throw new Error(`已启动本地 Ollama（端口 ${p}），但等待连接超时。`);
}

export async function generateText({
  model,
  port = DEFAULT_PORT,
  system,
  messages,
  format = null,
  temperature = 0.25,
  numPredict = 1200,
}) {
  const fullMessages = [];
  if (system) fullMessages.push({ role: 'system', content: system });
  for (const m of messages) fullMessages.push(m);

  const payload = {
    model,
    messages: fullMessages,
    think: false,
    stream: false,
    options: {
      temperature,
      num_ctx: 8192,
      num_predict: numPredict,
    },
  };
  if (format) payload.format = format;

  const res = await ollamaRequest(port, '/api/chat', payload, 180000);
  if (res?.error) {
    throw new Error(`Ollama 推理错误：${res.error}`);
  }
  const content = res?.message?.content ?? '';
  return String(content).trim();
}

export async function generateJSON(opts) {
  const raw = await generateText({ ...opts, format: opts.schema || 'json' });
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned);
}

process.on('exit', () => {
  if (managedChild && !managedChild.killed) {
    try {
      managedChild.kill();
    } catch {
      // ignore
    }
  }
});
