import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = process.env.AIDT_DATA_DIR
  ? path.resolve(process.env.AIDT_DATA_DIR)
  : path.join(ROOT_DIR, 'data', 'workshops');
const OUTPUT_DIR = process.env.AIDT_OUTPUT_DIR
  ? path.resolve(process.env.AIDT_OUTPUT_DIR)
  : path.join(ROOT_DIR, 'output');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

export function createEmptyWorkshop(title = '设计思维工作坊 · 第 1 轮', teamName = '', members = '') {
  const id = 'ws-' + crypto.randomBytes(4).toString('hex');
  const now = new Date().toISOString();
  return {
    id,
    title,
    teamName: String(teamName || '').trim(),
    members: String(members || '').trim(),
    createdAt: now,
    updatedAt: now,
    engine: {
      port: 11434,
      model: 'qwen3.5:4b',
    },
    steps: Array.from({ length: 6 }, () => ({
      confirmed: false,
      needsReview: false,
      ready: false,
      canConfirm: false,
      fields: {},
      notes: [],
      candidates: null,
      chosen: null,
      studentQuestion: '',
      guideDraft: null,
      guideVersion: 0,
      interviewTranscript: '',
      interviewQuotes: [],
      discoveryPhoto: null,
      personaChosen: null,
      personaDetails: null,
      hmwOriginal: null,
      hmwRewrites: [],
      hmwChoice: null,
      ideas: {
        phase: 'start',
        sketches: [],
        seed: '',
        method: 'S · 替换',
        scamperQuestion: '',
        variants: [],
        votes: {},
      },
      prototypeImage: null,
      customPrototypeImage: null,
      storyboardPanels: [],
      storyApproved: false,
      feedbackGrid: null,
      testChecklist: null,
    })),
    artifacts: {
      drafts: Array(10).fill(null),
      saved: Array(10).fill(null),
    },
    report: {
      markdown: null,
      confirmed: false,
      facts: {},
    },
  };
}

function workshopPath(id) {
  const safe = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safe) throw new Error('无效的工作坊编号');
  return path.join(DATA_DIR, `${safe}.json`);
}

export function listWorkshops() {
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.json'));
  const items = [];
  for (const f of files) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
      const confirmedCount = (data.steps || []).filter((s) => s.confirmed).length;
      items.push({
        id: data.id,
        title: data.title || '未命名工作坊',
        teamName: data.teamName || '',
        members: data.members || '',
        updatedAt: data.updatedAt || data.createdAt,
        confirmedCount,
        reportConfirmed: Boolean(data.report?.confirmed),
      });
    } catch {
      // skip corrupt file
    }
  }
  items.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  return items;
}

export function loadWorkshop(id) {
  const p = workshopPath(id);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

export function saveWorkshop(ws) {
  ws.updatedAt = new Date().toISOString();
  const p = workshopPath(ws.id);
  fs.writeFileSync(p, JSON.stringify(ws, null, 2), 'utf8');
  return ws;
}

export function getOrCreateDefaultWorkshop() {
  const list = listWorkshops();
  if (list.length > 0) {
    const first = loadWorkshop(list[0].id);
    if (first) return first;
  }
  const ws = createEmptyWorkshop('设计思维工作坊 · 第 1 轮');
  return saveWorkshop(ws);
}

export function deleteWorkshop(id) {
  const p = workshopPath(id);
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

export function exportWorkshopOutputs(ws) {
  const dir = path.join(OUTPUT_DIR, ws.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'workshop-snapshot.json'), JSON.stringify(ws, null, 2), 'utf8');
  if (ws.report?.markdown) {
    fs.writeFileSync(path.join(dir, 'project-report.md'), ws.report.markdown, 'utf8');
  }
  return dir;
}
