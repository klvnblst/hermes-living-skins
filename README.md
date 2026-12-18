# Kanto Companions — Living Theme for Hermes Desktop

![Kanto Companions Banner](screenshots/banner.png)

A **Pixel-4K HD-2D living meadow & pond theme** for **Hermes Desktop** (`>=0.22.2`) where 9 animated companions live in your workspace, react in real time to Hermes SDK states (`thinking`, `tool`, `subagent`, `responding`, `complete`, `error`, `idle`), and evolve alongside your daily work — **100% offline, zero extra AI tokens, zero external network requests.**

> **Install now:** `hermes plugins install klvnblst/hermes-living-skins/dist/kanto-companions --enable`, then restart Hermes Desktop. See [Installation](#installation).

## Demo

[![Watch Kanto Companions 1080p Demo](screenshots/demo-preview.gif)](https://github.com/klvnblst/hermes-living-skins/releases/download/v3.5.1/kanto-companions-demo.mp4)

*Click the preview above to watch or download the full 1080p 30fps demo with audio (`kanto-companions-demo.mp4` on [Release v3.5.1](https://github.com/klvnblst/hermes-living-skins/releases/tag/v3.5.1)).*

## Highlights

- **4 Hand-Drawn Pixel-4K Seasons × Day / Sunset / Night (12 real maps)**
  - 🌸 **Spring (Cherry Blossoms)** — full-bloom sakura trees, pond reflections, and drifting sakura petals
  - ☀️ **Summer** — sunlit Kanto meadow, shimmering pond, and glowing night fireflies
  - 🍁 **Autumn** — warm golden-amber & chestnut foliage mixed with living olive greens and tumbling leaves
  - ❄️ **Winter (Snow)** — sculpted snowdrifts on branches, meadow, and boulders, open winter pond, and multi-depth falling snow
  - Switch seasons (`Auto / 🌸 / ☀️ / 🍁 / ❄️`) and time-of-day lighting (`Auto / ☀️ / 🌇 / 🌙 / 🌗`) anytime right inside the Poké Ball panel or via `Ctrl+K`
- **9 Lossless 128×128 Companions with Unique Personalities & Smooth Anti-Jitter Avoidance**
  - **Starters (choose 1 on first launch):** Pikachu ⚡, Bulbasaur 🌱, Squirtle 💧, Charmander 🔥
  - **Unlockables:** Eevee 🦊, Ditto 🟣, Jigglypuff 🎤, Mimikyu 👻, Snorlax 💤
  - Classic anime Poké Ball release & recall animations (liquid-light comet beam → glowing silhouette → reveal)
  - Interactive meadow: click the stone campfire for **Charmander** to sprint over and light it (with a random chance of flaring up so **Squirtle** rushes in with a parabolic Water Gun rescue!), click Pokémon to pet them, or toss Oran Berries from the basket
- **Real-Work RPG Progression + 1-Click Free Mode (`🔓`)**
  - Earn real XP from completed tasks, tool runs, subagents, per-session token deltas (never double-counted on chat switches), and care interactions — balanced for ~3 days of normal Hermes work to unlock all 9 companions + 6 Kanto Badges
  - **Don't want to grind XP?** Click **`🔓 Free Mode`** right inside the Poké Ball panel (or on the starter screen) to unlock all 9 instantly without losing your real XP
  - Configurable simultaneous team size: **`4`** (clean), **`6`** (classic trainer team), or **`∞`** (unlimited Safari mode)
- **Native Multi-Language Support (`ctx.i18n`)**
  - Automatically follows Hermes Desktop's language (**English**, **Português**, **Español**, **日本語**, **简体中文**, **Français**, **Deutsch**, **Русский**) with a 1-click language switcher inside the Poké Ball panel
- **Lightweight & Self-Contained**
  - 1-click install works out of the box on Windows, macOS, and Linux
  - Unused seasons and boxed companions rest undecoded in GPU memory (evicted automatically when switched/boxed), and switching to another Hermes theme suspends all loops, canvases, and event listeners (`0%` idle CPU)

## Screenshots

| Spring Cherry Blossoms & Live XP | Winter Snow at Night (All 9 Companions) |
|---|---|
| ![Spring Cherry Blossoms](screenshots/02-spring-sakura.png) | ![Winter Snow Night](screenshots/04-winter-night.png) |

| Autumn Golden Sunset | Choose Your Starter |
|---|---|
| ![Autumn Sunset](screenshots/03-autumn-sunset.png) | ![Starter Selection](screenshots/05-starter-selection.png) |

| Sunny Summer Meadow | Active Chat Readability Veil |
|---|---|
| ![Summer Meadow](screenshots/01-summer-meadow.png) | ![Active Chat](screenshots/06-active-chat-veil.png) |

## Installation

### Install directly from GitHub (works today)

Kanto Companions is waiting for review in the official Hermes Plugin Catalog ([PR #172238](https://github.com/NousResearch/hermes-agent/pull/172238)). You don't need to wait: Hermes can install it straight from this repository.

1. Open a terminal (PowerShell, Terminal, etc.) and run:

   ```bash
   hermes plugins install klvnblst/hermes-living-skins/dist/kanto-companions --enable
   ```

   Hermes will print `Warning: custom (unreviewed) source — not from the Hermes catalog.` This is expected for any plugin installed from GitHub instead of the catalog.

2. **Fully close and reopen Hermes Desktop.**
3. Switch to the theme with `/skin kanto-companions` or `Ctrl+K` → **Change theme → Kanto Companions**.

Requires Hermes Desktop `>=0.22.2`. No Node.js, Python, or `git clone` needed; the `hermes` command does everything.

**Update to the latest version:**

```bash
hermes plugins update kanto-companions
```

**Uninstall:**

```bash
hermes plugins remove kanto-companions
```

### From the Hermes Plugin Catalog (after the PR is merged)

```bash
hermes plugins install kanto-companions --enable
```

### Building From Source (Developers)

```bash
git clone https://github.com/klvnblst/hermes-living-skins
cd hermes-living-skins
npm run build           # Builds self-contained Catalog-ready dist/kanto-companions/desktop/plugin.js
npm run install:hermes  # Installs locally into Hermes Desktop (non-destructive, creates backup)
npm test                # Runs headless Chromium regression & performance suite
```

## Disclosure (Hermes Catalog Rule 13)

- **Desktop-only theme plugin** using only `@hermes/plugin-sdk` (`THEMES_AREA`, `PALETTE_AREA`, `host.state.*`, `ctx.onEvent`, `ctx.storage`, `ctx.i18n`, `ctx.files`).
- **100% offline**: zero network calls, zero shell commands, zero external binaries, zero credentials, zero telemetry.
- **Local persistence**: saves only theme preferences, active team, language override, and local XP/badges inside `ctx.storage`.
- **Read-only layout detection**: observes active chat emptiness and composer geometry to toggle its own background readability veil and position its own canvas props — never modifies Hermes core DOM or behavior.

## Support

This project is free and open source under the MIT license. If it made your Hermes Desktop more fun to work in, you can support its maintenance on [Buy Me a Coffee](https://buymeacoffee.com/spnova05).

## License

MIT — see [LICENSE](LICENSE).

## Disclaimer

*Unofficial fan-made pixel-art theme created for personal & community enjoyment. Not affiliated with, endorsed by, or sponsored by Nintendo, Creatures Inc., GAME FREAK Inc., or The Pokémon Company.*
