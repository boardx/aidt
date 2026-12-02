use crate::ollama;
use chrono::Utc;
use serde_json::{json, Map, Value};

pub const STEP_REQUIRED: [&[&str]; 6] = [
    &["目标用户", "具体场景", "遇到的问题"],
    &["访谈对象", "想了解什么"],
    &["画像名称", "核心需求", "目标用户", "具体场景", "核心阻碍", "期望结果"],
    &["一句话点子", "使用过程", "最想验证什么"],
    &["原型用途", "展示图说明"],
    &["测试目标", "现场反馈", "本轮改进"],
];

pub const STEP_ARTIFACT_INDEXES: [&[usize]; 6] = [
    &[0],
    &[1, 2],
    &[3, 4],
    &[5],
    &[6],
    &[7, 8, 9],
];

const AIDT_SYSTEM: &str = "你是中国传媒大学设计思维学院 AIDT 七步工作坊的「现场引导师」。\
学生小组正围坐在实体工作桌旁，手边有便利贴和大白板，这台电脑放在桌面上作为你们的实时语音引导师。\
请只使用自然、亲切、适合现场口头播报的中文回复（每次 2-4 句，简洁有力）。\
严格区分学生提交的真实材料、推论与待核实项；不要编造未发生的访谈原话或实测结论。";

pub fn scamper_base_prompt(method: &str) -> &'static str {
    match method {
        "S · 替换" => "可以换掉哪一个人、工具或环节？",
        "C · 组合" => "可以把哪两种做法合在一起？",
        "A · 借鉴" => "其他场景有什么做法可借来试？",
        "M · 调整" => "可以改变哪个环节的时长、形式或规模？",
        "P · 转作他用" => "已有材料还可以怎么用？",
        "E · 去除" => "去掉哪一步或限制，用户仍能完成任务？",
        "R · 反转或重排" => "交换角色或调整顺序会怎样？",
        _ => "可以从这个角度怎么改造当前点子？",
    }
}

pub fn is_unlocked(ws: &Value, step_index: usize) -> bool {
    if step_index == 0 || step_index == 6 {
        return true;
    }
    let limit = if step_index == 7 { 6 } else { step_index.min(6) };
    let Some(steps) = ws.get("steps").and_then(|v| v.as_array()) else {
        return false;
    };
    for i in 0..limit {
        let confirmed = steps
            .get(i)
            .and_then(|s| s.get("confirmed"))
            .and_then(|b| b.as_bool())
            .unwrap_or(false);
        if !confirmed {
            return false;
        }
    }
    true
}

pub fn invalidate_downstream(ws: &mut Value, changed_step_index: usize) {
    let saved_arr = ws
        .pointer("/artifacts/saved")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    if let Some(steps) = ws.get_mut("steps").and_then(|v| v.as_array_mut()) {
        for j in (changed_step_index + 1)..6 {
            if let Some(st) = steps.get_mut(j) {
                let has_fields = st
                    .get("fields")
                    .and_then(|f| f.as_object())
                    .map(|m| !m.is_empty())
                    .unwrap_or(false);
                let has_notes = st
                    .get("notes")
                    .and_then(|n| n.as_array())
                    .map(|a| !a.is_empty())
                    .unwrap_or(false);
                let has_art = STEP_ARTIFACT_INDEXES[j]
                    .iter()
                    .any(|&idx| saved_arr.get(idx).map(|v| !v.is_null()).unwrap_or(false));
                if let Some(obj) = st.as_object_mut() {
                    obj.insert("confirmed".to_string(), json!(false));
                    if has_fields || has_notes || has_art {
                        obj.insert("needsReview".to_string(), json!(true));
                    }
                }
            }
        }
    }
    if let Some(rep) = ws.get_mut("report").and_then(|v| v.as_object_mut()) {
        rep.insert("confirmed".to_string(), json!(false));
    }
}

pub fn sync_step_handoff(ws: &mut Value, step_index: usize) {
    if step_index == 2 {
        let s0_confirmed = ws
            .pointer("/steps/0/confirmed")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        if s0_confirmed {
            let who = ws.pointer("/steps/0/fields/目标用户").and_then(|v| v.as_str()).map(String::from);
            let scene = ws.pointer("/steps/0/fields/具体场景").and_then(|v| v.as_str()).map(String::from);
            if let Some(fields) = ws.pointer_mut("/steps/2/fields").and_then(|v| v.as_object_mut()) {
                if !fields.contains_key("目标用户") {
                    if let Some(w) = who {
                        fields.insert("目标用户".to_string(), json!(w));
                    }
                }
                if !fields.contains_key("具体场景") {
                    if let Some(s) = scene {
                        fields.insert("具体场景".to_string(), json!(s));
                    }
                }
            }
        }
    }
}

fn get_field(st: &Value, key: &str) -> String {
    st.pointer(&format!("/fields/{key}"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string()
}

fn set_field(st: &mut Value, key: &str, val: &str) {
    if let Some(fields) = st.get_mut("fields").and_then(|v| v.as_object_mut()) {
        fields.insert(key.to_string(), json!(val));
    }
}

fn push_note(st: &mut Value, value: &str, reply: &str, ai_powered: bool) {
    if let Some(notes) = st.get_mut("notes").and_then(|v| v.as_array_mut()) {
        notes.push(json!({
            "value": value,
            "reply": reply,
            "aiPowered": ai_powered,
            "timestamp": Utc::now().to_rfc3339()
        }));
    }
}

fn parse_explicit_fields(value: &str, allowed: &[&str]) -> Vec<(String, String)> {
    let mut out = Vec::new();
    for line in value.split(|c| c == '\n' || c == '；' || c == ';') {
        let stmt = line.trim().trim_start_matches('-').trim_start_matches('•').trim();
        for &label in allowed {
            if let Some(rem) = stmt.strip_prefix(label) {
                let rem = rem.trim();
                let (explicit, rest) = if let Some(r) = rem.strip_prefix('：').or_else(|| rem.strip_prefix(':')) {
                    (true, r)
                } else if let Some(r) = rem.strip_prefix('为') {
                    (true, r)
                } else if rem.starts_with('是') && !rem.starts_with("是什么") {
                    (true, &rem['是'.len_utf8()..])
                } else {
                    (false, rem)
                };
                let detail = rest.trim().trim_end_matches(|c| c == '。' || c == '！').trim();
                if !explicit
                    && (detail.starts_with('吗')
                        || detail.starts_with('呢')
                        || detail.starts_with('？')
                        || detail.starts_with('?')
                        || detail.starts_with("怎么")
                        || detail.starts_with("如何")
                        || detail.starts_with("是什么")
                        || detail.ends_with('？')
                        || detail.ends_with('?'))
                {
                    continue;
                }
                if !detail.is_empty()
                    && !matches!(detail, "无" | "不知道" | "待补" | "待补充" | "暂无" | "未提供")
                {
                    out.push((label.to_string(), detail.to_string()));
                }
                break;
            }
        }
    }
    out
}

async fn extract_fields_with_llm(
    value: &str,
    required: &[&str],
    existing: &Value,
    step_name: &str,
    model: &str,
    port: u16,
) -> Vec<(String, String)> {
    if model.trim().is_empty() {
        return Vec::new();
    }
    let missing: Vec<&str> = required
        .iter()
        .copied()
        .filter(|k| existing.get(*k).and_then(|v| v.as_str()).unwrap_or("").is_empty())
        .collect();
    if missing.is_empty() {
        return Vec::new();
    }
    let mut props = Map::new();
    for k in &missing {
        props.insert((*k).to_string(), json!({ "type": "string" }));
    }
    let schema = json!({
        "type": "object",
        "properties": props,
        "required": missing,
        "additionalProperties": false
    });
    let prompt = format!(
        "当前步骤：{step_name}。\n已收集信息：{existing}\n待提取字段：{}\n学生发言：「{value}」\n请只从学生发言中提取明确给出的待提取字段。如果某字段未提及或只是提问，返回空字符串 \"\"，不要编造。",
        missing.join("、")
    );
    if let Ok(parsed) = ollama::generate_json(model, port, AIDT_SYSTEM, &prompt, schema, 0.1, 400).await {
        let mut out = Vec::new();
        for k in missing {
            if let Some(v) = parsed.get(k).and_then(|x| x.as_str()) {
                let v = v.trim();
                if !v.is_empty() && !matches!(v, "无" | "未知" | "未提及" | "待补" | "待补充" | "暂无" | "空") {
                    out.push((k.to_string(), v.to_string()));
                }
            }
        }
        return out;
    }
    Vec::new()
}

pub async fn generate_step1_candidates(fields: &Value, model: &str, port: u16) -> (Vec<String>, bool) {
    let who = fields.get("目标用户").and_then(|v| v.as_str()).unwrap_or("");
    let scene = fields.get("具体场景").and_then(|v| v.as_str()).unwrap_or("");
    let prob = fields.get("遇到的问题").and_then(|v| v.as_str()).unwrap_or("");
    let fallback = vec![
        format!("{who}在{scene}时，如何应对「{prob}」？"),
        format!("在{scene}中，{who}需要哪些信息来判断如何处理「{prob}」？"),
        format!("当「{prob}」发生时，{who}如何协调各方并决定先处理什么？"),
    ];
    if model.trim().is_empty() {
        return (fallback, false);
    }
    let schema = json!({
        "type": "object",
        "required": ["candidates"],
        "additionalProperties": false,
        "properties": {
            "candidates": { "type": "array", "items": { "type": "string" } }
        }
    });
    let prompt = format!(
        "请根据以下小组讨论材料，从三个不同的设计研究角度，生成 3 个简洁、可实地研究的设计思维候选命题（每个 18-40 字，以问号结尾）：\n- 目标用户：{who}\n- 具体场景：{scene}\n- 遇到的问题：{prob}"
    );
    if let Ok(res) = ollama::generate_json(model, port, AIDT_SYSTEM, &prompt, schema, 0.4, 400).await {
        let list: Vec<String> = res
            .get("candidates")
            .and_then(|v| v.as_array())
            .map(|a| {
                a.iter()
                    .filter_map(|x| x.as_str().map(|s| s.trim().to_string()))
                    .filter(|s| !s.is_empty())
                    .take(3)
                    .collect()
            })
            .unwrap_or_default();
        if list.len() == 3 {
            return (list, true);
        }
    }
    (fallback, false)
}

pub async fn generate_step2_guide(
    topic: &str,
    interviewee: &str,
    goal: &str,
    student_q: &str,
    model: &str,
    port: u16,
) -> (Value, bool) {
    let prefix = if student_q.is_empty() {
        String::new()
    } else {
        format!("{student_q}\n")
    };
    let fallback = json!({
        "主要问题": format!(
            "{prefix}请回忆一次与「{}」相关的实际经历，当时发生了什么？\n关于「{goal}」，你当时依据什么做出判断并采取行动？\n整个过程中最让你犹豫或费力的环节是什么？",
            if topic.is_empty() { "本轮命题" } else { topic }
        ),
        "扩展问题": "有哪些特殊情况会让你改变原来的做法？\n当时还有哪些人参与？如果信息不够，你会向谁确认？\n如果回看那次经历，你最希望提前知道什么信息？"
    });
    if model.trim().is_empty() {
        return (fallback, false);
    }
    let schema = json!({
        "type": "object",
        "required": ["main_questions", "followup_questions"],
        "additionalProperties": false,
        "properties": {
            "main_questions": { "type": "array", "items": { "type": "string" } },
            "followup_questions": { "type": "array", "items": { "type": "string" } }
        }
    });
    let prompt = format!(
        "请为设计思维共情访谈拟定两栏访谈提纲：\n- 本轮命题：{topic}\n- 访谈对象：{interviewee}\n- 想了解什么：{goal}\n{}要求：main_questions 给出 3 条开放式主要问题，followup_questions 给出 3 条深入追问的扩展问题，均不带编号前缀。",
        if student_q.is_empty() { String::new() } else { format!("- 学生拟题（请保留并融入主要问题第一条）：{student_q}\n") }
    );
    if let Ok(res) = ollama::generate_json(model, port, AIDT_SYSTEM, &prompt, schema, 0.35, 600).await {
        let mut main: Vec<String> = res
            .get("main_questions")
            .and_then(|v| v.as_array())
            .map(|a| a.iter().filter_map(|x| x.as_str().map(|s| s.trim().to_string())).filter(|s| !s.is_empty()).collect())
            .unwrap_or_default();
        let follow: Vec<String> = res
            .get("followup_questions")
            .and_then(|v| v.as_array())
            .map(|a| a.iter().filter_map(|x| x.as_str().map(|s| s.trim().to_string())).filter(|s| !s.is_empty()).collect())
            .unwrap_or_default();
        if main.len() >= 2 && follow.len() >= 2 {
            if !student_q.is_empty() {
                main.insert(0, student_q.to_string());
            }
            return (
                json!({
                    "主要问题": main.join("\n"),
                    "扩展问题": follow.join("\n")
                }),
                true,
            );
        }
    }
    (fallback, false)
}

pub async fn extract_interview_quotes(
    transcript: &str,
    topic: &str,
    interviewee: &str,
    model: &str,
    port: u16,
) -> (Vec<String>, bool) {
    let fallback = || -> Vec<String> {
        let segs: Vec<String> = transcript
            .split(|c| matches!(c, '。' | '！' | '？' | '!' | '?' | ';' | '；' | '\n'))
            .map(|s| s.trim().to_string())
            .filter(|s| s.chars().count() >= 6)
            .take(4)
            .collect();
        if segs.is_empty() {
            vec![transcript.trim().to_string()]
        } else {
            segs
        }
    };

    if model.trim().is_empty() {
        return (fallback(), false);
    }
    let schema = json!({
        "type": "object",
        "required": ["quotes"],
        "additionalProperties": false,
        "properties": {
            "quotes": { "type": "array", "items": { "type": "string" } }
        }
    });
    let prompt = format!(
        "请从以下真实访谈记录中提炼 3 到 5 句最具代表性的受访者原话（严格忠实于原文，不要编造未说过的句子）：\n- 本轮命题：{topic}\n- 受访对象：{interviewee}\n- 访谈记录：{transcript}"
    );
    if let Ok(res) = ollama::generate_json(model, port, AIDT_SYSTEM, &prompt, schema, 0.2, 500).await {
        let quotes: Vec<String> = res
            .get("quotes")
            .and_then(|v| v.as_array())
            .map(|a| a.iter().filter_map(|x| x.as_str().map(|s| s.trim().to_string())).filter(|s| !s.is_empty()).take(5).collect())
            .unwrap_or_default();
        if !quotes.is_empty() {
            return (quotes, true);
        }
    }
    (fallback(), false)
}

pub async fn generate_persona_details(ws: &Value, focus: &str, model: &str, port: u16) -> (Value, bool) {
    let s1 = ws.pointer("/steps/0/fields").cloned().unwrap_or_else(|| json!({}));
    let s2 = ws.pointer("/steps/1/fields").cloned().unwrap_or_else(|| json!({}));
    let s3 = ws.pointer("/steps/2/fields").cloned().unwrap_or_else(|| json!({}));
    let who = s3.get("目标用户").or_else(|| s1.get("目标用户")).and_then(|v| v.as_str()).unwrap_or("典型用户");
    let need = s3.get("核心需求").and_then(|v| v.as_str()).unwrap_or("高效完成关键任务");
    let prob = s1.get("遇到的问题").and_then(|v| v.as_str()).unwrap_or("关键信息分散");

    let fallback = json!({
        "职位": s2.get("访谈对象").and_then(|v| v.as_str()).unwrap_or(who),
        "行业": "工作坊研究场景",
        "区域": "调研现场",
        "用户描述": [who, format!("关注：{need}"), format!("侧重：{focus}"), "依赖现场协作确认", "面临时间资源约束", "待补充访谈特征"],
        "目标和需求": [need, "提前识别风险变化", "减少反复沟通成本", "获得清晰决策依据", "明确责任确认路径", "保留可追溯记录"],
        "行为与偏好": ["先查看现状与记录", "按轻重缓急排序", "异常优先找关键人", "偏好直观可视呈现", "重视交接清晰", "待补充更多观察"],
        "痛点和挑战": [prob, "突发变化判断紧", "沟通口径不一致", "缺少明确确认依据", "交接环节易遗漏", "临时调整影响交付"],
        "动机": ["保障核心任务完成", "减少失误与返工", "提升团队协作效率", "降低应急压力", "让决策有据可依", "改善日常体验"],
        "影响因素": ["可用资源与窗口", "任务截止时间", "信息更新时效", "团队分工权限", "现场突发状况", "现有工具流程"]
    });
    if model.trim().is_empty() {
        return (fallback, false);
    }
    let schema = json!({
        "type": "object",
        "required": ["职位", "行业", "区域", "用户描述", "目标和需求", "行为与偏好", "痛点和挑战", "动机", "影响因素"],
        "additionalProperties": false,
        "properties": {
            "职位": { "type": "string" },
            "行业": { "type": "string" },
            "区域": { "type": "string" },
            "用户描述": { "type": "array", "items": { "type": "string" } },
            "目标和需求": { "type": "array", "items": { "type": "string" } },
            "行为与偏好": { "type": "array", "items": { "type": "string" } },
            "痛点和挑战": { "type": "array", "items": { "type": "string" } },
            "动机": { "type": "array", "items": { "type": "string" } },
            "影响因素": { "type": "array", "items": { "type": "string" } }
        }
    });
    let prompt = format!(
        "请根据以下调研证据生成用户画像卡 6 个便签板块（每板块 6 条，每条 4-12 字）及职位、行业、区域：\n- 画像侧重点：{focus}\n- 目标用户：{who}\n- 核心需求：{need}\n- 遇到的问题：{prob}\n- 访谈原话：{}",
        s2.get("一句原话").and_then(|v| v.as_str()).unwrap_or("")
    );
    if let Ok(res) = ollama::generate_json(model, port, AIDT_SYSTEM, &prompt, schema, 0.35, 900).await {
        if res.get("用户描述").and_then(|v| v.as_array()).map(|a| a.len() >= 3).unwrap_or(false) {
            return (res, true);
        }
    }
    (fallback, false)
}

pub async fn generate_hmw_rewrites(fields: &Value, original: &str, model: &str, port: u16) -> (Vec<String>, bool) {
    let who = fields.get("目标用户").and_then(|v| v.as_str()).unwrap_or("目标用户");
    let scene = fields.get("具体场景").and_then(|v| v.as_str()).unwrap_or("关键场景");
    let barrier = fields.get("核心阻碍").and_then(|v| v.as_str()).unwrap_or("核心阻碍");
    let result = fields.get("期望结果").and_then(|v| v.as_str()).unwrap_or("期望结果");
    let fallback = vec![
        format!("我们如何帮助{who}在{scene}中克服{barrier}，从而{result}？"),
        format!("在{scene}中，我们如何让{who}更容易{result}？"),
        format!("面对{barrier}，我们如何支持{who}在{scene}中{result}？"),
    ];
    if model.trim().is_empty() {
        return (fallback, false);
    }
    let schema = json!({
        "type": "object",
        "required": ["rewrites"],
        "additionalProperties": false,
        "properties": { "rewrites": { "type": "array", "items": { "type": "string" } } }
    });
    let prompt = format!(
        "学生提交了 HMW 原稿：「{original}」\n要素：用户={who}；场景={scene}；阻碍={barrier}；期望={result}。\n请提供 3 个开放式 HMW 改写版本（以问号结尾）。"
    );
    if let Ok(res) = ollama::generate_json(model, port, AIDT_SYSTEM, &prompt, schema, 0.4, 400).await {
        let list: Vec<String> = res
            .get("rewrites")
            .and_then(|v| v.as_array())
            .map(|a| a.iter().filter_map(|x| x.as_str().map(|s| s.trim().to_string())).filter(|s| !s.is_empty()).take(3).collect())
            .unwrap_or_default();
        if list.len() == 3 {
            return (list, true);
        }
    }
    (fallback, false)
}

pub async fn generate_scamper_question(seed: &str, method: &str, hmw: &str, model: &str, port: u16) -> (String, bool) {
    let base = scamper_base_prompt(method);
    if model.trim().is_empty() || seed.is_empty() {
        return (format!("{method}：{base}"), false);
    }
    let prompt = format!(
        "本轮 HMW：{hmw}\n当前改造起点点子：「{seed}」\n所选 SCAMPER 维度：{method}（思路：{base}）\n请针对这个点子只提出 1 个具体、有启发性的追问（30-60 字）。"
    );
    if let Ok(text) = ollama::generate_text(model, port, AIDT_SYSTEM, &prompt, None, 0.5, 160).await {
        if !text.is_empty() {
            return (text, true);
        }
    }
    (format!("{method}：{base}"), false)
}

pub async fn generate_storyboard_panels(ws: &Value, model: &str, port: u16) -> (Vec<Value>, bool) {
    let s1 = ws.pointer("/steps/0/fields").cloned().unwrap_or_else(|| json!({}));
    let s4 = ws.pointer("/steps/3/fields").cloned().unwrap_or_else(|| json!({}));
    let s5 = ws.pointer("/steps/4/fields").cloned().unwrap_or_else(|| json!({}));
    let fallback = vec![
        json!({ "title": "01 · 场景开启", "desc": "日常任务即将开始" }),
        json!({ "title": "02 · 发现变化", "desc": "关键条件突然收紧" }),
        json!({ "title": "03 · 陷入两难", "desc": "原有方式难以确认" }),
        json!({ "title": "04 · 打开方案", "desc": "启用入选创新点子" }),
        json!({ "title": "05 · 核对关键项", "desc": "区分优先与可调项" }),
        json!({ "title": "06 · 找到可行窗口", "desc": "比对备选与影响" }),
        json!({ "title": "07 · 双方共同确认", "desc": "明确确认人与记录" }),
        json!({ "title": "08 · 按新计划执行", "desc": "任务顺利推进" }),
        json!({ "title": "09 · 完成并复盘", "desc": "结果留痕便于验证" }),
    ];
    if model.trim().is_empty() {
        return (fallback, false);
    }
    let schema = json!({
        "type": "object",
        "required": ["panels"],
        "additionalProperties": false,
        "properties": {
            "panels": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["title", "desc"],
                    "additionalProperties": false,
                    "properties": { "title": { "type": "string" }, "desc": { "type": "string" } }
                }
            }
        }
    });
    let prompt = format!(
        "请为设计思维原型撰写九宫格故事板分镜（共 9 格，每格 title 不超 12 字、desc 不超 14 字）：\n- 场景：{}\n- 入选点子：{}\n- 原型用途：{}\n- 展示图说明：{}",
        s1.get("具体场景").and_then(|v| v.as_str()).unwrap_or(""),
        s4.get("一句话点子").and_then(|v| v.as_str()).unwrap_or(""),
        s5.get("原型用途").and_then(|v| v.as_str()).unwrap_or(""),
        s5.get("展示图说明").and_then(|v| v.as_str()).unwrap_or("")
    );
    if let Ok(res) = ollama::generate_json(model, port, AIDT_SYSTEM, &prompt, schema, 0.35, 700).await {
        if let Some(arr) = res.get("panels").and_then(|v| v.as_array()) {
            if arr.len() >= 9 {
                return (arr.iter().take(9).cloned().collect(), true);
            }
        }
    }
    (fallback, false)
}

pub async fn generate_feedback_synthesis(ws: &Value, model: &str, port: u16) -> (Value, bool) {
    let s6 = ws.pointer("/steps/5/fields").cloned().unwrap_or_else(|| json!({}));
    let fb = s6.get("现场反馈").and_then(|v| v.as_str()).unwrap_or("");
    let imp = s6.get("本轮改进").and_then(|v| v.as_str()).unwrap_or("");
    let fallback = json!({
        "positive": format!("现场记录：{}", if fb.is_empty() { "用户认可核心流程方向" } else { fb }),
        "negative": "待核对：部分状态或操作提示仍易混淆",
        "question": "待追问：确认权限与边界条件是否清晰？",
        "newIdea": if imp.is_empty() { "备选：前置展示关键约束".to_string() } else { format!("改进方向：{imp}") }
    });
    if model.trim().is_empty() || fb.is_empty() {
        return (fallback, false);
    }
    let schema = json!({
        "type": "object",
        "required": ["positive", "negative", "question", "newIdea"],
        "additionalProperties": false,
        "properties": {
            "positive": { "type": "string" },
            "negative": { "type": "string" },
            "question": { "type": "string" },
            "newIdea": { "type": "string" }
        }
    });
    let prompt = format!("请将现场反馈整理进四格反馈表（严禁编造）：\n- 现场反馈：{fb}\n- 本轮改进：{imp}");
    if let Ok(res) = ollama::generate_json(model, port, AIDT_SYSTEM, &prompt, schema, 0.25, 450).await {
        if res.get("positive").and_then(|v| v.as_str()).is_some() {
            return (res, true);
        }
    }
    (fallback, false)
}

pub async fn process_step_message(
    ws: &mut Value,
    step_index: usize,
    raw_value: &str,
    model: &str,
    port: u16,
) -> Result<Value, String> {
    if !is_unlocked(ws, step_index) {
        return Err(format!("请先完成并确认第 0{step_index} 步，再进入当前步骤。"));
    }
    let value = raw_value.trim();
    if value.is_empty() {
        return Err("请输入内容后再发送。".to_string());
    }

    // Step 04 custom Crazy 8s / SCAMPER / Usage / Test flow
    if step_index == 3 {
        let st = ws.pointer_mut("/steps/3").ok_or("步骤不存在")?;
        let phase = st.pointer("/ideas/phase").and_then(|v| v.as_str()).unwrap_or("start").to_string();
        let field = match phase.as_str() {
            "sketch" => "速写点子",
            "scamper" => "改造点子",
            "usage" => "使用过程",
            "test" => "最想验证什么",
            _ => return Ok(json!({ "reply": "请先在卡片中选择当前阶段操作。", "aiPowered": false })),
        };
        let detail = value
            .strip_prefix(&format!("{field}："))
            .or_else(|| value.strip_prefix(&format!("{field}:")))
            .unwrap_or(value)
            .trim();
        if detail.is_empty() {
            return Err("请输入具体内容。".to_string());
        }
        let reply = match phase.as_str() {
            "sketch" => {
                if let Some(arr) = st.pointer_mut("/ideas/sketches").and_then(|v| v.as_array_mut()) {
                    arr.push(json!(detail));
                }
                "已记录这一项速写点子。可继续分享其他速写，或选一个作为 SCAMPER 改造起点。".to_string()
            }
            "scamper" => {
                let method = st.pointer("/ideas/method").and_then(|v| v.as_str()).unwrap_or("S · 替换").to_string();
                if let Some(arr) = st.pointer_mut("/ideas/variants").and_then(|v| v.as_array_mut()) {
                    arr.push(json!({ "method": method, "detail": detail }));
                }
                format!("已记录「{method}」的改造变体。可换一个 SCAMPER 维度继续深化，或点击进入小组投票。")
            }
            "usage" => {
                set_field(st, "使用过程", detail);
                st["ideas"]["phase"] = json!("test");
                "已记录使用过程。请再提交一个「最想验证什么」，说明原型要验证的核心问题。".to_string()
            }
            _ => {
                set_field(st, "最想验证什么", detail);
                st["ideas"]["phase"] = json!("ready");
                st["canConfirm"] = json!(true);
                "资料齐备。确认后，右侧会输出点子描述单（4-1），并解锁第 05 步「制作原型」。".to_string()
            }
        };
        push_note(st, value, &reply, false);
        return Ok(json!({ "reply": reply, "aiPowered": false }));
    }

    // Special commands
    let confirmed = ws.pointer(&format!("/steps/{step_index}/confirmed")).and_then(|v| v.as_bool()).unwrap_or(false);
    if !confirmed {
        if step_index == 0 {
            if let Some(rest) = value.strip_prefix("自拟命题：").or_else(|| value.strip_prefix("自拟命题:")) {
                let custom = rest.trim();
                if !custom.is_empty() {
                    let st = ws.pointer_mut("/steps/0").unwrap();
                    if let Some(arr) = st.get_mut("candidates").and_then(|v| v.as_array_mut()) {
                        if arr.len() >= 4 {
                            arr[3] = json!(custom);
                        } else {
                            arr.push(json!(custom));
                        }
                        let reply = "已更新候选命题。请点击下方按钮选定要确认的本轮命题。";
                        push_note(st, value, reply, false);
                        return Ok(json!({ "reply": reply, "aiPowered": false }));
                    }
                }
            }
        }
        if step_index == 1 {
            let ready = ws.pointer("/steps/1/ready").and_then(|v| v.as_bool()).unwrap_or(false);
            if !ready {
                if let Some(rest) = value.strip_prefix("学生拟题：").or_else(|| value.strip_prefix("学生拟题:")) {
                    let q = rest.trim();
                    if !q.is_empty() {
                        let st = ws.pointer_mut("/steps/1").unwrap();
                        st["studentQuestion"] = json!(q);
                        let reply = "已记录学生拟题，将随主要问题一起核对。";
                        push_note(st, value, reply, false);
                        return Ok(json!({ "reply": reply, "aiPowered": false }));
                    }
                }
            }
        }
        if step_index == 2 {
            let persona_chosen = ws.pointer("/steps/2/personaChosen").and_then(|v| v.as_str()).is_some();
            if persona_chosen {
                let hmw_rest = value
                    .strip_prefix("HMW 原稿：")
                    .or_else(|| value.strip_prefix("HMW 原稿:"))
                    .or_else(|| value.strip_prefix("HMW原稿："))
                    .or_else(|| value.strip_prefix("HMW原稿:"));
                if let Some(orig) = hmw_rest.map(str::trim).filter(|s| !s.is_empty()) {
                    let fields = ws.pointer("/steps/2/fields").cloned().unwrap_or_else(|| json!({}));
                    let (rewrites, ai) = generate_hmw_rewrites(&fields, orig, model, port).await;
                    let st = ws.pointer_mut("/steps/2").unwrap();
                    st["hmwOriginal"] = json!(orig);
                    st["hmwChoice"] = Value::Null;
                    st["hmwRewrites"] = json!(rewrites);
                    let reply = if ai {
                        "本地模型已基于你的原稿生成 3 个改写候选。请对比原稿与改写版本，选定本轮 HMW。"
                    } else {
                        "已生成 3 个 HMW 改写候选。请对比原稿与改写版本，选定本轮 HMW。"
                    };
                    push_note(st, value, reply, ai);
                    return Ok(json!({ "reply": reply, "aiPowered": ai }));
                }
            }
        }
        if step_index == 5 {
            let has_goal = !ws.pointer("/steps/5/fields/测试目标").and_then(|v| v.as_str()).unwrap_or("").is_empty();
            let ready = ws.pointer("/steps/5/ready").and_then(|v| v.as_bool()).unwrap_or(false);
            if has_goal && !ready {
                let st = ws.pointer_mut("/steps/5").unwrap();
                let reply = "请先点击「确认并生成测试材料」导出问题清单与空白四格反馈表，再提交现场反馈。";
                push_note(st, value, reply, false);
                return Ok(json!({ "reply": reply, "aiPowered": false }));
            }
        }
    }

    // Step 02 guide revision or post-interview discovery fields
    if step_index == 1 {
        let ready = ws.pointer("/steps/1/ready").and_then(|v| v.as_bool()).unwrap_or(false);
        let has_draft = ws.pointer("/steps/1/guideDraft").map(|v| !v.is_null()).unwrap_or(false);
        if has_draft && !ready {
            if let Some((target, rest)) = value
                .strip_prefix("修改主要问题：")
                .or_else(|| value.strip_prefix("修改主要问题:"))
                .map(|r| ("主要问题", r))
                .or_else(|| {
                    value
                        .strip_prefix("修改扩展问题：")
                        .or_else(|| value.strip_prefix("修改扩展问题:"))
                        .map(|r| ("扩展问题", r))
                })
            {
                let st = ws.pointer_mut("/steps/1").unwrap();
                st["guideDraft"][target] = json!(rest.trim());
                let ver = st.get("guideVersion").and_then(|v| v.as_i64()).unwrap_or(1) + 1;
                st["guideVersion"] = json!(ver);
                let reply = format!("已更新{target}（V{ver}）。请核对两栏问题，满意后点击「确认访谈提纲」。");
                push_note(st, value, &reply, false);
                return Ok(json!({ "reply": reply, "aiPowered": false }));
            }
            let reply = "请指出要修改哪栏并提供新问题（如「修改扩展问题：……」），或直接点击「确认访谈提纲」。";
            let st = ws.pointer_mut("/steps/1").unwrap();
            push_note(st, value, reply, false);
            return Ok(json!({ "reply": reply, "aiPowered": false }));
        }
        if ready {
            let disc_keys = ["一句原话", "当时情境"];
            let mut extracted = parse_explicit_fields(value, &disc_keys);
            let mut ai = false;
            if extracted.is_empty() && !model.trim().is_empty() && !value.contains("确认") && !value.contains("生成") {
                let existing = ws.pointer("/steps/1/fields").cloned().unwrap_or_else(|| json!({}));
                let llm_ext = extract_fields_with_llm(value, &disc_keys, &existing, "02 共情用户 · 人物发现卡", model, port).await;
                if !llm_ext.is_empty() {
                    extracted = llm_ext;
                    ai = true;
                }
            }
            let st = ws.pointer_mut("/steps/1").unwrap();
            let changed = !extracted.is_empty();
            for (k, v) in extracted {
                set_field(st, &k, &v);
            }
            let missing: Vec<&str> = disc_keys
                .iter()
                .copied()
                .filter(|k| get_field(st, k).is_empty())
                .collect();
            let reply = if let Some(next_m) = missing.first() {
                format!("请继续提交「{next_m}：具体内容」。")
            } else if changed {
                st["confirmed"] = json!(false);
                st["canConfirm"] = json!(true);
                "访谈原话与情境已齐备（还可上传现场照片）。右侧已生成人物发现卡（2-2），核对后请确认本步。".to_string()
            } else {
                st["canConfirm"] = json!(true);
                "访谈材料已齐，可核对右侧人物发现卡并确认本步。".to_string()
            };
            push_note(st, value, &reply, ai);
            return Ok(json!({ "reply": reply, "aiPowered": ai, "generateDiscoveryCard": missing.is_empty() }));
        }
    }

    // Standard field extraction
    let req_keys = STEP_REQUIRED[step_index];
    let mut extracted = parse_explicit_fields(value, req_keys);
    let mut ai = false;
    if extracted.is_empty() && !model.trim().is_empty() && !matches!(value, "确认" | "生成" | "确认生成产物") {
        let existing = ws.pointer(&format!("/steps/{step_index}/fields")).cloned().unwrap_or_else(|| json!({}));
        let llm_ext = extract_fields_with_llm(value, req_keys, &existing, &format!("第 0{} 步", step_index + 1), model, port).await;
        if !llm_ext.is_empty() {
            extracted = llm_ext;
            ai = true;
        }
    }

    let changed = !extracted.is_empty();
    {
        let st = ws.pointer_mut(&format!("/steps/{step_index}")).unwrap();
        for (k, v) in extracted {
            set_field(st, &k, &v);
        }
    }

    let missing: Vec<&str> = {
        let st = ws.pointer(&format!("/steps/{step_index}")).unwrap();
        req_keys.iter().copied().filter(|k| get_field(st, k).is_empty()).collect()
    };

    let reply = if step_index == 0 {
        if !missing.is_empty() {
            format!("还需要补充：{}。请先告诉我「{}」。", missing.join("、"), missing[0])
        } else {
            let fields = ws.pointer("/steps/0/fields").cloned().unwrap_or_else(|| json!({}));
            let (cands, gen_ai) = generate_step1_candidates(&fields, model, port).await;
            ai = ai || gen_ai;
            let st = ws.pointer_mut("/steps/0").unwrap();
            st["candidates"] = json!(cands);
            if gen_ai {
                "本地模型已结合小组材料给出 3 个不同研究角度的候选命题。请比较后点选一个作为本轮命题。".to_string()
            } else {
                "可以从三个角度研究。请比较后点选一个作为本轮命题。".to_string()
            }
        }
    } else if step_index == 1 {
        let topic = ws.pointer("/steps/0/chosen").and_then(|v| v.as_str()).unwrap_or("").to_string();
        if topic.is_empty() {
            "请先返回总览进入第 01 步，选择并确认本轮命题。".to_string()
        } else if !missing.is_empty() {
            format!("还需要补充：{}。例如「{}：具体内容」。", missing.join("、"), missing[0])
        } else {
            let interviewee = ws.pointer("/steps/1/fields/访谈对象").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let goal = ws.pointer("/steps/1/fields/想了解什么").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let student_q = ws.pointer("/steps/1/studentQuestion").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let (draft, gen_ai) = generate_step2_guide(&topic, &interviewee, &goal, &student_q, model, port).await;
            ai = ai || gen_ai;
            let st = ws.pointer_mut("/steps/1").unwrap();
            st["guideDraft"] = draft;
            st["guideVersion"] = json!(1);
            format!("已为「{interviewee}」拟好两栏访谈提纲草稿。核对满意后点击「确认访谈提纲」。")
        }
    } else if !missing.is_empty() {
        format!("已检查本轮材料。还需要补充：{}。请先提交「{}：具体内容」。", missing.join("、"), missing[0])
    } else {
        if changed {
            if confirmed {
                invalidate_downstream(ws, step_index);
            }
            let st = ws.pointer_mut(&format!("/steps/{step_index}")).unwrap();
            if step_index != 5 {
                st["ready"] = json!(false);
            }
            st["confirmed"] = json!(false);
        }
        if let Some(st) = ws.pointer_mut(&format!("/steps/{step_index}")) {
            st["canConfirm"] = json!(true);
        }
        if step_index == 5 {
            let (grid, gen_ai) = generate_feedback_synthesis(ws, model, port).await;
            ai = ai || gen_ai;
            ws["steps"][5]["feedbackGrid"] = grid;
            "已汇总现场反馈并整理四格表与迭代记录卡。核对无误后请点击「确认本步成果」，解锁第 07 步生成项目报告。".to_string()
        } else if step_index == 2 {
            "核心字段已齐备。请先选择用户画像侧重点，再发送「HMW 原稿：……」。".to_string()
        } else if step_index == 4 {
            "原型用途与展示图说明已齐备。请在下方选择原型类型，或点击用本地 SD 1.5 + LCM 生成原型主图。".to_string()
        } else {
            "所需信息已齐。请核对对话中的内容，确认后会在右侧生成模板。".to_string()
        }
    };

    let st = ws.pointer_mut(&format!("/steps/{step_index}")).unwrap();
    push_note(st, value, &reply, ai);
    Ok(json!({ "reply": reply, "aiPowered": ai }))
}

pub async fn generate_project_report(ws: &Value, use_local_model: bool, model: &str, port: u16) -> Result<(String, bool), String> {
    if !is_unlocked(ws, 7) {
        return Err("请先完成并确认前六步，再生成项目报告。".to_string());
    }
    let get = |step: usize, key: &str| -> String {
        ws.pointer(&format!("/steps/{step}/fields/{key}"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string()
    };
    let fact = |id: &str| -> String {
        ws.pointer(&format!("/report/facts/{id}"))
            .and_then(|v| v.as_str())
            .unwrap_or("待补")
            .to_string()
    };
    let title = ws.get("title").and_then(|v| v.as_str()).unwrap_or("设计思维工作坊");
    let team = ws.get("teamName").and_then(|v| v.as_str()).unwrap_or("");
    let members = ws.get("members").and_then(|v| v.as_str()).unwrap_or("");
    let topic = ws.pointer("/steps/0/chosen").and_then(|v| v.as_str()).unwrap_or("");
    let hmw = ws.pointer("/steps/2/hmwChoice").and_then(|v| v.as_str()).unwrap_or("");

    let summary_json = json!({
        "项目名称": title,
        "小组名称": team,
        "小组成员": members,
        "本轮命题": topic,
        "目标用户": get(0, "目标用户"),
        "具体场景": get(0, "具体场景"),
        "遇到的问题": get(0, "遇到的问题"),
        "访谈对象": get(1, "访谈对象"),
        "一句原话": get(1, "一句原话"),
        "当时情境": get(1, "当时情境"),
        "画像名称": get(2, "画像名称"),
        "核心需求": get(2, "核心需求"),
        "核心阻碍": get(2, "核心阻碍"),
        "期望结果": get(2, "期望结果"),
        "确认HMW": hmw,
        "入选点子": get(3, "一句话点子"),
        "使用过程": get(3, "使用过程"),
        "原型用途": get(4, "原型用途"),
        "展示图说明": get(4, "展示图说明"),
        "测试目标": get(5, "测试目标"),
        "现场反馈": get(5, "现场反馈"),
        "本轮改进": get(5, "本轮改进"),
        "团队分工": fact("2.1"),
        "实施进展": fact("4.6"),
        "成效证据": fact("5.2")
    });

    if use_local_model && !model.trim().is_empty() {
        let prompt = format!(
            "请根据以下已确认的工作坊六步成果，按六章大纲（一、项目背景；二、团队介绍；三、用户与问题；四、项目过程；五、成果与影响；六、团队反思）撰写完整中文 Markdown 项目报告，以「# 学生设计思维项目报告」开头，忠实引用证据，未提供事实标明待补充：\n{}",
            serde_json::to_string_pretty(&summary_json).unwrap_or_default()
        );
        if let Ok(md) = ollama::generate_text(model, port, AIDT_SYSTEM, &prompt, None, 0.25, 2600).await {
            if md.contains("一、项目背景") && md.contains("六、团队反思") {
                return Ok((md, true));
            }
        }
    }

    let md = format!(
        "# 学生设计思维项目报告\n\n\
        ## 一、项目背景\n\n\
        ### 1.1 项目缘起与选题动机\n\
        本轮工作坊（{team} · {title}）聚焦命题「{topic}」，针对{}在{}中面临的「{}」展开实地研究。\n\n\
        ### 1.2 项目目标与预期价值\n\
        项目致力于帮助{}实现「{}」，围绕「{}」形成可验证的设计原型。\n\n\
        ### 1.3 项目范围、周期与资源条件\n\
        本轮依托中国传媒大学设计思维学院（Powered by WorkspaceX）AIDT 七步工作坊模板完成从共情到测试的完整闭环。\n\n\
        ## 二、团队介绍\n\n\
        ### 2.1 团队成员与专业背景\n\
        {}\n\n\
        ### 2.2 成员分工与优势互补\n\
        {}\n\n\
        ### 2.3 团队协作方式与决策机制\n\
        小组采用独立发散、白板便利贴聚类与民主投票的方式共同确认每一步产物。\n\n\
        ## 三、用户与问题\n\n\
        ### 3.1 目标用户与典型使用场景\n\
        目标用户为{}，典型场景发生在「{}」。\n\n\
        ### 3.2 用户面临的困难与现有应对方式\n\
        主要困难是「{}」，核心阻碍为「{}」。\n\n\
        ### 3.3 调研证据与核心需求\n\
        针对「{}」的共情访谈记录到关键原话：「{}」（当时情境：{}），提炼核心需求为：{}。\n\n\
        ### 3.4 核心设计问题与成功标准\n\
        本轮确认 HMW：{hmw}。验证目标：{}。\n\n\
        ## 四、项目过程\n\n\
        ### 4.1 共情：通过访谈与观察了解用户经历\n\
        拟定主要问题与扩展问题两栏访谈提纲，采集真实原话与现场情境形成人物发现卡（2-2）。\n\n\
        ### 4.2 定义：从调研发现中提炼设计挑战\n\
        构建用户画像「{}」，收敛出开放式 HMW 问题定义卡（3-2）。\n\n\
        ### 4.3 构思：提出备选方案并说明取舍依据\n\
        通过 Crazy 8s 速写与 SCAMPER 深化，小组投票选定方案：「{}」，使用过程：{}。\n\n\
        ### 4.4 原型：将关键想法转化为可体验的样稿或模型\n\
        原型用途：「{}」；展示图说明：「{}」。\n\n\
        ### 4.5 测试：观察用户表现，根据反馈修改并复测\n\
        围绕测试目标「{}」收集现场反馈：「{}」，确定本轮优先改进项：「{}」。\n\n\
        ### 4.6 实施：在真实场景中试点与交付\n\
        {}\n\n\
        ## 五、成果与影响\n\n\
        ### 5.1 最终设计成果与使用方式\n\
        本轮形成 10 份结构化 AIDT 卡片（1-1 至 6-3），最终方案为「{}」。\n\n\
        ### 5.2 目标达成情况与成效证据\n\
        {}\n\n\
        ### 5.3 对用户及相关参与者的实际影响\n\
        方案预期可帮助{}在{}中显著改善体验，实际成效待下一轮复测继续取证。\n\n\
        ### 5.4 成果的适用范围与延续条件\n\
        适用于具备相似用户场景的试点环境，延续运行需明确数据口径与协作机制。\n\n\
        ## 六、团队反思\n\n\
        ### 6.1 关键转折与团队认知的变化\n\
        从表层现象深入到「{}」，团队对真实痛点的理解更加精准。\n\n\
        ### 6.2 团队协作中的收获与不足\n\
        七步逐项确认机制保证了证据链完整，后续可扩大真实访谈与现场复测样本。\n\n\
        ### 6.3 成员个人贡献与能力成长\n\
        待团队成员结合个人负责环节补录成长反思。\n\n\
        ### 6.4 再做一次时会保留的方法与改进的做法\n\
        保留独立速写、SCAMPER 追问与四格反馈法，下一轮优先落实：「{}」。",
        get(0, "目标用户"),
        get(0, "具体场景"),
        get(0, "遇到的问题"),
        get(0, "目标用户"),
        get(2, "期望结果"),
        get(3, "一句话点子"),
        if !members.is_empty() { format!("小组成员：{members}") } else { fact("2.1") },
        fact("2.1"),
        get(0, "目标用户"),
        get(0, "具体场景"),
        get(0, "遇到的问题"),
        get(2, "核心阻碍"),
        get(1, "访谈对象"),
        get(1, "一句原话"),
        get(1, "当时情境"),
        get(2, "核心需求"),
        get(5, "测试目标"),
        get(2, "画像名称"),
        get(3, "一句话点子"),
        get(3, "使用过程"),
        get(4, "原型用途"),
        get(4, "展示图说明"),
        get(5, "测试目标"),
        get(5, "现场反馈"),
        get(5, "本轮改进"),
        fact("4.6"),
        get(3, "一句话点子"),
        fact("5.2"),
        get(0, "目标用户"),
        get(0, "具体场景"),
        get(2, "核心阻碍"),
        get(5, "本轮改进")
    );
    Ok((md, false))
}
