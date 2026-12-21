#!/usr/bin/env python3
"""
Generate exact 1200x600 (2:1) official Hermes Plugin Catalog banner for Nous Biscuit Camp:
  -> screenshots/nous-biscuit-camp/banner.png
Matches the sleek glass-pill typography style of Kanto Companions' banner.
"""
from __future__ import annotations

from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

THEME_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = THEME_DIR.parent.parent
OUT_DIR = REPO_ROOT / "screenshots" / "nous-biscuit-camp"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def load_font(candidates: list[str], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in candidates:
        p = Path(path)
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size)
            except Exception:
                pass
    return ImageFont.load_default()


def main() -> None:
    W, H = 1200, 600

    # Base: clean Summer Day diorama cropped to 2:1 framing tent, campfire, bridge, river, oak branches
    bg_raw = Image.open(THEME_DIR / "seasons" / "summer_day.webp").convert("RGBA")
    # 1344x756 -> take 1344x672 (2:1) shifted slightly down to frame the full camp & river cleanly
    crop_h = bg_raw.width // 2  # 672
    y0 = max(0, bg_raw.height - crop_h - 14)
    bg = bg_raw.crop((0, y0, bg_raw.width, y0 + crop_h)).resize((W, H), Image.Resampling.LANCZOS)

    # Composite grounded tripod kettle over the campfire stones
    tripod = Image.open(THEME_DIR / "sprites" / "tripod_kettle.webp").convert("RGBA")
    tp_sz = 126
    tp_res = tripod.resize((tp_sz, tp_sz), Image.Resampling.LANCZOS)
    # Campfire stone ring center in cropped 1200x600 space (~x=494, y=446)
    bg.alpha_composite(tp_res, (494 - tp_sz // 2, 464 - tp_sz))

    # Add warm campfire glow & flame accent under kettle
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gdr = ImageDraw.Draw(glow)
    gdr.ellipse((466, 422, 524, 462), fill=(255, 132, 34, 155))
    gdr.ellipse((478, 428, 512, 456), fill=(255, 222, 118, 210))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=9))
    bg.alpha_composite(glow)
    # Re-stamp kettle softly on top of outer glow so silhouette stays crisp
    bg.alpha_composite(tp_res, (494 - tp_sz // 2, 464 - tp_sz))

    # Composite hanging golden biscuit stars & moon on left/right oak branches
    props = Image.open(THEME_DIR / "sprites" / "props.webp").convert("RGBA")
    pc = props.height
    star_im = props.crop((2 * pc, 0, 3 * pc, pc))
    moon_im = props.crop((3 * pc, 0, 4 * pc, pc))
    dr = ImageDraw.Draw(bg)
    ornaments = [
        (0.828, 0.140, 62, star_im, 42),
        (0.872, 0.140, 72, moon_im, 48),
    ]
    for ou, ov, slen, im, sz in ornaments:
        px = int(ou * W)
        py = int(ov * H)
        dr.line((px, py, px, py + slen), fill=(92, 74, 56, 185), width=2)
        im_r = im.resize((sz, sz), Image.Resampling.LANCZOS)
        bg.alpha_composite(im_r, (px - sz // 2, py + slen - 4))

    # Composite Nous Girl (3/4 desk vignette) + Hermes Robot celebrating/working near lower right foreground
    girl_work = Image.open(THEME_DIR / "sprites" / "girl_work.webp").convert("RGBA")
    gc = girl_work.height
    girl_f0 = girl_work.crop((0, 0, gc, gc)).resize((178, 178), Image.Resampling.LANCZOS)
    bot_cel = Image.open(THEME_DIR / "sprites" / "robot_celebrate.webp").convert("RGBA")
    bc = bot_cel.height
    bot_f4 = bot_cel.crop((4 * bc, 0, 5 * bc, bc)).resize((104, 104), Image.Resampling.LANCZOS)

    # Soft ground shadows under figurines
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sdr = ImageDraw.Draw(sh)
    sdr.ellipse((868, 562, 996, 580), fill=(12, 10, 8, 115))
    sdr.ellipse((1036, 562, 1102, 578), fill=(12, 10, 8, 110))
    sh = sh.filter(ImageFilter.GaussianBlur(radius=5))
    bg.alpha_composite(sh)
    bg.alpha_composite(girl_f0, (844, 396))
    bg.alpha_composite(bot_f4, (1018, 470))

    # Sleek translucent dark title card matching Kanto Companions banner layout (top-left)
    card_x0, card_y0, card_x1, card_y1 = 44, 38, 676, 186
    shadow_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow_layer).rounded_rectangle(
        (card_x0, card_y0 + 6, card_x1, card_y1 + 6), radius=20, fill=(0, 0, 0, 125)
    )
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=12))
    bg.alpha_composite(shadow_layer)

    card = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cdr = ImageDraw.Draw(card)
    cdr.rounded_rectangle(
        (card_x0, card_y0, card_x1, card_y1),
        radius=20,
        fill=(22, 22, 26, 212),
        outline=(232, 184, 90, 130),
        width=2,
    )
    bg.alpha_composite(card)

    bold_fonts = [
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\calibrib.ttf",
    ]
    reg_fonts = [
        r"C:\Windows\Fonts\seguisb.ttf",
        r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arial.ttf",
    ]
    f_kicker = load_font(bold_fonts, 15)
    f_title = load_font(bold_fonts, 44)
    f_sub = load_font(reg_fonts, 16)

    tdr = ImageDraw.Draw(bg)
    tdr.text((card_x0 + 26, card_y0 + 22), "HERMES DESKTOP LIVING THEME", font=f_kicker, fill=(232, 184, 90, 255))
    tdr.text((card_x0 + 24, card_y0 + 46), "Nous Biscuit Camp", font=f_title, fill=(252, 250, 245, 255))
    tdr.text(
        (card_x0 + 26, card_y0 + 114),
        "Photorealistic Biscuit Diorama · 4 Real Seasons · WebGL River · 100% Offline",
        font=f_sub,
        fill=(224, 220, 212, 245),
    )

    out_path = OUT_DIR / "banner.png"
    bg.convert("RGB").save(out_path, format="PNG", optimize=True)
    print(f"Saved {out_path} ({bg.size[0]}x{bg.size[1]}, {out_path.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
