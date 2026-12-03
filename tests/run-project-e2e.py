#!/usr/bin/env python3
"""Run a complete end-to-end Design Thinking project (Steps 01 -> 07) against live AIDT server."""
import json
import sys
import time
import urllib.request
import urllib.error

BASE = "http://127.0.0.1:13456"
ENG = {"model": "", "port": 11434}

def req(method, path, body=None, timeout=90):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"} if body is not None else {}
    r = urllib.request.Request(f"{BASE}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw) if raw.strip().startswith(("{", "[")) else raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {path} -> HTTP {e.code}: {raw[:300]}")

def run_project(cfg):
    t0 = time.time()
    st, health = req("GET", "/api/health")
    assert st == 200 and health.get("ok"), f"Health failed: {health}"

    # Auto-detect active local Ollama model
    _, eng_st = req("GET", "/api/engine/status")
    ENG["model"] = eng_st.get("activeModel") or ""
    ENG["port"] = eng_st.get("port") or 11434

    st, resp = req("POST", "/api/workshops", {
        "title": cfg["title"],
        "teamName": cfg["team"],
        "members": cfg["members"],
    })
    ws = resp.get("workshop", resp)
    wid = ws["id"]
    print(f"  Created project [{wid}] {cfg['team']} · {cfg['title']} (model={ENG['model']})")

    def get_ws():
        _, r = req("GET", f"/api/workshops/{wid}")
        return r.get("workshop", r)

    # Step 01: Problem framing
    req("POST", f"/api/workshops/{wid}/steps/0/message", {
        "message": f"目标用户：{cfg['user']}\n具体场景：{cfg['scene']}\n遇到的问题：{cfg['problem']}",
        "engine": ENG,
    })
    ws = get_ws()
    cands = ws["steps"][0].get("candidates") or []
    assert len(cands) >= 1, "Step 01 missing candidates"
    req("POST", f"/api/workshops/{wid}/steps/0/action", {"action": "choose_topic", "index": 0})
    req("POST", f"/api/workshops/{wid}/steps/0/action", {"action": "confirm_step", "artifacts": []})
    print("  ✓ Step 01 confirmed")

    # Step 02: Empathize (3-stage)
    req("POST", f"/api/workshops/{wid}/steps/1/message", {
        "message": f"访谈对象：{cfg['interviewee']}\n访谈目标：{cfg['interview_goal']}",
        "engine": ENG,
    })
    req("POST", f"/api/workshops/{wid}/steps/1/action", {"action": "confirm_guide"})
    req("POST", f"/api/workshops/{wid}/steps/1/action", {
        "action": "save_activity_transcript",
        "transcript": cfg["transcript"],
    })
    req("POST", f"/api/workshops/{wid}/steps/1/action", {
        "action": "select_interview_quote",
        "quote": cfg["quote"],
    })
    req("POST", f"/api/workshops/{wid}/steps/1/action", {
        "action": "submit_discovery_description",
        "scene": cfg["scene"],
        "behavior": cfg["behavior"],
    })
    req("POST", f"/api/workshops/{wid}/steps/1/action", {"action": "confirm_step", "artifacts": []})
    print("  ✓ Step 02 confirmed")

    # Step 03: Synthesize & Define
    req("POST", f"/api/workshops/{wid}/steps/2/message", {
        "message": f"画像名称：{cfg['persona']}，核心需求：{cfg['need']}，核心阻碍：{cfg['obstacle']}，期望结果：{cfg['need']}",
        "engine": ENG,
    })
    req("POST", f"/api/workshops/{wid}/steps/2/action", {
        "action": "choose_persona_focus",
        "focus": cfg["pain"],
        "engine": ENG,
    })
    _, r_hmw = req("POST", f"/api/workshops/{wid}/steps/2/message", {
        "message": cfg["hmw"],
        "engine": ENG,
    })
    rewrites = r_hmw["workshop"]["steps"][2].get("hmwRewrites") or [cfg["hmw"]]
    req("POST", f"/api/workshops/{wid}/steps/2/action", {
        "action": "choose_hmw",
        "text": rewrites[0],
    })
    req("POST", f"/api/workshops/{wid}/steps/2/action", {"action": "confirm_step", "artifacts": []})
    print("  ✓ Step 03 confirmed")

    # Step 04: Ideate
    req("POST", f"/api/workshops/{wid}/steps/3/message", {"message": cfg["idea1"], "engine": ENG})
    req("POST", f"/api/workshops/{wid}/steps/3/action", {"action": "ideas_vote", "text": cfg["idea1"], "delta": 3})
    req("POST", f"/api/workshops/{wid}/steps/3/action", {"action": "ideas_select_winner", "text": cfg["idea1"]})
    req("POST", f"/api/workshops/{wid}/steps/3/message", {"message": cfg["scamper"], "engine": ENG})
    req("POST", f"/api/workshops/{wid}/steps/3/message", {"message": cfg["test_goal"], "engine": ENG})
    req("POST", f"/api/workshops/{wid}/steps/3/action", {"action": "confirm_step", "artifacts": []})
    print("  ✓ Step 04 confirmed")

    # Step 05: Prototype
    req("POST", f"/api/workshops/{wid}/steps/4/message", {
        "message": f"原型用途：{cfg['proto_purpose']}，展示图说明：{cfg['proto_desc']}",
        "engine": ENG,
    })
    req("POST", f"/api/workshops/{wid}/steps/4/action", {
        "action": "select_prototype_type",
        "typeIndex": 0,
        "engine": ENG,
    })
    req("POST", f"/api/workshops/{wid}/steps/4/action", {"action": "confirm_step", "artifacts": []})
    print("  ✓ Step 05 confirmed")

    # Step 06: Test & Iterate
    req("POST", f"/api/workshops/{wid}/steps/5/message", {
        "message": f"测试反馈：{cfg['test_feedback']}，改进要点：{cfg['test_improve']}",
        "engine": ENG,
    })
    req("POST", f"/api/workshops/{wid}/steps/5/action", {"action": "confirm_step", "artifacts": []})
    print("  ✓ Step 06 confirmed")

    # Step 07: Project Report
    req("POST", f"/api/workshops/{wid}/report/generate", {"useLocalModel": False})
    st_md, md_text = req("GET", f"/api/workshops/{wid}/report/markdown")
    assert st_md == 200 and len(str(md_text)) > 300, f"Markdown export too short: {len(str(md_text))}"
    final_ws = get_ws()
    confirmed_steps = sum(1 for s in final_ws["steps"] if s.get("confirmed"))
    assert confirmed_steps == 6, f"Expected 6 confirmed steps, got {confirmed_steps}"
    print(f"  ✓ Step 07 report generated & exported ({len(str(md_text))} chars)! Complete 7-step E2E passed in {time.time()-t0:.1f}s (id={wid})")
    return wid

if __name__ == "__main__":
    cfg = json.loads(sys.argv[1])
    run_project(cfg)
