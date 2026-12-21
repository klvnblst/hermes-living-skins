#!/usr/bin/env python3
"""
Generate closed-flap tent doorway crops via local ComfyUI Desktop (http://127.0.0.1:8188):
  - raw-assets/tent_closed_summer_crop.png (from raw-assets/summer_day.jpg crop)
  - raw-assets/tent_closed_winter_crop.png (from raw-assets/winter_day.jpg crop)

Crop box in 1344x756: x=240..720, y=240..720 (480x480), upscaled to 1024x1024 for editing.
"""
from __future__ import annotations

import json
import time
from pathlib import Path

import httpx
from PIL import Image

COMFY_URL = "http://127.0.0.1:8188"
THEME_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = THEME_DIR / "raw-assets"

CROP_BOX = (240, 240, 720, 720)  # 480x480 centered over tent + generator + crates + campfire ring

SIGMAS_TURBO = "1.0, 0.978453, 0.95418, 0.926626, 0.89508, 0.845148, 0.704534, 0.414568, 0"
UNET_TURBO = "qwen_image_2.1_turbo_int8_convrot.safetensors"


def upload_image(client: httpx.Client, path: Path, name: str) -> str:
    with path.open("rb") as f:
        r = client.post(
            f"{COMFY_URL}/upload/image",
            files={"image": (name, f, "image/png")},
            data={"overwrite": "true"},
        )
    r.raise_for_status()
    return r.json()["name"]


def build_qwen_edit_rgb_graph(
    prompt: str,
    image_1: str,
    seed: int,
    filename_prefix: str,
) -> dict:
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": UNET_TURBO, "weight_dtype": "default"}},
        "2": {"class_type": "QwenImage21Cache", "inputs": {"model": ["1", 0], "device": "auto", "dtype": "default"}},
        "3": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_8b_int8_convrot.safetensors", "type": "qwen_image", "device": "default"}},
        "4": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_2.1_vae_bf16.safetensors"}},
        "30": {"class_type": "LoadImage", "inputs": {"image": image_1}},
        "5": {
            "class_type": "TextEncodeQwenImage21",
            "inputs": {
                "clip": ["3", 0],
                "vae": ["4", 0],
                "images.image_1": ["30", 0],
                "prompt": prompt,
                "negative_prompt": (
                    "open tent door, dark tent interior visible, crates inside tent visible, shifted position, "
                    "different tent shape, missing generator, missing campfire, cartoon, blurry, watermark, text"
                ),
                "resolution": 1024,
            },
        },
        "6": {"class_type": "EmptyLatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}},
        "7": {"class_type": "RandomNoise", "inputs": {"noise_seed": seed}},
        "8": {"class_type": "CFGGuider", "inputs": {"model": ["2", 0], "positive": ["5", 0], "negative": ["5", 1], "cfg": 1.0}},
        "9": {"class_type": "KSamplerSelect", "inputs": {"sampler_name": "euler"}},
        "10": {"class_type": "ManualSigmas", "inputs": {"sigmas": SIGMAS_TURBO}},
        "11": {"class_type": "SamplerCustomAdvanced", "inputs": {"noise": ["7", 0], "guider": ["8", 0], "sampler": ["9", 0], "sigmas": ["10", 0], "latent_image": ["6", 0]}},
        "12": {"class_type": "VAEDecode", "inputs": {"samples": ["11", 0], "vae": ["4", 0]}},
        "25": {"class_type": "SaveImage", "inputs": {"images": ["12", 0], "filename_prefix": filename_prefix}},
    }


def run_job(client: httpx.Client, graph: dict, out_path: Path) -> None:
    t0 = time.time()
    r = client.post(f"{COMFY_URL}/prompt", json={"prompt": graph})
    if r.status_code >= 400:
        raise RuntimeError(f"ComfyUI rejected prompt ({r.status_code}): {r.text[:1200]}")
    pid = r.json()["prompt_id"]
    print(f"Queued {out_path.name} -> {pid}", flush=True)
    while True:
        time.sleep(0.8)
        h = client.get(f"{COMFY_URL}/history/{pid}").json()
        if pid in h:
            entry = h[pid]
            status = entry.get("status", {})
            if status.get("status_str") == "error":
                raise RuntimeError(f"ComfyUI error for {out_path.name}: {json.dumps(status)[:1200]}")
            imgs = entry.get("outputs", {}).get("25", {}).get("images", [])
            if not imgs:
                raise RuntimeError(f"No output image for {out_path.name}")
            info = imgs[0]
            vr = client.get(
                f"{COMFY_URL}/view",
                params={"filename": info["filename"], "subfolder": info.get("subfolder", ""), "type": info.get("type", "output")},
            )
            vr.raise_for_status()
            out_path.write_bytes(vr.content)
            print(f"Done {out_path.name} in {time.time() - t0:.1f}s ({out_path.stat().st_size / 1024:.1f} KB)", flush=True)
            return
        if time.time() - t0 > 300:
            raise TimeoutError(f"Timed out waiting for {out_path.name}")


def main() -> None:
    summer_src = RAW_DIR / "_tent_open_summer_1024.png"
    winter_src = RAW_DIR / "_tent_open_winter_1024.png"

    s_crop = Image.open(RAW_DIR / "summer_day.jpg").convert("RGB").crop(CROP_BOX).resize((1024, 1024), Image.Resampling.LANCZOS)
    w_crop = Image.open(RAW_DIR / "winter_day.jpg").convert("RGB").crop(CROP_BOX).resize((1024, 1024), Image.Resampling.LANCZOS)
    s_crop.save(summer_src)
    w_crop.save(winter_src)

    with httpx.Client(timeout=60) as client:
        up_s = upload_image(client, summer_src, "nbc_tent_open_summer.png")
        up_w = upload_image(client, winter_src, "nbc_tent_open_winter.png")

        summer_prompt = (
            "Keep image 1 EXACTLY identical in every pixel position, camera angle, lighting, color tone, "
            "polymer clay biscuit miniature texture, pine trees, grass, dirt, wooden crate on the left, "
            "yellow-and-black portable generator in front, campfire ring of stones, tent roof ridge, guy ropes, and tent silhouette. "
            "ONLY edit the open triangular doorway of the cream canvas A-frame tent: un-tie and neatly close both front "
            "cream canvas tent flaps all the way down to the ground so they meet cleanly in a straight vertical closed seam "
            "down the center right behind the wooden vertical tent pole, fastened shut with a couple of cute small dark fabric "
            "toggle ties or a neat vertical zipper seam. Soft natural sculpted polymer-clay canvas folds matching the exact cream "
            "fabric color and soft daylight shading of the rest of the tent. Zero dark open interior or inside wooden crates visible."
        )
        run_job(
            client,
            build_qwen_edit_rgb_graph(summer_prompt, up_s, seed=20261240, filename_prefix="nbc/tent_closed_summer"),
            RAW_DIR / "tent_closed_summer_crop.png",
        )

        winter_prompt = (
            "Keep image 1 EXACTLY identical in every pixel position, camera angle, cool winter lighting, color tone, "
            "polymer clay biscuit miniature texture, thick sculpted white snow roof covering the tent, snowy pine trees, "
            "snowy ground, wooden crate on the left, yellow-and-black portable generator in front, snowy campfire ring of stones, "
            "tent ridge, guy ropes, and tent silhouette. "
            "ONLY edit the open triangular doorway of the cream canvas A-frame tent: un-tie and neatly close both front "
            "cream canvas tent flaps all the way down to the snowy ground so they meet cleanly in a straight vertical closed seam "
            "down the center right behind the wooden vertical tent pole, fastened shut with a couple of cute small dark fabric "
            "toggle ties or a neat vertical zipper seam. Soft natural sculpted polymer-clay canvas folds matching the exact cream "
            "fabric color and cool overcast winter shading of the rest of the tent. Zero dark open interior or inside wooden crates visible."
        )
        run_job(
            client,
            build_qwen_edit_rgb_graph(winter_prompt, up_w, seed=20261241, filename_prefix="nbc/tent_closed_winter"),
            RAW_DIR / "tent_closed_winter_crop.png",
        )

        try:
            client.post(f"{COMFY_URL}/free", json={"unload_models": True, "free_memory": True})
            print("Released ComfyUI VRAM cleanly.")
        except Exception as e:
            print("VRAM free note:", e)


if __name__ == "__main__":
    main()
