#!/usr/bin/env python3
"""
Generate rich, expressive, locked-camera multi-frame animations via local ComfyUI (RTX 5090):
  - Nous Girl working at 3/4 diagonal desk (5 new frames + existing girl_work_base.png = 6 frames!)
  - Nous Girl celebrating at 3/4 diagonal desk (6 distinct joyful frames!)
  - Hermes Robot working (4 new lively frames anchored to existing robot cell 13!)
  - Hermes Robot celebrating (3 new joyful frames anchored to existing robot cell 8!)

Strictly keeps hair/headband/face moving together as ONE solid porcelain sculpture (zero clipping!).
"""
from __future__ import annotations

import json
import time
from pathlib import Path

import httpx
from PIL import Image

from gen_comfy_assets import COMFY_URL, RAW_DIR, THEME_DIR, build_qwen_rgba_graph, run_job, upload_image

V3_DIR = RAW_DIR / "v3"
V3_DIR.mkdir(parents=True, exist_ok=True)


def extract_robot_ref(col: int, out_path: Path) -> Path:
    strip = Image.open(THEME_DIR / "sprites" / "hermes_robot.webp").convert("RGBA")
    cw = strip.height
    cell = strip.crop((col * cw, 0, (col + 1) * cw, cw))
    bg = Image.new("RGB", (512, 512), (255, 255, 255))
    scaled = cell.resize((380, 380), Image.Resampling.LANCZOS)
    bg.paste(scaled, (66, 66), scaled)
    bg.save(out_path)
    return out_path


def run_batch() -> None:
    work_base_rgb = RAW_DIR / "girl_work_base_rgb.png"
    bot_work_ref = extract_robot_ref(13, V3_DIR / "_ref_bot_work.png")
    bot_cel_ref = extract_robot_ref(8, V3_DIR / "_ref_bot_cel.png")

    COMMON_GIRL_LOCK = (
        "This is an RGBA image with transparency. "
        "Keep the EXACT same handcrafted polymer clay (biscuit) miniature diorama vignette from image 1: "
        "EXACT same camera angle (3/4 diagonal-front), EXACT same wooden chair, EXACT same wooden writing desk, "
        "EXACT same open dark-grey laptop, EXACT same crossed bare legs, white ankle socks, glossy black penny loafers, "
        "EXACT same lighting, scale, and framing. "
        "Keep her glossy jet-black bob hair, thick matte-white headband, face, ears, and black dress moving TOGETHER "
        "as ONE solid cohesive porcelain figurine head (never freeze the hair while moving the face). "
        "Plain pure white background, zero floor, zero ground shadow, zero extra objects. "
        "The image has alpha channel and the background is transparent."
    )

    COMMON_BOT_LOCK = (
        "This is an RGBA image with transparency. "
        "Keep the EXACT same cute handcrafted polymer clay (biscuit) miniature grey robot figurine from image 1: "
        "EXACT same rounded square head, small ball antenna, matte light-grey body with chest panel, jointed arms, "
        "dark glossy visor screen with glowing cyan eyes, camera angle, scale, framing, and soft studio lighting. "
        "Plain pure white background, zero floor, zero ground shadow, zero extra objects. "
        "The image has alpha channel and the background is transparent."
    )

    jobs: list[tuple[str, str, str, int]] = [
        # ── Nous Girl WORKING (5 new frames anchored strictly to girl_work_base_rgb.png) ──
        (
            "work",
            "girl_work_f1",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: she is actively typing on the laptop keyboard with her LEFT hand lifted slightly "
                "mid-keystroke and RIGHT hand pressing a key lower down. Her head (hair, white headband, and face together) "
                "is tilted gently 4 degrees downward looking attentively at the laptop keyboard with soft focused eyes."
            ),
            20263001,
        ),
        (
            "work",
            "girl_work_f2",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: she is actively typing on the laptop keyboard with her RIGHT hand raised slightly "
                "mid-keystroke and LEFT fingers pressed gently on the left keys. Her head (hair, white headband, and face together) "
                "is turned slightly toward the glowing laptop screen with a calm attentive expression and softly parted bangs."
            ),
            20263002,
        ),
        (
            "work",
            "girl_work_f3",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: while both hands stay resting naturally on the laptop keyboard typing, "
                "her eyes are gently closed in a soft natural peaceful blink. Her head (hair, white headband, and face together) "
                "is upright in a slightly relaxed reading posture."
            ),
            20263003,
        ),
        (
            "work",
            "girl_work_f4",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: she pauses briefly to think while reading the laptop screen — her RIGHT hand is raised "
                "gently resting her index fingertip lightly near her chin/cheek in thought while her LEFT hand rests on the laptop palmrest. "
                "Her head (hair, white headband, and face together) is tilted gracefully 6 degrees to the side with curious focused eyes."
            ),
            20263004,
        ),
        (
            "work",
            "girl_work_f5",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: she is happily finding the answer and typing energetically — both hands hovering briskly "
                "over the laptop keys, leaning forward slightly with a subtle pleased gentle closed-mouth smile and bright attentive eyes. "
                "Her head (hair, white headband, and face together) moves naturally forward slightly with her torso."
            ),
            20263005,
        ),

        # ── Nous Girl CELEBRATING when Hermes finishes work (6 joyful frames!) ──
        (
            "work",
            "girl_cel_f0",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: she just finished her work successfully! She sits upright leaning back slightly in the wooden chair, "
                "lifting both hands off the laptop keyboard up to chest height, eyes lighting up with a big happy joyful open smile."
            ),
            20263100,
        ),
        (
            "work",
            "girl_cel_f1",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: joyful celebration cheering 'Yay!' while seated at her wooden desk — BOTH arms raised high up "
                "into the air above her head with happy open palms, bright beaming happy smile, eyes happily wide and sparkling, "
                "head (hair, white headband, and face together) tilted playfully upright."
            ),
            20263101,
        ),
        (
            "work",
            "girl_cel_f2",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: cheerful celebratory pose seated at her wooden desk — RIGHT arm raised high waving happily "
                "with cheerful open hand, LEFT hand gently resting happily near her collarbone/chest, adorable winking happy smile "
                "(one eye joyfully closed curved upward, one eye sparkling), head tilted sweetly with hair moving naturally together."
            ),
            20263102,
        ),
        (
            "work",
            "girl_cel_f3",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: proud adorable celebration seated at her wooden desk — BOTH hands clasped joyfully together "
                "near her chest/chin, both eyes happily curved shut in a super cute beaming smile (^ ^ happy expression), "
                "shoulders lifted cheerfully."
            ),
            20263103,
        ),
        (
            "work",
            "girl_cel_f4",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: excited victory celebration seated at her wooden desk — BOTH arms raised in cute happy little "
                "victory fist-pumps beside her head, bright beaming open-mouth joyful laugh/smile, head tilted joyfully up slightly "
                "with hair, white headband, and face moving naturally together."
            ),
            20263104,
        ),
        (
            "work",
            "girl_cel_f5",
            COMMON_GIRL_LOCK + (
                " Pose change ONLY: gentle happy applause finishing her celebration seated at her wooden desk — both hands clapping "
                "softly together in front of her collarbone, sweet warm proud smile looking slightly toward the viewer, hair and headband "
                "moving naturally together as one piece."
            ),
            20263105,
        ),

        # ── Hermes Robot WORKING (4 lively frames anchored to cell 13!) ──
        (
            "bot_work",
            "bot_work_f0",
            COMMON_BOT_LOCK + (
                " Pose change ONLY: busily taking notes with his tiny yellow pencil raised slightly higher on the left side, "
                "glowing cyan antenna tip lit bright, head tilted attentively 5 degrees right with focused oval cyan eyes."
            ),
            20263200,
        ),
        (
            "bot_work",
            "bot_work_f1",
            COMMON_BOT_LOCK + (
                " Pose change ONLY: busily writing/drawing downward with the tiny yellow pencil held forward in his right hand, "
                "left arm stabilizing near his chest, head angled gently downward focused with bright rounded cyan eyes."
            ),
            20263201,
        ),
        (
            "bot_work",
            "bot_work_f2",
            COMMON_BOT_LOCK + (
                " Pose change ONLY: pausing to compute/think while holding the tiny yellow pencil — left finger touching his chin "
                "curiously, glowing cyan scanning ring/bright glow at his antenna tip, expressive tilted-head cyan eyes looking upward right."
            ),
            20263202,
        ),
        (
            "bot_work",
            "bot_work_f3",
            COMMON_BOT_LOCK + (
                " Pose change ONLY: rapidly pressing invisible air-keys / checking status with both hands held forward slightly "
                "alternating height, yellow pencil tucked lightly in his right hand, bright energetic glowing cyan eyes and glowing antenna tip."
            ),
            20263203,
        ),

        # ── Hermes Robot CELEBRATING (3 joyful frames anchored to cell 8!) ──
        (
            "bot_cel",
            "bot_cel_f0",
            COMMON_BOT_LOCK + (
                " Pose change ONLY: super happy celebration! Both arms raised high up in a joyful V-cheer, visor showing bright glowing "
                "curved happy cyan (^ ^) smiling eyes, ball antenna glowing warm bright cyan, standing proud."
            ),
            20263300,
        ),
        (
            "bot_cel",
            "bot_cel_f1",
            COMMON_BOT_LOCK + (
                " Pose change ONLY: jumping happily in mid-air celebrating! Both arms flung wide and high, tiny feet tucked slightly up "
                "in a cheerful little hop, visor showing ecstatic glowing cyan (^ ^) curved happy eyes, antenna glowing golden-cyan."
            ),
            20263301,
        ),
        (
            "bot_cel",
            "bot_cel_f2",
            COMMON_BOT_LOCK + (
                " Pose change ONLY: cute happy waving celebration — RIGHT arm raised high waving, LEFT arm bent cheerfully at side, "
                "visor displaying cute glowing cyan heart-shaped eyes or beaming happy curved eyes, head tilted cheerfully."
            ),
            20263302,
        ),
    ]

    with httpx.Client(timeout=60) as client:
        up_work = upload_image(client, work_base_rgb, "nbc_v3_work_base.png")
        up_bot_work = upload_image(client, bot_work_ref, "nbc_v3_bot_work.png")
        up_bot_cel = upload_image(client, bot_cel_ref, "nbc_v3_bot_cel.png")

        refs = {"work": up_work, "bot_work": up_bot_work, "bot_cel": up_bot_cel}

        t_all = time.time()
        for ref_key, name, prompt, seed in jobs:
            out_rgba = V3_DIR / f"{name}.png"
            out_rgb = V3_DIR / f"{name}_rgb.png"
            if out_rgba.exists() and out_rgba.stat().st_size > 20_000:
                print(f"Skipping existing {name}.png", flush=True)
                continue
            graph = build_qwen_rgba_graph(
                prompt,
                1024,
                1024,
                seed=seed,
                image_1=refs[ref_key],
                filename_prefix=f"nbc_v3/{name}",
            )
            run_job(client, graph, out_rgba, out_rgb)

        try:
            client.post(f"{COMFY_URL}/free", json={"unload_models": True, "free_memory": True})
            print("Released ComfyUI VRAM cleanly.", flush=True)
        except Exception as e:
            print("VRAM free note:", e, flush=True)

        print(f"All {len(jobs)} v3 animation frames complete in {time.time() - t_all:.1f}s!", flush=True)


if __name__ == "__main__":
    run_batch()
