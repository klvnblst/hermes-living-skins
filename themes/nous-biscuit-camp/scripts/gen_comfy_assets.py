#!/usr/bin/env python3
"""
Generate Nous Biscuit Camp v2 assets via local ComfyUI Desktop (http://127.0.0.1:8188):
  1. raw-assets/girl_work_base.png   — 3/4 diagonal-front Nous Girl working vignette (chair + wooden desk + laptop)
  2. raw-assets/tripod_kettle.png    — 3-legged dark iron camping tripod suspending compact pewter kettle
  3. raw-assets/girl_page_flip.png   — subtle book page turn edit of Frame 6 seated reading pose
"""
from __future__ import annotations

import json
import random
import time
from pathlib import Path

import httpx
from PIL import Image

COMFY_URL = "http://127.0.0.1:8188"
THEME_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = THEME_DIR / "raw-assets"
RAW_DIR.mkdir(parents=True, exist_ok=True)

REF_GIRL = Path(
    r"C:\Users\spnov\.gemini\antigravity-cli\brain\4c0fe062-5091-4ccc-af66-41bb753fde5c\.user_uploaded\uploaded_media_1797801827709.png"
)

SIGMAS_TURBO = "1.0, 0.978453, 0.95418, 0.926626, 0.89508, 0.845148, 0.704534, 0.414568, 0"
UNET_TURBO = "qwen_image_2.1_turbo_int8_convrot.safetensors"


def upload_image(client: httpx.Client, path: Path, name: str | None = None) -> str:
    fname = name or path.name
    with path.open("rb") as f:
        r = client.post(
            f"{COMFY_URL}/upload/image",
            files={"image": (fname, f, "image/png" if path.suffix.lower() == ".png" else "image/jpeg")},
            data={"overwrite": "true"},
        )
    r.raise_for_status()
    return r.json()["name"]


def build_qwen_rgba_graph(
    prompt: str,
    width: int = 1024,
    height: int = 1024,
    seed: int | None = None,
    image_1: str | None = None,
    image_2: str | None = None,
    filename_prefix: str = "nbc/asset",
) -> dict:
    if seed is None:
        seed = random.randint(1, 2**31 - 1)
    text_inputs: dict = {
        "clip": ["3", 0],
        "prompt": prompt,
        "negative_prompt": "blurry, deformed, extra limbs, chibi, big head, cartoon, 2d illustration, flat vector, watermark, text, cast shadow on floor, ground plane, room background, pedestal base, floating objects",
        "resolution": 1024,
    }
    graph: dict = {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": UNET_TURBO, "weight_dtype": "default"}},
        "2": {"class_type": "QwenImage21Cache", "inputs": {"model": ["1", 0], "device": "auto", "dtype": "default"}},
        "3": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_8b_int8_convrot.safetensors", "type": "qwen_image", "device": "default"}},
        "4": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_2.1_vae_bf16.safetensors"}},
        "6": {"class_type": "EmptyLatentImage", "inputs": {"width": width, "height": height, "batch_size": 1}},
        "7": {"class_type": "RandomNoise", "inputs": {"noise_seed": seed}},
        "8": {"class_type": "CFGGuider", "inputs": {"model": ["2", 0], "positive": ["5", 0], "negative": ["5", 1], "cfg": 1.0}},
        "9": {"class_type": "KSamplerSelect", "inputs": {"sampler_name": "euler"}},
        "10": {"class_type": "ManualSigmas", "inputs": {"sigmas": SIGMAS_TURBO}},
        "11": {"class_type": "SamplerCustomAdvanced", "inputs": {"noise": ["7", 0], "guider": ["8", 0], "sampler": ["9", 0], "sigmas": ["10", 0], "latent_image": ["6", 0]}},
        "12": {"class_type": "VAEDecode", "inputs": {"samples": ["11", 0], "vae": ["4", 0]}},
        "20": {"class_type": "LoadBackgroundRemovalModel", "inputs": {"bg_removal_name": "birefnet.safetensors"}},
        "21": {"class_type": "RemoveBackground", "inputs": {"image": ["12", 0], "bg_removal_model": ["20", 0]}},
        "22": {"class_type": "InvertMask", "inputs": {"mask": ["21", 0]}},
        "23": {"class_type": "JoinImageWithAlpha", "inputs": {"image": ["12", 0], "alpha": ["22", 0]}},
        "24": {"class_type": "SaveImage", "inputs": {"images": ["23", 0], "filename_prefix": filename_prefix}},
        "25": {"class_type": "SaveImage", "inputs": {"images": ["12", 0], "filename_prefix": f"{filename_prefix}_rgb"}},
    }
    if image_1:
        graph["30"] = {"class_type": "LoadImage", "inputs": {"image": image_1}}
        text_inputs["vae"] = ["4", 0]
        text_inputs["images.image_1"] = ["30", 0]
    if image_2:
        graph["31"] = {"class_type": "LoadImage", "inputs": {"image": image_2}}
        text_inputs["images.image_2"] = ["31", 0]
    graph["5"] = {"class_type": "TextEncodeQwenImage21", "inputs": text_inputs}
    return graph


def run_job(client: httpx.Client, graph: dict, out_rgba: Path, out_rgb: Path | None = None) -> None:
    t0 = time.time()
    r = client.post(f"{COMFY_URL}/prompt", json={"prompt": graph})
    if r.status_code >= 400:
        raise RuntimeError(f"ComfyUI rejected prompt ({r.status_code}): {r.text[:1200]}")
    pid = r.json()["prompt_id"]
    print(f"Queued {out_rgba.name} -> prompt_id={pid}", flush=True)
    while True:
        time.sleep(0.8)
        h = client.get(f"{COMFY_URL}/history/{pid}").json()
        if pid in h:
            entry = h[pid]
            status = entry.get("status", {})
            if status.get("status_str") == "error":
                raise RuntimeError(f"ComfyUI error for {out_rgba.name}: {json.dumps(status)[:1200]}")
            outputs = entry.get("outputs", {})
            if "24" in outputs and outputs["24"].get("images"):
                img_info = outputs["24"]["images"][0]
                vr = client.get(f"{COMFY_URL}/view", params={"filename": img_info["filename"], "subfolder": img_info.get("subfolder", ""), "type": img_info.get("type", "output")})
                vr.raise_for_status()
                out_rgba.write_bytes(vr.content)
            if out_rgb and "25" in outputs and outputs["25"].get("images"):
                img_info = outputs["25"]["images"][0]
                vr = client.get(f"{COMFY_URL}/view", params={"filename": img_info["filename"], "subfolder": img_info.get("subfolder", ""), "type": img_info.get("type", "output")})
                vr.raise_for_status()
                out_rgb.write_bytes(vr.content)
            print(f"Done {out_rgba.name} in {time.time()-t0:.1f}s ({out_rgba.stat().st_size/1024:.1f} KB)", flush=True)
            return
        if time.time() - t0 > 300:
            raise TimeoutError(f"Timed out waiting for {out_rgba.name}")


def main() -> None:
    # Also extract clean existing Frame 6 seated pose & compact kettle reference for conditioning
    props_strip = Image.open(THEME_DIR / "sprites" / "props.webp").convert("RGBA")
    cw = props_strip.height
    kettle_ref = Image.new("RGB", (512, 512), (245, 245, 245))
    k_crop = props_strip.crop((0, 0, cw, cw)).resize((380, 380), Image.Resampling.LANCZOS)
    kettle_ref.paste(k_crop, (66, 66), k_crop)
    kettle_ref_path = RAW_DIR / "_ref_kettle_white.png"
    kettle_ref.save(kettle_ref_path)

    girl_strip = Image.open(THEME_DIR / "sprites" / "nous_girl.webp").convert("RGBA")
    gc = girl_strip.height
    f6_ref = Image.new("RGB", (512, 512), (245, 245, 245))
    f6_crop = girl_strip.crop((6 * gc, 0, 7 * gc, gc)).resize((420, 420), Image.Resampling.LANCZOS)
    f6_ref.paste(f6_crop, (46, 46), f6_crop)
    f6_ref_path = RAW_DIR / "_ref_girl_f6_white.png"
    f6_ref.save(f6_ref_path)

    with httpx.Client(timeout=60) as client:
        up_girl = upload_image(client, REF_GIRL, "nbc_ref_girl.png")
        up_kettle = upload_image(client, kettle_ref_path, "nbc_ref_kettle.png")
        up_f6 = upload_image(client, f6_ref_path, "nbc_ref_girl_f6.png")

        # 1. Nous Girl 3/4 diagonal-front working vignette (chair + wooden desk + laptop)
        work_prompt = (
            "This is an RGBA image with transparency. "
            "A photorealistic handcrafted polymer clay and cold porcelain (biscuit) miniature diorama vignette "
            "of the EXACT 1/7-scale girl figurine from image 1 — identical slender realistic proportions (NOT chibi), "
            "exact delicate oval porcelain face, almond dark eyes, petite coral lips, glossy jet-black chin-length bob "
            "hair with straight bangs and curled winged ends, thick matte-white headband with black side earpieces, "
            "satin-matte black long-sleeve dress with rounded white Peter Pan collar, tiny front buttons, and white cuffs, "
            "white ankle socks, and glossy black penny loafers. "
            "She is sitting gracefully on a cute miniature handcrafted warm-wood chair at a small matching handcrafted "
            "wooden writing desk holding a miniature open dark-grey laptop with a softly glowing screen, "
            "both hands gently typing on the laptop keyboard with focused gentle expression. "
            "Camera angle: three-quarter diagonal-front view (about 30 degrees angled — clearly still mostly facing forward "
            "so her pretty face, bangs, white headband, hands typing, wooden desk surface, and chair are all clearly visible, "
            "neither straight flat front nor full side profile). "
            "All four wooden desk legs and chair legs rest cleanly on the exact same flat horizontal baseline so the whole "
            "vignette is complete and uncropped with generous empty padding around it. "
            "Centered on a plain pure white background with zero floor, zero ground shadow, zero extra background objects. "
            "The image has alpha channel and the background is transparent."
        )
        run_job(
            client,
            build_qwen_rgba_graph(work_prompt, 1024, 1024, seed=20261220, image_1=up_girl, filename_prefix="nbc/girl_work_base"),
            RAW_DIR / "girl_work_base.png",
            RAW_DIR / "girl_work_base_rgb.png",
        )

        # 2. Compact Pewter Camping Kettle suspended from a 3-legged dark wrought-iron cooking tripod
        tripod_prompt = (
            "This is an RGBA image with transparency. "
            "A photorealistic handcrafted polymer clay (biscuit) miniature camping prop: "
            "a sturdy miniature dark wrought-iron three-legged cooking tripod (three straight tapered iron legs "
            "joined cleanly at the top apex ring) with a short hanging black iron chain and hook suspending "
            "the EXACT small compact dark pewter camping kettle from image 1 (round squat body, arched handle, "
            "domed lid with knob, curved spout pointing right) right in the center beneath the apex. "
            "Leave wide open empty space beneath the suspended kettle between the three legs for a campfire and logs "
            "(DO NOT draw any logs, stones, fire, flames, coals, or steam!). "
            "All three tripod leg tips rest evenly on one clean flat horizontal plane. "
            "Straight-on slightly elevated miniature diorama macro-photography view, centered, complete and uncropped, "
            "plain pure white background, soft natural studio lighting, zero cast shadow, zero ground plane. "
            "The image has alpha channel and the background is transparent."
        )
        run_job(
            client,
            build_qwen_rgba_graph(tripod_prompt, 1024, 1024, seed=20261221, image_1=up_kettle, filename_prefix="nbc/tripod_kettle"),
            RAW_DIR / "tripod_kettle.png",
            RAW_DIR / "tripod_kettle_rgb.png",
        )

        # 3. Gentle seated book page-turn pose anchored tightly to existing Frame 6
        flip_prompt = (
            "This is an RGBA image with transparency. "
            "Keep the exact same handcrafted porcelain girl figurine from image 1 in the EXACT same position, "
            "exact same camera angle, exact same face, hair, white headband, black dress with white collar and cuffs, "
            "crossed legs, white socks, and black penny loafers. "
            "ONLY change the open beige book and her left hand slightly: her left fingers are gently lifting and "
            "turning a single curved cream paper page mid-turn across the open book while she reads thoughtfully. "
            "Plain pure white background, zero stool, zero shadow, complete uncropped figurine. "
            "The image has alpha channel and the background is transparent."
        )
        run_job(
            client,
            build_qwen_rgba_graph(flip_prompt, 1024, 1024, seed=20261222, image_1=up_f6, filename_prefix="nbc/girl_page_flip"),
            RAW_DIR / "girl_page_flip.png",
            RAW_DIR / "girl_page_flip_rgb.png",
        )

    print("All ComfyUI jobs complete!")


if __name__ == "__main__":
    main()
