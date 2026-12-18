#!/usr/bin/env python3
"""
Hermes Living Skins — Pixel-4K HD Asset Processor & Lossless WebP Atlas Packer.

Upgrades:
  - 128x128 lossless RGBA sprite cells (4x pixel density vs 64x64!) with clean
    chroma-key removal, outline despill, edge sharpening, and bottom-center alignment.
  - Hand-pixeled 4-stage Stone-Ring Campfire sprites (unlit, low embers, medium, roaring)
    upscaled cleanly with exact NEAREST pixel scaling to 128x128.
  - Full-resolution 1344x756 HD-2D Pixel-4K Kanto scenery (zero downscaling!) with
    high-quality WebP (q=95) + pixel-aligned Golden Sunset and Starry Moonlit Night
    semantic re-lightings generated directly from kanto_4k_day.
"""

from __future__ import annotations

import base64
import io
import json
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter


def is_magenta_bg(r: int, g: int, b: int) -> bool:
    score = min(r, b) - g
    return score > 88 and r > 120 and b > 120


def clean_magenta_cell(img: Image.Image) -> Image.Image:
    """Fast vectorized #FF00FF chroma-key removal + 2-pass outline despill."""
    rgba = np.array(img.convert("RGBA"), dtype=np.int16)
    r, g, b = rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2]
    score = np.minimum(r, b) - g

    # Pass 1: Clear unambiguous magenta background
    bg_mask = (score > 88) & (r > 120) & (b > 120)
    rgba[bg_mask] = [0, 0, 0, 0]

    # Pass 2: 2 iterations of 8-neighbor boundary fringe removal & dark-outline despill
    for iteration in range(2):
        alpha0 = rgba[:, :, 3] == 0
        padded = np.pad(alpha0, 1, mode="constant", constant_values=True)
        near_bg = (
            padded[:-2, :-2] | padded[:-2, 1:-1] | padded[:-2, 2:]
            | padded[1:-1, :-2] | padded[1:-1, 2:]
            | padded[2:, :-2] | padded[2:, 1:-1] | padded[2:, 2:]
        )
        edge = (~alpha0) & near_bg
        r, g, b = rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2]
        score = np.minimum(r, b) - g

        thresh = 42 if iteration == 0 else 58
        clear_edge = edge & (score > thresh) & (r > 85) & (b > 85)
        rgba[clear_edge] = [0, 0, 0, 0]

        despill_edge = edge & (~clear_edge) & (score > 16)
        if np.any(despill_edge):
            cap = np.minimum(255, g + 10)
            nr = np.minimum(r, cap)
            nb = np.minimum(b, cap)
            dark_line = g < 72
            nr = np.where(dark_line, (nr * 0.72).astype(np.int16), nr)
            ng = np.where(dark_line, (g * 0.85).astype(np.int16), g)
            nb = np.where(dark_line, (nb * 0.72).astype(np.int16), nb)
            rgba[despill_edge, 0] = nr[despill_edge]
            rgba[despill_edge, 1] = ng[despill_edge]
            rgba[despill_edge, 2] = nb[despill_edge]
            rgba[despill_edge, 3] = 255

    out = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), "RGBA")
    return out


def detect_bg_key(img: Image.Image) -> str:
    """Auto-detect whether a raw sprite sheet uses pure magenta (#FF00FF) or lime green (#00FF00)."""
    r, g, b = img.convert("RGB").getpixel((4, 4))
    if (g - max(r, b)) > 60 and g > 140:
        return "green"
    return "magenta"


def clean_green_cell(img: Image.Image) -> Image.Image:
    """Fast vectorized #00FF00 lime-green chroma-key removal + 2-pass outline despill (for Ditto & Jigglypuff)."""
    rgba = np.array(img.convert("RGBA"), dtype=np.int16)
    r, g, b = rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2]
    score = g - np.maximum(r, b)

    # Pass 1: Clear unambiguous lime green background
    bg_mask = (score > 70) & (g > 130)
    rgba[bg_mask] = [0, 0, 0, 0]

    # Pass 2: 2 iterations of 8-neighbor boundary fringe removal & dark-outline despill
    for iteration in range(2):
        alpha0 = rgba[:, :, 3] == 0
        padded = np.pad(alpha0, 1, mode="constant", constant_values=True)
        near_bg = (
            padded[:-2, :-2] | padded[:-2, 1:-1] | padded[:-2, 2:]
            | padded[1:-1, :-2] | padded[1:-1, 2:]
            | padded[2:, :-2] | padded[2:, 1:-1] | padded[2:, 2:]
        )
        edge = (~alpha0) & near_bg
        r, g, b = rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2]
        score = g - np.maximum(r, b)

        thresh = 34 if iteration == 0 else 48
        clear_edge = edge & (score > thresh) & (g > 85)
        rgba[clear_edge] = [0, 0, 0, 0]

        despill_edge = edge & (~clear_edge) & (score > 12)
        if np.any(despill_edge):
            cap = np.minimum(255, np.maximum(r, b) + 6)
            ng = np.minimum(g, cap)
            dark_line = np.maximum(r, b) < 76
            nr = np.where(dark_line, (r * 0.80).astype(np.int16), r)
            ng = np.where(dark_line, (ng * 0.72).astype(np.int16), ng)
            nb = np.where(dark_line, (b * 0.80).astype(np.int16), b)
            rgba[despill_edge, 0] = nr[despill_edge]
            rgba[despill_edge, 1] = ng[despill_edge]
            rgba[despill_edge, 2] = nb[despill_edge]
            rgba[despill_edge, 3] = 255

    return Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), "RGBA")


def find_grid_cuts(img: Image.Image, cols: int, rows: int, bg_key: str = "magenta") -> tuple[list[int], list[int]]:
    arr = np.array(img.convert("RGB"), dtype=np.int16)
    h, w, _ = arr.shape
    if bg_key == "green":
        score = arr[:, :, 1] - np.maximum(arr[:, :, 0], arr[:, :, 2])
        fg = ~((score > 70) & (arr[:, :, 1] > 130))
    else:
        score = np.minimum(arr[:, :, 0], arr[:, :, 2]) - arr[:, :, 1]
        fg = ~((score > 88) & (arr[:, :, 0] > 120) & (arr[:, :, 2] > 120))

    col_fg = fg.sum(axis=0)
    row_fg = fg.sum(axis=1)

    def best_splits(counts: np.ndarray, length: int, divs: int) -> list[int]:
        cuts = [0]
        band = max(8, int(length * 0.045))
        for k in range(1, divs):
            nom = int(round(length * k / divs))
            lo = max(1, nom - band)
            hi = min(length - 1, nom + band + 1)
            window = counts[lo:hi]
            min_v = int(window.min())
            candidates = np.where(window == min_v)[0] + lo
            best_pos = int(candidates[np.argmin(np.abs(candidates - nom))])
            cuts.append(best_pos)
        cuts.append(length)
        return cuts

    return best_splits(col_fg, w, cols), best_splits(row_fg, h, rows)


def sculpt_lean_charmander(clean_cell: Image.Image, frame_idx: int) -> Image.Image:
    """
    Anatomically refines Charmander from chubby pear silhouette to authentic
    lean Kanto Charmander (visible lizard neck, slim tapered torso, longer
    nimble legs, subtle forward snout, full-length sweeping flame tail).
    """
    bbox = clean_cell.getbbox()
    if not bbox:
        return clean_cell
    crop = clean_cell.crop(bbox)
    arr = np.array(crop, dtype=np.float32)
    oh, ow, _ = arr.shape

    # Frame 7 = curled up sleeping: gentle sleek back profile only
    if frame_idx == 7:
        sleek = crop.resize((int(round(ow * 0.96)), int(round(oh * 0.90))), Image.Resampling.LANCZOS)
        out_cell = Image.new("RGBA", clean_cell.size, (0, 0, 0, 0))
        out_cell.alpha_composite(sleek, ((clean_cell.width - sleek.width) // 2, clean_cell.height - sleek.height - 2))
        return out_cell

    nh = int(round(oh * 1.11))
    nw = ow
    out = np.zeros((nh, nw, 4), dtype=np.float32)

    yd = np.linspace(0.0, 1.0, nh, dtype=np.float32)
    ys_norm = np.where(yd < 0.37, yd * (0.40 / 0.37), 0.40 + (yd - 0.37) * (0.60 / 0.63))
    ys = ys_norm * (oh - 1)
    xd = np.arange(nw, dtype=np.float32)

    # Frame-aware torso centerline & tail/flame exclusion zones
    is_jump_right_tail = frame_idx == 9
    is_jump_left_tail = frame_idx == 8
    is_startled = frame_idx in (10, 11)
    is_ember = frame_idx in (12, 13)

    if is_jump_right_tail:
        cx = ow * 0.44
    elif is_jump_left_tail:
        cx = ow * 0.56
    elif is_startled:
        cx = ow * 0.50
    elif is_ember:
        cx = ow * 0.48
    else:
        cx = ow * 0.63

    for y_i in range(nh):
        sy = ys[y_i]
        t = ys_norm[y_i]

        neck_pinch = 0.25 * math.exp(-((t - 0.42) / 0.11) ** 2)
        belly_slim = 0.28 * math.exp(-((t - 0.66) / 0.20) ** 2)
        head_trim = 0.05 * math.exp(-((t - 0.20) / 0.18) ** 2)
        k = 1.0 + neck_pinch + belly_slim + head_trim

        if is_jump_right_tail:
            # Tail is on right side (x > 0.74): keep tail untouched!
            tail_start = ow * 0.74
            body_mask = np.clip((tail_start - xd) / (ow * 0.14), 0.0, 1.0)
            hip_shift = (1.0 - 1.0 / (1.0 + belly_slim)) * (tail_start - cx) * 0.52
            tail_shift = (1.0 - body_mask) * hip_shift
            snout_shift = 0.0
        elif is_startled:
            body_mask = np.ones_like(xd)
            tail_shift = 0.0
            snout_shift = 0.0
        elif is_ember:
            # Tail on left (x < 0.26) & fire breath on right (x > 0.72) -> slim only the torso in between!
            left_m = np.clip((xd - ow * 0.25) / (ow * 0.12), 0.0, 1.0)
            right_m = np.clip((ow * 0.74 - xd) / (ow * 0.12), 0.0, 1.0)
            body_mask = left_m * right_m
            tail_shift = 0.0
            snout_shift = 0.0
        else:
            tail_end = ow * (0.24 if is_jump_left_tail else 0.34)
            body_mask = np.clip((xd - tail_end) / (ow * 0.14), 0.0, 1.0)
            hip_shift = (1.0 - 1.0 / (1.0 + belly_slim)) * (cx - tail_end) * 0.55
            tail_shift = (1.0 - body_mask) * (-hip_shift)
            snout_mask = math.exp(-((t - 0.30) / 0.09) ** 2) * np.clip((xd - cx) / (ow * 0.18), 0.0, 1.0)
            snout_shift = -snout_mask * (ow * 0.045)

        sx = cx + (xd - cx) * (1.0 + (k - 1.0) * body_mask) + tail_shift + snout_shift
        x0 = np.floor(sx).astype(int)
        y0 = int(np.floor(sy))
        x1 = np.clip(x0 + 1, 0, ow - 1)
        y1 = min(y0 + 1, oh - 1)
        wx = (sx - x0)[:, None]
        wy = sy - y0
        valid = (x0 >= 0) & (x0 < ow)
        x0c = np.clip(x0, 0, ow - 1)

        c00 = arr[y0, x0c]
        c10 = arr[y0, x1]
        c01 = arr[y1, x0c]
        c11 = arr[y1, x1]
        top = c00 * (1.0 - wx) + c10 * wx
        bot = c01 * (1.0 - wx) + c11 * wx
        row_px = top * (1.0 - wy) + bot * wy
        row_px[~valid] = 0.0
        out[y_i] = row_px

    res = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")
    rb = res.getbbox()
    if rb:
        res = res.crop(rb)
    out_cell = Image.new("RGBA", (max(clean_cell.width, res.width + 8), max(clean_cell.height, res.height + 8)), (0, 0, 0, 0))
    out_cell.alpha_composite(res, ((out_cell.width - res.width) // 2, out_cell.height - res.height - 2))
    return out_cell


def slice_and_normalize_sheet(
    path: Path,
    cols: int,
    rows: int,
    cell_size: int,
    target_fill: float = 0.86,
    anchor: str = "bottom",
    slim_charmander: bool = False,
    bg_key: str = "auto",
) -> list[Image.Image]:
    raw = Image.open(path).convert("RGB")
    resolved_key = detect_bg_key(raw) if bg_key == "auto" else bg_key
    xcuts, ycuts = find_grid_cuts(raw, cols, rows, bg_key=resolved_key)

    cleaned_crops: list[tuple[Image.Image, tuple[int, int, int, int] | None]] = []
    max_dim = 1

    f_i = 0
    for r in range(rows):
        for c in range(cols):
            sub = raw.crop((xcuts[c], ycuts[r], xcuts[c + 1], ycuts[r + 1]))
            clean = clean_green_cell(sub) if resolved_key == "green" else clean_magenta_cell(sub)
            if slim_charmander:
                clean = sculpt_lean_charmander(clean, f_i)
            bbox = clean.getbbox()
            cleaned_crops.append((clean, bbox))
            if bbox:
                max_dim = max(max_dim, bbox[2] - bbox[0], bbox[3] - bbox[1])
            f_i += 1

    usable = cell_size * target_fill
    scale = usable / max(1, max_dim)

    frames: list[Image.Image] = []
    for clean, bbox in cleaned_crops:
        canvas = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
        if bbox:
            cropped = clean.crop(bbox)
            nw = max(1, int(round(cropped.width * scale)))
            nh = max(1, int(round(cropped.height * scale)))
            resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

            # Crisp pixel-art edge sharpening on RGB while preserving hard opaque silhouette
            rgb = resized.convert("RGB").filter(ImageFilter.UnsharpMask(radius=0.85, percent=75, threshold=3))
            arr = np.array(resized, dtype=np.uint8)
            rgb_arr = np.array(rgb, dtype=np.uint8)
            alpha = arr[:, :, 3]
            arr[:, :, :3] = rgb_arr
            arr[alpha < 128] = [0, 0, 0, 0]
            # Final subtle chroma despill on formerly semi-transparent boundary pixels
            edge = (alpha >= 128) & (alpha < 238)
            r_c = arr[:, :, 0].astype(np.int16)
            g_c = arr[:, :, 1].astype(np.int16)
            b_c = arr[:, :, 2].astype(np.int16)
            if resolved_key == "green":
                grn = edge & ((g_c - np.maximum(r_c, b_c)) > 16)
                if np.any(grn):
                    cap = np.minimum(255, np.maximum(r_c, b_c) + 6)
                    arr[grn, 1] = np.minimum(g_c, cap)[grn].astype(np.uint8)
            else:
                mag = edge & ((np.minimum(r_c, b_c) - g_c) > 18)
                if np.any(mag):
                    cap = np.minimum(255, g_c + 8)
                    arr[mag, 0] = np.minimum(r_c, cap)[mag].astype(np.uint8)
                    arr[mag, 2] = np.minimum(b_c, cap)[mag].astype(np.uint8)
            arr[alpha >= 128, 3] = 255
            sharp_sprite = Image.fromarray(arr, "RGBA")

            ox = (cell_size - nw) // 2
            oy = (cell_size - nh - 4) if anchor == "bottom" else (cell_size - nh) // 2
            oy = max(0, min(cell_size - nh, oy))
            canvas.alpha_composite(sharp_sprite, (ox, oy))
        frames.append(canvas)

    return frames


def draw_campfire_base(lit: bool, cell_size: int = 128) -> Image.Image:
    """
    Static 64x64 HD-2D Stone-Ring & Crossed-Logs Campfire Base (upscaled 2x NEAREST -> 128x128).
    NEVER moves or squashes — only the separate flame layer animates on top!
    """
    S = 64
    grid = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    px = grid.load()

    OUT = (28, 22, 26, 255)
    WOOD_DARK = (58, 34, 22, 255) if lit else (86, 48, 26, 255)
    WOOD_MID = (96, 56, 32, 255) if lit else (134, 78, 40, 255)
    WOOD_HI = (130, 76, 40, 255) if lit else (176, 114, 62, 255)
    ASH = (54, 48, 52, 255)
    COAL_RED = (218, 52, 24, 255)
    COAL_ORG = (255, 138, 36, 255)
    COAL_YEL = (255, 214, 72, 255)

    def put(x: int, y: int, col: tuple[int, int, int, int]) -> None:
        if 0 <= x < S and 0 <= y < S:
            px[x, y] = col

    def draw_stone(cx: int, cy: int, rx: int, ry: int, warm: float = 0.0) -> None:
        base_d = (int(88 + 38 * warm), int(88 + 16 * warm), int(96 - 14 * warm), 255)
        base_m = (int(132 + 42 * warm), int(132 + 20 * warm), int(142 - 16 * warm), 255)
        base_h = (int(184 + 36 * warm), int(184 + 22 * warm), int(192 - 18 * warm), 255)
        for dy in range(-ry - 1, ry + 2):
            for dx in range(-rx - 1, rx + 2):
                d = (dx * dx) / max(1, (rx + 0.2) ** 2) + (dy * dy) / max(1, (ry + 0.2) ** 2)
                if d <= 1.0:
                    if dy <= -ry * 0.25 and dx <= rx * 0.25:
                        put(cx + dx, cy + dy, base_h)
                    elif dy >= ry * 0.35:
                        put(cx + dx, cy + dy, base_d)
                    else:
                        put(cx + dx, cy + dy, base_m)
                elif d <= 1.48:
                    nx, ny = max(0, min(S - 1, cx + dx)), max(0, min(S - 1, cy + dy))
                    if px[nx, ny][3] == 0:
                        put(nx, ny, OUT)

    warmth = 0.72 if lit else 0.0

    for sx, sy, rx, ry in [(18, 45, 4, 3), (25, 43, 5, 3), (34, 42, 5, 3), (42, 43, 5, 3), (47, 46, 4, 3)]:
        draw_stone(sx, sy, rx, ry, warmth)

    for y in range(44, 55):
        for x in range(18, 47):
            if ((x - 32) / 14.0) ** 2 + ((y - 49.5) / 5.2) ** 2 <= 1.0:
                put(x, y, ASH)

    def draw_log(x0: float, y0: float, x1: float, y1: float, half_t: int = 2) -> None:
        steps = 36
        for i in range(steps + 1):
            t = i / steps
            lx = int(round(x0 + (x1 - x0) * t))
            ly = int(round(y0 + (y1 - y0) * t))
            for dy in range(-half_t - 1, half_t + 2):
                if dy == -half_t - 1 or dy == half_t + 1:
                    put(lx, ly + dy, OUT)
                elif dy <= -1:
                    put(lx, ly + dy, WOOD_HI)
                elif dy == 0 or dy == 1:
                    put(lx, ly + dy, WOOD_MID)
                else:
                    put(lx, ly + dy, WOOD_DARK)
            if i == 0 or i == steps:
                for dy in range(-half_t, half_t + 1):
                    put(lx + (-1 if i == 0 else 1), ly + dy, OUT)

    draw_log(21, 50, 43, 45, half_t=2)
    draw_log(21, 45, 43, 50, half_t=2)

    if lit:
        for y in range(46, 52):
            for x in range(25, 40):
                if ((x - 32) / 7.5) ** 2 + ((y - 49) / 2.8) ** 2 <= 1.0:
                    h = (x * 17 + y * 31) % 5
                    if h == 0:
                        put(x, y, COAL_YEL)
                    elif h <= 2:
                        put(x, y, COAL_ORG)
                    else:
                        put(x, y, COAL_RED)

    for sx, sy, rx, ry in [(16, 49, 4, 3), (22, 53, 5, 3), (31, 55, 6, 3), (41, 53, 5, 3), (48, 50, 4, 3)]:
        draw_stone(sx, sy, rx, ry, warmth)

    return grid.resize((cell_size, cell_size), Image.Resampling.NEAREST)


def draw_campfire_flame_only(level: int, phase_idx: int, cell_size: int = 128) -> Image.Image:
    """
    Separate FLAME-ONLY animated pixel sprite aligned to the exact same 64x64 grid
    as `draw_campfire_base`, so ONLY the fire dances while stones & logs stay 100% stationary!
      level: 1=low embers, 2=medium cozy, 3=roaring bright
      phase_idx: 0, 1, 2 (distinct animated flame tongues!)
    """
    S = 64
    grid = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    px = grid.load()

    def put(x: int, y: int, col: tuple[int, int, int, int]) -> None:
        if 0 <= x < S and 0 <= y < S:
            px[x, y] = col

    flame_h = [0, 9, 18, 27][level] + (2 if phase_idx == 1 else -1 if phase_idx == 2 else 0)
    flame_w = [0, 4.8, 8.8, 12.0][level]
    lean = [-1.6, 0.2, 1.7][phase_idx]
    base_y = 48

    for y in range(base_y - flame_h, base_y + 1):
        t = (base_y - y) / max(1, flame_h)
        sway = lean * (t ** 1.2) + math.sin(t * 5.2 + phase_idx * 2.1) * (1.8 if level >= 2 else 0.7)
        half_w = flame_w * (1.0 - t ** 1.32) * (0.86 + 0.24 * math.sin(t * math.pi))
        for x in range(int(32 - flame_w - 5), int(32 + flame_w + 6)):
            dx = abs((x - 32) - sway)
            if dx <= half_w:
                norm = dx / max(0.5, half_w)
                if level >= 2 and norm < 0.34 and t < 0.56:
                    put(x, y, (255, 252, 210, 255))
                elif norm < 0.62 and t < 0.78:
                    put(x, y, (255, 224, 72, 255))
                elif norm < 0.86:
                    put(x, y, (255, 138, 34, 255))
                else:
                    put(x, y, (224, 56, 26, 255))

    # Side dancing tongues on medium/high flames for lively animation
    if level >= 2:
        for side, offset_h in [(-1, 10 if phase_idx != 0 else 13), (1, 11 if phase_idx != 2 else 14)]:
            sx_base = 32 + side * (5 if level == 2 else 7)
            for dy in range(offset_h):
                t = dy / max(1, offset_h)
                cx = int(round(sx_base + side * (2.5 * t) + lean * 0.4 * t))
                hw = max(0, int(round((2.4 if level == 2 else 3.2) * (1 - t))))
                for dx in range(-hw, hw + 1):
                    col = (255, 224, 72, 255) if t < 0.45 and abs(dx) <= 1 else (255, 138, 34, 255) if t < 0.78 else (224, 56, 26, 255)
                    put(cx + dx, base_y - 2 - dy, col)

    if level == 3:
        sparks_by_phase = [
            [(26, 19, (255, 224, 72, 255)), (37, 16, (255, 148, 38, 255)), (31, 13, (255, 252, 210, 255))],
            [(28, 15, (255, 252, 210, 255)), (39, 19, (255, 224, 72, 255)), (33, 11, (255, 148, 38, 255))],
            [(25, 17, (255, 148, 38, 255)), (36, 14, (255, 252, 210, 255)), (30, 18, (255, 224, 72, 255))],
        ]
        for sx, sy, col in sparks_by_phase[phase_idx]:
            put(sx, sy, col)
            put(sx + 1, sy, col)

    return grid.resize((cell_size, cell_size), Image.Resampling.NEAREST)


def _compute_sky_water_masks(ref_img: Image.Image) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Computes clean sky, cloud, and pond water masks from the summer reference map
    so bright pink cherry blossoms and white winter snow on trees are NEVER mistaken for clouds!"""
    arr = np.array(ref_img.convert("RGB"), dtype=np.float32) / 255.0
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]

    luma = 0.299 * r + 0.587 * g + 0.114 * b
    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    sat = (max_c - min_c) / (max_c + 1e-5)

    green_excess = g - np.maximum(r, b)
    sky_zone = np.clip((0.57 - yy) / 0.07, 0.0, 1.0)
    sky_mask = sky_zone * np.clip((0.05 - green_excess) / 0.06, 0.0, 1.0) * np.clip((luma - 0.38) / 0.18, 0.0, 1.0)
    cloud_sunset = sky_mask * np.clip((0.28 - sat) / 0.18, 0.0, 1.0) * np.clip((luma - 0.72) / 0.15, 0.0, 1.0)
    cloud_night = sky_mask * np.clip((0.18 - sat) / 0.14, 0.0, 1.0) * np.clip((luma - 0.84) / 0.10, 0.0, 1.0)

    water_zone = np.clip((yy - 0.65) / 0.05, 0.0, 1.0) * np.clip((xx - 0.43) / 0.08, 0.0, 1.0)
    water_sig = np.clip((b - r + 0.04) / 0.18, 0.0, 1.0) * np.clip((0.06 - green_excess) / 0.08, 0.0, 1.0)
    water_mask = water_zone * water_sig
    return sky_mask, cloud_sunset, cloud_night, water_mask


def build_sunset_relight(day_img: Image.Image, ref_mask_img: Image.Image | None = None, season: str = "summer") -> Image.Image:
    """
    Semantic Pixel-4K Golden Hour Sunset re-lighting from a Day master painting:
    100% pixel-aligned horizon, trees, rocks, path, flowers, cherry blossoms, autumn leaves, and winter snow!
    """
    arr = np.array(day_img.convert("RGB"), dtype=np.float32) / 255.0
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    ref = ref_mask_img.resize((w, h), Image.Resampling.LANCZOS) if ref_mask_img is not None else day_img
    sky_mask, cloud_mask, _cloud_night, water_mask = _compute_sky_water_masks(ref)
    if season == "winter":
        _, _, _, water_mask = _compute_sky_water_masks(day_img)
    pure_sky = np.clip(sky_mask - cloud_mask * 0.85, 0.0, 1.0)

    # Golden-hour sky gradient: dusty lavender-blue zenith -> peach-coral -> warm golden horizon
    t_sky = np.clip(yy / 0.54, 0.0, 1.0)
    sky_r = np.where(t_sky < 0.5, 0.34 + (0.86 - 0.34) * (t_sky / 0.5), 0.86 + (1.00 - 0.86) * ((t_sky - 0.5) / 0.5))
    sky_g = np.where(t_sky < 0.5, 0.36 + (0.55 - 0.36) * (t_sky / 0.5), 0.55 + (0.80 - 0.55) * ((t_sky - 0.5) / 0.5))
    sky_b = np.where(t_sky < 0.5, 0.58 + (0.50 - 0.58) * (t_sky / 0.5), 0.50 + (0.48 - 0.50) * ((t_sky - 0.5) / 0.5))

    # Soft setting sun glow centered right behind the Viridian hills
    sun_d = np.sqrt(((xx - 0.50) * 1.45) ** 2 + ((yy - 0.51) * 2.1) ** 2)
    sun_glow = np.exp(-sun_d * sun_d * 5.2) * sky_mask

    # 1. Warm golden-hour grade for all landscape/foliage/stones (winter keeps rosy-lavender snow shadows!)
    if season == "winter":
        out_r = np.clip(r * 1.04 + 0.04 * luma, 0.0, 1.0)
        out_g = np.clip(g * 0.88 + 0.02 * luma, 0.0, 1.0)
        out_b = np.clip(b * 0.84 + 0.05 * (1.0 - luma), 0.0, 1.0)
    else:
        out_r = np.clip(r * 1.13 + 0.045 * luma, 0.0, 1.0)
        out_g = np.clip(g * 0.94 + 0.015 * luma, 0.0, 1.0)
        out_b = np.clip(b * 0.72 + 0.03 * (1.0 - luma), 0.0, 1.0)

    # 2. Blend painted sky + sunlit golden-peach clouds
    out_r = out_r * (1.0 - pure_sky) + sky_r * pure_sky
    out_g = out_g * (1.0 - pure_sky) + sky_g * pure_sky
    out_b = out_b * (1.0 - pure_sky) + sky_b * pure_sky

    cloud_r = np.clip(0.92 + luma * 0.12, 0.0, 1.0)
    cloud_g = np.clip(0.68 + luma * 0.18, 0.0, 1.0)
    cloud_b = np.clip(0.56 + luma * 0.14, 0.0, 1.0)
    out_r = out_r * (1.0 - cloud_mask) + cloud_r * cloud_mask
    out_g = out_g * (1.0 - cloud_mask) + cloud_g * cloud_mask
    out_b = out_b * (1.0 - cloud_mask) + cloud_b * cloud_mask

    # Add warm golden sun bloom in sky
    out_r = np.clip(out_r + sun_glow * 0.30, 0.0, 1.0)
    out_g = np.clip(out_g + sun_glow * 0.22, 0.0, 1.0)
    out_b = np.clip(out_b + sun_glow * 0.08, 0.0, 1.0)

    # 3. Copper-rose & amber pond water reflections
    water_ref_x = np.exp(-((xx - 0.64) / 0.22) ** 2)
    w_r = np.clip(0.55 + luma * 0.44 + water_ref_x * 0.18, 0.0, 1.0)
    w_g = np.clip(0.38 + luma * 0.36 + water_ref_x * 0.10, 0.0, 1.0)
    w_b = np.clip(0.46 + luma * 0.24 - water_ref_x * 0.06, 0.0, 1.0)
    wm = water_mask * 0.78
    out_r = out_r * (1.0 - wm) + w_r * wm
    out_g = out_g * (1.0 - wm) + w_g * wm
    out_b = out_b * (1.0 - wm) + w_b * wm

    out = np.stack([out_r, out_g, out_b], axis=-1)
    return Image.fromarray(np.clip(out * 255.0, 0, 255).astype(np.uint8), "RGB")


def build_night_relight(day_img: Image.Image, ref_mask_img: Image.Image | None = None, season: str = "summer") -> Image.Image:
    """
    Semantic Pixel-4K Starry Moonlit Night re-lighting from a Day master painting:
    Deep midnight indigo sky, crisp pixel crescent moon, moonlit pond reflections,
    and cool moonlit foliage/blossoms/snow with zero blur!
    """
    arr = np.array(day_img.convert("RGB"), dtype=np.float32) / 255.0
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    ref = ref_mask_img.resize((w, h), Image.Resampling.LANCZOS) if ref_mask_img is not None else day_img
    sky_mask, _cloud_sunset, cloud_mask, water_mask = _compute_sky_water_masks(ref)
    if season == "winter":
        _, _, _, water_mask = _compute_sky_water_masks(day_img)
    pure_sky = np.clip(sky_mask - cloud_mask * 0.82, 0.0, 1.0)

    # 1. Cool moonlit twilight grade on landscape (winter snow glows crisp silver-blue; spring sakura keeps soft moonlit pink!)
    if season == "winter":
        out_r = np.clip(r * 0.44 + 0.05 * luma, 0.0, 1.0)
        out_g = np.clip(g * 0.54 + 0.07 * luma, 0.0, 1.0)
        out_b = np.clip(b * 0.72 + 0.11 * luma + 0.04, 0.0, 1.0)
    elif season == "spring":
        out_r = np.clip(r * 0.42 + 0.04 * luma, 0.0, 1.0)
        out_g = np.clip(g * 0.43 + 0.04 * luma, 0.0, 1.0)
        out_b = np.clip(b * 0.64 + 0.10 * luma + 0.04, 0.0, 1.0)
    else:
        out_r = np.clip(r * 0.34 + 0.03 * luma, 0.0, 1.0)
        out_g = np.clip(g * 0.44 + 0.05 * luma, 0.0, 1.0)
        out_b = np.clip(b * 0.64 + 0.11 * luma + 0.04, 0.0, 1.0)

    # 2. Velvety-smooth midnight-indigo sky gradient (zero horizontal seam!)
    t_sky = np.clip(yy / 0.56, 0.0, 1.0) ** 1.15
    sky_r = 0.045 + 0.085 * t_sky
    sky_g = 0.070 + 0.135 * t_sky
    sky_b = 0.155 + 0.195 * t_sky
    out_r = out_r * (1.0 - pure_sky) + sky_r * pure_sky
    out_g = out_g * (1.0 - pure_sky) + sky_g * pure_sky
    out_b = out_b * (1.0 - pure_sky) + sky_b * pure_sky

    # Soft moonlit slate-indigo clouds blending seamlessly into night sky
    cl_r = sky_r + 0.07 + 0.06 * luma
    cl_g = sky_g + 0.08 + 0.08 * luma
    cl_b = sky_b + 0.10 + 0.10 * luma
    out_r = out_r * (1.0 - cloud_mask) + cl_r * cloud_mask
    out_g = out_g * (1.0 - cloud_mask) + cl_g * cloud_mask
    out_b = out_b * (1.0 - cloud_mask) + cl_b * cloud_mask

    # 3. Crisp pixel crescent moon in upper-right sky + soft halo
    mx, my = 0.64, 0.165
    # Aspect-corrected pixel coordinates for a crisp circle
    dx = (xx - mx) * (w / h)
    dy = yy - my
    dist_moon = np.sqrt(dx * dx + dy * dy)
    halo = np.exp(-dist_moon * dist_moon * 95.0) * sky_mask
    out_r = np.clip(out_r + halo * 0.26, 0.0, 1.0)
    out_g = np.clip(out_g + halo * 0.30, 0.0, 1.0)
    out_b = np.clip(out_b + halo * 0.38, 0.0, 1.0)

    # Crescent silhouette (outer circle minus offset inner circle)
    dx2 = (xx - (mx - 0.013)) * (w / h)
    dy2 = yy - (my - 0.008)
    in_crescent = (dist_moon <= 0.044) & (np.sqrt(dx2 * dx2 + dy2 * dy2) >= 0.036) & (sky_mask > 0.35)
    out_r = np.where(in_crescent, 0.96, out_r)
    out_g = np.where(in_crescent, 0.97, out_g)
    out_b = np.where(in_crescent, 0.88, out_b)

    # 4. Sapphire twilight pond + shimmering silver moonlight column below moon!
    moon_col = np.exp(-((xx - 0.66) / 0.085) ** 2) * np.clip((yy - 0.68) / 0.08, 0.0, 1.0)
    ripple_wave = 0.55 + 0.45 * np.sin(yy * 175.0 + np.sin(xx * 42.0) * 1.4)
    shimmer = moon_col * ripple_wave * water_mask
    out_r = np.clip(out_r + shimmer * 0.42, 0.0, 1.0)
    out_g = np.clip(out_g + shimmer * 0.50, 0.0, 1.0)
    out_b = np.clip(out_b + shimmer * 0.58, 0.0, 1.0)

    out = np.stack([out_r, out_g, out_b], axis=-1)
    return Image.fromarray(np.clip(out * 255.0, 0, 255).astype(np.uint8), "RGB")


def encode_webp_data_uri(img: Image.Image, lossless: bool = False, quality: int = 95) -> tuple[str, int]:
    buf = io.BytesIO()
    if lossless:
        img.save(buf, format="WEBP", lossless=True, quality=100, method=6)
    else:
        img.save(buf, format="WEBP", quality=quality, method=6)
    raw_bytes = buf.getvalue()
    b64 = base64.b64encode(raw_bytes).decode("ascii")
    return f"data:image/webp;base64,{b64}", len(raw_bytes)


def make_checkerboard(w: int, h: int, sq: int = 16) -> Image.Image:
    y, x = np.indices((h, w))
    even = ((x // sq) + (y // sq)) % 2 == 0
    arr = np.empty((h, w, 4), dtype=np.uint8)
    arr[even] = [46, 52, 62, 255]
    arr[~even] = [34, 38, 46, 255]
    return Image.fromarray(arr, "RGBA")


def pack_kanto_theme(theme_dir: Path) -> None:
    raw_dir = theme_dir / "raw-assets"
    cell = 128  # 4x higher pixel density than v1 (128x128 lossless RGBA per frame!)

    characters = ["pikachu", "bulbasaur", "squirtle", "charmander"]
    # Atlas layout: 16 columns x 5 rows of 128x128 = 2048 x 640 lossless RGBA WebP!
    # Row 0..3: Pikachu, Bulbasaur, Squirtle, Charmander (16 frames each)
    # Row 4 cols 0..3: pokeball, pokeballGlow, berryBasket, oranBerry
    # Row 4 cols 4..7: campfireUnlit, campfireLow, campfireMed, campfireHigh
    atlas_w = 16 * cell
    atlas_h = 5 * cell
    atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))

    meta: dict[str, object] = {
        "cellSize": cell,
        "atlasWidth": atlas_w,
        "atlasHeight": atlas_h,
        "characters": {},
        "props": {},
    }

    for row_idx, char_id in enumerate(characters):
        src = raw_dir / f"{char_id}.jpg"
        if not src.exists():
            raise FileNotFoundError(f"Missing raw character sheet: {src}")
        print(f"Processing {char_id} at {cell}x{cell} lossless...")
        frames = slice_and_normalize_sheet(
            src,
            cols=4,
            rows=4,
            cell_size=cell,
            target_fill=0.86,
            anchor="bottom",
            slim_charmander=False,
        )
        for f_idx, frame in enumerate(frames):
            atlas.alpha_composite(frame, (f_idx * cell, row_idx * cell))
        meta["characters"][char_id] = {"row": row_idx, "frames": len(frames)}

    props_src = raw_dir / "props.jpg"
    print(f"Processing props at {cell}x{cell} lossless...")
    prop_frames = slice_and_normalize_sheet(props_src, cols=2, rows=2, cell_size=cell, target_fill=0.84, anchor="center")
    prop_names = ["pokeball", "pokeballGlow", "berryBasket", "oranBerry"]
    for idx, (pname, pframe) in enumerate(zip(prop_names, prop_frames)):
        atlas.alpha_composite(pframe, (idx * cell, 4 * cell))
        meta["props"][pname] = {"col": idx, "row": 4}

    # Separated STATIC Stone-Ring Campfire Bases + ANIMATED Flame-Only Sprites (Row 4 cols 4..11)
    # Stones & logs stay 100% still; ONLY the fire moves!
    campfire_sprites = [
        ("campfireBaseUnlit", draw_campfire_base(False, cell)),
        ("campfireBaseLit",   draw_campfire_base(True, cell)),
        ("flameLow0",         draw_campfire_flame_only(1, 0, cell)),
        ("flameLow1",         draw_campfire_flame_only(1, 1, cell)),
        ("flameMed0",         draw_campfire_flame_only(2, 0, cell)),
        ("flameMed1",         draw_campfire_flame_only(2, 1, cell)),
        ("flameHigh0",        draw_campfire_flame_only(3, 0, cell)),
        ("flameHigh1",        draw_campfire_flame_only(3, 1, cell)),
        ("flameHigh2",        draw_campfire_flame_only(3, 2, cell)),
    ]
    for offset, (cname, cimg) in enumerate(campfire_sprites):
        col = 4 + offset
        atlas.alpha_composite(cimg, (col * cell, 4 * cell))
        meta["props"][cname] = {"col": col, "row": 4}

    # Visual QA atlas preview (downscaled 50% only for quick inspection; actual atlas is full 2048x640)
    qa_bg = make_checkerboard(atlas_w, atlas_h, sq=16)
    qa_bg.alpha_composite(atlas)
    qa_bg.save(theme_dir / "atlas-preview.png")
    atlas.save(theme_dir / "atlas-rgba.png")

    atlas_uri, atlas_bytes = encode_webp_data_uri(atlas, lossless=True)
    print(f"Atlas WebP (lossless RGBA {atlas_w}x{atlas_h}): {atlas_bytes / 1024:.1f} KB")

    # Pack unlockable / extra Pokémon as INDIVIDUAL lazy-loaded 2048x128 lossless WebP strips
    # in themes/<id>/sprites/<pokemon>.webp (loaded on demand via Hermes ctx.files!) + tiny 48x48 embedded portraits!
    extra_species = [
        ("eevee", 0.86),
        ("ditto", 0.78),
        ("jigglypuff", 0.80),
        ("mimikyu", 0.86),
        ("snorlax", 0.94),
    ]
    sprites_dir = theme_dir / "sprites"
    sprites_dir.mkdir(parents=True, exist_ok=True)
    portraits: dict[str, str] = {}
    extra_strips: list[Image.Image] = []

    for sp_id, fill_ratio in extra_species:
        src = raw_dir / f"{sp_id}.jpg"
        if not src.exists():
            print(f"Skipping optional extra species (not found): {src}")
            continue
        print(f"Processing lazy species {sp_id} at {cell}x{cell} lossless...")
        frames = slice_and_normalize_sheet(
            src,
            cols=4,
            rows=4,
            cell_size=cell,
            target_fill=fill_ratio,
            anchor="bottom",
            bg_key="auto",
        )
        strip = Image.new("RGBA", (16 * cell, cell), (0, 0, 0, 0))
        for f_idx, frame in enumerate(frames):
            strip.alpha_composite(frame, (f_idx * cell, 0))
        out_webp = sprites_dir / f"{sp_id}.webp"
        strip.save(out_webp, format="WEBP", lossless=True, quality=100, method=6)
        print(f"  -> Lazy strip {out_webp.name}: {out_webp.stat().st_size / 1024:.1f} KB")
        extra_strips.append(strip)

        # Tiny 48x48 portrait icon (frame 4 idle) embedded in JSON (~1.5 KB) for instant 0ms Pokédex/Selector!
        portrait_img = frames[4].resize((48, 48), Image.Resampling.LANCZOS)
        p_uri, p_bytes = encode_webp_data_uri(portrait_img, lossless=False, quality=92)
        portraits[sp_id] = p_uri
        meta["characters"][sp_id] = {"external": f"sprites/{sp_id}.webp", "frames": len(frames)}
        print(f"  -> Embedded portrait {sp_id}: {p_bytes / 1024:.1f} KB")

    if extra_strips:
        ext_h = len(extra_strips) * cell
        ext_canvas = make_checkerboard(16 * cell, ext_h, sq=16)
        for idx, st in enumerate(extra_strips):
            ext_canvas.alpha_composite(st, (0, idx * cell))
        ext_canvas.save(theme_dir / "extras-preview.png")

    # Full-resolution 1344x756 HD-2D Pixel-4K Scenery!
    day_src = raw_dir / "bg-4k-day.jpg"
    if not day_src.exists():
        day_src = raw_dir / "bg-day.jpg"
    day_raw = Image.open(day_src).convert("RGB")
    # Crisp edge sharpening so every leaf, pebble, flower, and water ripple pops!
    day_hd = day_raw.filter(ImageFilter.UnsharpMask(radius=1.0, percent=85, threshold=2))
    sunset_hd = build_sunset_relight(day_hd)
    night_hd = build_night_relight(day_hd)

    # Save visual QA previews for Sunset & Night
    day_hd.save(theme_dir / "bg-day-preview.png")
    sunset_hd.save(theme_dir / "bg-sunset-preview.png")
    night_hd.save(theme_dir / "bg-night-preview.png")

    bg_uris = {}
    for name, img in [("day", day_hd), ("sunset", sunset_hd), ("night", night_hd)]:
        uri, nbytes = encode_webp_data_uri(img, lossless=False, quality=95)
        bg_uris[name] = uri
        print(f"Backdrop {name} HD WebP ({img.width}x{img.height} q=95): {nbytes / 1024:.1f} KB")

    meta["bgWidth"] = day_hd.width
    meta["bgHeight"] = day_hd.height

    # Pack REAL hand-drawn seasonal Pixel-4K scenery (Spring Cherry Blossoms, Autumn, Winter Snow)
    # Each season gets full-res Day + pixel-exact Golden Sunset + Starry Crescent-Moon Night WebPs!
    seasons_dir = theme_dir / "seasons"
    seasons_dir.mkdir(parents=True, exist_ok=True)
    seasonal_rows: list[tuple[Image.Image, Image.Image, Image.Image]] = []
    for season_id in ["spring", "autumn", "winter"]:
        s_src = raw_dir / f"bg-4k-{season_id}.jpg"
        if not s_src.exists():
            print(f"Skipping optional season (not found): {s_src}")
            continue
        s_raw = Image.open(s_src).convert("RGB")
        if s_raw.size != day_hd.size:
            s_raw = s_raw.resize(day_hd.size, Image.Resampling.LANCZOS)
        s_day = s_raw.filter(ImageFilter.UnsharpMask(radius=1.0, percent=85, threshold=2))
        s_sunset = build_sunset_relight(s_day, ref_mask_img=day_hd, season=season_id)
        s_night = build_night_relight(s_day, ref_mask_img=day_hd, season=season_id)
        for sky_name, simg in [("day", s_day), ("sunset", s_sunset), ("night", s_night)]:
            out_webp = seasons_dir / f"{season_id}_{sky_name}.webp"
            simg.save(out_webp, format="WEBP", quality=90, method=6)
            print(f"Season {season_id}_{sky_name} HD WebP ({simg.width}x{simg.height} q=90): {out_webp.stat().st_size / 1024:.1f} KB")
        seasonal_rows.append((s_day, s_sunset, s_night))

    if seasonal_rows:
        tw, th = 448, 252
        grid_img = Image.new("RGB", (tw * 3, th * len(seasonal_rows)), (16, 18, 24))
        for r_idx, (sd, ss, sn) in enumerate(seasonal_rows):
            grid_img.paste(sd.resize((tw, th), Image.Resampling.LANCZOS), (0, r_idx * th))
            grid_img.paste(ss.resize((tw, th), Image.Resampling.LANCZOS), (tw, r_idx * th))
            grid_img.paste(sn.resize((tw, th), Image.Resampling.LANCZOS), (tw * 2, r_idx * th))
        grid_img.save(theme_dir / "seasons-preview.png")
        print(f"Wrote 3x3 seasonal QA sheet: {theme_dir / 'seasons-preview.png'}")

    compiled = {
        "meta": meta,
        "atlasUri": atlas_uri,
        "portraits": portraits,
        "backgrounds": bg_uris,
    }
    out_json = theme_dir / "compiled-assets.json"
    out_json.write_text(json.dumps(compiled), encoding="utf-8")
    print(f"Wrote {out_json} ({out_json.stat().st_size / 1024:.1f} KB total JSON)")


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "themes" / "kanto-companions"
    pack_kanto_theme(target)
