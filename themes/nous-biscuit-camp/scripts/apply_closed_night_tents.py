#!/usr/bin/env python3
"""
Apply pixel-aligned closed tent flaps ONLY to the 4 Night maps (Day & Sunset stay open!),
relight with cozy translucent golden lantern glow radiating softly THROUGH the closed canvas,
update compiled-assets.json["bgNight"] without disturbing pack_v2.py keys,
and generate night-tents-preview.png + updated seasons-preview.png.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

THEME_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = THEME_DIR / "raw-assets"
SEASONS_DIR = THEME_DIR / "seasons"

sys.path.insert(0, str(THEME_DIR / "scripts"))
import pack  # noqa: E402

CROP_BOX = (240, 240, 720, 720)  # 480x480 matching gen_closed_tents.py


def build_front_face_mask(size: int) -> np.ndarray:
    """
    Tight feathered polygon covering the entire A-frame tent front triangular canvas panel
    inside the 480x480 crop (normalized coords verified on _tent_open_summer_1024.png).
    Stays cleanly behind/above the yellow generator and strictly inside the roof eaves!
    """
    poly_norm = [
        (0.540, 0.270),  # peak under front gable overhang
        (0.675, 0.435),  # right roof eave slope down to bottom right
        (0.665, 0.562),  # bottom right corner of front canvas
        (0.455, 0.580),  # bottom center-left right behind generator back edge
        (0.398, 0.560),  # left base behind yellow generator
        (0.398, 0.452),  # left vertical wall corner under eave
    ]
    mask_im = Image.new("L", (size, size), 0)
    dr = ImageDraw.Draw(mask_im)
    dr.polygon([(x * size, y * size) for x, y in poly_norm], fill=255)
    # Soft feather so canvas seam blends imperceptibly into surrounding tent walls
    mask_im = mask_im.filter(ImageFilter.GaussianBlur(radius=4.5))
    return np.array(mask_im, dtype=np.float32) / 255.0


def match_patch_color(patch_rgb: np.ndarray, src_crop_rgb: np.ndarray, ref_crop_rgb: np.ndarray) -> np.ndarray:
    """Match closed-tent patch tint/exposure from summer reference to Spring/Autumn tent canvas roof."""
    h, w, _ = src_crop_rgb.shape
    # Sample upper-left sunlit canvas roof panel (identical geometry in all seasons, always visible!)
    y0, y1 = int(h * 0.29), int(h * 0.42)
    x0, x1 = int(w * 0.26), int(w * 0.40)
    src_mean = src_crop_rgb[y0:y1, x0:x1].mean(axis=(0, 1))
    ref_mean = np.maximum(1e-3, ref_crop_rgb[y0:y1, x0:x1].mean(axis=(0, 1)))
    ratio = np.clip(src_mean / ref_mean, 0.78, 1.25)
    return np.clip(patch_rgb * ratio[None, None, :], 0.0, 255.0)


def build_closed_tent_night_glow(out: np.ndarray) -> np.ndarray:
    """
    Cozy warm golden lantern light glowing softly THROUGH the closed cream canvas tent panels
    (stronger in the center of the triangular closed front, fading toward seams/ridge,
    plus a soft warm ambient light spill onto the ground right at the bottom seam).
    """
    h, w, _ = out.shape
    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]

    # Mask strictly matching the tent front triangular panel in full 1344x756 UV coords:
    # Crop box (240..720, 240..720) -> u = (240 + 480*nx)/1344, v = (240 + 480*ny)/756
    def c2uv(nx: float, ny: float) -> tuple[float, float]:
        return ((CROP_BOX[0] + 480.0 * nx) / w, (CROP_BOX[1] + 480.0 * ny) / h)

    front_poly = [
        c2uv(0.540, 0.285),
        c2uv(0.655, 0.440),
        c2uv(0.650, 0.556),
        c2uv(0.422, 0.568),
        c2uv(0.405, 0.458),
    ]
    pm = Image.new("L", (w, h), 0)
    ImageDraw.Draw(pm).polygon([(u * w, v * h) for u, v in front_poly], fill=255)
    pm = pm.filter(ImageFilter.GaussianBlur(radius=6.0))
    front_mask = np.array(pm, dtype=np.float32) / 255.0

    # Side slope subtle translucent glow
    side_poly = [
        c2uv(0.320, 0.255),
        c2uv(0.535, 0.280),
        c2uv(0.405, 0.460),
        c2uv(0.215, 0.415),
    ]
    sm = Image.new("L", (w, h), 0)
    ImageDraw.Draw(sm).polygon([(u * w, v * h) for u, v in side_poly], fill=255)
    sm = sm.filter(ImageFilter.GaussianBlur(radius=10.0))
    side_mask = np.array(sm, dtype=np.float32) / 255.0

    # Soft radial lantern core right behind the center of the closed doorway
    lu, lv = c2uv(0.535, 0.465)
    dx = (xx - lu) * (w / h) * 1.45
    dy = (yy - lv) * 2.05
    lantern = np.exp(-(dx * dx + dy * dy) * 28.0)

    # Secondary gentle glow spilling through the side canvas slope
    slu, slv = c2uv(0.410, 0.395)
    sdx = (xx - slu) * (w / h) * 1.2
    sdy = (yy - slv) * 1.8
    side_lantern = np.exp(-(sdx * sdx + sdy * sdy) * 22.0)

    # Tiny cozy warm seam glow leaking lightly right along the bottom edge
    gu, gv = c2uv(0.535, 0.562)
    gdx = (xx - gu) * (w / h) * 1.8
    gdy = (yy - gv) * 5.2
    seam_spill = np.exp(-(gdx * gdx + gdy * gdy) * 20.0)

    glow = front_mask * lantern * 0.92 + side_mask * side_lantern * 0.26 + seam_spill * 0.22
    # Slightly darken right down the center zipper seam so the cute bow & seam stay crisp!
    zu = c2uv(0.540, 0.440)[0]
    zip_dim = 1.0 - 0.32 * np.exp(-(((xx - zu) / 0.0028) ** 2)) * front_mask
    glow *= zip_dim

    out[:, :, 0] = np.clip(out[:, :, 0] + glow * 0.56, 0.0, 1.0)
    out[:, :, 1] = np.clip(out[:, :, 1] + glow * 0.34, 0.0, 1.0)
    out[:, :, 2] = np.clip(out[:, :, 2] + glow * 0.09, 0.0, 1.0)
    return out


def main() -> None:
    cw = CROP_BOX[2] - CROP_BOX[0]
    ch = CROP_BOX[3] - CROP_BOX[1]
    assert cw == ch == 480

    # Replace pack.add_tent_warm_glow temporarily for closed-tent night relighting
    pack.add_tent_warm_glow = lambda out, strength: build_closed_tent_night_glow(out)

    summer_day = Image.open(RAW_DIR / "summer_day.jpg").convert("RGB")
    summer_open_crop = np.array(summer_day.crop(CROP_BOX), dtype=np.float32)
    summer_closed_crop = np.array(
        Image.open(RAW_DIR / "tent_closed_summer_crop.png").convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS),
        dtype=np.float32,
    )
    winter_closed_crop = np.array(
        Image.open(RAW_DIR / "tent_closed_winter_crop.png").convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS),
        dtype=np.float32,
    )

    face_mask = build_front_face_mask(cw)[:, :, None]

    # Also build a tight polygon mask that protects the yellow generator & dark center poles
    # Compute pixel difference cleanly ONLY inside the front face polygon
    row_order = ["spring", "summer", "autumn", "winter"]
    night_imgs: dict[str, Image.Image] = {}
    summer_night_uri = ""

    qa_tents = Image.new("RGB", (2 * 400, 2 * 300))

    for idx, season in enumerate(row_order):
        day_im = Image.open(RAW_DIR / f"{season}_day.jpg").convert("RGB")
        # Same gentle crispness as pack.py
        d_sharp = day_im.filter(ImageFilter.UnsharpMask(radius=0.8, percent=38, threshold=3))

        base_arr = np.array(d_sharp, dtype=np.float32)
        src_crop = base_arr[CROP_BOX[1]:CROP_BOX[3], CROP_BOX[0]:CROP_BOX[2]]

        if season == "winter":
            patch = winter_closed_crop
            m = face_mask
        else:
            patch = match_patch_color(summer_closed_crop, src_crop, summer_open_crop)
            m = face_mask

        # Blend closed flaps cleanly onto a COPY of day image (Day & Sunset stay untouched!)
        blended_crop = src_crop * (1.0 - m) + patch * m
        closed_day_arr = base_arr.copy()
        closed_day_arr[CROP_BOX[1]:CROP_BOX[3], CROP_BOX[0]:CROP_BOX[2]] = blended_crop
        closed_day_im = Image.fromarray(np.clip(closed_day_arr, 0, 255).astype(np.uint8), "RGB")

        night_im = pack.build_night_relight(closed_day_im, summer_day, season)
        q = 86 if season == "summer" else 82
        uri, data = pack.encode_webp_uri(night_im, quality=q)
        out_path = SEASONS_DIR / f"{season}_night.webp"
        out_path.write_bytes(data)
        night_imgs[season] = night_im
        if season == "summer":
            summer_night_uri = uri
        print(f"Updated {out_path.name}: {len(data) / 1024:.1f} KB")

        # Save zoomed tent crop into 2x2 QA grid
        zoom = night_im.crop((280, 320, 680, 620))
        qx = (idx % 2) * 400
        qy = (idx // 2) * 300
        qa_tents.paste(zoom, (qx, qy))

    qa_tents_path = THEME_DIR / "night-tents-preview.png"
    qa_tents.save(qa_tents_path)
    print(f"Saved {qa_tents_path}")

    # Update ONLY compiled-assets.json["bgNight"], keeping all pack_v2 sprites/meta intact!
    compiled_path = THEME_DIR / "compiled-assets.json"
    compiled = json.loads(compiled_path.read_text(encoding="utf-8"))
    compiled["bgNight"] = summer_night_uri
    compiled_path.write_text(json.dumps(compiled), encoding="utf-8")
    print(f"Patched compiled-assets.json['bgNight'] (keys preserved: {sorted(compiled.keys())})")

    # Refresh seasons-preview.png
    qa_grid = Image.new("RGB", (3 * 448, 4 * 252))
    for r_idx, season in enumerate(row_order):
        for c_idx, sky in enumerate(["day", "sunset", "night"]):
            im = Image.open(SEASONS_DIR / f"{season}_{sky}.webp").convert("RGB")
            qa_grid.paste(im.resize((448, 252), Image.Resampling.LANCZOS), (c_idx * 448, r_idx * 252))
    qa_grid.save(THEME_DIR / "seasons-preview.png")
    print("Updated seasons-preview.png")


if __name__ == "__main__":
    main()
