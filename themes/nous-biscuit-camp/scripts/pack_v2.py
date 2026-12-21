#!/usr/bin/env python3
"""
Nous Biscuit Camp v2 Asset Packer (incremental over compiled-assets.json):
  - Cleanly defringes BiRefNet RGBA outputs (removes faint white/lavender halo!)
  - Builds sprites/girl_idle.webp (6x1 @ 224x224: swing_left, neutral, swing_right, page_flip, blink, blink_swing)
  - Builds sprites/girl_work.webp (2x1 @ 256x256: locked-frame 3/4 diagonal-front typing vignette)
  - Builds sprites/tripod_kettle.webp (224x224: 3-legged iron tripod + suspended compact kettle)
  - Auto-detects tripodKettleSpout, tripodKettleBelly, and tripodFeet for grounded shadows & steam
  - Updates compiled-assets.json and saves atlas-v2-preview.png for visual QA
"""
from __future__ import annotations

import base64
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

THEME_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = THEME_DIR / "raw-assets"
SPRITES_DIR = THEME_DIR / "sprites"


def clean_birefnet_rgba(im: Image.Image) -> Image.Image:
    """Removes the faint 1-2px pale/lavender BiRefNet outline halo cleanly while keeping smooth edges."""
    rgba = np.array(im.convert("RGBA"), dtype=np.float32)
    alpha = rgba[:, :, 3]

    # Slightly tighten semi-transparent fringe so outer white/lavender matte disappears
    tight = np.clip((alpha - 72.0) / 172.0 * 255.0, 0.0, 255.0)
    # 1px gentle alpha erosion on outer rim only where RGB looks unnaturally bright & desaturated
    rgb = rgba[:, :, :3]
    luma = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    is_fringe_zone = (tight > 0) & (tight < 252)
    pale_rim = is_fringe_zone & (luma > 185.0) & (rgb[:, :, 2] > rgb[:, :, 1] + 2.0)
    tight[pale_rim] *= 0.25

    # Erode 1px of pure alpha<=18 specks and pull edge RGB slightly inward via local darkening
    tight_im = Image.fromarray(tight.astype(np.uint8), "L").filter(ImageFilter.MinFilter(3))
    t_arr = np.array(tight_im, dtype=np.float32)
    # Blend original tight & eroded 3x3 only on outermost edge to keep thin tripod legs crisp!
    outer = (tight > 0) & (t_arr < tight)
    out_alpha = np.where(outer, tight * 0.65, tight)
    # Preserve solid interior
    out_alpha[alpha >= 248] = 255.0
    # Drop tiny noise specks
    out_alpha[out_alpha < 24] = 0.0

    # Color defringe: pull pale boundary pixels toward darker neighbor average (eliminates white halo on dark hair/iron!)
    out_rgb = rgb.copy()
    edge = (out_alpha > 0) & (out_alpha < 245) & (luma > 160.0)
    if np.any(edge):
        # Soft darken unnaturally bright semi-transparent fringe pixels
        fac = np.where(edge, 0.55 + 0.45 * (out_alpha / 255.0), 1.0)
        out_rgb[:, :, 0] *= fac
        out_rgb[:, :, 1] *= fac
        out_rgb[:, :, 2] *= fac

    out = np.dstack([
        np.clip(out_rgb, 0, 255).astype(np.uint8),
        np.clip(out_alpha, 0, 255).astype(np.uint8),
    ])
    return Image.fromarray(out, "RGBA")


def fit_to_cell(im: Image.Image, cell: int, fill: float = 0.90, pad_bottom: int = 6, ref_bbox: tuple[int, int, int, int] | None = None) -> tuple[Image.Image, tuple[int, int, int, int]]:
    bbox = ref_bbox or im.getbbox()
    canvas = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))
    if not bbox:
        return canvas, (0, 0, 0, 0)
    crop = im.crop(bbox)
    scale = (cell * fill) / max(1, crop.width, crop.height)
    nw = max(1, int(round(crop.width * scale)))
    nh = max(1, int(round(crop.height * scale)))
    res = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    ox = (cell - nw) // 2
    oy = max(0, min(cell - nh, cell - nh - pad_bottom))
    canvas.alpha_composite(res, (ox, oy))
    return canvas, (ox, oy, ox + nw, oy + nh)


def make_leg_swing_frame(base_cell: Image.Image, angle_deg: float) -> Image.Image:
    """
    Smoothly swings the lower dangling crossed calves/socks/shoes below the knees
    using a continuous inverse-displacement warp (ZERO split seam, ZERO alpha gap,
    upper body/skirt/knees 100% locked!).
    """
    arr = np.array(base_cell, dtype=np.float32)
    h, w, _ = arr.shape
    ys, xs = np.where(arr[:, :, 3] > 60)
    if len(xs) == 0:
        return base_cell.copy()

    y_min, y_max = int(ys.min()), int(ys.max())
    fig_h = max(1, y_max - y_min)
    # Pivot cleanly right at her crossed knee height (~62% down from top of head)
    pivot_y = float(y_min + fig_h * 0.62)
    band = ys[(ys >= pivot_y - 6) & (ys <= pivot_y + 6)]
    pivot_x = float(np.mean(xs[(ys >= pivot_y - 6) & (ys <= pivot_y + 6)])) if len(band) else float(np.mean(xs))

    # Build smooth continuous grid of inverse-mapped source coordinates (y, x)
    gy, gx = np.indices((h, w), dtype=np.float32)
    # Ramp smoothly from 0 (locked above crossed knees) to 1 (full swing below calves)
    t = np.clip((gy - pivot_y) / max(1.0, fig_h * 0.14), 0.0, 1.0)
    # Smoothstep for silky natural knee bend (no hard crease!)
    t = t * t * (3.0 - 2.0 * t)
    rad = np.deg2rad(angle_deg) * t
    ca = np.cos(rad)
    sa = np.sin(rad)

    dx = gx - pivot_x
    dy = gy - pivot_y
    sx = pivot_x + dx * ca + dy * sa
    sy = pivot_y - dx * sa + dy * ca

    # Bilinear sample RGBA with clamped boundaries
    x0 = np.clip(np.floor(sx).astype(np.int32), 0, w - 1)
    y0 = np.clip(np.floor(sy).astype(np.int32), 0, h - 1)
    x1 = np.clip(x0 + 1, 0, w - 1)
    y1 = np.clip(y0 + 1, 0, h - 1)
    fx = (sx - np.floor(sx))[:, :, None]
    fy = (sy - np.floor(sy))[:, :, None]

    out = (
        arr[y0, x0] * (1.0 - fx) * (1.0 - fy)
        + arr[y0, x1] * fx * (1.0 - fy)
        + arr[y1, x0] * (1.0 - fx) * fy
        + arr[y1, x1] * fx * fy
    )
    # Clear pixels mapped outside source bounds
    oob = (sx < 0) | (sx >= w - 1) | (sy < 0) | (sy >= h - 1)
    out[oob] = 0.0
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")


def align_girl_edit_to_base(edit_im: Image.Image, base_cell: Image.Image, cell: int) -> Image.Image:
    """
    Matches an edited ComfyUI seated pose (page flip / blink) directly to the exact
    vertical/horizontal scale & baseline of our hero Frame 6 cell!
    """
    eb = edit_im.getbbox()
    bb = base_cell.getbbox()
    if not eb or not bb:
        return base_cell.copy()
    e_crop = edit_im.crop(eb)
    b_w = bb[2] - bb[0]
    b_h = bb[3] - bb[1]
    scale = b_h / max(1, e_crop.height)
    nw = max(1, int(round(e_crop.width * scale)))
    nh = max(1, int(round(e_crop.height * scale)))
    res = e_crop.resize((nw, nh), Image.Resampling.LANCZOS)
    cx = (bb[0] + bb[2]) // 2
    ox = cx - nw // 2
    oy = bb[3] - nh
    out = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))
    out.alpha_composite(res, (ox, oy))
    return out


def blend_region_onto_base(base_cell: Image.Image, edited_cell: Image.Image, y0_frac: float, y1_frac: float, x0_frac: float = 0.0, x1_frac: float = 1.0) -> Image.Image:
    """Softly composites ONLY a target region (e.g. eyes for blink, book/hand for page flip) onto locked Frame 6."""
    b_arr = np.array(base_cell, dtype=np.float32)
    e_arr = np.array(edited_cell, dtype=np.float32)
    h, w, _ = b_arr.shape
    ys, xs = np.where(b_arr[:, :, 3] > 60)
    y_min, y_max = int(ys.min()), int(ys.max())
    x_min, x_max = int(xs.min()), int(xs.max())
    fh = max(1, y_max - y_min)
    fw = max(1, x_max - x_min)

    mask = np.zeros((h, w), dtype=np.float32)
    ry0 = max(0, int(y_min + fh * y0_frac))
    ry1 = min(h, int(y_min + fh * y1_frac))
    rx0 = max(0, int(x_min + fw * x0_frac))
    rx1 = min(w, int(x_min + fw * x1_frac))
    mask[ry0:ry1, rx0:rx1] = 1.0
    m_im = Image.fromarray((mask * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(radius=4.5))
    m = np.array(m_im, dtype=np.float32)[:, :, None] / 255.0

    # Only overwrite RGB where BOTH base and edit are opaque enough; keep base silhouette rock-steady!
    valid = ((b_arr[:, :, 3:4] > 180) & (e_arr[:, :, 3:4] > 180)).astype(np.float32)
    w_m = m * valid
    out_rgb = b_arr[:, :, :3] * (1.0 - w_m) + e_arr[:, :, :3] * w_m
    out_a = b_arr[:, :, 3:4]
    out = np.concatenate([np.clip(out_rgb, 0, 255), np.clip(out_a, 0, 255)], axis=-1).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def detect_tripod_anchors(tripod_cell: Image.Image) -> dict:
    """Auto-detects kettle spout tip, kettle belly center (for firelight bounce), and 3 iron leg tips."""
    arr = np.array(tripod_cell)
    a = arr[:, :, 3]
    h, w = a.shape
    ys, xs = np.where(a > 120)
    if len(xs) == 0:
        return {"spout": {"u": 0.62, "v": 0.52}, "belly": {"u": 0.50, "v": 0.58}, "feet": []}

    # Kettle sits roughly between v=0.40..0.68 in the centered tripod cell
    k_mask = (ys >= h * 0.42) & (ys <= h * 0.66)
    kxs = xs[k_mask]
    kys = ys[k_mask]
    # Spout tip is the rightmost cluster in the kettle upper-mid band (excluding right tripod leg which is much wider!)
    # Find connected horizontal gap: kettle stays inside u in [0.34, 0.64]
    mid_k = k_mask & (xs >= w * 0.34) & (xs <= w * 0.64)
    if np.any(mid_k):
        mxs, mys = xs[mid_k], ys[mid_k]
        # Rightmost 14% of kettle is the spout!
        sx_hi = mxs.max()
        sp_m = mxs >= sx_hi - 8
        spout = {"u": round(float(np.mean(mxs[sp_m])) / w, 3), "v": round(float(np.mean(mys[sp_m])) / h, 3)}
        belly = {"u": round(float(np.mean(mxs)) / w, 3), "v": round(float(np.mean(mys)) / h, 3)}
    else:
        spout = {"u": 0.60, "v": 0.52}
        belly = {"u": 0.49, "v": 0.56}

    # Find the 3 tripod foot tips (leftmost bottom, center bottom, rightmost bottom)
    feet = []
    # Left foot: bottom-most pixel in left 35%
    for x0, x1 in [(0.0, 0.35), (0.36, 0.64), (0.65, 1.0)]:
        fm = (xs >= w * x0) & (xs <= w * x1) & (ys >= h * 0.68)
        if np.any(fm):
            fys, fxs = ys[fm], xs[fm]
            fy_max = fys.max()
            tip = fys >= fy_max - 4
            feet.append({"u": round(float(np.mean(fxs[tip])) / w, 3), "v": round(float(fy_max) / h, 3)})

    return {"spout": spout, "belly": belly, "feet": feet}


def encode_webp_uri(im: Image.Image, q: int = 92) -> tuple[str, bytes]:
    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=q, method=6)
    b = buf.getvalue()
    return f"data:image/webp;base64,{base64.b64encode(b).decode('ascii')}", b


def make_checker(w: int, h: int, sq: int = 14) -> Image.Image:
    y, x = np.indices((h, w))
    even = ((x // sq) + (y // sq)) % 2 == 0
    arr = np.empty((h, w, 4), dtype=np.uint8)
    arr[even] = [44, 50, 60, 255]
    arr[~even] = [30, 34, 42, 255]
    return Image.fromarray(arr, "RGBA")


def main() -> None:
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    compiled_path = THEME_DIR / "compiled-assets.json"
    compiled = json.loads(compiled_path.read_text(encoding="utf-8"))

    # ── 1. Build 6-frame Idle Micro-Animation Strip @ 224x224 ───────────────
    print("Building sprites/girl_idle.webp (6x1 @ 224x224)...")
    girl_strip = Image.open(SPRITES_DIR / "nous_girl.webp").convert("RGBA")
    gc = girl_strip.height
    f6_raw = girl_strip.crop((6 * gc, 0, 7 * gc, gc))
    idle_cell = 224
    f6_base, _ = fit_to_cell(f6_raw, idle_cell, fill=0.90, pad_bottom=8)

    # Clean ComfyUI edits for page flip & blink (blended strictly over target region so face/hair/dress stay locked!)
    flip_raw = clean_birefnet_rgba(Image.open(RAW_DIR / "girl_page_flip.png"))
    blink_raw = clean_birefnet_rgba(Image.open(RAW_DIR / "girl_blink.png"))

    flip_aligned = align_girl_edit_to_base(flip_raw, f6_base, idle_cell)
    blink_aligned = align_girl_edit_to_base(blink_raw, f6_base, idle_cell)

    # For page flip, use the full clean hand+book region (26%..56% vertically) so arm & lifted page look super natural!
    f_page_lift = blend_region_onto_base(f6_base, flip_aligned, 0.28, 0.56, 0.05, 0.95)
    # For blink, blend strictly around eyes (12%..26% vertically, 18%..82% horizontally)!
    f_blink = blend_region_onto_base(f6_base, blink_aligned, 0.12, 0.26, 0.18, 0.82)

    # Smooth continuous-warp dangling leg swings around the crossed knee (ZERO seam!)
    f_swing_l = make_leg_swing_frame(f6_base, -6.0)
    f_swing_r = make_leg_swing_frame(f6_base, +6.0)
    f_blink_swing = make_leg_swing_frame(f_blink, +3.0)

    idle_frames = [f_swing_l, f6_base, f_swing_r, f_page_lift, f_blink, f_blink_swing]
    idle_strip = Image.new("RGBA", (len(idle_frames) * idle_cell, idle_cell), (0, 0, 0, 0))
    for i, fr in enumerate(idle_frames):
        idle_strip.alpha_composite(fr, (i * idle_cell, 0))
    idle_uri, idle_bytes = encode_webp_uri(idle_strip, q=93)
    (SPRITES_DIR / "girl_idle.webp").write_bytes(idle_bytes)
    print(f"  -> girl_idle.webp: {len(idle_bytes)/1024:.1f} KB")

    # ── 2. Build 2-frame 3/4 Diagonal-Front Working Vignette @ 256x256 ──────
    print("Building sprites/girl_work.webp (2x1 @ 256x256)...")
    work_cell = 256
    w0_raw = clean_birefnet_rgba(Image.open(RAW_DIR / "girl_work_base.png"))
    w1_raw = clean_birefnet_rgba(Image.open(RAW_DIR / "girl_work_type2.png"))
    # Lock BOTH frames to the exact same bounding box from w0 so chair & desk never jitter 1 pixel!
    w0_bbox = w0_raw.getbbox()
    w0_cell, _ = fit_to_cell(w0_raw, work_cell, fill=0.92, pad_bottom=4, ref_bbox=w0_bbox)
    w1_cell, _ = fit_to_cell(w1_raw, work_cell, fill=0.92, pad_bottom=4, ref_bbox=w0_bbox)
    # Lock the lower body/desk/chair strictly to w0 and blend w1 ONLY over head+hands typing area for ZERO flicker!
    w1_locked = blend_region_onto_base(w0_cell, w1_cell, 0.0, 0.56, 0.15, 0.92)

    work_strip = Image.new("RGBA", (2 * work_cell, work_cell), (0, 0, 0, 0))
    work_strip.alpha_composite(w0_cell, (0, 0))
    work_strip.alpha_composite(w1_locked, (work_cell, 0))
    work_uri, work_bytes = encode_webp_uri(work_strip, q=92)
    (SPRITES_DIR / "girl_work.webp").write_bytes(work_bytes)
    print(f"  -> girl_work.webp: {len(work_bytes)/1024:.1f} KB")

    # ── 3. Build Grounded 3-Legged Tripod + Suspended Compact Kettle @ 224x224
    print("Building sprites/tripod_kettle.webp (224x224)...")
    tp_cell = 224
    tp_raw = clean_birefnet_rgba(Image.open(RAW_DIR / "tripod_kettle.png"))
    tp_img, _ = fit_to_cell(tp_raw, tp_cell, fill=0.92, pad_bottom=4)
    tp_anchors = detect_tripod_anchors(tp_img)
    tp_uri, tp_bytes = encode_webp_uri(tp_img, q=93)
    (SPRITES_DIR / "tripod_kettle.webp").write_bytes(tp_bytes)
    print(f"  -> tripod_kettle.webp: {len(tp_bytes)/1024:.1f} KB anchors={tp_anchors}")

    # ── 4. QA Contact Sheet (visually inspect every single new sprite!) ─────
    qa_w = 6 * 160
    qa_h = 160 + 200
    qa = make_checker(qa_w, qa_h)
    qa.alpha_composite(idle_strip.resize((6 * 160, 160), Image.Resampling.LANCZOS), (0, 0))
    qa.alpha_composite(work_strip.resize((2 * 200, 200), Image.Resampling.LANCZOS), (0, 160))
    qa.alpha_composite(tp_img.resize((200, 200), Image.Resampling.LANCZOS), (440, 160))
    qa.save(THEME_DIR / "atlas-v2-preview.png")

    # ── 5. Update compiled-assets.json ──────────────────────────────────────
    compiled["sprites"]["girl_idle"] = idle_uri
    compiled["sprites"]["girl_work"] = work_uri
    compiled["sprites"]["tripod_kettle"] = tp_uri
    compiled["meta"]["idleCellSize"] = idle_cell
    compiled["meta"]["workCellSize"] = work_cell
    compiled["meta"]["tripodCellSize"] = tp_cell
    compiled["meta"]["tripodAnchors"] = tp_anchors

    compiled_path.write_text(json.dumps(compiled), encoding="utf-8")
    print(f"Updated {compiled_path} ({compiled_path.stat().st_size / 1048576:.2f} MiB)")


if __name__ == "__main__":
    main()
