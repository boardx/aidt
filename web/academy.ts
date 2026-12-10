import { getSpeechLocale, isEn, t } from './i18n';
import {
  DOUBLE_DIAMOND_SVG,
  FRAMEWORK_MAP_SVG,
  HISTORY_MILESTONES,
  METHOD_TOOLS,
  MICRO_VIDEOS,
  MINDSET_ITEMS,
  type BiText,
  type MethodToolItem,
} from './academyData';

const PROGRESS_KEY = 'aidt_learn_progress_v1';

export type AcademyTab = 'all' | 'videos' | 'history' | 'mindset' | 'framework' | 'tools';

type ScenarioId = 'all' | 'kickoff' | 'research' | 'focus' | 'ideate' | 'validate';

let currentTab: AcademyTab = 'all';
let toolStepFilter: number | 'all' = 'all';
let toolScenarioFilter: ScenarioId = 'all';
let toolSearchQuery = '';
let activeDiamondPhase = 0;

interface DiamondPhaseInfo {
  id: string;
  num: string;
  label: BiText;
  mode: BiText;
  accent: string;
  goal: BiText;
  aidtStep: BiText;
  practiceStepIdx: number;
  deliverable: BiText;
  tip: BiText;
}

const DOUBLE_DIAMOND_PHASES: DiamondPhaseInfo[] = [
  {
    id: 'discover',
    num: '01',
    label: { zh: '01 Discover 发现 · 发散', en: '01 Discover · Diverge' },
    mode: { zh: '问题空间 · 发散探索 (Diverge)', en: 'Problem Space · Diverge' },
    accent: '#b83a3a',
    goal: {
      zh: '打破预设偏见，通过实地观察与同理心访谈收集一手真实故事与情绪痛点。',
      en: 'Suspend assumptions and gather raw stories, behaviors, and emotional pain points through field research.',
    },
    aidtStep: { zh: 'Step 01 界定议题 · Step 02 同理调研', en: 'Step 01 Frame · Step 02 Empathize' },
    practiceStepIdx: 1,
    deliverable: {
      zh: '访谈录音转写、现场照片、Say / Think / Do / Feel 同理心地图',
      en: 'Interview transcripts, field photos, Say / Think / Do / Feel Empathy Map',
    },
    tip: {
      zh: '多问“最近一次发生时是什么情景？”，少问“你喜不喜欢这个功能？”。',
      en: 'Ask “Tell me about the last time…” instead of “Would you like this feature?”',
    },
  },
  {
    id: 'define',
    num: '02',
    label: { zh: '02 Define 界定 · 收敛', en: '02 Define · Converge' },
    mode: { zh: '问题空间 · 收敛聚焦 (Converge)', en: 'Problem Space · Converge' },
    accent: '#c2410c',
    goal: {
      zh: '从海量调研碎片中提炼出最核心的人物画像、意外洞察与“我们如何能够 (HMW)”问题定义。',
      en: 'Distill messy research notes into a grounded Persona, surprising insight, and sharp “How Might We” challenge.',
    },
    aidtStep: { zh: 'Step 03 洞察定义', en: 'Step 03 Define' },
    practiceStepIdx: 2,
    deliverable: {
      zh: 'A1 横版深度人物画像卡、POV 洞察句、1–2 条精准 HMW 问题',
      en: 'A1 User Persona, POV insight statement, 1–2 Goldilocks HMW questions',
    },
    tip: {
      zh: '这是双钻的“中点阀门”——如果问题定偏了，后面做得再精美也是南辕北辙。',
      en: 'This is the Double Diamond pivot—nailing the right problem matters more than rushing to build.',
    },
  },
  {
    id: 'develop',
    num: '03',
    label: { zh: '03 Develop 构思 · 发散', en: '03 Develop · Diverge' },
    mode: { zh: '方案空间 · 发散共创 (Diverge)', en: 'Solution Space · Diverge' },
    accent: '#0a7a61',
    goal: {
      zh: '围绕锁定的 HMW 暂缓评判，用疯狂八分钟、SCAMPER 与低保真草图探索尽可能多的差异化方案。',
      en: 'Defer judgment around your HMW and generate diverse concepts via Crazy 8s, SCAMPER, and rough sketches.',
    },
    aidtStep: { zh: 'Step 04 发散构思 · Step 05 快速原型', en: 'Step 04 Ideate · Step 05 Prototype' },
    practiceStepIdx: 3,
    deliverable: {
      zh: '疯狂八分钟速写墙、圆点投票 Top 方案、6 格故事板与低保真原型',
      en: 'Crazy 8s sketch wall, dot-voted concept, 6-frame storyboard & low-fi prototype',
    },
    tip: {
      zh: '先追求“数量与跨界组合”，用“是的，而且……”接住队友的疯狂点子。',
      en: 'Aim for volume and unexpected combinations—build on teammates’ wild ideas with “Yes, and…”',
    },
  },
  {
    id: 'deliver',
    num: '04',
    label: { zh: '04 Deliver 交付 · 收敛', en: '04 Deliver · Converge' },
    mode: { zh: '方案空间 · 收敛验证 (Converge)', en: 'Solution Space · Converge' },
    accent: '#1d4ed8',
    goal: {
      zh: '把粗糙但可体验的原型交到真实用户手中测试，捕获四象限反馈并沉淀为下一轮迭代清单与完整报告。',
      en: 'Put rough, testable prototypes in front of real users, capture 4-quadrant feedback, and crystallize next-sprint iterations.',
    },
    aidtStep: { zh: 'Step 06 用户测试 · Step 07 报告沉淀', en: 'Step 06 Test · Step 07 Report' },
    practiceStepIdx: 5,
    deliverable: {
      zh: '四象限反馈网格 (+ / − / ? / ✦)、Top 3 必改项、图文工作坊复盘报告',
      en: '4-Quadrant Feedback Grid (+ / − / ? / ✦), Top 3 blockers, illustrated workshop report',
    },
    tip: {
      zh: '测试时请管住想解释的嘴——用户在哪里犹豫、皱眉，那里就是最值钱的迭代线索。',
      en: 'Resist explaining your prototype—every pause or frown from a user is pure iteration gold.',
    },
  },
];

interface ScenarioChip {
  id: Exclude<ScenarioId, 'all'>;
  label: BiText;
  toolIds: string[];
}

const SCENARIO_CHIPS: ScenarioChip[] = [
  {
    id: 'kickoff',
    label: { zh: '🤔 题目太模糊，不知从何下手', en: '🤔 Brief feels vague' },
    toolIds: ['tool-framing-canvas', 'tool-5-whys'],
  },
  {
    id: 'research',
    label: { zh: '🎤 访谈挖不出深层痛点', en: '🎤 Surface-level interviews' },
    toolIds: ['tool-interview-guide', 'tool-empathy-map'],
  },
  {
    id: 'focus',
    label: { zh: '🎯 调研太杂，聚焦不了问题', en: '🎯 Messy notes, hard to focus' },
    toolIds: ['tool-persona', 'tool-hmw'],
  },
  {
    id: 'ideate',
    label: { zh: '💡 点子太常规 / 团队难决断', en: '💡 Bland ideas / team split' },
    toolIds: ['tool-crazy8s', 'tool-scamper-dot'],
  },
  {
    id: 'validate',
    label: { zh: '🧪 想快速做原型并测真实反馈', en: '🧪 Need fast mockup & test' },
    toolIds: ['tool-storyboard-proto', 'tool-feedback-grid'],
  },
];

const PLAYBACK_SPEEDS = [
  { rate: 1.0, label: '1.0x' },
  { rate: 1.15, label: '1.15x' },
  { rate: 1.25, label: '1.25x' },
  { rate: 0.85, label: '0.85x' },
];

function bi(v: BiText): string {
  return isEn() ? v.en : v.zh;
}

function esc(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function buildFacilitationPrompt(tool: MethodToolItem): string {
  if (isEn()) {
    const stepsText = tool.steps.map((s, i) => `${i + 1}. ${s.en}`).join('\n');
    return [
      `[AIDT Facilitation Guide · ${tool.name.en}]`,
      `⏱ Duration: ${tool.duration.en} | 👥 Group: ${tool.groupSize?.en || '3–6 people'} | 🎯 Level: ${tool.difficulty?.en || 'Beginner'}`,
      `Goal: ${tool.goal.en}`,
      `When to use: ${tool.whenToUse.en}`,
      `Steps:\n${stepsText}`,
      `⚠️ Pitfall to avoid: ${tool.pitfall.en}`,
    ].join('\n');
  }
  const stepsText = tool.steps.map((s, i) => `${i + 1}. ${s.zh}`).join('\n');
  return [
    `【AIDT 引导话术 · ${tool.name.zh}】`,
    `⏱ 建议时长：${tool.duration.zh} ｜ 👥 适用人数：${tool.groupSize?.zh || '3–6 人小组'} ｜ 🎯 难度：${tool.difficulty?.zh || '入门'}`,
    `目标：${tool.goal.zh}`,
    `适用时机：${tool.whenToUse.zh}`,
    `操作步骤：\n${stepsText}`,
    `⚠️ 引导避坑提醒：${tool.pitfall.zh}`,
  ].join('\n');
}

export function loadLearnProgress(): Set<string> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function markLearned(id: string): Set<string> {
  const set = loadLearnProgress();
  set.add(id);
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(Array.from(set)));
  } catch {}
  return set;
}

export function getTotalCurriculumCount(): number {
  return HISTORY_MILESTONES.length + MINDSET_ITEMS.length + METHOD_TOOLS.length + MICRO_VIDEOS.length;
}

// --- Cinema-Grade Micro-Video Player (Alibaba Bailian Studio Audio + Web Speech Fallback) ---
let activeAudio: HTMLAudioElement | null = null;
let activeTimer: number | null = null;
let activeProgressTimer: number | null = null;

function stopVideoNarration() {
  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.ontimeupdate = null;
      activeAudio.pause();
      activeAudio.src = '';
    } catch {}
    activeAudio = null;
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {}
  if (activeTimer !== null) {
    clearTimeout(activeTimer);
    activeTimer = null;
  }
  if (activeProgressTimer !== null) {
    clearInterval(activeProgressTimer);
    activeProgressTimer = null;
  }
}

function speakWithWebSpeech(
  text: string,
  rate: number,
  onEnd: () => void,
  isCancelled: () => boolean
): boolean {
  if (isCancelled()) return false;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      utt.lang = getSpeechLocale();
      utt.rate = rate;
      utt.onend = () => {
        if (!isCancelled()) onEnd();
      };
      utt.onerror = () => {
        if (!isCancelled()) onEnd();
      };
      window.speechSynthesis.speak(utt);
      return true;
    } catch {}
  }
  return false;
}

export function openMicroVideoPlayer(
  videoId: string,
  onComplete?: () => void,
  onGoPractice?: () => void
) {
  const video = MICRO_VIDEOS.find((v) => v.id === videoId);
  if (!video) return;

  stopVideoNarration();
  document.getElementById('dt-video-modal')?.remove();

  const curVidIdx = MICRO_VIDEOS.findIndex((v) => v.id === video.id);
  const nextVideo = curVidIdx >= 0 && curVidIdx < MICRO_VIDEOS.length - 1 ? MICRO_VIDEOS[curVidIdx + 1] : null;

  let sceneIdx = 0;
  let playing = true;
  let finished = false;
  let voiceOn = true;
  let bilingualSubs = false;
  let speedIdx = 0;
  let playbackSpeed = PLAYBACK_SPEEDS[0].rate;
  let cancelled = false;
  let sceneStartedAt = Date.now();

  const overlay = document.createElement('div');
  overlay.id = 'dt-video-modal';
  overlay.className = 'modal-backdrop dt-video-backdrop';
  overlay.innerHTML = `
    <div class="dt-video-dialog" role="dialog" aria-modal="true" aria-label="${esc(bi(video.title))}">
      <div class="dt-video-header">
        <div>
          <div class="dt-video-meta-row">
            <span class="dt-video-cat">${esc(bi(video.category))} · ${esc(bi(video.durationLabel))}</span>
            <span class="dt-voice-badge">
              🎙️ ${esc(bi(video.voiceLabel))}
              <span class="dt-eq-bars is-playing" id="dt-vid-eq" aria-hidden="true">
                <span></span><span></span><span></span><span></span>
              </span>
            </span>
          </div>
          <h3>${esc(bi(video.title))}</h3>
        </div>
        <div class="dt-video-head-actions">
          <button type="button" id="dt-vid-speed" class="dt-vid-pill-btn" title="${t('切换倍速', 'Playback Speed')}">${PLAYBACK_SPEEDS[0].label}</button>
          <button type="button" id="dt-vid-bilingual" class="dt-vid-pill-btn">${t('双语字幕：关', 'Bilingual Subs: OFF')}</button>
          <button type="button" id="dt-vid-voice" class="dt-vid-pill-btn">${t('🔊 旁白：开', '🔊 Voice: ON')}</button>
          <button type="button" id="dt-vid-close" class="ghost" style="color:#fff;font-size:18px;padding:4px 10px" aria-label="${t('关闭', 'Close')}">✕</button>
        </div>
      </div>

      <div class="dt-video-stage" id="dt-vid-stage"></div>

      <div class="dt-video-caption">
        <strong id="dt-vid-headline"></strong>
        <div id="dt-vid-subtitle" class="dt-vid-subtitle-wrap"></div>
      </div>

      <div class="dt-video-progress-track">
        <div class="dt-video-progress-fill" id="dt-vid-progress"></div>
      </div>

      <div class="dt-video-controls">
        <div class="dt-video-dots" id="dt-vid-dots">
          ${video.scenes
            .map(
              (_s, idx) =>
                `<button type="button" class="dt-scene-dot" data-scene="${idx}">${t(`镜头 ${idx + 1}`, `Scene ${idx + 1}`)}</button>`
            )
            .join('')}
        </div>
        <div class="dt-video-btns">
          <button type="button" id="dt-vid-prev">◀ ${t('上一镜', 'Prev')}</button>
          <button type="button" id="dt-vid-play" class="accent">⏸ ${t('暂停', 'Pause')}</button>
          <button type="button" id="dt-vid-next">${t('下一镜', 'Next')} ▶</button>
        </div>
      </div>
      <div class="dt-video-shortcuts">
        ${t('快捷键：Space 播放/暂停 · ← / → 切换镜头 · M 开关旁白 · Esc 关闭', 'Shortcuts: Space Play/Pause · ← / → Switch Scene · M Mute · Esc Close')}
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const stageEl = overlay.querySelector('#dt-vid-stage') as HTMLElement;
  const headlineEl = overlay.querySelector('#dt-vid-headline') as HTMLElement;
  const subtitleEl = overlay.querySelector('#dt-vid-subtitle') as HTMLElement;
  const progressEl = overlay.querySelector('#dt-vid-progress') as HTMLElement;
  const playBtn = overlay.querySelector('#dt-vid-play') as HTMLButtonElement;
  const voiceBtn = overlay.querySelector('#dt-vid-voice') as HTMLButtonElement;
  const speedBtn = overlay.querySelector('#dt-vid-speed') as HTMLButtonElement;
  const bilingualBtn = overlay.querySelector('#dt-vid-bilingual') as HTMLButtonElement;
  const eqEl = overlay.querySelector('#dt-vid-eq') as HTMLElement;

  const syncEqState = () => {
    eqEl.classList.toggle('is-playing', playing && voiceOn && !finished);
  };

  const renderSubtitle = () => {
    const sc = video.scenes[sceneIdx];
    if (!sc) return;
    if (bilingualSubs) {
      const primary = isEn() ? sc.subtitle.en : sc.subtitle.zh;
      const secondary = isEn() ? sc.subtitle.zh : sc.subtitle.en;
      subtitleEl.innerHTML = `<p class="dt-sub-primary">${esc(primary)}</p><p class="dt-sub-secondary">${esc(secondary)}</p>`;
    } else {
      subtitleEl.innerHTML = `<p class="dt-sub-primary">${esc(bi(sc.subtitle))}</p>`;
    }
  };

  const close = () => {
    cancelled = true;
    window.removeEventListener('keydown', onKeyDown);
    stopVideoNarration();
    overlay.remove();
  };

  const showCompletionOverlay = () => {
    finished = true;
    playing = false;
    progressEl.style.width = '100%';
    playBtn.textContent = t('↺ 重播微课', '↺ Replay');
    syncEqState();
    markLearned(video.id);
    onComplete?.();

    stageEl.querySelector('.dt-vid-done-overlay')?.remove();
    const doneOverlay = document.createElement('div');
    doneOverlay.className = 'dt-vid-done-overlay';
    doneOverlay.innerHTML = `
      <div class="dt-vid-done-card">
        <div class="dt-vid-done-emoji">🎉</div>
        <h4>${t('微课学习完成！', 'Micro-Video Complete!')}</h4>
        <p>${esc(bi(video.title))}</p>
        <div class="dt-vid-done-actions">
          ${
            nextVideo
              ? `<button type="button" class="accent" id="dt-done-next">▶ ${t('播放下一支微课', 'Next Micro-Video')}</button>`
              : ''
          }
          <button type="button" class="dt-vid-done-btn" id="dt-done-replay">↺ ${t('重播', 'Replay')}</button>
          <button type="button" class="dt-vid-done-btn" id="dt-done-practice">🎯 ${t('去实践', 'Go Practice')}</button>
        </div>
        ${
          nextVideo
            ? `<div class="dt-vid-done-next-hint">${t('下一支：', 'Up Next: ')}${esc(bi(nextVideo.title))}</div>`
            : ''
        }
      </div>
    `;
    stageEl.appendChild(doneOverlay);

    doneOverlay.querySelector('#dt-done-next')?.addEventListener('click', () => {
      if (!nextVideo) return;
      close();
      openMicroVideoPlayer(nextVideo.id, onComplete, onGoPractice);
    });
    doneOverlay.querySelector('#dt-done-replay')?.addEventListener('click', () => {
      finished = false;
      playing = true;
      playBtn.textContent = t('⏸ 暂停', '⏸ Pause');
      renderScene(0, true);
    });
    doneOverlay.querySelector('#dt-done-practice')?.addEventListener('click', () => {
      close();
      onGoPractice?.();
    });
  };

  const renderScene = (idx: number, autoSpeak: boolean) => {
    stopVideoNarration();
    finished = false;
    sceneIdx = Math.max(0, Math.min(video.scenes.length - 1, idx));
    const sc = video.scenes[sceneIdx];
    stageEl.style.background = sc.bg;
    stageEl.innerHTML = `<div class="dt-stage-svg-wrap dt-scene-enter">${sc.visualSvg}</div>`;
    headlineEl.textContent = bi(sc.headline);
    renderSubtitle();

    overlay.querySelectorAll<HTMLButtonElement>('.dt-scene-dot').forEach((btn, i) => {
      btn.classList.toggle('active', i === sceneIdx);
      btn.classList.toggle('done', i < sceneIdx);
    });

    if (sceneIdx === video.scenes.length - 1) {
      markLearned(video.id);
      onComplete?.();
    }

    syncEqState();

    if (!playing) {
      const basePct = (sceneIdx / video.scenes.length) * 100;
      progressEl.style.width = `${basePct}%`;
      return;
    }

    sceneStartedAt = Date.now();
    const durationMs = Math.max(5000, Math.round((sc.durationSec * 1000) / playbackSpeed));

    let advanced = false;
    const safeAdvance = () => {
      if (advanced || cancelled || !playing) return;
      advanced = true;
      if (sceneIdx < video.scenes.length - 1) {
        renderScene(sceneIdx + 1, true);
      } else {
        showCompletionOverlay();
      }
    };

    const startTimerFallback = (withSpeechFallback: boolean) => {
      if (cancelled || !playing) return;
      sceneStartedAt = Date.now();
      if (activeProgressTimer !== null) clearInterval(activeProgressTimer);
      activeProgressTimer = window.setInterval(() => {
        if (cancelled || !playing) return;
        const elapsed = Date.now() - sceneStartedAt;
        const frac = Math.min(1, elapsed / durationMs);
        const totalPct = ((sceneIdx + frac) / video.scenes.length) * 100;
        progressEl.style.width = `${totalPct}%`;
      }, 100);

      if (withSpeechFallback && voiceOn) {
        activeTimer = window.setTimeout(safeAdvance, durationMs + 4500);
        const spoke = speakWithWebSpeech(
          bi(sc.narration),
          playbackSpeed,
          () => {
            if (activeTimer !== null) clearTimeout(activeTimer);
            activeTimer = window.setTimeout(safeAdvance, 600);
          },
          () => cancelled || !playing
        );
        if (!spoke) {
          if (activeTimer !== null) clearTimeout(activeTimer);
          activeTimer = window.setTimeout(safeAdvance, durationMs);
        }
      } else {
        activeTimer = window.setTimeout(safeAdvance, durationMs);
      }
    };

    if (autoSpeak && voiceOn) {
      const langSuffix = isEn() ? 'en' : 'zh';
      const audioUrl = `/academy-audio/${video.id}-${sceneIdx}-${langSuffix}.m4a`;
      const audio = new Audio(audioUrl);
      audio.playbackRate = playbackSpeed;
      activeAudio = audio;

      let fellBack = false;
      const triggerFallback = () => {
        if (fellBack || cancelled || !playing || activeAudio !== audio) return;
        fellBack = true;
        try {
          audio.pause();
          audio.src = '';
        } catch {}
        activeAudio = null;
        startTimerFallback(true);
      };

      audio.ontimeupdate = () => {
        if (cancelled || !playing || activeAudio !== audio) return;
        if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
          const frac = Math.min(1, audio.currentTime / audio.duration);
          const totalPct = ((sceneIdx + frac) / video.scenes.length) * 100;
          progressEl.style.width = `${totalPct}%`;
        }
      };

      audio.onended = () => {
        if (cancelled || !playing || activeAudio !== audio) return;
        const totalPct = ((sceneIdx + 1) / video.scenes.length) * 100;
        progressEl.style.width = `${totalPct}%`;
        activeTimer = window.setTimeout(safeAdvance, 450);
      };

      audio.onerror = () => {
        triggerFallback();
      };

      audio.play().catch(() => {
        triggerFallback();
      });
    } else {
      startTimerFallback(false);
    }
  };

  const togglePlayPause = () => {
    if (finished) {
      finished = false;
      playing = true;
      playBtn.textContent = t('⏸ 暂停', '⏸ Pause');
      renderScene(0, true);
      return;
    }
    playing = !playing;
    playBtn.textContent = playing ? t('⏸ 暂停', '⏸ Pause') : t('▶ 继续播放', '▶ Play');
    syncEqState();

    if (!playing) {
      if (activeAudio && !activeAudio.ended) {
        try {
          activeAudio.pause();
        } catch {}
      } else {
        stopVideoNarration();
      }
    } else {
      if (activeAudio && activeAudio.paused && !activeAudio.ended && voiceOn) {
        activeAudio.playbackRate = playbackSpeed;
        activeAudio.play().catch(() => renderScene(sceneIdx, true));
      } else {
        renderScene(sceneIdx, true);
      }
    }
  };

  const toggleVoice = () => {
    voiceOn = !voiceOn;
    voiceBtn.textContent = voiceOn ? t('🔊 旁白：开', '🔊 Voice: ON') : t('🔇 旁白：关', '🔇 Voice: OFF');
    syncEqState();
    if (!finished) {
      if (!voiceOn) stopVideoNarration();
      renderScene(sceneIdx, voiceOn);
    }
  };

  const goPrev = () => {
    finished = false;
    playing = true;
    playBtn.textContent = t('⏸ 暂停', '⏸ Pause');
    renderScene(Math.max(0, sceneIdx - 1), true);
  };

  const goNext = () => {
    finished = false;
    playing = true;
    playBtn.textContent = t('⏸ 暂停', '⏸ Pause');
    renderScene(Math.min(video.scenes.length - 1, sceneIdx + 1), true);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      togglePlayPause();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      toggleVoice();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  overlay.querySelector('#dt-vid-close')?.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  voiceBtn.addEventListener('click', toggleVoice);
  playBtn.addEventListener('click', togglePlayPause);
  overlay.querySelector('#dt-vid-prev')?.addEventListener('click', goPrev);
  overlay.querySelector('#dt-vid-next')?.addEventListener('click', goNext);

  speedBtn.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % PLAYBACK_SPEEDS.length;
    playbackSpeed = PLAYBACK_SPEEDS[speedIdx].rate;
    speedBtn.textContent = PLAYBACK_SPEEDS[speedIdx].label;
    if (activeAudio) {
      activeAudio.playbackRate = playbackSpeed;
    }
  });

  bilingualBtn.addEventListener('click', () => {
    bilingualSubs = !bilingualSubs;
    bilingualBtn.textContent = bilingualSubs
      ? t('双语字幕：开', 'Bilingual Subs: ON')
      : t('双语字幕：关', 'Bilingual Subs: OFF');
    bilingualBtn.classList.toggle('is-active', bilingualSubs);
    renderSubtitle();
  });

  overlay.querySelectorAll<HTMLButtonElement>('.dt-scene-dot').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.scene || 0);
      finished = false;
      playing = true;
      playBtn.textContent = t('⏸ 暂停', '⏸ Pause');
      renderScene(idx, true);
    });
  });

  renderScene(0, true);
}

// --- Contextual In-Step Method Guide Modal (Steps 01-06) ---
export function openStepMethodModal(stepIndex: number, onOpenAcademy: () => void) {
  document.getElementById('dt-step-method-modal')?.remove();
  const tools = METHOD_TOOLS.filter((m) => m.stepIndex === stepIndex);
  const mindset = MINDSET_ITEMS[stepIndex % MINDSET_ITEMS.length];
  const matchedVideo =
    MICRO_VIDEOS.find((v) => v.stepIndex === stepIndex) ||
    (tools.find((tItem) => tItem.videoId)
      ? MICRO_VIDEOS.find((v) => v.id === tools.find((tItem) => tItem.videoId)!.videoId)
      : MICRO_VIDEOS[1]);

  const overlay = document.createElement('div');
  overlay.id = 'dt-step-method-modal';
  overlay.className = 'modal-backdrop';
  overlay.innerHTML = `
    <div class="dt-method-modal" role="dialog" aria-modal="true">
      <div class="dt-method-modal-head">
        <div>
          <span class="hero-tag">${t(`第 0${stepIndex + 1} 步 · 方法微课与理论指南`, `Step 0${stepIndex + 1} · Method & Theory Guide`)}</span>
          <h2 style="margin:6px 0 0">${t('边做边学：本步为什么这样做？', 'Learn as You Practice: Why & How')}</h2>
        </div>
        <button type="button" id="dt-mm-close" class="ghost" style="font-size:18px">✕</button>
      </div>

      <div class="dt-method-modal-body">
        <div class="dt-mm-mindset">
          <div class="dt-mm-icon" style="color:${mindset.color}">${mindset.iconSvg}</div>
          <div style="flex:1;min-width:0">
            <strong>${t('本步推荐 Mindset：', 'Recommended Mindset: ')}${esc(bi(mindset.title))}</strong>
            ${
              mindset.metaphor
                ? `<div class="dt-metaphor-pill" style="margin-top:6px">✨ ${esc(bi(mindset.metaphor))}</div>`
                : ''
            }
            <p style="margin:6px 0 8px;font-size:13px;color:var(--muted)">${esc(bi(mindset.desc))}</p>
            ${
              mindset.badDialogue && mindset.goodDialogue
                ? `<div class="dt-dialogue-box" style="margin-bottom:8px">
                    <div class="dt-dialogue-bad"><span class="dt-dialogue-tag">✕ ${t('常见误区对话', 'Avoid Saying')}</span><p>${esc(bi(mindset.badDialogue))}</p></div>
                    <div class="dt-dialogue-good"><span class="dt-dialogue-tag">✓ ${t('高手这样说', 'Try Saying')}</span><p>${esc(bi(mindset.goodDialogue))}</p></div>
                  </div>`
                : ''
            }
            <div class="dt-do-dont-inline">
              <span class="dt-do">✓ ${esc(bi(mindset.doTip))}</span>
              <span class="dt-dont">✕ ${esc(bi(mindset.dontTip))}</span>
            </div>
          </div>
        </div>

        ${tools
          .map(
            (tool) => `
          <article class="dt-tool-card" style="margin-top:12px">
            <div class="dt-tool-head">
              <div>
                <span class="dt-step-chip">${esc(bi(tool.stepBadge))}</span>
                <h4>${esc(bi(tool.name))}</h4>
              </div>
              <div class="dt-tool-badges">
                <span class="badge-muted">⏱ ${esc(bi(tool.duration))}</span>
                ${tool.difficulty ? `<span class="dt-meta-badge">${esc(bi(tool.difficulty))}</span>` : ''}
                ${tool.groupSize ? `<span class="dt-meta-badge">👥 ${esc(bi(tool.groupSize))}</span>` : ''}
              </div>
            </div>
            <p class="dt-tool-goal"><strong>${t('目标：', 'Goal: ')}</strong>${esc(bi(tool.goal))}</p>
            <ol class="dt-tool-steps">
              ${tool.steps.map((s) => `<li>${esc(bi(s))}</li>`).join('')}
            </ol>
            <div class="dt-tool-pitfall">⚠️ <strong>${t('新手避坑：', 'Common Pitfall: ')}</strong>${esc(bi(tool.pitfall))}</div>
          </article>`
          )
          .join('')}
      </div>

      <div class="dt-method-modal-foot">
        ${
          matchedVideo
            ? `<button type="button" class="accent dt-mm-vid-btn" id="dt-mm-play-vid">
                <span>▶ ${t('播放 60 秒动画微课：', 'Play 60s Micro-Video: ')}${esc(bi(matchedVideo.title))}</span>
                <span class="dt-mm-voice-chip">🎙️ ${esc(bi(matchedVideo.voiceLabel))}</span>
              </button>`
            : ''
        }
        <button type="button" id="dt-mm-open-hub">${t('📚 打开完整设计思维学习中心 →', '📚 Open Full Learning Hub →')}</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  overlay.querySelector('#dt-mm-close')?.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  overlay.querySelector('#dt-mm-play-vid')?.addEventListener('click', () => {
    close();
    if (matchedVideo) openMicroVideoPlayer(matchedVideo.id);
  });
  overlay.querySelector('#dt-mm-open-hub')?.addEventListener('click', () => {
    close();
    onOpenAcademy();
  });
}

// --- Full Learning Hub Page (page === 9) ---
export function renderAcademyPage(
  container: HTMLElement,
  opts: { onPracticeStep: (stepIdx: number) => void; onBackToLobby: () => void }
) {
  const learned = loadLearnProgress();
  const totalItems = getTotalCurriculumCount();
  const learnedCount = learned.size;
  const pct = Math.min(100, Math.round((learnedCount / Math.max(1, totalItems)) * 100));
  const en = isEn();

  const tabs: Array<{ id: AcademyTab; label: string }> = [
    { id: 'all', label: t('✨ 全部课程', '✨ All Modules') },
    { id: 'videos', label: t(`🎬 动画短视频 (${MICRO_VIDEOS.length})`, `🎬 Micro-Videos (${MICRO_VIDEOS.length})`) },
    { id: 'history', label: t('📜 发展历史', '📜 History') },
    { id: 'mindset', label: t('🧠 核心 Mindset', '🧠 Mindsets') },
    { id: 'framework', label: t('💎 框架与流程', '💎 Frameworks') },
    { id: 'tools', label: t(`🛠️ 工具方法库 (${METHOD_TOOLS.length})`, `🛠️ Methods (${METHOD_TOOLS.length})`) },
  ];

  const show = (tab: AcademyTab) => currentTab === 'all' || currentTab === tab;

  const getFilteredTools = (): MethodToolItem[] => {
    const scenarioToolIds =
      toolScenarioFilter === 'all'
        ? null
        : new Set(SCENARIO_CHIPS.find((c) => c.id === toolScenarioFilter)?.toolIds || []);
    const q = toolSearchQuery.trim().toLowerCase();

    return METHOD_TOOLS.filter((tool) => {
      if (toolStepFilter !== 'all' && tool.stepIndex !== toolStepFilter) return false;
      if (scenarioToolIds && !scenarioToolIds.has(tool.id)) return false;
      if (q) {
        const haystack = [
          tool.name.zh,
          tool.name.en,
          tool.goal.zh,
          tool.goal.en,
          tool.whenToUse.zh,
          tool.whenToUse.en,
          tool.scenarioTag?.zh || '',
          tool.scenarioTag?.en || '',
          tool.stepBadge.zh,
          tool.stepBadge.en,
          ...tool.steps.map((s) => `${s.zh} ${s.en}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  };

  const renderToolCardsHtml = (tools: MethodToolItem[], learnedSet: Set<string>): string => {
    if (tools.length === 0) {
      return `<div class="dt-tools-empty">
        <p>${t('没有找到匹配的工具方法，试试切换场景或清空关键词。', 'No matching methods found. Try another moment chip or clear the search.')}</p>
        <button type="button" id="dt-tools-reset">${t('重置筛选', 'Reset Filters')}</button>
      </div>`;
    }
    return tools
      .map((tool) => {
        const done = learnedSet.has(tool.id);
        return `
          <article class="dt-tool-card ${done ? 'is-done' : ''}" data-learn-id="${tool.id}">
            <div class="dt-tool-head">
              <div>
                <div class="dt-tool-chip-row">
                  <span class="dt-step-chip">${esc(bi(tool.stepBadge))}</span>
                  ${tool.scenarioTag ? `<span class="dt-scenario-tag">${esc(bi(tool.scenarioTag))}</span>` : ''}
                </div>
                <h4>${esc(bi(tool.name))}</h4>
              </div>
              <div class="dt-tool-badges">
                <span class="badge-muted">⏱ ${esc(bi(tool.duration))}</span>
                ${tool.difficulty ? `<span class="dt-meta-badge">${esc(bi(tool.difficulty))}</span>` : ''}
                ${tool.groupSize ? `<span class="dt-meta-badge">👥 ${esc(bi(tool.groupSize))}</span>` : ''}
              </div>
            </div>
            <p class="dt-tool-goal"><strong>${t('目标：', 'Goal: ')}</strong>${esc(bi(tool.goal))}</p>
            <p class="dt-tool-when"><strong>${t('何时使用：', 'When: ')}</strong>${esc(bi(tool.whenToUse))}</p>
            <ol class="dt-tool-steps">
              ${tool.steps.map((s) => `<li>${esc(bi(s))}</li>`).join('')}
            </ol>
            <div class="dt-tool-pitfall">⚠️ <strong>${t('避坑指南：', 'Pitfall: ')}</strong>${esc(bi(tool.pitfall))}</div>
            <div class="dt-tool-actions">
              <button type="button" class="primary" data-practice-step="${tool.stepIndex}">${t(`🎯 去第 0${tool.stepIndex + 1} 步实践 →`, `🎯 Practice in Step 0${tool.stepIndex + 1} →`)}</button>
              <button type="button" class="dt-copy-guide-btn" data-copy-tool="${tool.id}">📋 ${t('复制引导话术', 'Copy Guide')}</button>
              ${tool.videoId ? `<button type="button" data-play-video="${tool.videoId}">▶ ${t('看动画微课', 'Watch Micro-Video')}</button>` : ''}
            </div>
          </article>`;
      })
      .join('');
  };

  const renderDiamondDetailHtml = (phaseIdx: number): string => {
    const p = DOUBLE_DIAMOND_PHASES[phaseIdx] || DOUBLE_DIAMOND_PHASES[0];
    return `
      <div class="dt-diamond-detail" style="--phase-accent:${p.accent}">
        <div class="dt-dd-detail-head">
          <div>
            <span class="dt-dd-mode-pill" style="background:${p.accent}18;color:${p.accent}">${esc(bi(p.mode))}</span>
            <h5>${esc(bi(p.label))}</h5>
          </div>
          <button type="button" class="primary" data-practice-step="${p.practiceStepIdx}">${t('去对应步骤实践 →', 'Practice This Phase →')}</button>
        </div>
        <div class="dt-dd-detail-grid">
          <div class="dt-dd-cell">
            <span class="dt-dd-k">${t('🎯 核心目标', '🎯 Core Goal')}</span>
            <p>${esc(bi(p.goal))}</p>
          </div>
          <div class="dt-dd-cell">
            <span class="dt-dd-k">${t('🧭 AIDT 步骤映射', '🧭 AIDT Step Mapping')}</span>
            <p><strong>${esc(bi(p.aidtStep))}</strong></p>
          </div>
          <div class="dt-dd-cell">
            <span class="dt-dd-k">${t('📦 关键产出物', '📦 Key Deliverable')}</span>
            <p>${esc(bi(p.deliverable))}</p>
          </div>
          <div class="dt-dd-cell dt-dd-cell-tip">
            <span class="dt-dd-k">${t('💡 新手避坑贴士', '💡 Beginner Tip')}</span>
            <p>${esc(bi(p.tip))}</p>
          </div>
        </div>
      </div>`;
  };

  const histVidDone = learned.has('vid-history');
  const mindsetDoneCount = MINDSET_ITEMS.filter((m) => learned.has(m.id)).length;

  container.className = 'academy-wrap';
  container.innerHTML = `
    <div class="hero academy-hero">
      <div style="flex:1;min-width:280px">
        <span class="hero-tag">${t('设计思维学院 · 新手自学与实践伴侣', 'Design Thinking Academy · Beginner Self-Study Companion')}</span>
        <h1>${t('设计思维学习中心', 'Design Thinking Learning Hub')}</h1>
        <p>${t('专为设计思维初学者打造：用策展级历史时间轴、互动双钻/流程矢量图解、6 大 Mindset 真实对话对比、10 大工具方法与 5 支电影级双语配音动画微课，边学边在工作坊中直接实践。', 'Built for Design Thinking beginners: explore a museum-grade 55-year timeline, interactive Double Diamond explorer, 6 Mindset dialogue contrasts, 10 hands-on methods, and 5 studio-voiced micro-videos.')}</p>
        <div class="overview-progress-wrap">
          <div class="team-progress-bar"><div class="team-progress-fill" id="dt-hero-progress-fill" style="width:${pct}%"></div></div>
          <span class="team-progress-pct tabular-nums" id="dt-hero-progress-text">${learnedCount}/${totalItems} (${pct}%)</span>
        </div>
      </div>
      <div class="hero-actions">
        <button type="button" class="accent" id="btn-acad-quick-vid">▶ ${t('60 秒入门动画微课', '60s Intro Micro-Video')}</button>
        <button type="button" class="primary" id="btn-acad-practice">${t('进入小组实践 →', 'Go Practice →')}</button>
      </div>
    </div>

    <div class="dt-beginner-path" aria-label="${t('新手 3 分钟推荐学习路径', '3-Minute Beginner Path')}">
      <div class="dt-bp-title">
        <strong>🗺️ ${t('新手 3 分钟推荐学习路径', '3-Minute Beginner Path')}</strong>
        <span>${t('第一次参加工作坊？按这 4 步快速热身', 'First workshop? Follow these 4 quick stops')}</span>
      </div>
      <div class="dt-bp-steps">
        <button type="button" class="dt-bp-step ${histVidDone ? 'is-done' : ''}" data-bp-action="video">
          <span class="dt-bp-num">①</span>
          <span class="dt-bp-text">
            <strong>${t('60秒历史微课', '60s History Video')}</strong>
            <small>${histVidDone ? t('✓ 已看完', '✓ Watched') : t('播音级双语旁白', 'Studio voiceover')}</small>
          </span>
        </button>
        <span class="dt-bp-arrow" aria-hidden="true">→</span>
        <button type="button" class="dt-bp-step" data-bp-action="framework">
          <span class="dt-bp-num">②</span>
          <span class="dt-bp-text">
            <strong>${t('双钻框架', 'Double Diamond')}</strong>
            <small>${t('点击拆解 4 阶段', 'Interactive 4 phases')}</small>
          </span>
        </button>
        <span class="dt-bp-arrow" aria-hidden="true">→</span>
        <button type="button" class="dt-bp-step ${mindsetDoneCount === MINDSET_ITEMS.length ? 'is-done' : ''}" data-bp-action="mindset">
          <span class="dt-bp-num">③</span>
          <span class="dt-bp-text">
            <strong>${t('六大 Mindset', '6 Core Mindsets')}</strong>
            <small>${t(`已践行 ${mindsetDoneCount}/${MINDSET_ITEMS.length}`, `${mindsetDoneCount}/${MINDSET_ITEMS.length} practiced`)}</small>
          </span>
        </button>
        <span class="dt-bp-arrow" aria-hidden="true">→</span>
        <button type="button" class="dt-bp-step dt-bp-step-cta" data-bp-action="practice">
          <span class="dt-bp-num">④</span>
          <span class="dt-bp-text">
            <strong>${t('去小组实战', 'Start Workshop')}</strong>
            <small>${t('打开工作坊大厅', 'Enter team lobby')}</small>
          </span>
        </button>
      </div>
    </div>

    <nav class="academy-tabs" aria-label="${t('学习中心分类', 'Learning Hub Categories')}">
      ${tabs
        .map(
          (tb) =>
            `<button type="button" class="academy-tab ${currentTab === tb.id ? 'active' : ''}" data-acad-tab="${tb.id}">${tb.label}</button>`
        )
        .join('')}
    </nav>

    ${
      show('videos')
        ? `<section class="academy-section" id="dt-sec-videos">
            <div class="academy-sec-head">
              <div>
                <h2>${t('🎬 互动动画短视频微课（离线可播 · 演播室配音旁白）', '🎬 Animated Micro-Videos (Offline · Studio Voiceover)')}</h2>
                <p>${t('每支 40–60 秒，内置双语演播室配音、倍速调节与双语字幕切换，点击即可全屏播放。', '40–60s animated explainers with studio narration, speed control, and bilingual subtitles. Click any card to play.')}</p>
              </div>
            </div>
            <div class="dt-video-grid">
              ${MICRO_VIDEOS.map((v) => {
                const done = learned.has(v.id);
                return `
                  <article class="dt-video-card ${done ? 'is-done' : ''}" data-play-video="${v.id}">
                    <div class="dt-video-thumb" style="background:${v.coverBg}">
                      ${v.coverSvg}
                      <span class="dt-play-badge">▶</span>
                      <span class="dt-dur-badge">${esc(bi(v.durationLabel))}</span>
                    </div>
                    <div class="dt-video-info">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                        <span class="dt-step-chip">${esc(bi(v.category))}</span>
                        ${done ? `<span class="badge-ok">${t('✓ 已学', '✓ Done')}</span>` : ''}
                      </div>
                      <h4>${esc(bi(v.title))}</h4>
                      <div class="dt-video-voice-line">🎙️ ${esc(bi(v.voiceLabel))}</div>
                    </div>
                  </article>`;
              }).join('')}
            </div>
          </section>`
        : ''
    }

    ${
      show('history')
        ? `<section class="academy-section" id="dt-sec-history">
            <div class="academy-sec-head">
              <div>
                <h2>${t('📜 设计思维 55 年策展时间轴（1969 — 2025+）', '📜 55 Years of Design Thinking — Exhibition Timeline (1969 — 2025+)')}</h2>
                <p>${t('像逛一场设计博物馆特展：沿着编年主轴，读懂原典金句与它为什么至今仍在塑造我们的工作坊。点击展牌标记已读。', 'Walk through a curated design museum exhibition: classic pull-quotes and why each era still matters in your workshop today. Click any plaque to mark read.')}</p>
              </div>
            </div>
            <div class="dt-museum-timeline">
              ${HISTORY_MILESTONES.map((m) => {
                const done = learned.has(m.id);
                return `
                  <article class="dt-museum-item ${done ? 'is-done' : ''}" data-learn-id="${m.id}" style="--era-accent:${m.accent}">
                    <div class="dt-museum-rail">
                      <div class="dt-museum-node" style="background:${m.accent};box-shadow:0 0 0 5px ${m.accent}24, 0 4px 14px ${m.accent}55">
                        <span class="tabular-nums">${esc(m.year)}</span>
                      </div>
                    </div>
                    <div class="dt-museum-card">
                      <div class="dt-museum-head">
                        <div>
                          <h4>${esc(bi(m.title))}</h4>
                          <span class="dt-museum-figure">${esc(bi(m.figure))}</span>
                        </div>
                        <span class="dt-read-pill ${done ? 'is-done' : ''}">${done ? t('✓ 已读', '✓ Read') : t('点击标记已读', 'Mark Read')}</span>
                      </div>
                      <p class="dt-museum-summary">${esc(bi(m.summary))}</p>
                      ${
                        m.quote
                          ? `<blockquote class="dt-quote-box">${esc(bi(m.quote))}</blockquote>`
                          : ''
                      }
                      <div class="dt-museum-foot">
                        <div class="dt-tl-impact">✦ ${esc(bi(m.impact))}</div>
                        ${
                          m.whyNow
                            ? `<div class="dt-why-now"><strong>💡 ${t('为什么今天仍重要：', 'Why it still matters: ')}</strong>${esc(bi(m.whyNow))}</div>`
                            : ''
                        }
                      </div>
                    </div>
                  </article>`;
              }).join('')}
            </div>
          </section>`
        : ''
    }

    ${
      show('mindset')
        ? `<section class="academy-section" id="dt-sec-mindset">
            <div class="academy-sec-head">
              <div>
                <h2>${t('🧠 设计思维六大核心 Mindset（思维方式与真实对话对照）', '🧠 Six Essential Design Thinking Mindsets & Dialogue Contrasts')}</h2>
                <p>${t('工具只是招式，Mindset 才是内功。对比工作坊里的“踩坑话术”与“高手话术”，今天就挑一条在小组里践行。', 'Tools are techniques; Mindsets are the craft. Compare real workshop dialogue contrasts and practice one today.')}</p>
              </div>
            </div>
            <div class="dt-mindset-grid">
              ${MINDSET_ITEMS.map((m) => {
                const done = learned.has(m.id);
                return `
                  <article class="dt-mindset-card ${done ? 'is-done' : ''}" data-mindset-id="${m.id}">
                    <div class="dt-ms-top">
                      <div class="dt-ms-icon" style="color:${m.color}">${m.iconSvg}</div>
                      <span class="dt-ms-num tabular-nums">${m.num}</span>
                    </div>
                    <h4>${esc(bi(m.title))}</h4>
                    <div class="dt-ms-tag">${esc(bi(m.tagline))}</div>
                    ${
                      m.metaphor
                        ? `<div class="dt-metaphor-pill">✨ ${esc(bi(m.metaphor))}</div>`
                        : ''
                    }
                    <p>${esc(bi(m.desc))}</p>
                    ${
                      m.badDialogue && m.goodDialogue
                        ? `<div class="dt-dialogue-box">
                            <div class="dt-dialogue-bad">
                              <span class="dt-dialogue-tag">✕ ${t('工作坊常见误区', 'What Blocks the Room')}</span>
                              <p>${esc(bi(m.badDialogue))}</p>
                            </div>
                            <div class="dt-dialogue-good">
                              <span class="dt-dialogue-tag">✓ ${t('设计思维高手这样说', 'What Opens Breakthroughs')}</span>
                              <p>${esc(bi(m.goodDialogue))}</p>
                            </div>
                          </div>`
                        : ''
                    }
                    <div class="dt-do-dont">
                      <div class="dt-do"><strong>✓ ${t('建议这样做：', 'Do: ')}</strong>${esc(bi(m.doTip))}</div>
                      <div class="dt-dont"><strong>✕ ${t('避免这样做：', 'Don’t: ')}</strong>${esc(bi(m.dontTip))}</div>
                    </div>
                    <div class="dt-ms-footer">
                      <button type="button" class="dt-practice-mindset-btn ${done ? 'is-done' : ''}" data-practice-mindset="${m.id}">
                        ${done ? t('✓ 今天已践行这条思维', '✓ Practiced Today') : t('✓ 我今天践行了这条思维', '✓ Practiced Today')}
                      </button>
                    </div>
                  </article>`;
              }).join('')}
            </div>
          </section>`
        : ''
    }

    ${
      show('framework')
        ? `<section class="academy-section" id="dt-sec-framework">
            <div class="academy-sec-head">
              <div>
                <h2>${t('💎 经典理论框架与互动双钻探索器', '💎 Classic Frameworks & Interactive Double Diamond Explorer')}</h2>
                <p>${t('点击双钻下方 4 个阶段按钮，拆解“发散 → 收敛”的底层节拍、产出物与 AIDT 七步映射。', 'Click any of the 4 Double Diamond phases below to unpack its Diverge/Converge mode, deliverable, and AIDT mapping.')}</p>
              </div>
            </div>
            <div class="dt-diagram-card">
              <h4>${t('1. 英国设计协会 · 双钻模型（Double Diamond）', '1. UK Design Council · The Double Diamond')}</h4>
              <div class="dt-svg-box">${DOUBLE_DIAMOND_SVG(en)}</div>
              <div class="dt-diamond-explorer">
                <div class="dt-diamond-tabs" role="tablist" aria-label="${t('双钻四阶段探索', 'Double Diamond 4 Phases')}">
                  ${DOUBLE_DIAMOND_PHASES.map(
                    (phase, idx) => `
                      <button
                        type="button"
                        role="tab"
                        aria-selected="${activeDiamondPhase === idx ? 'true' : 'false'}"
                        class="dt-diamond-tab ${activeDiamondPhase === idx ? 'active' : ''}"
                        style="--phase-accent:${phase.accent}"
                        data-diamond-phase="${idx}"
                      >${esc(bi(phase.label))}</button>`
                  ).join('')}
                </div>
                <div id="dt-diamond-detail-host">
                  ${renderDiamondDetailHtml(activeDiamondPhase)}
                </div>
              </div>
            </div>
            <div class="dt-diagram-card" style="margin-top:14px">
              <h4>${t('2. Stanford d.school 五步模型 → AIDT 设计思维工作坊完整映射', '2. Stanford d.school 5 Stages → AIDT Design Thinking Workshop Mapping')}</h4>
              <div class="dt-svg-box">${FRAMEWORK_MAP_SVG(en)}</div>
            </div>
          </section>`
        : ''
    }

    ${
      show('tools')
        ? `<section class="academy-section" id="dt-sec-tools">
            <div class="academy-sec-head">
              <div>
                <h2>${t('🛠️ 十大核心工具方法库（场景推荐 · 引导话术一键复制）', '🛠️ 10 Core Design Thinking Methods (Scenario Recommender & Facilitation Prompts)')}</h2>
                <p>${t('不确定用哪个工具？先点选你当下的卡点场景，或直接搜索关键词并一键复制现场引导话术。', 'Not sure which method fits? Pick where you are stuck, search by keyword, or copy a step-by-step facilitation guide.')}</p>
              </div>
              <div class="lobby-filter-pills">
                <button type="button" class="field-pill ${toolStepFilter === 'all' ? 'active' : ''}" data-tool-step="all">${t('全部', 'All')}</button>
                ${[0, 1, 2, 3, 4, 5]
                  .map(
                    (idx) =>
                      `<button type="button" class="field-pill ${toolStepFilter === idx ? 'active' : ''}" data-tool-step="${idx}">${t(`第 0${idx + 1} 步`, `Step 0${idx + 1}`)}</button>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="dt-scenario-bar">
              <div class="dt-scenario-top">
                <span class="dt-scenario-label">🧭 ${t('你现在卡在哪里？', 'Stuck? Pick Your Moment')}</span>
                <div class="dt-tool-search-wrap">
                  <input
                    type="search"
                    id="dt-tool-search"
                    class="dt-tool-search-input"
                    value="${esc(toolSearchQuery)}"
                    placeholder="${t('🔍 搜索工具名、目标或步骤关键词…', '🔍 Search method, goal, or keyword…')}"
                    aria-label="${t('搜索工具方法', 'Search methods')}"
                  />
                </div>
              </div>
              <div class="dt-scenario-chips">
                ${SCENARIO_CHIPS.map(
                  (chip) => `
                    <button
                      type="button"
                      class="dt-scenario-chip ${toolScenarioFilter === chip.id ? 'active' : ''}"
                      data-scenario-chip="${chip.id}"
                    >${esc(bi(chip.label))}</button>`
                ).join('')}
              </div>
            </div>

            <div class="dt-tools-grid" id="dt-tools-grid">
              ${renderToolCardsHtml(getFilteredTools(), learned)}
            </div>
          </section>`
        : ''
    }
  `;

  const syncHeroProgress = () => {
    const fresh = loadLearnProgress();
    const freshPct = Math.min(100, Math.round((fresh.size / Math.max(1, totalItems)) * 100));
    const fillEl = container.querySelector('#dt-hero-progress-fill') as HTMLElement | null;
    const textEl = container.querySelector('#dt-hero-progress-text') as HTMLElement | null;
    if (fillEl) fillEl.style.width = `${freshPct}%`;
    if (textEl) textEl.textContent = `${fresh.size}/${totalItems} (${freshPct}%)`;
  };

  const bindToolGridEvents = (root: ParentNode) => {
    root.querySelectorAll<HTMLButtonElement>('[data-practice-step]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.practiceStep || 0);
        opts.onPracticeStep(idx);
      });
    });

    root.querySelectorAll<HTMLElement>('[data-play-video]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const vid = el.dataset.playVideo;
        if (!vid) return;
        const videoObj = MICRO_VIDEOS.find((v) => v.id === vid);
        openMicroVideoPlayer(
          vid,
          () => renderAcademyPage(container, opts),
          () => {
            if (videoObj?.stepIndex !== undefined) opts.onPracticeStep(videoObj.stepIndex);
            else opts.onBackToLobby();
          }
        );
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-copy-tool]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const toolId = btn.dataset.copyTool;
        const tool = METHOD_TOOLS.find((m) => m.id === toolId);
        if (!tool) return;
        const prompt = buildFacilitationPrompt(tool);
        void copyTextToClipboard(prompt).then((ok) => {
          if (!ok) return;
          const orig = btn.textContent;
          btn.textContent = t('✓ 已复制', '✓ Copied');
          btn.classList.add('is-copied');
          window.setTimeout(() => {
            btn.textContent = orig || `📋 ${t('复制引导话术', 'Copy Guide')}`;
            btn.classList.remove('is-copied');
          }, 1800);
        });
      });
    });

    root.querySelectorAll<HTMLElement>('[data-learn-id]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.learnId;
        if (!id) return;
        markLearned(id);
        card.classList.add('is-done');
        const readPill = card.querySelector('.dt-read-pill');
        if (readPill) {
          readPill.classList.add('is-done');
          readPill.textContent = t('✓ 已读', '✓ Read');
        }
        syncHeroProgress();
      });
    });

    root.querySelector('#dt-tools-reset')?.addEventListener('click', () => {
      toolStepFilter = 'all';
      toolScenarioFilter = 'all';
      toolSearchQuery = '';
      renderAcademyPage(container, opts);
    });
  };

  // Hero & Beginner Path Bindings
  container.querySelector('#btn-acad-quick-vid')?.addEventListener('click', () => {
    openMicroVideoPlayer(
      MICRO_VIDEOS[0].id,
      () => renderAcademyPage(container, opts),
      () => opts.onBackToLobby()
    );
  });
  container.querySelector('#btn-acad-practice')?.addEventListener('click', () => opts.onBackToLobby());

  container.querySelectorAll<HTMLButtonElement>('[data-bp-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.bpAction;
      if (action === 'video') {
        openMicroVideoPlayer(
          MICRO_VIDEOS[0].id,
          () => renderAcademyPage(container, opts),
          () => opts.onBackToLobby()
        );
      } else if (action === 'framework') {
        currentTab = 'framework';
        renderAcademyPage(container, opts);
        container.querySelector('#dt-sec-framework')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (action === 'mindset') {
        currentTab = 'mindset';
        renderAcademyPage(container, opts);
        container.querySelector('#dt-sec-mindset')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (action === 'practice') {
        opts.onBackToLobby();
      }
    });
  });

  // Tabs
  container.querySelectorAll<HTMLButtonElement>('[data-acad-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTab = (btn.dataset.acadTab as AcademyTab) || 'all';
      renderAcademyPage(container, opts);
    });
  });

  // Mindsets "Practiced Today" interactive button
  container.querySelectorAll<HTMLButtonElement>('[data-practice-mindset]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.practiceMindset;
      if (!id) return;
      markLearned(id);
      renderAcademyPage(container, opts);
    });
  });

  // Interactive Double Diamond Explorer
  const diamondHost = container.querySelector('#dt-diamond-detail-host') as HTMLElement | null;
  container.querySelectorAll<HTMLButtonElement>('[data-diamond-phase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeDiamondPhase = Number(btn.dataset.diamondPhase || 0);
      container.querySelectorAll<HTMLButtonElement>('[data-diamond-phase]').forEach((b, i) => {
        const isActive = i === activeDiamondPhase;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      if (diamondHost) {
        diamondHost.innerHTML = renderDiamondDetailHtml(activeDiamondPhase);
        diamondHost.querySelectorAll<HTMLButtonElement>('[data-practice-step]').forEach((pBtn) => {
          pBtn.addEventListener('click', () => {
            opts.onPracticeStep(Number(pBtn.dataset.practiceStep || 0));
          });
        });
      }
    });
  });

  // Tool Step Filter Pills
  container.querySelectorAll<HTMLButtonElement>('[data-tool-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.toolStep || 'all';
      toolStepFilter = raw === 'all' ? 'all' : Number(raw);
      renderAcademyPage(container, opts);
    });
  });

  // Tool Scenario Recommender Chips
  container.querySelectorAll<HTMLButtonElement>('[data-scenario-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cid = btn.dataset.scenarioChip as Exclude<ScenarioId, 'all'> | undefined;
      if (!cid) return;
      toolScenarioFilter = toolScenarioFilter === cid ? 'all' : cid;
      toolStepFilter = 'all';
      renderAcademyPage(container, opts);
    });
  });

  // Live Keyword Search (updates #dt-tools-grid in place without losing input focus)
  const searchInput = container.querySelector('#dt-tool-search') as HTMLInputElement | null;
  const toolsGridEl = container.querySelector('#dt-tools-grid') as HTMLElement | null;
  if (searchInput && toolsGridEl) {
    searchInput.addEventListener('input', () => {
      toolSearchQuery = searchInput.value;
      toolsGridEl.innerHTML = renderToolCardsHtml(getFilteredTools(), loadLearnProgress());
      bindToolGridEvents(toolsGridEl);
    });
  }

  // Bind cards & buttons across the page
  bindToolGridEvents(container);
}
