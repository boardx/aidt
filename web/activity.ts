import type { BoardPhoto } from './types';
import { ACTIVITY_SPEC_EN, getSpeechLocale, isEn, t } from './i18n';

export interface StepActivitySpec {
  stepIndex: number;
  title: string;
  defaultSeconds: number;
  guideTip: string;
  photoPrompt: string;
  startVoicePrompt: string;
  endVoicePrompt: string;
}

export const STEP_ACTIVITIES: StepActivitySpec[] = [
  {
    stepIndex: 0,
    title: '5 分钟问题聚焦与便利贴归类',
    defaultSeconds: 300,
    guideTip: '目标：锁定核心问题。每人写 3 张便利贴（目标用户 / 具体场景 / 遇到的问题），贴到白板左侧归类讨论并拍照上传。',
    photoPrompt: '请拍下小组归类后的「问题便利贴白板」上传，沉淀本步线下共创证据。',
    startVoicePrompt: '欢迎进入第 1 步，理解与提出问题！本轮目标是明确我们要解决的核心问题。请大家每人拿 3 张便利贴，分别写下目标用户、具体使用场景和遇到的问题，然后贴到白板左侧归类并一起讨论。5 分钟倒计时和录音已自动开启，结束后记得拍下白板照片上传！',
    endVoicePrompt: '第 1 步讨论时间到！请拍下白板上的问题便利贴照片上传，我将马上为你们总结本步的核心问题。',
  },
  {
    stepIndex: 1,
    title: '8 分钟实地访谈录音与原话梳理',
    defaultSeconds: 480,
    guideTip: '目标：挖出真实痛点。围绕访谈提纲倾听受访者故事，圈出最打动人的原话与现场行为，结束后拍照上传笔记。',
    photoPrompt: '请拍下「访谈现场照片」或「手写访谈便利贴墙」上传。',
    startVoicePrompt: '欢迎进入第 2 步，共情与调研！本轮目标是捕捉受访者最真实的原话与情绪痛点。请围绕访谈提纲直接交流或复盘笔记，多问为什么和最近一次真实经历。8 分钟倒计时和录音已自动开启，结束后记得拍下访谈笔记上传！',
    endVoicePrompt: '第 2 步访谈录音时间到！请上传访谈笔记或白板照片，我将帮你们提炼受访者核心原话与洞察。',
  },
  {
    stepIndex: 2,
    title: '6 分钟人物画像与 HMW 提炼',
    defaultSeconds: 360,
    guideTip: '目标：定型典型用户并写出 HMW。把访谈便利贴归类，写下典型用户姓名、核心痛点与期望，拟定「我们如何能够……」挑战句。',
    photoPrompt: '请拍下小组共创的「人物画像与 HMW 白板」上传。',
    startVoicePrompt: '欢迎进入第 3 步，综合与定义！本轮目标是提炼出典型用户画像和核心 HMW 挑战句。请把访谈便利贴在白板上归类，给典型用户起个名字，写出他的痛点与期望，再一起拟定我们如何能够开头的挑战句。6 分钟倒计时和录音已自动开启，完成后拍下白板上传！',
    endVoicePrompt: '第 3 步讨论时间到！请拍下人物画像与 HMW 白板上传，我将帮你们整理标准画像和挑战句。',
  },
  {
    stepIndex: 3,
    title: '第 1 轮 · 18 分钟 Crazy 8s（前 8 分钟静默速写 + 后 10 分钟轮流分享）',
    defaultSeconds: 1080,
    guideTip: '目标：快速发散 8 个点子。A4 纸对折 3 次成 8 格，前 8 分钟静默画满 8 格（1 分钟 1 格），后 10 分钟自动录音轮流分享贴白板。',
    photoPrompt: '请拍下「A4 Crazy 8s 八宫格草图纸」上传，AI 将识别全部创意并汇总第 1 轮核心点子。',
    startVoicePrompt: '欢迎进入第 4 步第 1 轮，Crazy 8s 疯狂八分钟！本轮目标是围绕 HMW 快速画出 8 个创意。请每人拿一张 A4 纸对折三次成八格，前八分钟安静独立速写，一分钟画一格；八分钟到后系统会自动开启十分钟录音，大家轮流分享并贴到白板上。现在开始！',
    endVoicePrompt: '第 1 轮 Crazy 8s 分享结束！请拍下八宫格草图纸上传，我马上汇总本轮核心点子。',
  },
  {
    stepIndex: 4,
    title: '10 分钟低保真原型共创',
    defaultSeconds: 600,
    guideTip: '目标：把选定创意做成可测试原型。讨论核心使用流程、关键分镜或 3D 产品结构，在纸上画出草图并拍照上传。',
    photoPrompt: '请拍下小组手绘的「原型草图 / 分镜故事板」上传。',
    startVoicePrompt: '欢迎进入第 5 步，原型制作！本轮目标是把选定的点子做成别人一眼能看懂、能体验的可测试原型。请小组讨论核心使用流程、关键画面或 3D 实体结构，并在纸上画出草图。10 分钟倒计时和录音已自动开启，画完后拍照上传！',
    endVoicePrompt: '第 5 步原型共创时间到！请上传手绘原型草图，接下来可以在工作坊直接生成高清故事板、3D 模型或界面原型。',
  },
  {
    stepIndex: 5,
    title: '6 分钟用户测试与四格反馈整理',
    defaultSeconds: 360,
    guideTip: '目标：用真实反馈指导改进。在白板画「田」字四格表（＋有效 / −不顺 / ？疑问 / ✦新点子），边测试边贴便利贴并拍照上传。',
    photoPrompt: '请拍下「四格反馈白板 / 便利贴墙」上传，沉淀本轮迭代证据。',
    startVoicePrompt: '欢迎进入第 6 步，用户测试与迭代！本轮目标是通过真实用户反馈找出原型最值得改进的地方。请在白板上画一个田字四格表，分别记录有效之处、不顺之处、疑问和新点子，边测试边记录。6 分钟倒计时和录音已自动开启，测完后拍下四格白板上传！',
    endVoicePrompt: '第 6 步用户测试时间到！请拍下四格反馈白板上传，我马上帮你们提炼下轮优先改进项。',
  },
  {
    stepIndex: 6,
    title: '5 分钟成果复盘与项目报告梳理',
    defaultSeconds: 300,
    guideTip: '目标：完成项目复盘并定稿报告。小组一起回顾白板上的全部成果，口述团队分工、测试成效与后续落地计划。',
    photoPrompt: '请拍下小组「最终成果全景白板 / 合影」上传，作为项目报告证据。',
    startVoicePrompt: '欢迎来到第 7 步，成果复盘与项目报告！本轮目标是总结整个设计思维工作坊的核心收获与后续落地计划。请小组回顾白板上的全部成果，口述团队分工、测试成效和下一步计划。5 分钟倒计时和录音已自动开启！',
    endVoicePrompt: '第 7 步复盘时间到！请上传最终成果全景照片，接下来一键生成完整的六章项目报告吧。',
  },
];

function parseChineseOrArabicMinutes(raw: string): number {
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const map: Record<string, number> = {
    一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10,
    十一: 11, 十二: 12, 十五: 15, 二十: 20, 三十: 30,
  };
  return map[trimmed] || 0;
}

export function detectTimerRequestFromText(text: string): { minutes: number; durationSeconds: number } | null {
  const clean = text.trim();
  if (!clean) return null;
  const numPat = '(\\d{1,2}|三十|二十|十五|十二|十一|[一二两三四五六七八九十])';
  const m =
    clean.match(new RegExp(`(?:计时|限时|进行|做|开展|给你们|用|花)\\s*${numPat}\\s*分钟`)) ||
    clean.match(new RegExp(`${numPat}\\s*分钟(?:的)?(?:快速)?(?:头脑风暴|小组讨论|讨论|便利贴|白板|共创|速写|绘制|复盘|测试|梳理)`)) ||
    clean.match(/(\d{1,2})\s*(?:-|\s)?(?:min|mins|minute|minutes)\b/i);
  if (!m) return null;
  const mins = parseChineseOrArabicMinutes(m[1]);
  if (!Number.isFinite(mins) || mins < 1 || mins > 30) return null;
  return { minutes: mins, durationSeconds: mins * 60 };
}

export async function compressImageFileToDataUrl(file: File, maxDim = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(t('无法读取所选图片文件', 'Unable to read the selected image file')));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => resolve(src);
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {}
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export interface ActivityModalOptions {
  stepIndex: number;
  title?: string;
  guideTip?: string;
  photoPrompt?: string;
  startVoicePrompt?: string;
  endVoicePrompt?: string;
  silentPrefixSeconds?: number;
  phaseSwitchVoicePrompt?: string;
  durationSeconds?: number;
  autoTriggeredByAI?: boolean;
  initialTranscript?: string;
  existingPhotos: BoardPhoto[];
  onBeforeStartRecording?: () => void;
  onSaveTranscript?: (transcript: string) => Promise<void>;
  onUploadPhoto: (file: File) => Promise<BoardPhoto[]>;
  onDeletePhoto?: (photoId: string) => Promise<BoardPhoto[]>;
  onSummarize: (
    transcript: string,
    elapsedSeconds: number,
    title: string,
    onProgress?: (msg: string, pct: number) => void,
    roundPhotoIds?: string[]
  ) => Promise<string>;
  onSpeakReminder?: (text: string) => void;
  onClose?: () => void;
}

export function openActivityTimerModal(opts: ActivityModalOptions) {
  document.getElementById('activity-timer-overlay')?.remove();

  const specZh = STEP_ACTIVITIES[opts.stepIndex] || STEP_ACTIVITIES[0];
  const specEn = ACTIVITY_SPEC_EN[opts.stepIndex] || ACTIVITY_SPEC_EN[0];
  const spec = isEn()
    ? { ...specZh, title: specEn.title, guideTip: specEn.guideTip, photoPrompt: specEn.photoPrompt }
    : specZh;
  const title = opts.title || spec.title;
  const guideTip = opts.guideTip || spec.guideTip;
  const photoPrompt = opts.photoPrompt || spec.photoPrompt;
  let totalSeconds = Math.max(30, opts.durationSeconds || spec.defaultSeconds);
  let remainingSeconds = totalSeconds;
  let elapsedSeconds = 0;
  let silentPrefixRemaining = Math.max(0, Math.min(totalSeconds - 10, opts.silentPrefixSeconds || 0));
  let inSilentPhase = silentPrefixRemaining > 0;
  let paused = false;
  let finished = false;
  let summarizing = false;
  let recording = false;
  let photos: BoardPhoto[] = [...opts.existingPhotos];

  let timerId: number | null = null;
  let saveTimerId: number | null = null;
  let recognition: any = null;
  let usingNativeSpeech = false;
  let prevNativeHandler: any = null;
  let usingSenseVoice = false;
  let svStream: MediaStream | null = null;
  let svCtx: AudioContext | null = null;
  let svProcessor: ScriptProcessorNode | null = null;
  let svFlushNow: (() => Promise<void>) | null = null;
  let committedBase = (opts.initialTranscript || '').trim();
  let interimLine = '';
  let lastSavedText = committedBase;
  let savingNow = false;

  const overlay = document.createElement('div');
  overlay.id = 'activity-timer-overlay';
  overlay.className = 'activity-overlay';
  overlay.innerHTML = `
    <div class="activity-modal" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="activity-modal-head">
        <div>
          <span class="activity-step-badge">${t(`第 0${opts.stepIndex + 1} 步`, `Step 0${opts.stepIndex + 1}`)} · ${opts.autoTriggeredByAI ? t('AI 引导师自动启动计时', 'Auto-Started by AI Facilitator') : t('小组限时共创活动', 'Timed Team Activity')}</span>
          <h2>${title}</h2>
          <p class="activity-guide-tip">📌 ${guideTip}</p>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
          ${opts.startVoicePrompt ? `<button type="button" class="ghost" id="act-btn-replay-guide" style="font-size:12px;padding:4px 9px" title="${t('重播本轮语音指导', 'Replay Voice Guide')}">🔊 ${t('重播指引', 'Replay')}</button>` : ''}
          <button type="button" class="ghost" id="act-btn-close" title="${t('关闭窗口', 'Close')}">✕</button>
        </div>
      </div>

      <div class="activity-timer-banner" id="act-timer-banner">
        <div class="activity-timer-top-row">
          <div class="activity-clock-wrap">
            <div class="activity-clock tabular-nums" id="act-clock">${formatClock(remainingSeconds)}</div>
            <div class="activity-rec-status" id="act-rec-status">
              <span class="rec-dot"></span>
              <span id="act-rec-label">${t('启动语音中…', 'Starting ASR…')}</span>
              <span class="activity-vu-wrap" title="${t('实时麦克风拾音强度', 'Live microphone input level')}"><span class="activity-vu-fill" id="act-vu-fill"></span></span>
            </div>
          </div>
          <div class="activity-timer-actions">
            ${inSilentPhase ? `<button type="button" id="act-btn-start-share-now">${t('🎙 提前分享', '🎙 Share Now')}</button>` : ''}
            <button type="button" id="act-btn-pause">${t('⏸ 暂停', '⏸ Pause')}</button>
            <button type="button" id="act-btn-add-min">${t('+1 分钟', '+1m')}</button>
            <button type="button" class="accent" id="act-btn-finish">${t('✨ 结束并总结', '✨ Finish')}</button>
          </div>
        </div>
        <div class="activity-progress-track">
          <div class="activity-progress-fill" id="act-progress-fill" style="width:100%"></div>
        </div>
      </div>

      <div class="activity-body-grid">
        <section class="activity-card">
          <div class="activity-card-head">
            <strong>${t('🎙 小组讨论实时录音转录', '🎙 Live Discussion Transcript')}</strong>
            <span id="act-save-status" class="activity-save-status">${committedBase ? t('✓ 已载入上次实时存档', '✓ Restored saved transcript') : t('实时保存就绪', 'Auto-save ready')}</span>
          </div>
          <textarea id="act-transcript" class="activity-transcript" placeholder="${t('小组讨论时，语音将直接在此实时逐字转录并自动保存到本机；你也可以直接补充或修正要点…', 'Speech will transcribe live right here and auto-save locally; you can also type or edit notes…')}"></textarea>
          <div id="act-summary-box" class="activity-summary-box" hidden></div>
        </section>

        <section class="activity-card activity-photo-card" id="act-photo-card">
          <div class="activity-card-head">
            <strong>${t('📷 线下白板 / 便利贴拍照上传', '📷 Whiteboard / Sticky-Note Photos')}</strong>
            <span id="act-photo-count" class="activity-photo-count">${t(`已上传 ${photos.length} 张`, `${photos.length} uploaded`)}</span>
          </div>
          <p class="activity-photo-prompt">${photoPrompt}</p>
          <div class="activity-upload-dropzone" id="act-photo-dropzone" role="button" tabindex="0">
            <input type="file" id="act-photo-input" accept="image/*,.heic,.heif" multiple class="sr-file-input" />
            <div class="activity-upload-title">${t('📷 点击选择照片，或直接拖拽图片到此处', '📷 Click to select photos, or drag & drop here')}</div>
            <div class="activity-upload-sub">${t('支持 JPG / PNG / WebP / HEIC · 可一次拖入多张', 'Supports JPG / PNG / WebP / HEIC · Multiple files allowed')}</div>
          </div>
          <div id="act-photo-status" class="activity-photo-status" hidden></div>
          <div class="activity-photo-grid" id="act-photo-grid"></div>
        </section>
      </div>

      <div class="activity-modal-foot">
        <span class="activity-foot-hint" id="act-foot-hint">${t('计时结束将自动停止录音、调用本地模型总结讨论要点，并提醒上传白板照片。', 'When time ends, recording stops automatically, local AI summarizes the discussion, and reminds you to upload whiteboard photos.')}</span>
        <button type="button" class="primary" id="act-btn-done" hidden>${t('完成并返回工作坊', 'Done & Return')}</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const clockEl = overlay.querySelector('#act-clock') as HTMLElement;
  const progressFillEl = overlay.querySelector('#act-progress-fill') as HTMLElement;
  const recStatusEl = overlay.querySelector('#act-rec-status') as HTMLElement;
  const recLabelEl = overlay.querySelector('#act-rec-label') as HTMLElement;
  const vuFillEl = overlay.querySelector('#act-vu-fill') as HTMLElement | null;
  const saveStatusEl = overlay.querySelector('#act-save-status') as HTMLElement;
  const transcriptEl = overlay.querySelector('#act-transcript') as HTMLTextAreaElement;
  let lastManualEditAt = 0;
  if (committedBase) {
    transcriptEl.value = committedBase;
  }
  const summaryBoxEl = overlay.querySelector('#act-summary-box') as HTMLElement;
  const photoCardEl = overlay.querySelector('#act-photo-card') as HTMLElement;
  const photoDropzoneEl = overlay.querySelector('#act-photo-dropzone') as HTMLElement;
  const photoStatusEl = overlay.querySelector('#act-photo-status') as HTMLElement;
  const photoCountEl = overlay.querySelector('#act-photo-count') as HTMLElement;
  const photoGridEl = overlay.querySelector('#act-photo-grid') as HTMLElement;
  const photoInputEl = overlay.querySelector('#act-photo-input') as HTMLInputElement;
  const pauseBtn = overlay.querySelector('#act-btn-pause') as HTMLButtonElement;
  const startShareNowBtn = overlay.querySelector('#act-btn-start-share-now') as HTMLButtonElement | null;
  const addMinBtn = overlay.querySelector('#act-btn-add-min') as HTMLButtonElement;
  const finishBtn = overlay.querySelector('#act-btn-finish') as HTMLButtonElement;
  const doneBtn = overlay.querySelector('#act-btn-done') as HTMLButtonElement;
  const closeBtn = overlay.querySelector('#act-btn-close') as HTMLButtonElement;
  const footHintEl = overlay.querySelector('#act-foot-hint') as HTMLElement;

  const setPhotoStatus = (msg: string, kind: 'info' | 'ok' | 'error' = 'info') => {
    if (!msg) {
      photoStatusEl.hidden = true;
      photoStatusEl.textContent = '';
      photoStatusEl.className = 'activity-photo-status';
      return;
    }
    photoStatusEl.hidden = false;
    photoStatusEl.textContent = msg;
    photoStatusEl.className = `activity-photo-status is-${kind}`;
  };

  const renderPhotos = () => {
    photoCountEl.textContent = t(`已上传 ${photos.length} 张`, `${photos.length} uploaded`);
    if (!photos.length) {
      photoGridEl.innerHTML = `<div class="activity-photo-empty">${t('暂未上传照片 · 可直接把照片拖拽到此卡片内，或点击上方按钮选择上传', 'No photos yet · Drag & drop photos onto this card or click above to select')}</div>`;
      return;
    }
    photoGridEl.innerHTML = photos
      .map(
        (p) => `
      <figure class="activity-photo-thumb">
        ${opts.onDeletePhoto ? `<button type="button" class="activity-photo-del" data-act-del-photo="${p.id}" title="${t('移除照片', 'Remove photo')}">×</button>` : ''}
        <img src="${p.dataUrl}" alt="${p.name}" />
        <figcaption title="${p.name}">${p.name}</figcaption>
      </figure>
    `
      )
      .join('');
    if (opts.onDeletePhoto) {
      photoGridEl.querySelectorAll<HTMLButtonElement>('[data-act-del-photo]').forEach((btn) => {
        btn.addEventListener('click', async (ev) => {
          ev.stopPropagation();
          const pid = btn.dataset.actDelPhoto || '';
          if (!pid || !opts.onDeletePhoto) return;
          try {
            photos = await opts.onDeletePhoto(pid);
            renderPhotos();
          } catch (err) {
            setPhotoStatus((err as Error).message || t('移除照片失败', 'Failed to remove photo'), 'error');
          }
        });
      });
    }
  };
  renderPhotos();

  const formatNowTime = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  };

  const getFullTranscript = () => {
    const live = interimLine.trim();
    if (!live) return committedBase.trim();
    return committedBase.trim() ? `${committedBase.trim()}\n${live}` : live;
  };

  const renderTranscriptBox = () => {
    const full = getFullTranscript();
    // Always stream live text directly inside the textarea (unless user typed manually within last 1.5s)
    if (Date.now() - lastManualEditAt > 1500) {
      transcriptEl.value = full;
      transcriptEl.scrollTop = transcriptEl.scrollHeight;
    }
  };

  const persistTranscriptNow = async (force = false) => {
    if (!opts.onSaveTranscript) return;
    const text = (document.activeElement === transcriptEl ? transcriptEl.value : getFullTranscript()).trim();
    if (!force && text === lastSavedText) return;
    if (savingNow) return;
    savingNow = true;
    saveStatusEl.textContent = t('正在实时保存…', 'Saving…');
    try {
      await opts.onSaveTranscript(text);
      lastSavedText = text;
      saveStatusEl.textContent = t(`✓ 已实时保存 ${formatNowTime()}`, `✓ Saved ${formatNowTime()}`);
    } catch {
      saveStatusEl.textContent = t('⚠ 实时保存暂缓', '⚠ Auto-save paused');
    } finally {
      savingNow = false;
    }
  };

  const schedulePersistTranscript = (delayMs = 1200) => {
    if (saveTimerId !== null) window.clearTimeout(saveTimerId);
    saveTimerId = window.setTimeout(() => {
      saveTimerId = null;
      void persistTranscriptNow(false);
    }, delayMs);
  };

  transcriptEl.addEventListener('input', () => {
    lastManualEditAt = Date.now();
    committedBase = transcriptEl.value;
    interimLine = '';
    schedulePersistTranscript(1000);
  });

  const appendCommittedText = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    committedBase = committedBase ? `${committedBase}\n${clean}` : clean;
    interimLine = '';
    transcriptEl.value = committedBase;
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
    void persistTranscriptNow(false);
  };

  const encodeAgcWav16k = (samples: Float32Array, srcRate: number): string => {
    // 1. Box-averaging anti-aliased downsample to 16 kHz mono (prevents 48k->16k consonant aliasing!)
    const targetRate = 16000;
    const ratio = srcRate / targetRate;
    const outLen = Math.max(1, Math.floor(samples.length / ratio));
    const down = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(samples.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
      let acc = 0;
      for (let j = start; j < end; j++) acc += samples[j];
      down[i] = acc / (end - start);
    }

    // 2. Gentle Software AGC with peak-aware limiter (boosts quiet room speech without amplifying hiss into hallucinations)
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < outLen; i++) {
      const a = Math.abs(down[i]);
      if (a > peak) peak = a;
      sumSq += down[i] * down[i];
    }
    const rms = Math.sqrt(sumSq / outLen);
    const maxSafeGain = peak > 0.001 ? Math.min(5.0, 0.88 / peak) : 1.0;
    const targetGain = rms > 0.004 ? Math.min(5.0, Math.max(1.0, 0.13 / rms)) : 1.0;
    const gain = Math.min(targetGain, maxSafeGain * 1.15);

    // 3. Encode 16 kHz 16-bit PCM WAV
    const buf = new ArrayBuffer(44 + outLen * 2);
    const view = new DataView(buf);
    const writeStr = (off: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + outLen * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, outLen * 2, true);
    let offset = 44;
    for (let i = 0; i < outLen; i++) {
      const v = Math.tanh(down[i] * gain);
      view.setInt16(offset, Math.max(-1, Math.min(1, v)) * 0x7fff, true);
      offset += 2;
    }
    const bytes = new Uint8Array(buf);
    let bin = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      bin += String.fromCharCode(...bytes.subarray(i, i + step));
    }
    return btoa(bin);
  };

  const stopRecording = () => {
    recording = false;
    interimLine = '';
    recStatusEl.classList.remove('is-recording');
    if (vuFillEl) vuFillEl.style.width = '0%';
    if (usingSenseVoice) {
      usingSenseVoice = false;
      svFlushNow = null;
      try {
        svProcessor?.disconnect();
      } catch {}
      svProcessor = null;
      try {
        void svCtx?.close();
      } catch {}
      svCtx = null;
      try {
        svStream?.getTracks().forEach((tr) => tr.stop());
      } catch {}
      svStream = null;
    }
    if (usingNativeSpeech) {
      usingNativeSpeech = false;
      try {
        (window as any).webkit?.messageHandlers?.aidtSpeech?.postMessage({ action: 'stop' });
      } catch {}
      if (prevNativeHandler) {
        (window as any).__aidtNativeSpeechEvent = prevNativeHandler;
      } else {
        try {
          delete (window as any).__aidtNativeSpeechEvent;
        } catch {}
      }
      prevNativeHandler = null;
    }
    if (recognition) {
      try {
        recognition.onend = null;
        recognition.stop();
      } catch {}
      recognition = null;
    }
  };

  const startFallbackSpeech = () => {
    const hasNative = Boolean((window as any).webkit?.messageHandlers?.aidtSpeech);
    if (hasNative) {
      recording = true;
      usingNativeSpeech = true;
      recStatusEl.classList.add('is-recording');
      recLabelEl.textContent = t('原生中文语音识别已开启 · 自动记录小组讨论', 'Native speech recognition active · Recording team discussion');
      prevNativeHandler = (window as any).__aidtNativeSpeechEvent || null;
      (window as any).__aidtNativeSpeechEvent = (ev: { type: string; text?: string; message?: string; level?: number }) => {
        if (!recording || paused) return;
        if (ev.type === 'level' && typeof ev.level === 'number' && vuFillEl) {
          vuFillEl.style.width = `${Math.min(100, Math.round(ev.level * 100))}%`;
        } else if (ev.type === 'interim' && typeof ev.text === 'string') {
          interimLine = ev.text.trim();
          renderTranscriptBox();
          schedulePersistTranscript(1500);
        } else if (ev.type === 'final' && typeof ev.text === 'string') {
          appendCommittedText(ev.text);
        } else if (ev.type === 'error') {
          recLabelEl.textContent = ev.message || t('语音权限未授予，可手动输入讨论记录', 'Speech permission not granted · You can type notes manually');
          recStatusEl.classList.remove('is-recording');
        }
      };
      try {
        (window as any).webkit.messageHandlers.aidtSpeech.postMessage({ action: 'start', locale: getSpeechLocale() });
        (window as any).webkit.messageHandlers.aidtSpeech.postMessage({ action: 'setMuted', muted: false });
      } catch {}
      return;
    }

    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      recLabelEl.textContent = t('当前环境不支持自动语音转录，可直接打字补充讨论要点', 'Live transcription not supported · Type discussion notes directly');
      return;
    }
    try {
      const rec = new SR();
      rec.lang = getSpeechLocale();
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event: any) => {
        if (!recording || paused) return;
        let interim = '';
        let finalStr = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const r = event.results[i];
          const txt = String(r?.[0]?.transcript || '');
          if (r.isFinal) finalStr += txt;
          else interim += txt;
        }
        interimLine = interim.trim();
        if (interimLine) {
          renderTranscriptBox();
          schedulePersistTranscript(1500);
        }
        if (finalStr.trim()) {
          appendCommittedText(finalStr);
        }
      };
      rec.onerror = () => {
        recLabelEl.textContent = t('麦克风语音识别已暂停，可手动补充记录', 'Speech recognition paused · You can type notes manually');
      };
      rec.onend = () => {
        if (recording && !finished && !paused) {
          try {
            rec.start();
          } catch {}
        }
      };
      rec.start();
      recognition = rec;
      recording = true;
      recStatusEl.classList.add('is-recording');
      recLabelEl.textContent = t('自动录音转录中 · 小组直接口头讨论即可', 'Live recording & transcription active · Speak freely');
    } catch {
      recLabelEl.textContent = t('无法开启自动录音，请检查麦克风权限', 'Unable to start recording · Please check microphone permissions');
    }
  };

  const startRecording = () => {
    if (recording || finished) return;
    opts.onBeforeStartRecording?.();

    // Primary engine: Built-in SenseVoice-Small INT8 + Software AGC + Continuous Zero-Drop VAD (macOS & Windows!)
    if (navigator.mediaDevices?.getUserMedia) {
      void (async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
          if (finished) {
            stream.getTracks().forEach((tr) => tr.stop());
            return;
          }
          const ctx = new AudioContext();
          const source = ctx.createMediaStreamSource(stream);
          const processor = ctx.createScriptProcessor(4096, 1, 1);
          const mute = ctx.createGain();
          mute.gain.value = 0;

          const sampleRate = ctx.sampleRate;
          const preRollMax = Math.max(2, Math.ceil((0.3 * sampleRate) / 4096));
          const silenceLimit = Math.max(2, Math.ceil((0.55 * sampleRate) / 4096));
          const maxSpeechFrames = Math.max(8, Math.ceil((3.2 * sampleRate) / 4096));
          const overlapFrames = Math.max(1, Math.ceil((0.25 * sampleRate) / 4096));

          let preRoll: Float32Array[] = [];
          let chunks: Float32Array[] = [];
          let heardSpeech = false;
          let silenceFrames = 0;
          let speechFrames = 0;
          let noiseFloor = 0.004;

          // Parallel-fetch, ordered-commit STT pipeline (up to 2 concurrent SenseVoice calls, strict chronological output!)
          let nextSeq = 0;
          let commitSeq = 0;
          const pendingResults = new Map<number, string>();
          let inFlightCount = 0;
          const activePromises = new Set<Promise<void>>();

          const flushOrderedCommits = () => {
            while (pendingResults.has(commitSeq)) {
              const txt = pendingResults.get(commitSeq) || '';
              pendingResults.delete(commitSeq);
              commitSeq += 1;
              if (txt) appendCommittedText(txt);
            }
          };

          const enqueueStt = (merged: Float32Array) => {
            if (merged.length < sampleRate * 0.45) return;
            // Energy gate: skip pure room-hiss chunks that cause short hallucinations ("I.", "Hello,.")
            let sumSq = 0;
            for (let i = 0; i < merged.length; i++) sumSq += merged[i] * merged[i];
            const chunkRms = Math.sqrt(sumSq / merged.length);
            if (chunkRms < Math.max(0.008, noiseFloor * 1.9)) return;

            const seq = nextSeq++;
            const audioBase64 = encodeAgcWav16k(merged, sampleRate);
            const lang = isEn() ? 'en' : 'zh';
            inFlightCount += 1;
            if (!paused && !finished) {
              recLabelEl.textContent = t(
                `SenseVoice 实时转写中（已收音 · 队列 ${inFlightCount}）…`,
                `SenseVoice transcribing live (${inFlightCount} in flight)…`
              );
            }
            const p = (async () => {
              try {
                const res = await fetch('/api/voice/stt', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ audioBase64, lang }),
                });
                if (!res.ok) {
                  pendingResults.set(seq, '');
                  return;
                }
                const data = (await res.json()) as { ok?: boolean; text?: string };
                const txt = String(data?.text || '').trim();
                // Filter out 1-char stray English punctuation noise
                const cleaned = /^[a-zA-Z]?[.,!?。，！？\s]*$/.test(txt) ? '' : txt;
                pendingResults.set(seq, cleaned);
              } catch {
                pendingResults.set(seq, '');
              } finally {
                inFlightCount = Math.max(0, inFlightCount - 1);
                flushOrderedCommits();
                if (inFlightCount === 0 && recording && !paused && !finished) {
                  recLabelEl.textContent = t(
                    '离线录音中',
                    'Recording'
                  );
                }
              }
            })();
            activePromises.add(p);
            void p.finally(() => activePromises.delete(p));
          };

          const flushChunks = (keepOverlap: boolean) => {
            if (!chunks.length) return;
            const totalLen = chunks.reduce((a, b) => a + b.length, 0);
            const merged = new Float32Array(totalLen);
            let off = 0;
            for (const c of chunks) {
              merged.set(c, off);
              off += c.length;
            }
            const tailOverlap = keepOverlap ? chunks.slice(-overlapFrames) : [];
            chunks = keepOverlap ? [...tailOverlap] : [];
            preRoll = [];
            heardSpeech = keepOverlap && tailOverlap.length > 0;
            silenceFrames = 0;
            speechFrames = keepOverlap ? tailOverlap.length : 0;
            enqueueStt(merged);
          };

          svFlushNow = async () => {
            if (chunks.length && heardSpeech) {
              flushChunks(false);
            }
            if (activePromises.size > 0) {
              await Promise.allSettled(Array.from(activePromises));
              flushOrderedCommits();
            }
          };

          processor.onaudioprocess = (ev) => {
            if (!recording || paused || finished) return;
            const block = ev.inputBuffer.getChannelData(0);
            let sum = 0;
            for (let i = 0; i < block.length; i++) sum += block[i] * block[i];
            const rms = Math.sqrt(sum / block.length);
            if (vuFillEl) {
              const pct = Math.min(100, Math.round(Math.pow(Math.min(1, rms * 14), 0.7) * 100));
              vuFillEl.style.width = `${pct}%`;
            }

            // Adaptive noise floor tracking when idle so room hiss doesn't falsely trigger VAD
            const vadThreshold = Math.max(0.0085, noiseFloor * 2.3);
            if (rms > vadThreshold) {
              if (!heardSpeech && preRoll.length) {
                chunks.push(...preRoll);
                preRoll = [];
              }
              heardSpeech = true;
              silenceFrames = 0;
              speechFrames += 1;
              chunks.push(new Float32Array(block));
              if (speechFrames >= maxSpeechFrames) {
                flushChunks(true);
              }
            } else if (heardSpeech) {
              chunks.push(new Float32Array(block));
              silenceFrames += 1;
              if (silenceFrames >= silenceLimit) {
                flushChunks(false);
              }
            } else {
              noiseFloor = noiseFloor * 0.96 + Math.min(rms, 0.02) * 0.04;
              preRoll.push(new Float32Array(block));
              if (preRoll.length > preRollMax) preRoll.shift();
            }
          };

          source.connect(processor);
          processor.connect(mute);
          mute.connect(ctx.destination);

          svStream = stream;
          svCtx = ctx;
          svProcessor = processor;
          usingSenseVoice = true;
          recording = true;
          recStatusEl.classList.add('is-recording');
          recLabelEl.textContent = t(
            '离线录音中',
            'Recording'
          );
        } catch {
          // Graceful fallback to native speech bridge / Web SpeechRecognition
          startFallbackSpeech();
        }
      })();
      return;
    }

    startFallbackSpeech();
  };

  const updateClockUI = () => {
    clockEl.textContent = formatClock(remainingSeconds);
    const pct = totalSeconds > 0 ? Math.max(0, Math.min(100, (remainingSeconds / totalSeconds) * 100)) : 0;
    progressFillEl.style.width = `${pct}%`;
    if (remainingSeconds <= 30 && remainingSeconds > 0) {
      photoCardEl.classList.add('is-highlighted');
      footHintEl.textContent = t(
        '⏰ 仅剩不到 30 秒！请准备收尾，并拍下白板与便利贴成果上传。',
        '⏰ Less than 30 seconds left! Wrap up and snap a photo of your whiteboard & sticky notes.'
      );
    }
  };

  const finishAndSummarize = async (autoEnded: boolean) => {
    if (summarizing) return;
    finished = true;
    summarizing = true;
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    if (interimLine) {
      appendCommittedText(interimLine);
    }
    // Flush any remaining SenseVoice buffered audio before stopping so the last sentence is never lost
    if (svFlushNow) {
      recLabelEl.textContent = t('正在完成最后一段语音转写…', 'Finishing final speech segment…');
      try {
        await svFlushNow();
      } catch {}
    }
    stopRecording();
    if (autoEnded) {
      playGentleChime();
    }
    pauseBtn.disabled = true;
    addMinBtn.disabled = true;
    finishBtn.disabled = true;
    finishBtn.textContent = t('⏳ AI 正在总结讨论…', '⏳ AI is summarizing…');
    recLabelEl.textContent = autoEnded
      ? t('⏰ 计时结束 · 已停止录音并开始自动总结', '⏰ Time’s up · Recording stopped, generating summary')
      : t('✓ 已结束计时 · 正在生成 AI 讨论总结', '✓ Timer ended · Generating AI summary');
    photoCardEl.classList.add('is-highlighted');

    const transcript = transcriptEl.value.trim();
    if (autoEnded || opts.endVoicePrompt) {
      opts.onSpeakReminder?.(
        opts.endVoicePrompt ||
          t(
            '时间到！请小组成员把白板和便利贴上的讨论成果拍照上传，我马上为你们总结刚才的讨论要点。',
            'Time is up! Please snap and upload photos of your whiteboard and sticky notes while I summarize your discussion.'
          )
      );
    }

    summaryBoxEl.hidden = false;
    summaryBoxEl.innerHTML = `
      <div class="activity-summary-head">${t('⏳ AI 正在处理讨论录音与白板照片…', '⏳ AI is analyzing transcript & whiteboard photos…')}</div>
      <div class="activity-summary-progress-msg" id="act-summary-progress-msg">${t('正在准备分析任务，请稍候…', 'Preparing analysis…')}</div>
      <div class="activity-summary-progress-track"><div class="activity-summary-progress-fill" id="act-summary-progress-fill" style="width:6%"></div></div>
    `;

    try {
      const summary = await opts.onSummarize(
        transcript,
        Math.max(elapsedSeconds, 1),
        title,
        (msg, pct) => {
          const msgEl = summaryBoxEl.querySelector('#act-summary-progress-msg') as HTMLElement | null;
          const fillEl = summaryBoxEl.querySelector('#act-summary-progress-fill') as HTMLElement | null;
          if (msgEl && msg) msgEl.textContent = `${msg} (${Math.round(pct)}%)`;
          if (fillEl) fillEl.style.width = `${Math.max(5, Math.min(100, Math.round(pct)))}%`;
          finishBtn.textContent = `⏳ ${Math.round(pct)}%`;
        },
        photos.map((p) => p.id)
      );
      summaryBoxEl.hidden = false;
      summaryBoxEl.innerHTML = `
        <div class="activity-summary-head">${t('✨ AI 引导师自动总结（已写入本步对话）', '✨ AI Facilitator Summary (saved to this step)')}</div>
        <div class="activity-summary-text">${summary.replace(/\n/g, '<br>')}</div>
      `;
      finishBtn.textContent = t('✓ 已生成总结', '✓ Summary Ready');
      doneBtn.hidden = false;
      footHintEl.textContent =
        photos.length > 0
          ? t(
              `✓ 已上传 ${photos.length} 张白板照片并完成总结，点击右侧「完成并返回工作坊」继续下一步。`,
              `✓ ${photos.length} whiteboard photo(s) uploaded and summary complete. Click "Done & Return" to continue.`
            )
          : t(
              '📸 别忘了在右侧上传小组的白板 / 便利贴照片，完成后点击「完成并返回工作坊」。',
              '📸 Don’t forget to upload your whiteboard / sticky-note photos on the right, then click "Done & Return".'
            );
    } catch (err) {
      summaryBoxEl.hidden = false;
      summaryBoxEl.innerHTML = `<div class="activity-summary-head">${t('⚠ 总结请求失败', '⚠ Summary Request Failed')}</div><div class="activity-summary-text">${(err as Error).message || t('请稍后重试', 'Please try again later')}</div>`;
      finishBtn.disabled = false;
      finishBtn.textContent = t('重试 AI 总结', 'Retry AI Summary');
      doneBtn.hidden = false;
    } finally {
      summarizing = false;
    }
  };

  const cleanupAndClose = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    if (saveTimerId !== null) {
      window.clearTimeout(saveTimerId);
      saveTimerId = null;
    }
    if (interimLine) {
      appendCommittedText(interimLine);
    } else {
      void persistTranscriptNow(false);
    }
    stopRecording();
    overlay.remove();
    opts.onClose?.();
  };

  pauseBtn.addEventListener('click', () => {
    if (finished) return;
    paused = !paused;
    pauseBtn.textContent = paused ? t('▶ 继续计时', '▶ Resume') : t('⏸ 暂停', '⏸ Pause');
    if (usingNativeSpeech) {
      try {
        (window as any).webkit?.messageHandlers?.aidtSpeech?.postMessage({ action: 'setMuted', muted: paused });
      } catch {}
    }
    recLabelEl.textContent = paused
      ? t('⏸ 计时与录音已暂停', '⏸ Timer & recording paused')
      : t('自动录音转录中 · 小组直接口头讨论即可', 'Live recording & transcription active · Speak freely');
    recStatusEl.classList.toggle('is-recording', !paused);
  });

  addMinBtn.addEventListener('click', () => {
    if (finished) return;
    remainingSeconds += 60;
    totalSeconds += 60;
    updateClockUI();
  });

  finishBtn.addEventListener('click', () => {
    void finishAndSummarize(false);
  });

  doneBtn.addEventListener('click', cleanupAndClose);
  closeBtn.addEventListener('click', cleanupAndClose);

  const isImageFile = (file: File) => {
    if (file.type && file.type.startsWith('image/')) return true;
    return /\.(png|jpe?g|webp|gif|bmp|heic|heif|tiff?)$/i.test(file.name || '');
  };

  let uploadingPhotos = false;
  const pendingPhotoQueue: File[] = [];
  const handlePhotoFiles = async (rawFiles: File[]) => {
    const files = rawFiles.filter(isImageFile);
    if (!files.length) {
      if (rawFiles.length > 0) {
        setPhotoStatus(t('请选择或拖入图片文件（JPG / PNG / WebP / HEIC）', 'Please select or drop image files (JPG / PNG / WebP / HEIC)'), 'error');
      }
      return;
    }
    pendingPhotoQueue.push(...files);
    if (uploadingPhotos) {
      setPhotoStatus(
        t(`已加入上传队列，等待处理（队列中还有 ${pendingPhotoQueue.length} 张）…`, `Queued ${pendingPhotoQueue.length} photo(s) for upload…`),
        'info'
      );
      return;
    }
    uploadingPhotos = true;
    let okCount = 0;
    let totalProcessed = 0;
    let lastErr = '';
    try {
      while (pendingPhotoQueue.length > 0) {
        const file = pendingPhotoQueue.shift()!;
        totalProcessed += 1;
        const remainingInQueue = pendingPhotoQueue.length;
        setPhotoStatus(
          t(
            `⏳ 正在上传第 ${totalProcessed} 张照片（队列剩余 ${remainingInQueue} 张）：${file.name}…`,
            `⏳ Uploading photo #${totalProcessed} (${remainingInQueue} queued): ${file.name}…`
          ),
          'info'
        );
        try {
          photos = await opts.onUploadPhoto(file);
          okCount += 1;
          renderPhotos();
        } catch (err) {
          lastErr = (err as Error).message || t('上传失败，请重试', 'Upload failed, please retry');
        }
      }
      if (okCount > 0 && !lastErr) {
        setPhotoStatus(
          t(`✓ 已成功上传 ${okCount} 张照片（AI 正在后台按批次排队识别文字）`, `✓ Uploaded ${okCount} photo(s) (AI OCR queued in background)`),
          'ok'
        );
      } else if (okCount > 0 && lastErr) {
        setPhotoStatus(
          t(`已上传 ${okCount} 张，部分失败：${lastErr}`, `Uploaded ${okCount}, some failed: ${lastErr}`),
          'error'
        );
      } else if (lastErr) {
        setPhotoStatus(t(`⚠ 上传失败：${lastErr}`, `⚠ Upload failed: ${lastErr}`), 'error');
      }
      if (finished && photos.length > 0) {
        footHintEl.textContent = t(
          `✓ 已上传 ${photos.length} 张白板照片并完成总结，点击「完成并返回工作坊」继续。`,
          `✓ ${photos.length} whiteboard photo(s) uploaded and summary complete. Click "Done & Return" to continue.`
        );
      }
    } finally {
      uploadingPhotos = false;
      photoInputEl.value = '';
    }
  };

  // Click / keyboard activation for file picker (works reliably in macOS WKWebView & all browsers)
  photoDropzoneEl.addEventListener('click', (ev) => {
    if (ev.target === photoInputEl) return;
    photoInputEl.click();
  });
  photoDropzoneEl.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      photoInputEl.click();
    }
  });

  photoInputEl.addEventListener('change', () => {
    const files = Array.from(photoInputEl.files || []);
    if (!files.length) return;
    void handlePhotoFiles(files);
  });

  // Prevent accidental WKWebView file navigation anywhere on the modal overlay
  overlay.addEventListener('dragover', (ev) => {
    ev.preventDefault();
  });
  overlay.addEventListener('drop', (ev) => {
    ev.preventDefault();
  });

  // Drag & drop directly onto the entire photo card or dropzone
  let dragDepth = 0;
  const setDragActive = (active: boolean) => {
    photoCardEl.classList.toggle('is-dragover', active);
    photoDropzoneEl.classList.toggle('is-dragover', active);
  };
  photoCardEl.addEventListener('dragenter', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    dragDepth += 1;
    setDragActive(true);
  });
  photoCardEl.addEventListener('dragover', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
    setDragActive(true);
  });
  photoCardEl.addEventListener('dragleave', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) setDragActive(false);
  });
  photoCardEl.addEventListener('drop', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    dragDepth = 0;
    setDragActive(false);
    const files = Array.from(ev.dataTransfer?.files || []);
    if (files.length) {
      void handlePhotoFiles(files);
    }
  });

  const beginSharingPhase = (manual = false) => {
    if (!inSilentPhase || finished) return;
    inSilentPhase = false;
    silentPrefixRemaining = 0;
    if (startShareNowBtn) startShareNowBtn.hidden = true;
    if (!manual) playGentleChime();
    startRecording();
    if (opts.phaseSwitchVoicePrompt) {
      opts.onSpeakReminder?.(opts.phaseSwitchVoicePrompt);
    }
  };

  startShareNowBtn?.addEventListener('click', () => beginSharingPhase(true));
  overlay.querySelector('#act-btn-replay-guide')?.addEventListener('click', () => {
    if (opts.startVoicePrompt) opts.onSpeakReminder?.(opts.startVoicePrompt);
  });

  // Start countdown (+ auto-recording immediately, OR quiet sketching phase first if silentPrefixSeconds > 0!)
  updateClockUI();
  if (inSilentPhase) {
    recLabelEl.textContent = t(
      `🤫 静默速写 ${formatClock(silentPrefixRemaining)}`,
      `🤫 Sketch ${formatClock(silentPrefixRemaining)}`
    );
  } else {
    startRecording();
  }
  if (opts.startVoicePrompt) {
    opts.onSpeakReminder?.(opts.startVoicePrompt);
  }
  timerId = window.setInterval(() => {
    if (paused || finished) return;
    remainingSeconds -= 1;
    elapsedSeconds += 1;
    if (inSilentPhase) {
      silentPrefixRemaining -= 1;
      if (silentPrefixRemaining <= 0) {
        beginSharingPhase(false);
      } else {
        recLabelEl.textContent = t(
          `🤫 静默速写 ${formatClock(silentPrefixRemaining)}`,
          `🤫 Sketch ${formatClock(silentPrefixRemaining)}`
        );
      }
    }
    updateClockUI();
    if (remainingSeconds <= 0) {
      remainingSeconds = 0;
      updateClockUI();
      void finishAndSummarize(true);
    }
  }, 1000);
}
