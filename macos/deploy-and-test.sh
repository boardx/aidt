#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="$HOME/.cargo/bin:$PATH"

echo "[1/4] Building frontend + Rust aidt-server..."
(cd "$root" && npm run build >/dev/null)
(cd "$root/rust-server" && cargo build --release >/dev/null)

echo "[2/4] Updating /Applications/AIDT.app with native Rust server..."
osascript -e 'tell application "AIDT" to quit' >/dev/null 2>&1 || true
pkill -f "/Applications/AIDT.app/Contents/MacOS/AIDT" >/dev/null 2>&1 || true
pkill -f "aidt-server" >/dev/null 2>&1 || true
lsof -tiTCP:13456 -sTCP:LISTEN 2>/dev/null | xargs kill -9 >/dev/null 2>&1 || true
sleep 0.5

app="/Applications/AIDT.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/runtime" "$app/Contents/Resources/app"
cp "$root/macos/Info.plist" "$app/Contents/"
cp "$root/rust-server/target/release/aidt-server" "$app/Contents/Resources/runtime/aidt-server"
chmod +x "$app/Contents/Resources/runtime/aidt-server"

if [ ! -f "$app/Contents/Resources/runtime/aidt-pdf" ]; then
  swiftc -O -target arm64-apple-macosx13.0 "$root/macos/PDFExporter.swift" -o "$app/Contents/Resources/runtime/aidt-pdf"
  chmod +x "$app/Contents/Resources/runtime/aidt-pdf"
fi

swiftc -parse-as-library -O -target arm64-apple-macosx13.0 "$root/macos/AIDTApp.swift" -o "$app/Contents/MacOS/AIDT"

rm -rf "$app/Contents/Resources/app/dist" "$app/Contents/Resources/app/public"
cp -R "$root/dist" "$app/Contents/Resources/app/dist"
cp -R "$root/public" "$app/Contents/Resources/app/public"
cp -R "$root/voice" "$app/Contents/Resources/app/voice"
cp -R "$root/image-engine" "$app/Contents/Resources/app/image-engine"
rm -f "$app/Contents/Resources/runtime/node"

speech_src="/Applications/FutureLab.app/Contents/Resources/speech-output"
if [ ! -d "$app/Contents/Resources/speech-output" ] && [ -d "$speech_src" ]; then
  cp -R "$speech_src" "$app/Contents/Resources/speech-output"
fi

codesign --force --sign - "$app/Contents/Resources/runtime/aidt-server" >/dev/null 2>&1
codesign --force --sign - "$app/Contents/Resources/runtime/aidt-pdf" >/dev/null 2>&1
codesign --force --sign - "$app" >/dev/null 2>&1

echo "[3/4] Launching /Applications/AIDT.app..."
open -g "$app"

echo "[4/4] Running E2E test suite against live /Applications/AIDT.app (http://127.0.0.1:13456)..."
node "$root/tests/e2e-aidt-app.mjs"
