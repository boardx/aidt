#!/usr/bin/env node
/**
 * AIDT 七步设计思维工作坊 · 10 项目 × 7 步骤真实浏览器端到端测试与全产物导出脚本
 *
 * 用法：
 *   node tests/e2e-7steps-10rounds.mjs --round 1 --url http://127.0.0.1:3945
 *   node tests/e2e-7steps-10rounds.mjs --round all --url http://127.0.0.1:3945
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT_ROOT = path.resolve('output/e2e-7steps-10rounds');
fs.mkdirSync(OUT_ROOT, { recursive: true });

const args = process.argv.slice(2);
const getArg = (name, def = null) => {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : def;
};
const BASE_URL = getArg('--url', 'http://127.0.0.1:3945');
const ROUND_ARG = getArg('--round', '1');
const KEEP_WS = args.includes('--keep');
const SKIP_SD_IMAGE = args.includes('--fast-img');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const PROJECTS = [
  {
    id: 1,
    slug: 'round-01-elderly-pillbox',
    team: '暖心适老组',
    title: '独居高龄老人防漏服智慧药盒系统',
    members: '林溪、周明、陈悦',
    viewport: { width: 1440, height: 900 },
    step1: {
      targetUser: '75岁以上独居慢性病老人，每日需服用3种以上药物',
      scene: '早晚独自在家客厅茶几取药，光线偏暗且药瓶字迹极小',
      problem: '经常忘记自己是否已服药或拿错药瓶，子女远程无法及时知晓',
    },
    step2: {
      interview1: {
        name: '张奶奶（78岁独居退休教师）',
        transcript: '每天早上要吃降压药和降糖药，有时候刚吞完药接个电话，转身就彻底忘了到底吃没吃。药瓶上的字太小，不戴老花镜根本分不清早晚。',
        quote: '有时候刚吞完药接个电话，转身就彻底忘了到底吃没吃。',
        context: '在张奶奶家客厅茶几旁，桌上摆着四个字号极小的白色药瓶。',
      },
      interview2: {
        name: '李爷爷（81岁独居老人）',
        transcript: '我儿子每天打电话问我吃药没，我觉得挺唠叨的，但我其实也怕吃重了进医院。要是药盒自己会亮灯说话提醒，不用儿子天天催就好了。',
        quote: '要是药盒自己会亮灯说话提醒，不用儿子天天催就好了。',
        context: '社区健康驿站测血压间隙，李爷爷拿出塞满散装药片的塑料袋。',
      },
    },
    step4: {
      idea: '带暖光语音提示与磁吸可拆单日仓的七日智慧药盒',
      usage: '早晚到点药仓亮起柔和暖光并播报药名，按压大按键弹出当顿药片并自动记录服药状态，异常漏服才轻推子女端提醒。',
    },
    step5: {
      purpose: '验证独居老人能否仅凭灯光和语音提示在30秒内准确无误地取出当顿药物',
      tweak3d: '桌面圆润七日分格药盒，大红色圆形按压出药键，顶部暖光语音光圈',
      pptFeedback: '面向社区街道与子女评审的适老化智慧药盒方案汇报',
      uiNote: '大字号高对比度子女端与药盒端同步提醒界面',
    },
    step6: {
      goal: '验证3位75岁以上老人在无指导情况下能否独立完成早间取药并理解已服药状态',
      feedback: {
        positive: '大按钮和温柔语音播报非常清楚，老人一眼就能看懂早晚药仓，心里踏实很多',
        negative: '夜间灯光略偏亮，希望增加夜间柔和呼吸灯模式，药仓开盖阻尼略紧',
        question: '如果老人外出走亲戚半天，如何方便拆下单个日药盒随身携带？',
        newIdea: '做成磁吸式可拆卸单日小药仓，出门一拔就能放进口袋并带离线蜂鸣提醒',
      },
    },
  },
  {
    id: 2,
    slug: 'round-02-campus-rainy-bike',
    team: '晴雨校园组',
    title: '高校雨季共享单车防湿防滑智能驿站',
    members: '王宇、赵晴、孙浩',
    viewport: { width: 1366, height: 860 },
    step1: {
      targetUser: '每日跨校区骑行赶早八课的本科生与研究生',
      scene: '雨后教学楼前停放区，坐垫积水、车把湿滑且急着赶课',
      problem: '雨后找不到干爽坐垫，擦车纸巾随处乱扔，湿滑车把易导致摔倒',
    },
    step2: {
      interview1: {
        name: '陈同学（大二计算机专业）',
        transcript: '每次下完雨赶早八，连扫三辆车坐垫都是湿透的，兜里又没带纸，只能站着蹬十分钟到教学楼，特别狼狈。',
        quote: '每次下完雨赶早八，连扫三辆车坐垫都是湿透的，只能站着蹬到教学楼。',
        context: '雨后早上7点50分，宿舍楼下共享单车停放区排起长队。',
      },
      interview2: {
        name: '周同学（研一新闻传播）',
        transcript: '教学楼门口虽然有雨棚但太小了，大家抢不到棚下车位。地上全是擦坐垫丢掉的湿纸巾，物业阿姨打扫特别辛苦。',
        quote: '地上全是擦坐垫丢掉的湿纸巾，物业阿姨打扫特别辛苦。',
        context: '图书馆北侧停放点，垃圾桶旁散落大量浸湿的纸巾。',
      },
    },
    step4: {
      idea: '带自动翻盖防雨坐垫罩与微风快干槽的模块化校园单车驿站',
      usage: '停入驿站锁车时自动触发弹性防雨罩覆盖坐垫，取车扫码即弹开并附带3秒微风吹干车把。',
    },
    step5: {
      purpose: '验证雨后早高峰学生在10秒内取到干爽单车的流畅度与停放意愿',
      tweak3d: '带弧形透明防雨顶棚与三车位感应快干槽的校园单车驿站模块',
      pptFeedback: '面向高校后勤与单车运营方的校园雨季单车驿站试点方案',
      uiNote: '校园小程序显示附近干爽车位余量与一键预约界面',
    },
    step6: {
      goal: '测试20名早高峰学生在模拟雨后场景中取车耗时与对防雨罩清洁度的满意度',
      feedback: {
        positive: '无需找纸擦坐垫，扫码即走节省至少2分钟，彻底告别湿裤子尴尬',
        negative: '防雨罩边缘在强侧风时容易掀起，快干出风口噪音略大',
        question: '雨季结束后防雨罩积灰如何低成本定期清洁？',
        newIdea: '采用疏水纳米涂层斜坡顶盖+雨水自清洁导流槽，顺便收集雨水浇灌绿植',
      },
    },
  },
  {
    id: 3,
    slug: 'round-03-pediatric-clinic',
    team: '童心伴诊组',
    title: '儿童医院候诊室减焦虑互动伴诊系统',
    members: '苏婉、郑凯、许诺',
    viewport: { width: 1280, height: 820 },
    step1: {
      targetUser: '3–8岁初次就诊或害怕打针的儿童及焦虑陪诊家长',
      scene: '儿科门诊嘈杂拥挤的候诊大厅，等待时间常超过40分钟',
      problem: '候诊时间长导致儿童哭闹抗拒检查，家长手忙脚乱且不知排队进度',
    },
    step2: {
      interview1: {
        name: '刘妈妈（带5岁女儿就诊）',
        transcript: '孩子一进医院闻到消毒水味就开始哭，排队还要等40多号，我一边哄孩子一边盯大屏生怕过号，手机都没空看。',
        quote: '我一边哄孩子一边盯大屏生怕过号，孩子哭得停不下来。',
        context: '儿童医院呼吸科候诊区长椅，母女俩满头大汗。',
      },
      interview2: {
        name: '王护士长（儿科分诊台）',
        transcript: '很多小朋友不是真怕疼，而是不知道接下来医生要做什么。如果候诊时能用小游戏提前认识听诊器和体温计，进诊室配合度会高很多。',
        quote: '如果候诊时能用小游戏提前认识听诊器，进诊室配合度会高很多。',
        context: '儿科分诊台午休间隙，桌上堆着安抚贴纸。',
      },
    },
    step4: {
      idea: '森林小医生互动伴诊手环与AR科普闯关绘本屏',
      usage: '挂号领取卡通软硅胶排队手环，通过候诊区互动故事解锁“勇敢勋章”认识检查工具，快到号时手环温柔震动亮绿灯。',
    },
    step5: {
      purpose: '验证互动伴诊手环与闯关故事能否将儿童候诊哭闹时长降低50%以上',
      tweak3d: '圆润无锐角小熊造型儿童医用硅胶伴诊手环与桌面充电底座',
      pptFeedback: '面向儿童医院院方与儿科医护的减焦虑伴诊系统提案',
      uiNote: '柔和童趣风家长排队进度与儿童闯关勋章双视图界面',
    },
    step6: {
      goal: '在模拟儿科候诊流程中观察4组亲子家庭使用伴诊手环与故事屏的情绪变化',
      feedback: {
        positive: '小朋友拿到小熊手环立刻被吸引，主动问听诊器怎么用，进诊室配合度极高',
        negative: '手环表带对3岁以下幼童略宽，部分低龄儿童看不懂文字提示',
        question: '高峰期手环回收后如何保证3分钟内完成医用级消毒？',
        newIdea: '配套紫外线快消盲盒机，还手环自动掉落一枚纸质勇敢贴纸奖励孩子',
      },
    },
  },
  {
    id: 4,
    slug: 'round-04-waste-sorting',
    team: '绿境社区组',
    title: '社区垃圾分类夜间无接触智能引导站',
    members: '高远、陆瑶、韩彬',
    viewport: { width: 1440, height: 900 },
    step1: {
      targetUser: '晚间下班倒垃圾的上班族与提重袋的社区居民',
      scene: '小区晚上7–10点光线昏暗的垃圾分类投放点',
      problem: '桶盖脏不愿手掀、光线暗看不清分类图标、不确定复杂包装归属导致乱扔',
    },
    step2: {
      interview1: {
        name: '赵先生（32岁互联网员工）',
        transcript: '晚上加班回家提着两袋垃圾，桶盖油腻腻的根本不想用手掀，外卖盒里沾了油到底算厨余还是其他垃圾，站那儿犹豫半天。',
        quote: '桶盖油腻腻的根本不想用手掀，外卖盒沾了油到底算哪类总搞混。',
        context: '晚上9点小区东门投放点，路灯被树影遮挡。',
      },
      interview2: {
        name: '孙阿姨（社区环保督导员）',
        transcript: '白天有我们在还好，晚上8点以后督导员下班了，大家看不清又怕脏，直接把袋子堆在桶外面，第二天早上全乱套。',
        quote: '晚上督导员下班后大家怕脏看不清，直接把袋子堆在桶外面。',
        context: '清晨7点社区垃圾站，桶旁堆着十几个未分类垃圾袋。',
      },
    },
    step4: {
      idea: '脚踏/挥手感应开盖+顶部投光语音识别分类引导站',
      usage: '居民靠近自动点亮柔和地灯，对着识别区晃一下物品或说出名称，对应分类桶自动亮绿灯并无接触缓开盖。',
    },
    step5: {
      purpose: '验证夜间无接触感应开盖与语音/视觉秒级提示能否提升投放准确率至90%',
      tweak3d: '四分类社区智能垃圾引导站亭体，带倾斜防雨顶棚、底部脚踏感应条与四色发光指示灯带',
      pptFeedback: '面向物业与街道环保部门的夜间无接触垃圾分类升级方案',
      uiNote: '大图标高对比度分类识别屏与居民积分反馈界面',
    },
    step6: {
      goal: '测试5位不同年龄居民在夜间弱光环境下连续投放6种易混淆垃圾的准确率与耗时',
      feedback: {
        positive: '不用手碰桶盖太爽了，亮灯对应开盖非常直观，老人小孩都能秒懂',
        negative: '连续两人同时投放时语音播报会叠加，略显吵闹扰民',
        question: '冬天北方零下温度时感应开盖电机和电池能否稳定工作？',
        newIdea: '晚上9点后自动切换静音纯光效引导模式，并增加机械脚踏双保险防冻卡',
      },
    },
  },
  {
    id: 5,
    slug: 'round-05-blind-subway',
    team: '触光无碍组',
    title: '视障人士地铁换乘触觉与骨传导导航手环',
    members: '沈宁、秦朗、白露',
    viewport: { width: 1366, height: 840 },
    step1: {
      targetUser: '独立通勤的视障及低视力城市地铁乘客',
      scene: '高峰期人流密集的大型多线换乘地铁站通道与站台',
      problem: '盲道常被占或中断，环境嘈杂听不清普通语音导航，难以精准定位车门与电梯口',
    },
    step2: {
      interview1: {
        name: '吴先生（29岁盲人推拿师）',
        transcript: '换乘站人声鼎沸，戴入耳式耳机导航会把周围脚步声和广播盖住，特别没有安全感。我最怕走到盲道突然断掉的岔路口。',
        quote: '戴入耳式耳机导航会盖住周围环境音，盲道断掉时最无助。',
        context: '地铁1号线与10号线换乘通道扶梯口。',
      },
      interview2: {
        name: '林女士（35岁低视力文字编辑）',
        transcript: '每次找无障碍直梯和对应屏蔽门都要向路人开口问，高峰期大家脚步匆匆，我不好意思耽误别人，希望能靠自己安静走过去。',
        quote: '希望能靠自己安静准确地找到直梯和车门，不必总麻烦路人。',
        context: '地铁站厅层客服中心旁。',
      },
    },
    step4: {
      idea: '左/右脉冲触觉方向手环+骨传导低干扰站内微导航',
      usage: '蓝牙信标精确定位站内位置，左右双马达以不同节奏震动指示转向与距离，骨传导轻声播报车门与直梯方位，不阻塞环境听觉。',
    },
    step5: {
      purpose: '验证左右触觉震动编码与骨传导提示在嘈杂地铁换乘中的方向辨识准确率',
      tweak3d: '符合人体工学的防滑盲文纹理触觉导航手环，配备左右双侧凸起震动定位区与一键求助侧键',
      pptFeedback: '面向地铁运营方与残联的无障碍地铁换乘伴行方案汇报',
      uiNote: '高对比度超大字体无障碍路线设定与震动节奏自定义界面',
    },
    step6: {
      goal: '在蒙眼模拟换乘走廊测试中评估左右转向震动编码的直观度与误判率',
      feedback: {
        positive: '不堵耳朵能清楚听到周围人流，左右震动直觉性强，比纯语音从容很多',
        negative: '长震和短震的节奏差异在快步走时容易混淆，希望简化为3种核心信号',
        question: '在地下三层手机信号弱的换乘通道如何保持持续精准定位？',
        newIdea: '结合地铁站既有蓝牙信标与地磁指纹离线包，并联动站务员一键接力护送',
      },
    },
  },
  {
    id: 6,
    slug: 'round-06-night-courier',
    team: '星夜守望组',
    title: '夜间外卖骑手城市能量补给与安全守护驿站',
    members: '张驰、冯雪、唐健',
    viewport: { width: 1280, height: 800 },
    step1: {
      targetUser: '晚上10点至凌晨4点在城市奔波的夜班外卖与闪送骑手',
      scene: '商圈闭店后的街头、电动车换电点与深夜居民区周边',
      problem: '深夜无处喝热水、手机电动车充电不便、疲劳骑行缺乏即时休息与安全提醒',
    },
    step2: {
      interview1: {
        name: '刘师傅（36岁全职夜班骑手）',
        transcript: '凌晨两点冬天风刮得脸疼，便利店大多关了或者不让久坐，想接杯热水、给手机充会儿电顺便眯十分钟都没地方去。',
        quote: '凌晨两点想接杯热水、充会儿电顺便歇十分钟都没地方去。',
        context: '凌晨1点半商圈写字楼外，骑手靠在电动车上刷单。',
      },
      interview2: {
        name: '小马（24岁兼职夜宵骑手）',
        transcript: '半夜有些老小区没路灯，骑快了特别容易压到井盖或者跟夜行车辆擦碰，要是能有个随时能补光和报平安的小驿站就好了。',
        quote: '半夜老小区没路灯，希望能有个随时补给又让人安心的街头驿站。',
        context: '深夜小吃街电动车换电柜旁。',
      },
    },
    step4: {
      idea: '24小时刷脸自助微驿站（热水+快充+15分钟暖座小憩+安全夜灯）',
      usage: '骑手刷平台工牌或人脸即可进入街角3平米透明暖光微驿站，免费接热水、超级快充、短暂靠背休息并领取反光安全贴。',
    },
    step5: {
      purpose: '验证3平米模块化街头微驿站的功能动线与夜间单次10分钟补给效率',
      tweak3d: '紧凑型城市街角24小时暖光骑手微驿站，带全景安全玻璃门、外置电动车快充桩、室内热水吧台与折叠暖座',
      pptFeedback: '面向城市街道办、外卖平台与公益基金的夜班骑手暖心驿站计划',
      uiNote: '骑手端附近空闲驿站地图、预约充电位与一键夜间安全报备界面',
    },
    step6: {
      goal: '邀请3位夜班骑手体验微驿站布局原型并评估最刚需的前三项功能',
      feedback: {
        positive: '外置电动车快充+室内热饮和暖风太戳痛点了，透明玻璃设计夜间很安全',
        negative: '3平米内同时进两人会略挤，希望增加外挂雨衣和头盔临时挂钩',
        question: '无人值守状态下如何保持深夜卫生与防止非骑手长时间占座？',
        newIdea: '设置每次30分钟免费暖心计时与红外自动新风除湿，联动社区志愿早班巡检',
      },
    },
  },
  {
    id: 7,
    slug: 'round-07-rural-reading',
    team: '蒲公英书屋组',
    title: '乡村小学流动绘本与有声伴读角',
    members: '何苗、徐涛、宋佳',
    viewport: { width: 1440, height: 900 },
    step1: {
      targetUser: '乡村小学1–4年级留守儿童及课后看护教师',
      scene: '图书室藏书陈旧、缺乏绘本领读老师的乡镇小学教室与走廊',
      problem: '纸质书老化难引起兴趣，低年级识字少看不懂文字，缺乏标准普通话有声伴读',
    },
    step2: {
      interview1: {
        name: '朵朵（8岁二年级学生）',
        transcript: '学校图书室的书都是密密麻麻的字，好多字我不认识，爷爷奶奶也不会讲故事，我最喜欢听老师读有声音的图画书。',
        quote: '书上好多字我不认识，我最喜欢听有声音和画画的故事。',
        context: '乡村小学课间走廊，几个孩子围着一本翻旧的连环画。',
      },
      interview2: {
        name: '杨老师（乡镇小学语文教师）',
        transcript: '我们学校只有两个语文老师，课后根本顾不过来一个个带读。要是能把好绘本装进离线有声箱，孩子一碰封面就能听故事就好了。',
        quote: '要是孩子一碰绘本封面就能离线听标准领读，课后阅读就能活起来。',
        context: '学校简易图书角，书架上大部分是十年前捐赠的教辅书。',
      },
    },
    step4: {
      idea: '可推拉木质流动绘本车+NFC一碰离线有声伴读魔方',
      usage: '绘本封面贴NFC芯片，孩子把绘本轻放伴读魔方上即离线播放分角色普通话领读与互动提问，无需联网也能跟读录音。',
    },
    step5: {
      purpose: '验证低年级乡村儿童在无成人辅助下自主选书、触碰听读并参与互动的流畅度',
      tweak3d: '原木色带静音万向轮的流动绘本展示车，顶部嵌入圆润黄色NFC有声伴读魔方与双耳机挂架',
      pptFeedback: '面向教育公益基金会与乡村学校的低成本离线有声伴读角方案',
      uiNote: '教师端本地绘本语音包管理与班级阅读打卡看板界面',
    },
    step6: {
      goal: '测试1–3年级学生使用NFC触碰伴读与跟读打卡的上手速度与专注时长',
      feedback: {
        positive: '一碰就出声完全不需要认字操作，孩子们排队抢着选绘本，专注度提升明显',
        negative: '教室里多人同时外放会互相干扰，需要配防缠绕双人分线耳机',
        question: '没有Wi-Fi的偏远教学点如何定期更新新绘本和音频故事？',
        newIdea: '采用U盘/TF卡季换绘本盲盒机制，每学期随流动书箱轮换30本新书与离线音频',
      },
    },
  },
  {
    id: 8,
    slug: 'round-08-pet-care-coop',
    team: '毛孩安心组',
    title: '城市独居青年出差安心宠物托管协同平台',
    members: '顾北、温晴、谢宇',
    viewport: { width: 1366, height: 860 },
    step1: {
      targetUser: '25–35岁养猫狗且偶尔需短途出差/加班的独居上班族',
      scene: '临时出差2–5天，需要可靠人员上门喂养或同小区互助照看',
      problem: '宠物店寄养易应激生病，陌生人上门喂养存在门锁安全与喂养过程不透明焦虑',
    },
    step2: {
      interview1: {
        name: '周小姐（28岁市场策划，养两只布偶猫）',
        transcript: '上次送宠物店寄养三天，猫回来应激拉肚子花了两千看病。找网上陌生人上门喂又怕不靠谱，最希望看到实时喂食和铲屎视频。',
        quote: '送店寄养猫容易应激，找陌生人上门又担心门锁安全和喂养不透明。',
        context: '下班后宠物医院候诊区，抱着航空箱。',
      },
      interview2: {
        name: '阿凯（30岁同小区养犬邻居）',
        transcript: '其实我们小区养宠群里大家都很爱小动物，平时出差互相帮忙喂一下完全可以，但缺少标准化交接清单和信任保障机制。',
        quote: '同小区邻里互助最安心，但缺少标准化交接清单和责任保障。',
        context: '小区楼下草坪傍晚遛狗时间。',
      },
    },
    step4: {
      idea: '同小区实名邻里宠托协同+临时密码与喂养打卡可视化日历',
      usage: '匹配同小区实名认证爱宠邻居，生成图文饮食禁忌清单，上门自动触发喂食/换水/铲屎三步短视频打卡并附带短期意外险。',
    },
    step5: {
      purpose: '验证标准化交接卡片与三步打卡流能否显著提升独居宠主对邻里上门喂养的信任度',
      tweak3d: '带智能喂食称重托盘与状态指示灯的桌面宠物托管交接提示盒',
      pptFeedback: '面向城市社区与年轻宠主的邻里安心托管协同产品提案',
      uiNote: '宠物交接清单、三步视频打卡时间轴与一键临时密码授权界面',
    },
    step6: {
      goal: '通过原型走查测试4位宠主下单交接与查看每日打卡报告的安心度评分',
      feedback: {
        positive: '饮食禁忌卡片和三步打卡视频非常清晰，比纯文字汇报安心十倍',
        negative: '首次匹配邻居时仍想先线下见面熟悉宠物性格，流程里缺少“免费见面日”选项',
        question: '若托管期间宠物突发异常呕吐，托管人如何快速对接主人指定医院？',
        newIdea: '内置“一键应急就医授权卡”，预填常去医院与主人授权额度，突发情况秒响应',
      },
    },
  },
  {
    id: 9,
    slug: 'round-09-museum-guide',
    team: '博物同行组',
    title: '博物馆银发与听障观众无障碍导览伴侣',
    members: '叶青、程明、方舟',
    viewport: { width: 1280, height: 820 },
    step1: {
      targetUser: '60岁以上银发观众及听障/重听博物馆参观者',
      scene: '灯光偏暗、展签字体微小、讲解员语速快的大型综合博物馆展厅',
      problem: '看不清展柜小字说明、跟不上人工讲解节奏、听障观众无法获取讲解故事',
    },
    step2: {
      interview1: {
        name: '钱伯伯（67岁历史爱好者）',
        transcript: '展厅里为了保护文物灯光很暗，展牌上的字跟蚂蚁一样小，蹲着看一会儿腰就疼。租来的讲解器按钮太多，我按半天还串展品了。',
        quote: '展厅暗、展牌字太小，讲解器按钮太多经常按错串号。',
        context: '省博物馆青铜器展厅，钱伯伯举着手机放大拍展签。',
      },
      interview2: {
        name: '小雯（26岁听障设计师）',
        transcript: '我非常喜欢看特展，但现场人工讲解和语音导览我都听不到。如果有一款举起来就能自动识别文物、弹出大字字幕和手语视频的导览伴侣就好了。',
        quote: '希望能举起就自动识别文物，同步弹出大字解说和手语画面。',
        context: '博物馆文创休息区，通过文字输入板交流。',
      },
    },
    step4: {
      idea: '一指即看超大字护眼墨水屏导览板（AI字幕+手语动画+慢速语音）',
      usage: '走近展柜自动感应推送该文物高清细节图、大字白话故事、手语小窗与可调慢速讲解，全程仅需单键翻页。',
    },
    step5: {
      purpose: '验证零输号自动感应与超大字/手语双模式在暗光展厅的可读性与操作零门槛',
      tweak3d: '轻薄防滑双握把护眼电子纸导览板，配备醒目单翻页物理键、挂绳孔与背面感应模块',
      pptFeedback: '面向公立博物馆与文旅局的无障碍智慧导览升级方案',
      uiNote: '暗光护眼高对比度超大字文物故事页+手语小窗与语速滑块界面',
    },
    step6: {
      goal: '邀请3位银发观众与2位听障体验者在模拟展厅中完成3件文物连续导览测试',
      feedback: {
        positive: '走近自动切展品彻底免去输编号烦恼，大字白话文和手语小窗非常贴心',
        negative: '相邻两个展柜距离太近时偶尔会提前跳到下一件文物',
        question: '参观途中想坐下歇脚或找无障碍洗手间如何快速指引？',
        newIdea: '增加“锁定当前文物”侧滑开关和底部一键“最近座椅/洗手间”指引卡',
      },
    },
  },
  {
    id: 10,
    slug: 'round-10-green-cafeteria',
    team: '光盘星火组',
    title: '高校食堂光盘减碳与智能拼餐系统',
    members: '严浩、莫琳、杜宇',
    viewport: { width: 1440, height: 900 },
    step1: {
      targetUser: '在高校食堂日常就餐、食量差异大的在校大学生',
      scene: '午晚高峰期人流量大、打菜固定分量且难以半份点餐的高校食堂',
      problem: '固定一份饭菜太多吃不完造成剩餐浪费，想多尝几个菜又怕点多吃不下',
    },
    step2: {
      interview1: {
        name: '林同学（大三女生）',
        transcript: '每次打两素一荤，阿姨一勺特别实在，我其实只想每个菜吃一半，每次剩三分之一觉得很愧疚，但窗口高峰期又不好意思说要半份。',
        quote: '想多尝几个菜但固定分量太大，每次剩饭心里都很愧疚。',
        context: '中午12点15分二食堂收残台，大量餐盘剩有半份米饭与青菜。',
      },
      interview2: {
        name: '张经理（食堂运营负责人）',
        transcript: '我们每天光厨余垃圾清运成本就很高。其实推行按克称重或小份菜大家是欢迎的，关键是高峰期排队不能变慢，还要有正向激励。',
        quote: '推行小份菜和光盘激励，关键是高峰期不能拖慢排队速度。',
        context: '食堂后厨称重区，展示每日剩餐统计表。',
      },
    },
    step4: {
      idea: '智能小份拼盘托盘+AI光盘视觉识别减碳积分机',
      usage: '窗口提供半份/小份拼格餐盘，餐后放回回收带1秒AI识别光盘自动累计减碳积分，可兑换水果酸奶或公益树苗。',
    },
    step5: {
      purpose: '验证小份拼盘与1秒无感光盘积分激励能否在高峰期不增加排队时间且降低剩餐率40%',
      tweak3d: '嵌入式食堂餐盘回收带AI光盘识别拱门，带顶部柔和绿光反馈环与即时碳积分显示屏',
      pptFeedback: '面向高校后勤集团与学生会的校园零浪费智慧食堂落地方案',
      uiNote: '学生端碳积分成长树、小份拼餐推荐与院系光盘排行榜界面',
    },
    step6: {
      goal: '在午间模拟就餐与还盘流程中测试光盘识别速度及学生对积分兑换奖励的吸引力',
      feedback: {
        positive: '小份拼盘让女生也能一次吃三个菜不浪费，还盘1秒出积分很有成就感',
        negative: '骨头和汤汁残留在餐盘里时担心被AI误判为未光盘',
        question: '如何避免少数同学为了刷积分把剩菜倒进汤碗或垃圾桶？',
        newIdea: '结合餐盘重量变化+骨刺视觉过滤算法，并设置“光盘盲盒水果券”趣味抽奖',
      },
    },
  },
];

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

  async waitFor(fnExpr, timeoutMs = 45000, pollMs = 250) {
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

  async waitNotBusy(timeoutMs = 120000) {
    await this.waitFor(
      `(() => document.body.dataset.aidtBusy !== '1' && !document.querySelector('.ai-thinking-bar'))()`,
      timeoutMs,
      250
    );
  }

  async screenshot(outFile) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outFile, Buffer.from(data, 'base64'));
  }

  async auditStep(stepLabel) {
    return this.eval(`(() => {
      const vw = window.innerWidth, vh = window.innerHeight;
      const overflowX = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const topbarH = Math.round(document.querySelector('#topbar')?.getBoundingClientRect().height || 0);
      const facH = Math.round(document.querySelector('.facilitator-bar')?.getBoundingClientRect().height || 0);
      const brokenImgs = Array.from(document.querySelectorAll('img')).filter(i => i.complete && i.naturalWidth === 0).map(i => i.src.slice(0, 80));
      const iframes = Array.from(document.querySelectorAll('iframe.artifact-frame')).map((f, idx) => {
        try {
          const doc = f.contentDocument;
          const text = (doc?.body?.innerText || '').trim();
          const fBroken = Array.from(doc?.querySelectorAll('img') || []).filter(i => i.complete && i.naturalWidth === 0).length;
          return { idx, height: Math.round(f.getBoundingClientRect().height), textLen: text.length, brokenImgs: fBroken, snippet: text.slice(0, 120) };
        } catch {
          return { idx, height: 0, textLen: 0, brokenImgs: 0, snippet: '' };
        }
      });
      const smallButtons = Array.from(document.querySelectorAll('button')).filter(b => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.height < 22;
      }).length;
      return { stepLabel: ${JSON.stringify(stepLabel)}, vw, vh, overflowX, topbarH, facH, brokenImgs, iframes, smallButtons };
    })()`);
  }

  async close() {
    try { this.ws.close(); } catch {}
    try { this.chrome.kill('SIGKILL'); } catch {}
    await sleep(200);
    try { fs.rmSync(this.userDataDir, { recursive: true, force: true }); } catch {}
  }
}

async function launchBrowser(viewport) {
  const port = 9450 + Math.floor(Math.random() * 400);
  const userDataDir = `/tmp/aidt-7step-cdp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--remote-allow-origins=*',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    `--window-size=${viewport.width},${viewport.height}`,
    '--force-device-scale-factor=1',
    'about:blank',
  ], { stdio: 'ignore' });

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

async function api(urlPath, body = null, method = null) {
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!res.ok) throw new Error(`HTTP ${res.status} ${urlPath}: ${json.error || text.slice(0, 200)}`);
  return json;
}

async function apiAction(wsId, stepIdx, payload) {
  const res = await api(`/api/workshops/${wsId}/steps/${stepIdx}/action`, payload);
  if (res.jobId) {
    for (let i = 0; i < 180; i++) {
      await sleep(500);
      const j = await api(`/api/jobs/${res.jobId}`);
      if (j.status === 'done') return j.result;
      if (j.status === 'error') throw new Error(j.error || 'Async job failed');
    }
    throw new Error(`Async job timeout for step ${stepIdx} action ${payload.action}`);
  }
  return res;
}

async function gotoStep(cdp, stepNumber1To7) {
  const dataStep = stepNumber1To7 === 7 ? '7' : String(stepNumber1To7 - 1);
  await cdp.eval(`(() => {
    const target = document.querySelector('.stepper-node[data-step="${dataStep}"], .tile[data-step="${dataStep}"]');
    if (target && !target.disabled) { target.click(); return true; }
    return false;
  })()`);
  await sleep(600);
  await cdp.waitNotBusy(60000);
  await sleep(500);
}

async function openWorkshopByTitle(cdp, title, wsId) {
  await cdp.send('Page.navigate', { url: `${BASE_URL}/` });
  await cdp.waitFor(`Boolean(document.querySelector('[data-team-id="${wsId}"]'))`, 20000);
  await sleep(300);
  await cdp.eval(`(() => {
    const el = document.querySelector('[data-card-enter="${wsId}"]') || document.querySelector('[data-team-id="${wsId}"]');
    if (!el) return false;
    el.click();
    return true;
  })()`);
  await cdp.waitFor(`Boolean(document.querySelector('.stepper-bar, .tile[data-step="0"]'))`, 20000);
  await sleep(500);
}

async function runProjectRound(proj) {
  const t0 = Date.now();
  const roundDir = path.join(OUT_ROOT, proj.slug);
  fs.mkdirSync(roundDir, { recursive: true });
  const cdp = await launchBrowser(proj.viewport);
  const audits = [];
  const timings = {};
  let wsId = null;

  try {
    // 0. Lobby & Create Workshop
    const wsCreated = await api('/api/workshops', {
      title: proj.title,
      teamName: proj.team,
      members: proj.members,
    });
    wsId = wsCreated.workshop.id;
    const engine = { port: 11434, model: 'qwen3.5:4b' };

    await cdp.send('Page.navigate', { url: `${BASE_URL}/` });
    await sleep(800);
    try {
      await cdp.waitFor(`Boolean(document.querySelector('[data-team-id="${wsId}"]'))`, 25000);
    } catch (e) {
      const diag = await cdp.eval(`({ url: location.href, len: document.body.innerText.length, sample: document.body.innerText.slice(0, 200), cards: document.querySelectorAll('.team-card').length })`).catch(() => ({}));
      console.error('Lobby diag:', diag, 'consoleErrors:', cdp.consoleErrors, 'pageErrors:', cdp.pageErrors);
      throw e;
    }
    await sleep(500);
    audits.push(await cdp.auditStep('00-lobby'));
    await cdp.screenshot(path.join(roundDir, '00-lobby.png'));

    // Open workshop in UI
    await openWorkshopByTitle(cdp, proj.title, wsId);

    // === STEP 01: 理解挑战 ===
    let stT = Date.now();
    await api(`/api/workshops/${wsId}/steps/0/enter`, { engine });
    await api(`/api/workshops/${wsId}/steps/0/message`, {
      message: `目标用户：${proj.step1.targetUser}。具体场景：${proj.step1.scene}。遇到的问题：${proj.step1.problem}。`,
      engine,
    });
    await apiAction(wsId, 0, { action: 'confirm_step', engine }).catch(() => {});
    timings.step01Ms = Date.now() - stT;
    await openWorkshopByTitle(cdp, proj.title, wsId);
    await gotoStep(cdp, 1);
    audits.push(await cdp.auditStep('01-understand'));
    await cdp.screenshot(path.join(roundDir, '01-understand.png'));

    // === STEP 02: 共情用户 (访谈大纲 + 2 个访谈对象 + 2 张用户发现卡) ===
    stT = Date.now();
    await api(`/api/workshops/${wsId}/steps/1/enter`, { engine });
    await apiAction(wsId, 1, { action: 'confirm_guide' }).catch(() => {});
    await apiAction(wsId, 1, { action: 'add_interview', interviewee: proj.step2.interview1.name });
    let wsCur = (await api(`/api/workshops/${wsId}`)).workshop;
    const iv1Id = wsCur.steps[1].interviews?.[0]?.id;
    if (iv1Id) {
      await apiAction(wsId, 1, {
        action: 'save_interview_transcript',
        interviewId: iv1Id,
        transcript: proj.step2.interview1.transcript,
      });
      await apiAction(wsId, 1, {
        action: 'save_discovery_card',
        interviewId: iv1Id,
        quote: proj.step2.interview1.quote,
        context: proj.step2.interview1.context,
      });
    }
    await apiAction(wsId, 1, { action: 'add_interview', interviewee: proj.step2.interview2.name });
    wsCur = (await api(`/api/workshops/${wsId}`)).workshop;
    const iv2Id = wsCur.steps[1].interviews?.[1]?.id;
    if (iv2Id) {
      await apiAction(wsId, 1, {
        action: 'save_interview_transcript',
        interviewId: iv2Id,
        transcript: proj.step2.interview2.transcript,
      });
      await apiAction(wsId, 1, {
        action: 'save_discovery_card',
        interviewId: iv2Id,
        quote: proj.step2.interview2.quote,
        context: proj.step2.interview2.context,
      });
    }
    await apiAction(wsId, 1, { action: 'confirm_step', engine }).catch(() => {});
    timings.step02Ms = Date.now() - stT;
    await openWorkshopByTitle(cdp, proj.title, wsId);
    await gotoStep(cdp, 2);
    audits.push(await cdp.auditStep('02-empathize'));
    await cdp.screenshot(path.join(roundDir, '02-empathize.png'));

    // === STEP 03: 综合与定义 (多用户画像 + HMW) ===
    stT = Date.now();
    await api(`/api/workshops/${wsId}/steps/2/enter`, { engine });
    await apiAction(wsId, 2, { action: 'synthesize_personas', count: 3, engine });
    wsCur = (await api(`/api/workshops/${wsId}`)).workshop;
    const firstPersonaId = wsCur.steps[2].personaCandidates?.[0]?.id;
    if (firstPersonaId) {
      await apiAction(wsId, 2, { action: 'select_persona_candidate', personaId: firstPersonaId }).catch(() => {});
    }
    await apiAction(wsId, 2, { action: 'confirm_personas_stage' }).catch(() => {});
    await apiAction(wsId, 2, { action: 'regenerate_hmw', engine }).catch(() => {});
    wsCur = (await api(`/api/workshops/${wsId}`)).workshop;
    const hmwChoice = wsCur.steps[2].hmwRewrites?.[0] || `我们如何能够帮${proj.step1.targetUser.slice(0, 14)}解决${proj.step1.problem.slice(0, 18)}？`;
    await apiAction(wsId, 2, { action: 'choose_hmw', value: hmwChoice }).catch(() => {});
    await apiAction(wsId, 2, { action: 'confirm_step', engine }).catch(() => {});
    timings.step03Ms = Date.now() - stT;
    await openWorkshopByTitle(cdp, proj.title, wsId);
    await gotoStep(cdp, 3);
    audits.push(await cdp.auditStep('03-define'));
    await cdp.screenshot(path.join(roundDir, '03-define.png'));

    // === STEP 04: 创意发散 (三轮头脑风暴 + Top 3 创意卡 + 选定 1 个) ===
    stT = Date.now();
    await api(`/api/workshops/${wsId}/steps/3/enter`, { engine });
    await apiAction(wsId, 3, {
      action: 'generate_top3_idea_cards',
      asyncJob: true,
      rawInputs: [
        `${proj.step4.idea}（${proj.step4.usage}）`,
        '社区互助轻量化工具包',
        '语音极简提醒伴侣',
      ],
      engine,
    }).catch(async () => {
      await api(`/api/workshops/${wsId}/steps/3/message`, {
        message: `我们最终选定的核心点子是：${proj.step4.idea}。使用过程：${proj.step4.usage}`,
        engine,
      });
    });
    wsCur = (await api(`/api/workshops/${wsId}`)).workshop;
    const top1Id = wsCur.steps[3].top3Cards?.[0]?.id;
    if (top1Id) {
      await apiAction(wsId, 3, { action: 'select_top3_idea_card', cardId: top1Id }).catch(() => {});
    }
    await apiAction(wsId, 3, { action: 'confirm_step', engine }).catch(() => {});
    timings.step04Ms = Date.now() - stT;
    await openWorkshopByTitle(cdp, proj.title, wsId);
    await gotoStep(cdp, 4);
    audits.push(await cdp.auditStep('04-ideate'));
    await cdp.screenshot(path.join(roundDir, '04-ideate.png'));
    // Also open the Activity Timer Modal to visually capture & verify the 2x Black+Red radial timer!
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('开始第 1 轮 Crazy 8s') || (b.textContent || '').includes('开始'));
      if (btn) { btn.click(); return true; }
      return false;
    })()`).catch(() => {});
    await sleep(600);
    const hasTimerModal = await cdp.eval(`Boolean(document.querySelector('#activity-timer-overlay'))`).catch(() => false);
    if (hasTimerModal) {
      await cdp.screenshot(path.join(roundDir, '04b-activity-timer.png'));
      await cdp.eval(`document.querySelector('#act-btn-close')?.click()`).catch(() => {});
      await sleep(300);
    }

    // === STEP 05: 制作原型 (多类型共存：Storyboard + PPT + 3D + UI) ===
    stT = Date.now();
    await api(`/api/workshops/${wsId}/steps/4/enter`, { engine });
    // 5a. Storyboard V1
    await apiAction(wsId, 4, {
      action: 'regenerate_storyboard_frames',
      count: 6,
      feedback: proj.step5.purpose,
      engine,
    });
    // 5b. PPT V1 (4 slides via LLM)
    await apiAction(wsId, 4, {
      action: 'regenerate_ppt_slides',
      count: 4,
      style: 'modern-deck',
      feedback: proj.step5.pptFeedback,
      engine,
    });
    // 5c. 3D V1
    await api(`/api/workshops/${wsId}/steps/4/generate-3d`, {
      templateId: 'portable-iot-sensor',
      iterationNote: proj.step5.tweak3d,
      engine,
    });
    // 5d. Optional real image generation for PPT Slide 0 & UI V1 (unless --fast-img)
    if (!SKIP_SD_IMAGE) {
      await api(`/api/workshops/${wsId}/steps/4/generate-ppt-slide`, {
        slideIndex: 0,
        totalSlides: 4,
        style: 'modern-deck',
        imagePort: 8090,
        sdParams: { steps: 6, guidanceScale: 2.0, backend: 'auto' },
        engine,
      }).catch(() => {});
      await api(`/api/workshops/${wsId}/steps/4/generate-image`, {
        prototypeType: 0,
        scenario: 'app',
        style: 'modern-ui',
        iterationNote: proj.step5.uiNote,
        imagePort: 8090,
        steps: 6,
        sdParams: { steps: 6, guidanceScale: 2.0, backend: 'auto' },
        engine,
      }).catch(() => {});
    }
    await apiAction(wsId, 4, { action: 'confirm_step', engine }).catch(() => {});
    timings.step05Ms = Date.now() - stT;
    await openWorkshopByTitle(cdp, proj.title, wsId);
    await gotoStep(cdp, 5);
    await sleep(600);
    audits.push(await cdp.auditStep('05-prototype'));
    await cdp.screenshot(path.join(roundDir, '05-prototype.png'));

    // === STEP 06: 用户测试 (测试清单 + 四象限反馈网格) ===
    stT = Date.now();
    await api(`/api/workshops/${wsId}/steps/5/enter`, { engine });
    await api(`/api/workshops/${wsId}/steps/5/message`, {
      message: `测试目标：${proj.step6.goal}。做得好+：${proj.step6.feedback.positive}。待改进△：${proj.step6.feedback.negative}。新问题?：${proj.step6.feedback.question}。新点子💡：${proj.step6.feedback.newIdea}。`,
      engine,
    });
    await apiAction(wsId, 5, { action: 'confirm_test_materials' }).catch(() => {});
    await apiAction(wsId, 5, { action: 'confirm_step', engine }).catch(() => {});
    timings.step06Ms = Date.now() - stT;
    await openWorkshopByTitle(cdp, proj.title, wsId);
    await gotoStep(cdp, 6);
    audits.push(await cdp.auditStep('06-test'));
    await cdp.screenshot(path.join(roundDir, '06-test.png'));

    // === STEP 07: 项目总结与汇报 ===
    stT = Date.now();
    await api(`/api/workshops/${wsId}/report/generate`, { mode: 'fast', engine }).catch(async () => {
      await api(`/api/workshops/${wsId}/report/generate`, { engine });
    });
    await api(`/api/workshops/${wsId}/report`, { confirm: true }, 'PUT').catch(() => {});
    timings.step07Ms = Date.now() - stT;
    await openWorkshopByTitle(cdp, proj.title, wsId);
    await gotoStep(cdp, 7);
    await sleep(600);
    audits.push(await cdp.auditStep('07-report'));
    await cdp.screenshot(path.join(roundDir, '07-report.png'));

    // Export complete final outputs of all 7 steps
    const finalWs = (await api(`/api/workshops/${wsId}`)).workshop;
    const summaryOutputs = {
      round: proj.id,
      project: proj.title,
      team: proj.team,
      viewport: proj.viewport,
      totalElapsedMs: Date.now() - t0,
      timings,
      consoleErrors: cdp.consoleErrors,
      pageErrors: cdp.pageErrors,
      httpErrors: cdp.httpErrors,
      audits,
      steps: {
        step01: { confirmed: finalWs.steps[0]?.confirmed, fields: finalWs.steps[0]?.fields },
        step02: {
          confirmed: finalWs.steps[1]?.confirmed,
          interviewCount: finalWs.steps[1]?.interviews?.length || 0,
          interviews: (finalWs.steps[1]?.interviews || []).map((iv) => ({
            interviewee: iv.interviewee,
            selectedQuote: iv.selectedQuote,
            context: iv.context,
          })),
          fields: finalWs.steps[1]?.fields,
        },
        step03: {
          confirmed: finalWs.steps[2]?.confirmed,
          personaCount: finalWs.steps[2]?.personaCandidates?.length || 0,
          personaChosen: finalWs.steps[2]?.personaChosen,
          hmwChoice: finalWs.steps[2]?.hmwChoice,
          fields: finalWs.steps[2]?.fields,
        },
        step04: {
          confirmed: finalWs.steps[3]?.confirmed,
          top3Count: finalWs.steps[3]?.top3Cards?.length || 0,
          selectedTop3Id: finalWs.steps[3]?.selectedTop3Id,
          fields: finalWs.steps[3]?.fields,
        },
        step05: {
          confirmed: finalWs.steps[4]?.confirmed,
          storyboardCount: finalWs.steps[4]?.storyboardGallery?.length || 0,
          pptCount: finalWs.steps[4]?.pptGallery?.length || 0,
          pptTitle: finalWs.steps[4]?.pptTitle,
          pptSlideCount: finalWs.steps[4]?.pptSlides?.length || 0,
          uiCount: finalWs.steps[4]?.prototypeGallery?.length || 0,
          forma3dCount: finalWs.steps[4]?.forma3dGallery?.length || 0,
          fields: finalWs.steps[4]?.fields,
        },
        step06: {
          confirmed: finalWs.steps[5]?.confirmed,
          feedbackGrid: finalWs.steps[5]?.feedbackGrid,
          fields: finalWs.steps[5]?.fields,
        },
        step07: {
          reportConfirmed: finalWs.report?.confirmed,
          reportLength: (finalWs.report?.markdown || '').length,
          reportPreview: (finalWs.report?.markdown || '').slice(0, 600),
        },
      },
    };

    fs.writeFileSync(path.join(roundDir, 'outputs.json'), JSON.stringify(summaryOutputs, null, 2));
    const mdLines = [
      `# 第 ${proj.id} 轮 E2E 七步全流程输出报告：${proj.title}`,
      `- 小组：${proj.team}（${proj.members}）`,
      `- 视口：${proj.viewport.width}×${proj.viewport.height} · 总耗时：${(summaryOutputs.totalElapsedMs / 1000).toFixed(1)}s`,
      `- 控制台错误：${cdp.consoleErrors.length} · 页面异常：${cdp.pageErrors.length} · HTTP >=400：${cdp.httpErrors.length}`,
      '',
      `## Step 01 · 理解挑战（confirmed=${summaryOutputs.steps.step01.confirmed}）`,
      '```json',
      JSON.stringify(summaryOutputs.steps.step01.fields, null, 2),
      '```',
      '',
      `## Step 02 · 共情用户（${summaryOutputs.steps.step02.interviewCount} 场访谈）`,
      '```json',
      JSON.stringify(summaryOutputs.steps.step02.interviews, null, 2),
      '```',
      '',
      `## Step 03 · 综合与定义（${summaryOutputs.steps.step03.personaCount} 个候选画像）`,
      `- 选定画像：${summaryOutputs.steps.step03.personaChosen || '无'}`,
      `- HMW 定义：${summaryOutputs.steps.step03.hmwChoice || '无'}`,
      '',
      `## Step 04 · 创意发散（Top3 卡片数：${summaryOutputs.steps.step04.top3Count}）`,
      '```json',
      JSON.stringify(summaryOutputs.steps.step04.fields, null, 2),
      '```',
      '',
      `## Step 05 · 制作原型（Storyboard=${summaryOutputs.steps.step05.storyboardCount}, PPT=${summaryOutputs.steps.step05.pptCount}, UI=${summaryOutputs.steps.step05.uiCount}, 3D=${summaryOutputs.steps.step05.forma3dCount}）`,
      `- PPT 标题：${summaryOutputs.steps.step05.pptTitle || '无'}（${summaryOutputs.steps.step05.pptSlideCount} 页）`,
      '',
      `## Step 06 · 用户测试`,
      '```json',
      JSON.stringify(summaryOutputs.steps.step06.feedbackGrid || summaryOutputs.steps.step06.fields, null, 2),
      '```',
      '',
      `## Step 07 · 项目总结报告（${summaryOutputs.steps.step07.reportLength} 字）`,
      '',
      finalWs.report?.markdown || '（未生成报告）',
    ];
    fs.writeFileSync(path.join(roundDir, 'step-outputs.md'), mdLines.join('\n'));

    console.log(
      `[Round ${proj.id}] DONE (${(summaryOutputs.totalElapsedMs / 1000).toFixed(1)}s) | ` +
      `err(console=${cdp.consoleErrors.length},page=${cdp.pageErrors.length},http=${cdp.httpErrors.length}) | ` +
      `S2iv=${summaryOutputs.steps.step02.interviewCount} S3p=${summaryOutputs.steps.step03.personaCount} ` +
      `S4top3=${summaryOutputs.steps.step04.top3Count} S5(sb=${summaryOutputs.steps.step05.storyboardCount},ppt=${summaryOutputs.steps.step05.pptCount},ui=${summaryOutputs.steps.step05.uiCount},3d=${summaryOutputs.steps.step05.forma3dCount}) ` +
      `S7len=${summaryOutputs.steps.step07.reportLength}`
    );
    return summaryOutputs;
  } finally {
    await cdp.close();
    if (wsId && !KEEP_WS) {
      await api(`/api/workshops/${wsId}`, null, 'DELETE').catch(() => {});
    }
  }
}

async function main() {
  const targets = ROUND_ARG === 'all'
    ? PROJECTS
    : PROJECTS.filter((p) => ROUND_ARG.split(',').map(Number).includes(p.id));
  if (!targets.length) throw new Error(`Invalid --round ${ROUND_ARG}`);
  for (const p of targets) {
    await runProjectRound(p);
  }
}

main().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
