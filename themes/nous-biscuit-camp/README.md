# Nous Biscuit Camp — Living Skin for Hermes Desktop

A 100% offline, photorealistic handcrafted polymer-clay / cold-porcelain (**biscuit**) miniature campsite diorama Living Skin for **Hermes Desktop**.

![Nous Biscuit Camp Banner](../../screenshots/nous-biscuit-camp/banner.png)

## Features
- **Photorealistic Biscuit Diorama (4 Real Seasons × 3 Times of Day):** Pixel-aligned **Spring Sakura**, **Summer**, **Autumn**, and **Winter Snow** maps with **Day / Sunset / Night** lighting. At Night, the canvas tent closes neatly with a warm golden lantern glowing softly through the fabric, paired with crisp round twinkling stars in the sky.
- **Seamless WebGL Flowing River:** Real-time dual-phase flow-map advection shader (with automatic Canvas2D fallback) keeps rocks, bridge planks, cattails, and lily pads sharp while water flows continuously downstream.
- **Wind-Swaying Hanging Stars & Crescent Moon:** 5 independent damped pendulums suspended from the bare oak branches across all 4 seasons.
- **Interactive Campfire + Grounded Iron Tripod + Compact Kettle:** Click the campfire stone ring to ignite realistic organic WebGL fBM flames; steam curls from the kettle spout starting **2 seconds** after lighting, and the fire burns for **1 hour (`3600s`)** before auto-extinguishing (persisted in `ctx.storage`).
- **Animated Nous Girl & Hermes Robot Figurines:**
  - **Idle:** Nous Girl sits on the top edge of the chat bar swinging her legs, turning book pages, and blinking; Hermes Robot rests beside the voice button.
  - **Working:** When Hermes is actively thinking, running tools, or responding, Nous Girl switches to a 3/4 diagonal-front handcrafted wooden desk + chair + laptop typing vignette (4 faithful frames) right on top of the bar, while Hermes Robot animates through 6 busy working frames with its yellow pencil and cyan antenna.
  - **Celebrating:** As soon as Hermes finishes answering, both figurines celebrate together (6 joyful girl poses + 5 cheerful robot poses with sparkles, confetti, and hearts) before returning to idle.
- **Steaming Coffee Mug Controls & 8 Languages:** Click the ceramic mug on the top-left of the text bar to adjust Season, Time of Day, Campfire live countdown, Chat Readability Veil (`Auto / Dark / Subtle / Off`), Bar Align (`↑ ↓ ← → ↺`), Figurines, Motion, and Language (`Auto / EN / PT-BR / ES / JA / ZH / FR / DE / RU`).

## Controls

| Action | Effect |
| --- | --- |
| **Click Coffee Mug** (top-left of bar) | Open / close the floating Camp Controls popover |
| **Click Campfire / Tripod** | Ignite or extinguish the campfire (2s kettle steam delay, 1h timer) |
| **Click Nous Girl / Hermes Robot** | Pet figurine for a cheerful hop & hearts |
| **`Ctrl+K` / `Cmd+K` → `Nous Biscuit Camp: ...`** | Toggle controls, campfire, season, time of day, veil, animation, or language |

## Recommended Install (Hermes Desktop)
1. Open **Hermes Desktop → Capabilities → Plugins → Install from Git** and enter:
   `klvnblst/hermes-living-skins/dist/nous-biscuit-camp`
   (or open the deep link `hermes://plugin/install?repo=klvnblst/hermes-living-skins/dist/nous-biscuit-camp&enable=1`).
2. Activate via **`Ctrl+K` → Change theme → Nous Biscuit Camp** (or `/skin nous-biscuit-camp` inside a Desktop chat).
3. Do **not** pass `--enable` on CLI installs and do **not** write `display.skin: nous-biscuit-camp` in `config.yaml` (that setting only applies to Python CLI YAML skins).

## Artwork & Distribution Rights
All diorama scenes, seasonal edits, sprites, props, and shaders in `nous-biscuit-camp` were newly created specifically for this Hermes Desktop plugin (featuring community tribute designs of the Nous Research girl and Hermes robot) and are distributed under the repository's MIT License.

## Rule 13 Disclosure
- 100% offline desktop-only theme importing only `@hermes/plugin-sdk`.
- Uses **plugin-owned canvas geometry only** (`bgCanvas.getBoundingClientRect()`, `ResizeObserver` on the plugin's own `<canvas>`, `window`, and `host.state.viewport`) — **zero** host chat DOM selectors, **zero** host chat-layout observers, and **zero** message-content queries.
- Stores local UI preferences (season, time of day, campfire timestamp, veil mode, bar alignment offset, figurine toggles, language) strictly in `ctx.storage`.
- Zero network requests, zero shell commands, zero credentials, zero telemetry, zero self-updater.
