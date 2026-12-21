#!/usr/bin/env python3
"""Generate alternating typing frame (girl_work_type2.png) & soft blink frame (girl_blink.png) via ComfyUI."""
from __future__ import annotations
from pathlib import Path
import httpx
from gen_comfy_assets import COMFY_URL, RAW_DIR, build_qwen_rgba_graph, run_job, upload_image

def main() -> None:
    with httpx.Client(timeout=60) as client:
        up_work = upload_image(client, RAW_DIR / "girl_work_base_rgb.png", "nbc_work_base.png")
        up_f6 = upload_image(client, RAW_DIR / "_ref_girl_f6_white.png", "nbc_ref_girl_f6.png")

        # 1. Second typing frame (tiny alternating hand shift & focused gaze — same desk/chair/body locked!)
        t2_prompt = (
            "This is an RGBA image with transparency. "
            "Keep the exact same girl figurine, wooden chair, wooden desk, open laptop, camera angle, lighting, "
            "hair, white headband, black dress, crossed legs, white socks, and black loafers from image 1 in the "
            "EXACT same pixel positions. ONLY shift her two typing hands slightly on the laptop keyboard (right hand "
            "lifted slightly pressing a key, left fingers resting slightly lower) and tilt her head 1 degree toward "
            "the laptop screen with gentle focus. Plain pure white background, zero floor, zero shadow. "
            "The image has alpha channel and the background is transparent."
        )
        run_job(
            client,
            build_qwen_rgba_graph(t2_prompt, 1024, 1024, seed=20261230, image_1=up_work, filename_prefix="nbc/girl_work_type2"),
            RAW_DIR / "girl_work_type2.png",
            RAW_DIR / "girl_work_type2_rgb.png",
        )

        # 2. Gentle closed-eyes blink frame anchored to Frame 6
        blink_prompt = (
            "This is an RGBA image with transparency. "
            "Keep the exact same handcrafted porcelain girl figurine from image 1 in the EXACT same position, "
            "same hair, white headband, black dress, open beige book, crossed legs, white socks, and black loafers. "
            "ONLY gently close her eyes in a soft calm natural eye blink with serene peaceful expression. "
            "Plain pure white background, zero stool, zero shadow. "
            "The image has alpha channel and the background is transparent."
        )
        run_job(
            client,
            build_qwen_rgba_graph(blink_prompt, 1024, 1024, seed=20261231, image_1=up_f6, filename_prefix="nbc/girl_blink"),
            RAW_DIR / "girl_blink.png",
            RAW_DIR / "girl_blink_rgb.png",
        )

        # Free VRAM cleanly!
        try:
            client.post(f"{COMFY_URL}/free", json={"unload_models": True, "free_memory": True})
            print("Released ComfyUI VRAM cleanly.")
        except Exception as e:
            print("VRAM free note:", e)

if __name__ == "__main__":
    main()
