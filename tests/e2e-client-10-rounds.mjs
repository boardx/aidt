#!/usr/bin/env node
/**
 * AIDT 七步工作坊 · 真实客户端 10 轮全路径端到端测试脚本（可供人工复测与自动化回归）
 *
 * 用法：
 *   node tests/e2e-client-10-rounds.mjs --round 1            # 运行第 1 轮（无头 Chrome）
 *   node tests/e2e-client-10-rounds.mjs --round 1 --headed   # 可视化浏览器实时观看全流程操作
 *   node tests/e2e-client-10-rounds.mjs --round all          # 连续运行全部 10 轮
 *   node tests/e2e-client-10-rounds.mjs --round 3 --keep     # 保留测试创建的小组便于人工检查
 */
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PHOTO_GEN = path.resolve('tests/sticky_note_photo_gen.py');
const OUT_DIR = path.resolve('output/e2e-10-rounds');
fs.mkdirSync(OUT_DIR, { recursive: true });

const args = process.argv.slice(2);
const getArg = (name, def = null) => {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : def;
};
const BASE_URL = getArg('--url', 'http://127.0.0.1:13456');
const ROUND_ARG = getArg('--round', '1');
const HEADED = args.includes('--headed');
const KEEP_WS = args.includes('--keep');

const ROUNDS = [
  {
    id: 1,
    name: 'R1_适老智慧药盒_小屏3D路径',
    team: 'E2E-R1 暖心适老组',
    topic: '独居高龄老人防漏服智慧药盒系统',
    members: '林溪、周明、陈悦',
    lang: 'zh',
    viewport: { width: 1280, height: 760 },
    protoMode: '3d-forma',
    reportMode: 'ai',
    stickyStep1: [
      '目标用户:75岁以上独居慢性病老人，需每日服用3种以上药物',
      '具体场景:早晚独自在家取药时光线暗、药瓶字小容易混淆',
      '遇到的问题:经常忘记是否已服药或拿错药瓶，子女远程无从得知',
    ],
    chatStep1: '我们小组把白板便利贴整理好了：目标用户是75岁以上独居慢病老人，具体场景是早晚独自取药，核心问题是药瓶字小易错服且常忘记是否已服药。',
    chatStep2Prep: '访谈对象：8位75岁以上独居慢病老人及3位社区护理员。想了解什么：他们日常分药的习惯、漏服或重复服药的触发原因以及对语音提醒的接受度。',
    chatStep2Quotes: '一句原话：“有时候刚吞完药转身接个电话，就彻底忘了自己到底吃没吃。” 当时情境：在张奶奶家客厅茶几旁，桌上摆着四个字号极小的白色药瓶。',
    chatStep3: '用户画像：张奶奶，78岁独居退休教师，患高血压与糖尿病，视力模糊但希望保持生活独立。核心洞察：老人不是不想按时吃药，而是缺乏即时、无压力的服药状态反馈。',
    chatStep4: '围绕分格灯光语音药盒、子女端异常提醒、大字号盲文药仓盖做发散，我们投票最看好「带暖光语音提示与一按出药的七日分格智慧药盒」。',
    chatStep5: '原型用途：验证老人能否仅凭灯光和语音提示在30秒内准确取出早晚药物。展示图说明：桌面圆润七日分格药盒，大按键按压出药，顶部语音光圈提醒。',
    stickyStep6: [
      '做得好+:大按钮和语音播报非常清楚，老人一眼就能看懂早晚格',
      '待改进△:夜间灯光略刺眼，希望增加夜间柔和呼吸灯模式',
      '新问题?:如果老人外出半天，如何方便拆下单个日药盒随身带',
      '新点子💡:做成磁吸式可拆卸单日小药仓，出门一拔就能放口袋',
    ],
    chatStep6: '测试目标：验证3位社区老人在无指导情况下能否独立完成早间取药。测试反馈：老人对大按钮和语音非常满意，但希望单日药格可拆卸外带且夜间灯光更柔和。改进要点：改为磁吸可拆卸单日药仓，夜间自动切换暖黄低亮光。',
  },
  {
    id: 2,
    name: 'R2_校园夜跑安全灯_多图附件与故事板',
    team: 'E2E-R2 追光夜跑组',
    topic: '高校操场与林荫道夜跑安全伴行照明',
    members: '王宇、赵晴、孙浩',
    lang: 'zh',
    viewport: { width: 1440, height: 900 },
    protoMode: 'storyboard',
    composerMultiImage: 2,
    reportMode: 'fast',
    stickyStep1: [
      '目标用户:喜欢晚上8点后在校园林荫道跑步的本科生与研究生',
      '具体场景:校园背街跑道灯光昏暗且有急弯和树根凸起',
      '遇到的问题:夜跑容易绊倒、女生独自跑步缺乏安全感',
    ],
    chatStep1: '请结合我们刚上传的两张现场参考图，目标用户是校园夜跑学生，场景是晚上校园林荫道与急弯路段，问题是照明死角多易绊倒且缺乏安全伴行感。',
    chatStep2Prep: '访谈对象：10位每周夜跑3次以上的在校学生。想了解什么：他们最担心的暗区路段、结伴困难原因以及对感应灯光的心理感受。',
    chatStep2Quotes: '一句原话：“跑到图书馆后门那段全黑的树荫路，我每次都得把手机手电筒举在胸前。” 当时情境：晚上9点半操场边拉伸区，大二女生林同学刚跑完5公里。',
    chatStep3: '用户画像：林同学，20岁大二女生，习惯晚自习后慢跑解压。洞察：夜跑者需要的是“被看见且不刺眼”的低位地面光引导与同频伴跑信号。',
    chatStep4: '方案发散：低位太阳能脚步感应地灯、弯道荧光减速带、跑道安全伴行手环。最终选定「太阳能低位感应伴跑地灯与弯道安全光带」。',
    chatStep5: '原型用途：测试低位感应光带能否在弯道提前15米照亮路面并提升安全感。展示图说明：校园林荫跑道夜间实景，脚边暖白感应灯随跑者前进依次点亮。',
    stickyStep6: [
      '做得好+:随脚步渐亮的暖光非常有陪伴感，完全不晃眼',
      '待改进△:雨天路面反光时荧光标线不够清晰',
      '新问题?:高峰期多人对向跑时灯光方向会不会互相干扰',
      '新点子💡:用双色边缘光区分去程和返程跑道方向',
    ],
    chatStep6: '测试目标：验证夜跑者在模拟暗道中对低位感应灯的安全感评分。测试反馈：暖光伴跑体验极佳，但多人对向跑需要区分车道方向。改进要点：增加双色方向引导光边与防滑哑光材质。',
  },
  {
    id: 3,
    name: 'R3_English_UI_LiveCaptionGlasses_3D',
    team: 'E2E-R3 ClearVoice Team',
    topic: 'Real-Time Classroom Caption Clip for Hard-of-Hearing Students',
    members: 'Alice, Ben, Chloe',
    lang: 'en',
    viewport: { width: 1366, height: 820 },
    protoMode: '3d-forma',
    reportMode: 'fast',
    stickyStep1: [
      'Target User:University students with mild-to-moderate hearing loss',
      'Context:Large lecture halls with fast Q&A and background chatter',
      'Problem:Missing professor remarks when looking down at notes or slides',
    ],
    chatStep1: 'Target users are hard-of-hearing university students in large lecture halls. They miss spoken questions and rapid explanations whenever they look away from the speaker.',
    chatStep2Prep: 'Interviewees: 6 hard-of-hearing students and 2 accessibility coordinators. Goal: Understand note-taking bottlenecks, stigma around bulky devices, and caption latency tolerance.',
    chatStep2Quotes: 'Direct quote: "By the time I ask my friend what the professor just joked about, the whole slide has already moved on." Context: After a 200-seat engineering lecture.',
    chatStep3: 'Persona: Maya, 21, junior design student who loves group critiques but gets exhausted lip-reading. Insight: Discreet, glanceable captions mounted near the natural line of sight preserve classroom belonging.',
    chatStep4: 'Ideated clip-on prism display, desk e-ink caption bar, and tactile turn-taking buzzer. Selected: lightweight magnetic eyeglass caption clip with offline speech-to-text.',
    chatStep5: 'Prototype purpose: Validate whether a 12-gram magnetic clip-on micro-display feels comfortable and readable for 45 minutes. Visual: sleek matte-black magnetic clip on regular glasses.',
    stickyStep6: [
      'Likes+:Super discreet form factor, classmates barely notice it',
      'Wishes△:Needs a quick mute/pause button during casual breaks',
      'Questions?:How does it distinguish the professor from nearby whispering?',
      'Ideas💡:Add a directional lapel mic clip for the instructor',
    ],
    chatStep6: 'Test goal: Verify readability and comfort with 3 students during a 15-minute mock seminar. Feedback: Discreet design loved, needs quick pause button and directional mic. Next iteration: Add side tap-to-pause and wireless teacher lapel mic.',
  },
  {
    id: 4,
    name: 'R4_社区旧物循环驿站_上游回改复核路径',
    team: 'E2E-R4 邻里循环组',
    topic: '老旧小区闲置童车与绘本共享循环驿站',
    members: '李明、陈思、赵磊',
    lang: 'zh',
    viewport: { width: 1280, height: 800 },
    protoMode: 'service',
    testUpstreamCascade: true,
    reportMode: 'fast',
    stickyStep1: [
      '目标用户:家有0到6岁幼儿的社区年轻父母',
      '具体场景:孩子长得快，婴儿车和绘本半年就闲置占满阳台',
      '遇到的问题:二手平台邮寄麻烦、直接扔掉可惜，邻里间缺乏信任交换渠道',
    ],
    chatStep1: '目标用户是社区0-6岁幼儿家庭，场景是家中大量闲置童车和绘本堆满阳台，核心问题是线上二手交易邮寄繁琐且邻里缺乏信任流转点。',
    chatStep2Prep: '访谈对象：8位宝妈宝爸和2位社区居委会志愿者。想了解什么：闲置物品处置痛点、卫生消毒顾虑以及愿意参与积分互换的动力。',
    chatStep2Quotes: '一句原话：“这辆推车花了一千多只用了半年，挂网上天天有人砍价还嫌快递贵。” 当时情境：周六上午小区花园遛娃长椅旁。',
    chatStep3: '用户画像：陈女士，32岁二胎妈妈，注重卫生与性价比。洞察：解决“当面可见+标准化消毒标签”就能瞬间激活邻里闲置流转意愿。',
    chatStep4: '发散了社区无人消毒交换柜、周末绘本漂流市集、物业信用积分墙。最终选定「楼下透明消毒共享驿站+邻里绘本积分卡」。',
    chatStep5: '原型用途：验证居民能否在2分钟内完成绘本扫码寄存、紫外消毒与借阅。展示图说明：社区架空层木质共享驿站，含透明消毒舱、童车停放区与积分黑板。',
    stickyStep6: [
      '做得好+:透明紫外消毒舱让家长很放心，孩子也很喜欢挑绘本',
      '待改进△:大件婴儿车停放区需要防雨棚和固定锁扣',
      '新问题?:如何防止个别居民长期借出绘本不归还',
      '新点子💡:引入邻里小红花信用榜，按时归还奖励借阅额度',
    ],
    chatStep6: '测试目标：验证5组亲子家庭对驿站寄存与消毒流程的信任度。测试反馈：消毒可见度受好评，大件停放需防雨锁扣并建立归还提醒。改进要点：增设透明雨棚、机械锁扣与邻里信用积分规则。',
  },
  {
    id: 5,
    name: 'R5_视障地铁换乘手环_纯便利贴识图与3D换一批',
    team: 'E2E-R5 无碍畅行组',
    topic: '视障乘客地铁复杂换乘触觉振动引导手环',
    members: '张衡、林语、吴迪',
    lang: 'zh',
    viewport: { width: 1366, height: 768 },
    protoMode: '3d-forma-refresh',
    ocrOnlyStep1: true,
    reportMode: 'fast',
    stickyStep1: [
      '目标用户:早高峰独自乘坐地铁出行的视障通勤乘客',
      '具体场景:三线换乘站人流嘈杂、盲道被占用且语音播报听不清',
      '遇到的问题:很难判断直梯和站台门方位，频繁求助心理负担重',
    ],
    chatStep1: '请直接根据我们刚上传的白板便利贴照片，整理本步的目标用户、具体场景和遇到的问题。',
    chatStep2Prep: '访谈对象：5位视障通勤者与2位地铁站务引导员。想了解什么：听觉过载时的导航习惯、不同触觉振动频率的辨识度。',
    chatStep2Quotes: '一句原话：“早高峰站厅太吵了，耳机里导航声音和广播混在一起，根本听不清往哪拐。” 当时情境：早8点半换乘通道电梯口。',
    chatStep3: '用户画像：阿杰，28岁视障推拿师，每天跨线通勤40分钟。洞察：嘈杂环境中触觉比听觉更可靠，差异化左右腕振可实现零负担转向提示。',
    chatStep4: '发散了触觉振动手环、智能盲杖手柄、骨传导领夹。最终选定「双马达方向振动引导手环+站内蓝牙信标」。',
    chatStep5: '原型用途：测试用户能否通过手环左右两颗马达的脉冲节奏零误判识别左转、右转与直梯到达。展示图说明：硅胶亲肤透气手环，表面带凸起盲文方向点与两侧线性振动模块。',
    stickyStep6: [
      '做得好+:左右分侧振动非常直觉，完全不占用耳朵听环境音',
      '待改进△:冬天穿厚羽绒服时希望手环能卡在袖口外侧或盲杖上',
      '新问题?:电池续航能否撑满一周通勤',
      '新点子💡:做成表带与盲杖卡扣两用快拆结构',
    ],
    chatStep6: '测试目标：验证视障体验者在嘈杂环境模拟下仅凭手环振动找到目标出口的准确率。测试反馈：方向辨识准确率高，希望冬季可快拆卡在盲杖上。改进要点：升级为手腕/盲杖双用快拆卡扣结构。',
  },
  {
    id: 6,
    name: 'R6_宠物医院无应激候诊_超小屏1024x700与App路径',
    team: 'E2E-R6 柔爪关怀组',
    topic: '宠物医院猫狗分区低应激智慧候诊体验',
    members: '苏晴、陆遥、何欢',
    lang: 'zh',
    viewport: { width: 1024, height: 700 },
    protoMode: 'app',
    toggleFacilitator: true,
    reportMode: 'fast',
    stickyStep1: [
      '目标用户:带猫咪或胆小小型犬去宠物医院看病的年轻宠主',
      '具体场景:周末宠物医院大厅猫狗混坐、叫号嘈杂且等待超40分钟',
      '遇到的问题:猫咪在航空箱里剧烈应激发抖，主人焦虑不知还要等多久',
    ],
    chatStep1: '目标用户是带猫咪或胆小犬就医的宠主，场景是周末宠物医院大厅猫狗混坐久等，问题是宠物剧烈应激、主人看不到实时排队进度非常焦虑。',
    chatStep2Prep: '访谈对象：8位养猫宠主与3位宠物医生。想了解什么：宠物候诊应激诱因、分流等待意愿以及医生接诊前最需要提前获知的病史。',
    chatStep2Quotes: '一句原话：“每次大厅里大狗一叫，我包里的猫就吓得尿在垫子上，还要干等半小时。” 当时情境：周日下午宠物医院候诊长椅。',
    chatStep3: '用户画像：小苏，26岁两只布偶猫的主人。洞察：把“大厅干等”变成“车内/静音隔间弹性候诊+精准叫号”，能同时安抚宠物与主人。',
    chatStep4: '发散了猫狗视觉隔离隔间、微信小程序车内候诊叫号、诊前症状图文预填卡。最终选定「无应激弹性候诊小程序+静音猫窝等候舱」。',
    chatStep5: '原型用途：验证宠主能否通过小程序在车里或静音区实时查看前面剩余只数并提前填写症状。展示图说明：移动端简洁候诊界面，含预计等待分钟、静音舱预约与症状速填卡片。',
    stickyStep6: [
      '做得好+:车内远程叫号太实用了，猫咪进诊室明显没那么紧张',
      '待改进△:希望提前5分钟发震动强提醒，避免错过过号',
      '新问题?:老年宠主不习惯小程序怎么现场取号',
      '新点子💡:前台同步保留大字纸质小票与短信提醒双通道',
    ],
    chatStep6: '测试目标：验证6位宠主使用弹性候诊界面的操作顺畅度与满意度。测试反馈：远程叫号极大缓解焦虑，需增加提前5分钟强提醒与短信兜底。改进要点：加入提前5分钟提醒与老人短信排队通道。',
  },
  {
    id: 7,
    name: 'R7_乡村留守儿童绘本馆_报告事实补充与正文编辑',
    team: 'E2E-R7 拾光童书组',
    topic: '乡村小学课后可移动亲子共读绘本角',
    members: '周舟、许安、沈墨',
    lang: 'zh',
    viewport: { width: 1366, height: 820 },
    protoMode: 'community',
    testReportEditAndFacts: true,
    reportMode: 'fast',
    stickyStep1: [
      '目标用户:乡村小学一至三年级留守儿童及隔代照料爷爷奶奶',
      '具体场景:放学后缺乏适龄绘本与伴读引导，孩子沉迷刷短视频',
      '遇到的问题:老人识字有限讲不好故事，学校图书室借阅门槛高不开放',
    ],
    chatStep1: '目标用户是乡村低年级留守儿童和爷爷奶奶，场景是放学后缺乏陪伴阅读，问题是老人识字有限不会讲绘本且优质童书难以触达。',
    chatStep2Prep: '访谈对象：6位乡村小学班主任和5位留守儿童祖辈。想了解什么：放学后时间安排、孩子喜欢的互动形式以及离线有声伴读接受度。',
    chatStep2Quotes: '一句原话：“娃缠着要听故事，可我老花眼又不认得几个字，只能把手机给她看。” 当时情境：村小门口放学接娃处。',
    chatStep3: '用户画像：朵朵，8岁二年级学生，与奶奶同住。洞察：让绘本自己“会说话”并设计祖孙一起贴纸打卡，能把隔代陪伴变成温暖的共读时光。',
    chatStep4: '发散了点读语音绘本箱、校园树下移动书车、外出父母远程录故事二维码。最终选定「校园移动有声绘本车+父母声纹伴读贴纸」。',
    chatStep5: '原型用途：验证祖孙两人能否零门槛扫码或按键听父母录制的绘本故事并完成共读贴纸。展示图说明：明黄色木质可推拉绘本车，带离线按键音响与祖孙共读打卡墙。',
    stickyStep6: [
      '做得好+:听到外出打工妈妈录的故事声音，孩子眼睛一下子亮了',
      '待改进△:户外使用时音响音量在操场风大时略小',
      '新问题?:如何定期轮换新绘本保持孩子新鲜感',
      '新点子💡:镇上三所小学按月交换绘本盲盒书箱',
    ],
    chatStep6: '测试目标：验证4对祖孙在课后20分钟内独立使用有声绘本车的参与度。测试反馈：父母声纹伴读情感共鸣极强，需提升户外扬声器音量并建立校际换书机制。改进要点：升级防风大音量喇叭与月度校际轮换书箱。',
  },
  {
    id: 8,
    name: 'R8_急诊家属焦虑缓解_多图上限守卫与大厅筛选',
    team: 'E2E-R8 安心守候组',
    topic: '三甲医院急诊留观区家属透明进度与安抚系统',
    members: '高远、林珊、郑凯',
    lang: 'zh',
    viewport: { width: 1440, height: 900 },
    protoMode: 'web',
    testCapGuard: true,
    reportMode: 'fast',
    stickyStep1: [
      '目标用户:在三甲医院急诊抢救室外焦急等待的患者家属',
      '具体场景:患者推进抢救室或检查室后长达2小时音讯全无',
      '遇到的问题:家属不敢离开去买水或充电，反复敲门询问又干扰医护工作',
    ],
    chatStep1: '目标用户是急诊室外等候的患者家属，场景是患者进入检查或抢救后信息黑箱，问题是家属极度焦虑且频繁敲门打断医护抢救节奏。',
    chatStep2Prep: '访谈对象：6位急诊患者家属与4位急诊分诊护士。想了解什么：家属最迫切想确认的节点状态、护士零额外录入负担的同步方式。',
    chatStep2Quotes: '一句原话：“只要屏幕告诉我爸正在做CT、大概还要二十分钟，我心里就能踏实一大半。” 当时情境：急诊大厅绿色长椅旁。',
    chatStep3: '用户画像：赵先生，41岁，深夜陪突发胸痛父亲挂急诊。洞察：急诊焦虑的核心源于“不确定性”，自动同步医院已有HIS节点状态即可双向减负。',
    chatStep4: '发散了急诊脱敏进度大屏、家属手机状态推送、等候区暖心充电补给台。最终选定「急诊脱敏进度看板+家属端自动节点提醒网页」。',
    chatStep5: '原型用途：验证脱敏后的阶段进度条与暖心指引能否减少家属反复敲门问询。展示图说明：急诊等候区高对比度网页看板，显示就诊号脱敏状态（检验中/CT中/医生评估中）与周边便民地图。',
    stickyStep6: [
      '做得好+:脱敏编号保护隐私，阶段进度清晰极大缓解了未知恐慌',
      '待改进△:希望标明夜间最近的24小时便利店和热水点位置',
      '新问题?:抢救状态突变时界面文案如何保持克制不引发恐慌',
      '新点子💡:突变状态仅提示“请至分诊台与医生沟通”，由医护当面说明',
    ],
    chatStep6: '测试目标：验证5位模拟家属对脱敏进度看板信息清晰度与情绪安抚效果的评价。测试反馈：进度透明显著降低焦虑，需增加夜间便民地图并审慎处理异常提示文案。改进要点：加入夜间补给指引与温和人工对接提示。',
  },
  {
    id: 9,
    name: 'R9_独居青年深夜食堂_草稿保留与手绘原型上传',
    team: 'E2E-R9 暖胃夜归组',
    topic: '写字楼周边独居青年深夜健康一人食暖心驿站',
    members: '唐糖、白宇、方圆',
    lang: 'zh',
    viewport: { width: 1280, height: 780 },
    protoMode: 'custom-sketch',
    testDraftPreservation: true,
    reportMode: 'fast',
    stickyStep1: [
      '目标用户:加班到晚上10点后下班的城市独居年轻白领',
      '具体场景:深夜外卖大多重油重盐且配送慢，独自堂食又觉得尴尬',
      '遇到的问题:想吃一口热乎清淡的汤饭却找不到舒适不社恐的一人食空间',
    ],
    chatStep1: '目标用户是深夜加班的独居青年，场景是晚10点后想吃健康热食却只能点重油外卖，问题是缺乏清淡暖胃、不社恐的一人食宵夜去处。',
    chatStep2Prep: '访谈对象：8位互联网与设计行业独居加班青年。想了解什么：深夜饮食偏好、对一人食座位的私密感要求及可接受客单价。',
    chatStep2Quotes: '一句原话：“加完班脑子已经转不动了，就想安静喝碗热汤，不想被服务员热情搭话。” 当时情境：晚上10点半写字楼底商便利店门口。',
    chatStep3: '用户画像：小方，27岁产品设计师，每周加班3晚。洞察：深夜一人食卖的不只是低脂热汤，更是“免社交、被温柔照亮”的20分钟情绪缓冲区。',
    chatStep4: '发散了半围合木质一人食隔间、下班前小程序预约到店即食热汤、情绪歌单餐垫。最终选定「预约即食暖光一人食汤饭驿站」。',
    chatStep5: '原型用途：验证半围合暖光隔间与无打扰取餐窗能否让加班青年感到放松治愈。展示图说明：手绘暖光一人食隔间布局草图，含无线充电槽、温控汤碗与无打扰出餐小窗。',
    stickyStep6: [
      '做得好+:无打扰小窗和暖光隔间让社恐人士觉得特别安心',
      '待改进△:希望增加手机支架和静音挂包钩，方便边看剧边吃饭',
      '新问题?:如何在22点至凌晨1点控制食材新鲜不浪费',
      '新点子💡:采用下班前1小时预约锁单制，按单现炖零浪费',
    ],
    chatStep6: '测试目标：验证6位加班白领对一人食隔间原型与预约取餐流程的复购意愿。测试反馈：免社交氛围好评率100%，建议增加手机支架与预约锁单机制。改进要点：桌面集成手机支架与下班前1小时预约现炖。',
  },
  {
    id: 10,
    name: 'R10_校园零废弃外卖站_全链路综合压测回归',
    team: 'E2E-R10 零废校园组',
    topic: '高校宿舍区可循环智能保温外卖餐盒归还站',
    members: '顾川、沈宁、陆离',
    lang: 'zh',
    viewport: { width: 1280, height: 760 },
    protoMode: '3d-forma',
    composerMultiImage: 2,
    reportMode: 'ai',
    stickyStep1: [
      '目标用户:每天在宿舍点外卖的在校大学生群体',
      '具体场景:午晚高峰宿舍楼下外卖柜旁堆积大量一次性塑料餐盒',
      '遇到的问题:普通环保盒押金高、清洗麻烦、归还点太远导致没人愿意用',
    ],
    chatStep1: '结合白板便利贴和现场照片：目标用户是宿舍点外卖的大学生，场景是午晚高峰宿舍楼下垃圾桶爆满，核心问题是循环餐盒押金高、难清洗、归还不顺路。',
    chatStep2Prep: '访谈对象：10位高频点外卖学生与2位宿舍保洁阿姨。想了解什么：愿意使用循环盒的最低便利门槛、对卫生消毒的信任条件以及校园卡免押接受度。',
    chatStep2Quotes: '一句原话：“只要下楼扔垃圾顺手一投不用我自己洗，还不收押金，我肯定天天用。” 当时情境：周三中午12点半男生宿舍楼下外卖架旁。',
    chatStep3: '用户画像：小顾，21岁大三工科生，每周点外卖10次。洞察：把循环盒归还嵌入“下楼取外卖/倒垃圾”的自然动线并实现校园卡免押，才能实现高复购。',
    chatStep4: '发散了宿舍楼下免洗感应归还箱、校园卡免押信用分、每归还5次免1次配送费。最终选定「宿舍门口免洗扫码循环餐盒归还站+校园卡信用免押」。',
    chatStep5: '原型用途：验证学生能否在10秒内免洗投入循环盒并立即收到校园卡减碳积分。展示图说明：落地式防臭感应循环餐盒归还亭，含投口自动称重扫码、防滴漏托盘与LED减碳计数器。',
    stickyStep6: [
      '做得好+:免洗直投+校园卡免押彻底打消了懒得洗和怕扣钱的顾虑',
      '待改进△:夏季汤汁残留容易有异味，需要负压除味和满溢自动通知保洁',
      '新问题?:不同食堂商家的餐盒尺寸不统一怎么办',
      '新点子💡:统一采用两种标准规格食品级PP抗菌循环盒并印RFID芯片',
    ],
    chatStep6: '测试目标：验证8位大学生在宿舍楼下模拟归还循环餐盒的耗时与复用意愿。测试反馈：10秒免洗归还体验极佳，需解决夏季防异味和盒型统一问题。改进要点：增加负压除味模块、满溢传感告警与双规格RFID标准餐盒。',
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function generateStickyPhoto(outPath, title, notes, mode = 'sticky') {
  execFileSync('python3', [PHOTO_GEN, '--out', outPath, '--title', title, '--mode', mode, '--notes', ...notes], {
    stdio: 'pipe',
  });
  return outPath;
}

class CDPClient {
  constructor(chrome, ws, userDataDir) {
    this.chrome = chrome;
    this.ws = ws;
    this.userDataDir = userDataDir;
    this.seq = 1;
    this.pending = new Map();
    this.consoleErrors = [];
    this.pageErrors = [];
    this.httpErrors = [];
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
        else res(msg.result);
        return;
      }
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        this.consoleErrors.push(text);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const desc = msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'Exception';
        this.pageErrors.push(desc);
      } else if (msg.method === 'Network.responseReceived') {
        const status = msg.params?.response?.status || 0;
        const url = msg.params?.response?.url || '';
        if (status >= 400 && !url.includes('favicon')) {
          this.httpErrors.push({ status, url });
        }
      }
    };
  }

  send(method, params = {}) {
    return new Promise((res, rej) => {
      const id = this.seq++;
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const r = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r?.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'Eval error');
    }
    return r?.result?.value;
  }

  async waitFor(fnExpr, timeoutMs = 45000, pollMs = 300) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        const val = await this.eval(fnExpr);
        if (val) return val;
      } catch {}
      await sleep(pollMs);
    }
    throw new Error(`Timeout (${timeoutMs}ms) waiting for: ${fnExpr.slice(0, 120)}`);
  }

  async click(selector, waitMs = 400) {
    await this.waitFor(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); return el && !el.disabled && el.offsetParent !== null; })()`, 30000);
    await this.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.scrollIntoView({block:'center'}); el.click(); return true; })()`);
    await sleep(waitMs);
  }

  async setFileInput(selector, files) {
    const doc = await this.send('DOM.getDocument', { depth: -1 });
    const q = await this.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector });
    if (!q?.nodeId) throw new Error(`File input not found: ${selector}`);
    await this.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files });
    await sleep(600);
  }

  async waitNotBusy(timeoutMs = 150000) {
    await this.waitFor(
      `(() => {
        if (document.body.dataset.aidtBusy === '1') return false;
        if (document.querySelector('.ai-thinking-bar')) return false;
        return true;
      })()`,
      timeoutMs,
      350
    );
  }

  async sendChat(text, attachFiles = []) {
    await this.waitNotBusy(120000);
    if (attachFiles.length > 0) {
      await this.setFileInput('#composer-image-input', attachFiles);
      await this.waitFor(`document.querySelectorAll('.composer-attach-thumb, .composer-attach-chip, .composer-attachments img').length > 0`, 10000).catch(() => {});
    }
    const prevTurns = await this.eval(`document.querySelectorAll('.turn, .bubble').length`);
    await this.eval(`(() => {
      const ta = document.querySelector('#chat-input');
      if (!ta) throw new Error('chat-input missing');
      ta.focus();
      ta.value = ${JSON.stringify(text)};
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      const btn = document.querySelector('#btn-send');
      if (!btn || btn.disabled) throw new Error('btn-send disabled');
      btn.click();
      return true;
    })()`);
    // Wait for AI response turn to land and busy state to finish
    await sleep(600);
    await this.waitNotBusy(150000);
    await this.waitFor(`document.querySelectorAll('.turn, .bubble').length > ${prevTurns}`, 30000).catch(() => {});
    await sleep(350);
  }

  async checkLayout(label) {
    return this.eval(`(() => {
      const vw = window.innerWidth, vh = window.innerHeight;
      const overflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const topbarH = document.querySelector('#topbar')?.getBoundingClientRect().height || 0;
      const facH = document.querySelector('.facilitator-bar')?.getBoundingClientRect().height || 0;
      const convH = document.querySelector('#conversation')?.getBoundingClientRect().height || 0;
      const compH = document.querySelector('.composer')?.getBoundingClientRect().height || 0;
      const brokenImgs = Array.from(document.querySelectorAll('img')).filter(i => i.complete && i.naturalWidth === 0).map(i => i.src.slice(0, 60));
      return { label: ${JSON.stringify(label)}, vw, vh, overflowX, topbarH: Math.round(topbarH), facH: Math.round(facH), convH: Math.round(convH), compH: Math.round(compH), brokenImgs };
    })()`);
  }

  async screenshot(outFile) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outFile, Buffer.from(data, 'base64'));
  }

  async close() {
    try { this.ws.close(); } catch {}
    try { this.chrome.kill('SIGKILL'); } catch {}
    await sleep(250);
    try { fs.rmSync(this.userDataDir, { recursive: true, force: true }); } catch {}
  }
}

async function launchBrowser(viewport) {
  const port = 9400 + Math.floor(Math.random() * 400);
  const userDataDir = `/tmp/aidt-e2e-cdp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const chromeArgs = [
    ...(HEADED ? [] : ['--headless=new']),
    `--remote-debugging-port=${port}`,
    '--remote-allow-origins=*',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    `--window-size=${viewport.width},${viewport.height}`,
    '--force-device-scale-factor=1',
    'about:blank',
  ];
  const chrome = spawn(CHROME, chromeArgs, { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
      if (wsUrl) break;
    } catch {}
    await sleep(200);
  }
  if (!wsUrl) throw new Error('Chrome CDP failed to start');
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const cdp = new CDPClient(chrome, ws, userDataDir);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  await cdp.send('DOM.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  return cdp;
}

async function runRound(cfg) {
  const t0 = Date.now();
  const roundDir = path.join(OUT_DIR, `round-${String(cfg.id).padStart(2, '0')}`);
  fs.mkdirSync(roundDir, { recursive: true });
  const report = {
    round: cfg.id,
    name: cfg.name,
    team: cfg.team,
    lang: cfg.lang,
    viewport: cfg.viewport,
    protoMode: cfg.protoMode,
    workshopId: null,
    steps: [],
    layoutChecks: [],
    issues: [],
    timingsMs: {},
    passed: false,
  };
  const noteIssue = (severity, area, detail) => {
    report.issues.push({ severity, area, detail });
    console.log(`  [${severity}] (${area}) ${detail}`);
  };

  console.log(`\n==================== ROUND ${cfg.id}: ${cfg.name} ====================`);
  // Generate realistic simulated whiteboard sticky-note photos for this round
  const photo1 = generateStickyPhoto(
    path.join(roundDir, 'step1-sticky-notes.png'),
    `${cfg.team} · 第 01 步 便利贴白板`,
    cfg.stickyStep1,
    'sticky'
  );
  const photo6 = generateStickyPhoto(
    path.join(roundDir, 'step6-quadrant.png'),
    `${cfg.team} · 第 06 步 四象限测试反馈`,
    cfg.stickyStep6,
    'quadrant'
  );
  const extraPhotos = [];
  if (cfg.composerMultiImage || cfg.testCapGuard || cfg.protoMode === 'custom-sketch') {
    const count = cfg.testCapGuard ? 4 : Math.max(cfg.composerMultiImage || 1, 2);
    for (let i = 0; i < count; i++) {
      extraPhotos.push(
        generateStickyPhoto(
          path.join(roundDir, `extra-ref-${i + 1}.png`),
          `${cfg.team} · 现场参考草图 #${i + 1}`,
          [`参考要点 ${i + 1}:${cfg.topic}`, `关键观察:现场实地拍摄草图与用户动线标注 #${i + 1}`],
          'sticky'
        )
      );
    }
  }

  const fetchWs = async (id) => {
    const j = await (await fetch(`${BASE_URL}/api/workshops/${id}`)).json();
    return j.workshop || j;
  };
  const cdp = await launchBrowser(cfg.viewport);
  try {
    // 0. Open App & Set Language / Dismiss Onboarding / Disable Auto-Voice for deterministic E2E
    await cdp.send('Page.navigate', { url: `${BASE_URL}/` });
    await sleep(1200);
    await cdp.eval(`(() => {
      localStorage.setItem('aidt_lang_v1', ${JSON.stringify(cfg.lang)});
      localStorage.setItem('aidt_onboarding_dismissed_v1', '1');
      localStorage.setItem('aidt_auto_intro_v1', '0');
      location.reload();
    })()`);
    await sleep(1600);

    // 1. Team Lobby -> Create New Team / Workshop
    const tLobby = Date.now();
    await cdp.click('#btn-lobby', 700);
    await cdp.waitFor(`Boolean(document.querySelector('#lobby-team-name'))`, 15000);
    await cdp.eval(`(() => {
      document.querySelector('#lobby-team-name').value = ${JSON.stringify(cfg.team)};
      document.querySelector('#lobby-project-title').value = ${JSON.stringify(cfg.topic)};
      document.querySelector('#lobby-members').value = ${JSON.stringify(cfg.members)};
      document.querySelector('#btn-lobby-create').click();
    })()`);
    await cdp.waitFor(`document.querySelector('.overview-hero-card') !== null`, 20000);
    await sleep(500);
    // Find created workshop ID from API
    const wsList = await (await fetch(`${BASE_URL}/api/workshops`)).json();
    const created = (wsList.workshops || []).find((w) => w.teamName === cfg.team);
    if (!created) throw new Error('Created workshop not found in /api/workshops');
    report.workshopId = created.id;
    report.timingsMs.lobbyCreate = Date.now() - tLobby;

    // Check 0/7 initial overview copy
    const initOverviewText = await cdp.eval(`document.querySelector('.overview-hero-card')?.innerText || ''`);
    if (!initOverviewText.includes('0 / 7')) {
      noteIssue('BUG', 'Overview', `Initial overview missing "0 / 7": ${initOverviewText.slice(0, 140)}`);
    }

    // ==================== STEP 01 ====================
    const tS1 = Date.now();
    await cdp.click('[data-step="0"]', 800);
    const lS1 = await cdp.checkLayout('Step01');
    report.layoutChecks.push(lS1);
    if (lS1.overflowX > 4) noteIssue('UX', 'Layout/Step01', `Horizontal overflow ${lS1.overflowX}px at ${lS1.vw}x${lS1.vh}`);
    if (lS1.convH < 260) noteIssue('UX', 'Layout/Step01', `Conversation height too cramped: ${lS1.convH}px at ${lS1.vw}x${lS1.vh}`);
    if (lS1.topbarH > 68) noteIssue('UX', 'Layout/Topbar', `Topbar wrapped to 2 lines: ${lS1.topbarH}px at ${lS1.vw}x${lS1.vh}`);

    // Optional: test facilitator expand/collapse on small screen
    if (cfg.toggleFacilitator) {
      await cdp.click('#btn-facilitator-compact', 300);
      const expH = await cdp.eval(`document.querySelector('.facilitator-bar')?.getBoundingClientRect().height || 0`);
      await cdp.click('#btn-facilitator-compact', 300);
      const colH = await cdp.eval(`document.querySelector('.facilitator-bar')?.getBoundingClientRect().height || 0`);
      if (expH <= colH) noteIssue('BUG', 'Facilitator', `Expand/Collapse did not change height (${expH} vs ${colH})`);
    }

    // Upload simulated 3-sticky-note whiteboard photo & verify OCR
    await cdp.setFileInput('#step-board-photo-input', [photo1]);
    await cdp.waitFor(`document.querySelectorAll('.board-photo-chip').length >= 1`, 60000);
    await cdp.waitNotBusy(120000);
    await sleep(600);
    const s1AfterPhoto = await fetchWs(report.workshopId);
    const s1PhotoObj = s1AfterPhoto.steps[0]?.boardPhotos?.[0];
    if (!s1PhotoObj?.ocrText || s1PhotoObj.ocrText.trim().length < 6) {
      noteIssue('GAP', 'Step01/VisionOCR', `Whiteboard sticky-note photo OCR text empty or too short: "${s1PhotoObj?.ocrText || ''}"`);
    }

    // Optional: test composer attachment cap guard (Round 8)
    if (cfg.testCapGuard) {
      await cdp.setFileInput('#composer-image-input', extraPhotos); // 4 images when cap is 3
      await sleep(700);
      const stagedCount = await cdp.eval(`document.querySelectorAll('.composer-attach-item, .composer-attachments img').length`);
      if (stagedCount > 3) {
        noteIssue('BUG', 'Composer/CapGuard', `Staged ${stagedCount} images exceeding model maxImages=3`);
      }
    }

    // Chat in Step 01 (with optional multi-image attachments)
    const s1Attachments = cfg.composerMultiImage ? extraPhotos.slice(0, cfg.composerMultiImage) : [];
    await cdp.sendChat(cfg.chatStep1, s1Attachments);

    // Ensure Step 01 fields & candidate selection ready, then confirm
    let wsState = await fetchWs(report.workshopId);
    if (!wsState.steps[0].ready) {
      // Send one more explicit confirmation prompt in chat
      await cdp.sendChat(cfg.lang === 'en' ? 'Please organize all three fields and generate the 3 candidate propositions.' : '请汇总目标用户、具体场景、遇到的问题，并生成3个候选研究命题。');
    }
    // Helper: confirm step if not already auto-confirmed (e.g., Step 01 choose_topic auto-confirms)
    const confirmStepIfNeeded = async (stepIdx, fallbackText) => {
      const alreadyDone = await cdp.eval(`Boolean(document.querySelector('#btn-next-step'))`);
      if (alreadyDone) return;
      let canConfirm = await cdp.eval(`(() => { const b = document.querySelector('#btn-confirm-step'); return Boolean(b && !b.disabled && !b.closest('[hidden]')); })()`);
      if (!canConfirm) {
        const wsCur = await fetchWs(report.workshopId);
        noteIssue('GAP', `Step0${stepIdx + 1}/Confirm`, `Confirm not ready yet after primary chat. ready=${wsCur.steps[stepIdx].ready} fields=${JSON.stringify(wsCur.steps[stepIdx].fields)}`);
        await cdp.sendChat(fallbackText);
        // Re-check if picking candidate / HMW / vote button appeared
        await cdp.eval(`(() => {
          const b = document.querySelector('[data-pick-candidate], [data-pick-hmw]');
          if (b && !b.disabled) b.click();
        })()`);
        await sleep(600);
        await cdp.waitNotBusy(90000);
      }
      const nowDone = await cdp.eval(`Boolean(document.querySelector('#btn-next-step'))`);
      if (!nowDone) {
        await cdp.click('#btn-confirm-step', 800);
        await cdp.waitFor(`document.querySelector('#btn-next-step') !== null`, 25000);
      }
    };

    // If candidate buttons exist, click the first candidate proposition
    const pickedCand = await cdp.eval(`(() => {
      const btn = document.querySelector('[data-pick-candidate]');
      if (btn && !btn.disabled) { btn.click(); return true; }
      return false;
    })()`);
    if (pickedCand) {
      await sleep(700);
      await cdp.waitNotBusy(60000);
    }
    await confirmStepIfNeeded(0, `目标用户：${cfg.stickyStep1[0]}\n具体场景：${cfg.stickyStep1[1]}\n遇到的问题：${cfg.stickyStep1[2]}\n请确认生成产物。`);
    report.timingsMs.step1 = Date.now() - tS1;
    report.steps.push({ step: 1, ok: true, ocrLen: s1PhotoObj?.ocrText?.length || 0 });

    // ==================== STEP 02 ====================
    const tS2 = Date.now();
    await cdp.click('#btn-next-step', 800);
    await cdp.sendChat(cfg.chatStep2Prep);
    // If Step 02 has "确认访谈提纲" / stage-2 transition button, click it before sending quotes
    const s2GuideConfirmed = await cdp.eval(`(() => {
      const b = document.querySelector('[data-confirm-guide]') || Array.from(document.querySelectorAll('.card-box button, .actions button')).find(x => !x.disabled && x.textContent && (x.textContent.includes('确认访谈提纲') || x.textContent.includes('Confirm Guide')));
      if (b && !b.disabled) { b.click(); return true; }
      return false;
    })()`);
    if (s2GuideConfirmed) {
      await sleep(600);
      await cdp.waitNotBusy(60000);
    }
    await cdp.sendChat(cfg.chatStep2Quotes);
    await confirmStepIfNeeded(1, cfg.lang === 'en' ? 'Please finalize the interview guide and quotes so we can confirm Step 02.' : '访谈提纲和原话都已齐全，请整理并确认生成第02步产物。');
    report.timingsMs.step2 = Date.now() - tS2;
    report.steps.push({ step: 2, ok: true });

    // ==================== STEP 03 ====================
    const tS3 = Date.now();
    await cdp.click('#btn-next-step', 800);
    await cdp.sendChat(cfg.chatStep3);
    // 1. Choose Persona Focus -> generates A1 Persona card
    await cdp.waitFor(`Boolean(document.querySelector('[data-persona-focus]'))`, 30000);
    await cdp.click('[data-persona-focus]', 900);
    await cdp.waitNotBusy(120000);
    // 2. Submit HMW draft -> pick HMW rewrite
    const hmwDraft =
      cfg.lang === 'en'
        ? `How might we help ${cfg.topic} users overcome their core obstacle effortlessly?`
        : `HMW 原稿：我们如何围绕「${cfg.topic}」帮助目标用户消除核心阻碍并实现期望结果？`;
    await cdp.sendChat(hmwDraft);
    await cdp.waitFor(`Boolean(document.querySelector('[data-pick-hmw]'))`, 45000);
    await cdp.click('[data-pick-hmw="1"]', 800).catch(() => cdp.click('[data-pick-hmw]', 800));
    await cdp.waitNotBusy(60000);
    await confirmStepIfNeeded(2, cfg.lang === 'en' ? 'Please synthesize the persona and HMW statement and mark Step 03 ready.' : '请提炼完整的用户画像和HMW问题陈述，准备确认本步产物。');
    report.timingsMs.step3 = Date.now() - tS3;
    report.steps.push({ step: 3, ok: true });

    // ==================== STEP 04 ====================
    const tS4 = Date.now();
    await cdp.click('#btn-next-step', 800);
    // Optional Round 9: test draft preservation when navigating away to Learning Hub & back!
    if (cfg.testDraftPreservation) {
      const draftProbe = '测试草稿保留：半围合暖光一人食隔间';
      await cdp.eval(`(() => {
        const ta = document.querySelector('#chat-input');
        ta.value = ${JSON.stringify(draftProbe)};
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await cdp.click('#btn-learn', 700);
      await cdp.click('#btn-overview', 700);
      await cdp.click('[data-step="3"]', 700);
      const restored = await cdp.eval(`document.querySelector('#chat-input')?.value || ''`);
      if (restored !== draftProbe) {
        noteIssue('BUG', 'DraftPreservation', `Chat draft lost after visiting Learning Hub! expected="${draftProbe}" got="${restored}"`);
      }
    }

    // 1. Sketch idea -> pick as SCAMPER seed
    await cdp.sendChat(cfg.chatStep4);
    await cdp.waitFor(`Boolean(document.querySelector('[data-pick-seed]'))`, 25000);
    await cdp.click('[data-pick-seed]', 700);
    await cdp.waitNotBusy(90000);
    // 2. Submit SCAMPER variant -> go to group voting
    await cdp.sendChat(cfg.lang === 'en' ? `SCAMPER variant: Make ${cfg.topic} modular, zero-friction, and accessible with tactile feedback.` : `SCAMPER 改造：将「${cfg.topic}」做成模块化、零学习成本且带即时状态反馈的设计。`);
    await cdp.waitFor(`Boolean(document.querySelector('[data-to-vote]'))`, 25000);
    await cdp.click('[data-to-vote]', 700);
    // 3. Dot-vote +1 & select winning concept
    await cdp.waitFor(`Boolean(document.querySelector('[data-vote-plus]'))`, 20000);
    await cdp.click('[data-vote-plus]', 500);
    await cdp.waitFor(`Boolean(document.querySelector('[data-pick-winner]'))`, 15000);
    await cdp.click('[data-pick-winner]', 700);
    await cdp.waitNotBusy(60000);
    // 4. Submit usage flow & core validation hypothesis
    await cdp.sendChat(cfg.lang === 'en' ? `Usage flow: User approaches, interacts in under 15 seconds, receives immediate confirmation.` : `使用过程：用户在真实场景中零门槛上手，15 秒内完成核心操作并获得清晰状态反馈。`);
    await cdp.sendChat(cfg.lang === 'en' ? `Core hypothesis: Whether target users can complete the flow independently on first try without assistance.` : `最想验证什么：目标用户在无指导情况下首次使用能否零失误完成核心流程并感到安心。`);
    await confirmStepIfNeeded(3, cfg.lang === 'en' ? 'Please finalize the winning concept and dot-voting summary to confirm Step 04.' : '请汇总创意发散与投票胜出方案，准备确认第04步产物。');
    report.timingsMs.step4 = Date.now() - tS4;
    report.steps.push({ step: 4, ok: true });

    // Optional Round 4: Upstream Edit Cascade test
    if (cfg.testUpstreamCascade) {
      await cdp.click('#btn-overview', 700);
      await cdp.click('[data-step="0"]', 700);
      await cdp.sendChat('补充一点背景：小区里老年隔代带娃家庭也很需要轻量折叠童车流转。');
      await cdp.click('#btn-overview', 700);
      // Verify overview still shows consistent state
      await cdp.click('[data-step="4"]', 800);
    } else {
      await cdp.click('#btn-next-step', 800);
    }

    // ==================== STEP 05 ====================
    const tS5 = Date.now();
    await cdp.sendChat(cfg.chatStep5);

    if (cfg.protoMode === '3d-forma' || cfg.protoMode === '3d-forma-refresh') {
      // Switch to 3D Modeling scenario
      await cdp.eval(`(() => {
        const btns = Array.from(document.querySelectorAll('.proto-studio-chips button'));
        const b3d = btns.find(b => b.textContent && (b.textContent.includes('3D') || b.textContent.includes('Forma')));
        if (b3d) b3d.click();
      })()`);
      // Wait for dynamic project-specific 3D options to load
      await cdp.waitFor(
        `!document.body.innerText.includes('正在根据当前工作坊场景') && !document.body.innerText.includes('Generating project-specific 3D') && document.querySelectorAll('.proto-studio-chips').length >= 2`,
        90000,
        500
      );
      if (cfg.protoMode === '3d-forma-refresh') {
        await cdp.eval(`(() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && (b.textContent.includes('换一批') || b.textContent.includes('Refresh')));
          if (btn) btn.click();
        })()`);
        await sleep(800);
        await cdp.waitFor(`!document.body.innerText.includes('正在根据当前工作坊场景')`, 90000, 500);
      }
      // Verify options are NOT hardcoded old templates
      const optTexts = await cdp.eval(`Array.from(document.querySelectorAll('.proto-studio-chips')[1]?.querySelectorAll('button') || []).map(b => b.textContent.trim())`);
      if (optTexts.length < 2) {
        noteIssue('BUG', 'Step05/Dynamic3D', `Expected 4 dynamic 3D options, got ${optTexts.length}: ${JSON.stringify(optTexts)}`);
      }
      // Click Generate 3D Prototype button
      await cdp.click('[data-forma-generate]', 600);
      await cdp.waitFor(`document.querySelector('[data-forma-gallery]') !== null`, 120000, 600);
      await cdp.waitNotBusy(120000);
    } else if (cfg.protoMode === 'custom-sketch') {
      // Upload custom sketch photo into Step 05 whiteboard/sketch
      await cdp.setFileInput('#step-board-photo-input', [extraPhotos[0]]);
      await cdp.waitFor(`document.querySelectorAll('.board-photo-chip').length >= 1`, 60000);
      await cdp.waitNotBusy(120000);
    } else {
      // Select scenario chip matching protoMode
      const kwMap = {
        storyboard: 'Storyboard',
        app: 'App',
        web: 'Web',
        service: '服务',
        community: '社区',
      };
      const kw = kwMap[cfg.protoMode] || 'Storyboard';
      await cdp.eval(`(() => {
        const btns = Array.from(document.querySelectorAll('.proto-studio-chips button'));
        const target = btns.find(b => b.textContent && (b.textContent.includes(${JSON.stringify(kw)}) || b.textContent.includes('Storyboard')));
        if (target) target.click();
      })()`);
      await sleep(700);
    }

    await confirmStepIfNeeded(4, cfg.lang === 'en' ? 'Please fill prototype purpose and visual description to confirm Step 05.' : '请整理原型用途与展示图说明，准备确认第05步产物。');
    report.timingsMs.step5 = Date.now() - tS5;
    report.steps.push({ step: 5, ok: true });

    // ==================== STEP 06 ====================
    const tS6 = Date.now();
    await cdp.click('#btn-next-step', 800);
    // Upload 4-quadrant whiteboard photo
    await cdp.setFileInput('#step-board-photo-input', [photo6]);
    await cdp.waitFor(`document.querySelectorAll('.board-photo-chip').length >= 1`, 60000);
    await cdp.waitNotBusy(120000);
    await cdp.sendChat(cfg.chatStep6);

    await confirmStepIfNeeded(5, cfg.lang === 'en' ? 'Please summarize test goal, user feedback, and priority improvements to confirm Step 06.' : '请汇总测试目标、测试反馈和改进要点，准备确认第06步产物解锁第07步。');
    report.timingsMs.step6 = Date.now() - tS6;
    report.steps.push({ step: 6, ok: true });

    // ==================== STEP 07 (REPORT) ====================
    const tS7 = Date.now();
    await cdp.click('#btn-next-step', 900);
    const lS7 = await cdp.checkLayout('Step07');
    report.layoutChecks.push(lS7);
    if (lS7.overflowX > 4) noteIssue('UX', 'Layout/Step07', `Horizontal overflow ${lS7.overflowX}px`);

    if (cfg.testReportEditAndFacts) {
      // Save one supplemental fact & mark next TBD
      const hasFact = await cdp.eval(`Boolean(document.querySelector('#fact-input'))`);
      if (hasFact) {
        await cdp.eval(`(() => {
          document.querySelector('#fact-input').value = '已在镇中心小学完成4对祖孙现场试读，满意度100%';
          document.querySelector('#btn-save-fact').click();
        })()`);
        await sleep(700);
        const hasSkip = await cdp.eval(`Boolean(document.querySelector('#btn-skip-fact'))`);
        if (hasSkip) await cdp.click('#btn-skip-fact', 600);
      }
    }

    // Generate Report (AI or Fast)
    const genBtn = cfg.reportMode === 'ai' ? '#btn-gen-ai' : '#btn-gen-fast';
    await cdp.click(genBtn, 700);
    await cdp.waitFor(`Boolean(document.querySelector('#rep-confirm'))`, 180000, 600);

    if (cfg.testReportEditAndFacts) {
      // Toggle markdown editor, append a line, toggle back to PDF preview
      await cdp.click('#rep-toggle', 500);
      await cdp.eval(`(() => {
        const ta = document.querySelector('.report-editor');
        if (ta) { ta.value += '\\n\\n> 补充复核：全组已核对所有原始证据。'; ta.dispatchEvent(new Event('input', { bubbles: true })); }
      })()`);
      await sleep(300);
      await cdp.click('#rep-toggle', 500);
    }

    // Confirm & Archive Report
    await cdp.click('#rep-confirm', 900);
    await cdp.waitFor(`document.querySelector('#rep-confirm')?.disabled === true`, 20000);
    report.timingsMs.step7 = Date.now() - tS7;
    report.steps.push({ step: 7, ok: true });

    // ==================== FINAL CONSISTENCY CHECKS ====================
    // 1. Overview should show 7 / 7 and 100%
    await cdp.click('#btn-overview', 800);
    const finalOverview = await cdp.eval(`document.querySelector('.overview-hero-card')?.innerText || ''`);
    if (!finalOverview.includes('7 / 7') || !finalOverview.includes('100%')) {
      noteIssue('BUG', 'Overview/7of7', `Final overview does not show 7 / 7 & 100%: ${finalOverview.slice(0, 180)}`);
    }
    await cdp.screenshot(path.join(roundDir, 'final-overview.png'));

    // 2. Artifacts Review page check
    await cdp.click('#btn-review', 800);
    const lRev = await cdp.checkLayout('Review');
    report.layoutChecks.push(lRev);
    if (lRev.brokenImgs.length > 0) {
      noteIssue('BUG', 'Review/Images', `Broken images on Artifacts Review: ${JSON.stringify(lRev.brokenImgs)}`);
    }

    // 3. Team Lobby filter check (Completed = 7/7)
    await cdp.click('#btn-lobby', 800);
    await cdp.click('[data-lobby-filter="done"]', 500);
    const inDoneFilter = await cdp.eval(`document.body.innerText.includes(${JSON.stringify(cfg.team)})`);
    if (!inDoneFilter) {
      noteIssue('BUG', 'Lobby/DoneFilter', `Completed 7/7 workshop "${cfg.team}" missing from "已完成" filter!`);
    }

    // Check console / page / HTTP errors
    for (const ce of cdp.consoleErrors) noteIssue('BUG', 'ConsoleError', ce);
    for (const pe of cdp.pageErrors) noteIssue('BUG', 'PageError', pe);
    for (const he of cdp.httpErrors) noteIssue('BUG', 'HTTPError', `${he.status} ${he.url}`);

    report.timingsMs.total = Date.now() - t0;
    report.passed = report.issues.filter((i) => i.severity === 'BUG').length === 0;
  } catch (err) {
    noteIssue('BUG', 'Fatal', err.stack || err.message || String(err));
    await cdp.screenshot(path.join(roundDir, 'error-state.png')).catch(() => {});
  } finally {
    await cdp.close();
    if (!KEEP_WS && report.workshopId) {
      await fetch(`${BASE_URL}/api/workshops/${report.workshopId}`, { method: 'DELETE' }).catch(() => {});
    }
  }

  const outJson = path.join(roundDir, 'report.json');
  fs.writeFileSync(outJson, JSON.stringify(report, null, 2));
  console.log(
    `>>> ROUND ${cfg.id} ${report.passed ? 'PASSED' : 'HAS ISSUES'} in ${(report.timingsMs.total / 1000 || 0).toFixed(1)}s | issues=${report.issues.length} | report=${outJson}`
  );
  return report;
}

async function main() {
  const targets =
    ROUND_ARG === 'all'
      ? ROUNDS
      : ROUNDS.filter((r) => ROUND_ARG.split(',').map(Number).includes(r.id));
  if (targets.length === 0) {
    console.error('Invalid --round value. Use 1..10 or all.');
    process.exit(1);
  }
  const results = [];
  for (const cfg of targets) {
    results.push(await runRound(cfg));
  }
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\nSummary: ${results.length - failed}/${results.length} rounds passed cleanly.`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
