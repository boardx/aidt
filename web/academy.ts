import { getSpeechLocale, isEn, t } from './i18n';
import {
  DOUBLE_DIAMOND_SVG,
  FRAMEWORK_MAP_SVG,
  HISTORY_MILESTONES,
  METHOD_TOOLS,
  MICRO_VIDEOS,
  MINDSET_ITEMS,
  type BiText,
  type MicroVideoItem,
} from './academyData';

const PROGRESS_KEY = 'aidt_learn_progress_v1';

export type AcademyTab = 'all' | 'videos' | 'history' | 'mindset' | 'framework' | 'tools';

let currentTab: AcademyTab = 'all';
let toolStepFilter: number | 'all' = 'all';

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

// --- Offline Animated Micro-Video Player (SVG Motion + Kokoro Neural TTS / Web Speech) ---
let activeAudio: HTMLAudioElement | null = null;
let activeTimer: number | null = null;
let activeProgressTimer: number | null = null;

function stopVideoNarration() {
  if (activeAudio) {
    try {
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

async function speakNarrationText(text: string, onEnd: () => void, isCancelled: () => boolean) {
  // Prefer local Kokoro neural TTS when in Chinese (or English fallback via Web Speech)
  if (!isEn()) {
    try {
      const res = await fetch('/api/voice/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, speed: 0.96 }),
      });
      if (isCancelled()) return;
      if (res.ok) {
        const data = await res.json();
        const b64 = data?.audioBase64 || data?.audio_base64;
        if (b64) {
          const audio = new Audio(`data:audio/wav;base64,${b64}`);
          activeAudio = audio;
          audio.onended = () => {
            if (!isCancelled()) onEnd();
          };
          audio.onerror = () => {
            if (!isCancelled()) onEnd();
          };
          await audio.play().catch(() => {
            if (!isCancelled()) onEnd();
          });
          return;
        }
      }
    } catch {
      // Fall through to Web Speech / timer
    }
  }
  if (isCancelled()) return;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      utt.lang = getSpeechLocale();
      utt.rate = isEn() ? 1.0 : 0.96;
      utt.onend = () => {
        if (!isCancelled()) onEnd();
      };
      utt.onerror = () => {
        if (!isCancelled()) onEnd();
      };
      window.speechSynthesis.speak(utt);
      return;
    } catch {}
  }
}

export function openMicroVideoPlayer(videoId: string, onComplete?: () => void) {
  const video = MICRO_VIDEOS.find((v) => v.id === videoId);
  if (!video) return;

  stopVideoNarration();
  document.getElementById('dt-video-modal')?.remove();

  let sceneIdx = 0;
  let playing = true;
  let voiceOn = true;
  let cancelled = false;
  let sceneStartedAt = Date.now();

  const overlay = document.createElement('div');
  overlay.id = 'dt-video-modal';
  overlay.className = 'modal-backdrop dt-video-backdrop';
  overlay.innerHTML = `
    <div class="dt-video-dialog" role="dialog" aria-modal="true" aria-label="${esc(bi(video.title))}">
      <div class="dt-video-header">
        <div>
          <span class="dt-video-cat">${esc(bi(video.category))} · ${esc(bi(video.durationLabel))}</span>
          <h3>${esc(bi(video.title))}</h3>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <button type="button" id="dt-vid-voice" class="ghost" style="color:#e4e4e7">${t('🔊 语音旁白：开', '🔊 Voiceover: ON')}</button>
          <button type="button" id="dt-vid-close" class="ghost" style="color:#fff;font-size:18px;padding:4px 10px" aria-label="${t('关闭', 'Close')}">✕</button>
        </div>
      </div>

      <div class="dt-video-stage" id="dt-vid-stage"></div>

      <div class="dt-video-caption">
        <strong id="dt-vid-headline"></strong>
        <p id="dt-vid-subtitle"></p>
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
    </div>
  `;
  document.body.appendChild(overlay);

  const stageEl = overlay.querySelector('#dt-vid-stage') as HTMLElement;
  const headlineEl = overlay.querySelector('#dt-vid-headline') as HTMLElement;
  const subtitleEl = overlay.querySelector('#dt-vid-subtitle') as HTMLElement;
  const progressEl = overlay.querySelector('#dt-vid-progress') as HTMLElement;
  const playBtn = overlay.querySelector('#dt-vid-play') as HTMLButtonElement;
  const voiceBtn = overlay.querySelector('#dt-vid-voice') as HTMLButtonElement;

  const close = () => {
    cancelled = true;
    stopVideoNarration();
    overlay.remove();
  };

  const renderScene = (idx: number, autoSpeak: boolean) => {
    stopVideoNarration();
    sceneIdx = Math.max(0, Math.min(video.scenes.length - 1, idx));
    const sc = video.scenes[sceneIdx];
    stageEl.style.background = sc.bg;
    stageEl.innerHTML = `<div class="dt-stage-svg-wrap">${sc.visualSvg}</div>`;
    headlineEl.textContent = bi(sc.headline);
    subtitleEl.textContent = bi(sc.subtitle);

    overlay.querySelectorAll<HTMLButtonElement>('.dt-scene-dot').forEach((btn, i) => {
      btn.classList.toggle('active', i === sceneIdx);
      btn.classList.toggle('done', i < sceneIdx);
    });

    if (sceneIdx === video.scenes.length - 1) {
      markLearned(video.id);
      onComplete?.();
    }

    if (!playing) {
      const basePct = (sceneIdx / video.scenes.length) * 100;
      progressEl.style.width = `${basePct}%`;
      return;
    }

    sceneStartedAt = Date.now();
    const durationMs = Math.max(6000, sc.durationSec * 1000);
    const stepAdvance = () => {
      if (cancelled || !playing) return;
      if (sceneIdx < video.scenes.length - 1) {
        renderScene(sceneIdx + 1, true);
      } else {
        playing = false;
        progressEl.style.width = '100%';
        playBtn.textContent = t('↺ 重播微课', '↺ Replay');
        markLearned(video.id);
        onComplete?.();
      }
    };

    activeProgressTimer = window.setInterval(() => {
      if (cancelled || !playing) return;
      const elapsed = Date.now() - sceneStartedAt;
      const frac = Math.min(1, elapsed / durationMs);
      const totalPct = ((sceneIdx + frac) / video.scenes.length) * 100;
      progressEl.style.width = `${totalPct}%`;
    }, 120);

    let advanced = false;
    const safeAdvance = () => {
      if (advanced || cancelled || !playing) return;
      advanced = true;
      stepAdvance();
    };

    if (autoSpeak && voiceOn) {
      // Advance when narration finishes OR after durationMs + 4s max fallback
      activeTimer = window.setTimeout(safeAdvance, durationMs + 4500);
      void speakNarrationText(bi(sc.narration), () => {
        if (activeTimer !== null) clearTimeout(activeTimer);
        activeTimer = window.setTimeout(safeAdvance, 700);
      }, () => cancelled || !playing);
    } else {
      activeTimer = window.setTimeout(safeAdvance, durationMs);
    }
  };

  overlay.querySelector('#dt-vid-close')?.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  voiceBtn.addEventListener('click', () => {
    voiceOn = !voiceOn;
    voiceBtn.textContent = voiceOn ? t('🔊 语音旁白：开', '🔊 Voiceover: ON') : t('🔇 语音旁白：关', '🔇 Voiceover: OFF');
    if (!voiceOn) stopVideoNarration();
    renderScene(sceneIdx, voiceOn);
  });
  playBtn.addEventListener('click', () => {
    if (!playing && sceneIdx === video.scenes.length - 1 && progressEl.style.width === '100%') {
      playing = true;
      playBtn.textContent = t('⏸ 暂停', '⏸ Pause');
      renderScene(0, true);
      return;
    }
    playing = !playing;
    playBtn.textContent = playing ? t('⏸ 暂停', '⏸ Pause') : t('▶ 继续播放', '▶ Play');
    if (playing) renderScene(sceneIdx, true);
    else stopVideoNarration();
  });
  overlay.querySelector('#dt-vid-prev')?.addEventListener('click', () => {
    playing = true;
    playBtn.textContent = t('⏸ 暂停', '⏸ Pause');
    renderScene(Math.max(0, sceneIdx - 1), true);
  });
  overlay.querySelector('#dt-vid-next')?.addEventListener('click', () => {
    playing = true;
    playBtn.textContent = t('⏸ 暂停', '⏸ Pause');
    renderScene(Math.min(video.scenes.length - 1, sceneIdx + 1), true);
  });
  overlay.querySelectorAll<HTMLButtonElement>('.dt-scene-dot').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.scene || 0);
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
          <div>
            <strong>${t('本步推荐 Mindset：', 'Recommended Mindset: ')}${esc(bi(mindset.title))}</strong>
            <p style="margin:4px 0 6px;font-size:13px;color:var(--muted)">${esc(bi(mindset.desc))}</p>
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
              <span class="badge-muted">⏱ ${esc(bi(tool.duration))}</span>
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
            ? `<button type="button" class="accent" id="dt-mm-play-vid">▶ ${t('播放配套 60 秒动画微课：', 'Play 60s Micro-Video: ')}${esc(bi(matchedVideo.title))}</button>`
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

  const filteredTools =
    toolStepFilter === 'all' ? METHOD_TOOLS : METHOD_TOOLS.filter((m) => m.stepIndex === toolStepFilter);

  container.className = 'academy-wrap';
  container.innerHTML = `
    <div class="hero academy-hero">
      <div style="flex:1;min-width:280px">
        <span class="hero-tag">${t('设计思维学院 · 新手自学与实践伴侣', 'Design Thinking Academy · Beginner Self-Study Companion')}</span>
        <h1>${t('设计思维学习中心', 'Design Thinking Learning Hub')}</h1>
        <p>${t('专为设计思维初学者打造：用图文时间轴、原创双钻/流程矢量图解、6 大 Mindset 卡片、10 大工具方法与 5 支内置离线动画短视频（含本地语音旁白），边学边在工作坊中直接实践。', 'Built for Design Thinking beginners: master 55 years of history, 6 core Mindsets, Double Diamond & d.school frameworks, 10 hands-on methods, and 5 offline animated micro-videos with voiceover.')}</p>
        <div class="overview-progress-wrap">
          <div class="team-progress-bar"><div class="team-progress-fill" style="width:${pct}%"></div></div>
          <span class="team-progress-pct tabular-nums">${learnedCount}/${totalItems} (${pct}%)</span>
        </div>
      </div>
      <div class="hero-actions">
        <button type="button" class="accent" id="btn-acad-quick-vid">▶ ${t('60 秒入门动画微课', '60s Intro Micro-Video')}</button>
        <button type="button" class="primary" id="btn-acad-practice">${t('进入小组实践 →', 'Go Practice →')}</button>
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
        ? `<section class="academy-section">
            <div class="academy-sec-head">
              <div>
                <h2>${t('🎬 互动动画短视频微课（离线可播 · 本机语音旁白）', '🎬 Animated Micro-Videos (Offline · Built-in Voiceover)')}</h2>
                <p>${t('每支 40–60 秒，用动态图解与字幕快速讲透设计思维核心概念，点击即可全屏播放。', '40–60s animated visual explainers with subtitles and local narration. Click any card to play.')}</p>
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
                    </div>
                  </article>`;
              }).join('')}
            </div>
          </section>`
        : ''
    }

    ${
      show('history')
        ? `<section class="academy-section">
            <div class="academy-sec-head">
              <div>
                <h2>${t('📜 设计思维 55 年发展史（1969 — 2025+）', '📜 55 Years of Design Thinking (1969 — 2025+)')}</h2>
                <p>${t('从赫伯特·西蒙的“人工科学”到 IDEO、Stanford d.school 与 AI 原生工作坊的演进脉络。点击卡片可标记已学。', 'From Herbert Simon’s Sciences of the Artificial to IDEO, Stanford d.school, and AI-Native workshops. Click cards to mark learned.')}</p>
              </div>
            </div>
            <div class="dt-timeline">
              ${HISTORY_MILESTONES.map((m) => {
                const done = learned.has(m.id);
                return `
                  <article class="dt-timeline-card ${done ? 'is-done' : ''}" data-learn-id="${m.id}">
                    <div class="dt-year-badge" style="background:${m.accent}">${esc(m.year)}</div>
                    <div class="dt-tl-body">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                        <h4>${esc(bi(m.title))}</h4>
                        <span class="badge-muted">${esc(bi(m.figure))}</span>
                      </div>
                      <p>${esc(bi(m.summary))}</p>
                      <small class="dt-tl-impact">✦ ${esc(bi(m.impact))}</small>
                    </div>
                  </article>`;
              }).join('')}
            </div>
          </section>`
        : ''
    }

    ${
      show('mindset')
        ? `<section class="academy-section">
            <div class="academy-sec-head">
              <div>
                <h2>${t('🧠 设计思维六大核心 Mindset（思维方式）', '🧠 Six Essential Design Thinking Mindsets')}</h2>
                <p>${t('工具只是招式，Mindset 才是内功。掌握这 6 种思维习惯，能让团队在面对复杂开放问题时保持高效与同理心。', 'Tools are techniques; Mindsets are the foundation. Practice these 6 habits during every workshop.')}</p>
              </div>
            </div>
            <div class="dt-mindset-grid">
              ${MINDSET_ITEMS.map((m) => {
                const done = learned.has(m.id);
                return `
                  <article class="dt-mindset-card ${done ? 'is-done' : ''}" data-learn-id="${m.id}">
                    <div class="dt-ms-top">
                      <div class="dt-ms-icon" style="color:${m.color}">${m.iconSvg}</div>
                      <span class="dt-ms-num tabular-nums">${m.num}</span>
                    </div>
                    <h4>${esc(bi(m.title))}</h4>
                    <div class="dt-ms-tag">${esc(bi(m.tagline))}</div>
                    <p>${esc(bi(m.desc))}</p>
                    <div class="dt-do-dont">
                      <div class="dt-do"><strong>✓ ${t('建议这样做：', 'Do: ')}</strong>${esc(bi(m.doTip))}</div>
                      <div class="dt-dont"><strong>✕ ${t('避免这样做：', 'Don’t: ')}</strong>${esc(bi(m.dontTip))}</div>
                    </div>
                  </article>`;
              }).join('')}
            </div>
          </section>`
        : ''
    }

    ${
      show('framework')
        ? `<section class="academy-section">
            <div class="academy-sec-head">
              <div>
                <h2>${t('💎 经典理论框架与 AIDT 七步映射', '💎 Classic Frameworks & AIDT 7-Step Mapping')}</h2>
                <p>${t('理解“发散 → 收敛”的双钻节奏，以及 Stanford d.school 五步法如何落地为 AIDT 的七步可打印工作坊。', 'Understand the Diverge → Converge rhythm of the Double Diamond and how Stanford d.school maps onto AIDT’s 7 steps.')}</p>
              </div>
            </div>
            <div class="dt-diagram-card">
              <h4>${t('1. 英国设计协会 · 双钻模型（Double Diamond）', '1. UK Design Council · The Double Diamond')}</h4>
              <div class="dt-svg-box">${DOUBLE_DIAMOND_SVG(en)}</div>
            </div>
            <div class="dt-diagram-card" style="margin-top:14px">
              <h4>${t('2. Stanford d.school 五步模型 → AIDT 七步工作坊完整映射', '2. Stanford d.school 5 Stages → AIDT 7-Step Workshop Mapping')}</h4>
              <div class="dt-svg-box">${FRAMEWORK_MAP_SVG(en)}</div>
            </div>
          </section>`
        : ''
    }

    ${
      show('tools')
        ? `<section class="academy-section">
            <div class="academy-sec-head">
              <div>
                <h2>${t('🛠️ 十大核心工具方法库（含步骤实操与避坑指南）', '🛠️ 10 Core Design Thinking Methods (Step-by-Step + Pitfalls)')}</h2>
                <p>${t('按工作坊步骤筛选所需工具，读完即可一键跳转至对应步骤开始团队实践。', 'Filter methods by workshop step and jump straight into live practice.')}</p>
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
            <div class="dt-tools-grid">
              ${filteredTools
                .map((tool) => {
                  const done = learned.has(tool.id);
                  return `
                    <article class="dt-tool-card ${done ? 'is-done' : ''}" data-learn-id="${tool.id}">
                      <div class="dt-tool-head">
                        <div>
                          <span class="dt-step-chip">${esc(bi(tool.stepBadge))}</span>
                          <h4>${esc(bi(tool.name))}</h4>
                        </div>
                        <span class="badge-muted">⏱ ${esc(bi(tool.duration))}</span>
                      </div>
                      <p class="dt-tool-goal"><strong>${t('目标：', 'Goal: ')}</strong>${esc(bi(tool.goal))}</p>
                      <p class="dt-tool-when"><strong>${t('何时使用：', 'When: ')}</strong>${esc(bi(tool.whenToUse))}</p>
                      <ol class="dt-tool-steps">
                        ${tool.steps.map((s) => `<li>${esc(bi(s))}</li>`).join('')}
                      </ol>
                      <div class="dt-tool-pitfall">⚠️ <strong>${t('避坑指南：', 'Pitfall: ')}</strong>${esc(bi(tool.pitfall))}</div>
                      <div class="dt-tool-actions">
                        <button type="button" class="primary" data-practice-step="${tool.stepIndex}">${t(`🎯 去第 0${tool.stepIndex + 1} 步实践 →`, `🎯 Practice in Step 0${tool.stepIndex + 1} →`)}</button>
                        ${tool.videoId ? `<button type="button" data-play-video="${tool.videoId}">▶ ${t('看动画微课', 'Watch Micro-Video')}</button>` : ''}
                      </div>
                    </article>`;
                })
                .join('')}
            </div>
          </section>`
        : ''
    }
  `;

  // Bindings
  container.querySelector('#btn-acad-quick-vid')?.addEventListener('click', () => {
    openMicroVideoPlayer(MICRO_VIDEOS[0].id, () => renderAcademyPage(container, opts));
  });
  container.querySelector('#btn-acad-practice')?.addEventListener('click', () => opts.onBackToLobby());

  container.querySelectorAll<HTMLButtonElement>('[data-acad-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTab = (btn.dataset.acadTab as AcademyTab) || 'all';
      renderAcademyPage(container, opts);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-tool-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.toolStep || 'all';
      toolStepFilter = raw === 'all' ? 'all' : Number(raw);
      renderAcademyPage(container, opts);
    });
  });

  container.querySelectorAll<HTMLElement>('[data-play-video]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const vid = el.dataset.playVideo;
      if (vid) openMicroVideoPlayer(vid, () => renderAcademyPage(container, opts));
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-practice-step]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.practiceStep || 0);
      opts.onPracticeStep(idx);
    });
  });

  container.querySelectorAll<HTMLElement>('[data-learn-id]').forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.dataset.learnId;
      if (!id) return;
      markLearned(id);
      card.classList.add('is-done');
    });
  });
}
