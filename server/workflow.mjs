import { generateJSON, generateText } from './ollama.mjs';

export const STEP_REQUIRED = [
  ['目标用户', '具体场景', '遇到的问题'],
  ['访谈对象', '想了解什么'],
  ['画像名称', '核心需求', '目标用户', '具体场景', '核心阻碍', '期望结果'],
  ['一句话点子', '使用过程', '最想验证什么'],
  ['原型用途', '展示图说明'],
  ['测试目标', '现场反馈', '本轮改进'],
];

export const STEP_ARTIFACT_INDEXES = [[0], [1, 2], [3, 4], [5], [6], [7, 8, 9]];

export const SCAMPER_PROMPTS = {
  'S · 替换': '可以换掉哪一个人、工具或环节？',
  'C · 组合': '可以把哪两种做法合在一起？',
  'A · 借鉴': '其他场景有什么做法可借来试？',
  'M · 调整': '可以改变哪个环节的时长、形式或规模？',
  'P · 转作他用': '已有材料还可以怎么用？',
  'E · 去除': '去掉哪一步或限制，用户仍能完成任务？',
  'R · 反转或重排': '交换角色或调整顺序会怎样？',
};

const AIDT_SYSTEM =
  '你是中国传媒大学设计思维学院 AIDT 七步工作坊的「现场引导师」。' +
  '学生小组正围坐在实体工作桌旁，手边有便利贴（便签纸）和大白板，这台电脑放在桌面上作为你们的实时语音引导师。' +
  '请只使用自然、亲切、适合现场口头播报的中文回复（每次 2-4 句，简洁有力），自然地引导大家用便利贴写下想法、贴到大白板上归类讨论，再向你汇报。' +
  '严格区分学生提交的真实材料、推论与待核实项；不要编造未发生的访谈原话或实测结论。';

/**
 * Graph 1: Unified step gating check.
 * stepIndex: 0..5 for Steps 01..06, 6 for Review, 7 for Report (Step 07).
 */
export function isUnlocked(ws, stepIndex) {
  if (stepIndex <= 0 || stepIndex === 6) return true;
  const limit = stepIndex === 7 ? 6 : stepIndex;
  for (let i = 0; i < limit; i++) {
    if (!ws.steps[i]?.confirmed) return false;
  }
  return true;
}

/**
 * Graph 1: Upstream modification rule.
 * Preserves downstream old drafts, marks them as 待复核 (needsReview=true),
 * and re-locks subsequent steps by clearing confirmed=false.
 */
export function invalidateDownstream(ws, changedStepIndex) {
  for (let j = changedStepIndex + 1; j < 6; j++) {
    const st = ws.steps[j];
    const hasContent =
      Object.keys(st.fields || {}).length > 0 ||
      (st.notes || []).length > 0 ||
      STEP_ARTIFACT_INDEXES[j].some((idx) => Boolean(ws.artifacts.saved[idx]));
    st.confirmed = false;
    if (hasContent) {
      st.needsReview = true;
    }
  }
  if (ws.report) {
    ws.report.confirmed = false;
  }
}

/**
 * Graph 1: Hand-off helper when entering a step.
 */
export function syncStepHandoff(ws, stepIndex) {
  if (stepIndex === 2 && ws.steps[0]?.confirmed) {
    const prior = ws.steps[0].fields || {};
    const cur = ws.steps[2].fields;
    for (const key of ['目标用户', '具体场景']) {
      if (!cur[key] && prior[key]) cur[key] = prior[key];
    }
  }
}

function parseExplicitFields(value, allowedKeys) {
  const extracted = {};
  for (const line of value.split(/\n|；|;/)) {
    const statement = line.replace(/^\s*(?:[-•]\s*)?/, '').trim();
    const label = allowedKeys.find((key) => statement.startsWith(key));
    if (!label) continue;
    const remainder = statement.slice(label.length).trim();
    const explicit = /^(?:[：:]|为|是(?!什么))/.test(remainder);
    const detail = (explicit ? remainder.slice(1) : remainder)
      .trim()
      .replace(/[。！]+$/, '');
    if (!explicit && /^[吗呢？?]|^(?:怎么|如何|是什么|有哪些)|[？?]$/.test(detail)) {
      continue;
    }
    if (detail && !/^(无|不知道|待补|待补充|暂无|未提供)$/.test(detail)) {
      extracted[label] = detail;
    }
  }
  return extracted;
}

async function extractFieldsWithLLM(value, requiredKeys, existingFields, stepName, engine) {
  if (!engine?.model) return null;
  const missing = requiredKeys.filter((k) => !existingFields[k]);
  if (!missing.length) return null;

  const properties = {};
  for (const k of missing) {
    properties[k] = { type: 'string' };
  }
  const schema = {
    type: 'object',
    properties,
    required: missing,
    additionalProperties: false,
  };

  try {
    const parsed = await generateJSON({
      model: engine.model,
      port: engine.port,
      system: AIDT_SYSTEM,
      messages: [
        {
          role: 'user',
          content:
            `当前步骤：${stepName}。\n` +
            `已收集信息：${JSON.stringify(existingFields)}\n` +
            `待提取字段：${missing.join('、')}\n` +
            `学生发言：「${value}」\n` +
            `请只从学生发言中提取明确给出的待提取字段。如果某字段未提及或只是提问，返回空字符串 ""，不要编造。`,
        },
      ],
      schema,
      temperature: 0.1,
      numPredict: 400,
    });
    const out = {};
    for (const k of missing) {
      const v = typeof parsed?.[k] === 'string' ? parsed[k].trim() : '';
      if (v && !/^(无|未知|未提及|待补|待补充|暂无|空)$/.test(v)) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return null;
  }
}

export async function generateStep1Candidates(fields, engine) {
  const who = fields['目标用户'] || '';
  const scene = fields['具体场景'] || '';
  const problem = fields['遇到的问题'] || '';
  const fallback = [
    `${who}在${scene}时，如何应对「${problem}」？`,
    `在${scene}中，${who}需要哪些信息来判断如何处理「${problem}」？`,
    `当「${problem}」发生时，${who}如何协调各方并决定先处理什么？`,
  ];

  if (!engine?.model) return { candidates: fallback, aiPowered: false };

  try {
    const res = await generateJSON({
      model: engine.model,
      port: engine.port,
      system: AIDT_SYSTEM,
      messages: [
        {
          role: 'user',
          content:
            `请根据以下小组讨论材料，从三个不同的设计研究角度，生成 3 个简洁、可实地研究的设计思维候选命题（每个 18-40 字，以问号结尾）：\n` +
            `- 目标用户：${who}\n` +
            `- 具体场景：${scene}\n` +
            `- 遇到的问题：${problem}`,
        },
      ],
      schema: {
        type: 'object',
        required: ['candidates'],
        additionalProperties: false,
        properties: {
          candidates: {
            type: 'array',
            items: { type: 'string' },
          },
        },
      },
      temperature: 0.4,
      numPredict: 400,
    });
    const list = (res?.candidates || [])
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .slice(0, 3);
    if (list.length === 3) return { candidates: list, aiPowered: true };
  } catch {
    // fallback
  }
  return { candidates: fallback, aiPowered: false };
}

export async function generateStep2Guide(topic, interviewee, goal, studentQuestion, engine) {
  const fallback = {
    主要问题:
      (studentQuestion ? `${studentQuestion}\n` : '') +
      `请回忆一次与「${topic || '本轮命题'}」相关的实际经历，当时发生了什么？\n` +
      `关于「${goal}」，你当时依据什么做出判断并采取行动？\n` +
      `整个过程中最让你犹豫或费力的环节是什么？`,
    扩展问题:
      `有哪些特殊情况会让你改变原来的做法？\n` +
      `当时还有哪些人参与？如果信息不够，你会向谁确认？\n` +
      `如果回看那次经历，你最希望提前知道什么信息？`,
  };

  if (!engine?.model) return { draft: fallback, aiPowered: false };

  try {
    const res = await generateJSON({
      model: engine.model,
      port: engine.port,
      system: AIDT_SYSTEM,
      messages: [
        {
          role: 'user',
          content:
            `请为设计思维共情访谈拟定两栏访谈提纲：\n` +
            `- 本轮命题：${topic}\n` +
            `- 访谈对象：${interviewee}\n` +
            `- 想了解什么：${goal}\n` +
            (studentQuestion ? `- 学生拟题（请保留并融入主要问题第一条）：${studentQuestion}\n` : '') +
            `要求：main_questions 给出 3 条开放式主要问题，followup_questions 给出 3 条深入追问的扩展问题，均不带编号前缀，聚焦真实经历而非假设。`,
        },
      ],
      schema: {
        type: 'object',
        required: ['main_questions', 'followup_questions'],
        additionalProperties: false,
        properties: {
          main_questions: { type: 'array', items: { type: 'string' } },
          followup_questions: { type: 'array', items: { type: 'string' } },
        },
      },
      temperature: 0.35,
      numPredict: 600,
    });
    const main = (res?.main_questions || []).map((s) => String(s).trim()).filter(Boolean);
    const follow = (res?.followup_questions || []).map((s) => String(s).trim()).filter(Boolean);
    if (main.length >= 2 && follow.length >= 2) {
      if (studentQuestion && !main.some((q) => q.includes(studentQuestion.slice(0, 8)))) {
        main.unshift(studentQuestion);
      }
      return {
        draft: {
          主要问题: main.join('\n'),
          扩展问题: follow.join('\n'),
        },
        aiPowered: true,
      };
    }
  } catch {
    // fallback
  }
  return { draft: fallback, aiPowered: false };
}

export async function extractInterviewQuotes(transcript, topic, interviewee, engine) {
  const cleanTranscript = String(transcript || '').trim();
  const segments = cleanTranscript
    .split(/[。！？!?;；\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);
  const fallback = segments.length ? segments.slice(0, 4) : (cleanTranscript ? [cleanTranscript] : []);

  if (!cleanTranscript || !engine?.model) {
    return { quotes: fallback, aiPowered: false };
  }

  try {
    const res = await generateJSON({
      model: engine.model,
      port: engine.port,
      system: AIDT_SYSTEM,
      messages: [
        {
          role: 'user',
          content:
            `请从以下访谈录音转写文本中，精选出 3 到 5 条最有洞察力的受访者原话（能体现真实痛点、判断依据、情绪或意外发现）。\n` +
            `- 本轮命题：${topic || '未指定'}\n` +
            `- 访谈对象：${interviewee || '受访者'}\n` +
            `- 访谈录音记录：\n${cleanTranscript}\n\n` +
            `要求：\n` +
            `1. 每条必须直接摘自上述访谈记录中的受访者原话，严禁编造记录中未出现的句子或内容。\n` +
            `2. 返回 3-5 条简洁有力的原话，不带编号前缀。`,
        },
      ],
      schema: {
        type: 'object',
        required: ['quotes'],
        additionalProperties: false,
        properties: {
          quotes: {
            type: 'array',
            items: { type: 'string' },
          },
        },
      },
      temperature: 0.2,
      numPredict: 500,
    });
    const list = (res?.quotes || [])
      .map((s) =>
        String(s || '')
          .trim()
          .replace(/^[\d一二三四五]+[.、)\s]+/, '')
          .replace(/^[「“"']|[」”"']$/g, '')
          .trim()
      )
      .filter(Boolean)
      .slice(0, 5);
    if (list.length > 0) {
      return { quotes: list, aiPowered: true };
    }
  } catch {
    // fallback
  }
  return { quotes: fallback, aiPowered: false };
}

export async function generatePersonaDetails(ws, focus, engine) {
  const s1 = ws.steps[0]?.fields || {};
  const s2 = ws.steps[1]?.fields || {};
  const s3 = ws.steps[2]?.fields || {};
  const fallback = {
    职位: s2['访谈对象'] || s3['目标用户'] || s1['目标用户'] || '典型用户角色',
    行业: '工作坊研究场景',
    区域: '调研现场',
    用户描述: [
      s3['目标用户'] || s1['目标用户'] || '目标用户角色',
      `关注：${s3['核心需求'] || '核心任务推进'}`,
      `侧重：${focus}`,
      '依赖现场协作与信息确认',
      '面临时间与资源约束',
      '待补充更多访谈特征',
    ],
    目标和需求: [
      s3['核心需求'] || '高效完成关键任务',
      '提前识别风险与变化',
      '减少反复沟通成本',
      '获得清晰明确的依据',
      '明确责任与确认路径',
      '保留可追溯记录',
    ],
    行为与偏好: [
      s2['当时情境'] ? `情境：${s2['当时情境'].slice(0, 14)}` : '先查看现状与记录',
      '按轻重缓急排序处理',
      '遇到异常优先向关键人确认',
      '偏好直观可视的信息呈现',
      '重视交接清晰',
      '待通过更多访谈补充',
    ],
    痛点和挑战: [
      s1['遇到的问题'] || '关键信息分散难以对齐',
      '突发变化时判断时间紧',
      '沟通口径不一致',
      '缺少明确确认依据',
      '交接环节容易遗漏',
      '临时调整影响后续安排',
    ],
    动机: [
      '保障核心任务顺利完成',
      '减少失误与返工',
      '提升团队协作效率',
      '降低应急压力',
      '让决策有据可依',
      '改善日常体验',
    ],
    影响因素: [
      '可用资源与窗口',
      '任务截止时间',
      '信息更新时效',
      '团队分工与权限',
      '现场突发状况',
      '现有工具与流程',
    ],
  };

  if (!engine?.model) return { details: fallback, aiPowered: false };

  try {
    const res = await generateJSON({
      model: engine.model,
      port: engine.port,
      system: AIDT_SYSTEM,
      messages: [
        {
          role: 'user',
          content:
            `请根据以下已确认的工作坊调研证据，生成用户画像卡的 6 个便签板块（每个板块 6 条简短词条，每条 4-12 字），并给出简洁的职位、行业、区域：\n` +
            `- 画像名称：${s3['画像名称'] || ''}\n` +
            `- 画像侧重点：${focus}\n` +
            `- 核心需求：${s3['核心需求'] || ''}\n` +
            `- 目标用户：${s1['目标用户'] || ''}\n` +
            `- 具体场景：${s1['具体场景'] || ''}\n` +
            `- 遇到的问题：${s1['遇到的问题'] || ''}\n` +
            `- 访谈原话：${s2['一句原话'] || ''}\n` +
            `- 当时情境：${s2['当时情境'] || ''}`,
        },
      ],
      schema: {
        type: 'object',
        required: ['职位', '行业', '区域', '用户描述', '目标和需求', '行为与偏好', '痛点和挑战', '动机', '影响因素'],
        additionalProperties: false,
        properties: {
          职位: { type: 'string' },
          行业: { type: 'string' },
          区域: { type: 'string' },
          用户描述: { type: 'array', items: { type: 'string' } },
          目标和需求: { type: 'array', items: { type: 'string' } },
          行为与偏好: { type: 'array', items: { type: 'string' } },
          痛点和挑战: { type: 'array', items: { type: 'string' } },
          动机: { type: 'array', items: { type: 'string' } },
          影响因素: { type: 'array', items: { type: 'string' } },
        },
      },
      temperature: 0.35,
      numPredict: 900,
    });
    if (res && Array.isArray(res['用户描述']) && res['用户描述'].length >= 3) {
      return { details: res, aiPowered: true };
    }
  } catch {
    // fallback
  }
  return { details: fallback, aiPowered: false };
}

export async function generateHmwRewrites(fields, original, engine) {
  const who = fields['目标用户'] || '目标用户';
  const scene = fields['具体场景'] || '关键场景';
  const barrier = fields['核心阻碍'] || '核心阻碍';
  const result = fields['期望结果'] || '期望结果';

  const fallback = [
    `我们如何帮助${who}在${scene}中克服${barrier}，从而${result}？`,
    `在${scene}中，我们如何让${who}更容易${result}？`,
    `面对${barrier}，我们如何支持${who}在${scene}中${result}？`,
  ];

  if (!engine?.model) return { rewrites: fallback, aiPowered: false };

  try {
    const res = await generateJSON({
      model: engine.model,
      port: engine.port,
      system: AIDT_SYSTEM,
      messages: [
        {
          role: 'user',
          content:
            `学生提交了 HMW 原稿：「${original}」\n` +
            `背景要素：目标用户=${who}；具体场景=${scene}；核心阻碍=${barrier}；期望结果=${result}。\n` +
            `请提供 3 个开放式、不预设具体技术方案的 HMW 改写版本（每条以「我们如何……」或类似开放问句形式，以问号结尾）。`,
        },
      ],
      schema: {
        type: 'object',
        required: ['rewrites'],
        additionalProperties: false,
        properties: {
          rewrites: { type: 'array', items: { type: 'string' } },
        },
      },
      temperature: 0.4,
      numPredict: 400,
    });
    const list = (res?.rewrites || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 3);
    if (list.length === 3) return { rewrites: list, aiPowered: true };
  } catch {
    // fallback
  }
  return { rewrites: fallback, aiPowered: false };
}

export async function generateScamperQuestion(seed, method, hmw, engine) {
  const basePrompt = SCAMPER_PROMPTS[method] || '可以从这个角度怎么改造当前点子？';
  if (!engine?.model || !seed) {
    return { question: `${method}：${basePrompt}`, aiPowered: false };
  }
  try {
    const text = await generateText({
      model: engine.model,
      port: engine.port,
      system: AIDT_SYSTEM,
      messages: [
        {
          role: 'user',
          content:
            `本轮 HMW：${hmw || '未设定'}\n` +
            `当前改造起点点子：「${seed}」\n` +
            `所选 SCAMPER 维度：${method}（基本思路：${basePrompt}）\n` +
            `请针对这个点子，只提出 1 个具体、有启发性的追问（30-60 字），帮助小组想出改造变体。`,
        },
      ],
      temperature: 0.5,
      numPredict: 160,
    });
    if (text) return { question: text, aiPowered: true };
  } catch {
    // fallback
  }
  return { question: `${method}：${basePrompt}`, aiPowered: false };
}

export async function generateStoryboardPanels(ws, engine) {
  const s1 = ws.steps[0]?.fields || {};
  const s4 = ws.steps[3]?.fields || {};
  const s5 = ws.steps[4]?.fields || {};
  const fallback = [
    { title: '01 · 场景开启', desc: (s1['具体场景'] || '日常任务即将开始').slice(0, 14) },
    { title: '02 · 发现变化', desc: (s1['遇到的问题'] || '关键条件突然收紧').slice(0, 14) },
    { title: '03 · 陷入两难', desc: '原有方式难以快速确认' },
    { title: '04 · 打开方案', desc: (s4['一句话点子'] || '查看协同视图').slice(0, 14) },
    { title: '05 · 核对关键项', desc: '区分必须保留与可调整项' },
    { title: '06 · 找到可行窗口', desc: '比对备选方案与影响范围' },
    { title: '07 · 双方共同确认', desc: '明确确认人与变更记录' },
    { title: '08 · 按新计划执行', desc: '任务按确认窗口顺利推进' },
    { title: '09 · 完成并复盘', desc: '结果留痕，便于后续验证' },
  ];

  if (!engine?.model) return { panels: fallback, aiPowered: false };

  try {
    const res = await generateJSON({
      model: engine.model,
      port: engine.port,
      system: AIDT_SYSTEM,
      messages: [
        {
          role: 'user',
          content:
            `请为设计思维原型制作撰写九宫格故事板分镜（共 9 格，按故事发展顺序）：\n` +
            `- 目标用户与场景：${s1['目标用户'] || ''} / ${s1['具体场景'] || ''}\n` +
            `- 入选点子：${s4['一句话点子'] || ''}\n` +
            `- 使用过程：${s4['使用过程'] || ''}\n` +
            `- 原型用途：${s5['原型用途'] || ''}\n` +
            `- 展示图说明：${s5['展示图说明'] || ''}\n` +
            `要求：每格包含 title（格式如「01 · 简短标题」，不超过 12 字）和 desc（画面动作说明，不超过 14 字），共 9 格。`,
        },
      ],
      schema: {
        type: 'object',
        required: ['panels'],
        additionalProperties: false,
        properties: {
          panels: {
            type: 'array',
            items: {
              type: 'object',
              required: ['title', 'desc'],
              additionalProperties: false,
              properties: {
                title: { type: 'string' },
                desc: { type: 'string' },
              },
            },
          },
        },
      },
      temperature: 0.35,
      numPredict: 700,
    });
    const panels = (res?.panels || []).slice(0, 9);
    if (panels.length === 9) return { panels, aiPowered: true };
  } catch {
    // fallback
  }
  return { panels: fallback, aiPowered: false };
}

export async function generateFeedbackSynthesis(ws, engine) {
  const s6 = ws.steps[5]?.fields || {};
  const fb = s6['现场反馈'] || '';
  const imp = s6['本轮改进'] || '';
  const fallback = {
    positive: `现场记录：${fb || '用户认可核心流程方向'}`,
    negative: '待核对：部分状态或操作提示仍易混淆',
    question: '待追问：确认权限与边界条件是否清晰？',
    newIdea: imp ? `改进方向：${imp}` : '备选：在界面中前置展示关键约束',
  };

  if (!engine?.model || !fb) return { grid: fallback, aiPowered: false };

  try {
    const res = await generateJSON({
      model: engine.model,
      port: engine.port,
      system: AIDT_SYSTEM,
      messages: [
        {
          role: 'user',
          content:
            `请将小组提交的测试现场反馈整理进设计思维四格反馈表（严禁编造未出现的事实，未提及的象限请标明「待补充观察」）：\n` +
            `- 测试目标：${s6['测试目标'] || ''}\n` +
            `- 现场反馈：${fb}\n` +
            `- 本轮改进：${imp}`,
        },
      ],
      schema: {
        type: 'object',
        required: ['positive', 'negative', 'question', 'newIdea'],
        additionalProperties: false,
        properties: {
          positive: { type: 'string' },
          negative: { type: 'string' },
          question: { type: 'string' },
          newIdea: { type: 'string' },
        },
      },
      temperature: 0.25,
      numPredict: 450,
    });
    if (res?.positive && res?.negative) return { grid: res, aiPowered: true };
  } catch {
    // fallback
  }
  return { grid: fallback, aiPowered: false };
}

/**
 * Graph 2: Main step message handler.
 */
export async function processStepMessage(ws, stepIndex, rawValue, engine) {
  if (!isUnlocked(ws, stepIndex)) {
    return { error: `请先完成并确认第 0${stepIndex} 步，再进入当前步骤。` };
  }

  const value = String(rawValue || '').trim();
  if (!value) return { error: '请输入内容后再发送。' };

  const st = ws.steps[stepIndex];
  const reqKeys = STEP_REQUIRED[stepIndex];
  let aiPowered = false;

  // Step 04 has its own Crazy 8s -> SCAMPER -> Vote -> Usage -> Test flow
  if (stepIndex === 3) {
    const flow = st.ideas;
    const fieldMap = {
      sketch: '速写点子',
      scamper: '改造点子',
      usage: '使用过程',
      test: '最想验证什么',
    };
    const field = fieldMap[flow.phase];
    if (!field) {
      return { reply: '请先在卡片中选择当前阶段操作。', aiPowered: false };
    }
    const detail = value.replace(new RegExp(`^${field}[：:]\\s*`), '').trim();
    if (!detail) return { error: '请输入具体内容。' };

    let reply = '';
    if (flow.phase === 'sketch') {
      flow.sketches.push(detail);
      reply = '已记录这一项速写点子。可继续分享其他速写，或选一个作为 SCAMPER 改造起点。';
    } else if (flow.phase === 'scamper') {
      flow.variants.push({ method: flow.method, detail });
      reply = `已记录「${flow.method}」的改造变体。可换一个 SCAMPER 维度继续深化，或点击进入小组投票。`;
    } else if (flow.phase === 'usage') {
      st.fields['使用过程'] = detail;
      flow.phase = 'test';
      reply = '已记录使用过程。请再提交一个「最想验证什么」，说明原型要验证的核心问题。';
    } else if (flow.phase === 'test') {
      st.fields['最想验证什么'] = detail;
      flow.phase = 'ready';
      st.canConfirm = true;
      reply = '资料齐备。确认后，右侧会输出点子描述单（4-1），并解锁第 05 步「制作原型」。';
    }
    st.notes.push({ value, reply, aiPowered: false, timestamp: new Date().toISOString() });
    return { reply, aiPowered: false };
  }

  // Special commands before field extraction
  if (!st.confirmed) {
    const editTopic = value.match(/^修改命题\s*([1-3])[：:]\s*(.+)$/);
    const customTopic = value.match(/^自拟命题[：:]\s*(.+)$/);
    if (stepIndex === 0 && st.candidates && (editTopic || customTopic)) {
      const idx = editTopic ? Number(editTopic[1]) - 1 : 3;
      st.candidates[idx] = (editTopic ? editTopic[2] : customTopic[1]).trim();
      const reply = '已更新候选命题。请点击下方按钮选定要确认的本轮命题。';
      st.notes.push({ value, reply, aiPowered: false, timestamp: new Date().toISOString() });
      return { reply, aiPowered: false };
    }

    if (stepIndex === 1 && !st.ready && /^学生拟题[：:]/.test(value)) {
      const q = value.replace(/^学生拟题[：:]\s*/, '').trim();
      if (q) {
        st.studentQuestion = q;
        if (st.guideDraft) {
          st.guideDraft['主要问题'] = `${q}\n${st.guideDraft['主要问题']}`;
          st.guideVersion = (st.guideVersion || 1) + 1;
        }
        const reply = '已记录学生拟题，将随主要问题一起核对。';
        st.notes.push({ value, reply, aiPowered: false, timestamp: new Date().toISOString() });
        return { reply, aiPowered: false };
      }
    }

    const hmwOrig = value.match(/^HMW\s*原稿[：:]\s*(.+)$/i);
    if (stepIndex === 2 && st.personaChosen && hmwOrig) {
      st.hmwOriginal = hmwOrig[1].trim();
      st.hmwChoice = null;
      const gen = await generateHmwRewrites(st.fields, st.hmwOriginal, engine);
      st.hmwRewrites = gen.rewrites;
      aiPowered = gen.aiPowered;
      const reply =
        (aiPowered ? '本地模型已基于你的原稿生成 3 个改写候选。' : '已生成 3 个 HMW 改写候选。') +
        '请对比原稿与改写版本，选定本轮 HMW。';
      st.notes.push({ value, reply, aiPowered, timestamp: new Date().toISOString() });
      return { reply, aiPowered };
    }

    if (stepIndex === 5 && st.fields['测试目标'] && !st.ready) {
      const reply = '请先点击「确认测试材料」导出问题清单与空白四格反馈表，再提交现场反馈。';
      st.notes.push({ value, reply, aiPowered: false, timestamp: new Date().toISOString() });
      return { reply, aiPowered: false };
    }
  }

  // Step 02 special branches when guideDraft exists or interview guide already confirmed
  if (stepIndex === 1 && st.guideDraft && !st.ready) {
    const revMatch = value.match(/^(修改主要问题|修改扩展问题)[：:]\s*(.+)$/s);
    if (revMatch) {
      const target = revMatch[1] === '修改扩展问题' ? '扩展问题' : '主要问题';
      st.guideDraft[target] = revMatch[2].trim();
      st.guideVersion = (st.guideVersion || 1) + 1;
      const reply = `已更新${target}（V${st.guideVersion}）。请核对两栏问题，满意后点击「确认访谈提纲」。`;
      st.notes.push({ value, reply, aiPowered: false, timestamp: new Date().toISOString() });
      return { reply, aiPowered: false };
    }
    if (engine?.model && !/确认|生成/.test(value)) {
      // Allow natural language revision of the guide via local LLM
      try {
        const res = await generateJSON({
          model: engine.model,
          port: engine.port,
          system: AIDT_SYSTEM,
          messages: [
            {
              role: 'user',
              content:
                `当前访谈提纲：\n主要问题：\n${st.guideDraft['主要问题']}\n扩展问题：\n${st.guideDraft['扩展问题']}\n` +
                `学生修改意见：「${value}」\n请按意见调整并输出更新后的 main_questions 和 followup_questions（数组，不带编号）。`,
            },
          ],
          schema: {
            type: 'object',
            required: ['main_questions', 'followup_questions'],
            additionalProperties: false,
            properties: {
              main_questions: { type: 'array', items: { type: 'string' } },
              followup_questions: { type: 'array', items: { type: 'string' } },
            },
          },
          temperature: 0.3,
          numPredict: 600,
        });
        if (res?.main_questions?.length && res?.followup_questions?.length) {
          st.guideDraft['主要问题'] = res.main_questions.join('\n');
          st.guideDraft['扩展问题'] = res.followup_questions.join('\n');
          st.guideVersion = (st.guideVersion || 1) + 1;
          const reply = `本地模型已按反馈更新访谈提纲（V${st.guideVersion}）。请复核后点击「确认访谈提纲」。`;
          st.notes.push({ value, reply, aiPowered: true, timestamp: new Date().toISOString() });
          return { reply, aiPowered: true };
        }
      } catch {
        // fall through
      }
    }
    const reply = '请指出要修改哪栏并提供新问题（如「修改扩展问题：如果判断失误，会发生什么？」），或直接点击「确认访谈提纲」。';
    st.notes.push({ value, reply, aiPowered: false, timestamp: new Date().toISOString() });
    return { reply, aiPowered: false };
  }

  if (stepIndex === 1 && st.ready) {
    // Phase B of Step 02: collecting 一句原话 & 当时情境
    const discoveryKeys = ['一句原话', '当时情境'];
    let extracted = parseExplicitFields(value, discoveryKeys);
    if (!Object.keys(extracted).length && engine?.model && !/确认|生成/.test(value)) {
      const llmExtracted = await extractFieldsWithLLM(
        value,
        discoveryKeys,
        st.fields,
        '02 共情用户 · 人物发现卡',
        engine
      );
      if (llmExtracted && Object.keys(llmExtracted).length) {
        extracted = llmExtracted;
        aiPowered = true;
      }
    }
    let changed = false;
    for (const [k, v] of Object.entries(extracted)) {
      st.fields[k] = v;
      changed = true;
    }
    const nextMissing = discoveryKeys.find((k) => !st.fields[k]);
    let reply = '';
    if (nextMissing) {
      const got = discoveryKeys.filter((k) => st.fields[k]);
      reply =
        (got.length ? `已记录：${got.map((k) => `${k}是「${st.fields[k]}」`).join('；')}。` : '') +
        `请继续提交「${nextMissing}：具体内容」。`;
    } else if (changed) {
      if (st.confirmed) invalidateDownstream(ws, 1);
      st.confirmed = false;
      st.canConfirm = true;
      reply = '访谈原话与情境已齐备（还可上传现场照片）。右侧已生成人物发现卡（2-2），核对后请确认本步。';
    } else {
      st.canConfirm = true;
      reply = '访谈材料已齐，可核对右侧人物发现卡并确认本步。';
    }
    st.notes.push({ value, reply, aiPowered, timestamp: new Date().toISOString() });
    return { reply, aiPowered, generateDiscoveryCard: !nextMissing };
  }

  // Standard field extraction (explicit first, then local LLM natural-language extraction)
  let extracted = parseExplicitFields(value, reqKeys);
  if (!Object.keys(extracted).length && engine?.model && !/^(确认|生成|确认生成产物)$/.test(value)) {
    const stepNames = [
      '01 理解与提出问题',
      '02 共情用户',
      '03 综合与定义',
      '04 创意发散',
      '05 制作原型',
      '06 测试与迭代',
    ];
    const llmExtracted = await extractFieldsWithLLM(
      value,
      reqKeys,
      st.fields,
      stepNames[stepIndex],
      engine
    );
    if (llmExtracted && Object.keys(llmExtracted).length) {
      extracted = llmExtracted;
      aiPowered = true;
    }
  }

  let changed = false;
  for (const [k, v] of Object.entries(extracted)) {
    st.fields[k] = v;
    changed = true;
  }

  const missing = reqKeys.filter((k) => !st.fields[k]);
  let reply = '';

  if (stepIndex === 0) {
    if (missing.length) {
      const supplied = reqKeys.filter((k) => st.fields[k]);
      reply =
        (supplied.length ? `已记录：${supplied.map((k) => `${k}是「${st.fields[k]}」`).join('；')}。` : '') +
        `还需要补充：${missing.join('、')}。请先告诉我「${missing[0]}」。`;
    } else {
      const gen = await generateStep1Candidates(st.fields, engine);
      st.candidates = gen.candidates;
      aiPowered = aiPowered || gen.aiPowered;
      reply =
        (gen.aiPowered ? '本地模型已结合小组材料给出 3 个不同研究角度的候选命题。' : '可以从三个角度研究。') +
        '请比较后点选一个作为本轮命题，也可发送「修改命题 N：……」或「自拟命题：……」。';
    }
  } else if (stepIndex === 1) {
    if (!ws.steps[0]?.chosen) {
      reply = '请先返回总览进入第 01 步，选择并确认本轮命题。';
    } else if (missing.length) {
      reply = `还需要补充：${missing.join('、')}。例如「${missing[0]}：具体内容」。`;
    } else {
      const gen = await generateStep2Guide(
        ws.steps[0].chosen,
        st.fields['访谈对象'],
        st.fields['想了解什么'],
        st.studentQuestion,
        engine
      );
      st.guideDraft = gen.draft;
      st.guideVersion = 1;
      aiPowered = aiPowered || gen.aiPowered;
      reply =
        (gen.aiPowered ? `本地模型已为「${st.fields['访谈对象']}」拟好两栏访谈提纲草稿。` : `已为${st.fields['访谈对象']}拟好两栏问题。`) +
        '你可以在对话里要求修改，满意后点击「确认访谈提纲」。';
    }
  } else {
    if (missing.length) {
      const recognized = reqKeys.filter((k) => st.fields[k]);
      reply =
        (recognized.length ? `已记录：${recognized.map((k) => `${k}是「${st.fields[k]}」`).join('；')}。` : '') +
        (/确认|生成/.test(value) ? '已检查现有材料。' : '已记录本轮材料。') +
        `还需要补充：${missing.join('、')}。请先提交「${missing[0]}：具体内容」。`;
    } else {
      if (changed) {
        if (st.confirmed) invalidateDownstream(ws, stepIndex);
        if (stepIndex !== 5) {
          st.ready = false;
        }
        st.confirmed = false;
      }
      st.canConfirm = true;
      if (stepIndex === 5) {
        const syn = await generateFeedbackSynthesis(ws, engine);
        st.feedbackGrid = syn.grid;
        aiPowered = aiPowered || syn.aiPowered;
        reply =
          (syn.aiPowered ? '本地模型已汇总现场反馈并整理四格表与迭代记录卡。' : '已汇总测试反馈与改进清单。') +
          '核对无误后请点击「确认本步成果」，解锁第 07 步生成项目报告。';
      } else if (stepIndex === 2) {
        reply = st.personaChosen
          ? '核心字段已齐备。请发送「HMW 原稿：……」，再与改写候选对比选定 HMW。'
          : '核心字段已齐备。请先在下方选择用户画像侧重点，再撰写 HMW 原稿。';
      } else if (stepIndex === 4) {
        reply = '原型用途与展示图说明已齐备。请在下方选择原型类型（UI 示意 / 设施概念 / 九宫格故事板）。';
      } else {
        reply = st.ready
          ? '本步已输出。可在右侧查看和编辑模板。'
          : '所需信息已齐。请核对对话中的内容，确认后会在右侧生成模板。';
      }
    }
  }

  st.notes.push({ value, reply, aiPowered, timestamp: new Date().toISOString() });
  return { reply, aiPowered };
}

export const REPORT_OUTLINE = [
  [
    '一、项目背景',
    [
      ['1.1 项目缘起与选题动机', '围绕本轮工作坊选定命题，说明研究切口与现实意义。'],
      ['1.2 项目目标与预期价值', '说明希望通过设计达成的核心价值与用户改善。'],
      ['1.3 项目范围、周期与资源条件', '界定本轮覆盖的场景、角色与工作条件。'],
    ],
  ],
  [
    '二、团队介绍',
    [
      ['2.1 团队成员与专业背景', '待小组补充成员姓名、专业背景与优势领域。'],
      ['2.2 成员分工与优势互补', '按研究、定义、构思、原型、测试核对分工。'],
      ['2.3 团队协作方式与决策机制', '说明小组独立发散、归类投票与共同确认的协作方式。'],
    ],
  ],
  [
    '三、用户与问题',
    [
      ['3.1 目标用户与典型使用场景', '描述目标用户角色及问题发生的关键时刻。'],
      ['3.2 用户面临的困难与现有应对方式', '说明核心阻碍与当前应对方式的局限。'],
      ['3.3 调研证据与核心需求', '引用访谈原话、现场情境与提炼出的核心需求。'],
      ['3.4 核心设计问题与成功标准', '呈现确认版 HMW 问题与本轮验证标准。'],
    ],
  ],
  [
    '四、项目过程',
    [
      ['4.1 共情：通过访谈与观察了解用户经历', '回顾访谈提纲与现场发现卡的采集过程。'],
      ['4.2 定义：从调研发现中提炼设计挑战', '回顾用户画像侧重点与 HMW 的收敛过程。'],
      ['4.3 构思：提出备选方案并说明取舍依据', '回顾 Crazy 8s、SCAMPER 改造与投票取舍。'],
      ['4.4 原型：将关键想法转化为可体验的样稿或模型', '说明原型类型、用途与核心展示内容。'],
      ['4.5 测试：观察用户表现，根据反馈修改并复测', '总结现场测试反馈与本轮优先改进清单。'],
      ['4.6 实施：在真实场景中试点与交付', '说明实施进展、试点条件或待推进计划。'],
    ],
  ],
  [
    '五、成果与影响',
    [
      ['5.1 最终设计成果与使用方式', '汇总本轮核心产物与用户使用流程。'],
      ['5.2 目标达成情况与成效证据', '对照测试目标说明当前可核对的证据与待验证项。'],
      ['5.3 对用户及相关参与者的实际影响', '评估潜在价值并说明后续取证指标。'],
      ['5.4 成果的适用范围与延续条件', '明确成果适用边界与持续运行前提。'],
    ],
  ],
  [
    '六、团队反思',
    [
      ['6.1 关键转折与团队认知的变化', '回顾工作坊过程中团队对问题理解的关键转变。'],
      ['6.2 团队协作中的收获与不足', '总结协作经验与待改进之处。'],
      ['6.3 成员个人贡献与能力成长', '待团队成员结合个人负责产物补录成长收获。'],
      ['6.4 再做一次时会保留的方法与改进的做法', '沉淀值得保留的方法与下一轮优先优化方向。'],
    ],
  ],
];

export async function generateProjectReport(ws, { useLocalModel = true, engine = null } = {}) {
  if (!isUnlocked(ws, 7)) {
    throw new Error('请先完成并确认前六步，再生成项目报告。');
  }

  const s = ws.steps.map((x) => x.fields || {});
  const facts = ws.report?.facts || {};

  const contextSummary = {
    项目名称: ws.title,
    第01步_本轮命题: ws.steps[0].chosen || s[0]['本轮命题'] || '',
    第01步_目标用户: s[0]['目标用户'] || '',
    第01步_具体场景: s[0]['具体场景'] || '',
    第01步_遇到的问题: s[0]['遇到的问题'] || '',
    第02步_访谈对象: s[1]['访谈对象'] || '',
    第02步_主要问题: s[1]['主要问题'] || '',
    第02步_一句原话: s[1]['一句原话'] || '',
    第02步_当时情境: s[1]['当时情境'] || '',
    第03步_画像名称: s[2]['画像名称'] || '',
    第03步_画像侧重点: ws.steps[2].personaChosen || '',
    第03步_核心需求: s[2]['核心需求'] || '',
    第03步_核心阻碍: s[2]['核心阻碍'] || '',
    第03步_期望结果: s[2]['期望结果'] || '',
    第03步_确认HMW: ws.steps[2].hmwChoice || '',
    第04步_入选点子: s[3]['一句话点子'] || '',
    第04步_使用过程: s[3]['使用过程'] || '',
    第04步_验证目标: s[3]['最想验证什么'] || '',
    第05步_原型用途: s[4]['原型用途'] || '',
    第05步_展示图说明: s[4]['展示图说明'] || '',
    第06步_测试目标: s[5]['测试目标'] || '',
    第06步_现场反馈: s[5]['现场反馈'] || '',
    第06步_本轮改进: s[5]['本轮改进'] || '',
    补充_团队成员与分工: facts['2.1'] || '待补',
    补充_实施或试点进展: facts['4.6'] || '待补',
    补充_成效与证据: facts['5.2'] || '待补',
  };

  if (useLocalModel && engine?.model) {
    try {
      const outlineText = REPORT_OUTLINE.map(
        ([chap, secs]) => `## ${chap}\n${secs.map(([t]) => `### ${t}`).join('\n')}`
      ).join('\n\n');

      const md = await generateText({
        model: engine.model,
        port: engine.port,
        system:
          AIDT_SYSTEM +
          '你正在撰写《学生设计思维项目报告》（Markdown 格式）。' +
          '必须严格按照给定的六章与全部小节标题撰写，忠实引用已确认的工作坊成果，' +
          '对于标注为「待补」或未提供的信息请如实写明「待小组补充」，绝不虚构数据、人名或实测成效。',
        messages: [
          {
            role: 'user',
            content:
              `请根据以下已确认的 AIDT 工作坊六步成果，按大纲撰写完整中文 Markdown 项目报告（以「# 学生设计思维项目报告」开头，每节 2-4 句精炼论述）：\n\n` +
              `【已确认工作坊成果】\n${JSON.stringify(contextSummary, null, 2)}\n\n` +
              `【必须严格保留的六章大纲】\n${outlineText}`,
          },
        ],
        temperature: 0.25,
        numPredict: 2600,
      });

      if (md && md.includes('一、项目背景') && md.includes('六、团队反思')) {
        return { markdown: md, aiPowered: true };
      }
    } catch {
      // fall through to structured assembly
    }
  }

  // Deterministic grounded fallback
  const links = {
    '1.1': `本轮工作坊聚焦命题「${contextSummary.第01步_本轮命题 || '待补充'}」，针对${contextSummary.第01步_目标用户}在${contextSummary.第01步_具体场景}中面临的「${contextSummary.第01步_遇到的问题}」展开研究。`,
    '1.2': `项目旨在帮助${contextSummary.第01步_目标用户}实现「${contextSummary.第03步_期望结果 || '期望改善'}」，并围绕「${contextSummary.第04步_入选点子 || '核心方案'}」形成可验证的设计原型。`,
    '1.3': `本轮覆盖场景为「${contextSummary.第01步_具体场景}」，依托中国传媒大学设计思维学院 AIDT 七步工作坊模板完成从共情到测试的完整闭环。具体课程周期与外部资源条件待小组补充。`,
    '2.1': facts['2.1'] && facts['2.1'] !== '待补' ? facts['2.1'] : '待小组补充团队成员姓名、专业背景与各自擅长领域。',
    '2.2': facts['2.1'] && facts['2.1'] !== '待补' ? `小组分工参考：${facts['2.1']}。建议按研究、定义、构思、原型、测试五个环节进一步核对交付责任。` : '建议按访谈研究、画像与 HMW 定义、创意发散、原型制作与测试记录明确成员分工（待补充）。',
    '2.3': '小组采用「先独立构思，再分享归类与投票」的协作方式，借助本地 AI 助手梳理候选方案，并由小组成员共同确认每一步的关键产物。',
    '3.1': `目标用户为${contextSummary.第01步_目标用户}，典型使用场景发生在「${contextSummary.第01步_具体场景}」。`,
    '3.2': `用户在上述场景中遇到的主要困难是「${contextSummary.第01步_遇到的问题}」，核心阻碍表现为「${contextSummary.第03步_核心阻碍 || '待核实'}」。`,
    '3.3': `针对「${contextSummary.第02步_访谈对象}」的共情访谈记录到关键原话：「${contextSummary.第02步_一句原话 || '待补充'}」（当时情境：${contextSummary.第02步_当时情境 || '待补充'}）。由此提炼出核心需求：${contextSummary.第03步_核心需求 || '待补充'}。`,
    '3.4': `本轮确认的 HMW 问题为：${contextSummary.第03步_确认HMW || '待补充'}。测试验证重点为：${contextSummary.第06步_测试目标 || contextSummary.第04步_验证目标 || '待补充'}。`,
    '4.1': `围绕「${contextSummary.第02步_访谈对象}」拟定了主要问题与扩展问题两栏提纲，开展访谈并形成人物发现卡（2-2）。`,
    '4.2': `结合发现卡证据建立用户画像「${contextSummary.第03步_画像名称}」（侧重点：${contextSummary.第03步_画像侧重点 || '未设定'}），收敛出本轮 HMW 问题定义卡（3-2）。`,
    '4.3': `通过 Crazy 8s 独立速写与 SCAMPER 维度改造，小组投票选定方案：「${contextSummary.第04步_入选点子}」，核心使用流程为「${contextSummary.第04步_使用过程}」。`,
    '4.4': `原型用途为「${contextSummary.第05步_原型用途}」，展示图说明：「${contextSummary.第05步_展示图说明}」。`,
    '4.5': `围绕测试目标「${contextSummary.第06步_测试目标}」收集到的现场反馈为：「${contextSummary.第06步_现场反馈}」。本轮确定优先改进项：「${contextSummary.第06步_本轮改进}」。`,
    '4.6': facts['4.6'] && facts['4.6'] !== '待补' ? facts['4.6'] : '当前已完成工作坊原型测试与迭代清单整理，真实场景试点与交付条件待小组后续补充。',
    '5.1': `本轮共形成 10 份结构化设计思维产物卡片（1-1 至 6-3），最终方案为「${contextSummary.第04步_入选点子}」，使用方式：${contextSummary.第04步_使用过程}。`,
    '5.2': facts['5.2'] && facts['5.2'] !== '待补' ? facts['5.2'] : `已围绕「${contextSummary.第06步_测试目标}」取得初步现场反馈（「${contextSummary.第06步_现场反馈}」），量化成效与复测证据待补充。`,
    '5.3': `方案预期可帮助${contextSummary.第01步_目标用户}在${contextSummary.第01步_具体场景}中降低沟通与决策成本，实际影响需在下一轮复测中继续取证。`,
    '5.4': '本成果适用于具有相似角色与协作约束的典型场景，延续落地需进一步明确数据来源、角色权限与异常回退机制。',
    '6.1': `从最初关注「${contextSummary.第01步_遇到的问题}」，到通过共情与定义聚焦「${contextSummary.第03步_核心阻碍}」，团队对真实用户痛点的理解更加具体。`,
    '6.2': '七步工作坊的逐项确认机制帮助小组保持证据链完整；后续可进一步扩大真实访谈样本并增加现场复测轮次。',
    '6.3': '待团队成员按本人负责的环节补充个人贡献与能力成长反思。',
    '6.4': `保留独立速写、SCAMPER 深化与四格反馈法；下一轮将优先落实本轮改进项：「${contextSummary.第06步_本轮改进}」。`,
  };

  const md = [
    '# 学生设计思维项目报告',
    ...REPORT_OUTLINE.flatMap(([chap, secs]) => [
      `## ${chap}`,
      ...secs.flatMap(([title]) => {
        const key = title.split(' ')[0];
        return [`### ${title}`, links[key] || '待小组补充本节材料。'];
      }),
    ]),
  ].join('\n\n');

  return { markdown: md, aiPowered: false };
}
