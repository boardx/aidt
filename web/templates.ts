import type { Workshop } from './types';

export const LOGO_HORIZONTAL = '/assets/logo-horizontal.png';
export const LOGO_WORKSPACEX = '/assets/logo-workspacex.png';

const CARD_BRAND_HTML = `<div class="brand-pair"><img class="brand-logo" src="${LOGO_HORIZONTAL}" alt="中国传媒大学 设计思维学院"><span class="brand-x">×</span><div class="partner-wrap"><img class="partner-logo" src="${LOGO_WORKSPACEX}" alt="WorkspaceX"><span class="partner-tag">Powered by WorkspaceX · 战略合作伙伴</span></div></div>`;

export const CARD_TITLES = [
  '问题方向卡',
  '访谈提纲',
  '人物发现卡',
  '用户画像卡',
  'HMW 问题定义卡',
  '点子描述单',
  '原型展示板',
  '测试问题清单',
  '四格反馈表',
  '迭代记录卡',
];

export const STEP_META: Array<{
  title: string;
  subtitle: string;
  prompt: string;
  tableAction: string;
  spokenIntro: string;
  cardIndexes: number[];
  required: string[];
}> = [
  {
    title: '理解与提出问题',
    subtitle: '从三个候选命题中选定可以实地研究的方向。',
    prompt: '请依次分享小组讨论的「目标用户」「具体场景」和「遇到的问题」。你也可以直接对着电脑说出来，引导师会自动记录。',
    tableAction: '📌 桌面白板动作：每人拿 3 张便利贴，分别写下「目标用户」「具体场景」「遇到的问题」，贴到白板左侧归类讨论后，对着电脑说给引导师听！',
    spokenIntro: '大家好，欢迎来到第一步，理解与提出问题。请每人拿起桌上的便利贴，先写下你们想研究的目标用户、具体场景和遇到的问题，贴到大白板上讨论一下。准备好了就直接告诉我目标用户是谁吧！',
    cardIndexes: [0],
    required: ['目标用户', '具体场景', '遇到的问题'],
  },
  {
    title: '共情用户',
    subtitle: '拟定两栏访谈提纲，整理受访者原话与现场情境。',
    prompt: '请先提交「访谈对象」和「想了解什么」（可附加「学生拟题：……」）。确认提纲并完成访谈后，再提交原话与情境。',
    tableAction: '📌 桌面白板动作：把访谈提纲抄在白板或打印出来带去采访；访谈回来后，把最打动你的一句原话写在红色便利贴上贴白板，再念给引导师听。',
    spokenIntro: '现在进入第二步，共情用户。我们先一起把访谈提纲定下来。请大家在白板上讨论一下，你们打算采访哪位对象，最想了解他哪方面的真实经历？直接说给我听就好。',
    cardIndexes: [1, 2],
    required: ['访谈对象', '想了解什么'],
  },
  {
    title: '综合与定义',
    subtitle: '从访谈证据提炼 A1 横版用户画像与开放式 HMW。',
    prompt: '请先提交「画像名称」与「核心需求」并选择画像侧重点，再核对用户、场景、阻碍与期望结果，并写一条 HMW 原稿。',
    tableAction: '📌 桌面白板动作：把所有访谈发现便利贴在白板上聚类分组，给典型用户起个名字，再用便签拼出「我们如何能够……」的 HMW 句式。',
    spokenIntro: '欢迎来到第三步，综合与定义。请大家站到白板前，把刚才的访谈便利贴归类一下，看看哪些行为和痛点反复出现。先给这位典型用户起个名字，并告诉我他的核心需求吧！',
    cardIndexes: [3, 4],
    required: ['画像名称', '核心需求', '目标用户', '具体场景', '核心阻碍', '期望结果'],
  },
  {
    title: '创意发散',
    subtitle: '用 Crazy 8s 找方向，再用 SCAMPER 深化并投票选定方案。',
    prompt: '先开启 Crazy 8s 独立速写，再逐人提交点子，选定改造起点后用 SCAMPER 深化，最后小组投票并补全使用过程与验证目标。',
    tableAction: '📌 桌面白板动作：每人把桌上的纸折成 8 格（Crazy 8s），跟随 8 分钟倒计时每分钟画 1 格！画完贴满大白板，用圆点贴投票选出改造起点。',
    spokenIntro: '现在是最好玩的第四步，创意发散！请每人拿一张纸折成八格，点击开始八分钟倒计时，每分钟画一个点子，先追求数量不评判好坏。画完后把便利贴贴到白板上，我们逐个分享！',
    cardIndexes: [5],
    required: ['一句话点子', '使用过程', '最想验证什么'],
  },
  {
    title: '制作原型',
    subtitle: '把选定的点子做成可测试的静态展示图或九宫格故事板。',
    prompt: '请提交「原型用途」和「展示图说明」，然后选择 UI 示意、设施概念或九宫格故事板（可拍下白板草图上传）。',
    tableAction: '📌 桌面白板动作：用桌面卡纸、便利贴或白板快速画出界面草图或九宫格故事板，拍张照片上传，或直接口述画面让引导师帮你生成展示板。',
    spokenIntro: '进入第五步，制作原型！请大家利用桌上的纸笔、便利贴或白板，把刚才投票选出的点子画成别人一眼能看懂的草图。先告诉我这个原型准备给谁看、希望对方理解什么？',
    cardIndexes: [6],
    required: ['原型用途', '展示图说明'],
  },
  {
    title: '测试与迭代',
    subtitle: '带一个明确目标去测试，用现场反馈决定本轮优先改进项。',
    prompt: '请先确认「测试目标」并导出问题清单与空白四格反馈表。完成现场测试后，提交「现场反馈」与「本轮改进」。',
    tableAction: '📌 桌面白板动作：在白板上画一个大「田」字（＋有效 / −不顺 / ？疑问 / ✦新点子），测试时边听边把反馈写便利贴贴进四格，最后口述给引导师汇总！',
    spokenIntro: '欢迎来到第六步，测试与迭代。请先在白板上画一个大田字格作为四格反馈表，并告诉我你们这一轮最想验证的唯一测试目标是什么。确认后我们可以先导出测试问题清单！',
    cardIndexes: [7, 8, 9],
    required: ['测试目标', '现场反馈', '本轮改进'],
  },
];

export const SCAMPER_METHODS = [
  'S · 替换',
  'C · 组合',
  'A · 借鉴',
  'M · 调整',
  'P · 转作他用',
  'E · 去除',
  'R · 反转或重排',
];

const CARD_TEMPLATES = [
  `<article id="card1" data-title="问题方向卡"><header>${CARD_BRAND_HTML}<div><h1>问题方向卡</h1><p>Problem Direction</p></div></header><div class="rule"></div><main class="problem"><label class="field hero"><span>目标用户</span><div contenteditable="true" role="textbox" aria-label="目标用户" aria-multiline="true"></div></label><label class="field hero"><span>具体场景</span><div contenteditable="true" role="textbox" aria-label="具体场景" aria-multiline="true"></div></label><label class="field hero"><span>遇到的问题</span><div contenteditable="true" role="textbox" aria-label="遇到的问题" aria-multiline="true"></div></label><label class="field note"><span>为什么值得研究</span><div contenteditable="true" role="textbox" aria-label="为什么值得研究" aria-multiline="true">围绕本轮选定命题，探索可落地的用户价值与体验改善。</div></label><label class="field note"><span>仍需了解什么</span><div contenteditable="true" role="textbox" aria-label="仍需了解什么" aria-multiline="true">真实用户现场经历、关键决策依据与制约条件（待访谈核实）。</div></label></main><footer><span>中国传媒大学 · 设计思维学院 · AIDT · 1-1 · Powered by WorkspaceX</span><span contenteditable="true" aria-label="小组、轮次和版本"></span></footer></article>`,

  `<article id="card2" data-title="访谈提纲"><header>${CARD_BRAND_HTML}<div><h1>访谈提纲</h1><p>Interview Guide</p></div></header><div class="rule"></div><main class="guide guide-columns"><label class="field primary"><span>主要问题</span><div contenteditable="true" role="textbox" aria-label="主要问题"></div></label><label class="field secondary"><span>扩展问题</span><div contenteditable="true" role="textbox" aria-label="扩展问题"></div></label></main><footer><span>中国传媒大学 · 设计思维学院 · AIDT · 2-1 · Powered by WorkspaceX</span><span contenteditable="true" aria-label="小组、轮次和版本"></span></footer></article>`,

  `<article id="card3" data-title="人物发现卡"><header>${CARD_BRAND_HTML}<div><h1>人物发现卡</h1><p>Participant Discovery</p></div></header><div class="rule"></div><main class="discovery"><label class="field photo"><span>现场照片或情境图</span><div contenteditable="true" role="textbox" aria-label="现场照片或情境图" aria-multiline="true"></div></label><label class="field quote"><span>学生选出的一句原话</span><div contenteditable="true" role="textbox" aria-label="学生选出的一句原话" aria-multiline="true"></div></label><label class="field scene"><span>当时发生了什么</span><div contenteditable="true" role="textbox" aria-label="当时发生了什么" aria-multiline="true"></div></label><label class="field behavior"><span>观察到的行为</span><div contenteditable="true" role="textbox" aria-label="观察到的行为" aria-multiline="true">结合现场访谈补充受访者的关键行为与情绪细节。</div></label></main><footer><span>中国传媒大学 · 设计思维学院 · AIDT · 2-2 · Powered by WorkspaceX</span><span contenteditable="true" aria-label="小组、轮次和版本"></span></footer></article>`,

  `<article id="card4" data-title="用户画像卡"><header>${CARD_BRAND_HTML}<div><h1>用户画像卡</h1><p>Persona · A1 Landscape</p></div></header><div class="rule"></div><main class="persona-wall"><div class="identity-grid"><label class="field"><span>姓名</span><div contenteditable="true" role="textbox" aria-label="姓名"></div></label><label class="field"><span>性别</span><div contenteditable="true" role="textbox" aria-label="性别">未设定</div></label><label class="field"><span>年龄</span><div contenteditable="true" role="textbox" aria-label="年龄">未设定</div></label><label class="field"><span>职位</span><div contenteditable="true" role="textbox" aria-label="职位"></div></label><label class="field"><span>行业</span><div contenteditable="true" role="textbox" aria-label="行业"></div></label><label class="field"><span>区域</span><div contenteditable="true" role="textbox" aria-label="区域"></div></label><label class="field"><span>教育水平</span><div contenteditable="true" role="textbox" aria-label="教育水平">未设定</div></label><label class="field"><span>家庭情况</span><div contenteditable="true" role="textbox" aria-label="家庭情况">未设定</div></label><label class="field"><span>收入水平</span><div contenteditable="true" role="textbox" aria-label="收入水平">未设定</div></label></div><section><h2>用户描述</h2><div class="notes-grid"><div contenteditable="true" role="textbox" aria-label="用户描述 1"></div><div contenteditable="true" role="textbox" aria-label="用户描述 2"></div><div contenteditable="true" role="textbox" aria-label="用户描述 3"></div><div contenteditable="true" role="textbox" aria-label="用户描述 4"></div><div contenteditable="true" role="textbox" aria-label="用户描述 5"></div><div contenteditable="true" role="textbox" aria-label="用户描述 6"></div></div></section><section><h2>目标和需求</h2><div class="notes-grid"><div contenteditable="true" role="textbox" aria-label="目标和需求 1"></div><div contenteditable="true" role="textbox" aria-label="目标和需求 2"></div><div contenteditable="true" role="textbox" aria-label="目标和需求 3"></div><div contenteditable="true" role="textbox" aria-label="目标和需求 4"></div><div contenteditable="true" role="textbox" aria-label="目标和需求 5"></div><div contenteditable="true" role="textbox" aria-label="目标和需求 6"></div></div></section><section><h2>行为与偏好</h2><div class="notes-grid"><div contenteditable="true" role="textbox" aria-label="行为与偏好 1"></div><div contenteditable="true" role="textbox" aria-label="行为与偏好 2"></div><div contenteditable="true" role="textbox" aria-label="行为与偏好 3"></div><div contenteditable="true" role="textbox" aria-label="行为与偏好 4"></div><div contenteditable="true" role="textbox" aria-label="行为与偏好 5"></div><div contenteditable="true" role="textbox" aria-label="行为与偏好 6"></div></div></section><section><h2>痛点和挑战</h2><div class="notes-grid"><div contenteditable="true" role="textbox" aria-label="痛点和挑战 1"></div><div contenteditable="true" role="textbox" aria-label="痛点和挑战 2"></div><div contenteditable="true" role="textbox" aria-label="痛点和挑战 3"></div><div contenteditable="true" role="textbox" aria-label="痛点和挑战 4"></div><div contenteditable="true" role="textbox" aria-label="痛点和挑战 5"></div><div contenteditable="true" role="textbox" aria-label="痛点和挑战 6"></div></div></section><section><h2>动机</h2><div class="notes-grid"><div contenteditable="true" role="textbox" aria-label="动机 1"></div><div contenteditable="true" role="textbox" aria-label="动机 2"></div><div contenteditable="true" role="textbox" aria-label="动机 3"></div><div contenteditable="true" role="textbox" aria-label="动机 4"></div><div contenteditable="true" role="textbox" aria-label="动机 5"></div><div contenteditable="true" role="textbox" aria-label="动机 6"></div></div></section><section><h2>影响因素</h2><div class="notes-grid"><div contenteditable="true" role="textbox" aria-label="影响因素 1"></div><div contenteditable="true" role="textbox" aria-label="影响因素 2"></div><div contenteditable="true" role="textbox" aria-label="影响因素 3"></div><div contenteditable="true" role="textbox" aria-label="影响因素 4"></div><div contenteditable="true" role="textbox" aria-label="影响因素 5"></div><div contenteditable="true" role="textbox" aria-label="影响因素 6"></div></div></section></main><footer><span>中国传媒大学 · 设计思维学院 · AIDT · 3-1 · Powered by WorkspaceX</span><span contenteditable="true" aria-label="小组、轮次和版本"></span></footer></article>`,

  `<article id="card5" data-title="HMW 问题定义卡"><header>${CARD_BRAND_HTML}<div><h1>HMW 问题定义卡</h1><p>How Might We Question Card</p></div></header><div class="rule"></div><main class="hmw"><div class="sentence"><strong>我们如何能够帮助</strong><label class="field"><span>目标用户 / 对象</span><div contenteditable="true" role="textbox" aria-label="目标用户 / 对象" aria-multiline="true"></div></label></div><div class="sentence"><strong>在</strong><label class="field"><span>具体场景 / 关键时刻</span><div contenteditable="true" role="textbox" aria-label="具体场景 / 关键时刻" aria-multiline="true"></div></label><strong>时，</strong></div><div class="sentence"><strong>克服</strong><label class="field"><span>核心痛点 / 阻碍</span><div contenteditable="true" role="textbox" aria-label="核心痛点 / 阻碍" aria-multiline="true"></div></label><strong>，</strong></div><div class="sentence"><strong>从而</strong><label class="field"><span>期望结果 / 创造价值</span><div contenteditable="true" role="textbox" aria-label="期望结果 / 创造价值" aria-multiline="true"></div></label><strong>？</strong></div></main><footer><span>中国传媒大学 · 设计思维学院 · AIDT · 3-2 · Powered by WorkspaceX</span><span contenteditable="true" aria-label="小组、轮次和版本"></span></footer></article>`,

  `<article id="card6" data-title="点子描述单"><header>${CARD_BRAND_HTML}<div><h1>点子描述单</h1><p>Idea Concept Card</p></div></header><div class="rule"></div><main class="idea"><label class="field sketch"><span>贴纸照片或草图</span><div contenteditable="true" role="textbox" aria-label="贴纸照片或草图" aria-multiline="true"></div></label><label class="field pitch"><span>一句话点子</span><div contenteditable="true" role="textbox" aria-label="一句话点子" aria-multiline="true"></div></label><label class="field journey"><span>用户会怎样使用</span><div contenteditable="true" role="textbox" aria-label="用户会怎样使用" aria-multiline="true"></div></label><label class="field fit"><span>如何回应本轮 HMW</span><div contenteditable="true" role="textbox" aria-label="如何回应本轮 HMW" aria-multiline="true"></div></label><label class="field experiment"><span>最想验证什么</span><div contenteditable="true" role="textbox" aria-label="最想验证什么" aria-multiline="true"></div></label></main><footer><span>中国传媒大学 · 设计思维学院 · AIDT · 4-1 · Powered by WorkspaceX</span><span contenteditable="true" aria-label="小组、轮次和版本"></span></footer></article>`,

  `<article id="card7" data-title="原型展示板"><header>${CARD_BRAND_HTML}<div><h1>原型展示板</h1><p>Prototype Board</p></div></header><div class="rule"></div><main class="gallery"><div class="gallery-purpose" role="textbox" contenteditable="true" aria-label="原型用途" data-placeholder="用一句话说明这个原型是做什么的"></div><div class="gallery-images"></div></main><footer><span>中国传媒大学 · 设计思维学院 · AIDT · 5-1 · Powered by WorkspaceX</span><span contenteditable="true" aria-label="小组、轮次和版本"></span></footer></article>`,

  `<article id="card8" data-title="测试问题清单"><header>${CARD_BRAND_HTML}<div><h1>测试问题清单</h1><p>Test Checklist</p></div></header><div class="rule"></div><main class="checklist"><label class="field context"><span>本轮唯一测试目标</span><div contenteditable="true" role="textbox" aria-label="本轮唯一测试目标" aria-multiline="true"></div></label><label class="field source"><span>使用的原型版本</span><div contenteditable="true" role="textbox" aria-label="使用的原型版本" aria-multiline="true"></div></label><label class="field tasks"><span>要请参与者做什么</span><div contenteditable="true" role="textbox" aria-label="要请参与者做什么" aria-multiline="true"></div></label><label class="field questions"><span>要问的问题</span><div contenteditable="true" role="textbox" aria-label="要问的问题" aria-multiline="true"></div></label><label class="field observation"><span>现场观察重点</span><div contenteditable="true" role="textbox" aria-label="现场观察重点" aria-multiline="true"></div></label></main><footer><span>中国传媒大学 · 设计思维学院 · AIDT · 6-1 · Powered by WorkspaceX</span><span contenteditable="true" aria-label="小组、轮次和版本"></span></footer></article>`,

  `<article id="card9" data-title="四格反馈表"><header>${CARD_BRAND_HTML}<div><h1>四格反馈表</h1><p>Feedback Capture Grid</p></div></header><div class="rule"></div><main class="feedback"><label class="field positive"><span>＋ 有效的地方</span><div contenteditable="true" role="textbox" aria-label="＋ 有效的地方" aria-multiline="true"></div></label><label class="field negative"><span>− 不顺的地方</span><div contenteditable="true" role="textbox" aria-label="− 不顺的地方" aria-multiline="true"></div></label><label class="field question"><span>？ 疑问</span><div contenteditable="true" role="textbox" aria-label="？ 疑问" aria-multiline="true"></div></label><label class="field new"><span>✦ 新点子</span><div contenteditable="true" role="textbox" aria-label="✦ 新点子" aria-multiline="true"></div></label></main><footer><span>中国传媒大学 · 设计思维学院 · AIDT · 6-2 · Powered by WorkspaceX</span><span contenteditable="true" aria-label="小组、轮次和版本"></span></footer></article>`,

  `<article id="card10" data-title="迭代记录卡"><header>${CARD_BRAND_HTML}<div><h1>迭代记录卡</h1><p>Iteration Record</p></div></header><div class="rule"></div><main class="iteration"><label class="field evidence"><span>测试发现与证据</span><div contenteditable="true" role="textbox" aria-label="测试发现与证据" aria-multiline="true"></div></label><label class="field now" style="grid-column: 1 / -1"><span>当前要改进的列表</span><div contenteditable="true" role="textbox" aria-label="当前要改进的列表" aria-multiline="true"></div></label></main><footer><span>中国传媒大学 · 设计思维学院 · AIDT · 6-3 · Powered by WorkspaceX</span><span contenteditable="true" aria-label="小组、轮次和版本"></span></footer></article>`,
];

export const TEMPLATE_CSS = `
*{box-sizing:border-box}
body{margin:0;background:#eeece9;color:#1b1d1f;font:15px/1.55 "PingFang SC",system-ui,sans-serif}
article{width:min(1080px,96vw);aspect-ratio:297/210;margin:20px auto;background:#fff;padding:3.6%;display:flex;flex-direction:column;gap:16px}
header{display:flex;align-items:center;justify-content:space-between;gap:22px}
.brand-pair{display:flex;align-items:center;gap:12px;flex:none}
.brand-logo{height:48px;width:auto;object-fit:contain;flex:none}
.brand-x{color:#9a958d;font-size:18px;font-weight:500}
.partner-wrap{display:flex;flex-direction:column;align-items:flex-start;gap:2px}
.partner-logo{height:24px;width:auto;object-fit:contain;display:block}
.partner-tag{font-size:10px;color:#7a756e;letter-spacing:.06em;line-height:1}
h1{font:700 clamp(22px,3.2vw,36px) "Songti SC","Noto Serif SC",serif;margin:0 0 2px;color:#191919}
header p{margin:0;color:#666;font-size:13px;letter-spacing:.04em}
.rule{height:3px;background:linear-gradient(90deg,#b83a3a 0%,#1f1f1f 65%,#d8d4cc 100%)}
main{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:12px;border:0;padding:0;min-height:0}
.field{border:1px solid #e4e0d8;border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:6px;background:#faf9f7;min-width:0}
.field span{color:#5a5550;font-weight:650;font-size:13px;letter-spacing:.02em}
.field div{flex:1;min-height:30px;white-space:pre-wrap;overflow-wrap:anywhere}
.field div:empty::before{content:"待补充…";color:#b5afa6;font-weight:400;font-style:normal;pointer-events:none}
.field div:focus{outline:2px solid #b83a3a;outline-offset:3px;border-radius:4px}
.hmw{display:flex;flex-direction:column;justify-content:space-evenly;border:1px solid #dcd7d0;border-radius:16px;padding:22px;background:#fff}
.sentence{display:flex;align-items:end;gap:12px}
.sentence strong{font:700 clamp(16px,2.2vw,26px) "Songti SC",serif;white-space:nowrap}
.sentence .field{flex:1;border:0;border-radius:0;border-bottom:1.5px solid #4e5a66;padding:4px;background:transparent}
.sentence .field div{min-height:24px}
footer{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#5a5550;border-top:1px solid #eceae4;padding-top:8px}
main.problem{grid-template-columns:repeat(3,1fr);grid-template-rows:2fr 1fr}
.problem .hero{background:#f3f5f8;border-top:4px solid #222629}
.problem .note:last-child{grid-column:span 2}
main.guide-columns{grid-template-columns:1fr 1fr;grid-template-rows:1fr}
.guide .field div{line-height:27px;background:repeating-linear-gradient(transparent 0 26px,#e0dcd4 26px 27px)}
main.discovery{grid-template-columns:2fr 3fr;grid-template-rows:2fr 1fr 1fr}
.discovery .photo{grid-row:1/4;border:1px dashed #98928d;background:#f4f2ed}
.discovery .quote{border-left:5px solid #b83a3a;background:#fdf3f3}
.discovery .quote div{font:700 22px "Songti SC",serif}
main.persona-wall{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:auto 1fr 1fr}
.identity-grid{grid-column:1/-1;display:grid;gap:8px;grid-template-columns:2fr 1fr 1fr 2fr 2fr repeat(4,1.25fr)}
.identity-grid .field{padding:8px}
.persona-wall section{display:flex;flex-direction:column;border:1px solid #d8d3ca;border-radius:10px;padding:10px;min-height:0;background:#fff}
.persona-wall h2{margin:0 0 8px;font-size:15px;color:#242220}
.notes-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:6px;flex:1}
.notes-grid div{background:#fff2b2;border-radius:6px;padding:6px;min-height:40px;font-size:12px;overflow-wrap:anywhere;box-shadow:0 1px 2px rgba(0,0,0,0.06);print-color-adjust:exact;-webkit-print-color-adjust:exact}
.notes-grid div:empty::before{content:"—";color:rgba(90,85,80,0.35);pointer-events:none}
.persona-wall section:nth-of-type(1) .notes-grid div{background:#fff2b2}
.persona-wall section:nth-of-type(2) .notes-grid div{background:#dff5ea}
.persona-wall section:nth-of-type(3) .notes-grid div{background:#e2f0fb}
.persona-wall section:nth-of-type(4) .notes-grid div{background:#fde6e6}
.persona-wall section:nth-of-type(5) .notes-grid div{background:#eee8fc}
.persona-wall section:nth-of-type(6) .notes-grid div{background:#f7ecdc}
main.idea{grid-template-columns:1fr 1fr 1fr;grid-template-rows:1fr 2fr 1fr}
.idea .sketch{grid-row:1/3;grid-column:1/3;border:1px dashed #98928d;background:#f4f2ed}
.idea .experiment{grid-column:2/4}
main.gallery{display:flex;flex-direction:column;gap:10px}
.gallery-purpose{font-size:18px;font-weight:650;min-height:1.4em}
.gallery-purpose[data-placeholder]:empty::before{content:attr(data-placeholder);color:#a39d94;font-weight:500;pointer-events:none}
.gallery-images{flex:1;display:flex;flex-direction:column;gap:8px;align-items:center}
main.checklist{grid-template-columns:2fr 3fr;grid-template-rows:auto 1fr 2fr 1fr}
.checklist .context{grid-column:1/-1;background:#eef3f7}
.checklist .questions{grid-column:2;grid-row:2/5}
main.feedback{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}
.feedback .field{border-top:4px solid #1f6b5c}
.feedback .negative{border-top-color:#b83a3a}
.feedback .question{border-top-color:#7450a6}
.feedback .new{border-top-color:#b07a28}
main.iteration{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1.6fr}
.iteration .evidence{grid-column:1/-1}
.iteration .now{background:#eef5ef;border-top:4px solid #2e6b52}
.clean-grid{width:min(100%,680px);aspect-ratio:1;display:grid;grid-template:repeat(3,minmax(0,1fr))/repeat(3,minmax(0,1fr));gap:5px;container-type:inline-size}
.clean-grid figure{position:relative;min-width:0;min-height:0;margin:0;overflow:hidden;border:1px solid #dce3e8;border-radius:6px;background:#1f2428}
.clean-grid .panel-image{height:100%;background-image:var(--board);background-size:300% 300%}
.clean-grid figcaption{position:absolute;inset:0 0 auto;padding:6px 6px 12px;background:linear-gradient(to bottom,rgba(0,0,0,0.72) 0%,rgba(0,0,0,0.35) 68%,transparent 100%);color:#fff;text-align:center;font:500 clamp(8px,1.9cqw,14px)/1.25 "PingFang SC",sans-serif;text-shadow:0 1px 3px rgba(0,0,0,0.85);print-color-adjust:exact;-webkit-print-color-adjust:exact}
.clean-grid figcaption b{display:block;font-weight:700}
.clean-grid figcaption span{display:block;font:inherit;opacity:.94}
@page{size:A4 landscape;margin:0}
@page persona-sheet{size:841mm 594mm;margin:0}
@media print{
  body{background:#fff}
  article{margin:0;width:297mm;height:208mm;aspect-ratio:auto;padding:12mm;break-inside:avoid;break-after:page;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  article:last-child{break-after:auto}
  .brand-pair{gap:3.5mm}
  .brand-logo{height:12.5mm}
  .brand-x{font-size:4.5mm}
  .partner-wrap{gap:0.6mm}
  .partner-logo{height:6.5mm}
  .partner-tag{font-size:2.4mm;letter-spacing:.05em}
  .field{border-color:#d4cfc6}
  .field div:empty::before,.notes-grid div:empty::before,.gallery-purpose[data-placeholder]:empty::before{content:""}
  #card4{page:persona-sheet;width:841mm;height:592mm;padding:28mm;gap:12mm;font-size:8mm}
  #card4 .brand-pair{gap:8mm}
  #card4 .brand-logo{height:24mm}
  #card4 .brand-x{font-size:9mm}
  #card4 .partner-wrap{gap:1.5mm}
  #card4 .partner-logo{height:13mm}
  #card4 .partner-tag{font-size:4.2mm;letter-spacing:.06em}
  #card4 h1{font-size:18mm}
  #card4 footer{font-size:5mm}
  .clean-grid{width:min(100%,135mm)}
}
`;

export function numberQuestions(text: string): string {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^\d+[.、．)）]\s*/, ''))
    .filter(Boolean)
    .map((line, i) => `${i + 1}. ${line}`)
    .join('\n');
}

function drawIdeaSketch(fields: Record<string, string>): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 620;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const wrap = (value: string, x: number, y: number, width: number, size: number, maxLines: number) => {
    ctx.font = `600 ${size}px "PingFang SC", system-ui, sans-serif`;
    const lines: string[] = [];
    let line = '';
    for (const ch of value) {
      if (ctx.measureText(line + ch).width > width) {
        lines.push(line);
        line = '';
      }
      line += ch;
    }
    if (line) lines.push(line);
    lines.slice(0, maxLines).forEach((l, i) => {
      const text = i === maxLines - 1 && lines.length > maxLines ? l.slice(0, -1) + '…' : l;
      ctx.fillText(text, x, y + i * (size + 10));
    });
  };

  ctx.fillStyle = '#f4f2ee';
  ctx.fillRect(0, 0, 1000, 620);
  ctx.fillStyle = '#b83a3a';
  wrap('AIDT · 点子概念草图', 42, 58, 910, 24, 1);
  ctx.fillStyle = '#191919';
  wrap(fields['一句话点子'] || '入选概念方案', 42, 118, 910, 38, 3);

  const usage = fields['使用过程'] || '';
  const actions = usage
    .split(/→|[，,、；;。]|然后|再(?=选|由|确|提)/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 3);
  const items = actions.length ? actions : [usage || '用户操作流程'];
  const boxW = (916 - (items.length - 1) * 34) / items.length;
  items.forEach((item, i) => {
    const x = 42 + i * (boxW + 34);
    ctx.fillStyle = i % 2 ? '#e6eef2' : '#e8f1ec';
    ctx.fillRect(x, 265, boxW, 200);
    ctx.fillStyle = '#b83a3a';
    wrap(String(i + 1).padStart(2, '0'), x + 18, 310, boxW - 36, 26, 1);
    ctx.fillStyle = '#1b1d1f';
    wrap(item, x + 18, 362, boxW - 36, 24, 3);
    if (i < items.length - 1) {
      ctx.fillStyle = '#666';
      wrap('→', x + boxW + 6, 378, 28, 24, 1);
    }
  });

  ctx.fillStyle = '#3a3d40';
  wrap('验证目标 · ' + (fields['最想验证什么'] || ''), 42, 535, 910, 24, 2);
  return canvas.toDataURL('image/png');
}

const ALIASES: Record<string, string> = {
  姓名: '画像名称',
  '用户描述 1': '目标用户',
  '痛点和挑战 1': '核心阻碍',
  '目标和需求 1': '核心需求',
  学生选出的一句原话: '一句原话',
  当时发生了什么: '当时情境',
  '具体场景 / 关键时刻': '具体场景',
  '目标用户 / 对象': '目标用户',
  '核心痛点 / 阻碍': '核心阻碍',
  '期望结果 / 创造价值': '期望结果',
  用户会怎样使用: '使用过程',
  本轮唯一测试目标: '测试目标',
  当前要改进的列表: '本轮改进',
  '＋ 有效的地方': '现场反馈',
  测试发现与证据: '现场反馈',
};

export function materializeCard(ws: Workshop, stepIndex: number, cardIndex: number): string {
  const st = ws.steps[stepIndex];
  const doc = new DOMParser().parseFromString(CARD_TEMPLATES[cardIndex], 'text/html');
  const footerMeta = doc.querySelector('footer span:last-child');
  if (footerMeta) {
    const team = ws.teamName?.trim();
    const members = ws.members?.trim();
    footerMeta.textContent = `${team ? team + ' · ' : ''}${ws.title}${members ? ' · ' + members : ''}`;
  }

  // Standard field filling
  doc.querySelectorAll('[role=textbox]').forEach((el) => {
    const label = el.getAttribute('aria-label') || '';
    const mapped = ALIASES[label] || label;
    if (st.fields[mapped] && st.fields[mapped].trim()) {
      el.textContent = st.fields[mapped];
    }
    if (cardIndex === 1) {
      el.textContent = numberQuestions(el.textContent || '');
    }
  });

  // Card 1-1: Highlight chosen proposition
  if (cardIndex === 0 && (st.chosen || st.fields['本轮命题'])) {
    const p = doc.createElement('p');
    p.style.cssText = 'margin:0;font-weight:700;font-size:17px;color:#191919';
    p.textContent = '本轮选定命题：' + (st.chosen || st.fields['本轮命题']);
    doc.querySelector('.rule')?.after(p);
  }

  // Card 2-2: Discovery photo or sample
  if (cardIndex === 2) {
    const slot = doc.querySelector('.photo [role=textbox]');
    if (slot) {
      const img = doc.createElement('img');
      img.src = st.discoveryPhoto || '/assets/samples/discovery.jpg';
      img.alt = st.discoveryPhoto ? '访谈现场照片' : '访谈情境示意图';
      img.style.cssText = 'display:block;width:100%;height:210px;object-fit:cover;border-radius:6px;margin-bottom:6px';
      const cap = doc.createElement('small');
      cap.style.cssText = 'display:block;color:#555;font-size:12px';
      cap.textContent = `受访者角色 · ${st.fields['访谈对象'] || '受访用户'}${st.discoveryPhoto ? '（现场照片）' : '（情境示意）'}`;
      slot.replaceChildren(img, cap);
    }
  }

  // Card 3-1: Persona Wall with AI-populated 6x6 sticky notes
  if (cardIndex === 3) {
    if (st.personaChosen) {
      const cap = doc.createElement('p');
      cap.style.cssText = 'margin:0;font-weight:600;color:#b83a3a;font-size:14px';
      cap.textContent = '画像侧重点 · ' + st.personaChosen;
      doc.querySelector('.rule')?.after(cap);
    }
    const details = st.personaDetails;
    if (details) {
      for (const k of ['职位', '行业', '区域']) {
        const el = doc.querySelector(`[aria-label="${k}"]`);
        if (el && typeof details[k] === 'string') el.textContent = details[k] as string;
      }
      const sections = ['用户描述', '目标和需求', '行为与偏好', '痛点和挑战', '动机', '影响因素'];
      for (const sec of sections) {
        const arr = details[sec];
        if (Array.isArray(arr)) {
          arr.slice(0, 6).forEach((text, i) => {
            const el = doc.querySelector(`[aria-label="${sec} ${i + 1}"]`);
            if (el) el.textContent = text;
          });
        }
      }
    }
  }

  // Card 3-2: HMW Card
  if (cardIndex === 4 && st.hmwChoice) {
    const q = doc.createElement('p');
    q.style.cssText = 'margin:0;font-weight:700;font-size:16px;color:#b83a3a';
    q.textContent = '本轮确认 HMW：' + st.hmwChoice;
    doc.querySelector('.rule')?.after(q);
  }

  // Card 4-1: Idea Concept Card + auto-drawn sketch
  if (cardIndex === 5) {
    const fitEl = doc.querySelector('[aria-label="如何回应本轮 HMW"]');
    if (fitEl && !fitEl.textContent?.trim()) {
      fitEl.textContent = ws.steps[2]?.hmwChoice
        ? `直接回应：${ws.steps[2].hmwChoice}`
        : '围绕本轮核心痛点提供可验证的新流程。';
    }
    const slot = doc.querySelector('.sketch [role=textbox]');
    if (slot) {
      const img = doc.createElement('img');
      img.src = drawIdeaSketch(st.fields);
      img.alt = '点子概念草图';
      img.style.cssText = 'display:block;width:100%;height:auto;border-radius:6px';
      slot.replaceChildren(img);
    }
  }

  // Card 5-1: Prototype Board
  if (cardIndex === 6) {
    const gallery = doc.querySelector('.gallery-images');
    if (gallery) {
      const desc = doc.createElement('p');
      desc.style.cssText = 'margin:0;font-size:14px;color:#444;align-self:flex-start';
      desc.textContent = st.fields['展示图说明'] || '';
      gallery.append(desc);

      const typeIdx = st.prototypeImage ?? 0;
      const sampleAssets = [
        '/assets/samples/proto-ui.jpg',
        '/assets/samples/proto-facility.jpg',
        '/assets/samples/proto-storyboard.jpg',
      ];
      if (typeIdx === 2) {
        const panels =
          st.storyboardPanels?.length === 9
            ? st.storyboardPanels
            : [
                { title: '01 · 场景开启', desc: '任务准备开始' },
                { title: '02 · 发现变化', desc: '关键条件收紧' },
                { title: '03 · 出现阻碍', desc: '原有方式受阻' },
                { title: '04 · 启用方案', desc: '打开协同工具' },
                { title: '05 · 核对重点', desc: '区分优先事项' },
                { title: '06 · 比对窗口', desc: '寻找可行调整' },
                { title: '07 · 双方确认', desc: '方案获得确认' },
                { title: '08 · 按计划执行', desc: '新排期顺利启动' },
                { title: '09 · 留痕复盘', desc: '完成记录交付' },
              ];
        const pos = [
          '0% 0%',
          '50% 0%',
          '100% 0%',
          '0% 50%',
          '50% 50%',
          '100% 50%',
          '0% 100%',
          '50% 100%',
          '100% 100%',
        ];
        const boardSrc = st.customPrototypeImage || sampleAssets[2];
        const grid = doc.createElement('div');
        grid.className = 'clean-grid';
        grid.setAttribute('style', `--board:url('${boardSrc}')`);
        panels.forEach((p, idx) => {
          const fig = doc.createElement('figure');
          fig.innerHTML = `<div class="panel-image" style="background-position:${pos[idx]}"></div><figcaption><b>${escapeHtml(p.title)}</b><span>${escapeHtml(p.desc)}</span></figcaption>`;
          grid.append(fig);
        });
        gallery.append(grid);
      } else {
        const img = doc.createElement('img');
        img.src = st.customPrototypeImage || sampleAssets[typeIdx] || sampleAssets[0];
        img.alt = ['UI 界面示意', '设施概念示意', '九宫格故事板'][typeIdx] || '原型展示图';
        img.style.cssText = 'display:block;width:100%;max-height:360px;object-fit:contain;border-radius:8px;border:1px solid #e2ded7';
        gallery.append(img);
      }
    }
  }

  // Card 6-1: Test Checklist
  if (cardIndex === 7) {
    const get = (label: string) => doc.querySelector(`[aria-label="${label}"]`);
    const protoNames = ['UI 界面示意', '设施概念示意', '九宫格故事板'];
    const pIdx = ws.steps[4]?.prototypeImage;
    const srcEl = get('使用的原型版本');
    if (srcEl) srcEl.textContent = pIdx !== null && pIdx !== undefined ? protoNames[pIdx] : '本轮已确认原型';
    const taskEl = get('要请参与者做什么');
    if (taskEl) taskEl.textContent = ws.steps[3]?.fields['使用过程'] || '请参与者按原型流程完成主要任务。';
    const qEl = get('要问的问题');
    if (qEl) qEl.textContent = '1. 刚才哪一步最难判断？\n2. 你依据什么决定下一步操作？\n3. 还有哪些信息你希望提前看到？';
    const obsEl = get('现场观察重点');
    if (obsEl) obsEl.textContent = st.fields['测试目标'] || '';
  }

  // Card 6-2: Feedback Grid
  if (cardIndex === 8 && st.feedbackGrid) {
    const map: Record<string, string> = {
      '＋ 有效的地方': st.feedbackGrid.positive,
      '− 不顺的地方': st.feedbackGrid.negative,
      '？ 疑问': st.feedbackGrid.question,
      '✦ 新点子': st.feedbackGrid.newIdea,
    };
    for (const [label, val] of Object.entries(map)) {
      const el = doc.querySelector(`[aria-label="${label}"]`);
      if (el) el.textContent = val;
    }
  }

  return doc.querySelector('article')?.outerHTML || CARD_TEMPLATES[cardIndex];
}

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
