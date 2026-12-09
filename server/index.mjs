import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT_DIR,
  createEmptyWorkshop,
  deleteWorkshop,
  exportWorkshopOutputs,
  getOrCreateDefaultWorkshop,
  listWorkshops,
  loadWorkshop,
  saveWorkshop,
} from './store.mjs';
import { checkEngine, startLocalEngine } from './ollama.mjs';
import {
  checkVoiceEngine,
  duplexTurnMiniCpm,
  startMiniCpmVoiceEngine,
  synthesizeLocalSpeechMac,
} from './voice.mjs';
import {
  checkImageEngine,
  startImageEngine,
  generatePrototypeImage,
} from './image.mjs';
import {
  MODELS_DIR,
  getCatalogStatus,
  startModelDownload,
  pauseModelDownload,
  deleteModel,
} from './models.mjs';
import {
  STEP_ARTIFACT_INDEXES,
  extractInterviewQuotes,
  generatePersonaDetails,
  generateProjectReport,
  generateScamperQuestion,
  generateStoryboardPanels,
  invalidateDownstream,
  isUnlocked,
  processStepMessage,
  syncStepHandoff,
} from './workflow.mjs';
import { renderHtmlToPdfBuffer } from './pdf.mjs';

const PORT = Number(process.env.AIDT_PORT || 3456);
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
};

function sanitizePdfFilename(raw) {
  const base = path.basename(String(raw || '').trim());
  const cleaned = base
    .replace(/[/\\:*?"<>|\x00-\x1f]/g, '_')
    .replace(/^\.+/, '')
    .trim();
  if (!cleaned) return 'aidt-export.pdf';
  return /\.pdf$/i.test(cleaned) ? cleaned : `${cleaned}.pdf`;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error('请求体过大'));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('无效的 JSON 请求体'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(reqPath, res) {
  const clean = reqPath.split('?')[0];
  const rel = clean === '/' ? '/index.html' : clean;
  const safeRel = path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, '');

  const candidates = [path.join(DIST_DIR, safeRel), path.join(PUBLIC_DIR, safeRel)];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
      return true;
    }
  }

  // SPA fallback to dist/index.html
  const indexHtml = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtml)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(indexHtml).pipe(res);
    return true;
  }
  return false;
}

async function handleApi(req, res, url) {
  const method = req.method || 'GET';
  const p = url.pathname;

  // --- Engine endpoints (mirrors FutureLab local Ollama management) ---
  if (method === 'GET' && p === '/api/engine/status') {
    const port = Number(url.searchParams.get('port') || 11434);
    const model = url.searchParams.get('model') || '';
    const status = await checkEngine(port, model);
    return sendJson(res, 200, status);
  }

  if (method === 'POST' && p === '/api/engine/start') {
    const body = await readBody(req);
    const port = Number(body.port || 11434);
    const status = await startLocalEngine(port);
    return sendJson(res, 200, status);
  }

  // --- Voice Engine endpoints (MiniCPM-o 4.5 4-bit full-duplex + local macOS say TTS) ---
  if (method === 'GET' && p === '/api/voice/status') {
    const port = Number(url.searchParams.get('port') || 8088);
    const status = await checkVoiceEngine(port);
    return sendJson(res, 200, status);
  }

  if (method === 'POST' && p === '/api/voice/start') {
    const body = await readBody(req);
    const port = Number(body.port || 8088);
    const status = await startMiniCpmVoiceEngine(port);
    return sendJson(res, 200, status);
  }

  if (method === 'POST' && p === '/api/voice/tts') {
    const body = await readBody(req);
    const text = String(body.text || '').trim();
    if (!text) return sendJson(res, 400, { error: '缺少朗读文本' });
    const audioBase64 = await synthesizeLocalSpeechMac(text, body.voice);
    return sendJson(res, 200, { audioBase64, mimeType: 'audio/wav' });
  }

  // --- Image Engine endpoints (Local SD 1.5 + LCM) ---
  if (method === 'GET' && p === '/api/image/status') {
    const port = Number(url.searchParams.get('port') || 8090);
    const status = await checkImageEngine(port);
    return sendJson(res, 200, status);
  }

  if (method === 'POST' && p === '/api/image/start') {
    const body = await readBody(req);
    const port = Number(body.port || 8090);
    const status = await startImageEngine(port);
    return sendJson(res, 200, status);
  }

  // --- Local Model Manager endpoints (Ollama pull + HTTP Range resumable downloads) ---
  if (method === 'GET' && p === '/api/models/catalog') {
    const port = Number(url.searchParams.get('port') || 11434);
    const models = await getCatalogStatus(port);
    return sendJson(res, 200, { ok: true, models, modelsDir: MODELS_DIR });
  }

  if (method === 'POST' && p === '/api/models/download') {
    const body = await readBody(req);
    const id = String(body.id || '').trim();
    if (!id) return sendJson(res, 400, { error: '缺少模型 id' });
    const ollamaPort = Number(body.port || body.ollamaPort || 11434);
    const mirror = typeof body.mirror === 'string' && body.mirror.trim() ? body.mirror.trim() : undefined;
    const task = await startModelDownload({ id, ollamaPort, mirror });
    return sendJson(res, 200, { ok: true, task });
  }

  if (method === 'POST' && p === '/api/models/pause') {
    const body = await readBody(req);
    const id = String(body.id || '').trim();
    if (!id) return sendJson(res, 400, { error: '缺少模型 id' });
    const task = await pauseModelDownload(id);
    return sendJson(res, 200, { ok: true, task });
  }

  if (method === 'POST' && p === '/api/models/delete') {
    const body = await readBody(req);
    const id = String(body.id || '').trim();
    if (!id) return sendJson(res, 400, { error: '缺少模型 id' });
    const ollamaPort = Number(body.port || body.ollamaPort || 11434);
    const result = await deleteModel(id, ollamaPort);
    return sendJson(res, 200, { ok: true, ...result });
  }

  // --- PDF Export ---
  if (method === 'POST' && p === '/api/export/pdf') {
    const body = await readBody(req, 25 * 1024 * 1024);
    const html = typeof body.html === 'string' ? body.html : '';
    if (!html.trim()) {
      return sendJson(res, 400, { error: '缺少待导出的 HTML 内容' });
    }

    const pdfBuffer = await renderHtmlToPdfBuffer({
      html,
      format: body.format || 'a4-landscape',
      baseUrl: `http://127.0.0.1:${PORT}/`,
    });

    const safeFilename = sanitizePdfFilename(body.filename);

    const safeWorkshopId = String(body.workshopId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (safeWorkshopId) {
      const outputBase = process.env.AIDT_OUTPUT_DIR
        ? path.resolve(process.env.AIDT_OUTPUT_DIR)
        : path.join(ROOT_DIR, 'output');
      const outDir = path.join(outputBase, safeWorkshopId);
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, safeFilename), pdfBuffer);
    }

    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="aidt-export.pdf"; filename*=UTF-8''${encodeURIComponent(safeFilename)}`,
      'Content-Length': pdfBuffer.length,
      'Cache-Control': 'no-store',
    });
    res.end(pdfBuffer);
    return;
  }

  // --- Workshop list / create / load / delete ---
  if (method === 'GET' && p === '/api/workshops') {
    const list = listWorkshops();
    const active = getOrCreateDefaultWorkshop();
    return sendJson(res, 200, { workshops: listWorkshops(), active });
  }

  if (method === 'POST' && p === '/api/workshops') {
    const body = await readBody(req);
    const teamName = String(body.teamName || '').trim();
    const members = String(body.members || '').trim();
    const title =
      String(body.title || '').trim() ||
      (teamName ? `${teamName} · 设计思维工作坊` : `设计思维工作坊 · 第 ${listWorkshops().length + 1} 轮`);
    const ws = createEmptyWorkshop(title, teamName, members);
    if (body.engine?.port) ws.engine.port = Number(body.engine.port);
    if (body.engine?.model) ws.engine.model = String(body.engine.model);
    saveWorkshop(ws);
    return sendJson(res, 200, { workshop: ws, workshops: listWorkshops() });
  }

  const wsMatch = p.match(/^\/api\/workshops\/([a-zA-Z0-9_-]+)(?:\/(.*))?$/);
  if (!wsMatch) {
    return sendJson(res, 404, { error: '未找到接口' });
  }

  const wsId = wsMatch[1];
  const sub = wsMatch[2] || '';
  const ws = loadWorkshop(wsId);
  if (!ws) {
    return sendJson(res, 404, { error: '未找到对应的工作坊' });
  }

  if (method === 'GET' && sub === '') {
    return sendJson(res, 200, { workshop: ws });
  }

  if (method === 'DELETE' && sub === '') {
    deleteWorkshop(wsId);
    const active = getOrCreateDefaultWorkshop();
    return sendJson(res, 200, { active, workshops: listWorkshops() });
  }

  if (method === 'PATCH' && sub === '') {
    const body = await readBody(req);
    if (typeof body.title === 'string' && body.title.trim()) {
      ws.title = body.title.trim();
    }
    if (typeof body.teamName === 'string') {
      ws.teamName = body.teamName.trim();
    }
    if (typeof body.members === 'string') {
      ws.members = body.members.trim();
    }
    if (body.engine) {
      if (body.engine.port) ws.engine.port = Number(body.engine.port);
      if (typeof body.engine.model === 'string') ws.engine.model = body.engine.model;
    }
    saveWorkshop(ws);
    return sendJson(res, 200, { workshop: ws, workshops: listWorkshops() });
  }

  // Unified entry check + handoff when opening a step
  const stepEnterMatch = sub.match(/^steps\/(\d+)\/enter$/);
  if (method === 'POST' && stepEnterMatch) {
    const idx = Number(stepEnterMatch[1]);
    if (!isUnlocked(ws, idx)) {
      return sendJson(res, 403, { error: '前序步骤尚未确认，当前步骤已锁定。', unlocked: false });
    }
    syncStepHandoff(ws, idx);
    saveWorkshop(ws);
    return sendJson(res, 200, { workshop: ws, unlocked: true });
  }

  // Send message to step Skill (Graph 2 + Local Ollama)
  const stepMsgMatch = sub.match(/^steps\/(\d+)\/message$/);
  if (method === 'POST' && stepMsgMatch) {
    const idx = Number(stepMsgMatch[1]);
    const body = await readBody(req);
    const engine = body.engine || ws.engine;
    const result = await processStepMessage(ws, idx, body.message, engine);
    if (result.error) return sendJson(res, 400, { error: result.error });
    saveWorkshop(ws);
    return sendJson(res, 200, { workshop: ws, ...result });
  }

  // Full-duplex audio turn via local MiniCPM-o 4.5 (4-bit)
  const stepVoiceMatch = sub.match(/^steps\/(\d+)\/voice-duplex$/);
  if (method === 'POST' && stepVoiceMatch) {
    const idx = Number(stepVoiceMatch[1]);
    if (!isUnlocked(ws, idx)) {
      return sendJson(res, 403, { error: '前序步骤尚未确认，无法操作当前步骤。' });
    }
    const body = await readBody(req, 25 * 1024 * 1024);
    const voicePort = Number(body.voicePort || 8088);
    const st = ws.steps[idx];
    const stepNames = [
      '01 理解与提出问题',
      '02 共情用户',
      '03 综合与定义',
      '04 创意发散',
      '05 制作原型',
      '06 测试与迭代',
    ];
    const stepContext =
      `当前步骤：${stepNames[idx] || ''}\n` +
      `已收集字段：${JSON.stringify(st.fields || {})}\n` +
      `请作为线下工作坊现场引导师，结合桌面便利贴与白板活动，用自然简短的口语回应学生并引导下一项任务。`;

    const duplex = await duplexTurnMiniCpm({
      port: voicePort,
      audioBase64: String(body.audioBase64 || ''),
      systemPrompt:
        '你是中国传媒大学设计思维学院 AIDT 工作坊的现场语音引导师。小组围坐在摆满便利贴和大白板的桌旁，请用亲切、清晰、简短的中文口语引导他们一步步完成任务。',
      stepContext,
    });

    const userText = duplex.transcript || '（现场语音发言）';
    const replyText = duplex.replyText || '已收到小组发言，请继续讨论并把关键点贴到白板上。';
    st.notes.push({
      value: `🎙️ ${userText}`,
      reply: replyText,
      aiPowered: true,
      timestamp: new Date().toISOString(),
    });
    saveWorkshop(ws);
    return sendJson(res, 200, {
      workshop: ws,
      transcript: userText,
      reply: replyText,
      replyAudioBase64: duplex.replyAudioBase64 || '',
      mimeType: duplex.mimeType || 'audio/wav',
      model: duplex.model || 'MiniCPM-o 4.5 (4-bit)',
    });
  }

  // Step 05 prototype image generation via local SD 1.5 + LCM
  if (method === 'POST' && sub === 'steps/4/generate-image') {
    if (!isUnlocked(ws, 4)) {
      return sendJson(res, 403, { error: '前序步骤尚未确认，无法操作当前步骤。' });
    }
    const body = await readBody(req);
    const st = ws.steps[4];
    const prototypeType = Number(body.prototypeType ?? st.prototypeImage ?? 0);
    const imgRes = await generatePrototypeImage({
      port: Number(body.imagePort || 8090),
      prototypeType,
      purpose: st.fields['原型用途'] || '',
      description: st.fields['展示图说明'] || '',
      idea: ws.steps[3]?.fields['一句话点子'] || '',
      storyboardPanels: st.storyboardPanels || [],
      steps: Number(body.steps || 6),
      engine: body.engine || ws.engine,
    });

    st.prototypeImage = prototypeType;
    st.customPrototypeImage = imgRes.dataUrl;
    st.generatedPrompt = imgRes.englishPrompt;

    const elapsedSec = imgRes.elapsedMs ? `${(imgRes.elapsedMs / 1000).toFixed(1)}s` : '';
    const typeLabels = ['产品原型', '信息图', '故事板'];
    const typeLabel = typeLabels[prototypeType] || '原型展示图';
    st.notes.push({
      value: `本地生图 · ${typeLabel}`,
      reply: `本地 SD 1.5 + LCM 已生成${typeLabel}${elapsedSec ? `（耗时 ${elapsedSec}）` : ''}，已更新到右侧原型展示图。`,
      aiPowered: true,
      timestamp: new Date().toISOString(),
    });

    saveWorkshop(ws);
    return sendJson(res, 200, {
      workshop: ws,
      dataUrl: imgRes.dataUrl,
      englishPrompt: imgRes.englishPrompt,
      elapsedMs: imgRes.elapsedMs,
      model: imgRes.model,
    });
  }

  // Step-specific AI actions (persona focus, scamper question, storyboard script, confirm, etc.)
  const stepActionMatch = sub.match(/^steps\/(\d+)\/action$/);
  if (method === 'POST' && stepActionMatch) {
    const idx = Number(stepActionMatch[1]);
    if (!isUnlocked(ws, idx)) {
      return sendJson(res, 403, { error: '前序步骤尚未确认，无法操作当前步骤。' });
    }
    const body = await readBody(req);
    const st = ws.steps[idx];
    const engine = body.engine || ws.engine;
    const action = body.action;

    if (action === 'choose_topic' && idx === 0) {
      const i = Number(body.index);
      if (!st.candidates?.[i]) return sendJson(res, 400, { error: '候选命题不存在' });
      const wasConfirmed = st.confirmed;
      st.chosen = st.candidates[i];
      st.fields['本轮命题'] = st.chosen;
      st.ready = true;
      st.confirmed = true;
      st.needsReview = false;
      if (wasConfirmed) invalidateDownstream(ws, 0);
      st.notes.push({
        value: `选用命题 ${i + 1}`,
        reply: '已确认本轮命题，右侧已生成问题方向卡（1-1），并解锁第 02 步「共情用户」。',
        aiPowered: false,
        timestamp: new Date().toISOString(),
      });
    } else if (action === 'confirm_guide' && idx === 1) {
      if (!st.guideDraft) return sendJson(res, 400, { error: '尚未生成访谈提纲草稿' });
      Object.assign(st.fields, st.guideDraft);
      st.ready = true;
      st.notes.push({
        value: `确认访谈提纲 V${st.guideVersion || 1}`,
        reply: '右侧已生成访谈提纲（2-1），可导出打印后开展访谈。访谈结束后请回来提交「一句原话」和「当时情境」。',
        aiPowered: false,
        timestamp: new Date().toISOString(),
      });
    } else if (action === 'submit_interview_recording' && idx === 1) {
      const transcript = String(body.transcript || '').trim();
      if (!transcript) return sendJson(res, 400, { error: '请先输入或录制访谈录音内容' });
      st.interviewTranscript = transcript;
      const gen = await extractInterviewQuotes(
        st.interviewTranscript,
        ws.steps[0]?.chosen || '',
        st.fields['访谈对象'] || '',
        engine
      );
      st.interviewQuotes = gen.quotes;
      st.notes.push({
        value: '提交访谈录音记录',
        reply:
          (gen.aiPowered
            ? `本地模型已从访谈录音中提炼出 ${gen.quotes.length} 条受访者原话候选。`
            : `已从访谈录音中整理出 ${gen.quotes.length} 条受访者原话候选。`) +
          '请点选最能体现洞察的一句原话，并补充当时情境描述。',
        aiPowered: gen.aiPowered,
        timestamp: new Date().toISOString(),
      });
    } else if (action === 'select_interview_quote' && idx === 1) {
      const quote = String(body.quote || '').trim();
      if (!quote) return sendJson(res, 400, { error: '请选择一句受访者原话' });
      st.fields['一句原话'] = quote;
      st.canConfirm = Boolean(st.fields['一句原话'] && st.fields['当时情境']);
      st.notes.push({
        value: `选定受访者原话：「${quote}」`,
        reply: st.canConfirm
          ? '已选定受访者原话，人物发现卡（2-2）要素已齐备，核对后可确认本步。'
          : '已选定受访者原话，请继续补充「当时情境」与观察到的行为描述。',
        aiPowered: false,
        timestamp: new Date().toISOString(),
      });
    } else if (action === 'submit_discovery_description' && idx === 1) {
      if (body.scene !== undefined) {
        const scene = String(body.scene || '').trim();
        if (scene) st.fields['当时情境'] = scene;
      }
      if (body.behavior !== undefined) {
        const behavior = String(body.behavior || '').trim();
        if (behavior) st.fields['观察到的行为'] = behavior;
      }
      st.canConfirm = Boolean(st.fields['一句原话'] && st.fields['当时情境']);
      st.notes.push({
        value: '更新人物发现卡情境与行为描述',
        reply: st.canConfirm
          ? '已将当时情境与观察描述更新至人物发现卡（2-2），资料齐备，核对后可确认本步。'
          : '已将情境与行为描述更新至人物发现卡（2-2），请继续选定「一句原话」。',
        aiPowered: false,
        timestamp: new Date().toISOString(),
      });
    } else if (action === 'upload_discovery_photo' && idx === 1) {
      st.discoveryPhoto = String(body.dataUrl || '');
    } else if (action === 'choose_persona_focus' && idx === 2) {
      const focus = String(body.focus || '').trim();
      st.personaChosen = focus;
      const gen = await generatePersonaDetails(ws, focus, engine);
      st.personaDetails = gen.details;
      st.notes.push({
        value: `确认画像侧重点 · ${focus}`,
        reply:
          (gen.aiPowered ? '本地模型已结合访谈证据填充 A1 横版用户画像卡（3-1）。' : '已生成用户画像卡（3-1）。') +
          '请继续核对目标用户、场景、阻碍与期望结果，然后发送「HMW 原稿：……」。',
        aiPowered: gen.aiPowered,
        timestamp: new Date().toISOString(),
      });
    } else if (action === 'choose_hmw' && idx === 2) {
      st.hmwChoice = String(body.text || '').trim();
    } else if (action === 'ideas_phase' && idx === 3) {
      st.ideas.phase = String(body.phase || 'start');
    } else if (action === 'ideas_seed' && idx === 3) {
      st.ideas.seed = String(body.seed || '').trim();
      st.ideas.phase = 'scamper';
      const hmw = ws.steps[2]?.hmwChoice || '';
      const gen = await generateScamperQuestion(st.ideas.seed, st.ideas.method, hmw, engine);
      st.ideas.scamperQuestion = gen.question;
    } else if (action === 'ideas_scamper_method' && idx === 3) {
      st.ideas.method = String(body.method || 'S · 替换');
      const hmw = ws.steps[2]?.hmwChoice || '';
      const gen = await generateScamperQuestion(st.ideas.seed, st.ideas.method, hmw, engine);
      st.ideas.scamperQuestion = gen.question;
    } else if (action === 'ideas_vote' && idx === 3) {
      const text = String(body.text || '');
      st.ideas.votes[text] = (st.ideas.votes[text] || 0) + 1;
    } else if (action === 'ideas_select_winner' && idx === 3) {
      st.fields['一句话点子'] = String(body.text || '').trim();
      st.ideas.phase = 'usage';
    } else if (action === 'select_prototype_type' && idx === 4) {
      const typeIndex = Number(body.typeIndex);
      st.prototypeImage = typeIndex;
      st.storyApproved = false;
      if (typeIndex === 2) {
        const gen = await generateStoryboardPanels(ws, engine);
        st.storyboardPanels = gen.panels;
      }
    } else if (action === 'upload_prototype_image' && idx === 4) {
      st.customPrototypeImage = String(body.dataUrl || '');
    } else if (action === 'approve_storyboard' && idx === 4) {
      st.storyApproved = true;
    } else if (action === 'confirm_test_materials' && idx === 5) {
      if (!st.fields['测试目标']) return sendJson(res, 400, { error: '请先确认测试目标' });
      st.ready = true;
      st.notes.push({
        value: '确认并导出测试材料',
        reply: '右侧已生成测试问题清单（6-1）与空白四格反馈表（6-2）。完成现场测试后，请提交「现场反馈」与「本轮改进」。',
        aiPowered: false,
        timestamp: new Date().toISOString(),
      });
    } else if (action === 'confirm_step') {
      st.ready = true;
      st.confirmed = true;
      st.needsReview = false;
      if (Array.isArray(body.artifacts)) {
        for (const item of body.artifacts) {
          if (typeof item.index === 'number' && typeof item.html === 'string') {
            ws.artifacts.drafts[item.index] = item.html;
            ws.artifacts.saved[item.index] = item.html;
          }
        }
      }
    } else if (action === 'sync_artifacts') {
      if (Array.isArray(body.artifacts)) {
        for (const item of body.artifacts) {
          if (typeof item.index === 'number' && typeof item.html === 'string') {
            ws.artifacts.drafts[item.index] = item.html;
            ws.artifacts.saved[item.index] = item.html;
          }
        }
      }
    } else {
      return sendJson(res, 400, { error: `不支持的操作：${action}` });
    }

    saveWorkshop(ws);
    exportWorkshopOutputs(ws);
    return sendJson(res, 200, { workshop: ws });
  }

  // Save inline-edited artifact card -> triggers Graph 1 upstream invalidation rule!
  const artMatch = sub.match(/^artifacts\/(\d+)$/);
  if (method === 'PUT' && artMatch) {
    const cardIdx = Number(artMatch[1]);
    const body = await readBody(req);
    const html = String(body.html || '');
    ws.artifacts.drafts[cardIdx] = html;
    ws.artifacts.saved[cardIdx] = html;
    const ownerStep = STEP_ARTIFACT_INDEXES.findIndex((list) => list.includes(cardIdx));
    if (ownerStep >= 0) {
      ws.steps[ownerStep].confirmed = false;
      invalidateDownstream(ws, ownerStep);
    }
    saveWorkshop(ws);
    return sendJson(res, 200, { workshop: ws, ownerStep });
  }

  // --- Step 07: Project Report ---
  if (method === 'POST' && sub === 'report/fact') {
    if (!isUnlocked(ws, 7)) return sendJson(res, 403, { error: '请先确认前六步。' });
    const body = await readBody(req);
    ws.report.facts[String(body.id)] = String(body.value || '待补');
    saveWorkshop(ws);
    return sendJson(res, 200, { workshop: ws });
  }

  if (method === 'POST' && sub === 'report/generate') {
    if (!isUnlocked(ws, 7)) return sendJson(res, 403, { error: '请先确认前六步。' });
    const body = await readBody(req);
    const engine = body.engine || ws.engine;
    const gen = await generateProjectReport(ws, {
      useLocalModel: body.useLocalModel !== false,
      engine,
    });
    ws.report.markdown = gen.markdown;
    ws.report.confirmed = false;
    saveWorkshop(ws);
    exportWorkshopOutputs(ws);
    return sendJson(res, 200, { workshop: ws, aiPowered: gen.aiPowered });
  }

  if (method === 'PUT' && sub === 'report') {
    if (!isUnlocked(ws, 7)) return sendJson(res, 403, { error: '请先确认前六步。' });
    const body = await readBody(req);
    if (typeof body.markdown === 'string') {
      ws.report.markdown = body.markdown;
    }
    if (typeof body.confirmed === 'boolean') {
      ws.report.confirmed = body.confirmed;
    }
    saveWorkshop(ws);
    const outputDir = exportWorkshopOutputs(ws);
    return sendJson(res, 200, { workshop: ws, outputDir });
  }

  return sendJson(res, 404, { error: '未找到接口' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
      return;
    }
    if (!serveStatic(url.pathname, res)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found (请先运行 npm run build)');
    }
  } catch (err) {
    sendJson(res, 500, { error: err?.message || '服务器内部错误' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`AIDT 本地工作坊服务已启动：http://127.0.0.1:${PORT}`);
});
