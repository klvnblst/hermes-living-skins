#!/usr/bin/env python3
"""
Nous Biscuit Camp — Photorealistic Polymer-Clay Asset Packer & River Flow-Map Builder.

Produces:
  - sprites/nous_girl.webp       (16x1 strip of 160x160 smooth RGBA WebP)
  - sprites/hermes_robot.webp    (16x1 strip of 160x160 smooth RGBA WebP)
  - sprites/props.webp           (4x1 strip of 160x160: kettle, coffeeMug, hangingStar, hangingMoon)
  - seasons/<season>_<sky>.webp  (12 pixel-aligned 1344x756 WebP q=88..90 maps)
  - river_mask.png               (cropped alpha mask strictly over flowing water)
  - river_flow.png               (RG flow-map encoding smooth downstream S-curve top->bottom)
  - water_noise.png              (256x256 mathematically periodic seamless dual-channel noise)
  - compiled-assets.json         (base64 summer_day/sunset/night + river maps + metadata)
  - QA previews: atlas-preview.png, seasons-preview.png, river-mask-preview.png
"""

from __future__ import annotations

import base64
import io
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


THEME_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = THEME_DIR / "raw-assets"
SPRITES_DIR = THEME_DIR / "sprites"
SEASONS_DIR = THEME_DIR / "seasons"

RIVER_BOUNDS = {"u0": 0.04, "v0": 0.54, "u1": 0.88, "v1": 1.00}

# Exact calibrated polygons in normalized UV (from calibration-grid.png)
RIVER_POLYS_UV = [
    # Upper stream above bridge (distant valley -> behind wooden desk/telescope)
    [
        (0.555, 0.562), (0.618, 0.560), (0.630, 0.580),
        (0.605, 0.612), (0.555, 0.625), (0.520, 0.615),
        (0.528, 0.585),
    ],
    # Main stream under bridge -> flowing down-left to bottom foreground
    [
        (0.660, 0.678), (0.785, 0.680), (0.835, 0.728),
        (0.840, 0.775), (0.815, 0.822), (0.730, 0.875),
        (0.575, 0.945), (0.440, 1.000), (0.040, 1.000),
        (0.040, 0.940), (0.145, 0.905), (0.310, 0.855),
        (0.495, 0.805), (0.615, 0.752), (0.655, 0.708),
    ],
]

# Smoothly subtract the wooden bridge arch & signpost rock zone from water mask
BRIDGE_EXCLUDE_UV = [
    (0.625, 0.635), (0.835, 0.635), (0.835, 0.715),
    (0.768, 0.676), (0.722, 0.672), (0.678, 0.692),
    (0.635, 0.720), (0.620, 0.680),
]

# Foreground cattail reeds clump (bottom-left bank)
REEDS_EXCLUDE_UV = [
    (0.285, 0.780), (0.355, 0.780), (0.358, 0.905), (0.285, 0.905),
]


def clean_green_smooth(img: Image.Image) -> Image.Image:
    """
    Smooth photorealistic #00FF00 lime-green chroma-keying with soft anti-aliased
    alpha ramp + 2-pass green-spill neutralization (ideal for macro polymer-clay figurines).
    """
    rgba = np.array(img.convert("RGBA"), dtype=np.float32)
    r, g, b = rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2]

    # Greenness excess over max(r, b)
    max_rb = np.maximum(r, b)
    excess = g - max_rb

    # Soft alpha ramp: pure green background -> 0, clay edge -> smooth blend, subject -> 255
    alpha = np.clip((105.0 - excess) / 72.0, 0.0, 1.0)
    # Also ensure very bright pure neon green is cleanly zeroed
    neon = (g > 180.0) & (r < 95.0) & (b < 95.0)
    alpha[neon] = 0.0
    # Solid interior subjects (low green excess) stay fully opaque
    alpha[excess < 28.0] = 1.0

    # Neutralize green spill on semi-transparent fringe AND outer clay pixels
    spill = np.clip((g - max_rb - 4.0) / 80.0, 0.0, 1.0)
    near_bg = alpha < 0.995
    # Pad mask for 2-pixel neighborhood despill
    edge = near_bg.copy()
    for _ in range(2):
        p = np.pad(edge, 1, mode="constant", constant_values=True)
        edge = (
            p[:-2, :-2] | p[:-2, 1:-1] | p[:-2, 2:]
            | p[1:-1, :-2] | p[1:-1, 1:-1] | p[1:-1, 2:]
            | p[2:, :-2] | p[2:, 1:-1] | p[2:, 2:]
        )

    # Cap green near max(r, b) gently so black hair/dress & white socks have zero lime fringe
    cap_g = np.minimum(g, max_rb + 6.0)
    g_out = np.where(edge & (excess > 6.0), cap_g, g)
    # Slightly darken fringe luminance where bright neon green bled onto dark outlines
    dark_edge = edge & (alpha > 0.0) & (alpha < 0.85) & (max_rb < 90.0)
    r_out = np.where(dark_edge, r * (0.72 + 0.28 * alpha), r)
    g_out = np.where(dark_edge, g_out * (0.68 + 0.32 * alpha), g_out)
    b_out = np.where(dark_edge, b * (0.72 + 0.28 * alpha), b)

    # Kill tiny isolated alpha specks
    alpha_u8 = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    alpha_u8[alpha_u8 < 18] = 0

    out = np.stack([
        np.clip(r_out, 0, 255).astype(np.uint8),
        np.clip(g_out, 0, 255).astype(np.uint8),
        np.clip(b_out, 0, 255).astype(np.uint8),
        alpha_u8,
    ], axis=-1)
    return Image.fromarray(out, "RGBA")


def find_grid_cuts(img: Image.Image, cols: int, rows: int) -> tuple[list[int], list[int]]:
    arr = np.array(img.convert("RGB"), dtype=np.int16)
    h, w, _ = arr.shape
    excess = arr[:, :, 1] - np.maximum(arr[:, :, 0], arr[:, :, 2])
    fg = ~((excess > 72) & (arr[:, :, 1] > 125))
    col_fg = fg.sum(axis=0)
    row_fg = fg.sum(axis=1)

    def splits(counts: np.ndarray, length: int, divs: int) -> list[int]:
        cuts = [0]
        band = max(12, int(length * 0.055))
        for k in range(1, divs):
            nom = int(round(length * k / divs))
            lo = max(1, nom - band)
            hi = min(length - 1, nom + band + 1)
            win = counts[lo:hi]
            mv = int(win.min())
            cands = np.where(win == mv)[0] + lo
            cuts.append(int(cands[np.argmin(np.abs(cands - nom))]))
        cuts.append(length)
        return cuts

    return splits(col_fg, w, cols), splits(row_fg, h, rows)


def slice_smooth_sheet(
    path: Path,
    cols: int,
    rows: int,
    cell_size: int = 160,
    target_fill: float = 0.88,
    anchor: str = "bottom",
    uniform_scale: bool = True,
) -> tuple[list[Image.Image], list[dict]]:
    raw = Image.open(path).convert("RGB")
    xcuts, ycuts = find_grid_cuts(raw, cols, rows)
    crops = []
    max_dim = 1

    for r in range(rows):
        for c in range(cols):
            sub = raw.crop((xcuts[c], ycuts[r], xcuts[c + 1], ycuts[r + 1]))
            clean = clean_green_smooth(sub)
            bbox = clean.getbbox()
            crops.append((clean, bbox))
            if bbox:
                max_dim = max(max_dim, bbox[2] - bbox[0], bbox[3] - bbox[1])

    frames: list[Image.Image] = []
    meta_list: list[dict] = []
    usable = cell_size * target_fill

    for clean, bbox in crops:
        canvas = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
        info = {"w": 0, "h": 0, "ox": 0, "oy": 0}
        if bbox:
            cropped = clean.crop(bbox)
            if uniform_scale:
                scale = usable / max(1, max_dim)
            else:
                scale = usable / max(1, cropped.width, cropped.height)
            nw = max(1, int(round(cropped.width * scale)))
            nh = max(1, int(round(cropped.height * scale)))
            resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

            ox = (cell_size - nw) // 2
            if anchor == "bottom":
                oy = cell_size - nh - 6
            elif anchor == "top":
                oy = 4
            else:
                oy = (cell_size - nh) // 2
            oy = max(0, min(cell_size - nh, oy))
            canvas.alpha_composite(resized, (ox, oy))
            info = {"w": nw, "h": nh, "ox": ox, "oy": oy}
        frames.append(canvas)
        meta_list.append(info)
    return frames, meta_list


def detect_kettle_spout(kettle_img: Image.Image) -> dict:
    """Finds the upper-right spout tip pixel of the packed kettle sprite in cell-normalized coords."""
    arr = np.array(kettle_img)
    alpha = arr[:, :, 3]
    h, w = alpha.shape
    ys, xs = np.where(alpha > 120)
    if len(xs) == 0:
        return {"u": 0.86, "v": 0.34}
    # Spout sits in the rightmost 22% of the opaque bounding box, take its highest opaque pixel cluster
    x_max = xs.max()
    x_min = xs.min()
    spout_band = xs >= (x_min + (x_max - x_min) * 0.78)
    sxs = xs[spout_band]
    sys_ = ys[spout_band]
    top_y = sys_.min()
    tip_mask = sys_ <= top_y + 6
    tip_x = float(np.mean(sxs[tip_mask]))
    tip_y = float(np.mean(sys_[tip_mask]))
    return {"u": round(tip_x / w, 3), "v": round(tip_y / h, 3)}


def build_periodic_water_noise(size: int = 256) -> Image.Image:
    """Generates a mathematically 100% periodic seamless 2-channel water height/caustic map."""
    y = np.linspace(0.0, 2.0 * np.pi, size, endpoint=False, dtype=np.float32)[:, None]
    x = np.linspace(0.0, 2.0 * np.pi, size, endpoint=False, dtype=np.float32)[None, :]

    def layer(freqs_and_amps: list[tuple[int, int, float, float]]) -> np.ndarray:
        acc = np.zeros((size, size), dtype=np.float32)
        for fx, fy, amp, ph in freqs_and_amps:
            acc += amp * np.sin(fx * x + fy * y + ph)
        acc = (acc - acc.min()) / max(1e-5, acc.max() - acc.min())
        return acc

    r_ch = layer([
        (2, 3, 0.34, 0.2), (-3, 4, 0.26, 1.4), (5, 2, 0.16, 2.7),
        (1, 7, 0.14, 0.9), (-6, 5, 0.12, 3.8), (8, -3, 0.08, 4.9),
        (4, 11, 0.07, 1.2), (-9, 8, 0.06, 5.2),
    ])
    g_ch = layer([
        (3, 5, 0.30, 1.1), (-4, 6, 0.24, 2.3), (7, 3, 0.18, 0.5),
        (-2, 9, 0.15, 3.1), (9, 6, 0.11, 4.2), (-11, 4, 0.08, 2.0),
        (6, 13, 0.07, 0.8), (-13, 9, 0.06, 5.7),
    ])
    # Slightly sharpen wave crests for crisp sunlight glints
    r_ch = np.clip(0.5 + (r_ch - 0.5) * 1.28, 0.0, 1.0)
    g_ch = np.clip(0.5 + (g_ch - 0.5) * 1.28, 0.0, 1.0)
    b_ch = 0.5 * (r_ch + g_ch)

    rgb = np.stack([r_ch, g_ch, b_ch], axis=-1)
    return Image.fromarray(np.clip(rgb * 255.0, 0, 255).astype(np.uint8), "RGB")


def build_river_mask_and_flow(summer_img: Image.Image, winter_img: Image.Image) -> tuple[Image.Image, Image.Image, Image.Image]:
    """
    Computes crisp water-only `river_mask` inside RIVER_BOUNDS using calibrated polygons
    AND blue/cyan water pixel segmentation so rocks, lily pads, bridge planks, and reeds
    stay 100% sharp and motionless above the flowing water!
    """
    w, h = summer_img.size
    poly_im = Image.new("L", (w, h), 0)
    dr = ImageDraw.Draw(poly_im)
    for poly in RIVER_POLYS_UV:
        dr.polygon([(u * w, v * h) for u, v in poly], fill=255)
    for exc in [BRIDGE_EXCLUDE_UV, REEDS_EXCLUDE_UV]:
        dr.polygon([(u * w, v * h) for u, v in exc], fill=0)

    poly_mask = np.array(poly_im, dtype=np.float32) / 255.0

    # Combine water color signature from Summer & Winter (Winter has lily pads cleanly removed!)
    def water_score(im: Image.Image) -> np.ndarray:
        arr = np.array(im.convert("RGB"), dtype=np.float32) / 255.0
        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        # Water is cooler (b >= r - 0.03), not bright green moss/lily pad (g - max(r, b) low)
        cool = np.clip((b - r + 0.075) / 0.14, 0.0, 1.0)
        not_green_pad = np.clip((0.048 - (g - b)) / 0.095, 0.0, 1.0)
        not_bright_warm = np.clip((0.11 - (r - b)) / 0.12, 0.0, 1.0)
        # Keep glossy white water reflection streaks under the bridge
        luma = 0.299 * r + 0.587 * g + 0.114 * b
        bright_foam = np.clip((luma - 0.65) / 0.18, 0.0, 1.0) * np.clip((0.12 - np.abs(r - b)) / 0.12, 0.0, 1.0)
        # Exclude very dark brown wood shadows under bridge bank, keep teal shadow water
        not_wood = np.clip((luma - 0.09) / 0.12, 0.0, 1.0)
        return np.clip((cool * not_green_pad * not_bright_warm * not_wood) + bright_foam * 0.55, 0.0, 1.0)

    # Use Summer's water signature so lily pads in Summer stay crisp & static,
    # and softly feather the bank edges.
    sig = water_score(summer_img)
    mask_full = poly_mask * sig
    # Morphological clean-up via smooth blur + gentle threshold + soft 2px bank feather
    mask_im = Image.fromarray(np.clip(mask_full * 255.0, 0, 255).astype(np.uint8), "L")
    mask_im = mask_im.filter(ImageFilter.GaussianBlur(radius=1.8))
    m_arr = np.array(mask_im, dtype=np.float32) / 255.0
    m_arr = np.clip((m_arr - 0.22) / 0.55, 0.0, 1.0) * poly_mask
    # Re-apply a soft outer feather strictly for smooth anti-aliased water shoreline blend
    mask_final = Image.fromarray(np.clip(m_arr * 255.0, 0, 255).astype(np.uint8), "L").filter(
        ImageFilter.GaussianBlur(radius=1.2)
    )

    # Crop to RIVER_BOUNDS
    x0 = int(round(RIVER_BOUNDS["u0"] * w))
    y0 = int(round(RIVER_BOUNDS["v0"] * h))
    x1 = int(round(RIVER_BOUNDS["u1"] * w))
    y1 = int(round(RIVER_BOUNDS["v1"] * h))
    mask_crop = mask_final.crop((x0, y0, x1, y1))

    # Build smooth downstream S-curve flow-map (RG [0..255] mapping vector [-1..1])
    # River flows from upper-center (u=0.58, v=0.56) -> under bridge (u=0.72, v=0.70)
    # -> bends right-lower (u=0.72, v=0.78) -> sweeps down-left (u=0.22, v=0.98)
    cw, ch = mask_crop.size
    yy = np.linspace(RIVER_BOUNDS["v0"], RIVER_BOUNDS["v1"], ch, dtype=np.float32)[:, None]
    xx = np.linspace(RIVER_BOUNDS["u0"], RIVER_BOUNDS["u1"], cw, dtype=np.float32)[None, :]

    # Downstream tangent field as smooth function of scene v:
    # v < 0.68: flows gently down-right toward bridge (vx=+0.45, vy=+0.89)
    # v 0.68..0.77: curving under bridge straight down-left-ish (vx=-0.15, vy=+0.98)
    # v > 0.77: sweeps steadily down-left to bottom foreground (vx=-0.82, vy=+0.57)
    t_upper = np.clip((0.70 - yy) / 0.08, 0.0, 1.0)
    t_lower = np.clip((yy - 0.75) / 0.12, 0.0, 1.0)
    vx = t_upper * 0.42 + (1.0 - t_upper) * (t_lower * (-0.82) + (1.0 - t_lower) * (-0.18))
    vy = t_upper * 0.91 + (1.0 - t_upper) * (t_lower * 0.57 + (1.0 - t_lower) * 0.98)

    # Slight speed modulation (faster near mid-channel, softer near edges)
    vlen = np.hypot(vx, vy) + 1e-6
    vx /= vlen
    vy /= vlen

    # Gently pull flow straight down on very top far stream
    mc = np.array(mask_crop, dtype=np.float32) / 255.0
    speed_fac = 0.72 + 0.28 * mc
    vx_enc = np.clip((vx * speed_fac) * 0.5 + 0.5, 0.0, 1.0)
    vy_enc = np.clip((vy * speed_fac) * 0.5 + 0.5, 0.0, 1.0)

    flow_rgb = np.stack([
        (vx_enc * 255.0).astype(np.uint8),
        (vy_enc * 255.0).astype(np.uint8),
        np.full((ch, cw), 128, dtype=np.uint8),
    ], axis=-1)
    flow_crop = Image.fromarray(flow_rgb, "RGB")

    # QA overlay showing river_mask in vivid translucent cyan over Summer diorama
    qa = np.array(summer_img.convert("RGB"), dtype=np.float32)
    m_full_arr = np.array(mask_final, dtype=np.float32) / 255.0
    qa[:, :, 0] = qa[:, :, 0] * (1 - m_full_arr * 0.55) + 0 * (m_full_arr * 0.55)
    qa[:, :, 1] = qa[:, :, 1] * (1 - m_full_arr * 0.55) + 230 * (m_full_arr * 0.55)
    qa[:, :, 2] = qa[:, :, 2] * (1 - m_full_arr * 0.55) + 255 * (m_full_arr * 0.55)
    qa_img = Image.fromarray(np.clip(qa, 0, 255).astype(np.uint8), "RGB")

    return mask_crop, flow_crop, qa_img


def _compute_sky_water_masks(ref_img: Image.Image, is_winter: bool = False) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Extracts clean sky/cloud masks. Winter uses winter_day itself with higher sky blue/brightness threshold
    so bare winter oak branches never inherit Summer's leaf-canopy cutout shapes!"""
    arr = np.array(ref_img.convert("RGB"), dtype=np.float32) / 255.0
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]

    luma = 0.299 * r + 0.587 * g + 0.114 * b
    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    sat = (max_c - min_c) / (max_c + 1e-5)
    green_excess = g - np.maximum(r, b)

    if is_winter:
        # Winter sky is bright pastel-cyan/cream above v=0.45 (snow-capped pines & hills are lower/darker/greyer)
        sky_zone = np.clip((0.46 - yy) / 0.07, 0.0, 1.0)
        sky_bright = np.clip((luma - 0.78) / 0.10, 0.0, 1.0)
        sky_cool = np.clip((b - r + 0.015) / 0.06, 0.0, 1.0)
        # Exclude dark brown trunks/twigs & green pine needles
        not_dark_bark = np.clip((luma - 0.62) / 0.18, 0.0, 1.0)
        sky_mask = sky_zone * sky_bright * sky_cool * not_dark_bark * np.clip((0.03 - green_excess) / 0.04, 0.0, 1.0)
        # Slightly feather to keep bare winter twigs super natural
        sky_pil = Image.fromarray(np.clip(sky_mask * 255.0, 0, 255).astype(np.uint8), "L").filter(
            ImageFilter.GaussianBlur(radius=0.8)
        )
        sky_mask = np.array(sky_pil, dtype=np.float32) / 255.0
        cloud_sunset = sky_mask * np.clip((0.12 - sat) / 0.10, 0.0, 1.0) * np.clip((luma - 0.90) / 0.08, 0.0, 1.0)
        cloud_night = sky_mask * np.clip((0.10 - sat) / 0.08, 0.0, 1.0) * np.clip((luma - 0.91) / 0.07, 0.0, 1.0)
    else:
        # Sky lies above distant mountains (v < 0.50), cool/bright, non-foliage
        sky_zone = np.clip((0.50 - yy) / 0.08, 0.0, 1.0)
        sky_cool = np.clip((b - r + 0.05) / 0.14, 0.0, 1.0)
        sky_bright = np.clip((luma - 0.56) / 0.18, 0.0, 1.0)
        sky_not_bark = np.clip((0.08 - (r - b)) / 0.08, 0.0, 1.0)
        sky_mask = sky_zone * sky_bright * np.clip((0.045 - green_excess) / 0.06, 0.0, 1.0) * np.maximum(sky_cool, sky_not_bark * 0.7)
        cloud_sunset = sky_mask * np.clip((0.22 - sat) / 0.15, 0.0, 1.0) * np.clip((luma - 0.78) / 0.14, 0.0, 1.0)
        cloud_night = sky_mask * np.clip((0.18 - sat) / 0.14, 0.0, 1.0) * np.clip((luma - 0.82) / 0.12, 0.0, 1.0)

    water_zone = np.clip((yy - 0.55) / 0.06, 0.0, 1.0)
    water_sig = np.clip((b - r + 0.04) / 0.15, 0.0, 1.0) * np.clip((0.05 - green_excess) / 0.08, 0.0, 1.0)
    water_mask = water_zone * water_sig
    return sky_mask, cloud_sunset, cloud_night, water_mask


def add_tent_warm_glow(out: np.ndarray, strength: float) -> np.ndarray:
    """Adds subtle cozy lantern warmth glowing out of the open canvas tent doorway at Sunset/Night."""
    h, w, _ = out.shape
    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    dx = (xx - 0.352) * 2.1
    dy = (yy - 0.618) * 3.0
    d2 = dx * dx + dy * dy
    glow = np.exp(-d2 * 18.0) * strength
    out[:, :, 0] = np.clip(out[:, :, 0] + glow * 0.55, 0.0, 1.0)
    out[:, :, 1] = np.clip(out[:, :, 1] + glow * 0.36, 0.0, 1.0)
    out[:, :, 2] = np.clip(out[:, :, 2] + glow * 0.12, 0.0, 1.0)
    return out


def build_sunset_relight(day_img: Image.Image, ref_summer: Image.Image, season: str) -> Image.Image:
    arr = np.array(day_img.convert("RGB"), dtype=np.float32) / 255.0
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    if season == "winter":
        sky_mask, cloud_mask, _, water_mask = _compute_sky_water_masks(day_img, is_winter=True)
    else:
        sky_mask, cloud_mask, _, water_mask = _compute_sky_water_masks(ref_summer, is_winter=False)
    pure_sky = np.clip(sky_mask - cloud_mask * 0.8, 0.0, 1.0)

    t_sky = np.clip(yy / 0.48, 0.0, 1.0)
    sky_r = np.where(t_sky < 0.5, 0.35 + (0.88 - 0.35) * (t_sky / 0.5), 0.88 + (1.00 - 0.88) * ((t_sky - 0.5) / 0.5))
    sky_g = np.where(t_sky < 0.5, 0.34 + (0.54 - 0.34) * (t_sky / 0.5), 0.54 + (0.76 - 0.54) * ((t_sky - 0.5) / 0.5))
    sky_b = np.where(t_sky < 0.5, 0.56 + (0.48 - 0.56) * (t_sky / 0.5), 0.48 + (0.44 - 0.48) * ((t_sky - 0.5) / 0.5))

    sun_d = np.sqrt(((xx - 0.58) * 1.4) ** 2 + ((yy - 0.43) * 2.2) ** 2)
    sun_glow = np.exp(-sun_d * sun_d * 5.2) * sky_mask

    if season == "winter":
        out_r = np.clip(r * 1.03 + 0.05 * luma, 0.0, 1.0)
        out_g = np.clip(g * 0.87 + 0.02 * luma, 0.0, 1.0)
        out_b = np.clip(b * 0.82 + 0.06 * (1.0 - luma), 0.0, 1.0)
    else:
        out_r = np.clip(r * 1.12 + 0.04 * luma, 0.0, 1.0)
        out_g = np.clip(g * 0.93 + 0.015 * luma, 0.0, 1.0)
        out_b = np.clip(b * 0.72 + 0.025 * (1.0 - luma), 0.0, 1.0)

    out_r = out_r * (1.0 - pure_sky) + sky_r * pure_sky
    out_g = out_g * (1.0 - pure_sky) + sky_g * pure_sky
    out_b = out_b * (1.0 - pure_sky) + sky_b * pure_sky

    cl_r = np.clip(0.94 + luma * 0.08, 0.0, 1.0)
    cl_g = np.clip(0.66 + luma * 0.16, 0.0, 1.0)
    cl_b = np.clip(0.54 + luma * 0.14, 0.0, 1.0)
    out_r = out_r * (1.0 - cloud_mask) + cl_r * cloud_mask
    out_g = out_g * (1.0 - cloud_mask) + cl_g * cloud_mask
    out_b = out_b * (1.0 - cloud_mask) + cl_b * cloud_mask

    out_r = np.clip(out_r + sun_glow * 0.28, 0.0, 1.0)
    out_g = np.clip(out_g + sun_glow * 0.18, 0.0, 1.0)
    out_b = np.clip(out_b + sun_glow * 0.06, 0.0, 1.0)

    wm = water_mask * 0.56
    w_r = np.clip(0.56 + luma * 0.36, 0.0, 1.0)
    w_g = np.clip(0.40 + luma * 0.32, 0.0, 1.0)
    w_b = np.clip(0.48 + luma * 0.24, 0.0, 1.0)
    out_r = out_r * (1.0 - wm) + w_r * wm
    out_g = out_g * (1.0 - wm) + w_g * wm
    out_b = out_b * (1.0 - wm) + w_b * wm

    out = np.stack([out_r, out_g, out_b], axis=-1)
    out = add_tent_warm_glow(out, strength=0.35)
    return Image.fromarray(np.clip(out * 255.0, 0, 255).astype(np.uint8), "RGB")


def build_night_relight(day_img: Image.Image, ref_summer: Image.Image, season: str) -> Image.Image:
    arr = np.array(day_img.convert("RGB"), dtype=np.float32) / 255.0
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    if season == "winter":
        sky_mask, _, cloud_mask, water_mask = _compute_sky_water_masks(day_img, is_winter=True)
    else:
        sky_mask, _, cloud_mask, water_mask = _compute_sky_water_masks(ref_summer, is_winter=False)
    pure_sky = np.clip(sky_mask - cloud_mask * 0.80, 0.0, 1.0)

    if season == "winter":
        out_r = np.clip(r * 0.42 + 0.04 * luma, 0.0, 1.0)
        out_g = np.clip(g * 0.52 + 0.06 * luma, 0.0, 1.0)
        out_b = np.clip(b * 0.72 + 0.11 * luma + 0.04, 0.0, 1.0)
    elif season == "spring":
        out_r = np.clip(r * 0.42 + 0.03 * luma, 0.0, 1.0)
        out_g = np.clip(g * 0.43 + 0.04 * luma, 0.0, 1.0)
        out_b = np.clip(b * 0.65 + 0.10 * luma + 0.04, 0.0, 1.0)
    else:
        out_r = np.clip(r * 0.34 + 0.03 * luma, 0.0, 1.0)
        out_g = np.clip(g * 0.44 + 0.04 * luma, 0.0, 1.0)
        out_b = np.clip(b * 0.64 + 0.11 * luma + 0.04, 0.0, 1.0)

    t_sky = np.clip(yy / 0.49, 0.0, 1.0) ** 1.12
    sky_r = 0.050 + 0.085 * t_sky
    sky_g = 0.075 + 0.135 * t_sky
    sky_b = 0.165 + 0.195 * t_sky
    out_r = out_r * (1.0 - pure_sky) + sky_r * pure_sky
    out_g = out_g * (1.0 - pure_sky) + sky_g * pure_sky
    out_b = out_b * (1.0 - pure_sky) + sky_b * pure_sky

    cl_r = sky_r + 0.06 + 0.05 * luma
    cl_g = sky_g + 0.07 + 0.07 * luma
    cl_b = sky_b + 0.09 + 0.09 * luma
    out_r = out_r * (1.0 - cloud_mask) + cl_r * cloud_mask
    out_g = out_g * (1.0 - cloud_mask) + cl_g * cloud_mask
    out_b = out_b * (1.0 - cloud_mask) + cl_b * cloud_mask

    # Soft moonlight glow behind distant center mountains
    mx, my = 0.62, 0.17
    dx = (xx - mx) * (w / h)
    dy = yy - my
    dist_moon = np.sqrt(dx * dx + dy * dy)
    halo = np.exp(-dist_moon * dist_moon * 55.0) * sky_mask
    out_r = np.clip(out_r + halo * 0.24, 0.0, 1.0)
    out_g = np.clip(out_g + halo * 0.28, 0.0, 1.0)
    out_b = np.clip(out_b + halo * 0.36, 0.0, 1.0)

    moon_shimmer = np.exp(-((xx - 0.56) / 0.16) ** 2) * np.clip((yy - 0.65) / 0.12, 0.0, 1.0) * water_mask
    out_r = np.clip(out_r + moon_shimmer * 0.14, 0.0, 1.0)
    out_g = np.clip(out_g + moon_shimmer * 0.20, 0.0, 1.0)
    out_b = np.clip(out_b + moon_shimmer * 0.28, 0.0, 1.0)

    out = np.stack([out_r, out_g, out_b], axis=-1)
    out = add_tent_warm_glow(out, strength=0.72)
    return Image.fromarray(np.clip(out * 255.0, 0, 255).astype(np.uint8), "RGB")


def encode_webp_uri(img: Image.Image, quality: int = 86, lossless: bool = False) -> tuple[str, bytes]:
    buf = io.BytesIO()
    if lossless:
        img.save(buf, format="WEBP", lossless=True, quality=100, method=6)
    else:
        img.save(buf, format="WEBP", quality=quality, method=6)
    data = buf.getvalue()
    return f"data:image/webp;base64,{base64.b64encode(data).decode('ascii')}", data


def encode_png_uri(img: Image.Image) -> tuple[str, bytes]:
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    data = buf.getvalue()
    return f"data:image/png;base64,{base64.b64encode(data).decode('ascii')}", data


def make_checker(w: int, h: int, sq: int = 16) -> Image.Image:
    y, x = np.indices((h, w))
    even = ((x // sq) + (y // sq)) % 2 == 0
    arr = np.empty((h, w, 4), dtype=np.uint8)
    arr[even] = [52, 58, 68, 255]
    arr[~even] = [36, 40, 48, 255]
    return Image.fromarray(arr, "RGBA")


def main() -> None:
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    SEASONS_DIR.mkdir(parents=True, exist_ok=True)

    cell = 192
    print("Packing nous_girl_sheet (v2 realistic 1/7-scale figurine @ 192x192)...")
    girl_frames, _ = slice_smooth_sheet(RAW_DIR / "nous_girl_sheet.jpg", 4, 4, cell_size=cell, target_fill=0.92, anchor="bottom")
    # Flip walk frames 2 & 3 so all 4 walk strides smoothly face right
    girl_frames[2] = girl_frames[2].transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    girl_frames[3] = girl_frames[3].transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    girl_strip = Image.new("RGBA", (16 * cell, cell), (0, 0, 0, 0))
    for i, fr in enumerate(girl_frames):
        girl_strip.alpha_composite(fr, (i * cell, 0))
    girl_uri, girl_bytes = encode_webp_uri(girl_strip, quality=93)
    (SPRITES_DIR / "nous_girl.webp").write_bytes(girl_bytes)
    print(f"  -> nous_girl.webp: {len(girl_bytes)/1024:.1f} KB")

    print("Packing hermes_robot_sheet...")
    bot_frames, _ = slice_smooth_sheet(RAW_DIR / "hermes_robot_sheet.jpg", 4, 4, cell_size=cell, target_fill=0.88, anchor="bottom")
    bot_strip = Image.new("RGBA", (16 * cell, cell), (0, 0, 0, 0))
    for i, fr in enumerate(bot_frames):
        bot_strip.alpha_composite(fr, (i * cell, 0))
    bot_uri, bot_bytes = encode_webp_uri(bot_strip, quality=92)
    (SPRITES_DIR / "hermes_robot.webp").write_bytes(bot_bytes)
    print(f"  -> hermes_robot.webp: {len(bot_bytes)/1024:.1f} KB")

    print("Packing biscuit_props_sheet...")
    prop_frames, _ = slice_smooth_sheet(RAW_DIR / "biscuit_props_sheet.jpg", 2, 2, cell_size=cell, target_fill=0.88, anchor="bottom", uniform_scale=False)
    # Re-anchor star & moon from TOP so their brass eyelet loop sits right at the pivot!
    star_moon_frames, _ = slice_smooth_sheet(RAW_DIR / "biscuit_props_sheet.jpg", 2, 2, cell_size=cell, target_fill=0.86, anchor="top", uniform_scale=False)
    props_packed = [
        prop_frames[0],       # 0: compact kettle (bottom-anchored)
        prop_frames[1],       # 1: coffee mug (bottom-anchored)
        star_moon_frames[2],  # 2: hanging star (top-anchored on brass eyelet)
        star_moon_frames[3],  # 3: hanging crescent moon (top-anchored on brass eyelet)
    ]
    props_strip = Image.new("RGBA", (4 * cell, cell), (0, 0, 0, 0))
    for i, fr in enumerate(props_packed):
        props_strip.alpha_composite(fr, (i * cell, 0))
    props_uri, props_bytes = encode_webp_uri(props_strip, quality=93)
    (SPRITES_DIR / "props.webp").write_bytes(props_bytes)
    spout_uv = detect_kettle_spout(props_packed[0])
    print(f"  -> props.webp: {len(props_bytes)/1024:.1f} KB (kettle spout offset={spout_uv})")

    # Build QA sprite preview sheet
    qa_sprites = make_checker(16 * 80, 3 * 80, sq=10)
    qa_sprites.alpha_composite(girl_strip.resize((16 * 80, 80), Image.Resampling.LANCZOS), (0, 0))
    qa_sprites.alpha_composite(bot_strip.resize((16 * 80, 80), Image.Resampling.LANCZOS), (0, 80))
    qa_sprites.alpha_composite(props_strip.resize((4 * 80, 80), Image.Resampling.LANCZOS), (0, 160))
    qa_sprites.save(THEME_DIR / "atlas-preview.png")

    # Build real 4-season x 3 time-of-day scenery
    summer_day = Image.open(RAW_DIR / "summer_day.jpg").convert("RGB")
    winter_day = Image.open(RAW_DIR / "winter_day.jpg").convert("RGB")
    season_imgs = {
        "spring": Image.open(RAW_DIR / "spring_day.jpg").convert("RGB"),
        "summer": summer_day,
        "autumn": Image.open(RAW_DIR / "autumn_day.jpg").convert("RGB"),
        "winter": winter_day,
    }

    summer_uris: dict[str, str] = {}
    qa_grid = Image.new("RGB", (3 * 448, 4 * 252))
    row_order = ["spring", "summer", "autumn", "winter"]
    total_season_kb = 0.0

    for r_idx, season in enumerate(row_order):
        d_im = season_imgs[season].filter(ImageFilter.UnsharpMask(radius=0.8, percent=38, threshold=3))
        s_im = build_sunset_relight(d_im, summer_day, season)
        n_im = build_night_relight(d_im, summer_day, season)

        for c_idx, (sky, im) in enumerate([("day", d_im), ("sunset", s_im), ("night", n_im)]):
            q = 82 if season != "summer" else 86
            uri, data = encode_webp_uri(im, quality=q)
            out_path = SEASONS_DIR / f"{season}_{sky}.webp"
            out_path.write_bytes(data)
            total_season_kb += len(data) / 1024
            if season == "summer":
                summer_uris[sky] = uri
            qa_grid.paste(im.resize((448, 252), Image.Resampling.LANCZOS), (c_idx * 448, r_idx * 252))
            print(f"  -> {out_path.name}: {len(data)/1024:.1f} KB")

    qa_grid.save(THEME_DIR / "seasons-preview.png")
    print(f"Total 12 seasonal maps: {total_season_kb/1024:.2f} MiB")

    # Build River Mask + Flow-Map + Seamless Noise
    print("Generating river mask, flow-map, and periodic water noise...")
    mask_crop, flow_crop, river_qa = build_river_mask_and_flow(summer_day, winter_day)
    # Downscale mask & flow modestly (smooth fields) to keep self-contained plugin compact!
    mw = 448
    mh = max(128, int(round(mw * mask_crop.height / mask_crop.width)))
    mask_small = mask_crop.resize((mw, mh), Image.Resampling.LANCZOS)
    flow_small = flow_crop.resize((mw, mh), Image.Resampling.LANCZOS)
    noise_im = build_periodic_water_noise(256)

    mask_uri, mask_bytes = encode_png_uri(mask_small)
    flow_uri, flow_bytes = encode_png_uri(flow_small)
    noise_uri, noise_bytes = encode_png_uri(noise_im)

    mask_small.save(THEME_DIR / "river_mask.png")
    flow_small.save(THEME_DIR / "river_flow.png")
    noise_im.save(THEME_DIR / "water_noise.png")
    river_qa.save(THEME_DIR / "river-mask-preview.png")
    print(f"  -> river_mask: {len(mask_bytes)/1024:.1f} KB, river_flow: {len(flow_bytes)/1024:.1f} KB, water_noise: {len(noise_bytes)/1024:.1f} KB")

    compiled = {
        "meta": {
            "bgWidth": summer_day.width,
            "bgHeight": summer_day.height,
            "cellSize": cell,
            "kettleSpoutOffset": spout_uv,
            "riverBounds": RIVER_BOUNDS,
        },
        "sprites": {
            "nous_girl": girl_uri,
            "hermes_robot": bot_uri,
            "props": props_uri,
        },
        "bgDay": summer_uris["day"],
        "bgSunset": summer_uris["sunset"],
        "bgNight": summer_uris["night"],
        "river": {
            "mask": mask_uri,
            "flow": flow_uri,
            "noise": noise_uri,
        },
    }
    compiled_path = THEME_DIR / "compiled-assets.json"
    compiled_path.write_text(json.dumps(compiled), encoding="utf-8")
    print(f"Wrote {compiled_path} ({compiled_path.stat().st_size / 1048576:.2f} MiB)")


if __name__ == "__main__":
    main()
