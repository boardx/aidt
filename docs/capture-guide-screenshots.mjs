#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT_DIR = path.resolve('docs/guide-assets');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PORT = 9333;
const userDataDir = `/tmp/aidt-cdp-${Date.now()}`;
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
  for (let i = 0; i < 30; i++) {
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

    // Ensure Chinese UI for Chinese User Guide
    await send('Page.navigate', { url: 'http://127.0.0.1:13456/' });
    await sleep(1600);
    await send('Runtime.evaluate', {
      expression: `localStorage.setItem('aidt_lang_v1', 'zh'); localStorage.setItem('aidt_onboarding_dismissed_v1', '1'); location.reload();`,
    });
    await sleep(1800);

    const shot = async (name) => {
      await sleep(700);
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      const file = path.join(OUT_DIR, name);
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(`Captured ${name}`);
    };

    const click = async (sel) => {
      await send('Runtime.evaluate', {
        expression: `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (el) { el.scrollIntoView({block:'center'}); el.click(); return true; } return false; })()`,
      });
      await sleep(900);
    };

    // 1. Lobby
    await click('#btn-lobby');
    await shot('01-lobby.png');

    // 2. Models + SD Params (scroll to show both hardware & SD params)
    await click('#btn-models');
    await sleep(500);
    await shot('02-models.png');
    await send('Runtime.evaluate', {
      expression: `(() => { const el = document.querySelector('#models-sd-panel'); if (el) el.scrollIntoView({block:'center'}); })()`,
    });
    await shot('02b-sd-params.png');

    // 3. Enter a completed workshop -> Overview
    await click('#btn-lobby');
    await click('[data-enter-ws]');
    await sleep(600);
    await shot('03-overview.png');

    // 4. Step 01 workspace
    await click('[data-step="0"]');
    await sleep(600);
    await shot('04-step1.png');

    // 5. Step 05 SD Prototype Studio
    await click('#btn-overview');
    await click('[data-step="4"]');
    await sleep(700);
    await shot('05-step5-sd.png');

    // 6. Artifacts Review
    await click('#btn-review');
    await sleep(700);
    await shot('06-review.png');

    // 7. Step 07 Report
    await click('#btn-overview');
    await click('[data-step="7"]');
    await sleep(700);
    await shot('07-report.png');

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
