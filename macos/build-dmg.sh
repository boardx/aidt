#!/bin/bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$root/output/aidt-macos}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"

version="$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$root/macos/Info.plist")"
artifact="AIDT-$version-arm64"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT

echo "1/6 构建前端资源..."
(cd "$root" && npm run build)

echo "2/6 生成 macOS 应用图标 (AppIcon.icns)..."
iconset="$stage/AppIcon.iconset"
mkdir -p "$iconset"
python3 - "$root/public/assets/logo-icon.png" "$iconset" <<'PY'
import sys, os
from PIL import Image

src = Image.open(sys.argv[1]).convert("RGBA")
out_dir = sys.argv[2]

# Place the CUC Design Thinking 'd' mark on a clean white rounded-friendly square canvas
canvas = Image.new("RGBA", (1024, 1024), (255, 255, 255, 255))
icon = src.resize((760, 760), Image.Resampling.LANCZOS)
canvas.paste(icon, (132, 132), icon)

sizes = [16, 32, 128, 256, 512]
for s in sizes:
    canvas.resize((s, s), Image.Resampling.LANCZOS).save(os.path.join(out_dir, f"icon_{s}x{s}.png"))
    canvas.resize((s * 2, s * 2), Image.Resampling.LANCZOS).save(os.path.join(out_dir, f"icon_{s}x{s}@2x.png"))
PY
iconutil -c icns "$iconset" -o "$stage/AppIcon.icns"

echo "3/6 编译并组装原生 Rust 后端 (aidt-server) 与 AIDT.app..."
export PATH="$HOME/.cargo/bin:$PATH"
(cd "$root/rust-server" && cargo build --release)

app="$stage/AIDT.app"
mkdir -p "$app/Contents/MacOS" \
         "$app/Contents/Resources/runtime" \
         "$app/Contents/Resources/app"

cp "$root/macos/Info.plist" "$app/Contents/"
cp "$stage/AppIcon.icns" "$app/Contents/Resources/"

cp "$root/rust-server/target/release/aidt-server" "$app/Contents/Resources/runtime/aidt-server"
chmod +x "$app/Contents/Resources/runtime/aidt-server"

cp -R "$root/dist" "$app/Contents/Resources/app/dist"
cp -R "$root/public" "$app/Contents/Resources/app/public"
cp -R "$root/voice" "$app/Contents/Resources/app/voice"
cp -R "$root/image-engine" "$app/Contents/Resources/app/image-engine"

speech_src="${AIDT_SPEECH_RUNTIME:-$root/third_party/kokoro-tts-macos}"
if [ ! -d "$speech_src" ] && [ -d "$root/speech-output" ]; then
  speech_src="$root/speech-output"
fi
if [ -d "$speech_src" ]; then
  echo "    内置统一离线神经网络语音引擎 AIDT Kokoro v1.1-zh..."
  cp -R "$speech_src" "$app/Contents/Resources/speech-output"
  rm -rf "$app/Contents/Resources/speech-output/src"
  chmod +x "$app/Contents/Resources/speech-output/aidt-kokoro" 2>/dev/null || true
fi

stt_src="${AIDT_STT_RUNTIME:-$root/third_party/stt-runtime-macos}"
if [ -f "$stt_src/sherpa-onnx-offline" ] && [ -f "$stt_src/sensevoice/model.int8.onnx" ]; then
  echo "    内置离线中英双语实时语音引擎 SenseVoice-Small INT8..."
  cp -R "$stt_src" "$app/Contents/Resources/stt-runtime"
  chmod +x "$app/Contents/Resources/stt-runtime/sherpa-onnx-offline"
fi

forma_src="${AIDT_FORMA_BIN:-$root/third_party/forma-macos/forma}"
if [ -f "$forma_src" ]; then
  echo "    内置纯 Rust 3D 建模引擎 Forma (v0.4.4)..."
  cp "$forma_src" "$app/Contents/Resources/runtime/forma"
  chmod +x "$app/Contents/Resources/runtime/forma"
fi

ollama_res="${AIDT_OLLAMA_RESOURCES:-/Applications/Ollama.app/Contents/Resources}"
if [ -f "$ollama_res/ollama" ]; then
  echo "    内置免安装 Ollama 本地推理引擎 (arm64)..."
  mkdir -p "$app/Contents/Resources/ollama-runtime"
  if lipo -info "$ollama_res/ollama" 2>/dev/null | grep -q "arm64" && lipo -info "$ollama_res/ollama" 2>/dev/null | grep -q "x86_64"; then
    lipo -thin arm64 "$ollama_res/ollama" -output "$app/Contents/Resources/ollama-runtime/ollama"
  else
    cp "$ollama_res/ollama" "$app/Contents/Resources/ollama-runtime/ollama"
  fi
  chmod +x "$app/Contents/Resources/ollama-runtime/ollama"
  cp -a "$ollama_res"/libggml*.dylib "$app/Contents/Resources/ollama-runtime/" 2>/dev/null || true
  cp -a "$ollama_res"/libllama*.dylib "$app/Contents/Resources/ollama-runtime/" 2>/dev/null || true
  cp -a "$ollama_res"/libmtmd*.dylib "$app/Contents/Resources/ollama-runtime/" 2>/dev/null || true
  cp -a "$ollama_res"/libggml-blas.so "$app/Contents/Resources/ollama-runtime/" 2>/dev/null || true
  if [ -d "$ollama_res/mlx_metal_v3" ]; then
    echo "    内置 Apple Silicon MLX Metal v3 运行时..."
    cp -R "$ollama_res/mlx_metal_v3" "$app/Contents/Resources/ollama-runtime/mlx_metal_v3"
  fi
  if [ -d "$ollama_res/mlx_metal_v4" ]; then
    echo "    内置 Apple Silicon MLX Metal v4 运行时..."
    cp -R "$ollama_res/mlx_metal_v4" "$app/Contents/Resources/ollama-runtime/mlx_metal_v4"
  fi
fi

# Bundle standalone Python 3.12 (arm64, ~22 MB) so SD 1.5 + LCM works on clean Macs without Homebrew/Python
py_cache_dir="$root/macos/.cache"
py_archive="$py_cache_dir/cpython-3.12.16-macos-arm64.tar.gz"
mkdir -p "$py_cache_dir"
if [ ! -f "$py_archive" ]; then
  echo "    下载独立免安装 Python 3.12 (arm64, ~22 MB)..."
  curl -fL --retry 3 -o "$py_archive.tmp" "https://github.com/astral-sh/python-build-standalone/releases/download/20261208/cpython-3.12.16%2B20261208-aarch64-apple-darwin-install_only_stripped.tar.gz" && mv "$py_archive.tmp" "$py_archive" || rm -f "$py_archive.tmp"
fi
if [ -f "$py_archive" ]; then
  echo "    内置独立免安装 Python 3.12 运行时 (arm64)..."
  mkdir -p "$app/Contents/Resources/python-runtime"
  tar -xzf "$py_archive" -C "$app/Contents/Resources/python-runtime"
fi

echo "4/6 编译原生 macOS 应用壳与 PDF 导出器 (arm64)..."
swiftc -parse-as-library -O -target arm64-apple-macosx13.0 \
  -module-cache-path "$stage/swift-cache" \
  "$root/macos/AIDTApp.swift" \
  -o "$app/Contents/MacOS/AIDT"

swiftc -O -target arm64-apple-macosx13.0 \
  -module-cache-path "$stage/swift-cache" \
  "$root/macos/PDFExporter.swift" \
  -o "$app/Contents/Resources/runtime/aidt-pdf"
chmod +x "$app/Contents/Resources/runtime/aidt-pdf"

echo "5/6 执行本机签名校验..."
codesign --force --sign - "$app/Contents/Resources/runtime/aidt-server"
codesign --force --sign - "$app/Contents/Resources/runtime/aidt-pdf"
if [ -d "$app/Contents/Resources/speech-output" ]; then
  find "$app/Contents/Resources/speech-output" -type f \( -name "*.dylib" -o -name "speech" -o -name "aidt-kokoro" \) -exec codesign --force --sign - {} \;
fi

sdcpp_src="${AIDT_SDCPP_RUNTIME:-$root/third_party/sdcpp-macos}"
if [ -f "$sdcpp_src/sd-cli" ] || [ -f "$sdcpp_src/sd" ]; then
  echo "    内置 stable-diffusion.cpp (Apple Silicon Metal · Z-Image-Turbo 引擎)..."
  mkdir -p "$app/Contents/Resources/sdcpp-runtime"
  cp -R "$sdcpp_src"/. "$app/Contents/Resources/sdcpp-runtime/"
  chmod +x "$app/Contents/Resources/sdcpp-runtime/sd-cli" "$app/Contents/Resources/sdcpp-runtime/sd-server" "$app/Contents/Resources/sdcpp-runtime/sd" 2>/dev/null || true
  find "$app/Contents/Resources/sdcpp-runtime" -type f \( -name "*.dylib" -o -name "sd-cli" -o -name "sd-server" -o -name "sd" \) -exec codesign --force --sign - {} \;
fi
if [ -d "$app/Contents/Resources/ollama-runtime" ]; then
  find "$app/Contents/Resources/ollama-runtime" -type f \( -name "*.dylib" -o -name "*.so" -o -name "ollama" \) -exec codesign --force --sign - {} \;
fi
if [ -d "$app/Contents/Resources/stt-runtime" ]; then
  find "$app/Contents/Resources/stt-runtime" -type f \( -name "*.dylib" -o -name "sherpa-onnx-offline" \) -exec codesign --force --sign - {} \;
fi
if [ -f "$app/Contents/Resources/runtime/forma" ]; then
  codesign --force --sign - "$app/Contents/Resources/runtime/forma"
fi
if [ -d "$app/Contents/Resources/python-runtime" ]; then
  find "$app/Contents/Resources/python-runtime" -type f \( -name "*.dylib" -o -name "*.so" -o -name "python3.12" \) -exec codesign --force --sign - {} \; 2>/dev/null || true
fi
codesign --force --sign - "$app"
codesign --verify --strict "$app"

echo "6/6 打包 DMG 与 SHA-256 校验和..."
mkdir -p "$stage/image"
cp -R "$app" "$stage/image/"
ln -s /Applications "$stage/image/Applications"

dmg="$out/$artifact.dmg"
hdiutil create -ov -srcfolder "$stage/image" -volname "AIDT 七步工作坊" -format UDZO "$dmg"
(cd "$out" && shasum -a 256 "$artifact.dmg" > "$artifact.dmg.sha256")

echo ""
echo "✓ 打包完成："
echo "  DMG:    $dmg"
echo "  SHA256: $out/$artifact.dmg.sha256"
ls -lh "$dmg"
