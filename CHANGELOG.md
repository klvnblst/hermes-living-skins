# Changelog

All notable changes to **Kanto Companions** (`hermes-living-skins`) are documented in this file.

## [3.5.2] - 2026-12-18

### Fixed
- **Startup & theme registration order (`engine/runtime.js`):** Register the theme in Hermes `THEMES_AREA` (and `PALETTE_AREA` commands) **before** attaching the DOM `MutationObserver` and running initial `sync()`. Previously `sync()` ran before `ctx.register({ id: NAME, area: THEMES_AREA, ... })`, creating an initialization ordering race on cold boot and plugin reloads.
- **Post-registration reconciliation (`engine/runtime.js`):** Added a one-shot microtask + `requestAnimationFrame` reconciliation (guarded by `disposed` and cancelled on `ctx.onDispose`, with zero polling or arbitrary timeouts) so asynchronous `ThemeProvider` commits triggered by `$registryVersion` and same-attribute plugin reloads always mount the living stage reliably, while never overriding another user-selected theme.
- **Lifecycle safety & teardown (`engine/runtime.js`, `engine/stage.js`):**
  - Added `disposed` guards across `sync()`, `scheduleSync()`, and `registerPaletteCommands()` so a disposed instance can never leak canvases, observers, or palette entries during rapid reloads.
  - Added rollback of `activityBridge` if `createLivingStage()` throws during startup, and a defensive `document.body` readiness guard.
  - Explicitly call the `THEMES_AREA` disposer idempotently in `ctx.onDispose` alongside palette, observer, rAF, `i18n`, `progression`, and stage teardown.
  - Refresh chrome ground colors in `stage.refresh()` when switching between `kanto-companions` and `kanto-companions-accent-*` variants without changing light/dark polarity.
- **CLI install guidance & documentation (`themes/kanto-companions/after-install.md`, `scripts/build.mjs`, `README.md`):**
  - Shipped `dist/kanto-companions/after-install.md` so CLI installers immediately see accurate Hermes Desktop activation steps.
  - Updated `README.md` to recommend installing directly through Hermes Desktop (**Capabilities → Plugins → Install from Git** / `hermes://plugin/install`) as a desktop-only plugin (avoiding CLI `plugins/` `.hermes-package.json` opt-in posture and `No __init__.py` Python loader warnings), and clarified that `config.yaml`'s `display.skin` is separate from Hermes Desktop's `THEMES_AREA` theme selector.

### Added
- **Startup, reload & lifecycle regression tests (`tests/desktop.mjs`):** Added automated Playwright assertions verifying registration-before-sync order, cold startup with delayed theme resolution (simulating `ThemeProvider` `$registryVersion` reconciliation), different-theme respect (no forced override), accent variant (`kanto-companions-accent-*`) activation and switching, plugin reload while active, repeated reload leak checks (single stage, zero duplicate canvases/listeners), and progression/preference preservation across upgrades and reloads.

## [3.5.1] - 2026-12-16

### Added
- Self-contained Catalog-ready build (`dist/kanto-companions/desktop/plugin.js`) with 4 hand-drawn Pixel-4K seasons × Day/Sunset/Night (12 maps), 9 lossless 128×128 companions, real-work RPG XP progression + 1-click Free Mode, 9 languages (`ctx.i18n`), read-only chat layout veil detection, and GPU/RAM resting optimizations.
