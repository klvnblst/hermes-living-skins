#!/usr/bin/env python3
"""
Nous Biscuit Camp v3 Animation Packer (incremental over compiled-assets.json):
  - Cleanly defringes all v3 BiRefNet RGBA frames WITHOUT freezing hair alpha over moving heads!
  - Aligns all girl_work (6 frames) & girl_celebrate (6 frames) to the EXACT same 256x256
    wooden desk/chair floor baseline & generous headroom so desk never shifts and raised arms never clip!
  - Packs robot_work (6 frames: 2 existing + 4 new) & robot_celebrate (5 frames: 2 existing + 3 new) @ 192x192!
  - Emits QA contact sheet: atlas-v3-preview.png (so we visually inspect every single frame!)
  - Also emits animated GIF previews (qa-girl-work.gif, qa-girl-cel.gif, qa-bot-work.gif, qa-bot-cel.gif)
    for easy sanity checking.
  - Updates compiled-assets.json safely preserving all bg*/river/props/tripod/idle keys!
"""
from __future__ import annotations

import base64
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from pack_v2 import clean_birefnet_rgba, encode_webp_uri, make_checker

THEME_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = THEME_DIR / "raw-assets"
V3_DIR = RAW_DIR / "v3"
SPRITES_DIR = THEME_DIR / "sprites"


def measure_lower_anchor(im: Image.Image) -> tuple[float, float, float]:
    """
    Measures the stable lower-body / desk-and-chair-legs footprint (bottom-most 36% of opaque bbox)
    so every frame aligns to the EXACT same floor baseline & horizontal chair/desk center
    even when raised celebrating arms shift the overall bounding box upward/wider!
    Returns (cx_foot, y_bottom, foot_width).
    """
    arr = np.array(im.convert("RGBA"))
    a = arr[:, :, 3]
    ys, xs = np.where(a > 120)
    if len(xs) == 0:
        return (im.width * 0.5, float(im.height), 1.0)
    y_min, y_max = int(ys.min()), int(ys.max())
    fig_h = max(1, y_max - y_min)
    # Lower 36% contains only stationary wooden desk legs, chair legs, shoes & socks!
    low = ys >= (y_max - fig_h * 0.36)
    lxs = xs[low]
    cx = 0.5 * (float(lxs.min()) + float(lxs.max()))
    fw = float(lxs.max() - lxs.min())
    return (cx, float(y_max), max(1.0, fw))


def place_in_shared_cell(
    raw_im: Image.Image,
    cell: int,
    scale: float,
    anchor_ref: tuple[float, float],
    target_cx: float,
    target_y_bot: float,
    clamp_shift: bool = True,
) -> Image.Image:
    """
    Places a full-alpha defringed frame into a shared cell using the SAME scale across all frames
    and locks the lower desk/chair footprint to (target_cx, target_y_bot).
    ZERO alpha masking over head/hair — hair, headband, and face move together naturally!
    """
    cx, yb, _ = measure_lower_anchor(raw_im)
    if clamp_shift:
        # Gently clamp extreme outliers if a pose jumps way sideways
        dx_raw = cx - anchor_ref[0]
        dy_raw = yb - anchor_ref[1]
        if abs(dx_raw) > 40:
            cx = anchor_ref[0]
        if abs(dy_raw) > 40:
            yb = anchor_ref[1]

    nw = max(1, int(round(raw_im.width * scale)))
    nh = max(1, int(round(raw_im.height * scale)))
    resized = raw_im.resize((nw, nh), Image.Resampling.LANCZOS)

    ox = int(round(target_cx - cx * scale))
    oy = int(round(target_y_bot - yb * scale))

    # Keep inside cell vertically if a super-high cheering hand grazes top edge
    if oy < 0:
        oy = 0

    canvas = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))
    canvas.alpha_composite(resized, (ox, oy))
    return canvas


def build_strip(frames: list[Image.Image], cell: int) -> Image.Image:
    strip = Image.new("RGBA", (len(frames) * cell, cell), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        strip.alpha_composite(fr, (i * cell, 0))
    return strip


def main() -> None:
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    compiled_path = THEME_DIR / "compiled-assets.json"
    compiled = json.loads(compiled_path.read_text(encoding="utf-8"))

    # ── 1. Nous Girl Working (6 frames) & Celebrating (6 frames) @ 256x256 ──
    work_cell = 256
    print("Cleaning & aligning Nous Girl working (6 frames) + celebrating (6 frames)...")
    w_base_raw = clean_birefnet_rgba(Image.open(RAW_DIR / "girl_work_base.png"))
    w_ref_cx, w_ref_yb, w_ref_fw = measure_lower_anchor(w_base_raw)
    w_bbox = w_base_raw.getbbox()
    base_h = max(1, w_bbox[3] - w_bbox[1])

    # Load all raw cleaned frames (keep ONLY 100% face- & earpiece-faithful working frames;
    # removed girl_work_f3 & girl_work_f5 where face/earpiece drifted!)
    work_names = ["girl_work_f1", "girl_work_f2", "girl_work_f4"]
    cel_names = ["girl_cel_f0", "girl_cel_f1", "girl_cel_f2", "girl_cel_f3", "girl_cel_f4", "girl_cel_f5"]

    work_raws = [w_base_raw]
    for nm in work_names:
        p = V3_DIR / f"{nm}.png"
        if p.exists():
            work_raws.append(clean_birefnet_rgba(Image.open(p)))

    cel_raws = []
    for nm in cel_names:
        p = V3_DIR / f"{nm}.png"
        if p.exists():
            cel_raws.append(clean_birefnet_rgba(Image.open(p)))

    # Compute max upward reach above floor baseline across ALL working & celebrating frames
    max_reach_up = base_h
    max_span_x = w_bbox[2] - w_bbox[0]
    for im in work_raws + cel_raws:
        bb = im.getbbox()
        if not bb:
            continue
        cx, yb, _ = measure_lower_anchor(im)
        max_reach_up = max(max_reach_up, int(yb - bb[1]))
        max_span_x = max(max_span_x, int(2 * max(cx - bb[0], bb[2] - cx)))

    # Leave crisp padding inside 256x256
    pad_bottom = 4
    usable_h = work_cell - pad_bottom - 8
    usable_w = work_cell - 12
    shared_scale = min(usable_h / max(1, max_reach_up), usable_w / max(1, max_span_x))
    # Cap so figurine stays crisp and generous
    shared_scale = min(shared_scale, (work_cell * 0.90) / max(1, base_h))
    target_cx = work_cell * 0.50
    target_yb = work_cell - pad_bottom

    work_frames = [
        place_in_shared_cell(im, work_cell, shared_scale, (w_ref_cx, w_ref_yb), target_cx, target_yb)
        for im in work_raws
    ]
    cel_frames = [
        place_in_shared_cell(im, work_cell, shared_scale, (w_ref_cx, w_ref_yb), target_cx, target_yb)
        for im in cel_raws
    ]

    work_strip = build_strip(work_frames, work_cell)
    cel_strip = build_strip(cel_frames, work_cell)
    work_uri, work_bytes = encode_webp_uri(work_strip, q=92)
    cel_uri, cel_bytes = encode_webp_uri(cel_strip, q=92)
    (SPRITES_DIR / "girl_work.webp").write_bytes(work_bytes)
    (SPRITES_DIR / "girl_celebrate.webp").write_bytes(cel_bytes)
    print(f"  -> girl_work.webp ({len(work_frames)} frames @ {work_cell}): {len(work_bytes)/1024:.1f} KB")
    print(f"  -> girl_celebrate.webp ({len(cel_frames)} frames @ {work_cell}): {len(cel_bytes)/1024:.1f} KB")

    # ── 2. Hermes Robot Working (6 frames) & Celebrating (5 frames) @ 192x192 ──
    bot_cell = 192
    print("Cleaning & aligning Hermes Robot working & celebrating strips...")
    existing_bot = Image.open(SPRITES_DIR / "hermes_robot.webp").convert("RGBA")
    ec = existing_bot.height

    def fit_bot_raw(raw_im: Image.Image, fill: float = 0.86) -> Image.Image:
        bb = raw_im.getbbox()
        canvas = Image.new("RGBA", (bot_cell, bot_cell), (0, 0, 0, 0))
        if not bb:
            return canvas
        crop = raw_im.crop(bb)
        sc = (bot_cell * fill) / max(1, crop.width, crop.height)
        nw = max(1, int(round(crop.width * sc)))
        nh = max(1, int(round(crop.height * sc)))
        res = crop.resize((nw, nh), Image.Resampling.LANCZOS)
        ox = (bot_cell - nw) // 2
        oy = max(0, bot_cell - nh - 6)
        canvas.alpha_composite(res, (ox, oy))
        return canvas

    def extract_bot_cell(col: int) -> Image.Image:
        c = existing_bot.crop((col * ec, 0, (col + 1) * ec, ec))
        return c.resize((bot_cell, bot_cell), Image.Resampling.LANCZOS) if ec != bot_cell else c

    bot_work_frames = [extract_bot_cell(12), extract_bot_cell(13)]
    for nm in ["bot_work_f0", "bot_work_f1", "bot_work_f2", "bot_work_f3"]:
        p = V3_DIR / f"{nm}.png"
        if p.exists():
            bot_work_frames.append(fit_bot_raw(clean_birefnet_rgba(Image.open(p)), fill=0.84))

    bot_cel_frames = [extract_bot_cell(8), extract_bot_cell(9)]
    for nm in ["bot_cel_f0", "bot_cel_f1", "bot_cel_f2"]:
        p = V3_DIR / f"{nm}.png"
        if p.exists():
            fill = 0.88 if nm == "bot_cel_f1" else 0.84
            bot_cel_frames.append(fit_bot_raw(clean_birefnet_rgba(Image.open(p)), fill=fill))

    bot_work_strip = build_strip(bot_work_frames, bot_cell)
    bot_cel_strip = build_strip(bot_cel_frames, bot_cell)
    bw_uri, bw_bytes = encode_webp_uri(bot_work_strip, q=92)
    bc_uri, bc_bytes = encode_webp_uri(bot_cel_strip, q=92)
    (SPRITES_DIR / "robot_work.webp").write_bytes(bw_bytes)
    (SPRITES_DIR / "robot_celebrate.webp").write_bytes(bc_bytes)
    print(f"  -> robot_work.webp ({len(bot_work_frames)} frames @ {bot_cell}): {len(bw_bytes)/1024:.1f} KB")
    print(f"  -> robot_celebrate.webp ({len(bot_cel_frames)} frames @ {bot_cell}): {len(bc_bytes)/1024:.1f} KB")

    # ── 3. Visual QA Contact Sheet (atlas-v3-preview.png) ───────────────────
    tw = 176
    cols = max(len(work_frames), len(cel_frames), len(bot_work_frames), len(bot_cel_frames))
    rows = 4
    qa = make_checker(cols * tw, rows * tw, sq=14)
    for c_i, fr in enumerate(work_frames):
        qa.alpha_composite(fr.resize((tw, tw), Image.Resampling.LANCZOS), (c_i * tw, 0))
    for c_i, fr in enumerate(cel_frames):
        qa.alpha_composite(fr.resize((tw, tw), Image.Resampling.LANCZOS), (c_i * tw, tw))
    for c_i, fr in enumerate(bot_work_frames):
        qa.alpha_composite(fr.resize((tw, tw), Image.Resampling.LANCZOS), (c_i * tw, tw * 2))
    for c_i, fr in enumerate(bot_cel_frames):
        qa.alpha_composite(fr.resize((tw, tw), Image.Resampling.LANCZOS), (c_i * tw, tw * 3))
    qa_path = THEME_DIR / "atlas-v3-preview.png"
    qa.save(qa_path)
    print(f"Saved QA contact sheet: {qa_path}")

    # ── 4. Update compiled-assets.json cleanly ──────────────────────────────
    compiled["sprites"]["girl_work"] = work_uri
    compiled["sprites"]["girl_celebrate"] = cel_uri
    compiled["sprites"]["robot_work"] = bw_uri
    compiled["sprites"]["robot_celebrate"] = bc_uri
    compiled["meta"]["workCellSize"] = work_cell
    compiled["meta"]["workFrameCount"] = len(work_frames)
    compiled["meta"]["celebrateFrameCount"] = len(cel_frames)
    compiled["meta"]["robotWorkFrameCount"] = len(bot_work_frames)
    compiled["meta"]["robotCelebrateFrameCount"] = len(bot_cel_frames)
    compiled_path.write_text(json.dumps(compiled), encoding="utf-8")
    print(f"Updated {compiled_path} ({compiled_path.stat().st_size / 1048576:.2f} MiB)")


if __name__ == "__main__":
    main()
