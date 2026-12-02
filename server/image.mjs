import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { generateText } from './ollama.mjs';

const DEFAULT_PORT = 8090;
const DEFAULT_STEPS = 6;
const DEFAULT_GUIDANCE_SCALE = 1.5;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const SERVER_SCRIPT = path.join(REPO_ROOT, 'image-engine', 'sd15_lcm_server.py');

let managedChild = null;
let managedPort = null;

const PROTOTYPE_PROFILES = {
  0: {
    label: 'UI 界面示意',
    width: 768,
    height: 512,
    stylePrefix:
      'clean modern UI dashboard wireframe mockup, flat vector design, minimal crisp layout, high readability, subtle soft shadows, light neutral background, clear visual hierarchy, product design presentation',
    negativePrompt:
      'blurry, lowres, messy clutter, distorted layout, photorealistic photo, dark muddy colors, watermark, signature',
    fallbackSubject:
      'interactive web and mobile application interface with clean cards, navigation bar, status indicators, and clear user workflow',
  },
  1: {
    label: '设施概念示意',
    width: 768,
    height: 512,
    stylePrefix:
      'industrial & architectural concept illustration, isometric cutaway view, bright studio lighting, clean diagram style, refined product design rendering, soft pastel accents, crisp linework',
    negativePrompt:
      'blurry, lowres, dark gloomy lighting, messy background, cluttered text, watermark, distorted perspective',
    fallbackSubject:
      'smart modular public space and physical service station with ergonomic user zones, intuitive spatial flow, and welcoming materials',
  },
  2: {
    label: '九宫格故事板',
    width: 768,
    height: 768,
    stylePrefix:
      '3x3 grid comic storyboard illustration, 9 square panels arranged evenly in 3 rows and 3 columns, warm animation illustration style, expressive characters, consistent color palette, visual storytelling, NO text, NO subtitles, NO speech bubbles',
    negativePrompt:
      'text, words, letters, captions, subtitles, speech bubbles, comic balloons, typography, numbers, watermark, signature, blurry, lowres, messy borders',
    fallbackSubject:
      'a user journey sequence across nine visual moments showing discovery, interaction, collaboration, and a happy outcome in daily life',
  },
};

function findPythonBinary() {
  const candidates = [
    process.env.AIDT_PYTHON,
    path.join(REPO_ROOT, 'image-engine', '.venv', 'bin', 'python3'),
    path.join(REPO_ROOT, 'image-engine', '.venv', 'bin', 'python'),
    path.join(REPO_ROOT, 'image-engine', '.venv', 'Scripts', 'python.exe'),
  ].filter(Boolean);

  for (const p of candidates) {
    try {
      if (fs.statSync(p).isFile()) return p;
    } catch {
      // continue
    }
  }
  return 'python3';
}

/**
 * Direct loopback HTTP request to local SD 1.5 + LCM image engine.
 * No proxies, no redirects, no remote/cloud fallback.
 */
function imageEngineRequest(port, reqPath, body = null, timeoutMs = 300000) {
  return new Promise((resolve, reject) => {
    const payload = body ? Buffer.from(JSON.stringify(body), 'utf8') : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: Number(port) || DEFAULT_PORT,
        path: reqPath,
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
            reject(
              new Error(`SD 1.5 + LCM HTTP ${res.statusCode} (${reqPath}): ${raw.slice(0, 240)}`)
            );
            return;
          }
          try {
            resolve(JSON.parse(raw));
          } catch (err) {
            reject(new Error(`SD 1.5 + LCM JSON parse failed: ${err.message}`));
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('本地生图引擎响应超时'));
    });
    req.on('error', (err) => reject(err));
    if (payload) req.write(payload);
    req.end();
  });
}

export async function checkImageEngine(port = DEFAULT_PORT) {
  const p = Number(port) || DEFAULT_PORT;
  try {
    const data = await imageEngineRequest(p, '/health', null, 3000);
    if (!data?.ok) {
      return {
        ok: false,
        port: p,
        model: data?.model || '',
        device: data?.device || '',
        message: `127.0.0.1:${p} 上的本地生图服务未就绪`,
      };
    }
    const model = String(data.model || 'SD 1.5 + LCM');
    const device = String(data.device || 'unknown');
    return {
      ok: true,
      port: p,
      model,
      device,
      message: `本地生图引擎就绪 · ${model} (${device})`,
    };
  } catch {
    return {
      ok: false,
      port: p,
      model: '',
      device: '',
      message: `未检测到 127.0.0.1:${p} 上的本地 SD 1.5 + LCM 生图引擎`,
    };
  }
}

export async function startImageEngine(port = DEFAULT_PORT) {
  const p = Number(port) || DEFAULT_PORT;
  const existing = await checkImageEngine(p);
  if (existing.ok) return existing;

  if (!fs.existsSync(SERVER_SCRIPT)) {
    throw new Error(`未找到本地生图脚本：${SERVER_SCRIPT}`);
  }

  let stderrTail = '';
  let exitCode = null;

  if (managedChild && !managedChild.killed && managedPort === p) {
    // reuse existing managed child and poll below
  } else {
    if (managedChild && !managedChild.killed) {
      try {
        managedChild.kill();
      } catch {
        // ignore
      }
    }
    const pyBin = findPythonBinary();
    managedPort = p;
    managedChild = spawn(
      pyBin,
      [SERVER_SCRIPT, '--host', '127.0.0.1', '--port', String(p)],
      {
        cwd: REPO_ROOT,
        env: { ...process.env },
        stdio: ['ignore', 'ignore', 'pipe'],
        detached: false,
      }
    );
    managedChild.stderr?.on('data', (chunk) => {
      stderrTail = (stderrTail + chunk.toString('utf8')).slice(-1000);
    });
    managedChild.on('exit', (code) => {
      exitCode = code;
      if (managedPort === p) {
        managedChild = null;
        managedPort = null;
      }
    });
  }

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 300));
    const status = await checkImageEngine(p);
    if (status.ok) return status;
    if (exitCode !== null) {
      const detail = stderrTail.trim() ? `：${stderrTail.trim().slice(-240)}` : '';
      throw new Error(`本地 SD 1.5 + LCM 服务启动失败（退出码 ${exitCode}）${detail}`);
    }
  }
  throw new Error(`已启动本地 SD 1.5 + LCM 生图服务（端口 ${p}），但等待连接超时。`);
}

function formatStoryboardPanels(panels) {
  if (!Array.isArray(panels) || panels.length === 0) return '';
  return panels
    .slice(0, 9)
    .map((item, idx) => {
      if (typeof item === 'string') return `${idx + 1}. ${item.trim()}`;
      if (item && typeof item === 'object') {
        const parts = [item.title, item.scene, item.action, item.caption, item.description, item.text]
          .filter((v) => typeof v === 'string' && v.trim())
          .map((v) => v.trim());
        return parts.length ? `${idx + 1}. ${parts.join(' - ')}` : '';
      }
      return '';
    })
    .filter(Boolean)
    .join('\n');
}

function buildFallbackPrompt(profile, { purpose, description, idea, storyboardPanels }) {
  const asciiTerms = [idea, purpose, description, formatStoryboardPanels(storyboardPanels)]
    .join(' ')
    .match(/[A-Za-z][A-Za-z0-9-]{2,}/g);
  const uniqueKeywords = asciiTerms
    ? [...new Set(asciiTerms.map((w) => w.toLowerCase()))].slice(0, 8).join(', ')
    : '';
  const subject = uniqueKeywords
    ? `${profile.fallbackSubject}, featuring ${uniqueKeywords}`
    : profile.fallbackSubject;
  return `${profile.stylePrefix}, ${subject}`;
}

async function buildEnglishPrompt({
  prototypeType,
  purpose,
  description,
  idea,
  storyboardPanels,
  engine,
}) {
  const profile = PROTOTYPE_PROFILES[prototypeType] || PROTOTYPE_PROFILES[0];
  const panelsText = formatStoryboardPanels(storyboardPanels);
  const briefParts = [
    idea ? `创意方案：${String(idea).trim()}` : '',
    purpose ? `原型目标：${String(purpose).trim()}` : '',
    description ? `原型说明：${String(description).trim()}` : '',
    panelsText ? `故事板分镜：\n${panelsText}` : '',
  ].filter(Boolean);

  if (!engine?.model || briefParts.length === 0) {
    return buildFallbackPrompt(profile, { purpose, description, idea, storyboardPanels });
  }

  const system = [
    'You are an expert Stable Diffusion 1.5 prompt engineer.',
    'Convert the Chinese design-thinking prototype brief into ONE concise, vivid English visual prompt (35 to 60 words).',
    `Target visual style (${profile.label}): ${profile.stylePrefix}.`,
    prototypeType === 2
      ? 'For 3x3 storyboard: depict concrete visual scenes and characters across 9 panels, strictly NO text, NO subtitles, NO speech bubbles, NO letters.'
      : 'Focus on concrete visual layout, forms, materials, colors, lighting, and composition.',
    'Output ONLY the English prompt string in plain text — no markdown, no quotes, no explanations, no Chinese characters.',
  ].join(' ');

  try {
    const raw = await generateText({
      model: engine.model,
      port: engine.port || 11434,
      system,
      messages: [{ role: 'user', content: briefParts.join('\n') }],
      temperature: 0.35,
      numPredict: 200,
    });
    const cleaned = String(raw || '')
      .replace(/^```[\w-]*\s*/i, '')
      .replace(/\s*```$/i, '')
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned && /[A-Za-z]{3,}/.test(cleaned)) {
      const hasCoreStyle =
        prototypeType === 2
          ? /3x3|9\s*(square\s*)?panels/i.test(cleaned)
          : prototypeType === 1
            ? /isometric|architectural|industrial/i.test(cleaned)
            : /ui|wireframe|dashboard|mockup/i.test(cleaned);
      return hasCoreStyle ? cleaned : `${profile.stylePrefix}, ${cleaned}`;
    }
  } catch {
    // Fall back gracefully if Ollama is offline or busy
  }

  return buildFallbackPrompt(profile, { purpose, description, idea, storyboardPanels });
}

export async function generatePrototypeImage({
  port = DEFAULT_PORT,
  prototypeType = 0,
  purpose = '',
  description = '',
  idea = '',
  storyboardPanels = [],
  steps = DEFAULT_STEPS,
  engine = null,
} = {}) {
  const typeKey = [0, 1, 2].includes(Number(prototypeType)) ? Number(prototypeType) : 0;
  const profile = PROTOTYPE_PROFILES[typeKey];
  const clampedSteps = Math.max(4, Math.min(8, Number(steps) || DEFAULT_STEPS));

  const englishPrompt = await buildEnglishPrompt({
    prototypeType: typeKey,
    purpose,
    description,
    idea,
    storyboardPanels,
    engine,
  });

  const res = await imageEngineRequest(
    port,
    '/api/generate',
    {
      prompt: englishPrompt,
      negative_prompt: profile.negativePrompt,
      width: profile.width,
      height: profile.height,
      steps: clampedSteps,
      guidance_scale: DEFAULT_GUIDANCE_SCALE,
    },
    300000
  );

  if (!res?.image_base64) {
    throw new Error('本地 SD 1.5 + LCM 引擎未返回有效图像数据');
  }

  const mimeType = res.mime_type || 'image/png';
  return {
    dataUrl: `data:${mimeType};base64,${res.image_base64}`,
    englishPrompt,
    elapsedMs: Number(res.elapsed_ms) || 0,
    model: String(res.model || 'SD 1.5 + LCM'),
  };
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
