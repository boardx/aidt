import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VOICE_SCRIPT = path.resolve(__dirname, '..', 'voice', 'minicpm_o_server.py');

const DEFAULT_VOICE_PORT = 8088;
const MODEL_LABEL = 'MiniCPM-o 4.5 (4-bit · ~5.5GB)';

function findQwenRuntime() {
  const candidates = [
    process.env.AIDT_SPEECH_RUNTIME,
    path.resolve(__dirname, '..', 'speech-output'),
    path.resolve(__dirname, '..', '..', 'speech-output'),
    '/Applications/FutureLab.app/Contents/Resources/speech-output',
  ].filter(Boolean);
  for (const dir of candidates) {
    const bin = path.join(dir, 'speech');
    try {
      if (fs.existsSync(path.join(dir, "model.gguf")) && fs.statSync(bin).isFile()) return { dir, bin };
    } catch {
      // continue
    }
  }
  return null;
}

let voiceChild = null;
let voicePort = null;

function voiceRequest(port, reqPath, body = null, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const payload = body ? Buffer.from(JSON.stringify(body), 'utf8') : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: Number(port) || DEFAULT_VOICE_PORT,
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
            reject(new Error(`MiniCPM-o HTTP ${res.statusCode}: ${raw.slice(0, 200)}`));
            return;
          }
          try {
            resolve(JSON.parse(raw));
          } catch (err) {
            reject(new Error(`MiniCPM-o JSON parse error: ${err.message}`));
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('MiniCPM-o 语音响应超时')));
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

export async function checkVoiceEngine(port = DEFAULT_VOICE_PORT) {
  const p = Number(port) || DEFAULT_VOICE_PORT;
  try {
    const info = await voiceRequest(p, '/health', null, 3000);
    return {
      ok: true,
      mode: 'minicpm-o-4.5-4bit',
      port: p,
      model: info.model || MODEL_LABEL,
      duplex: true,
      message: `全双工语音就绪 · ${info.model || MODEL_LABEL}`,
    };
  } catch {
    const qwen = findQwenRuntime();
    const hasSay = fs.existsSync('/usr/bin/say');
    return {
      ok: false,
      mode: qwen ? 'qwen3-tts-q5-k' : hasSay ? 'fallback-local-speech' : 'browser-speech',
      port: p,
      model: qwen ? 'Qwen3-TTS Q5_K (开源神经中文语音 · 音色 Dylan / Vivian)' : MODEL_LABEL,
      duplex: false,
      qwenReady: Boolean(qwen),
      message: qwen
        ? `开源神经语音 Qwen3-TTS Q5_K 已就绪（MiniCPM-o 4.5 全双工端口 ${p} 未启动）`
        : `未检测到 127.0.0.1:${p} 的 MiniCPM-o 4.5 (4-bit) 服务，当前使用本机语音兜底模式`,
    };
  }
}

export async function startMiniCpmVoiceEngine(port = DEFAULT_VOICE_PORT) {
  const p = Number(port) || DEFAULT_VOICE_PORT;
  const existing = await checkVoiceEngine(p);
  if (existing.ok) return existing;

  if (!fs.existsSync(VOICE_SCRIPT)) {
    throw new Error('缺少 voice/minicpm_o_server.py 启动脚本。');
  }

  if (voiceChild && !voiceChild.killed && voicePort !== p) {
    try {
      voiceChild.kill();
    } catch {
      // ignore
    }
    voiceChild = null;
  }

  if (!voiceChild || voiceChild.killed) {
    voicePort = p;
    voiceChild = spawn('python3', [VOICE_SCRIPT, '--host', '127.0.0.1', '--port', String(p)], {
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
      stdio: 'ignore',
    });
  }

  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 400));
    const st = await checkVoiceEngine(p);
    if (st.ok) return st;
  }

  throw new Error(
    `未能在端口 ${p} 连接到 MiniCPM-o 4.5 (4-bit) 服务。请先按 voice/README.md 安装本地依赖与 4-bit 权重（约 5.5GB），期间可继续使用本机语音兜底模式。`
  );
}

/**
 * Sends a student audio turn (base64 16kHz mono WAV) to local MiniCPM-o 4.5 (4-bit)
 * full-duplex server and returns { transcript, replyText, replyAudioBase64, mimeType }.
 */
export async function duplexTurnMiniCpm({
  port = DEFAULT_VOICE_PORT,
  audioBase64,
  systemPrompt,
  stepContext,
}) {
  return await voiceRequest(
    port,
    '/api/duplex',
    {
      audio_base64: audioBase64,
      system_prompt: systemPrompt,
      step_context: stepContext,
    },
    120000
  );
}

export async function synthesizeLocalSpeechMac(text, voice) {
  const runtime = findQwenRuntime();
  if (!runtime) throw new Error('缺少 Qwen Q5_K 播报运行时');
  const speaker = ['vivian', 'serena', 'uncle_fu', 'dylan', 'eric', 'ryan', 'aiden', 'ono_anna', 'sohee'].includes(voice) ? voice : 'dylan';
  const language = /[\u3400-\u9fff]/.test(text) ? 'zh' : 'en';
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'aidt-tts-'));
  const wav = path.join(dir, 'output.wav');
  try {
    await new Promise((resolve, reject) => execFile(runtime.bin, ['tts', path.join(runtime.dir, 'model.gguf'), '--language', language, '--voice', speaker, '--seed', '42', '-o', wav, '--', text], error => error ? reject(error) : resolve()));
    return await fs.promises.readFile(wav, 'base64');
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
}

process.on('exit', () => {
  if (voiceChild && !voiceChild.killed) {
    try {
      voiceChild.kill();
    } catch {}
  }
});
