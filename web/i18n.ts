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
    subtitle: 'Diverge with Crazy 8s, refine with SCAMPER, and vote as a team on one winning concept.',
    prompt: 'Share your sketch ideas below (or start the 8-minute Crazy 8s timer), then evolve the seed idea with SCAMPER and vote.',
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
