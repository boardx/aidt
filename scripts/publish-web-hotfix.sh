#!/usr/bin/env bash
# 10-second frontend-only hot-update publisher for AIDT (macOS & Windows clients).
# Usage: ./scripts/publish-web-hotfix.sh [web_version]
# Example: ./scripts/publish-web-hotfix.sh 2.2.44-web.1
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

APP_VER=$(grep -m1 '^version' rust-server/Cargo.toml | sed -E 's/.*"([^"]+)".*/\1/')
WEB_VER="${1:-${APP_VER}-web.$(date +%Y%m%d%H%M)}"
BUNDLE_NAME="web-dist-${WEB_VER}.tar.gz"
BUNDLE_PATH="/tmp/${BUNDLE_NAME}"

echo "1/4 构建前端静态资源..."
npm run build

echo "2/4 打包 ${BUNDLE_NAME}..."
tar -czf "$BUNDLE_PATH" -C dist .
ls -lh "$BUNDLE_PATH"

echo "3/4 上传至 OSS (files.workspacex.cn)..."
aliyun oss cp -e oss-cn-hangzhou.aliyuncs.com --force "$BUNDLE_PATH" "oss://cn-boardx/aidt/${BUNDLE_NAME}"

echo "4/4 更新 latest.json 中的 webBundle 字段..."
curl -fsSL "https://files.workspacex.cn/aidt/latest.json?t=$(date +%s)" -o /tmp/latest-hotfix.json
python3 - <<PY
import json
p = "/tmp/latest-hotfix.json"
d = json.load(open(p, "r", encoding="utf-8"))
d["webBundle"] = {
    "version": "${WEB_VER}",
    "minAppVersion": "${APP_VER}",
    "url": "https://files.workspacex.cn/aidt/${BUNDLE_NAME}"
}
json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
PY
aliyun oss cp -e oss-cn-hangzhou.aliyuncs.com --force \
  --meta "Cache-Control:no-cache#Content-Type:application/json; charset=utf-8" \
  /tmp/latest-hotfix.json oss://cn-boardx/aidt/latest.json

echo "✓ 前端热更新 ${WEB_VER} 已秒级上线：https://files.workspacex.cn/aidt/${BUNDLE_NAME}"
