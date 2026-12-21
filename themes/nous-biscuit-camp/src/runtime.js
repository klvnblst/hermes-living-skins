/* ── Nous Biscuit Camp — Standalone Hermes Desktop Plugin Runtime ───────── */

import { createHermesActivityBridge } from './hermes-events.js'
import { createI18nManager } from './i18n.js'
import { createLivingStage } from './stage.js'

const VEIL_STYLES = ['auto', 'black', 'subtle', 'off']

export function buildThemeCSS(themeName, extraCSS = '') {
  const T = `:root:is([data-hermes-theme="${themeName}"], [data-hermes-theme^="${themeName}-accent-"])`
  return `
${T} {
  --living-rule: color-mix(in srgb, var(--theme-foreground) 14%, transparent);
  --living-veil: 74%;
  --living-rail: 48%;

  background-color: var(--ui-bg-chrome) !important;
  --ui-chat-surface-background: transparent;
  --ui-sidebar-surface-background: transparent;
  --ui-editor-surface-background: transparent;
  --ui-terminal-surface-background: var(--ui-bg-chrome);
}

${T} body {
  background: transparent !important;
}

${T} [data-contrib-shell],
${T} [data-slot='sidebar-wrapper'] {
  background-color: transparent !important;
}

${T} [data-glass-opaque],
${T} [data-glass-raised] {
  --ui-chat-surface-background: var(--ui-bg-chrome);
  --ui-editor-surface-background: var(--ui-bg-chrome);
  --ui-sidebar-surface-background: var(--ui-bg-sidebar);
}

${T}[data-shell='portal'] {
  --portal-surface-canvas: transparent !important;
  --portal-surface-stage: var(--ui-bg-chrome) !important;
  --ui-chat-surface-background: transparent !important;
  --ui-editor-surface-background: transparent !important;
  --artwork-paint: linear-gradient(transparent) !important;
  --portal-surface-stage-veil: transparent !important;
  --portal-surface-stage-veil-conversation: transparent !important;
  --artwork-panel-noise: linear-gradient(transparent) !important;
  --artwork-stage-noise: linear-gradient(transparent) !important;
  --portal-sidebar-panel-background: color-mix(in srgb, var(--ui-bg-chrome) var(--living-veil), transparent) !important;
}

@media (max-width: 639.98px) {
  ${T}[data-shell='portal'][data-portal-sheet] {
    --portal-surface-canvas: var(--ui-bg-chrome) !important;
  }
}

${T}:not(.dark) {
  --living-veil: 80%;
  --living-rail: 64%;
}

${T} [data-slot="global-nav"] {
  background-color: color-mix(in srgb, var(--ui-bg-chrome) var(--living-rail), transparent);
}

${T} [data-slot="sidebar"] {
  background-color: color-mix(in srgb, var(--ui-bg-chrome) var(--living-veil), transparent) !important;
}
${extraCSS}
`
}

function formatCountdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

export function createNousBiscuitPlugin({ themeConfig, assets, sdk }) {
  const { PALETTE_AREA, THEMES_AREA, host } = sdk
  const NAME = themeConfig.id
  const isThemeActive = name => name === NAME || name.startsWith(`${NAME}-accent-`)

  const themePayload = {
    name: NAME,
    label: themeConfig.label,
    description: themeConfig.description,
    colors: themeConfig.colors,
    darkColors: themeConfig.darkColors,
    terminal: themeConfig.terminal,
    darkTerminal: themeConfig.darkTerminal,
    customCSS: buildThemeCSS(NAME, themeConfig.extraCSS || '')
  }

  return {
    id: NAME,
    name: themeConfig.label,
    description: themeConfig.description,

    register(ctx) {
      const root = document.documentElement
      let disposed = false
      let stage = null
      let pendingRaf = 0
      let postRegisterRaf = 0
      let observer = null
      let themeDisposer = null
      let paletteDisposers = []
      let registerPaletteCommands = () => {}

      const i18n = createI18nManager({
        ctxI18n: ctx.i18n,
        storage: ctx.storage,
        onLocaleChange: () => {
          stage?.syncLocaleUi?.()
          registerPaletteCommands()
        }
      })

      // Restore persisted campfire state (still active if within 1h window!)
      const rawLitAt = Number(ctx.storage.get('campfireLitAt', 0)) || 0
      const rawEndsAt = Number(ctx.storage.get('campfireEndsAt', 0)) || 0
      const nowMs = Date.now()
      const validFire = rawLitAt > 0 && rawEndsAt > nowMs

      const state = {
        animate: ctx.storage.get('animate', true) !== false,
        girlVisible: ctx.storage.get('girlVisible', true) !== false,
        robotVisible: ctx.storage.get('robotVisible', true) !== false,
        skyMode: SKY_MODES.includes(ctx.storage.get('skyMode', 'auto')) ? ctx.storage.get('skyMode', 'auto') : 'auto',
        seasonMode: SEASON_MODES.includes(ctx.storage.get('seasonMode', 'summer')) ? ctx.storage.get('seasonMode', 'summer') : 'summer',
        veilStyle: VEIL_STYLES.includes(ctx.storage.get('veilStyle', 'auto')) ? ctx.storage.get('veilStyle', 'auto') : 'auto',
        barOffsetY: Number(ctx.storage.get('barOffsetY', 0)) || 0,
        barOffsetX: Number(ctx.storage.get('barOffsetX', 0)) || 0,
        campfireLitAt: validFire ? rawLitAt : 0,
        campfireEndsAt: validFire ? rawEndsAt : 0
      }

      const persist = (key, val) => {
        state[key] = val
        try { ctx.storage.set(key, val) } catch {}
      }

      let activityBridge = null
      const connect = () => createHermesActivityBridge({
        host,
        ctx,
        onChange: () => stage?.wake?.()
      })

      const destroyStage = () => {
        if (activityBridge) {
          activityBridge.dispose()
          activityBridge = null
        }
        if (stage) {
          stage.destroy()
          stage = null
        }
      }

      const sync = () => {
        pendingRaf = 0
        if (disposed) return
        const active = isThemeActive(root.dataset.hermesTheme ?? '')
        if (active && !stage) {
          if (!document.body) {
            scheduleSync()
            return
          }
          const bridge = connect()
          try {
            stage = createLivingStage({
              themeConfig,
              assets,
              host,
              activityBridge: bridge,
              initialState: state,
              ctxFiles: ctx.files,
              i18n,
              onPersist: persist
            })
            activityBridge = bridge
          } catch (err) {
            bridge.dispose()
            throw err
          }
        } else if (!active && stage) {
          destroyStage()
        } else if (stage) {
          stage.refresh()
        }
      }

      const scheduleSync = () => {
        if (disposed || pendingRaf) return
        pendingRaf = requestAnimationFrame(sync)
      }

      const apiHandle = {
        get activityBridge() { return activityBridge },
        i18n,
        getStage: () => stage,
        setSeasonMode: mode => {
          const v = SEASON_MODES.includes(mode) ? mode : 'summer'
          persist('seasonMode', v)
          stage?.setSeasonMode(v)
        },
        setSkyMode: mode => {
          const v = SKY_MODES.includes(mode) ? mode : 'auto'
          persist('skyMode', v)
          stage?.setSkyMode(v)
        },
        setVeilStyle: style => {
          const v = VEIL_STYLES.includes(style) ? style : 'auto'
          persist('veilStyle', v)
          stage?.setVeilStyle(v)
        },
        setAnimate: on => {
          persist('animate', Boolean(on))
          stage?.setAnimate(Boolean(on))
        },
        toggleCampfire: () => stage?.toggleCampfire?.(),
        lightCampfire: () => stage?.lightCampfire?.(),
        extinguishCampfire: () => stage?.extinguishCampfire?.(),
        openPanel: () => stage?.openPanel?.(),
        closePanel: () => stage?.closePanel?.(),
        togglePanel: () => stage?.togglePanel?.(),
        setLanguage: mode => i18n.setMode(mode),
        fastForward: sec => stage?.fastForward?.(sec),
        inspectState: () => stage?.inspectState?.() || null
      }
      sdk.preview?.(apiHandle)

      // 1. Register theme FIRST so ThemeProvider resolves persisted selection immediately
      themeDisposer = ctx.register({ id: NAME, area: THEMES_AREA, data: themePayload })

      const kw = themeConfig.keywords || [NAME, 'biscuit', 'diorama']

      registerPaletteCommands = () => {
        for (const off of paletteDisposers) {
          try { if (typeof off === 'function') off() } catch {}
        }
        paletteDisposers = []
        if (disposed) return

        const add = (id, data) => {
          const off = ctx.register({ id, area: PALETTE_AREA, data })
          if (typeof off === 'function') paletteDisposers.push(off)
        }

        add('panel', {
          id: `${NAME}.panel`,
          label: `${themeConfig.label}: ${i18n.t('cmd.panel')}`,
          keywords: [...kw, 'controls', 'menu', 'settings', 'mug', 'coffee'],
          run: () => stage?.togglePanel?.()
        })

        add('campfire', {
          id: `${NAME}.campfire`,
          label: `${themeConfig.label}: ${i18n.t('cmd.campfire')}`,
          keywords: [...kw, 'fire', 'kettle', 'steam', 'fogueira', 'chaleira'],
          detail: () => {
            const st = stage?.inspectState?.()
            if (st?.campfireLit && st.campfireRemainingMs > 0) {
              return i18n.t('cmd.stateLit', { left: formatCountdown(st.campfireRemainingMs) })
            }
            return i18n.t('cmd.stateUnlit')
          },
          detailVariant: 'state',
          run: () => stage?.toggleCampfire?.()
        })

        add('season', {
          id: `${NAME}.season`,
          label: `${themeConfig.label}: ${i18n.t('cmd.seasonMode')}`,
          keywords: [...kw, 'spring', 'summer', 'autumn', 'winter', 'estacao'],
          detail: () => i18n.t(`cmd.season${state.seasonMode[0].toUpperCase()}${state.seasonMode.slice(1)}`),
          detailVariant: 'state',
          run: () => {
            const next = SEASON_MODES[(SEASON_MODES.indexOf(state.seasonMode) + 1) % SEASON_MODES.length]
            apiHandle.setSeasonMode(next)
          }
        })

        add('sky', {
          id: `${NAME}.sky`,
          label: `${themeConfig.label}: ${i18n.t('cmd.skyMode')}`,
          keywords: [...kw, 'day', 'sunset', 'night', 'clock', 'dia', 'noite'],
          detail: () => i18n.t(`cmd.sky${state.skyMode[0].toUpperCase()}${state.skyMode.slice(1)}`),
          detailVariant: 'state',
          run: () => {
            const next = SKY_MODES[(SKY_MODES.indexOf(state.skyMode) + 1) % SKY_MODES.length]
            apiHandle.setSkyMode(next)
          }
        })

        add('veil', {
          id: `${NAME}.veil`,
          label: `${themeConfig.label}: ${i18n.t('cmd.veilStyle')}`,
          keywords: [...kw, 'contrast', 'readability', 'veu'],
          detail: () => i18n.t(`cmd.veil${state.veilStyle[0].toUpperCase()}${state.veilStyle.slice(1)}`),
          detailVariant: 'state',
          run: () => {
            const next = VEIL_STYLES[(VEIL_STYLES.indexOf(state.veilStyle) + 1) % VEIL_STYLES.length]
            apiHandle.setVeilStyle(next)
          }
        })

        add('animate', {
          id: `${NAME}.animate`,
          label: `${themeConfig.label}: ${i18n.t('cmd.animate')}`,
          keywords: [...kw, 'pause', 'play', 'motion'],
          detail: () => (state.animate ? i18n.t('cmd.stateOn') : i18n.t('cmd.stateOff')),
          detailVariant: 'state',
          run: () => apiHandle.setAnimate(!state.animate)
        })

        add('language', {
          id: `${NAME}.language`,
          label: `${themeConfig.label}: ${i18n.t('cmd.language')}`,
          keywords: [...kw, 'idioma', 'locale', 'i18n'],
          detail: () => i18n.getModeLabel(),
          detailVariant: 'state',
          run: () => i18n.cycleLanguage()
        })
      }

      registerPaletteCommands()

      // 2. Attach documentElement theme/class observer AFTER registration (strictly subtree: false!)
      observer = new MutationObserver(scheduleSync)
      observer.observe(root, { attributes: true, attributeFilter: ['data-hermes-theme', 'class'] })

      // 3. Immediate sync + one-shot microtask + rAF reconciliation
      sync()
      queueMicrotask(() => { if (!disposed) sync() })
      postRegisterRaf = requestAnimationFrame(() => {
        postRegisterRaf = 0
        if (!disposed) sync()
      })

      ctx.onDispose(() => {
        disposed = true
        observer?.disconnect()
        observer = null
        if (pendingRaf) { cancelAnimationFrame(pendingRaf); pendingRaf = 0 }
        if (postRegisterRaf) { cancelAnimationFrame(postRegisterRaf); postRegisterRaf = 0 }
        for (const off of paletteDisposers) {
          try { if (typeof off === 'function') off() } catch {}
        }
        paletteDisposers = []
        try { if (typeof themeDisposer === 'function') themeDisposer() } catch {}
        themeDisposer = null
        i18n.dispose()
        destroyStage()
      })
    }
  }
}
