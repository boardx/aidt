#!/usr/bin/env python3
"""Generate realistic classroom whiteboard / sticky-note photos for AIDT E2E testing.

Usage (standalone or invoked by tests/e2e-client-10-rounds.mjs):
  python3 tests/sticky_note_photo_gen.py \
    --out /tmp/board.png \
    --title "第 01 步 · 白板便利贴" \
    --notes "目标用户:独居高龄慢病老人" "具体场景:早晚服药容易漏服或错服" "遇到的问题:药瓶字小且种类多，子女无法及时提醒"
"""
import argparse
import os
import textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter


def load_font(size: int, bold: bool = False):
    candidates = (
        [
            "/System/Library/Fonts/STHeiti Medium.ttc",
            "/System/Library/Fonts/Hiragino Sans GB.ttc",
            "/System/Library/Fonts/PingFang.ttc",
            "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        ]
        if bold
        else [
            "/System/Library/Fonts/Hiragino Sans GB.ttc",
            "/System/Library/Fonts/STHeiti Light.ttc",
            "/System/Library/Fonts/PingFang.ttc",
            "/System/Library/Fonts/Supplemental/Arial.ttf",
        ]
    )
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def wrap_cjk(text: str, max_chars: int = 12):
    lines = []
    for para in text.split("\n"):
        cur = ""
        for ch in para:
            cur += ch
            if len(cur) >= max_chars:
                lines.append(cur)
                cur = ""
        if cur:
            lines.append(cur)
    return lines or [""]


def generate_whiteboard_photo(out_path: str, title: str, notes: list[str], mode: str = "sticky"):
    W, H = 1280, 860
    # Warm slightly textured classroom whiteboard background
    img = Image.new("RGB", (W, H), (242, 240, 234))
    draw = ImageDraw.Draw(img)

    # Subtle whiteboard frame & marker tray at bottom
    draw.rectangle([16, 16, W - 16, H - 16], fill=(249, 249, 246), outline=(196, 194, 188), width=4)
    draw.rectangle([20, H - 36, W - 20, H - 18], fill=(214, 212, 206))

    # Whiteboard header written in dark marker
    f_title = load_font(34, bold=True)
    f_label = load_font(26, bold=True)
    f_body = load_font(24, bold=False)
    draw.text((54, 42), title, fill=(32, 42, 58), font=f_title)
    draw.line([54, 92, W - 54, 92], fill=(180, 60, 60), width=3)

    if mode == "quadrant":
        # 4-quadrant feedback grid whiteboard photo
        cx, cy = W // 2, (110 + H - 50) // 2
        draw.line([cx, 115, cx, H - 55], fill=(60, 66, 76), width=4)
        draw.line([54, cy, W - 54, cy], fill=(60, 66, 76), width=4)
        positions = [
            (74, 130, (254, 243, 186)),
            (cx + 30, 130, (255, 218, 224)),
            (74, cy + 24, (206, 238, 255)),
            (cx + 30, cy + 24, (212, 245, 216)),
        ]
        for idx, raw in enumerate(notes[:4]):
            x, y, color = positions[idx]
            label, _, body = raw.partition(":")
            if not body:
                label, body = f"象限 {idx + 1}", raw
            draw.rounded_rectangle([x, y, x + 530, y + 290], radius=10, fill=color, outline=(190, 182, 160), width=2)
            draw.text((x + 22, y + 18), label.strip(), fill=(30, 30, 34), font=f_label)
            ty = y + 64
            for line in wrap_cjk(body.strip(), 18)[:6]:
                draw.text((x + 22, ty), line, fill=(38, 38, 42), font=f_body)
                ty += 34
    else:
        # 3 or 4 realistic tilted sticky notes on whiteboard
        palette = [
            (255, 244, 163),  # classic yellow
            (255, 214, 224),  # pink
            (198, 242, 217),  # mint green
            (204, 232, 255),  # sky blue
        ]
        n = max(1, min(len(notes), 4))
        card_w = 340 if n <= 3 else 270
        card_h = 390 if n <= 3 else 360
        gap = (W - 120 - n * card_w) // max(1, n - 1) if n > 1 else 0
        start_x = 60 if n > 1 else (W - card_w) // 2
        angles = [-2.2, 1.8, -1.5, 2.0]

        for idx, raw in enumerate(notes[:4]):
            label, _, body = raw.partition(":")
            if not body:
                label, body = f"便利贴 {idx + 1}", raw
            color = palette[idx % len(palette)]
            note_img = Image.new("RGBA", (card_w, card_h), (0, 0, 0, 0))
            nd = ImageDraw.Draw(note_img)
            nd.rectangle([0, 0, card_w - 1, card_h - 1], fill=color + (255,), outline=(190, 180, 140, 255), width=2)
            # Top tape strip
            nd.rectangle([card_w // 2 - 42, 0, card_w // 2 + 42, 20], fill=(255, 255, 255, 160))
            nd.text((22, 34), label.strip(), fill=(140, 32, 32, 255), font=f_label)
            nd.line([22, 74, card_w - 22, 74], fill=(160, 145, 110, 200), width=2)
            ty = 92
            max_chars = 11 if n <= 3 else 9
            for line in wrap_cjk(body.strip(), max_chars)[:8]:
                nd.text((22, ty), line, fill=(28, 30, 36, 255), font=f_body)
                ty += 34

            rot = note_img.rotate(angles[idx % len(angles)], expand=True, resample=Image.Resampling.BICUBIC)
            # Soft shadow
            shadow = Image.new("RGBA", rot.size, (0, 0, 0, 0))
            alpha = rot.split()[3]
            shadow.paste((35, 32, 28, 70), (0, 0), alpha)
            shadow = shadow.filter(ImageFilter.GaussianBlur(7))

            px = start_x + idx * (card_w + gap)
            py = 170 + (idx % 2) * 34
            img.paste(shadow, (px + 8, py + 10), shadow)
            img.paste(rot, (px, py), rot)

    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, "PNG", optimize=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--title", required=True)
    parser.add_argument("--notes", nargs="+", required=True)
    parser.add_argument("--mode", choices=["sticky", "quadrant"], default="sticky")
    args = parser.parse_args()
    generate_whiteboard_photo(args.out, args.title, args.notes, args.mode)
    print(f"GENERATED_PHOTO {args.out}")


if __name__ == "__main__":
    main()
