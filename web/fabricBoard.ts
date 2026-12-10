import { Canvas, FabricObject } from 'fabric';
import {
  markdownToCanvas,
  canvasToMarkdown,
  fitToContent,
  registerTemplate,
  STICKY_COLORS,
  FlowNode,
} from './vendor/fabric-markdown/index';
import type { Workshop } from './types';

let templatesRegistered = false;

function ensureAidtTemplates() {
  if (templatesRegistered) return;
  templatesRegistered = true;

  // 4-quadrant balanced layout (used for 1-1, 2-2, 3-2, 4-1, 6-2)
  const makeQuad = (key: string, title: string, sections: [string, string, string, string]) => {
    registerTemplate({
      key,
      title,
      fields: ['项目', '小组'],
      headerRect: { x: 560, y: 84, w: 1050, h: 48 },
      sticky: { w: 220, h: 92, perRow: 2 },
      sections: [
        { name: sections[0], x: 290, y: 270, w: 510, h: 280 },
        { name: sections[1], x: 830, y: 270, w: 510, h: 280 },
        { name: sections[2], x: 290, y: 580, w: 510, h: 280 },
        { name: sections[3], x: 830, y: 580, w: 510, h: 280 },
      ],
    });
  };

  const makeTwoCol = (key: string, title: string, sections: [string, string]) => {
    registerTemplate({
      key,
      title,
      fields: ['项目', '小组'],
      headerRect: { x: 560, y: 84, w: 1050, h: 48 },
      sticky: { w: 220, h: 96, perRow: 2 },
      sections: [
        { name: sections[0], x: 290, y: 410, w: 510, h: 520 },
        { name: sections[1], x: 830, y: 410, w: 510, h: 520 },
      ],
    });
  };

  makeQuad('aidt-1-1', '1-1 问题方向卡', ['目标用户', '具体场景', '核心问题', '选定命题']);
  makeTwoCol('aidt-2-1', '2-1 访谈提纲', ['暖场与背景问题', '痛点与深度追问']);
  makeQuad('aidt-2-2', '2-2 人物发现卡', ['访谈原话', '当时情境', '关键发现', '核心需求']);
  makeQuad('aidt-3-2', '3-2 HMW 问题定义卡', ['目标用户与场景', '核心阻碍', '期望结果', '选定 HMW 命题']);
  makeQuad('aidt-4-1', '4-1 点子描述单', ['一句话点子', '用户怎么一步步使用', '最想验证什么', 'SCAMPER 与投票亮点']);
  registerTemplate({
    key: 'aidt-5-1',
    title: '5-1 原型展示板',
    fields: ['项目', '原型模式'],
    headerRect: { x: 560, y: 84, w: 1050, h: 48 },
    sticky: { w: 215, h: 92, perRow: 2 },
    sections: [
      { name: '原型用途', x: 290, y: 265, w: 510, h: 250 },
      { name: '展示图与结构说明', x: 830, y: 265, w: 510, h: 250 },
      { name: '分镜步骤 / 核心亮点', x: 560, y: 565, w: 1050, h: 290 },
    ],
  });
  makeTwoCol('aidt-6-1', '6-1 测试问题清单', ['测试目标与对象', '现场测试问题清单']);
  makeQuad('aidt-6-2', '6-2 四格反馈表', ['做得好的地方', '需要改进的地方', '新的疑问', '新的点子']);
  makeTwoCol('aidt-6-3', '6-3 迭代记录卡', ['测试核心发现', '当前要改进的列表']);
}

function splitBullets(raw: string | undefined, fallback: string): string[] {
  const txt = (raw || '').trim();
  if (!txt) return [fallback];
  const parts = txt
    .split(/\n+|[；;]+/)
    .map((s) => s.replace(/^[-•*\d.、)\s]+/, '').trim())
    .filter(Boolean);
  return parts.length ? parts.slice(0, 6) : [fallback];
}

function fmtSection(name: string, items: string[]): string {
  const lines = items.filter(Boolean).map((s) => `- ${s.replace(/\r?\n/g, ' ')}`);
  return `## ${name}\n${lines.length ? lines.join('\n') : '- 待补充'}`;
}

export function workshopCardToFabricMarkdown(ws: Workshop, cardIndex: number): string {
  ensureAidtTemplates();
  const savedMap = (ws.artifacts as unknown as { canvasMarkdown?: Record<string, string> })?.canvasMarkdown;
  const existing = savedMap?.[String(cardIndex)];
  if (existing && existing.trim()) {
    return existing;
  }

  const project = ws.title || 'AIDT 设计思维工作坊';
  const group = (ws as unknown as { groupName?: string }).groupName || '工作坊小组';

  switch (cardIndex) {
    case 0: {
      const f = ws.steps[0]?.fields || {};
      const topic = ws.steps[0]?.chosen || ws.steps[0]?.candidates?.[0] || '待选定命题';
      return [
        '```canvas',
        '模板: aidt-1-1',
        `项目: ${project}`,
        `小组: ${group}`,
        '',
        fmtSection('目标用户', splitBullets(f['目标用户'], '待补充目标用户')),
        '',
        fmtSection('具体场景', splitBullets(f['具体场景'], '待补充具体场景')),
        '',
        fmtSection('核心问题', splitBullets(f['遇到的问题'], '待补充核心问题')),
        '',
        fmtSection('选定命题', [topic]),
        '```',
      ].join('\n');
    }
    case 1: {
      const st = ws.steps[1];
      const gd = st?.guideDraft;
      const warm = splitBullets(gd?.['主要问题'], '请描述您最近一次遇到该场景的经历');
      const deep = splitBullets(gd?.['扩展问题'], '当时最让您困扰的瞬间是什么？');
      return [
        '```canvas',
        '模板: aidt-2-1',
        `项目: ${project}`,
        `小组: ${group}`,
        '',
        fmtSection('暖场与背景问题', warm),
        '',
        fmtSection('痛点与深度追问', deep),
        '```',
      ].join('\n');
    }
    case 2: {
      const st = ws.steps[1];
      const f = st?.fields || {};
      const quotes = st?.interviewQuotes?.length ? st.interviewQuotes : splitBullets(f['一句原话'], '待补充访谈原话');
      return [
        '```canvas',
        '模板: aidt-2-2',
        `项目: ${project}`,
        `小组: ${group}`,
        '',
        fmtSection('访谈原话', quotes),
        '',
        fmtSection('当时情境', splitBullets(f['当时情境'], '待补充当时情境')),
        '',
        fmtSection('关键发现', splitBullets(f['发现'], '待补充关键发现')),
        '',
        fmtSection('核心需求', splitBullets(f['需求'], '待补充用户需求')),
        '```',
      ].join('\n');
    }
    case 3: {
      const st = ws.steps[2];
      const f = st?.fields || {};
      const p = (st?.personaDetails || {}) as Record<string, unknown>;
      const toArr = (v: unknown, fb: string) =>
        Array.isArray(v) && v.length ? v.map(String) : splitBullets(typeof v === 'string' ? v : '', fb);
      return [
        '```persona',
        `姓名: ${String(p.name || f['目标用户'] || '典型用户')}`,
        `年龄: ${String(p.age || '25-40岁')}`,
        `职业: ${String(p.role || f['目标用户'] || '目标人群')}`,
        `场景: ${String(f['具体场景'] || '日常高频场景')}`,
        '',
        fmtSection('用户描述', toArr(p.bio || p.profile, f['目标用户'] || '待补充用户背景')),
        '',
        fmtSection('目标和需求', toArr(p.goals || p.needs, f['期望结果'] || '待补充核心目标')),
        '',
        fmtSection('行为与偏好', toArr(p.behaviors || p.habits, f['具体场景'] || '待补充使用习惯')),
        '',
        fmtSection('痛点和挑战', toArr(p.pains || p.frustrations, f['核心阻碍'] || '待补充核心痛点')),
        '',
        fmtSection('动机', toArr(p.motivations, '追求省心、高效与安心体验')),
        '',
        fmtSection('影响因素', toArr(p.influences, '时间成本、同伴口碑与易用性')),
        '```',
      ].join('\n');
    }
    case 4: {
      const st = ws.steps[2];
      const f = st?.fields || {};
      const hmw = st?.hmwChoice || st?.hmwOriginal || '待选定 HMW 命题';
      return [
        '```canvas',
        '模板: aidt-3-2',
        `项目: ${project}`,
        `小组: ${group}`,
        '',
        fmtSection('目标用户与场景', [f['目标用户'] || '目标用户', f['具体场景'] || '具体场景']),
        '',
        fmtSection('核心阻碍', splitBullets(f['核心阻碍'], '待补充核心阻碍')),
        '',
        fmtSection('期望结果', splitBullets(f['期望结果'], '待补充期望结果')),
        '',
        fmtSection('选定 HMW 命题', [hmw]),
        '```',
      ].join('\n');
    }
    case 5: {
      const st = ws.steps[3];
      const f = st?.fields || {};
      const rawScamper = ((st?.ideas as unknown as { scamper?: Array<{ method: string; detail: string }> })?.scamper) || [];
      const scamper = rawScamper.map((s) => `${s.method}：${s.detail}`);
      return [
        '```canvas',
        '模板: aidt-4-1',
        `项目: ${project}`,
        `小组: ${group}`,
        '',
        fmtSection('一句话点子', splitBullets(f['一句话点子'] || (st?.ideas as unknown as { votedIdea?: string })?.votedIdea, '待补充入选点子')),
        '',
        fmtSection('用户怎么一步步使用', splitBullets(f['使用过程'], '待补充使用步骤')),
        '',
        fmtSection('最想验证什么', splitBullets(f['最想验证什么'], '待补充验证目标')),
        '',
        fmtSection('SCAMPER 与投票亮点', scamper.length ? scamper : ['小组投票收敛后的核心亮点']),
        '```',
      ].join('\n');
    }
    case 6: {
      const st = ws.steps[4];
      const f = st?.fields || {};
      const mode = st?.prototypeScenario || 'storyboard';
      const frames = (st?.storyboardFrames || []).slice(0, 6).map((fr) => `${fr.title}：${fr.desc}`);
      return [
        '```canvas',
        '模板: aidt-5-1',
        `项目: ${project}`,
        `原型模式: ${mode}`,
        '',
        fmtSection('原型用途', splitBullets(f['原型用途'], '待补充原型用途')),
        '',
        fmtSection('展示图与结构说明', splitBullets(f['展示图说明'], '待补充展示图说明')),
        '',
        fmtSection('分镜步骤 / 核心亮点', frames.length ? frames : ['核心交互与原型验证亮点']),
        '```',
      ].join('\n');
    }
    case 7: {
      const st = ws.steps[5];
      const f = st?.fields || {};
      const qs = splitBullets(f['测试问题'], '您能顺利完成核心任务吗？；哪一步最让您困惑？');
      return [
        '```canvas',
        '模板: aidt-6-1',
        `项目: ${project}`,
        `小组: ${group}`,
        '',
        fmtSection('测试目标与对象', splitBullets(f['测试目标'], '待补充测试目标')),
        '',
        fmtSection('现场测试问题清单', qs),
        '```',
      ].join('\n');
    }
    case 8: {
      const st = ws.steps[5];
      const f = st?.fields || {};
      const g = ((st as unknown as { feedbackGrid?: { good?: string[]; improve?: string[]; questions?: string[]; ideas?: string[] } })?.feedbackGrid) || {};
      return [
        '```canvas',
        '模板: aidt-6-2',
        `项目: ${project}`,
        `小组: ${group}`,
        '',
        fmtSection('做得好的地方', g.good?.length ? g.good : splitBullets(f['做得好的'], '待记录用户认可的亮点')),
        '',
        fmtSection('需要改进的地方', g.improve?.length ? g.improve : splitBullets(f['需要改进的'], '待记录发现的问题')),
        '',
        fmtSection('新的疑问', g.questions?.length ? g.questions : splitBullets(f['新的疑问'], '待记录用户提出的疑问')),
        '',
        fmtSection('新的点子', g.ideas?.length ? g.ideas : splitBullets(f['新的点子'], '待记录测试中涌现的新想法')),
        '```',
      ].join('\n');
    }
    default: {
      const st = ws.steps[5];
      const f = st?.fields || {};
      const g = ((st as unknown as { feedbackGrid?: { improve?: string[] } })?.feedbackGrid) || {};
      const imp = g.improve || [];
      return [
        '```canvas',
        '模板: aidt-6-3',
        `项目: ${project}`,
        `小组: ${group}`,
        '',
        fmtSection('测试核心发现', splitBullets(f['测试反馈'], '待补充测试反馈')),
        '',
        fmtSection('当前要改进的列表', imp.length ? imp : splitBullets(f['下一步改进'], '待补充改进清单')),
        '```',
      ].join('\n');
    }
  }
}

export interface FabricBoardHandle {
  dispose: () => void;
  getMarkdown: () => string;
}

export async function mountFabricBoard(
  container: HTMLElement,
  opts: {
    markdown: string;
    isEn?: boolean;
    onSave: (nextMarkdown: string) => Promise<void> | void;
  }
): Promise<FabricBoardHandle> {
  ensureAidtTemplates();
  const tr = (zh: string, en: string) => (opts.isEn ? en : zh);
  let currentMarkdown = opts.markdown;

  container.innerHTML = '';
  container.style.cssText =
    'position:relative;border:1px solid var(--border);border-radius:12px;background:#f8f7f3;overflow:hidden;display:flex;flex-direction:column';

  const toolbar = document.createElement('div');
  toolbar.style.cssText =
    'display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 10px;background:#ffffff;border-bottom:1px solid var(--border);font-size:12px';

  const mkBtn = (label: string, cls = 'ghost') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.style.cssText = 'font-size:12px;padding:4px 9px;border-radius:7px;cursor:pointer';
    b.textContent = label;
    return b;
  };

  const addBtn = mkBtn(tr('＋ 便利贴', '+ Sticky'));
  const editBtn = mkBtn(tr('✏️ 编辑文字', '✏️ Edit'));
  const delBtn = mkBtn(tr('🗑 删除', '🗑 Delete'));
  const fitBtn = mkBtn(tr('🔍 适应画布', '🔍 Fit'));
  const saveBtn = mkBtn(tr('💾 保存画板', '💾 Save Board'), 'primary');

  const colorGroup = document.createElement('div');
  colorGroup.style.cssText =
    'display:inline-flex;align-items:center;gap:4px;padding:2px 6px;border:1px solid var(--border);border-radius:8px;background:#faf9f6';
  const colorLbl = document.createElement('span');
  colorLbl.style.cssText = 'font-size:11px;color:var(--muted);margin-right:2px';
  colorLbl.textContent = tr('颜色:', 'Color:');
  colorGroup.append(colorLbl);

  const swatches: Array<{ hex: string; btn: HTMLButtonElement }> = [];
  for (const [name, hex] of Object.entries(STICKY_COLORS)) {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.title = name;
    sw.style.cssText = `width:18px;height:18px;border-radius:999px;border:1.5px solid rgba(0,0,0,0.18);background:${hex};cursor:pointer;padding:0`;
    swatches.push({ hex, btn: sw });
    colorGroup.append(sw);
  }

  const tipSpan = document.createElement('span');
  tipSpan.style.cssText = 'margin-left:auto;font-size:11px;color:var(--muted)';
  tipSpan.textContent = tr('双击便利贴编辑内容 · 选中后点色板换色', 'Double-click sticky to edit · Pick swatch to recolor');

  toolbar.append(addBtn, colorGroup, editBtn, delBtn, fitBtn, saveBtn, tipSpan);

  const canvasWrap = document.createElement('div');
  canvasWrap.style.cssText = 'position:relative;width:100%;height:480px;overflow:hidden;background:#f4f2ec';

  const canvasEl = document.createElement('canvas');
  canvasWrap.append(canvasEl);

  const inlineEditor = document.createElement('textarea');
  inlineEditor.style.cssText =
    'display:none;position:absolute;z-index:20;padding:6px 8px;border:2px solid #b83a3a;border-radius:8px;background:#fffef8;font-size:13px;line-height:1.4;resize:none;box-shadow:0 8px 24px rgba(0,0,0,0.18);outline:none;font-family:inherit';
  canvasWrap.append(inlineEditor);

  container.append(toolbar, canvasWrap);

  const w = Math.max(container.clientWidth || 720, 480);
  const h = 480;
  canvasEl.width = w;
  canvasEl.height = h;

  const canvas = new Canvas(canvasEl, {
    width: w,
    height: h,
    backgroundColor: '#f4f2ec',
    selection: true,
    preserveObjectStacking: true,
  });

  try {
    await markdownToCanvas(currentMarkdown, canvas);
    fitToContent(canvas, { padding: 24 });
    canvas.requestRenderAll();
  } catch (err) {
    console.error('[fabricBoard] markdownToCanvas failed:', err);
  }

  let editingNode: FlowNode | null = null;
  let dirty = false;

  const markDirty = () => {
    dirty = true;
    saveBtn.textContent = tr('💾 保存画板*', '💾 Save Board*');
  };

  const closeInlineEditor = (commit: boolean) => {
    const target = editingNode;
    if (!target) return;
    editingNode = null;
    if (commit) {
      const next = inlineEditor.value.trim();
      if (next && next !== (target.label ?? '')) {
        target.setLabel(next);
        canvas.requestRenderAll();
        markDirty();
      }
    }
    inlineEditor.style.display = 'none';
  };

  const openInlineEditor = (node: FlowNode) => {
    closeInlineEditor(true);
    editingNode = node;
    const rect = node.getBoundingRect();
    const vt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const left = Math.max(8, Math.min(canvasWrap.clientWidth - 220, rect.left * vt[0] + vt[4]));
    const top = Math.max(8, Math.min(canvasWrap.clientHeight - 100, rect.top * vt[3] + vt[5]));
    const bw = Math.max(180, Math.min(300, rect.width * vt[0]));
    const bh = Math.max(72, Math.min(160, rect.height * vt[3]));
    inlineEditor.style.left = `${left}px`;
    inlineEditor.style.top = `${top}px`;
    inlineEditor.style.width = `${bw}px`;
    inlineEditor.style.height = `${bh}px`;
    inlineEditor.value = node.label ?? '';
    inlineEditor.style.display = 'block';
    inlineEditor.focus();
    inlineEditor.select();
  };

  inlineEditor.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeInlineEditor(false);
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      closeInlineEditor(true);
    }
  });
  inlineEditor.addEventListener('blur', () => closeInlineEditor(true));

  canvas.on('mouse:dblclick', (opt) => {
    const target = opt.target;
    if (target instanceof FlowNode && target.selectable !== false) {
      openInlineEditor(target);
    }
  });

  canvas.on('object:modified', () => {
    markDirty();
  });

  canvas.on('mouse:wheel', (opt) => {
    const e = opt.e as WheelEvent;
    e.preventDefault();
    e.stopPropagation();
    closeInlineEditor(true);
    let zoom = canvas.getZoom() * (0.999 ** e.deltaY);
    zoom = Math.max(0.25, Math.min(2.5, zoom));
    canvas.zoomToPoint(opt.scenePoint, zoom);
    canvas.requestRenderAll();
  });

  swatches.forEach(({ hex, btn }) => {
    btn.addEventListener('click', () => {
      const active = canvas.getActiveObject();
      if (active instanceof FlowNode) {
        active.setColor(hex);
        canvas.requestRenderAll();
        markDirty();
      }
    });
  });

  addBtn.addEventListener('click', () => {
    closeInlineEditor(true);
    const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const cx = (canvas.getWidth() / 2 - vpt[4]) / vpt[0];
    const cy = (canvas.getHeight() / 2 - vpt[5]) / vpt[3];
    const id = `tpl-sticky-new-${Date.now()}`;
    const sticky = new FlowNode({
      nodeId: id,
      shape: 'sticky',
      label: tr('双击编辑便利贴内容', 'Double-click to edit'),
      x: cx,
      y: cy,
      width: 220,
      height: 92,
      data: { role: 'sticky', color: STICKY_COLORS.yellow },
    });
    canvas.add(sticky);
    canvas.setActiveObject(sticky);
    canvas.requestRenderAll();
    markDirty();
    openInlineEditor(sticky);
  });

  editBtn.addEventListener('click', () => {
    const active = canvas.getActiveObject();
    if (active instanceof FlowNode) {
      openInlineEditor(active);
    }
  });

  delBtn.addEventListener('click', () => {
    closeInlineEditor(false);
    const active = canvas.getActiveObject();
    if (active && active instanceof FabricObject && active.selectable !== false) {
      canvas.remove(active);
      canvas.discardActiveObject();
      canvas.requestRenderAll();
      markDirty();
    }
  });

  fitBtn.addEventListener('click', () => {
    closeInlineEditor(true);
    fitToContent(canvas, { padding: 24 });
    canvas.requestRenderAll();
  });

  saveBtn.addEventListener('click', async () => {
    closeInlineEditor(true);
    const nextMd = canvasToMarkdown(canvas, currentMarkdown);
    currentMarkdown = nextMd;
    saveBtn.disabled = true;
    saveBtn.textContent = tr('保存中…', 'Saving…');
    try {
      await opts.onSave(nextMd);
      dirty = false;
      saveBtn.textContent = tr('✓ 已保存', '✓ Saved');
      window.setTimeout(() => {
        if (!dirty) saveBtn.textContent = tr('💾 保存画板', '💾 Save Board');
      }, 1600);
    } finally {
      saveBtn.disabled = false;
    }
  });

  const ro = new ResizeObserver(() => {
    const nw = Math.max(container.clientWidth || 720, 400);
    if (Math.abs(nw - canvas.getWidth()) > 10) {
      canvas.setDimensions({ width: nw, height: h });
      fitToContent(canvas, { padding: 24 });
      canvas.requestRenderAll();
    }
  });
  ro.observe(container);

  return {
    getMarkdown: () => canvasToMarkdown(canvas, currentMarkdown),
    dispose: () => {
      closeInlineEditor(false);
      ro.disconnect();
      void canvas.dispose();
    },
  };
}
