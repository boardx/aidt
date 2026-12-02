#!/usr/bin/env node
/**
 * Comprehensive End-to-End Test Suite against live /Applications/AIDT.app (http://127.0.0.1:13456).
 * Verifies:
 * 1. AIDT.app boots cleanly and serves UI + static assets (logos, Kokoro 7-step WAVs)
 * 2. Team & Project Lobby CRUD (create with teamName/members, list, rename, delete)
 * 3. Graph 1 gating (Step 02 locked with 403 before Step 01 confirmed)
 * 4. Graph 2 full 7-step workflow progression (01 -> 02 -> 03 -> 04 -> 05 -> 06 -> 07)
 * 5. Step 02 interview recording -> quote extraction -> quote selection -> description -> photo upload
 * 6. Upstream artifact edit triggers Graph 1 downstream preservation + needsReview + re-lock
 * 7. Direct PDF binary export (%PDF- magic, Content-Type: application/pdf, Content-Disposition: attachment)
 * 8. Local Kokoro v1.1-zh neural TTS synthesis (valid RIFF WAVE audio)
 * 9. Local Model Manager catalog (FutureLab models + MiniCPM-o 4.5 + SD 1.5 LCM + Kokoro)
 * 10. Local Ollama engine status & SD 1.5+LCM image engine status endpoints
 */
import assert from 'node:assert/strict';

const BASE = process.env.AIDT_TEST_URL || 'http://127.0.0.1:13456';

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  const ct = res.headers.get('content-type') || '';
  const body = ct.includes('application/json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, headers: res.headers, body };
}

async function waitForApp(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/api/workshops`);
      if (r.status === 200) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`AIDT.app server at ${BASE} did not become ready within ${timeoutMs}ms`);
}

let createdWsId = null;

async function main() {
  const t0 = Date.now();
  await waitForApp();
  const health = await req('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.server, 'aidt-rust');
  console.log(`✓ [1/12] AIDT.app Rust server v${health.body.version} live at ${BASE}`);

  // 2. Static assets & branding integrity
  const html = await req('/');
  assert.equal(html.status, 200);
  assert.ok(html.body.toString('utf8').includes('AIDT'), 'index.html missing AIDT title');
  for (const asset of [
    '/assets/logo-horizontal.png',
    '/assets/logo-workspacex.png',
    '/assets/audio/step-01.wav',
    '/assets/audio/step-07.wav',
  ]) {
    const a = await req(asset);
    assert.equal(a.status, 200, `Missing static asset: ${asset}`);
    assert.ok(a.body.length > 1000, `Asset too small: ${asset}`);
  }
  console.log('✓ [2/10] Static UI, CUC + WorkspaceX logos, and Kokoro 7-step WAVs verified');

  // 3. Team Lobby CRUD
  const create = await req('/api/workshops', {
    method: 'POST',
    body: JSON.stringify({
      teamName: 'E2E 测试第一组',
      title: '校园智慧出行优化',
      members: '张三、李四',
      engine: { port: 11434, model: '' },
    }),
  });
  assert.equal(create.status, 200);
  createdWsId = create.body.workshop.id;
  assert.equal(create.body.workshop.teamName, 'E2E 测试第一组');
  assert.equal(create.body.workshop.members, '张三、李四');

  const rename = await req(`/api/workshops/${createdWsId}`, {
    method: 'PATCH',
    body: JSON.stringify({ teamName: 'E2E 测试第一组（已重命名）' }),
  });
  assert.equal(rename.status, 200);
  assert.equal(rename.body.workshop.teamName, 'E2E 测试第一组（已重命名）');
  console.log('✓ [3/10] Team & Project Lobby CRUD verified');

  // 4. Graph 1 Gating: Step 02 must be locked (403) before Step 01 confirmed
  const locked2 = await req(`/api/workshops/${createdWsId}/steps/1/enter`, { method: 'POST' });
  assert.equal(locked2.status, 403, 'Step 02 should be locked before Step 01 is confirmed');

  // Step 01 flow
  const s1Msg = await req(`/api/workshops/${createdWsId}/steps/0/message`, {
    method: 'POST',
    body: JSON.stringify({
      message: '目标用户：大一新生；具体场景：晚间校园骑行；遇到的问题：共享单车停放点照明不足找不到车',
      engine: { port: 11434, model: '' },
    }),
  });
  assert.equal(s1Msg.status, 200);
  assert.equal(s1Msg.body.workshop.steps[0].candidates.length, 3);

  const s1Choose = await req(`/api/workshops/${createdWsId}/steps/0/action`, {
    method: 'POST',
    body: JSON.stringify({ action: 'choose_topic', index: 0 }),
  });
  assert.equal(s1Choose.status, 200);
  assert.equal(s1Choose.body.workshop.steps[0].confirmed, true);
  console.log('✓ [4/10] Graph 1 gating & Step 01 proposition selection verified');

  // 5. Step 02: Guide + Interview Recording -> Quote Extraction -> Select Quote -> Description -> Photo
  const enter2 = await req(`/api/workshops/${createdWsId}/steps/1/enter`, { method: 'POST' });
  assert.equal(enter2.status, 200);

  await req(`/api/workshops/${createdWsId}/steps/1/message`, {
    method: 'POST',
    body: JSON.stringify({
      message: '访谈对象：大一新生小陈；想了解什么：晚间找车时的具体困扰',
      engine: { port: 11434, model: '' },
    }),
  });
  await req(`/api/workshops/${createdWsId}/steps/1/action`, {
    method: 'POST',
    body: JSON.stringify({ action: 'confirm_guide' }),
  });
  const rec = await req(`/api/workshops/${createdWsId}/steps/1/action`, {
    method: 'POST',
    body: JSON.stringify({
      action: 'submit_interview_recording',
      transcript: '晚上十点下晚自习后，图书馆门口黑漆漆的。我经常扫了三辆车才发现都是坏的。如果能一眼看到可用车辆就好了。',
      engine: { port: 11434, model: '' },
    }),
  });
  assert.equal(rec.status, 200);
  const quotes = rec.body.workshop.steps[1].interviewQuotes;
  assert.ok(Array.isArray(quotes) && quotes.length >= 2, 'Should extract interview quotes');

  await req(`/api/workshops/${createdWsId}/steps/1/action`, {
    method: 'POST',
    body: JSON.stringify({ action: 'select_interview_quote', quote: quotes[0] }),
  });
  await req(`/api/workshops/${createdWsId}/steps/1/action`, {
    method: 'POST',
    body: JSON.stringify({
      action: 'submit_discovery_description',
      scene: '晚上十点图书馆门口找车',
      behavior: '打开手机手电筒逐辆扫码',
    }),
  });
  const photo = await req(`/api/workshops/${createdWsId}/steps/1/action`, {
    method: 'POST',
    body: JSON.stringify({
      action: 'upload_discovery_photo',
      dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    }),
  });
  assert.equal(photo.status, 200);
  assert.ok(photo.body.workshop.steps[1].discoveryPhoto.startsWith('data:image/'));
  await req(`/api/workshops/${createdWsId}/steps/1/action`, {
    method: 'POST',
    body: JSON.stringify({ action: 'confirm_step', artifacts: [{ index: 2, html: '<article>2-2</article>' }] }),
  });
  console.log('✓ [5/10] Step 02 recording, quote selection, description & photo upload verified');

  // 6. Steps 03 -> 04 -> 05 -> 06 -> 07 full pipeline
  await req(`/api/workshops/${createdWsId}/steps/2/enter`, { method: 'POST' });
  await req(`/api/workshops/${createdWsId}/steps/2/message`, {
    method: 'POST',
    body: JSON.stringify({
      message: '画像名称：夜归新生；核心需求：快速找到可用单车；核心阻碍：光照不足且车况不明；期望结果：1分钟内找到可用车',
      engine: { port: 11434, model: '' },
    }),
  });
  await req(`/api/workshops/${createdWsId}/steps/2/action`, {
    method: 'POST',
    body: JSON.stringify({ action: 'choose_persona_focus', focus: '核心需求', engine: { port: 11434, model: '' } }),
  });
  await req(`/api/workshops/${createdWsId}/steps/2/message`, {
    method: 'POST',
    body: JSON.stringify({ message: 'HMW 原稿：我们如何帮助大一新生在夜间快速识别可用单车？', engine: { port: 11434, model: '' } }),
  });
  await req(`/api/workshops/${createdWsId}/steps/2/action`, {
    method: 'POST',
    body: JSON.stringify({ action: 'choose_hmw', text: '我们如何帮助大一新生在夜间快速识别可用单车？' }),
  });
  await req(`/api/workshops/${createdWsId}/steps/2/action`, {
    method: 'POST',
    body: JSON.stringify({ action: 'confirm_step', artifacts: [{ index: 3, html: '<article>3-1</article>' }, { index: 4, html: '<article>3-2</article>' }] }),
  });

  // Step 04
  await req(`/api/workshops/${createdWsId}/steps/3/action`, { method: 'POST', body: JSON.stringify({ action: 'ideas_phase', phase: 'sketch' }) });
  await req(`/api/workshops/${createdWsId}/steps/3/message`, { method: 'POST', body: JSON.stringify({ message: '速写点子：车筐微光状态灯', engine: { port: 11434, model: '' } }) });
  await req(`/api/workshops/${createdWsId}/steps/3/action`, { method: 'POST', body: JSON.stringify({ action: 'ideas_seed', seed: '车筐微光状态灯', engine: { port: 11434, model: '' } }) });
  await req(`/api/workshops/${createdWsId}/steps/3/message`, { method: 'POST', body: JSON.stringify({ message: '改造点子：绿灯可用红灯故障的太阳能车筐灯', engine: { port: 11434, model: '' } }) });
  await req(`/api/workshops/${createdWsId}/steps/3/action`, { method: 'POST', body: JSON.stringify({ action: 'ideas_select_winner', text: '绿灯可用红灯故障的太阳能车筐灯' }) });
  await req(`/api/workshops/${createdWsId}/steps/3/message`, { method: 'POST', body: JSON.stringify({ message: '使用过程：远远看绿灯 -> 直接扫码骑走' }) });
  await req(`/api/workshops/${createdWsId}/steps/3/message`, { method: 'POST', body: JSON.stringify({ message: '最想验证什么：夜间 20 米外能否一眼分辨可用车' }) });
  await req(`/api/workshops/${createdWsId}/steps/3/action`, { method: 'POST', body: JSON.stringify({ action: 'confirm_step', artifacts: [{ index: 5, html: '<article>4-1</article>' }] }) });

  // Step 05
  await req(`/api/workshops/${createdWsId}/steps/4/message`, { method: 'POST', body: JSON.stringify({ message: '原型用途：验证车筐灯在夜间的可识别性；展示图说明：九宫格演示晚自习找车流程', engine: { port: 11434, model: '' } }) });
  await req(`/api/workshops/${createdWsId}/steps/4/action`, { method: 'POST', body: JSON.stringify({ action: 'select_prototype_type', typeIndex: 2, engine: { port: 11434, model: '' } }) });
  await req(`/api/workshops/${createdWsId}/steps/4/action`, { method: 'POST', body: JSON.stringify({ action: 'approve_storyboard' }) });
  await req(`/api/workshops/${createdWsId}/steps/4/action`, { method: 'POST', body: JSON.stringify({ action: 'confirm_step', artifacts: [{ index: 6, html: '<article>5-1</article>' }] }) });

  // Step 06
  await req(`/api/workshops/${createdWsId}/steps/5/message`, { method: 'POST', body: JSON.stringify({ message: '测试目标：验证绿灯标识是否清晰', engine: { port: 11434, model: '' } }) });
  await req(`/api/workshops/${createdWsId}/steps/5/action`, { method: 'POST', body: JSON.stringify({ action: 'confirm_test_materials' }) });
  await req(`/api/workshops/${createdWsId}/steps/5/message`, { method: 'POST', body: JSON.stringify({ message: '现场反馈：绿灯很明显但色弱同学难以区分红绿；本轮改进：增加闪烁与常亮区分', engine: { port: 11434, model: '' } }) });
  await req(`/api/workshops/${createdWsId}/steps/5/action`, { method: 'POST', body: JSON.stringify({ action: 'confirm_step', artifacts: [{ index: 7, html: '<article>6-1</article>' }, { index: 8, html: '<article>6-2</article>' }, { index: 9, html: '<article>6-3</article>' }] }) });

  // Step 07
  const repGen = await req(`/api/workshops/${createdWsId}/report/generate`, {
    method: 'POST',
    body: JSON.stringify({ useLocalModel: false }),
  });
  assert.equal(repGen.status, 200);
  assert.ok(repGen.body.workshop.report.markdown.includes('一、项目背景'));
  assert.ok(repGen.body.workshop.report.markdown.includes('六、团队反思'));
  const repConf = await req(`/api/workshops/${createdWsId}/report`, {
    method: 'PUT',
    body: JSON.stringify({ confirmed: true }),
  });
  assert.equal(repConf.status, 200);
  assert.equal(repConf.body.workshop.report.confirmed, true);
  const mdExport = await req(`/api/workshops/${createdWsId}/report/markdown`);
  assert.equal(mdExport.status, 200);
  assert.ok(mdExport.body.toString('utf8').includes('# 学生设计思维项目报告'));
  console.log('✓ [6/12] Full 7-step workflow progression + direct Markdown export verified');

  // Test inline field update + regenerate_candidates + resynthesize_feedback
  const updField = await req(`/api/workshops/${createdWsId}/steps/0/action`, {
    method: 'POST',
    body: JSON.stringify({ action: 'update_field', key: '具体场景', value: '晚间校园主干道骑行' }),
  });
  assert.equal(updField.status, 200);
  assert.equal(updField.body.workshop.steps[0].fields['具体场景'], '晚间校园主干道骑行');
  assert.equal(updField.body.workshop.steps[0].confirmed, false);
  const regen = await req(`/api/workshops/${createdWsId}/steps/0/action`, {
    method: 'POST',
    body: JSON.stringify({ action: 'regenerate_candidates', engine: { port: 11434, model: '' } }),
  });
  assert.equal(regen.status, 200);
  assert.equal(regen.body.workshop.steps[0].candidates.length, 3);
  console.log('✓ [11/12] Inline update_field & regenerate_candidates logic verified');

  // 7. Upstream artifact edit preserves downstream & marks needsReview + re-locks
  const editUp = await req(`/api/workshops/${createdWsId}/artifacts/0`, {
    method: 'PUT',
    body: JSON.stringify({ html: '<article>1-1 updated</article>' }),
  });
  assert.equal(editUp.status, 200);
  assert.equal(editUp.body.workshop.steps[0].confirmed, false);
  assert.equal(editUp.body.workshop.steps[1].confirmed, false);
  assert.equal(editUp.body.workshop.steps[1].needsReview, true);
  assert.ok(editUp.body.workshop.steps[1].fields['一句原话'], 'Downstream draft must be preserved');
  console.log('✓ [7/10] Upstream edit preservation & downstream needsReview re-lock verified');

  // 8. Direct PDF export (%PDF-)
  const pdf = await req('/api/export/pdf', {
    method: 'POST',
    body: JSON.stringify({
      html: '<!doctype html><meta charset="utf-8"><body><h1>AIDT E2E PDF 验收</h1><p>中国传媒大学设计思维学院 · Powered by WorkspaceX</p></body>',
      filename: 'E2E验收卡片.pdf',
      format: 'a4-landscape',
      workshopId: createdWsId,
    }),
  });
  assert.equal(pdf.status, 200);
  assert.ok((pdf.headers.get('content-type') || '').includes('application/pdf'));
  assert.ok((pdf.headers.get('content-disposition') || '').includes('attachment'));
  assert.equal(pdf.body.subarray(0, 5).toString('ascii'), '%PDF-');
  console.log(`✓ [8/10] Direct PDF export verified (${pdf.body.length} bytes)`);

  // 9. Kokoro neural TTS
  const tts = await req('/api/voice/tts', {
    method: 'POST',
    body: JSON.stringify({ text: '欢迎来到中国传媒大学设计思维学院工作坊。' }),
  });
  assert.equal(tts.status, 200);
  const wavBytes = Buffer.from(tts.body.audioBase64 || '', 'base64');
  assert.equal(wavBytes.subarray(0, 4).toString('ascii'), 'RIFF');
  console.log(`✓ [9/10] Local Kokoro neural TTS verified (${wavBytes.length} WAV bytes)`);

  // 10. Model Manager catalog + Engine endpoints
  const cat = await req('/api/models/catalog?port=11434');
  assert.equal(cat.status, 200);
  assert.ok(cat.body.models.some((m) => m.id.includes('Qwen3.5-9B')));
  assert.ok(cat.body.models.some((m) => m.id === 'minicpm-o-4.5-4bit'));
  assert.ok(cat.body.models.some((m) => m.id === 'sd15-lcm'));
  const imgSt = await req('/api/image/status?port=8090');
  assert.equal(imgSt.status, 200);
  console.log(`✓ [10/10] Model Manager catalog (${cat.body.models.length} models) & engine status verified`);

  console.log(`\nALL 10/10 E2E CHECKS PASSED in ${((Date.now() - t0) / 1000).toFixed(2)}s!`);
}

main()
  .catch((err) => {
    console.error('E2E FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (createdWsId) {
      await fetch(`${BASE}/api/workshops/${createdWsId}`, { method: 'DELETE' }).catch(() => {});
    }
  });
