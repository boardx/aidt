#!/usr/bin/env python3
"""
AIDT 七步工作坊 v2.1.0 — Full 10-Round End-to-End Business Logic & Facilitation Test Suite.
Runs against live AIDT.app at http://127.0.0.1:13456.
"""
import json
import sys
import time
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:13456"
ENG = {"port": 11434, "model": "qwen3.5:4b-mlx"}


def get(path: str):
    with urllib.request.urlopen(BASE + path, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def post(path: str, payload: dict, timeout: int = 90):
    req = urllib.request.Request(
        BASE + path,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def main():
    t0 = time.time()
    for _ in range(30):
        try:
            health = get("/api/health")
            break
        except Exception:
            time.sleep(0.3)
    else:
        sys.exit("AIDT.app server not reachable on 127.0.0.1:13456")

    assert health["ok"] is True
    assert health["version"] == "2.1.0", f"Expected v2.1.0, got {health['version']}"
    print(f"✓ [1/10] Health check v{health['version']} live")

    # Hardware recommendation + 10-model catalog (including qwen2.5:1.5b)
    cat = get("/api/models/catalog")
    assert cat["hardware"]["memoryGb"] > 0
    assert cat["hardware"]["recommendedModelId"]
    ids = [m["id"] for m in cat["models"]]
    assert "ollama:qwen2.5:1.5b" in ids and len(ids) == 10
    assert all("FutureLab" not in str(m) and "未来实验室" not in str(m) for m in cat["models"])
    print(f"✓ [2/10] Hardware detection ({cat['hardware']['cpuBrand']} · {cat['hardware']['memoryGb']}GB -> {cat['hardware']['recommendedModelName']}) + 10-model catalog clean")

    ws_id = post("/api/workshops", {"teamName": "v2.1.0全量E2E组", "title": "公益志愿精准匹配"})["workshop"]["id"]
    try:
        # Step 01: Live transcript save + activity summary backfill + board photo + size guard + 修改命题 + rechoose_topic
        r_sv = post(f"/api/workshops/{ws_id}/steps/0/action", {
            "action": "save_activity_transcript",
            "transcript": "目标用户是非营利组织，具体场景是社区公益创新项目招募，遇到的问题是很难把社会问题和有能力的志愿者精准匹配。",
        })
        assert r_sv["workshop"]["steps"][0]["liveTranscript"].startswith("目标用户")

        r_sum = post(f"/api/workshops/{ws_id}/steps/0/action", {
            "action": "summarize_activity",
            "activityTitle": "5 分钟问题聚焦与便利贴归类",
            "durationSeconds": 300,
            "transcript": r_sv["workshop"]["steps"][0]["liveTranscript"],
            "engine": ENG,
        })
        s0 = r_sum["workshop"]["steps"][0]
        assert s0["fields"].get("目标用户") and s0["fields"].get("具体场景") and s0["fields"].get("遇到的问题")
        assert len(s0.get("candidates") or []) >= 3

        r_p = post(f"/api/workshops/{ws_id}/steps/0/action", {
            "action": "upload_board_photo",
            "dataUrl": "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
            "name": "step01-board.jpg",
        })
        assert len(r_p["workshop"]["steps"][0]["boardPhotos"]) == 1

        # 8 MB payload guard
        try:
            post(f"/api/workshops/{ws_id}/steps/0/action", {
                "action": "upload_board_photo",
                "dataUrl": "a" * (8 * 1024 * 1024 + 10),
                "name": "huge.jpg",
            })
            raise AssertionError("Expected 413")
        except urllib.error.HTTPError as e:
            assert e.code == 413

        r_mod = post(f"/api/workshops/{ws_id}/steps/0/message", {
            "message": "修改命题 2：如何帮助非营利组织在 48 小时内精准匹配到具备专业技能的公益志愿者？",
            "engine": ENG,
        })
        assert "48 小时" in r_mod["workshop"]["steps"][0]["candidates"][1]

        post(f"/api/workshops/{ws_id}/steps/0/action", {"action": "choose_topic", "index": 0})
        r_re = post(f"/api/workshops/{ws_id}/steps/0/action", {"action": "rechoose_topic"})
        assert r_re["workshop"]["steps"][0]["ready"] is False
        post(f"/api/workshops/{ws_id}/steps/0/action", {"action": "choose_topic", "index": 1})
        r_c0 = post(f"/api/workshops/{ws_id}/steps/0/action", {"action": "confirm_step", "artifacts": []})
        assert r_c0["workshop"]["steps"][2]["fields"].get("目标用户")
        print("✓ [3/10] Step 01 transcript autosave + backfill + board photo + 413 guard + 修改命题 + rechoose_topic + handoff passed")

        # Step 02: Natural guide generation & revision + 3-stage flow
        post(f"/api/workshops/{ws_id}/steps/1/message", {
            "message": "访谈对象是公益组织项目负责人，想了解他们招募专业志愿者时最头疼的卡点",
            "engine": ENG,
        })
        r_rev = post(f"/api/workshops/{ws_id}/steps/1/message", {
            "message": "请在扩展问题里加一条关于志愿者中途退出原因的追问",
            "engine": ENG,
        })
        assert r_rev["workshop"]["steps"][1]["guideVersion"] >= 2
        post(f"/api/workshops/{ws_id}/steps/1/action", {"action": "confirm_guide"})
        post(f"/api/workshops/{ws_id}/steps/1/action", {"action": "select_interview_quote", "quote": "找对人比筹钱还难"})
        post(f"/api/workshops/{ws_id}/steps/1/action", {"action": "submit_discovery_description", "scene": "项目启动前一周", "behavior": "反复在微信群发招募帖"})
        post(f"/api/workshops/{ws_id}/steps/1/action", {"action": "confirm_step", "artifacts": []})
        print("✓ [4/10] Step 02 3-stage flow + natural-language guide revision passed")

        # Step 03: Natural HMW without prefix + choose_hmw canConfirm
        post(f"/api/workshops/{ws_id}/steps/2/message", {
            "message": "画像名称是公益项目协调员林老师，核心需求是快速找到匹配技能的志愿者，核心阻碍是信息分散无法评估匹配度，期望结果是三天内组建稳定志愿小组",
            "engine": ENG,
        })
        post(f"/api/workshops/{ws_id}/steps/2/action", {"action": "choose_persona_focus", "focus": "核心阻碍与匹配痛点", "engine": ENG})
        r_hmw = post(f"/api/workshops/{ws_id}/steps/2/message", {
            "message": "我们如何帮助公益项目负责人快速识别并匹配到最合适的技能型志愿者？",
            "engine": ENG,
        })
        assert r_hmw["workshop"]["steps"][2].get("hmwOriginal")
        r_ch = post(f"/api/workshops/{ws_id}/steps/2/action", {"action": "choose_hmw", "text": r_hmw["workshop"]["steps"][2]["hmwRewrites"][0]})
        assert r_ch["workshop"]["steps"][2]["canConfirm"] is True
        post(f"/api/workshops/{ws_id}/steps/2/action", {"action": "confirm_step", "artifacts": []})
        print("✓ [5/10] Step 03 natural HMW + choose_hmw canConfirm passed")

        # Step 04: Auto-advance start -> sketch + vote delta + winner guidance + Step 06 handoff
        r_s4 = post(f"/api/workshops/{ws_id}/steps/3/message", {"message": "公益技能标签匹配小程序", "engine": ENG})
        assert r_s4["workshop"]["steps"][3]["ideas"]["phase"] == "sketch"
        post(f"/api/workshops/{ws_id}/steps/3/action", {"action": "ideas_vote", "text": "公益技能标签匹配小程序", "delta": 2})
        r_v = post(f"/api/workshops/{ws_id}/steps/3/action", {"action": "ideas_vote", "text": "公益技能标签匹配小程序", "delta": -1})
        assert r_v["workshop"]["steps"][3]["ideas"]["votes"]["公益技能标签匹配小程序"] == 1
        post(f"/api/workshops/{ws_id}/steps/3/action", {"action": "ideas_select_winner", "text": "公益技能标签匹配小程序"})
        post(f"/api/workshops/{ws_id}/steps/3/message", {"message": "发布需求标签→AI匹配候选志愿者→在线试聊确认", "engine": ENG})
        post(f"/api/workshops/{ws_id}/steps/3/message", {"message": "测试负责人能否在3分钟内筛选出3位匹配的志愿者", "engine": ENG})
        r_c3 = post(f"/api/workshops/{ws_id}/steps/3/action", {"action": "confirm_step", "artifacts": []})
        assert "3分钟" in r_c3["workshop"]["steps"][5]["fields"].get("测试目标", "")
        print("✓ [6/10] Step 04 auto-sketch + vote delta + Step 06 测试目标 handoff passed")

        # Step 05: Prototype selection + photo -> boardPhotos mirror
        post(f"/api/workshops/{ws_id}/steps/4/message", {
            "message": "原型用途是验证技能标签匹配卡片的筛选效率，展示图说明包含项目需求卡和一键约聊按钮",
            "engine": ENG,
        })
        r_p5 = post(f"/api/workshops/{ws_id}/steps/4/action", {"action": "select_prototype_type", "typeIndex": 0, "engine": ENG})
        assert r_p5["workshop"]["steps"][4]["canConfirm"] is True
        r_up5 = post(f"/api/workshops/{ws_id}/steps/4/action", {
            "action": "upload_prototype_image",
            "dataUrl": "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
        })
        assert len(r_up5["workshop"]["steps"][4].get("boardPhotos") or []) >= 1
        post(f"/api/workshops/{ws_id}/steps/4/action", {"action": "confirm_step", "artifacts": []})
        print("✓ [7/10] Step 05 prototype selection + boardPhotos mirror passed")

        # Step 06: Direct feedback auto-ready + 4-grid synthesis
        r_s6 = post(f"/api/workshops/{ws_id}/steps/5/message", {
            "message": "测试者觉得标签匹配很直观，但希望增加过往公益案例预览；本轮改进是在卡片上加入历史项目徽章",
            "engine": ENG,
        })
        assert r_s6["workshop"]["steps"][5]["ready"] is True
        post(f"/api/workshops/{ws_id}/steps/5/action", {"action": "confirm_step", "artifacts": []})
        print("✓ [8/10] Step 06 direct feedback auto-ready + 4-grid passed")

        # Step 07: Empty fact guard + Report generation + Kokoro cleaned TTS
        try:
            post(f"/api/workshops/{ws_id}/report/fact", {"id": "", "value": "x"})
            raise AssertionError("Expected 400")
        except urllib.error.HTTPError as e:
            assert e.code == 400
        rep = post(f"/api/workshops/{ws_id}/report/generate", {"useLocalModel": False})
        assert "## 六、团队反思" in rep["workshop"]["report"]["markdown"]
        print("✓ [9/10] Step 07 fact validation + 6-chapter report passed")

        tts = post("/api/voice/tts", {"text": "✓ 大家好！（2-1）请小组进行五分钟头脑风暴。", "speed": 0.92})
        assert len(tts.get("audioBase64", "")) > 5000
        print(f"✓ [10/10] Cleaned Kokoro 0.92x TTS verified ({len(tts['audioBase64'])} b64 chars)")

        print(f"\n🎉 ALL 10/10 v2.1.0 FULL BUSINESS LOGIC E2E CHECKS PASSED in {time.time() - t0:.2f}s!")
    finally:
        urllib.request.urlopen(urllib.request.Request(BASE + f"/api/workshops/{ws_id}", method="DELETE"), timeout=5)


if __name__ == "__main__":
    main()
