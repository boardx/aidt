// AIDT Learning Hub (DT Academy) — Publication-grade bilingual Design Thinking data & custom SVG illustrations

export interface BiText {
  zh: string;
  en: string;
}

export interface HistoryMilestone {
  id: string;
  year: string;
  title: BiText;
  figure: BiText;
  summary: BiText;
  impact: BiText;
  quote?: BiText;
  whyNow?: BiText;
  accent: string;
}

export interface MindsetItem {
  id: string;
  num: string;
  title: BiText;
  tagline: BiText;
  desc: BiText;
  doTip: BiText;
  dontTip: BiText;
  metaphor?: BiText;
  badDialogue?: BiText;
  goodDialogue?: BiText;
  iconSvg: string;
  color: string;
}

export interface MethodToolItem {
  id: string;
  stepIndex: number;
  stepBadge: BiText;
  name: BiText;
  duration: BiText;
  difficulty?: BiText;
  groupSize?: BiText;
  scenarioTag?: BiText;
  goal: BiText;
  whenToUse: BiText;
  steps: BiText[];
  pitfall: BiText;
  videoId?: string;
}

export interface MicroVideoScene {
  durationSec: number;
  headline: BiText;
  subtitle: BiText;
  narration: BiText;
  visualSvg: string;
  bg: string;
}

export interface MicroVideoItem {
  id: string;
  title: BiText;
  durationLabel: BiText;
  category: BiText;
  voice: 'Ethan' | 'Cherry';
  voiceLabel: BiText;
  stepIndex?: number;
  coverBg: string;
  coverSvg: string;
  scenes: MicroVideoScene[];
}

// ---------------------------------------------------------------------------
// 1. HISTORY MILESTONES (7 Key Eras)
// ---------------------------------------------------------------------------

export const HISTORY_MILESTONES: HistoryMilestone[] = [
  {
    id: 'era-1969',
    year: '1969',
    title: {
      zh: '人工科学：设计作为一种思维方式',
      en: 'The Sciences of the Artificial',
    },
    figure: {
      zh: '赫伯特·西蒙 (Herbert A. Simon)',
      en: 'Herbert A. Simon (Nobel Laureate)',
    },
    summary: {
      zh: '诺贝尔经济学奖得主赫伯特·西蒙在《人工科学》中首次提出：“凡是将现有情境转化为理想情境的行动方案，皆为设计。”他将设计从单纯的造型工艺提升为一种普适的认知与问题求解范式。',
      en: 'In The Sciences of the Artificial, Nobel laureate Herbert Simon declared that everyone designs who devises courses of action aimed at changing existing situations into preferred ones—elevating design from craft into a universal mode of inquiry.',
    },
    impact: {
      zh: '确立了“快速原型 + 迭代观察”的科学方法论雏形，为跨学科设计研究奠基。',
      en: 'Established rapid prototyping and iterative observation as rigorous problem-solving methods across disciplines.',
    },
    quote: {
      zh: '“凡是将现有情境转化为理想情境的行动方案，皆为设计。”——赫伯特·西蒙《人工科学》',
      en: '“Everyone designs who devises courses of action aimed at changing existing situations into preferred ones.” — Herbert A. Simon',
    },
    whyNow: {
      zh: '在今天的工作坊里，它提醒每个非设计专业的参与者：你不必会画画，只要你在改写一段糟糕的体验，你就在做设计。',
      en: 'In today’s studio, Simon’s insight liberates non-designers: you do not need to sketch like an artist—whenever you reshape a broken experience, you are designing.',
    },
    accent: '#475569',
  },
  {
    id: 'era-1987',
    year: '1987',
    title: {
      zh: '《设计思维》专著与“棘手问题”研究',
      en: 'First Systematic Book: Design Thinking',
    },
    figure: {
      zh: '彼得·罗 (Peter G. Rowe) · 哈佛设计学院',
      en: 'Peter G. Rowe · Harvard GSD',
    },
    summary: {
      zh: '哈佛大学设计研究生院前院长彼得·罗出版同名著作《Design Thinking》，系统记录了建筑师与城市规划师如何面对没有标准答案的“棘手问题”（Wicked Problems），并在约束条件下反复推演方案。',
      en: 'Harvard GSD dean Peter Rowe published Design Thinking, systematically documenting how architects and urban planners navigate ill-defined “wicked problems” through iterative framing, sketching, and hypothesis testing.',
    },
    impact: {
      zh: '“Design Thinking”一词正式进入学术与专业词典，成为可被教授、拆解与研究的思维过程。',
      en: 'Brought the term “Design Thinking” into academic canon as a teachable, structured cognitive process.',
    },
    quote: {
      zh: '“面对没有标准答案的棘手问题，设计是一场在约束中不断试探与重构的对话。”——彼得·罗',
      en: '“With wicked problems, design is an episodic dialogue of framing, sketching, and testing against real-world constraints.” — Peter G. Rowe',
    },
    whyNow: {
      zh: '当你发现课题越聊越复杂、找不到唯一正确答案时别焦虑——正是因为没有标准答案，设计思维才派得上用场。',
      en: 'When your workshop challenge feels tangled with no single textbook answer, do not panic—that ambiguity is the exact reason Design Thinking exists.',
    },
    accent: '#1d4ed8',
  },
  {
    id: 'era-1991',
    year: '1991',
    title: {
      zh: 'IDEO 创立：以人为本的创新文化',
      en: 'IDEO Founded: Human-Centered Innovation',
    },
    figure: {
      zh: '大卫·凯利 (David Kelley) & 蒂姆·布朗 (Tim Brown)',
      en: 'David Kelley & Tim Brown',
    },
    summary: {
      zh: 'IDEO 将设计思维从学术象牙塔推向商业与社会创新一线：深入真实场景观察用户、用低保真纸板原型快速验证、在跨学科团队中鼓励大胆发散，打造出苹果首款鼠标、Palm V 等标志性产品。',
      en: 'IDEO brought Design Thinking from academia into commercial and social innovation—pioneering deep field empathy, rapid cardboard prototyping, and multidisciplinary studios behind icons like Apple’s first mouse and the Palm V.',
    },
    impact: {
      zh: '提出创新三要素交集：用户渴望度（Desirability）、技术可行性（Feasibility）与商业可持续性（Viability）。',
      en: 'Popularized the innovation sweet spot: Human Desirability, Technical Feasibility, and Business Viability.',
    },
    quote: {
      zh: '“早点失败，就能早点成功；在纸板上犯的错，永远比在产线上便宜。”——大卫·凯利',
      en: '“Fail often in order to succeed sooner—a mistake made in cardboard is infinitely cheaper than one shipped in code.” — David Kelley',
    },
    whyNow: {
      zh: '走进工作室，拿起胶带、废纸和便利贴：把“先做出一个丑东西来测”变成团队的肌肉记忆，而不是在会议室里空转。',
      en: 'In modern workshops, IDEO’s spirit lives whenever a team grabs tape and paper to test a rough idea in ten minutes instead of debating it for two hours.',
    },
    accent: '#b4690e',
  },
  {
    id: 'era-2005',
    year: '2005',
    title: {
      zh: '斯坦福 d.school 与英国设计委员会双钻模型',
      en: 'Stanford d.school & UK Double Diamond',
    },
    figure: {
      zh: 'Stanford d.school & UK Design Council',
      en: 'Stanford d.school & UK Design Council',
    },
    summary: {
      zh: '同年两大经典框架诞生：斯坦福 d.school 将流程凝练为“同理心—定义—构思—原型—测试”五阶段模型；英国设计委员会发布双钻模型（Double Diamond），以“发散—收敛”双节奏精准区分问题空间与方案空间。',
      en: 'Two enduring frameworks emerged in parallel: Stanford d.school’s 5-stage process (Empathize, Define, Ideate, Prototype, Test) and the UK Design Council’s Double Diamond separating Problem Space from Solution Space via Diverge–Converge cycles.',
    },
    impact: {
      zh: '成为全球高校与创新工作坊最通用的教学标准，让非设计背景的学习者也能在数小时内上手共创。',
      en: 'Became the global pedagogical standard, enabling non-designers worldwide to practice human-centered innovation.',
    },
    quote: {
      zh: '“先确保我们在做正确的事，然后再全力把这件事做正确。”——英国设计委员会双钻宣言',
      en: '“First, design the right thing; only then, design things right.” — UK Design Council Double Diamond',
    },
    whyNow: {
      zh: '这两套框架至今仍是每场工作坊的“节拍器”：提醒我们在该发散时别踩刹车，在该收敛时别犹豫不决。',
      en: 'These twin frameworks remain the heartbeat of every workshop—telling us when to open wide without judgment and when to narrow with courage.',
    },
    accent: '#b83a3a',
  },
  {
    id: 'era-2010s',
    year: '2010s',
    title: {
      zh: '全球企业规模化与高校通识教育浪潮',
      en: 'Enterprise Scale & Global University Adoption',
    },
    figure: {
      zh: 'Steelcase、SAP、IBM Design Thinking 与全球高校联盟',
      en: 'Steelcase, SAP, IBM Design Thinking & Global Universities',
    },
    summary: {
      zh: '以 Steelcase、SAP、IBM、Airbnb 为代表的制造与科技巨头将设计思维深度嵌入产品研发与企业战略：Steelcase 率先将人本观察与 IDEO 共创引入办公空间与工作方式革新，SAP 与 IBM 则通过 Enterprise Design Thinking（Hills、Playbacks、Sponsor Users）将其规模化至大型跨国团队，同时全球数百所高校开设跨学科工作坊。',
      en: 'Global leaders including Steelcase, SAP, IBM, and Airbnb embedded Design Thinking into R&D and corporate strategy: Steelcase pioneered human-centered workplace and spatial innovation with IDEO, while SAP and IBM scaled it across distributed teams via Enterprise Design Thinking (Hills, Playbacks, Sponsor Users) alongside hundreds of university studios.',
    },
    impact: {
      zh: '设计思维从“产品外观升级”演进为组织转型、服务设计与公共政策创新的核心引擎。',
      en: 'Expanded beyond physical products into service design, organizational culture, healthcare, and public policy.',
    },
    quote: {
      zh: '“好设计就是好生意；当整个组织都以用户结果对齐，墙就会消失。”——IBM Enterprise Design Thinking',
      en: '“Good design is good business—when an entire organization aligns around human outcomes, silos dissolve.” — IBM Design Thinking',
    },
    whyNow: {
      zh: '它证明设计思维不是小作坊里的头脑风暴游戏，而是能驱动跨部门协作、服务医院与城市公共治理的通用操作系统。',
      en: 'This era proved Design Thinking scales beyond boutique studios—serving as a shared operating language across engineering, healthcare, and public policy.',
    },
    accent: '#0a7a61',
  },
  {
    id: 'era-2020s',
    year: '2020s',
    title: {
      zh: '中国传媒大学设计思维学院与社会创新实践',
      en: 'CUC School of Design Thinking & Social Innovation',
    },
    figure: {
      zh: '中国传媒大学设计思维学院 (CUC)',
      en: 'Communication University of China (CUC)',
    },
    summary: {
      zh: '立足中国本土语境，中国传媒大学设计思维学院将媒介传播、艺术科技与社会创新深度融合，围绕乡村振兴、适老化改造、智慧校园与文化传承等真实议题，探索高频迭代的项目制共创教学。',
      en: 'Rooted in local social contexts, CUC’s School of Design Thinking integrates media, art-tech, and social innovation—tackling aging-friendly design, rural revitalization, smart campuses, and cultural heritage through studio-based co-creation.',
    },
    impact: {
      zh: '形成“真实场域调研 + A1 视觉画布沉淀 + 跨专业导师引导”的中国高校设计思维教学范式。',
      en: 'Forged a studio pedagogy uniting real-world fieldwork, A1 visual synthesis canvases, and cross-disciplinary facilitation.',
    },
    quote: {
      zh: '“走出教室的围墙，把设计做在社区的烟火气里，让技术带着温度落地。”——中传设计思维实践理念',
      en: '“Step beyond classroom walls—ground design in the warmth of real communities so technology lands with humanity.” — CUC Studio Ethos',
    },
    whyNow: {
      zh: '它把西方方法论真正扎根进中国本土议题，让我们看到一张 A1 视觉画布如何连接乡村老人、青年创作者与真实社会改变。',
      en: 'It rooted global methods in vivid local realities, showing how an A1 canvas can connect elders, students, and civic partners around tangible social change.',
    },
    accent: '#9f1239',
  },
  {
    id: 'era-2025',
    year: '2025+',
    title: {
      zh: 'AI 原生设计思维工作坊 (AIDT)',
      en: 'AI-Native Design Thinking (AIDT)',
    },
    figure: {
      zh: '本地大模型 · 实时语音转录 · 快速视觉原型',
      en: 'Local LLM Facilitation · Live ASR · Rapid SD Prototyping',
    },
    summary: {
      zh: 'AIDT 将端侧大模型引导、离线实时访谈转写、自动观点提炼与 Stable Diffusion 概念可视化无缝融入 7 步标准工作坊：AI 负责消除记录与制图摩擦，人类团队聚焦深度共情、价值判断与创造性飞跃。',
      en: 'AIDT weaves local LLM facilitation, real-time offline interview transcription, automated insight synthesis, and rapid Stable Diffusion prototyping into a 7-step studio—removing documentation friction so teams focus on empathy, judgment, and creative leaps.',
    },
    impact: {
      zh: '全流程数据本地可控、支持离线教室部署，让每个 4 人小组都拥有 24 小时在线的 AI 助教与视觉制图师。',
      en: 'Privacy-first and offline-ready, giving every student team an always-on AI facilitator and rapid visualization partner.',
    },
    quote: {
      zh: '“AI 负责整理碎片与绘制草图，人类负责看见眼泪、听懂叹气，并决定什么值得被创造。”——AIDT 宣言',
      en: '“AI synthesizes the notes and renders the sketch; humans notice the sigh, feel the stakes, and decide what deserves to be built.” — AIDT Manifesto',
    },
    whyNow: {
      zh: '此刻，你正在亲手体验这个时代：让本地 AI 接管重复劳动，把每一分钟都留给更有温度的对话与更大胆的想象。',
      en: 'You are stepping into this chapter right now—handing clerical friction to local AI so every studio minute goes to deeper listening and bolder leaps.',
    },
    accent: '#6d28d9',
  },
];

// ---------------------------------------------------------------------------
// 2. CORE MINDSETS (6 Essential Mindsets with custom 24x24 SVGs)
// ---------------------------------------------------------------------------

export const MINDSET_ITEMS: MindsetItem[] = [
  {
    id: 'mindset-empathy',
    num: '01',
    title: {
      zh: '以人为本 · 深度共情',
      en: 'Human-Centered Empathy',
    },
    tagline: {
      zh: '你不是用户，去真实场域里听见未说出口的渴望。',
      en: 'You are not the user—listen for unspoken needs in real contexts.',
    },
    desc: {
      zh: '一切有意义的创新都始于对真实人物的理解。放下预设方案与专家视角，通过开放式访谈、沉浸观察和情绪捕捉，理解用户行为背后的动机、矛盾与环境约束。',
      en: 'Meaningful innovation begins with understanding real people. Set aside assumptions and expert bias to observe behaviors, contradictions, and emotional undercurrents in the user’s actual environment.',
    },
    doTip: {
      zh: '多问“能讲讲最近一次发生这件事的经过吗？”并记录原话与微表情。',
      en: 'Ask “Walk me through the last time that happened” and capture verbatim quotes and emotions.',
    },
    dontTip: {
      zh: '不要问“你觉得我这个 App 功能好不好？”这类引导性推销问题。',
      en: 'Avoid leading pitch questions like “Would you use an app that does X?”',
    },
    metaphor: {
      zh: '像纪录片导演一样先架起镜头静静凝视，而不是急着上台替主角写台词。',
      en: 'Act like a documentary filmmaker holding a quiet lens—not a playwright rewriting the subject’s lines.',
    },
    badDialogue: {
      zh: '“我们打算做一个一键挂号小程序，字体超大，你肯定会每天用吧？”',
      en: '“We’re building a one-tap clinic app with huge buttons—you’d totally use it every day, right?”',
    },
    goodDialogue: {
      zh: '“阿姨，能讲讲您上周去医院挂号那次吗？站在自助机前面时，您当时心里在想什么？”',
      en: '“Walk me through your clinic visit last week—what went through your mind standing in front of that kiosk?”',
    },
    iconSvg: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.2-9C1.6 8.3 3.7 5 7 5c2 0 3.5 1.1 5 2.8C13.5 6.1 15 5 17 5c3.3 0 5.4 3.3 4.2 6.5-1.7 4.4-9.2 9-9.2 9Z"/><circle cx="12" cy="11.5" r="2.2"/></svg>`,
    color: '#b83a3a',
  },
  {
    id: 'mindset-ambiguity',
    num: '02',
    title: {
      zh: '拥抱模糊 · 延后答案',
      en: 'Embrace Ambiguity',
    },
    tagline: {
      zh: '未知不是障碍，而是发现真正问题的必经之地。',
      en: 'Uncertainty is not a flaw—it is the space where real breakthroughs emerge.',
    },
    desc: {
      zh: '真实世界的复杂问题很少一开始就清晰明了。保持探索的耐心，允许团队在“还没想清楚最终方案”的状态下继续收集线索，避免过早锁定平庸的第一直觉。',
      en: 'Wicked problems rarely arrive neatly defined. Stay comfortable navigating fog without rushing to the first familiar fix, allowing unexpected insights to reshape the problem itself.',
    },
    doTip: {
      zh: '用“目前我们发现了 3 个有趣线索，还缺什么证据？”来保持探索张力。',
      en: 'Frame discussions as “We have 3 intriguing clues—what evidence are we still missing?”',
    },
    dontTip: {
      zh: '不要在调研第一小时就急着画最终界面或争论技术架构。',
      en: 'Do not lock onto a final UI or technical stack during the first hour of discovery.',
    },
    metaphor: {
      zh: '像在浓雾里航行的航海家，先看罗盘收集风向，而不是为了安心就随便靠岸。',
      en: 'Sail like a navigator reading wind and currents in the mist—never docking at the first shoreline just for comfort.',
    },
    badDialogue: {
      zh: '“别聊那么虚了，咱们赶紧定下来到底做 App 还是硬件，不然今天做不完！”',
      en: '“This feels too messy—let’s just pick an app or a kiosk right now so we can start building!”',
    },
    goodDialogue: {
      zh: '“现在还有点模糊很正常。我们手里有 3 个反常现象，先再访谈两位极端用户，再决定往哪拐。”',
      en: '“It’s okay that the path is foggy. We have three surprising clues—let’s interview two extreme users before locking a direction.”',
    },
    iconSvg: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.4 13.4 8.5 15.5 10.6 10.6 15.5 8.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>`,
    color: '#1d4ed8',
  },
  {
    id: 'mindset-show',
    num: '03',
    title: {
      zh: '展示而非空谈',
      en: 'Show, Don’t Tell',
    },
    tagline: {
      zh: '一张草图、一个纸板模型，胜过 30 分钟的抽象争论。',
      en: 'One rough sketch or cardboard mockup beats 30 minutes of abstract debate.',
    },
    desc: {
      zh: '语言容易产生各自脑补的错觉，而可视化草图、故事板、角色扮演与低保真原型能立刻对齐团队认知，让用户用手指、用动作给出最真实的反馈。',
      en: 'Words hide divergent mental models. Visual sketches, storyboards, role-play, and tangible mockups align teams instantly and invite concrete reactions from real users.',
    },
    doTip: {
      zh: '用 3 分钟画出 4 格使用场景分镜，把“脑海里的想法”摆到桌面上讨论。',
      en: 'Spend 3 minutes sketching a 4-frame storyboard so everyone reacts to the same artifact.',
    },
    dontTip: {
      zh: '不要花 1 小时写大段纯文字提案，却没有任何可供用户触摸或点击的原型。',
      en: 'Do not spend an hour writing dense text proposals with nothing users can see or try.',
    },
    metaphor: {
      zh: '把想法从“脑内电影”搬到“桌面舞台”，让每个人手指着同一个东西说话。',
      en: 'Move ideas out of private mental movies onto the tabletop stage so everyone can point at the same thing.',
    },
    badDialogue: {
      zh: '“我的意思是一个去中心化的、充满情感化微交互的智能陪伴生态，你懂我意思吧？”',
      en: '“Picture a seamless, emotionally intelligent ecosystem with ambient micro-interactions—make sense?”',
    },
    goodDialogue: {
      zh: '“来，我用 2 分钟画了 4 张便利贴分镜——你看，用户扫完码第 2 秒看到的就是这张卡片，对吗？”',
      en: '“Give me two minutes—I sketched four sticky-note frames. Here’s what they see two seconds after scanning. Is this what you meant?”',
    },
    iconSvg: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="m7 14 3-3 2.5 2.5L16 10l2 2"/><path d="M8 21h8"/><path d="M12 18v3"/></svg>`,
    color: '#0a7a61',
  },
  {
    id: 'mindset-iterate',
    num: '04',
    title: {
      zh: '快速试错 · 小步迭代',
      en: 'Fail Early, Learn Fast',
    },
    tagline: {
      zh: '用最低成本验证最危险的假设，把失败变成学习燃料。',
      en: 'Test your riskiest assumption cheaply—turn early misses into rapid learning.',
    },
    desc: {
      zh: '原型不是用来展示“我多聪明”，而是用来加速发现“哪里行不通”。越早以最小投入暴露缺陷，就越能在截止时间前完成多轮高质量进化。',
      en: 'A prototype is a question, not a trophy. The cheaper and earlier you uncover what fails, the more iteration cycles you earn before committing real resources.',
    },
    doTip: {
      zh: '每次测试前先写下 1 个最想验证的核心假设，测试后立刻记录要改动的 1 处设计。',
      en: 'Write down one critical assumption before testing, and one concrete change right after.',
    },
    dontTip: {
      zh: '不要因为投入了太多精力美化原型，而在用户提出质疑时忙着辩解。',
      en: 'Avoid over-polishing prototypes—attachment makes teams defend flaws instead of learning.',
    },
    metaphor: {
      zh: '原型不是陶瓷展品，而是乐高积木——拆得越痛快，拼得越惊艳。',
      en: 'Treat prototypes like LEGO bricks, not porcelain vases—the faster you pull them apart, the smarter the next build becomes.',
    },
    badDialogue: {
      zh: '“你点错地方了，其实我们这个按钮藏在右上角，你仔细看说明就能明白它多好用。”',
      en: '“Oh, you tapped the wrong spot—the button is actually up here; once you read the guide it’s super intuitive!”',
    },
    goodDialogue: {
      zh: '“太好了！连续两位用户都在这里犹豫了五秒，说明这个入口不直观——我们现在就用白纸重贴一版再测。”',
      en: '“Gold! Two users hesitated right here for five seconds—that entry point isn’t obvious. Let’s tape a fresh paper version and test again.”',
    },
    iconSvg: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-15.5-6.3L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.3L21 16"/><path d="M21 21v-5h-5"/></svg>`,
    color: '#b4690e',
  },
  {
    id: 'mindset-defer',
    num: '05',
    title: {
      zh: '延迟评判 · 先量后质',
      en: 'Defer Judgment',
    },
    tagline: {
      zh: '发散阶段只踩油门不踩刹车，用“是的，而且……”接力灵感。',
      en: 'Hit the gas before the brakes—build on wild ideas with “Yes, and…”.',
    },
    desc: {
      zh: '批判性思维非常宝贵，但如果在构思阶段过早登场，就会瞬间扼杀尚未成型的创意火花。将“疯狂发散”与“理性筛选”严格拆分为两个独立时段。',
      en: 'Critical evaluation is vital, yet premature critique kills fragile ideas before they evolve. Strictly separate generative divergence from analytical convergence.',
    },
    doTip: {
      zh: '用“是的，而且如果加上……”延续队友的奇思妙想，追求 8 分钟产出 8 个不同方向。',
      en: 'Use “Yes, and what if we also…” to stretch teammates’ sparks toward quantity first.',
    },
    dontTip: {
      zh: '不要在头脑风暴中途说出“这预算不够”“技术做不到”“以前有人试过”。',
      en: 'Ban phrase-killers like “No budget,” “Too hard,” or “We tried that before” during ideation.',
    },
    metaphor: {
      zh: '发散时像点燃篝火一样不断添柴，等火苗旺了再挑最亮的炭，别在刚冒烟时泼冷水。',
      en: 'Feed the campfire during divergence and pick the brightest embers later—never pour cold water on the first spark.',
    },
    badDialogue: {
      zh: '“把候诊区改成声音花园？太不现实了，医院肯定不批预算，换个正常的吧。”',
      en: '“Turn the waiting room into a sound garden? Too unrealistic—hospitals would never fund that. Let’s be practical.”',
    },
    goodDialogue: {
      zh: '“是的，而且如果不用装修，只靠耳机和扫码播放定制自然白噪音，是不是连零预算也能先试一把？”',
      en: '“Yes, and what if we skip renovation and test it tomorrow with QR-triggered nature soundscapes on patients’ own headphones?”',
    },
    iconSvg: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 2v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m19.1 4.9-1.4 1.4"/><path d="M12 6a5.5 5.5 0 0 0-3.5 9.7c.7.6 1 1.3 1 2.3h5c0-1 .3-1.7 1-2.3A5.5 5.5 0 0 0 12 6Z"/></svg>`,
    color: '#6d28d9',
  },
  {
    id: 'mindset-collab',
    num: '06',
    title: {
      zh: '跨学科深度共创',
      en: 'Radical Collaboration',
    },
    tagline: {
      zh: '突破性方案往往诞生于不同专业视角的碰撞边界。',
      en: 'Breakthroughs spark where diverse disciplines, lived experiences, and roles collide.',
    },
    desc: {
      zh: '单一专业往往只看见问题的某一个切面。把设计师、工程师、传播学者、商业分析者乃至真实用户拉到同一张画布前，用便利贴与平等发言权激发群体智慧。',
      en: 'Single disciplines see only one slice of a system. Bring designers, engineers, researchers, and end users around the same canvas with sticky notes and equal voice.',
    },
    doTip: {
      zh: '先让每人静默书写 3 分钟便利贴，再轮流上墙讲述，确保内向成员的洞见被看见。',
      en: 'Start with 3 minutes of silent sticky-note writing before sharing so every voice lands.',
    },
    dontTip: {
      zh: '不要让声音最大或资历最深的人垄断白板与最终拍板权。',
      en: 'Never let the loudest voice or highest title hijack the whiteboard and voting.',
    },
    metaphor: {
      zh: '像爵士乐队即兴合奏：每个人带着不同乐器上场，彼此倾听接拍，而不是一人独奏到底。',
      en: 'Play like a jazz ensemble—each discipline brings a different instrument, listening and riffing off one another rather than soloing over the room.',
    },
    badDialogue: {
      zh: '“交互的事听学设计的，代码的事等开发最后再接，其他人先记一下会议纪要就行。”',
      en: '“Designers handle the UX, engineers will build it later, and everyone else can just take notes.”',
    },
    goodDialogue: {
      zh: '“先静默 3 分钟，请写代码的、学传播的和社区社工都各自写下 3 张便签——我们看看不同视角撞出了什么！”',
      en: '“Three minutes of silent stickies—engineers, storytellers, and community workers all write three ideas. Let’s see what collides on the wall!”',
    },
    iconSvg: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8.5" r="3"/><circle cx="16.5" cy="9" r="2.6"/><path d="M2.8 19.5a5.5 5.5 0 0 1 10.4 0"/><path d="M13.8 19.5a4.8 4.8 0 0 1 7.4-1.5"/><path d="M11.5 13.2h2.2"/></svg>`,
    color: '#0f766e',
  },
];

// ---------------------------------------------------------------------------
// 3. DOUBLE DIAMOND SVG (viewBox="0 0 820 260")
// ---------------------------------------------------------------------------

export function DOUBLE_DIAMOND_SVG(en: boolean): string {
  const txt = en
    ? {
        aria: 'UK Design Council Double Diamond Model: Discover, Define, Develop, Deliver',
        probSpace: 'PROBLEM SPACE · Design the Right Thing',
        solSpace: 'SOLUTION SPACE · Design Things Right',
        discover: 'DISCOVER',
        discoverSub: 'Diverge · Research',
        define: 'DEFINE',
        defineSub: 'Converge · Synthesis',
        develop: 'DEVELOP',
        developSub: 'Diverge · Ideate',
        deliver: 'DELIVER',
        deliverSub: 'Converge · Test',
        start: 'Challenge',
        mid: 'HMW Brief',
        end: 'Solution',
        diverge: 'Diverge',
        converge: 'Converge',
      }
    : {
        aria: '英国设计委员会双钻模型：探索发现、定义聚焦、发散构思、原型交付',
        probSpace: '问题空间 · 做正确的事 (Problem Space)',
        solSpace: '方案空间 · 把事做正确 (Solution Space)',
        discover: '探索 Discover',
        discoverSub: '发散调研 · 洞察痛点',
        define: '定义 Define',
        defineSub: '收敛聚焦 · 锚定核心',
        develop: '构思 Develop',
        developSub: '发散创意 · 多维原型',
        deliver: '交付 Deliver',
        deliverSub: '收敛测试 · 迭代落地',
        start: '初始挑战',
        mid: 'HMW 问题定义',
        end: '可测方案',
        diverge: '发散 ↗',
        converge: '收敛 ↘',
      };

  return `<svg viewBox="0 0 820 260" width="100%" height="auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${txt.aria}" style="display:block;font-family:'PingFang SC','Noto Sans SC',system-ui,-apple-system,sans-serif;">
  <defs>
    <linearGradient id="dd-prob-fill" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#b83a3a" stop-opacity="0.14"/>
      <stop offset="50%" stop-color="#b83a3a" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#b83a3a" stop-opacity="0.16"/>
    </linearGradient>
    <linearGradient id="dd-sol-fill" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#0a7a61" stop-opacity="0.14"/>
      <stop offset="50%" stop-color="#0a7a61" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#0a7a61" stop-opacity="0.16"/>
    </linearGradient>
    <marker id="dd-arr-red" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M1 1.5 L8.5 5 L1 8.5 Z" fill="#b83a3a"/>
    </marker>
    <marker id="dd-arr-teal" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M1 1.5 L8.5 5 L1 8.5 Z" fill="#0a7a61"/>
    </marker>
  </defs>

  <!-- Subtle backdrop zones -->
  <rect x="34" y="14" width="372" height="232" rx="14" fill="#fdf2f2" fill-opacity="0.45" stroke="#f0d6d6" stroke-width="1"/>
  <rect x="414" y="14" width="372" height="232" rx="14" fill="#ecf8f4" fill-opacity="0.48" stroke="#cdeae0" stroke-width="1"/>

  <!-- Space header pills -->
  <rect x="64" y="24" width="312" height="24" rx="12" fill="#b83a3a" fill-opacity="0.11"/>
  <text x="220" y="40" text-anchor="middle" font-size="11.5" font-weight="700" fill="#9e2d2d" letter-spacing="0.03em">${txt.probSpace}</text>

  <rect x="444" y="24" width="312" height="24" rx="12" fill="#0a7a61" fill-opacity="0.11"/>
  <text x="600" y="40" text-anchor="middle" font-size="11.5" font-weight="700" fill="#08634e" letter-spacing="0.03em">${txt.solSpace}</text>

  <!-- Center axis -->
  <line x1="60" y1="146" x2="760" y2="146" stroke="#d0ccc4" stroke-width="1" stroke-dasharray="4 4"/>

  <!-- Diamond 1: Problem Space -->
  <polygon points="62,146 236,64 410,146 236,228" fill="url(#dd-prob-fill)" stroke="#b83a3a" stroke-width="2.2" stroke-linejoin="round"/>
  <!-- Diamond 2: Solution Space -->
  <polygon points="410,146 584,64 758,146 584,228" fill="url(#dd-sol-fill)" stroke="#0a7a61" stroke-width="2.2" stroke-linejoin="round"/>

  <!-- Vertical quarter dividers -->
  <line x1="236" y1="64" x2="236" y2="228" stroke="#b83a3a" stroke-width="1.2" stroke-dasharray="4 4" stroke-opacity="0.55"/>
  <line x1="584" y1="64" x2="584" y2="228" stroke="#0a7a61" stroke-width="1.2" stroke-dasharray="4 4" stroke-opacity="0.55"/>

  <!-- Directional Diverge / Converge arrows along upper edges -->
  <line x1="94" y1="121" x2="206" y2="68" stroke="#b83a3a" stroke-width="2" marker-end="url(#dd-arr-red)"/>
  <line x1="266" y1="68" x2="378" y2="121" stroke="#b83a3a" stroke-width="2" marker-end="url(#dd-arr-red)"/>
  <line x1="442" y1="121" x2="554" y2="68" stroke="#0a7a61" stroke-width="2" marker-end="url(#dd-arr-teal)"/>
  <line x1="614" y1="68" x2="726" y2="121" stroke="#0a7a61" stroke-width="2" marker-end="url(#dd-arr-teal)"/>

  <!-- Diverge / Converge micro tags -->
  <text x="142" y="84" text-anchor="middle" font-size="10" font-weight="600" fill="#b83a3a">${txt.diverge}</text>
  <text x="330" y="84" text-anchor="middle" font-size="10" font-weight="600" fill="#b83a3a">${txt.converge}</text>
  <text x="490" y="84" text-anchor="middle" font-size="10" font-weight="600" fill="#0a7a61">${txt.diverge}</text>
  <text x="678" y="84" text-anchor="middle" font-size="10" font-weight="600" fill="#0a7a61">${txt.converge}</text>

  <!-- Quadrant labels -->
  <text x="166" y="138" text-anchor="middle" font-size="13.5" font-weight="700" fill="#18181b">${txt.discover}</text>
  <text x="166" y="157" text-anchor="middle" font-size="10.5" fill="#64615b">${txt.discoverSub}</text>

  <text x="306" y="138" text-anchor="middle" font-size="13.5" font-weight="700" fill="#18181b">${txt.define}</text>
  <text x="306" y="157" text-anchor="middle" font-size="10.5" fill="#64615b">${txt.defineSub}</text>

  <text x="514" y="138" text-anchor="middle" font-size="13.5" font-weight="700" fill="#18181b">${txt.develop}</text>
  <text x="514" y="157" text-anchor="middle" font-size="10.5" fill="#64615b">${txt.developSub}</text>

  <text x="654" y="138" text-anchor="middle" font-size="13.5" font-weight="700" fill="#18181b">${txt.deliver}</text>
  <text x="654" y="157" text-anchor="middle" font-size="10.5" fill="#64615b">${txt.deliverSub}</text>

  <!-- Key milestone nodes -->
  <circle cx="62" cy="146" r="7" fill="#ffffff" stroke="#b83a3a" stroke-width="2.5"/>
  <text x="62" y="177" text-anchor="middle" font-size="10.5" font-weight="600" fill="#18181b">${txt.start}</text>

  <circle cx="410" cy="146" r="8.5" fill="#18181b" stroke="#ffffff" stroke-width="2.5"/>
  <rect x="358" y="166" width="104" height="22" rx="11" fill="#18181b"/>
  <text x="410" y="181" text-anchor="middle" font-size="10.5" font-weight="700" fill="#ffffff">${txt.mid}</text>

  <circle cx="758" cy="146" r="7" fill="#0a7a61" stroke="#ffffff" stroke-width="2.5"/>
  <text x="758" y="177" text-anchor="middle" font-size="10.5" font-weight="600" fill="#0a7a61">${txt.end}</text>
</svg>`;
}

// ---------------------------------------------------------------------------
// 4. FRAMEWORK MAP SVG: Stanford d.school 5 Stages -> AIDT 7 Steps (820x220)
// ---------------------------------------------------------------------------

export function FRAMEWORK_MAP_SVG(en: boolean): string {
  const topLabel = en
    ? 'STANFORD d.school · 5 CLASSIC STAGES'
    : '斯坦福 d.school · 经典 5 阶段模型';
  const botLabel = en
    ? 'AIDT STUDIO · 7 STRUCTURED WORKSHOP STEPS'
    : 'AIDT 智能工作坊 · 7 步结构化实战流程';
  const extTag = en ? 'AI Extension' : 'AIDT 扩展';

  const dschool = [
    { x: 185, label: en ? 'Empathize' : '同理心', color: '#b83a3a' },
    { x: 298, label: en ? 'Define' : '定义', color: '#c2410c' },
    { x: 410, label: en ? 'Ideate' : '构思', color: '#b4690e' },
    { x: 522, label: en ? 'Prototype' : '原型', color: '#0a7a61' },
    { x: 635, label: en ? 'Test' : '测试', color: '#1d4ed8' },
  ];

  const aidt = [
    { x: 72, num: '01', label: en ? 'Frame' : '界定议题', color: '#475569', ext: true },
    { x: 185, num: '02', label: en ? 'Empathize' : '同理调研', color: '#b83a3a', ext: false },
    { x: 298, num: '03', label: en ? 'Define' : '洞察定义', color: '#c2410c', ext: false },
    { x: 410, num: '04', label: en ? 'Ideate' : '发散构思', color: '#b4690e', ext: false },
    { x: 522, num: '05', label: en ? 'Prototype' : '快速原型', color: '#0a7a61', ext: false },
    { x: 635, num: '06', label: en ? 'Test' : '用户测试', color: '#1d4ed8', ext: false },
    { x: 748, num: '07', label: en ? 'Report' : '报告沉淀', color: '#6d28d9', ext: true },
  ];

  const topNodes = dschool
    .map(
      (s, i) => `
    <g>
      <rect x="${s.x - 48}" y="38" width="96" height="36" rx="18" fill="${s.color}" fill-opacity="0.11" stroke="${s.color}" stroke-width="1.6"/>
      <text x="${s.x}" y="60" text-anchor="middle" font-size="12" font-weight="700" fill="${s.color}">${i + 1}. ${s.label}</text>
    </g>`
    )
    .join('');

  const topArrows = [0, 1, 2, 3]
    .map(
      (i) =>
        `<line x1="${dschool[i].x + 50}" y1="56" x2="${dschool[i + 1].x - 50}" y2="56" stroke="#d0ccc4" stroke-width="1.5" marker-end="url(#fm-arr)"/>`
    )
    .join('');

  const connectors = dschool
    .map(
      (s) => `
    <path d="M ${s.x} 74 C ${s.x} 102, ${s.x} 112, ${s.x} 136" fill="none" stroke="${s.color}" stroke-width="1.8" stroke-opacity="0.65" marker-end="url(#fm-arr-down)"/>`
    )
    .join('');

  const botNodes = aidt
    .map(
      (s) => `
    <g>
      <rect x="${s.x - 48}" y="142" width="96" height="46" rx="10" fill="${s.ext ? '#f7f6f3' : '#ffffff'}" stroke="${s.color}" stroke-width="${s.ext ? '1.6' : '1.8'}" ${s.ext ? 'stroke-dasharray="4 3"' : ''}/>
      <text x="${s.x}" y="160" text-anchor="middle" font-size="10.5" font-weight="800" fill="${s.color}" letter-spacing="0.06em">STEP ${s.num}</text>
      <text x="${s.x}" y="177" text-anchor="middle" font-size="12" font-weight="700" fill="#18181b">${s.label}</text>
      ${s.ext ? `<rect x="${s.x - 32}" y="114" width="64" height="18" rx="9" fill="${s.color}" fill-opacity="0.12"/><text x="${s.x}" y="126.5" text-anchor="middle" font-size="9.5" font-weight="700" fill="${s.color}">${extTag}</text>` : ''}
    </g>`
    )
    .join('');

  const botArrows = [0, 1, 2, 3, 4, 5]
    .map(
      (i) =>
        `<line x1="${aidt[i].x + 50}" y1="165" x2="${aidt[i + 1].x - 50}" y2="165" stroke="#d0ccc4" stroke-width="1.4"/>`
    )
    .join('');

  return `<svg viewBox="0 0 820 220" width="100%" height="auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${topLabel} -> ${botLabel}" style="display:block;font-family:'PingFang SC','Noto Sans SC',system-ui,-apple-system,sans-serif;">
  <defs>
    <marker id="fm-arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
      <path d="M1 1.5 L8.5 5 L1 8.5 Z" fill="#a8a29e"/>
    </marker>
    <marker id="fm-arr-down" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
      <path d="M1 1.5 L8.5 5 L1 8.5 Z" fill="#64615b"/>
    </marker>
  </defs>

  <rect x="8" y="8" width="804" height="204" rx="14" fill="#faf9f7" stroke="#e5e2dc" stroke-width="1"/>

  <text x="410" y="26" text-anchor="middle" font-size="10.5" font-weight="700" fill="#64615b" letter-spacing="0.08em">${topLabel}</text>
  ${topArrows}
  ${topNodes}

  ${connectors}

  ${botArrows}
  ${botNodes}
  <text x="410" y="204" text-anchor="middle" font-size="10.5" font-weight="700" fill="#18181b" letter-spacing="0.06em">${botLabel}</text>
</svg>`;
}

// ---------------------------------------------------------------------------
// 5. METHOD TOOLS (10 Hands-On Workshop Tools covering Steps 01-06)
// ---------------------------------------------------------------------------

export const METHOD_TOOLS: MethodToolItem[] = [
  {
    id: 'tool-framing-canvas',
    stepIndex: 0,
    stepBadge: { zh: 'Step 01 · 界定议题', en: 'Step 01 · Frame' },
    name: {
      zh: '问题界定画布 (Problem Framing Canvas)',
      en: 'Problem Framing Canvas',
    },
    duration: { zh: '15–20 分钟', en: '15–20 mins' },
    difficulty: { zh: '入门', en: 'Beginner' },
    groupSize: { zh: '3–6 人小组', en: '3–6 people' },
    scenarioTag: { zh: '破题对齐', en: 'Kickoff Alignment' },
    goal: {
      zh: '把模糊宽泛的命题收敛为清晰、可调研、有边界的初始设计挑战。',
      en: 'Align the team on a sharp, researchable design challenge with clear scope and constraints.',
    },
    whenToUse: {
      zh: '工作坊开场阶段，团队对“到底要解决谁的什么问题”尚有分歧时。',
      en: 'At kickoff, whenever teammates hold different assumptions about who the user is or what success means.',
    },
    steps: [
      {
        zh: '明确核心受益人群与具体发生场景（何时、何地、何事）。',
        en: 'Identify the primary user group and the concrete moment/context where friction occurs.',
      },
      {
        zh: '写下现状痛点与团队希望撬动的正向改变（不写具体产品形态）。',
        en: 'Articulate the current pain and desired outcome without prescribing a specific product.',
      },
      {
        zh: '列出已知约束（时间、预算、政策、技术）与待验证的核心假设。',
        en: 'List hard constraints (time, policy, budget) alongside key assumptions to test in fieldwork.',
      },
    ],
    pitfall: {
      zh: '把“做一个小程序/买一台设备”这种预设方案直接写进问题定义，锁死了探索空间。',
      en: 'Baking a pre-decided solution (“build an app”) into the problem statement prematurely.',
    },
  },
  {
    id: 'tool-5-whys',
    stepIndex: 0,
    stepBadge: { zh: 'Step 01 · 界定议题', en: 'Step 01 · Frame' },
    name: {
      zh: '五问法根因追问 (5 Whys Root-Cause Inquiry)',
      en: '5 Whys Root-Cause Inquiry',
    },
    duration: { zh: '10–15 分钟', en: '10–15 mins' },
    difficulty: { zh: '入门', en: 'Beginner' },
    groupSize: { zh: '2–5 人小组', en: '2–5 people' },
    scenarioTag: { zh: '根因深挖', en: 'Root-Cause Drill' },
    goal: {
      zh: '穿透表层症状，层层剥离出真正值得解决的系统性根因。',
      en: 'Peel back surface symptoms to uncover the underlying human or systemic root cause.',
    },
    whenToUse: {
      zh: '初始痛点听起来过于笼统（如“用户不活跃”“流程太慢”）需要往下深挖时。',
      en: 'When an initial complaint sounds superficial (“users drop off” or “queues are slow”).',
    },
    steps: [
      {
        zh: '写下观察到的具体现象作为起点（例如：老年人很少使用社区自助挂号机）。',
        en: 'State one concrete observed symptom (e.g., seniors rarely use clinic self-service kiosks).',
      },
      {
        zh: '连续追问 3–5 次“为什么会发生这种情况？”，每次回答必须基于事实或可验证线索。',
        en: 'Ask “Why does this happen?” 3–5 times in sequence, grounding each answer in observable reality.',
      },
      {
        zh: '将最底层的结构性或情绪根因标注为下一步同理心访谈的重点验证方向。',
        en: 'Flag the deepest behavioral or systemic cause as a priority hypothesis for empathy interviews.',
      },
    ],
    pitfall: {
      zh: '把“为什么”变成审讯式指责（“为什么用户这么懒？”），或纯靠猜测编造因果链。',
      en: 'Turning “Why?” into blame (“Why are users lazy?”) or fabricating unverified causal chains.',
    },
  },
  {
    id: 'tool-interview-guide',
    stepIndex: 1,
    stepBadge: { zh: 'Step 02 · 同理调研', en: 'Step 02 · Empathize' },
    name: {
      zh: '同理心访谈指南 (Empathy Interview Guide)',
      en: 'Empathy Interview Guide',
    },
    duration: { zh: '20–30 分钟 / 位', en: '20–30 mins / user' },
    difficulty: { zh: '进阶', en: 'Intermediate' },
    groupSize: { zh: '2 人搭档 + 1 受访者', en: '2 researchers + 1 user' },
    scenarioTag: { zh: '实地深访', en: 'Field Interview' },
    goal: {
      zh: '通过故事化、无偏见的深度对话，挖掘用户真实行为、情绪转折与未被满足的渴望。',
      en: 'Uncover lived stories, emotional turning points, and unmet needs through unbiased conversation.',
    },
    whenToUse: {
      zh: '在调研阶段面对真实用户或利益相关者进行一对一深度访谈时。',
      en: 'During one-on-one field or remote interviews with target users and stakeholders.',
    },
    steps: [
      {
        zh: '破冰建信：从日常背景聊起，说明“没有对错答案，你才是这段经历的专家”。',
        en: 'Build rapport: open warmly and reassure them there are no right or wrong answers.',
      },
      {
        zh: '引导讲故事：聚焦“最近一次具体经历”，多用“当时发生了什么？你心里怎么想？”。',
        en: 'Evoke specific stories: focus on the last time it happened, probing feelings and workarounds.',
      },
      {
        zh: '善用沉默与复述：对方停顿时等待 3 秒，往往能听见最深层的真实顾虑。',
        en: 'Embrace 3-second pauses and mirror back key words—the richest insights follow the pause.',
      },
    ],
    pitfall: {
      zh: '一口气问二选一封闭问题，或者在受访者吐槽时急着解释“其实我们的产品不是那样的”。',
      en: 'Asking yes/no closed questions or interrupting to defend an idea when users voice frustration.',
    },
    videoId: 'vid-interview',
  },
  {
    id: 'tool-empathy-map',
    stepIndex: 1,
    stepBadge: { zh: 'Step 02 · 同理调研', en: 'Step 02 · Empathize' },
    name: {
      zh: '同理心地图 (Say / Think / Do / Feel)',
      en: 'Empathy Map (Say / Think / Do / Feel)',
    },
    duration: { zh: '15–20 分钟', en: '15–20 mins' },
    difficulty: { zh: '入门', en: 'Beginner' },
    groupSize: { zh: '3–5 人小组', en: '3–5 people' },
    scenarioTag: { zh: '访谈复盘', en: 'Interview Debrief' },
    goal: {
      zh: '将杂乱的访谈录音与观察笔记结构化，暴露用户“言行不一”背后的核心洞察。',
      en: 'Synthesize raw interview quotes and observations to spot revealing gaps between words and actions.',
    },
    whenToUse: {
      zh: '访谈刚结束、记忆最鲜活时，团队一起把录音转写和便签归类上墙。',
      en: 'Immediately after interviews while quotes, tone, and body language are still vivid.',
    },
    steps: [
      {
        zh: '左侧填入客观证据：Say（原话引用）与 Do（观察到的实际动作与替代做法）。',
        en: 'Fill objective evidence first: Say (verbatim quotes) and Do (observed actions and workarounds).',
      },
      {
        zh: '右侧推演内心世界：Think（潜台词与顾虑）与 Feel（焦虑、期待、自豪等情绪词）。',
        en: 'Infer the inner world: Think (unstated beliefs/worries) and Feel (dominant emotions).',
      },
      {
        zh: '圈出“嘴上说没关系，动作却很犹豫”的矛盾点，提炼成核心洞察便签。',
        en: 'Circle contradictions—where Say conflicts with Do—as prime goldmines for design insights.',
      },
    ],
    pitfall: {
      zh: '在 Say 象限里写团队自己的概括总结，而不是保留用户鲜活的真实原话。',
      en: 'Paraphrasing summaries in the Say quadrant instead of preserving vivid verbatim quotes.',
    },
    videoId: 'vid-interview',
  },
  {
    id: 'tool-persona',
    stepIndex: 2,
    stepBadge: { zh: 'Step 03 · 洞察定义', en: 'Step 03 · Define' },
    name: {
      zh: '用户画像 (A1 横版深度人物卡)',
      en: 'User Persona (A1 Landscape Canvas)',
    },
    duration: { zh: '20 分钟', en: '20 mins' },
    difficulty: { zh: '入门', en: 'Beginner' },
    groupSize: { zh: '3–6 人小组', en: '3–6 people' },
    scenarioTag: { zh: '人物凝练', en: 'Archetype Synthesis' },
    goal: {
      zh: '将多份调研样本凝练为一个有血有肉的典型人物原型，让后续所有设计决策都有具体对象。',
      en: 'Distill research patterns into a vivid, evidence-backed archetype that anchors every design choice.',
    },
    whenToUse: {
      zh: '完成多组访谈与同理心地图后，进入问题聚焦与头脑风暴前。',
      en: 'After synthesizing multiple empathy maps and before framing HMW questions.',
    },
    steps: [
      {
        zh: '赋予真实感强的姓名、生活/工作片段与一句最具代表性的原话金句。',
        en: 'Give the persona a grounded name, context snapshot, and one signature verbatim quote.',
      },
      {
        zh: '提炼 3 条核心目标（想要达成什么）与 3 条高频受挫点（被什么卡住）。',
        en: 'Synthesize 3 core goals (what they strive for) and 3 recurring frustrations (what blocks them).',
      },
      {
        zh: '补充典型一天的时间线或关键决策习惯，让团队随时能问“TA 会怎么看这个设计？”。',
        en: 'Add behavioral habits or a day-in-the-life moment so the team can test ideas against them.',
      },
    ],
    pitfall: {
      zh: '只堆砌“25岁、本科、爱喝咖啡”等人口统计学标签，却看不到与课题相关的行为动机与痛点。',
      en: 'Filling the card with generic demographics (“25, likes coffee”) instead of real behavioral motivations.',
    },
  },
  {
    id: 'tool-hmw',
    stepIndex: 2,
    stepBadge: { zh: 'Step 03 · 洞察定义', en: 'Step 03 · Define' },
    name: {
      zh: 'HMW 问题重构 (How Might We)',
      en: 'How Might We (HMW) Reframing',
    },
    duration: { zh: '15 分钟', en: '15 mins' },
    difficulty: { zh: '进阶', en: 'Intermediate' },
    groupSize: { zh: '3–6 人小组', en: '3–6 people' },
    scenarioTag: { zh: '双钻中点聚焦', en: 'Mid-Diamond Pivot' },
    goal: {
      zh: '将调研洞察转化为充满启发性的正向发问，架起“问题空间”通往“方案空间”的桥梁。',
      en: 'Transform research insights into energizing opportunity questions that bridge Problem and Solution spaces.',
    },
    whenToUse: {
      zh: '在双钻模型中点，准备从“定义收敛”切换到“构思发散”的关键转折时刻。',
      en: 'At the center pivot of the Double Diamond, right before launching team ideation.',
    },
    steps: [
      {
        zh: '先写出 POV 洞察句：[某类用户] 需要 [核心需求]，因为 [令人意外的洞察]。',
        en: 'Draft a Point of View (POV): [User] needs [Need] because [Surprising Insight].',
      },
      {
        zh: '围绕同一洞察改写出 5–8 个不同切入角的“我们如何能够（HMW）……”问题。',
        en: 'Spin 5–8 “How might we…” questions from different angles (amplify good, remove friction, flip status quo).',
      },
      {
        zh: '筛选宽窄适中的 1–2 条 HMW：足够聚焦有方向感，又足够开放能激发 10 种以上方案。',
        en: 'Select 1–2 Goldilocks HMWs—focused enough to guide action, broad enough for 10+ distinct ideas.',
      },
    ],
    pitfall: {
      zh: 'HMW 写得太宽（“如何提升幸福感？”）或太窄（“如何把提交按钮改成绿色？”）。',
      en: 'Writing an HMW that is too broad (“make life better”) or too narrow (“make the button green”).',
    },
  },
  {
    id: 'tool-crazy8s',
    stepIndex: 3,
    stepBadge: { zh: 'Step 04 · 发散构思', en: 'Step 04 · Ideate' },
    name: {
      zh: '疯狂八分钟速写 (Crazy 8s Rapid Sketching)',
      en: 'Crazy 8s Rapid Sketching',
    },
    duration: { zh: '8 分钟 + 10 分钟分享', en: '8 mins + 10 min share' },
    difficulty: { zh: '入门', en: 'Beginner' },
    groupSize: { zh: '1 人独立 → 全组上墙', en: 'Solo → Full Team' },
    scenarioTag: { zh: '极速发散', en: 'Rapid Divergence' },
    goal: {
      zh: '借助高强度倒计时突破思维惯性，在 8 分钟内逼出前 3 个常规点子之后的惊喜创意。',
      en: 'Break past obvious first-thought ideas by sketching 8 distinct concepts in 8 intense minutes.',
    },
    whenToUse: {
      zh: '锁定核心 HMW 后，需要迅速产出大量差异化视觉构想时。',
      en: 'Right after selecting the HMW question, when the team needs rapid visual divergence.',
    },
    steps: [
      {
        zh: '每人拿一张 A4 纸对折 3 次展平为 8 个方格，设定每格 60 秒倒计时。',
        en: 'Fold an A4 sheet 3 times into 8 panels and start a 60-second timer per panel.',
      },
      {
        zh: '每分钟只画 1 个核心构想，用火柴人、方框和关键词表达即可，绝不停笔修改。',
        en: 'Sketch one distinct idea per minute using stick figures, boxes, and keywords—never erase.',
      },
      {
        zh: '8 分钟结束后每人 2 分钟上墙讲解最满意的 2–3 格，禁止评判，鼓励组合延伸。',
        en: 'Pin all sheets up; each member takes 2 minutes to walk through their top 2–3 frames.',
      },
    ],
    pitfall: {
      zh: '花 5 分钟精雕细琢第 1 格画工，导致后面 6 格空白，失去疯狂发散的意义。',
      en: 'Spending 5 minutes polishing panel #1 like fine art and leaving panels 3–8 blank.',
    },
    videoId: 'vid-proto',
  },
  {
    id: 'tool-scamper-dot',
    stepIndex: 3,
    stepBadge: { zh: 'Step 04 · 发散构思', en: 'Step 04 · Ideate' },
    name: {
      zh: 'SCAMPER 创意激发与圆点投票',
      en: 'SCAMPER & Dot-Voting',
    },
    duration: { zh: '15–20 分钟', en: '15–20 mins' },
    difficulty: { zh: '进阶', en: 'Intermediate' },
    groupSize: { zh: '4–8 人小组', en: '4–8 people' },
    scenarioTag: { zh: '破局与民主收敛', en: 'Provoke & Converge' },
    goal: {
      zh: '用 7 个结构化动词撬动灵感瓶颈，再用匿名圆点投票高效收敛出最具潜力的方案。',
      en: 'Unblock ideation with 7 provocation lenses, then converge democratically via silent dot-voting.',
    },
    whenToUse: {
      zh: '团队点子趋同需要二次破局，或便签满墙需要快速民主决策时。',
      en: 'When ideas start feeling similar and again when converging dozens of sketches into 1–2 winners.',
    },
    steps: [
      {
        zh: '用 SCAMPER 追问现有方案：替代(S)、合并(C)、改造(A)、放大/缩小(M)、改作他用(P)、消除(E)、逆转(R)。',
        en: 'Provoke ideas with SCAMPER: Substitute, Combine, Adapt, Modify, Put to another use, Eliminate, Reverse.',
      },
      {
        zh: '归类合并相似创意，为每个候选方向起一个 6 字以内的响亮标题。',
        en: 'Cluster overlapping notes and give each candidate concept a punchy, memorable title.',
      },
      {
        zh: '每人发 3 枚圆点贴纸（可投给同一方案或分散投票），静默投票选出进入原型的 Top 1–2。',
        en: 'Give everyone 3 dot votes to place silently—instantly surfacing the top 1–2 concepts to prototype.',
      },
    ],
    pitfall: {
      zh: '圆点投票变成“跟着队长投”的从众行为，忽略了最具惊喜感的小众高潜力创意。',
      en: 'Letting dot-voting become herd-following instead of silent, independent judgment.',
    },
    videoId: 'vid-proto',
  },
  {
    id: 'tool-storyboard-proto',
    stepIndex: 4,
    stepBadge: { zh: 'Step 05 · 快速原型', en: 'Step 05 · Prototype' },
    name: {
      zh: '故事板与低保真快速原型',
      en: 'Rapid Prototyping & Storyboard',
    },
    duration: { zh: '25–40 分钟', en: '25–40 mins' },
    difficulty: { zh: '进阶', en: 'Intermediate' },
    groupSize: { zh: '3–5 人分工制作', en: '3–5 makers' },
    scenarioTag: { zh: '具象化呈现', en: 'Tangible Mockup' },
    goal: {
      zh: '在最短时间内把抽象概念转化为可体验的 6 格使用流程、纸面界面或物理/AI 概念模型。',
      en: 'Turn an abstract concept into a tangible 6-frame storyboard, paper UI, or visual mockup users can test.',
    },
    whenToUse: {
      zh: '确定主攻方向后，准备拿给真实用户试玩与挑刺之前。',
      en: 'Right after selecting the winning concept and before stepping into user testing.',
    },
    steps: [
      {
        zh: '先画 6 格故事板：触发场景 → 首次接触 → 核心交互 → 关键时刻 → 问题解决 → 后续回访。',
        en: 'Map a 6-frame storyboard: Trigger → First Contact → Core Action → Magic Moment → Outcome → Follow-up.',
      },
      {
        zh: '选择最省时的原型介质（纸面线框、纸板道具、角色扮演剧本，或 AIDT 概念生图）。',
        en: 'Pick the fastest testable medium: paper wireframes, cardboard props, role-play, or AIDT visual renders.',
      },
      {
        zh: '内部先完整走查一遍体验路径，确保受测者能独立看懂并上手操作核心环节。',
        en: 'Run a 2-minute dry run internally so test users can interact without constant explanation.',
      },
    ],
    pitfall: {
      zh: '陷入像素级 UI 配色和无关登录页细节，却漏掉了最关键的核心价值体验环节。',
      en: 'Obsessing over login screens and pixel polish while skipping the core value moment.',
    },
    videoId: 'vid-proto',
  },
  {
    id: 'tool-feedback-grid',
    stepIndex: 5,
    stepBadge: { zh: 'Step 06 · 用户测试', en: 'Step 06 · Test' },
    name: {
      zh: '四象限反馈捕获网格 (+ / − / ? / ✦)',
      en: '4-Quadrant Feedback Grid (+ / − / ? / ✦)',
    },
    duration: { zh: '15–20 分钟', en: '15–20 mins' },
    difficulty: { zh: '入门', en: 'Beginner' },
    groupSize: { zh: '2 人测试 + 3–5 位用户', en: '2 testers + 3–5 users' },
    scenarioTag: { zh: '实战验证复盘', en: 'Live Test Debrief' },
    goal: {
      zh: '在用户测试中结构化记录真实反应，把零散评价直接转化为下一轮迭代清单。',
      en: 'Capture live user-testing reactions cleanly so raw feedback translates directly into next-sprint edits.',
    },
    whenToUse: {
      zh: '邀请 3–5 位真实用户试用原型时同步记录，并在测试结束后立即复盘。',
      en: 'Live during usability tests with 3–5 users and immediately afterward during debrief.',
    },
    steps: [
      {
        zh: '将白板或画布分为四格：+（用户喜欢与顺畅处）、−（卡顿与不满处）、?（引发的新疑问）、✦（现场冒出的新点子）。',
        en: 'Divide the canvas into four quadrants: + (Worked well), − (Friction/Critique), ? (Questions raised), ✦ (New ideas).',
      },
      {
        zh: '测试时保持“递上原型—退后观察—鼓励出声思考”，由记录员实时将原话填入对应象限。',
        en: 'Hand over the prototype, step back, invite think-aloud narration, and log verbatim notes in real time.',
      },
      {
        zh: '复盘时按“高频且致命”原则圈出 Top 3 必改项，明确下一轮原型要调整的具体步骤。',
        en: 'Debrief by circling the top 3 high-frequency blockers and turning them into concrete iteration tasks.',
      },
    ],
    pitfall: {
      zh: '把测试变成“产品发布会”不停替用户点击和解释，结果只收获了礼貌性的“挺好的”。',
      en: 'Pitching the prototype and over-explaining every screen, resulting only in polite compliments.',
    },
  },
];

// ---------------------------------------------------------------------------
// 6. INTERACTIVE MOTION MICRO-VIDEOS (5 Videos x 4 Scenes each)
// ---------------------------------------------------------------------------

export const MICRO_VIDEOS: MicroVideoItem[] = [
  // =========================================================================
  // VIDEO 1: 55 Years of Design Thinking in 60s
  // =========================================================================
  {
    id: 'vid-history',
    title: {
      zh: '60秒看懂设计思维 55 年演进史',
      en: '55 Years of Design Thinking in 60s',
    },
    durationLabel: { zh: '00:40 · 4 幕动画', en: '00:40 · 4 Scenes' },
    category: { zh: '历史演进', en: 'History' },
    voice: 'Ethan',
    voiceLabel: { zh: 'Ethan · 纪录片男声', en: 'Ethan · Documentary Male' },
    coverBg: 'linear-gradient(135deg, #1e293b 0%, #7f1d1d 100%)',
    coverSvg: `<svg viewBox="0 0 320 180" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <line x1="36" y1="108" x2="284" y2="108" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="4 4"/>
      <circle cx="56" cy="108" r="10" fill="#94a3b8"/>
      <circle cx="124" cy="108" r="12" fill="#f59e0b"/>
      <circle cx="196" cy="108" r="14" fill="#ef4444"/>
      <circle cx="268" cy="108" r="16" fill="#a78bfa"/>
      <text x="56" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="#e2e8f0" font-family="system-ui">1969</text>
      <text x="124" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="#fde68a" font-family="system-ui">1991</text>
      <text x="196" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="#fecaca" font-family="system-ui">2005</text>
      <text x="268" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="#ddd6fe" font-family="system-ui">2025+</text>
      <text x="160" y="54" text-anchor="middle" font-size="16" font-weight="800" fill="#ffffff" font-family="system-ui" letter-spacing="0.06em">SIMON → IDEO → d.school → AI</text>
    </svg>`,
    scenes: [
      {
        durationSec: 10,
        headline: {
          zh: '1969–1987 · 当设计成为一门科学',
          en: '1969–1987 · When Design Became a Science',
        },
        subtitle: {
          zh: '西蒙与彼得·罗打破“造型”边界，将设计升华为改写现实的思维方式。',
          en: 'Simon and Rowe lifted design beyond aesthetics into a universal discipline for reshaping reality.',
        },
        narration: {
          zh: '1969年，诺贝尔奖得主赫伯特·西蒙抛出了一个改写世界的想法——凡是将现状变成理想的过程，都是设计。十八年后，哈佛学者彼得·罗正式命名“设计思维”，让破解复杂难题有了清晰的起点。',
          en: 'In 1969, Nobel laureate Herbert Simon offered a radical idea—anyone changing an existing situation into a preferred one is designing. Eighteen years later, Harvard’s Peter Rowe gave that craft its enduring name: Design Thinking.',
        },
        bg: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <rect x="64" y="64" width="210" height="190" rx="16" fill="#ffffff" fill-opacity="0.08" stroke="#94a3b8" stroke-width="1.5"/>
          <text x="169" y="114" text-anchor="middle" font-size="34" font-weight="800" fill="#f8fafc">1969</text>
          <text x="169" y="148" text-anchor="middle" font-size="15" font-weight="700" fill="#cbd5e1">Herbert Simon</text>
          <text x="169" y="176" text-anchor="middle" font-size="12" fill="#94a3b8">Sciences of the Artificial</text>
          <path d="M 284 160 L 354 160" stroke="#f59e0b" stroke-width="3" stroke-dasharray="6 4">
            <animate attributeName="stroke-dashoffset" from="20" to="0" dur="1.2s" repeatCount="indefinite"/>
          </path>
          <polygon points="354,153 368,160 354,167" fill="#f59e0b"/>
          <rect x="376" y="64" width="200" height="190" rx="16" fill="#3b82f6" fill-opacity="0.16" stroke="#60a5fa" stroke-width="1.5"/>
          <text x="476" y="114" text-anchor="middle" font-size="34" font-weight="800" fill="#ffffff">1987</text>
          <text x="476" y="148" text-anchor="middle" font-size="15" font-weight="700" fill="#bfdbfe">Peter Rowe</text>
          <text x="476" y="176" text-anchor="middle" font-size="12" fill="#93c5fd">Design Thinking</text>
          <circle cx="169" cy="218" r="7" fill="#f59e0b">
            <animate attributeName="r" values="6;9;6" dur="2s" repeatCount="indefinite"/>
          </circle>
          <circle cx="476" cy="218" r="7" fill="#60a5fa">
            <animate attributeName="r" values="6;9;6" dur="2s" begin="0.6s" repeatCount="indefinite"/>
          </circle>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '1991 · IDEO 与人间烟火里的三环交集',
          en: '1991 · IDEO & the Human-Centered Sweet Spot',
        },
        subtitle: {
          zh: '走出象牙塔，在用户渴望、技术可行与商业可持续的交汇处点亮突破。',
          en: 'Stepping into real streets to unite what people desire with what endures.',
        },
        narration: {
          zh: '时间来到1991年，IDEO 把设计思维带出书斋，推向烟火气十足的街头。他们先静静观察普通人的困惑，再用胶带和纸板搭出第一版原型——因为真正的创新，总藏在渴望、技术与商业的交汇处。',
          en: 'In 1991, IDEO carried Design Thinking out of academia and into messy, living streets. Watching real people first and prototyping with tape and cardboard, they searched the sweet spot where desire, feasibility, and viability meet.',
        },
        bg: 'linear-gradient(135deg, #451a03 0%, #92400e 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <g opacity="0.9">
            <circle cx="320" cy="118" r="78" fill="#ef4444" fill-opacity="0.32" stroke="#fca5a5" stroke-width="2">
              <animate attributeName="r" values="74;80;74" dur="3.2s" repeatCount="indefinite"/>
            </circle>
            <circle cx="258" cy="204" r="78" fill="#3b82f6" fill-opacity="0.32" stroke="#93c5fd" stroke-width="2">
              <animate attributeName="r" values="74;80;74" dur="3.2s" begin="0.5s" repeatCount="indefinite"/>
            </circle>
            <circle cx="382" cy="204" r="78" fill="#10b981" fill-opacity="0.32" stroke="#6ee7b7" stroke-width="2">
              <animate attributeName="r" values="74;80;74" dur="3.2s" begin="1s" repeatCount="indefinite"/>
            </circle>
          </g>
          <text x="320" y="92" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffff">Desirability · 渴望度</text>
          <text x="236" y="232" text-anchor="middle" font-size="13" font-weight="700" fill="#dbeafe">Feasibility · 可行性</text>
          <text x="404" y="232" text-anchor="middle" font-size="13" font-weight="700" fill="#d1fae5">Viability · 商业性</text>
          <circle cx="320" cy="172" r="24" fill="#ffffff" fill-opacity="0.92"/>
          <text x="320" y="177" text-anchor="middle" font-size="11.5" font-weight="800" fill="#92400e">INNOVATE</text>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '2005 · 两座灯塔，一种全球共创语言',
          en: '2005 · Two Landmarks, One Global Language',
        },
        subtitle: {
          zh: '斯坦福五步法与英国双钻模型，让每一个学科都能携手推开创新的门。',
          en: 'Stanford’s five stages and the Double Diamond gave every discipline a shared map to innovate.',
        },
        narration: {
          zh: '2005年，两座灯塔同时点亮。斯坦福设计学院凝练出五步法，英国设计委员会绘出双钻模型——从此，无论你是工程师、医生还是学生，都能沿着“先发散、再收敛”的节拍，一起推开创新的门。',
          en: 'In 2005, two landmarks lit the map together. Stanford’s d.school distilled five intuitive stages, while the UK Design Council unveiled the Double Diamond—handing engineers, teachers, and students everywhere a shared rhythm to co-create.',
        },
        bg: 'linear-gradient(135deg, #7f1d1d 0%, #b83a3a 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <g transform="translate(46, 118)">
            <rect x="0" y="0" width="96" height="64" rx="14" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-width="1.6"/>
            <text x="48" y="28" text-anchor="middle" font-size="12" font-weight="800" fill="#fecaca">01</text>
            <text x="48" y="48" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">Empathize</text>

            <rect x="112" y="0" width="96" height="64" rx="14" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-width="1.6"/>
            <text x="160" y="28" text-anchor="middle" font-size="12" font-weight="800" fill="#fecaca">02</text>
            <text x="160" y="48" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">Define</text>

            <rect x="224" y="0" width="96" height="64" rx="14" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-width="1.6"/>
            <text x="272" y="28" text-anchor="middle" font-size="12" font-weight="800" fill="#fecaca">03</text>
            <text x="272" y="48" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">Ideate</text>

            <rect x="336" y="0" width="96" height="64" rx="14" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-width="1.6"/>
            <text x="384" y="28" text-anchor="middle" font-size="12" font-weight="800" fill="#fecaca">04</text>
            <text x="384" y="48" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">Prototype</text>

            <rect x="448" y="0" width="96" height="64" rx="14" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-width="1.6"/>
            <text x="496" y="28" text-anchor="middle" font-size="12" font-weight="800" fill="#fecaca">05</text>
            <text x="496" y="48" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">Test</text>

            <circle cx="48" cy="-18" r="6" fill="#fde047">
              <animate attributeName="cx" values="48;160;272;384;496;48" dur="5s" repeatCount="indefinite"/>
            </circle>
          </g>
          <text x="320" y="246" text-anchor="middle" font-size="13" font-weight="600" fill="#fee2e2" letter-spacing="0.06em">STANFORD d.school · 5 STAGES + DOUBLE DIAMOND</text>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '2025+ · AIDT，把时间还给共情与想象',
          en: '2025+ · AIDT: Returning Time to Empathy',
        },
        subtitle: {
          zh: '本地 AI 接管记录与制图，让人类专注于倾听、判断与创造性飞跃。',
          en: 'Local AI handles the friction so humans can focus on listening, judgment, and bold leaps.',
        },
        narration: {
          zh: '今天，故事写到你眼前。AIDT 把本地大模型、实时转写与概念生图融入设计思维工作坊——当 AI 接管繁琐记录，人类便拥有了最奢侈的礼物：去倾听一声叹气，去构想一个更温柔的未来。',
          en: 'Today, the next chapter opens with you. AIDT weaves local AI, live transcription, and instant visual renders into a seven-step studio—freeing humans from clerical noise to listen deeper, judge wisely, and imagine a kinder future.',
        },
        bg: 'linear-gradient(135deg, #312e81 0%, #6d28d9 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <circle cx="320" cy="156" r="56" fill="#ffffff" fill-opacity="0.14" stroke="#c4b5fd" stroke-width="2"/>
          <circle cx="320" cy="156" r="88" fill="none" stroke="#a78bfa" stroke-width="1.2" stroke-dasharray="6 6">
            <animateTransform attributeName="transform" type="rotate" from="0 320 156" to="360 320 156" dur="14s" repeatCount="indefinite"/>
          </circle>
          <text x="320" y="152" text-anchor="middle" font-size="22" font-weight="800" fill="#ffffff">AIDT</text>
          <text x="320" y="174" text-anchor="middle" font-size="11" font-weight="600" fill="#ddd6fe">Human + Local AI</text>

          <rect x="64" y="72" width="136" height="44" rx="12" fill="#ffffff" fill-opacity="0.12" stroke="#ddd6fe" stroke-width="1.2"/>
          <text x="132" y="99" text-anchor="middle" font-size="12.5" font-weight="700" fill="#ffffff">Local LLM 引导</text>

          <rect x="440" y="72" width="136" height="44" rx="12" fill="#ffffff" fill-opacity="0.12" stroke="#ddd6fe" stroke-width="1.2"/>
          <text x="508" y="99" text-anchor="middle" font-size="12.5" font-weight="700" fill="#ffffff">Live ASR 访谈转写</text>

          <rect x="64" y="200" width="136" height="44" rx="12" fill="#ffffff" fill-opacity="0.12" stroke="#ddd6fe" stroke-width="1.2"/>
          <text x="132" y="227" text-anchor="middle" font-size="12.5" font-weight="700" fill="#ffffff">SD 概念原型图</text>

          <rect x="440" y="200" width="136" height="44" rx="12" fill="#ffffff" fill-opacity="0.12" stroke="#ddd6fe" stroke-width="1.2"/>
          <text x="508" y="227" text-anchor="middle" font-size="12.5" font-weight="700" fill="#ffffff">A1 报告自动生成</text>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // VIDEO 2: Double Diamond — Diverge Before Converge
  // =========================================================================
  {
    id: 'vid-diamond',
    title: {
      zh: '双钻模型：为什么必须先发散再收敛？',
      en: 'Double Diamond: Diverge Before Converge',
    },
    durationLabel: { zh: '00:40 · 4 幕动画', en: '00:40 · 4 Scenes' },
    category: { zh: '核心框架', en: 'Framework' },
    voice: 'Ethan',
    voiceLabel: { zh: 'Ethan · 纪录片男声', en: 'Ethan · Documentary Male' },
    coverBg: 'linear-gradient(135deg, #991b1b 0%, #0f766e 100%)',
    coverSvg: `<svg viewBox="0 0 320 180" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <polygon points="34,94 97,46 160,94 97,142" fill="#ffffff" fill-opacity="0.18" stroke="#fecaca" stroke-width="2.2"/>
      <polygon points="160,94 223,46 286,94 223,142" fill="#ffffff" fill-opacity="0.18" stroke="#99f6e4" stroke-width="2.2"/>
      <circle cx="160" cy="94" r="6" fill="#ffffff"/>
      <text x="97" y="98" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff" font-family="system-ui">PROBLEM</text>
      <text x="223" y="98" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff" font-family="system-ui">SOLUTION</text>
    </svg>`,
    scenes: [
      {
        durationSec: 10,
        headline: {
          zh: '最昂贵的陷阱：把错题答得很漂亮',
          en: 'The Costliest Trap: Perfecting the Wrong Answer',
        },
        subtitle: {
          zh: '跳过问题探索直奔方案，往往只是用 80% 的心血打造没人需要的精致外壳。',
          en: 'Rushing past discovery means spending 80% of your craft building something nobody asked for.',
        },
        narration: {
          zh: '你一定见过这一幕：刚拿到题目不到五分钟，会议室里已经开始争论按钮该放哪儿。结果忙活两周，才发现用户根本不需要它。双钻模型的第一条智慧，就是把“问题”与“方案”彻底分开。',
          en: 'You have seen this movie before: five minutes into a brief, the room is already debating button colors—only to learn weeks later no one needed the app. The Double Diamond begins by separating problem from solution.',
        },
        bg: 'linear-gradient(135deg, #18181b 0%, #3f3f46 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <line x1="90" y1="160" x2="520" y2="160" stroke="#ef4444" stroke-width="3" stroke-dasharray="8 6"/>
          <circle cx="90" cy="160" r="14" fill="#f8fafc"/>
          <text x="90" y="196" text-anchor="middle" font-size="12" font-weight="700" fill="#e4e4e7">Brief 命题</text>
          <circle cx="520" cy="160" r="16" fill="#ef4444"/>
          <path d="M512 152 L528 168 M528 152 L512 168" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
          <text x="520" y="198" text-anchor="middle" font-size="12" font-weight="700" fill="#fca5a5">Wrong Solution</text>
          <circle cx="90" cy="160" r="7" fill="#fbbf24">
            <animate attributeName="cx" values="90;520" dur="2.6s" repeatCount="indefinite"/>
          </circle>
          <text x="305" y="136" text-anchor="middle" font-size="14" font-weight="700" fill="#fca5a5">跳过调研 · 直奔预设方案 ✕</text>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '第一颗钻石：先敞开视野，再精准落锚',
          en: 'Diamond 1: Explore Wide, Anchor Deep',
        },
        subtitle: {
          zh: '走进真实场景搜集意外线索，再将其凝练为一句直击痛点的 HMW。',
          en: 'Gather surprising human clues in the field, then distill them into one piercing HMW.',
        },
        narration: {
          zh: '第一颗钻石，属于未知的问题空间。我们先像探险家一样向外发散，走进现场听见意想不到的故事；再冷静收敛，把满墙线索锻造成一句直击要害的发问——确保我们真正在做正确的事。',
          en: 'The first diamond belongs to discovery. First, diverge outward like a field explorer, collecting unexpected human truths; then converge inward into one piercing question—making certain you are solving the right problem.',
        },
        bg: 'linear-gradient(135deg, #7f1d1d 0%, #b83a3a 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <polygon points="100,160 320,56 540,160 320,264" fill="#ffffff" fill-opacity="0.14" stroke="#ffffff" stroke-width="2.5"/>
          <line x1="320" y1="56" x2="320" y2="264" stroke="#fecaca" stroke-width="1.5" stroke-dasharray="5 5"/>
          <text x="218" y="156" text-anchor="middle" font-size="18" font-weight="800" fill="#ffffff">DISCOVER ↗</text>
          <text x="218" y="180" text-anchor="middle" font-size="12" fill="#fee2e2">访谈 · 观察 · 痛点线索</text>
          <text x="422" y="156" text-anchor="middle" font-size="18" font-weight="800" fill="#ffffff">DEFINE ↘</text>
          <text x="422" y="180" text-anchor="middle" font-size="12" fill="#fee2e2">画像 · 洞察 · HMW</text>
          <circle cx="540" cy="160" r="10" fill="#fde047">
            <animate attributeName="r" values="8;12;8" dur="1.8s" repeatCount="indefinite"/>
          </circle>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '第二颗钻石：先疯狂绽放，再真实淬炼',
          en: 'Diamond 2: Imagine Wildly, Refine in Reality',
        },
        subtitle: {
          zh: '围绕好问题激荡出多元解法，再用低保真原型让真实用户投票。',
          en: 'Spark competing possibilities around the challenge, then let real users shape the winner.',
        },
        narration: {
          zh: '握紧那句好问题，才算踏入第二颗钻石。这一次，我们先大胆发散，用疯狂八分钟画下截然不同的解法；再迅速做成纸面原型递到用户手里，让真实世界的回声，帮我们筛出最动人的答案。',
          en: 'Only with that sharp question do you enter the second diamond. Diverge boldly with rough sketches and wild alternatives, then hand scrappy prototypes to real people—letting lived reactions guide what survives into reality.',
        },
        bg: 'linear-gradient(135deg, #064e3b 0%, #0a7a61 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <polygon points="100,160 320,56 540,160 320,264" fill="#ffffff" fill-opacity="0.14" stroke="#ffffff" stroke-width="2.5"/>
          <line x1="320" y1="56" x2="320" y2="264" stroke="#a7f3d0" stroke-width="1.5" stroke-dasharray="5 5"/>
          <text x="218" y="156" text-anchor="middle" font-size="18" font-weight="800" fill="#ffffff">DEVELOP ↗</text>
          <text x="218" y="180" text-anchor="middle" font-size="12" fill="#d1fae5">Crazy 8s · SCAMPER</text>
          <text x="422" y="156" text-anchor="middle" font-size="18" font-weight="800" fill="#ffffff">DELIVER ↘</text>
          <text x="422" y="180" text-anchor="middle" font-size="12" fill="#d1fae5">快速原型 · 反馈迭代</text>
          <circle cx="540" cy="160" r="10" fill="#34d399">
            <animate attributeName="r" values="8;12;8" dur="1.8s" repeatCount="indefinite"/>
          </circle>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '如呼吸般的创新节拍：随时回溯，永不止步',
          en: 'The Breathing Rhythm of Great Design',
        },
        subtitle: {
          zh: '先做正确的事，再把事做正确——每一次回溯，都让你更靠近真相。',
          en: 'First design the right thing, then design things right—looping back whenever truth calls.',
        },
        narration: {
          zh: '把双钻想象成一次深呼吸——吸气时敞开想象，呼气时果断取舍。它更不是一条单行道：只要测试揭开了新真相，就勇敢转身再走一圈。先做正确的事，再把事做正确，创新便有了方向。',
          en: 'Think of the Double Diamond as breathing—inhale wide without judgment, exhale with decisive clarity. And it is never a one-way street: whenever testing reveals a deeper truth, loop back freely. Design the right thing, then design it right.',
        },
        bg: 'linear-gradient(135deg, #1e1b4b 0%, #0f766e 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <polygon points="60,160 190,82 320,160 190,238" fill="#ef4444" fill-opacity="0.24" stroke="#fca5a5" stroke-width="2.2"/>
          <polygon points="320,160 450,82 580,160 450,238" fill="#10b981" fill-opacity="0.24" stroke="#6ee7b7" stroke-width="2.2"/>
          <path d="M 480 236 C 400 290, 240 290, 170 236" fill="none" stroke="#fde047" stroke-width="2.2" stroke-dasharray="6 4">
            <animate attributeName="stroke-dashoffset" from="24" to="0" dur="1.6s" repeatCount="indefinite"/>
          </path>
          <text x="320" y="294" text-anchor="middle" font-size="12.5" font-weight="700" fill="#fde047">↻ Iterate Anytime · 随时回溯迭代</text>
          <text x="190" y="165" text-anchor="middle" font-size="13.5" font-weight="800" fill="#ffffff">做正确的事</text>
          <text x="450" y="165" text-anchor="middle" font-size="13.5" font-weight="800" fill="#ffffff">把事做正确</text>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // VIDEO 3: 6 Essential Design Thinking Mindsets
  // =========================================================================
  {
    id: 'vid-mindset',
    title: {
      zh: '新手必学：设计思维 6 大核心 Mindset',
      en: '6 Essential Design Thinking Mindsets',
    },
    durationLabel: { zh: '00:40 · 4 幕动画', en: '00:40 · 4 Scenes' },
    category: { zh: '思维心智', en: 'Mindsets' },
    voice: 'Cherry',
    voiceLabel: { zh: 'Cherry · 导师女声', en: 'Cherry · Mentor Female' },
    coverBg: 'linear-gradient(135deg, #1d4ed8 0%, #6d28d9 100%)',
    coverSvg: `<svg viewBox="0 0 320 180" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <g fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.5">
        <rect x="34" y="34" width="76" height="48" rx="10"/>
        <rect x="122" y="34" width="76" height="48" rx="10"/>
        <rect x="210" y="34" width="76" height="48" rx="10"/>
        <rect x="34" y="96" width="76" height="48" rx="10"/>
        <rect x="122" y="96" width="76" height="48" rx="10"/>
        <rect x="210" y="96" width="76" height="48" rx="10"/>
      </g>
      <text x="72" y="63" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff" font-family="system-ui">01 共情</text>
      <text x="160" y="63" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff" font-family="system-ui">02 模糊</text>
      <text x="248" y="63" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff" font-family="system-ui">03 展示</text>
      <text x="72" y="125" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff" font-family="system-ui">04 试错</text>
      <text x="160" y="125" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff" font-family="system-ui">05 延迟</text>
      <text x="248" y="125" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff" font-family="system-ui">06 共创</text>
    </svg>`,
    scenes: [
      {
        durationSec: 10,
        headline: {
          zh: '画布是舞台，心智才是灵魂',
          en: 'Canvases Are the Stage; Mindsets Are the Soul',
        },
        subtitle: {
          zh: '满墙便利贴并不等于创新，真正点亮工作坊的是 6 种底层思维习惯。',
          en: 'Sticky notes alone never spark breakthroughs—six creative mindsets bring every studio to life.',
        },
        narration: {
          zh: '把整面墙贴满五颜六色的便利贴，就等于在做设计思维了吗？其实，画布和工具只是舞台——真正让工作坊发光的，藏在团队的六种底层心智里。',
          en: 'Does covering a wall in colorful sticky notes automatically mean you are practicing Design Thinking? Not quite. Canvases are only the stage—what makes a studio come alive are six quiet, transformative mindsets.',
        },
        bg: 'linear-gradient(135deg, #1e3a8a 0%, #3730a3 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <circle cx="320" cy="160" r="88" fill="#ffffff" fill-opacity="0.1" stroke="#93c5fd" stroke-width="2"/>
          <circle cx="320" cy="160" r="52" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-width="2">
            <animate attributeName="r" values="48;56;48" dur="2.6s" repeatCount="indefinite"/>
          </circle>
          <text x="320" y="156" text-anchor="middle" font-size="22" font-weight="800" fill="#ffffff">6 MINDSETS</text>
          <text x="320" y="178" text-anchor="middle" font-size="11.5" fill="#dbeafe">The Operating System</text>
          <circle cx="150" cy="96" r="10" fill="#f87171"/>
          <circle cx="490" cy="96" r="10" fill="#34d399"/>
          <circle cx="130" cy="218" r="10" fill="#fbbf24"/>
          <circle cx="510" cy="218" r="10" fill="#c084fc"/>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '01 以人为本  &  02 拥抱模糊',
          en: '01 Human Empathy & 02 Embrace Ambiguity',
        },
        subtitle: {
          zh: '放下“我以为”走近真实人群，在迷雾未散时依然保持探索的从容。',
          en: 'Trade assumptions for curiosity, and stay calm in the mist until deeper truths appear.',
        },
        narration: {
          zh: '前两种心智，教你看见真相。以人为本，提醒你放下“我以为”，去听见用户未说出口的渴望；拥抱模糊，让你在浓雾里依然沉得住气，不急着抓起第一个平庸答案。',
          en: 'The first two mindsets sharpen how you see. Human empathy asks you to trade assumptions for curiosity, while embracing ambiguity lets you breathe calmly in the fog instead of grabbing the first safe answer.',
        },
        bg: 'linear-gradient(135deg, #881337 0%, #1d4ed8 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <rect x="64" y="68" width="236" height="184" rx="18" fill="#ffffff" fill-opacity="0.14" stroke="#fda4af" stroke-width="1.8"/>
          <text x="182" y="122" text-anchor="middle" font-size="30" font-weight="800" fill="#fda4af">01</text>
          <text x="182" y="160" text-anchor="middle" font-size="17" font-weight="700" fill="#ffffff">以人为本 · Empathy</text>
          <text x="182" y="192" text-anchor="middle" font-size="12" fill="#ffe4e6">倾听原话 · 观察真实场景</text>

          <rect x="340" y="68" width="236" height="184" rx="18" fill="#ffffff" fill-opacity="0.14" stroke="#93c5fd" stroke-width="1.8"/>
          <text x="458" y="122" text-anchor="middle" font-size="30" font-weight="800" fill="#93c5fd">02</text>
          <text x="458" y="160" text-anchor="middle" font-size="17" font-weight="700" fill="#ffffff">拥抱模糊 · Ambiguity</text>
          <text x="458" y="192" text-anchor="middle" font-size="12" fill="#dbeafe">延后定论 · 享受探索过程</text>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '03 展示而非空谈  &  04 快速试错',
          en: '03 Show, Don’t Tell & 04 Fail Early',
        },
        subtitle: {
          zh: '三分钟草图胜过半小时空辩，把原型当乐高而非瓷器，越快迭代越惊艳。',
          en: 'A three-minute sketch beats endless debate—treat prototypes like LEGO, not porcelain.',
        },
        narration: {
          zh: '接下来，是把灵感落地的双引擎。展示而非空谈，用三分钟潦草草图终结半小时争执；快速试错，把原型当成乐高而非瓷器——越早发现哪里行不通，就越快遇见惊喜。',
          en: 'Next come the engines of momentum. Show, don’t tell settles half-hour debates with a three-minute sketch, while failing early treats prototypes like LEGO, not porcelain—turning every stumble into faster discovery.',
        },
        bg: 'linear-gradient(135deg, #065f46 0%, #92400e 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <rect x="64" y="68" width="236" height="184" rx="18" fill="#ffffff" fill-opacity="0.14" stroke="#6ee7b7" stroke-width="1.8"/>
          <text x="182" y="122" text-anchor="middle" font-size="30" font-weight="800" fill="#6ee7b7">03</text>
          <text x="182" y="160" text-anchor="middle" font-size="17" font-weight="700" fill="#ffffff">展示而非空谈</text>
          <text x="182" y="192" text-anchor="middle" font-size="12" fill="#d1fae5">草图 · 故事板 · 低保真模型</text>

          <rect x="340" y="68" width="236" height="184" rx="18" fill="#ffffff" fill-opacity="0.14" stroke="#fcd34d" stroke-width="1.8"/>
          <text x="458" y="122" text-anchor="middle" font-size="30" font-weight="800" fill="#fcd34d">04</text>
          <text x="458" y="160" text-anchor="middle" font-size="17" font-weight="700" fill="#ffffff">快速试错迭代</text>
          <text x="458" y="192" text-anchor="middle" font-size="12" fill="#fef3c7">小步验证 · 把失败变洞见</text>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '05 延迟评判  &  06 跨学科共创',
          en: '05 Defer Judgment & 06 Radical Collaboration',
        },
        subtitle: {
          zh: '用“是的，而且……”守护脆弱火花，像爵士乐队般在碰撞中即兴合奏。',
          en: 'Protect fragile sparks with “Yes, and…” and riff together like a jazz ensemble.',
        },
        narration: {
          zh: '最后两种心智，决定团队能走多远。发散时延迟评判，用“是的，而且……”护住每颗脆弱火花；跨学科共创，让不同背景像爵士乐队般即兴合奏——当心智就位，好点子自然生长。',
          en: 'The final two mindsets unlock the whole room. Defer judgment with “Yes, and…” to protect fragile sparks, and collaborate radically like a jazz ensemble—because when the right mindsets take root, great ideas grow naturally.',
        },
        bg: 'linear-gradient(135deg, #4c1d95 0%, #0f766e 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <rect x="64" y="68" width="236" height="184" rx="18" fill="#ffffff" fill-opacity="0.14" stroke="#ddd6fe" stroke-width="1.8"/>
          <text x="182" y="122" text-anchor="middle" font-size="30" font-weight="800" fill="#ddd6fe">05</text>
          <text x="182" y="160" text-anchor="middle" font-size="17" font-weight="700" fill="#ffffff">延迟评判 · Yes, and</text>
          <text x="182" y="192" text-anchor="middle" font-size="12" fill="#ede9fe">先量后质 · 保护脆弱火花</text>

          <rect x="340" y="68" width="236" height="184" rx="18" fill="#ffffff" fill-opacity="0.14" stroke="#5eead4" stroke-width="1.8"/>
          <text x="458" y="122" text-anchor="middle" font-size="30" font-weight="800" fill="#5eead4">06</text>
          <text x="458" y="160" text-anchor="middle" font-size="17" font-weight="700" fill="#ffffff">跨学科共创</text>
          <text x="458" y="192" text-anchor="middle" font-size="12" fill="#ccfbf1">静默书写 · 多视角碰撞</text>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // VIDEO 4: Running an Unbiased Empathy Interview (Step 02)
  // =========================================================================
  {
    id: 'vid-interview',
    title: {
      zh: '如何做好一场不带偏见的同理心访谈',
      en: 'Running an Unbiased Empathy Interview',
    },
    durationLabel: { zh: '00:40 · 4 幕动画', en: '00:40 · 4 Scenes' },
    category: { zh: 'Step 02 实战', en: 'Step 02 Practice' },
    voice: 'Cherry',
    voiceLabel: { zh: 'Cherry · 导师女声', en: 'Cherry · Mentor Female' },
    stepIndex: 1,
    coverBg: 'linear-gradient(135deg, #9f1239 0%, #b83a3a 100%)',
    coverSvg: `<svg viewBox="0 0 320 180" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <rect x="44" y="42" width="124" height="52" rx="14" fill="#ffffff" fill-opacity="0.2" stroke="#ffffff" stroke-width="1.8"/>
      <text x="106" y="73" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff" font-family="system-ui">Tell me a story...</text>
      <rect x="152" y="96" width="124" height="48" rx="14" fill="#fde047" fill-opacity="0.22" stroke="#fde047" stroke-width="1.8"/>
      <text x="214" y="125" text-anchor="middle" font-size="12" font-weight="700" fill="#fef08a" font-family="system-ui">Last week I felt...</text>
    </svg>`,
    scenes: [
      {
        durationSec: 10,
        headline: {
          zh: '铁律一：打捞真实故事，拒绝假设推销',
          en: 'Rule 1: Gather Real Stories, Skip Hypotheticals',
        },
        subtitle: {
          zh: '少问“你会用吗”，多问“能讲讲最近一次让你卡住的经过吗？”',
          en: 'Trade “Would you use this?” for “Walk me through the last time you felt stuck.”',
        },
        narration: {
          zh: '想象你走进一家咖啡馆，先别急着推销你的点子——问“你会用这个功能吗”，往往只换来礼貌的点头。换一句“能讲讲上次卡住你的经过吗？”，真实的故事才会向你敞开。',
          en: 'Picture sitting across from someone at a café. Pitching “Would you use this feature?” only earns polite nods. Ask instead, “Walk me through the last time you felt stuck”—and watch real stories unfold.',
        },
        bg: 'linear-gradient(135deg, #881337 0%, #be123c 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <rect x="56" y="76" width="244" height="156" rx="16" fill="#000000" fill-opacity="0.25" stroke="#fda4af" stroke-width="1.5" stroke-dasharray="5 4"/>
          <text x="178" y="114" text-anchor="middle" font-size="13" font-weight="800" fill="#fda4af">✕ AVOID · 避免</text>
          <text x="178" y="152" text-anchor="middle" font-size="14" font-weight="600" fill="#ffe4e6">“你觉得我们这个</text>
          <text x="178" y="176" text-anchor="middle" font-size="14" font-weight="600" fill="#ffe4e6">新功能好用吗？”</text>

          <rect x="340" y="76" width="244" height="156" rx="16" fill="#ffffff" fill-opacity="0.16" stroke="#6ee7b7" stroke-width="2.2"/>
          <text x="462" y="114" text-anchor="middle" font-size="13" font-weight="800" fill="#6ee7b7">✓ ASK · 推荐</text>
          <text x="462" y="152" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffff">“能讲讲最近一次</text>
          <text x="462" y="176" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffff">让你卡住的经历吗？”</text>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '铁律二：80% 倾听，守住黄金 3 秒沉默',
          en: 'Rule 2: Listen 80% & Trust the 3-Second Silence',
        },
        subtitle: {
          zh: '别急着填满停顿——最坦诚的心里话，往往诞生在那三秒安静之后。',
          en: 'Hold three quiet seconds after a pause—the deepest honesty lives right inside the silence.',
        },
        narration: {
          zh: '一场动人的访谈，你只说两成，把八成的空间留给对方。当受访者说完停顿下来，请温柔地默数三秒，别急着接话——最滚烫的真心话，常常就藏在那三秒安静之后。',
          en: 'In a truly human interview, speak twenty percent and listen eighty. When your partner pauses, hold three quiet seconds without rushing in—the most honest confession almost always blooms inside that silence.',
        },
        bg: 'linear-gradient(135deg, #1e293b 0%, #0f766e 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <rect x="96" y="116" width="448" height="36" rx="18" fill="#ffffff" fill-opacity="0.14"/>
          <rect x="96" y="116" width="90" height="36" rx="18" fill="#f87171"/>
          <rect x="192" y="116" width="352" height="36" rx="18" fill="#10b981"/>
          <text x="141" y="139" text-anchor="middle" font-size="12" font-weight="800" fill="#ffffff">20% 提问</text>
          <text x="368" y="139" text-anchor="middle" font-size="13" font-weight="800" fill="#ffffff">80% 深度倾听 · Deep Listening</text>

          <g transform="translate(320, 218)">
            <circle cx="0" cy="0" r="28" fill="none" stroke="#5eead4" stroke-width="2" opacity="0.8">
              <animate attributeName="r" values="24;42;24" dur="3s" repeatCount="indefinite"/>
              <animate attributeName="opacity" values="0.9;0.2;0.9" dur="3s" repeatCount="indefinite"/>
            </circle>
            <text x="0" y="6" text-anchor="middle" font-size="15" font-weight="800" fill="#ffffff">3s 停顿</text>
          </g>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '铁律三：情绪波澜处，就是洞察的暗门',
          en: 'Rule 3: Follow the Sigh to Find the Insight',
        },
        subtitle: {
          zh: '捕捉叹气、皱眉与眼里的光，温柔追问背后的感受与原因。',
          en: 'Notice every sigh, frown, or spark—gently ask how it felt and why it mattered.',
        },
        narration: {
          zh: '留心对方突然的皱眉、一声轻叹，或眼里闪过的亮光。就在那一刻停下来，轻轻追问：“当时你心里是什么感觉？”因为每一个情绪的波澜，都是通往深层洞察的暗门。',
          en: 'Watch closely for a subtle frown, a quiet sigh, or a sudden spark in their eyes. Pause right there and ask gently, “How did that moment feel?” Every emotional ripple is a doorway into deeper insight.',
        },
        bg: 'linear-gradient(135deg, #431407 0%, #b4690e 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <path d="M 80 210 Q 170 210, 230 160 T 380 118 T 560 175" fill="none" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="230" cy="160" r="10" fill="#ffffff" stroke="#b4690e" stroke-width="3"/>
          <circle cx="380" cy="118" r="13" fill="#fde047">
            <animate attributeName="r" values="11;16;11" dur="1.8s" repeatCount="indefinite"/>
          </circle>
          <rect x="292" y="54" width="176" height="40" rx="12" fill="#ffffff" fill-opacity="0.18" stroke="#fde047" stroke-width="1.5"/>
          <text x="380" y="79" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">情绪峰值 → 追问 Why?</text>
          <text x="320" y="264" text-anchor="middle" font-size="12.5" fill="#fef3c7">捕捉原话 · 动作 · 情绪转折</text>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '把笔交给 AI，把眼神留给眼前的人',
          en: 'Hand Notes to AI, Give Your Eyes to the Person',
        },
        subtitle: {
          zh: 'AIDT 离线转写自动记录原话，助你专注倾听并一键凝练同理心地图。',
          en: 'AIDT’s offline transcription frees you to stay present, then maps every quote cleanly.',
        },
        narration: {
          zh: '在 AIDT 第二步里，打开本地离线语音转写，把记笔记交给 AI，把眼神和温度留给眼前的人。访谈结束，原话瞬间汇入同理心地图——当你真正听懂了人，好设计已在路上。',
          en: 'In AIDT Step 02, turn on offline live transcription—let local AI capture every quote while you offer your full eye contact and warmth. When you truly hear someone, the right design is already taking shape.',
        },
        bg: 'linear-gradient(135deg, #1e1b4b 0%, #9f1239 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <rect x="130" y="56" width="180" height="96" rx="12" fill="#ffffff" fill-opacity="0.15" stroke="#fda4af" stroke-width="1.5"/>
          <text x="220" y="100" text-anchor="middle" font-size="16" font-weight="800" fill="#ffffff">SAY</text>
          <text x="220" y="124" text-anchor="middle" font-size="11.5" fill="#ffe4e6">真实原话</text>

          <rect x="330" y="56" width="180" height="96" rx="12" fill="#ffffff" fill-opacity="0.15" stroke="#93c5fd" stroke-width="1.5"/>
          <text x="420" y="100" text-anchor="middle" font-size="16" font-weight="800" fill="#ffffff">THINK</text>
          <text x="420" y="124" text-anchor="middle" font-size="11.5" fill="#dbeafe">潜台词与顾虑</text>

          <rect x="130" y="168" width="180" height="96" rx="12" fill="#ffffff" fill-opacity="0.15" stroke="#6ee7b7" stroke-width="1.5"/>
          <text x="220" y="212" text-anchor="middle" font-size="16" font-weight="800" fill="#ffffff">DO</text>
          <text x="220" y="236" text-anchor="middle" font-size="11.5" fill="#d1fae5">行为与替代动作</text>

          <rect x="330" y="168" width="180" height="96" rx="12" fill="#ffffff" fill-opacity="0.15" stroke="#fde047" stroke-width="1.5"/>
          <text x="420" y="212" text-anchor="middle" font-size="16" font-weight="800" fill="#ffffff">FEEL</text>
          <text x="420" y="236" text-anchor="middle" font-size="11.5" fill="#fef9c3">核心情绪</text>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // VIDEO 5: Crazy 8s + Storyboard in 10 Mins (Step 05)
  // =========================================================================
  {
    id: 'vid-proto',
    title: {
      zh: 'Crazy 8s + Storyboard：10 分钟做出可测原型',
      en: 'Crazy 8s + Storyboard in 10 Mins',
    },
    durationLabel: { zh: '00:40 · 4 幕动画', en: '00:40 · 4 Scenes' },
    category: { zh: 'Step 04–05 实战', en: 'Step 04–05 Practice' },
    voice: 'Cherry',
    voiceLabel: { zh: 'Cherry · 导师女声', en: 'Cherry · Mentor Female' },
    stepIndex: 4,
    coverBg: 'linear-gradient(135deg, #065f46 0%, #1d4ed8 100%)',
    coverSvg: `<svg viewBox="0 0 320 180" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <g fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-opacity="0.75" stroke-width="1.4">
        <rect x="36" y="34" width="56" height="50" rx="6"/>
        <rect x="100" y="34" width="56" height="50" rx="6"/>
        <rect x="164" y="34" width="56" height="50" rx="6"/>
        <rect x="228" y="34" width="56" height="50" rx="6"/>
        <rect x="36" y="94" width="56" height="50" rx="6"/>
        <rect x="100" y="94" width="56" height="50" rx="6"/>
        <rect x="164" y="94" width="56" height="50" rx="6"/>
        <rect x="228" y="94" width="56" height="50" rx="6"/>
      </g>
      <circle cx="192" cy="119" r="9" fill="#fde047"/>
      <text x="160" y="166" text-anchor="middle" font-size="11" font-weight="700" fill="#d1fae5" font-family="system-ui">8 MINS SKETCH → 6-FRAME STORYBOARD</text>
    </svg>`,
    scenes: [
      {
        durationSec: 10,
        headline: {
          zh: '第一步：折出 8 格，逼出第 5 格之后的魔法',
          en: 'Step 1: Fold 8 Panels, Unlock Panel-Five Magic',
        },
        subtitle: {
          zh: '别怕画得丑——用 60 秒倒计时和火柴人，把惯性脑海里的惊喜逼出来。',
          en: 'Forget neat art—60-second stick-figure sprints push past obvious answers into breakthroughs.',
        },
        narration: {
          zh: '别怕画得丑——拿起一张 A4 纸对折三次，我们就用疯狂八分钟打破大脑惯性。每六十秒画一个截然不同的解法：前两格往往很平庸，真正的魔法，总在第五到第八格悄然降临。',
          en: 'Forget drawing beautifully—fold one sheet into eight panels and let Crazy 8s break your mental autopilot. One fresh sketch every sixty seconds: the first three feel obvious, while the real magic wakes up in panels five through eight.',
        },
        bg: 'linear-gradient(135deg, #064e3b 0%, #0f766e 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <g transform="translate(80, 54)" fill="#ffffff" fill-opacity="0.14" stroke="#99f6e4" stroke-width="1.6">
            <rect x="0" y="0" width="110" height="96" rx="10"/>
            <rect x="124" y="0" width="110" height="96" rx="10"/>
            <rect x="248" y="0" width="110" height="96" rx="10"/>
            <rect x="372" y="0" width="110" height="96" rx="10"/>
            <rect x="0" y="112" width="110" height="96" rx="10"/>
            <rect x="124" y="112" width="110" height="96" rx="10"/>
            <rect x="248" y="112" width="110" height="96" rx="10" fill="#fde047" fill-opacity="0.28" stroke="#fde047" stroke-width="2.4"/>
            <rect x="372" y="112" width="110" height="96" rx="10"/>
          </g>
          <text x="135" y="108" text-anchor="middle" font-size="14" font-weight="800" fill="#ccfbf1">#1</text>
          <text x="259" y="108" text-anchor="middle" font-size="14" font-weight="800" fill="#ccfbf1">#2</text>
          <text x="383" y="108" text-anchor="middle" font-size="14" font-weight="800" fill="#ccfbf1">#3</text>
          <text x="507" y="108" text-anchor="middle" font-size="14" font-weight="800" fill="#ccfbf1">#4</text>
          <text x="135" y="220" text-anchor="middle" font-size="14" font-weight="800" fill="#ccfbf1">#5</text>
          <text x="259" y="220" text-anchor="middle" font-size="14" font-weight="800" fill="#ccfbf1">#6</text>
          <text x="383" y="220" text-anchor="middle" font-size="15" font-weight="800" fill="#fde047">#7 ★</text>
          <text x="507" y="220" text-anchor="middle" font-size="14" font-weight="800" fill="#ccfbf1">#8</text>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '第二步：静默圆点投票，30 秒看见共识',
          en: 'Step 2: Silent Dot-Voting, Clarity in 30 Seconds',
        },
        subtitle: {
          zh: '草图上墙、每人三票静默落点，告别会议室拉锯，让好点子自己发光。',
          en: 'Pin every sheet, place three quiet dots each, and let the sharpest idea rise effortlessly.',
        },
        narration: {
          zh: '倒计时一响，立刻停笔上墙！每人两分钟讲清核心巧思，接着领三枚彩色圆点静默投票。没有无休止的拉锯争辩，三十秒内，团队最具共鸣的方向就会从墙面跃然而出。',
          en: 'When the bell rings, pens down and sheets up. After crisp two-minute walkthroughs, everyone casts three silent dot votes—no endless debates, just thirty quiet seconds for the sharpest direction to rise off the wall.',
        },
        bg: 'linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <rect x="74" y="76" width="144" height="168" rx="14" fill="#ffffff" fill-opacity="0.14" stroke="#93c5fd" stroke-width="1.6"/>
          <rect x="248" y="64" width="144" height="192" rx="14" fill="#ffffff" fill-opacity="0.22" stroke="#fde047" stroke-width="2.6"/>
          <rect x="422" y="76" width="144" height="168" rx="14" fill="#ffffff" fill-opacity="0.14" stroke="#93c5fd" stroke-width="1.6"/>

          <text x="146" y="122" text-anchor="middle" font-size="14" font-weight="700" fill="#dbeafe">Idea A</text>
          <text x="320" y="114" text-anchor="middle" font-size="16" font-weight="800" fill="#fde047">Idea B · TOP</text>
          <text x="494" y="122" text-anchor="middle" font-size="14" font-weight="700" fill="#dbeafe">Idea C</text>

          <circle cx="146" cy="186" r="9" fill="#f87171"/>
          <circle cx="290" cy="186" r="10" fill="#fde047"/>
          <circle cx="320" cy="186" r="10" fill="#fde047"/>
          <circle cx="350" cy="186" r="10" fill="#fde047"/>
          <circle cx="305" cy="214" r="10" fill="#34d399"/>
          <circle cx="335" cy="214" r="10" fill="#34d399"/>
          <circle cx="480" cy="186" r="9" fill="#f87171"/>
          <circle cx="508" cy="186" r="9" fill="#f87171"/>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '第三步：像导演一样，用 6 格故事板拍出体验',
          en: 'Step 3: Direct the Journey in 6 Storyboard Frames',
        },
        subtitle: {
          zh: '无需一行代码，六个画面就能串联起“遇见—触碰—惊艳—解决”的完整瞬间。',
          en: 'No code required—six frames turn a concept into a vivid, end-to-end human moment.',
        },
        narration: {
          zh: '接下来，像电影导演一样画出六格故事板：用户从哪儿遇见它、第一步怎么触碰、哪一秒眼前一亮、烦恼又如何消散。无需一行代码，这六格画面本身就是最鲜活的可测原型。',
          en: 'Now think like a film director and sketch a six-frame storyboard: where the user meets it, their first touch, the spark of delight, and the problem dissolved. Without one line of code, you hold a living prototype.',
        },
        bg: 'linear-gradient(135deg, #312e81 0%, #0f766e 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <g transform="translate(64, 62)" fill="#ffffff" fill-opacity="0.14" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.5">
            <rect x="0" y="0" width="156" height="86" rx="10"/>
            <rect x="178" y="0" width="156" height="86" rx="10"/>
            <rect x="356" y="0" width="156" height="86" rx="10"/>
            <rect x="0" y="108" width="156" height="86" rx="10" stroke="#fde047" stroke-width="2.2"/>
            <rect x="178" y="108" width="156" height="86" rx="10"/>
            <rect x="356" y="108" width="156" height="86" rx="10" stroke="#6ee7b7" stroke-width="2.2"/>
          </g>
          <text x="142" y="110" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">1. 触发场景</text>
          <text x="320" y="110" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">2. 首次接触</text>
          <text x="498" y="110" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">3. 核心操作</text>
          <text x="142" y="218" text-anchor="middle" font-size="13" font-weight="800" fill="#fde047">4. 惊艳瞬间 ★</text>
          <text x="320" y="218" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">5. 问题解决</text>
          <text x="498" y="218" text-anchor="middle" font-size="13" font-weight="800" fill="#6ee7b7">6. 持续回访</text>
        </svg>`,
      },
      {
        durationSec: 10,
        headline: {
          zh: '第四步：递到真实手里，伟大的产品是改出来的',
          en: 'Step 4: Place It in Real Hands, Iterate to Brilliance',
        },
        subtitle: {
          zh: '用 AIDT 一键生成概念图，在四象限反馈里听见每一次迟疑与惊喜。',
          en: 'Render crisp visuals in AIDT, observe without defending, and turn live reactions into iteration.',
        },
        narration: {
          zh: '在 AIDT 第五步里，一键把故事板化作精致概念图，再立刻递给真实用户试用。少辩解、多观察，把每次迟疑与惊喜收进四象限——伟大的产品，从来都是改出来的，不是想出来的。',
          en: 'In AIDT Step 05, turn that storyboard into vivid concept visuals in one click, then place it straight into real hands. Defend less, observe more, and log every reaction—great products are never guessed right; they are iterated into brilliance.',
        },
        bg: 'linear-gradient(135deg, #065f46 0%, #4c1d95 100%)',
        visualSvg: `<svg viewBox="0 0 640 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'PingFang SC',system-ui,sans-serif;">
          <rect x="130" y="56" width="180" height="96" rx="12" fill="#10b981" fill-opacity="0.24" stroke="#6ee7b7" stroke-width="1.8"/>
          <text x="220" y="102" text-anchor="middle" font-size="26" font-weight="800" fill="#6ee7b7">+</text>
          <text x="220" y="128" text-anchor="middle" font-size="12" fill="#ffffff">顺畅与亮点</text>

          <rect x="330" y="56" width="180" height="96" rx="12" fill="#ef4444" fill-opacity="0.24" stroke="#fca5a5" stroke-width="1.8"/>
          <text x="420" y="102" text-anchor="middle" font-size="26" font-weight="800" fill="#fca5a5">−</text>
          <text x="420" y="128" text-anchor="middle" font-size="12" fill="#ffffff">卡点与质疑</text>

          <rect x="130" y="168" width="180" height="96" rx="12" fill="#3b82f6" fill-opacity="0.24" stroke="#93c5fd" stroke-width="1.8"/>
          <text x="220" y="214" text-anchor="middle" font-size="26" font-weight="800" fill="#93c5fd">?</text>
          <text x="220" y="240" text-anchor="middle" font-size="12" fill="#ffffff">新产生疑问</text>

          <rect x="330" y="168" width="180" height="96" rx="12" fill="#f59e0b" fill-opacity="0.24" stroke="#fde047" stroke-width="1.8"/>
          <text x="420" y="214" text-anchor="middle" font-size="24" font-weight="800" fill="#fde047">✦</text>
          <text x="420" y="240" text-anchor="middle" font-size="12" fill="#ffffff">现场新灵感</text>
        </svg>`,
      },
    ],
  },
];
