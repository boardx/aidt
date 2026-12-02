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

function findKokoroRuntime() {
  const candidates = [
    process.env.AIDT_SPEECH_RUNTIME,
    path.resolve(__dirname, '..', 'speech-output'),
    path.resolve(__dirname, '..', '..', 'speech-output'),
    '/Applications/FutureLab.app/Contents/Resources/speech-output',
  ].filter(Boolean);
  for (const dir of candidates) {
    const bin = path.join(dir, 'futurelab-kokoro');
    try {
      if (fs.statSync(bin).isFile()) return { dir, bin };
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
    const kokoro = findKokoroRuntime();
    const hasSay = fs.existsSync('/usr/bin/say');
    return {
      ok: false,
      mode: kokoro ? 'kokoro-v1.1-zh' : hasSay ? 'fallback-local-speech' : 'browser-speech',
      port: p,
      model: kokoro ? 'Kokoro v1.1-zh (开源神经中文语音 · 音色 zf_001)' : MODEL_LABEL,
      duplex: false,
      kokoroReady: Boolean(kokoro),
      message: kokoro
        ? `开源神经语音 Kokoro v1.1-zh 已就绪（MiniCPM-o 4.5 全双工端口 ${p} 未启动）`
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

/**
 * Local open-source neural speech synthesis using Kokoro v1.1-zh (sherpa-onnx, Apache 2.0),
 * with automatic fallback to macOS /usr/bin/say if Kokoro runtime is unavailable.
 */
export function synthesizeLocalSpeechMac(text) {
  return new Promise((resolve, reject) => {
    const clean = String(text || '')
      .replace(/[#*`>_~]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 600);
    if (!clean) {
      resolve(null);
      return;
    }

    const tmpFile = path.join(os.tmpdir(), `aidt-tts-${Date.now()}-${Math.random().toString(16).slice(2)}.wav`);
    const kokoro = findKokoroRuntime();

    if (kokoro) {
      const child = spawn(kokoro.bin, [tmpFile, '1.0'], {
        cwd: kokoro.dir,
        stdio: ['pipe', 'ignore', 'pipe'],
      });
      let stderr = '';
      child.stderr.on('data', (d) => (stderr += d.toString()));
      child.on('error', () => fallbackSay());
      child.on('close', (code) => {
        if (code === 0 && fs.existsSync(tmpFile) && fs.statSync(tmpFile).size > 44) {
          try {
            const buf = fs.readFileSync(tmpFile);
            fs.unlinkSync(tmpFile);
            resolve(buf.toString('base64'));
            return;
          } catch {
            // fall through
          }
        }
        try {
          if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
        } catch {}
        fallbackSay();
      });
      child.stdin.write(clean, 'utf8');
      child.stdin.end();
      return;
    }

    fallbackSay();

    function fallbackSay() {
      if (!fs.existsSync('/usr/bin/say')) {
        reject(new Error('当前系统缺少 Kokoro 语音运行时与本机 say 语音合成'));
        return;
      }
      execFile(
        '/usr/bin/say',
        ['-v', 'Tingting', '-o', tmpFile, '--data-format=LEI16@22050', clean],
        { timeout: 25000 },
        (err) => {
          if (err) {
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
    }
  });
}

process.on('exit', () => {
  if (voiceChild && !voiceChild.killed) {
    try {
      voiceChild.kill();
    } catch {}
  }
});
