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
    const hasSay = fs.existsSync('/usr/bin/say');
    return {
      ok: false,
      mode: hasSay ? 'fallback-local-speech' : 'browser-speech',
      port: p,
      model: MODEL_LABEL,
      duplex: false,
      message: `未检测到 127.0.0.1:${p} 的 MiniCPM-o 4.5 (4-bit) 服务，当前使用本机语音兜底模式`,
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

/**
 * Local macOS offline speech synthesis fallback using /usr/bin/say -> WAV base64.
 */
export function synthesizeLocalSpeechMac(text) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync('/usr/bin/say')) {
      reject(new Error('当前系统不支持本机 say 语音合成'));
      return;
    }
    const clean = String(text || '')
      .replace(/[#*`>_~]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 500);
    if (!clean) {
      resolve(null);
      return;
    }
    const tmpFile = path.join(os.tmpdir(), `aidt-tts-${Date.now()}-${Math.random().toString(16).slice(2)}.wav`);
    execFile(
      '/usr/bin/say',
      ['-v', 'Tingting', '-o', tmpFile, '--data-format=LEI16@22050', clean],
      { timeout: 25000 },
      (err) => {
        if (err) {
          // Fallback without explicit voice name if Tingting is not installed
          execFile(
            '/usr/bin/say',
            ['-o', tmpFile, '--data-format=LEI16@22050', clean],
            { timeout: 25000 },
            (err2) => {
              if (err2) {
                try {
                  fs.unlinkSync(tmpFile);
                } catch {}
                return reject(err2);
              }
              try {
                const buf = fs.readFileSync(tmpFile);
                fs.unlinkSync(tmpFile);
                resolve(buf.toString('base64'));
              } catch (e) {
                reject(e);
              }
            }
          );
          return;
        }
        try {
          const buf = fs.readFileSync(tmpFile);
          fs.unlinkSync(tmpFile);
          resolve(buf.toString('base64'));
        } catch (e) {
          reject(e);
        }
      }
    );
  });
}

process.on('exit', () => {
  if (voiceChild && !voiceChild.killed) {
    try {
      voiceChild.kill();
    } catch {}
  }
});
