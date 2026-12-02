#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -d "node_modules" ]; then
  echo "正在安装前端依赖..."
  npm install
fi

if [ ! -f "dist/index.html" ]; then
  echo "正在构建前端资源..."
  npm run build
fi

PORT="${AIDT_PORT:-3456}"
echo "正在启动 中国传媒大学设计思维学院 · AIDT 本地七步工作坊 (http://127.0.0.1:${PORT})..."
echo "提示：应用通过 127.0.0.1 回环调用本机 Ollama（支持在页面右上角一键启动禁云版 Ollama）。"

(sleep 1 && open "http://127.0.0.1:${PORT}" >/dev/null 2>&1 || true) &
exec node server/index.mjs
