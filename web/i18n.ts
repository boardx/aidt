export type Lang = 'zh' | 'en';

const STORAGE_KEY = 'aidt_lang_v1';

function detectInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {}
  try {
    const nav = (navigator.language || (navigator.languages && navigator.languages[0]) || 'zh-CN').toLowerCase();
    return nav.startsWith('zh') ? 'zh' : 'en';
  } catch {
    return 'zh';
  }
}

let currentLang: Lang = detectInitialLang();

export function getLang(): Lang {
  return currentLang;
}

export function isEn(): boolean {
  return currentLang === 'en';
}

export function getSpeechLocale(): string {
  return currentLang === 'en' ? 'en-US' : 'zh-CN';
}

export function setLang(lang: Lang) {
  currentLang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {}
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.title =
      lang === 'en'
        ? 'AIDT 7-Step Design Thinking Workshop · Powered by WorkspaceX'
        : 'AIDT 七步工作坊 · 中国传媒大学设计思维学院';
  }
}

// Initialize document lang/title on load
setLang(currentLang);

export function t(zh: string, en: string): string {
  return currentLang === 'en' ? en : zh;
}

export const STEP_META_EN: Array<{
  title: string;
  subtitle: string;
  prompt: string;
  tableAction: string;
}> = [
  {
    title: 'Understand & Frame the Problem',
    subtitle: 'Pick a real-world research direction from three candidate propositions.',
    prompt: 'Share your team’s Target User, Specific Context, and Core Problem — or speak directly to the facilitator.',
    tableAction: '📌 Tabletop Activity: Each member writes Target User, Context, and Problem on 3 sticky notes, clusters them on the whiteboard, then shares with the facilitator.',
  },
  {
    title: 'Empathize with Users',
    subtitle: 'Design a two-column interview guide, record real interviews, and build a Participant Discovery Card.',
    prompt: 'First define your Interviewee and Interview Goal to generate the guide, then record the interview and select the strongest user quote.',
    tableAction: '📌 Tabletop Activity: Finalize your interview guide on the whiteboard, conduct & record the real interview, then highlight the most striking user quote.',
  },
  {
    title: 'Synthesize & Define',
    subtitle: 'Distill interview evidence into an A1 Landscape User Persona and an open-ended HMW statement.',
    prompt: 'Review the core persona fields, choose a persona focus, then share your How Might We (HMW) draft.',
    tableAction: '📌 Tabletop Activity: Sketch user needs and obstacles together on the whiteboard and co-write 2–3 open-ended HMW questions.',
  },
  {
    title: 'Ideate Solutions',
    subtitle: 'Run 3 structured ideation rounds, vote for your Top 3 in 1 photo, and pick 1 concept card for prototyping.',
    prompt: '① Crazy 8s (8m solo sketch + 10m team share) → ② 30-Min Whiteboard Sticky-Note Brainstorm (IDEO rules, fresh recording) → ③ Optional SCAMPER → ④ Vote Top 3, upload 1 combined photo to generate 3 Idea Cards, and pick 1.',
    tableAction: '📌 Tabletop Activity: Fold an A4 sheet into 8 panels for 8-minute rapid sketching, post on the whiteboard, and dot-vote for 1 winning idea.',
  },
  {
    title: 'Prototype',
    subtitle: 'Turn the chosen idea into a testable visual prototype or 9-panel storyboard.',
    prompt: 'Describe the prototype purpose and key visual elements, then choose a prototype format or generate visuals locally.',
    tableAction: '📌 Tabletop Activity: Draw a low-fidelity UI sketch or 9-panel storyboard on the whiteboard/paper and upload a photo.',
  },
  {
    title: 'Test & Iterate',
    subtitle: 'Test with a clear goal and turn live feedback into prioritized improvements.',
    prompt: 'Confirm your testing goal, run the test with real users, then share live feedback and this round’s top improvements.',
    tableAction: '📌 Tabletop Activity: Walk testers through the prototype and sort sticky notes into the 4-quadrant Feedback Grid (+, −, ?, ✦).',
  },
];

export const ACTIVITY_SPEC_EN: Array<{
  title: string;
  guideTip: string;
  photoPrompt: string;
}> = [
  {
    title: '5-Min Problem Framing & Sticky-Note Clustering',
    guideTip: 'Each member writes Target User, Context, and Problem on 3 sticky notes and clusters them on the whiteboard.',
    photoPrompt: 'Take a photo of your clustered Problem sticky notes on the whiteboard and upload it here.',
  },
  {
    title: '8-Min Field Interview & Quote Debrief',
    guideTip: 'Conduct or debrief your real interview and capture striking user quotes and observed behaviors.',
    photoPrompt: 'Upload a photo of your interview scene or handwritten interview sticky-note wall.',
  },
  {
    title: '6-Min Persona & HMW Co-Creation',
    guideTip: 'Map key user pains and goals on the whiteboard and draft 2–3 open-ended HMW statements.',
    photoPrompt: 'Upload a photo of your team’s Persona & HMW whiteboard.',
  },
  {
    title: '8-Min Crazy 8s Brainstorm & Dot-Voting',
    guideTip: 'Sketch 8 rapid ideas on folded A4 paper, pin them to the whiteboard, and dot-vote on 1 winning concept.',
    photoPrompt: 'Upload photos of your Crazy 8s sketches and whiteboard voting results.',
  },
  {
    title: '10-Min Low-Fidelity Prototype Co-Creation',
    guideTip: 'Sketch a testable interface or 9-panel storyboard showing the key user flow.',
    photoPrompt: 'Upload photos of your hand-drawn prototype or storyboard.',
  },
  {
    title: '6-Min User Testing & 4-Quadrant Feedback Grid',
    guideTip: 'Observe testers using your prototype and sort feedback into +, −, ?, and ✦ sticky notes.',
    photoPrompt: 'Upload a photo of your 4-quadrant Feedback Grid whiteboard.',
  },
];

export const FIELD_LABELS_EN: Record<string, string> = {
  // Step 1: Problem Framing
  目标用户: 'Target User',
  具体场景: 'Specific Context',
  遇到的问题: 'Core Problem',
  核心问题: 'Core Problem',
  本轮命题: 'Chosen Proposition',
  为什么值得研究: 'Why It Matters',
  仍需了解什么: 'Still Need to Learn',
  // Step 2: Empathize
  访谈对象: 'Interviewee',
  想了解什么: 'Interview Goal',
  访谈目的: 'Interview Goal',
  主要问题: 'Core Questions',
  扩展问题: 'Follow-up Questions',
  一句原话: 'Key User Quote',
  用户原话: 'Key User Quote',
  学生选出的一句原话: 'Selected User Quote',
  当时情境: 'What Happened',
  当时发生了什么: 'What Happened',
  观察到的行为: 'Observed Behavior',
  主要行为: 'Key Behaviors',
  核心痛点: 'Core Pain Points',
  现场照片或情境图: 'Field Photo or Context Sketch',
  // Step 3: Synthesize & Define
  画像名称: 'Persona Name',
  人物姓名与背景: 'Persona Name & Background',
  核心需求: 'Core Needs',
  核心阻碍: 'Core Obstacles',
  主要障碍: 'Main Obstacles',
  期望结果: 'Desired Outcome',
  HMW问题: 'HMW Question',
  'HMW 问题': 'HMW Question',
  姓名: 'Name',
  性别: 'Gender',
  年龄: 'Age',
  职位: 'Role / Occupation',
  行业: 'Industry',
  区域: 'Region',
  教育水平: 'Education',
  家庭情况: 'Family',
  收入水平: 'Income',
  用户描述: 'User Bio',
  目标和需求: 'Goals & Needs',
  行为与偏好: 'Behaviors & Preferences',
  痛点和挑战: 'Pains & Challenges',
  动机: 'Motivations',
  影响因素: 'Influences',
  '目标用户 / 对象': 'Target User',
  '具体场景 / 关键时刻': 'Specific Context / Key Moment',
  '核心痛点 / 阻碍': 'Core Pain / Obstacle',
  '期望结果 / 创造价值': 'Desired Outcome / Value',
  // Step 4: Ideate
  一句话点子: 'One-Line Idea',
  核心特点: 'Key Features',
  使用过程: 'User Flow',
  用户会怎样使用: 'How Users Will Use It',
  '如何回应本轮 HMW': 'How It Answers HMW',
  最想验证什么: 'Key Hypothesis to Test',
  贴纸照片或草图: 'Sticky-Note Photo or Sketch',
  // Step 5: Prototype
  原型用途: 'Prototype Purpose',
  展示图说明: 'Visual Explanation',
  // Step 6: Test & Iterate
  测试目标: 'Testing Goal',
  测试目的: 'Testing Goal',
  本轮唯一测试目标: 'Single Testing Goal for This Round',
  使用的原型版本: 'Prototype Version Used',
  要请参与者做什么: 'Tasks for Participants',
  要问的问题: 'Questions to Ask',
  现场观察重点: 'Key Observation Focus',
  现场反馈: 'Live Feedback',
  测试反馈: 'Test Feedback',
  本轮改进: 'Key Improvements',
  改进要点: 'Key Improvements',
  '＋ 有效的地方': '+ What Worked',
  '− 不顺的地方': '− What Struggled',
  '？ 疑问': '? Questions',
  '✦ 新点子': '✦ New Ideas',
  测试发现与证据: 'Test Findings & Evidence',
  当前要改进的列表: 'Priority Improvements List',
};

export function tField(zhKey: string): string {
  if (!isEn()) return zhKey;
  return FIELD_LABELS_EN[zhKey] || zhKey;
}

export const ARTIFACT_TITLES_EN: Record<string, string> = {
  问题方向卡: 'Problem Direction Card',
  问题定义卡: 'Problem Definition Card',
  访谈提纲: 'Interview Guide',
  访谈指南: 'Interview Guide',
  人物发现卡: 'Participant Discovery Card',
  用户画像卡: 'User Persona Card',
  人物画像卡: 'User Persona Card',
  'HMW 问题定义卡': 'HMW Question Card',
  HMW问题卡: 'HMW Question Card',
  点子描述单: 'Idea Concept Card',
  疯狂八分钟与点子方案卡: 'Crazy 8s & Idea Concept Card',
  原型展示板: 'Prototype Board',
  测试问题清单: 'Test Checklist',
  四格反馈表: 'Feedback Capture Grid',
  迭代记录卡: 'Iteration Record Card',
  测试反馈与迭代卡: 'Test Feedback & Iteration Card',
  项目总结海报: 'Project Summary Poster',
};

export function tArtifactTitle(zhTitle: string): string {
  if (!isEn()) return zhTitle;
  return ARTIFACT_TITLES_EN[zhTitle] || zhTitle;
}

export const SCAMPER_METHODS_EN: Record<string, string> = {
  'S · 替换': 'S · Substitute',
  'C · 组合': 'C · Combine',
  'A · 借鉴': 'A · Adapt',
  'M · 调整': 'M · Modify',
  'P · 转作他用': 'P · Put to Another Use',
  'E · 去除': 'E · Eliminate',
  'R · 反转或重排': 'R · Reverse / Rearrange',
};

export function tScamper(zhMethod: string): string {
  if (!isEn()) return zhMethod;
  return SCAMPER_METHODS_EN[zhMethod] || zhMethod;
}
