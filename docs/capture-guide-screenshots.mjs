#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT_DIR = path.resolve('docs/guide-assets');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PORT = 9335;
const userDataDir = `/tmp/aidt-cdp-v223-${Date.now()}`;
const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--remote-allow-origins=*',
  `--user-data-dir=${userDataDir}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--window-size=1440,900',
  '--hide-scrollbars',
  '--force-device-scale-factor=2',
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
chrome.stderr.on('data', (d) => {
  const s = d.toString();
  if (s.includes('ERROR')) process.stderr.write(s);
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error('Failed to connect to headless Chrome CDP');
}

async function run() {
  try {
    const wsUrl = await getWsUrl();
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => {
      ws.onopen = res;
      ws.onerror = rej;
    });

    let seq = 1;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    };
    const send = (method, params = {}) =>
      new Promise((res, rej) => {
        const id = seq++;
        pending.set(id, { res, rej });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 2,
      mobile: false,
    });

    const shot = async (name, waitMs = 800) => {
      await sleep(waitMs);
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      const file = path.join(OUT_DIR, name);
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(`Captured ${name} (${Math.round(Buffer.from(data, 'base64').length / 1024)} KB)`);
    };

    const click = async (sel, waitMs = 900) => {
      const res = await send('Runtime.evaluate', {
        expression: `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (el) { el.scrollIntoView({block:'center'}); el.click(); return true; } return false; })()`,
        returnByValue: true,
      });
      await sleep(waitMs);
      return res?.result?.value;
    };

    // 0. Live Download Page
    await send('Page.navigate', { url: 'https://workspacex.cn/zh/aidt/' });
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      const ready = await send('Runtime.evaluate', {
        expression: `document.readyState === 'complete' && document.body && document.body.innerText.includes('AIDT')`,
        returnByValue: true,
      });
      if (ready?.result?.value) break;
    }
    await shot('00-download.png', 1000);

    // Navigate to local v2.2.3 app
    await send('Page.navigate', { url: 'http://127.0.0.1:13456/' });
    await sleep(1500);
    await send('Runtime.evaluate', {
      expression: `localStorage.setItem('aidt_lang_v1', 'zh'); localStorage.setItem('aidt_onboarding_dismissed_v1', '1'); location.reload();`,
    });
    await sleep(2000);

    // 1. Lobby (v2.2.3 unified 7-step)
    await click('#btn-lobby', 1000);
    await shot('01-lobby.png');

    // 2. Models Center (bundled Ollama + SenseVoice + Qwen3.5 + SD1.5)
    await click('#btn-models', 1000);
    await shot('02-models.png');

    // 3. Learning Hub (Design Thinking Academy)
    await click('#btn-learn', 1200);
    await shot('08-academy.png');

    // 4. Enter a completed 7/7 workshop (R09 畅行城市组) -> 7-Step Overview
    await click('#btn-lobby', 900);
    await click('[data-enter-ws="ws-3b491a69"]', 1000);
    await send('Runtime.evaluate', { expression: 'window.scrollTo(0, 0);' });
    await shot('03-overview.png');

    // 5. Step 01 workspace (Voice Facilitator + Whiteboard OCR + Composer Multi-Image)
    await click('[data-step="0"]', 1000);
    await shot('04-step1.png');

    // 6. Step 05 Prototyping Studio -> Storyboard & Dynamic 3D Modeling
    await click('#btn-overview', 800);
    await click('[data-step="4"]', 1200);
    await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('.proto-studio-chips button'));
        const sb = btns.find(b => b.textContent && b.textContent.includes('Storyboard'));
        if (sb) sb.click();
      })()`,
    });
    await sleep(1400);
    await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector('.proto-studio') || document.querySelector('.proto-studio-chips');
        if (el) el.scrollIntoView({block:'center'});
      })()`,
    });
    await shot('05-step5-storyboard.png', 900);

    await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('.proto-studio-chips button'));
        const b3d = btns.find(b => b.textContent && b.textContent.includes('3D'));
        if (b3d) b3d.click();
      })()`,
    });
    // Wait for dynamic 3D options to finish loading
    for (let i = 0; i < 40; i++) {
      await sleep(1000);
      const loaded = await send('Runtime.evaluate', {
        expression: `!document.body.innerText.includes('正在根据当前工作坊场景') && document.querySelectorAll('.proto-studio-chips').length >= 2`,
        returnByValue: true,
      });
      if (loaded?.result?.value) break;
    }
    await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector('.proto-studio') || document.querySelector('.proto-studio-chips');
        if (el) el.scrollIntoView({block:'center'});
      })()`,
    });
    await shot('05b-step5-3d.png', 1000);

    // 7. Artifacts Review
    await click('#btn-review', 1000);
    await shot('06-review.png');

    // 8. Step 07 Illustrated Project Report
    await click('#btn-overview', 800);
    await click('[data-step="7"]', 1400);
    await shot('07-report.png', 1200);

    ws.close();
  } finally {
    chrome.kill('SIGKILL');
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
