/* ── Hermes Living Skins — Reusable Hermes Desktop Plugin Runtime ────────── */

import { createHermesActivityBridge } from './hermes-events.js'
import { createI18nManager } from './i18n.js'
import { createProgressionManager } from './progression.js'
import { SEASON_MODES } from './seasons.js'
import { createLivingStage } from './stage.js'
import { SKY_MODES } from './time-cycle.js'

const VEIL_STYLES = ['black', 'theme', 'subtle']

export function buildThemeCSS(themeName, extraCSS = '') {
  const T = `:root:is([data-hermes-theme="${themeName}"], [data-hermes-theme^="${themeName}-accent-"])`
  const COMPOSER = '[data-slot="composer-surface"]'

  return `
${T} {
  --living-rule: color-mix(in srgb, var(--theme-foreground) 14%, transparent);
  --living-veil: 78%;
  --living-rail: 52%;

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
  --living-veil: 84%;
  --living-rail: 68%;
}

${T} [data-slot="global-nav"] {
  background-color: color-mix(in srgb, var(--ui-bg-chrome) var(--living-rail), transparent);
}

${T} [data-slot="sidebar"] {
  background-color: color-mix(in srgb, var(--ui-bg-chrome) var(--living-veil), transparent) !important;
}

${T} ${COMPOSER} {
  --composer-fill: color-mix(in srgb, var(--ui-bg-editor) 84%, transparent) !important;
  -webkit-backdrop-filter: blur(14px) saturate(1.16);
  backdrop-filter: blur(14px) saturate(1.16);
  border-color: color-mix(in srgb, var(--theme-midground) 36%, var(--living-rule)) !important;
}
${extraCSS}
`
}

export function createLivingSkinPlugin({ themeConfig, assets, sdk }) {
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
      const allCompanionIds = (themeConfig.companions || []).map(c => c.id)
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

      const progression = createProgressionManager({
        storage: ctx.storage,
        companionDefs: themeConfig.companions || [],
        getActiveCompanionIds: () => (stage?.getActiveCompanions ? stage.getActiveCompanions() : state.activeCompanions),
        onUnlock: event => {
          stage?.showUnlockBanner?.(event)
          stage?.syncProgressionUi?.()
        },
        onChange: ({ teamLimit }) => {
          if (stage && teamLimit && stage.getActiveCompanions().length > teamLimit) {
            stage.setActiveCompanions(stage.getActiveCompanions().slice(0, teamLimit))
          }
          stage?.syncProgressionUi?.()
        }
      })

      const normalizeTeam = ids => [...new Set(ids ?? [])]
        .filter(id => allCompanionIds.includes(id) && progression.isUnlocked(id))
        .slice(0, progression.getTeamLimit() || allCompanionIds.length)
      const savedActive = ctx.storage.get('activeCompanions', null)
      const defaultActive = progression.hasChosenStarter() ? progression.getUnlockedIds().slice(0, progression.getTeamLimit() || 4) : []
      const state = {
        animate: ctx.storage.get('animate', true) !== false,
        companions: ctx.storage.get('companions', true) !== false,
        activeCompanions: Array.isArray(savedActive)
          ? normalizeTeam(savedActive)
          : defaultActive,
        skyMode: ctx.storage.get('skyMode', 'auto') || 'auto',
        seasonMode: ctx.storage.get('seasonMode', 'summer') || 'summer',
        veilStyle: ctx.storage.get('veilStyle', 'black') || 'black',
        composerPerch: ctx.storage.get('composerPerch', true) !== false
      }

      const persistActiveCompanions = ids => {
        state.activeCompanions = normalizeTeam(ids)
        ctx.storage.set('activeCompanions', state.activeCompanions)
      }

      if (Array.isArray(savedActive) && state.activeCompanions.length !== savedActive.length) {
        persistActiveCompanions(state.activeCompanions)
      }

      let activityBridge = null
      const connect = () => createHermesActivityBridge({
        host,
        ctx,
        onChange: () => {
          stage?.wake?.()
        },
        onProgressEvent: (kind, payload) => {
          if (kind === 'task') progression.recordTaskCompleted()
          else if (kind === 'tool') progression.recordToolCompleted()
          else if (kind === 'subagent') progression.recordSubagentCompleted()
          else if (kind === 'usage') progression.recordUsageSnapshot(payload?.sessionId, payload?.usage)
        }
      })

      const destroyStage = () => {
        if (activityBridge) {
          activityBridge.dispose()
          activityBridge = null
        }
        progression.resetUsageBaseline()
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
              activityBridge: bridge,
              initialState: state,
              onActiveCompanionsChange: persistActiveCompanions,
              onSeasonModeChange: mode => {
                state.seasonMode = mode
                ctx.storage.set('seasonMode', mode)
              },
              onSkyModeChange: mode => {
                state.skyMode = mode
                ctx.storage.set('skyMode', mode)
              },
              progression,
              ctxFiles: ctx.files,
              i18n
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
        progression,
        i18n,
        getStage: () => stage,
        setLanguage: mode => i18n.setMode(mode),
        setSkyMode: mode => {
          state.skyMode = mode
          ctx.storage.set('skyMode', mode)
          stage?.setSkyMode(mode)
        },
        setSeasonMode: mode => {
          const valid = SEASON_MODES.includes(mode) ? mode : 'summer'
          state.seasonMode = valid
          ctx.storage.set('seasonMode', valid)
          stage?.setSeasonMode(valid)
        },
        setVeilStyle: style => {
          state.veilStyle = style
          ctx.storage.set('veilStyle', style)
          stage?.setVeilStyle(style)
        },
        setComposerPerch: on => {
          state.composerPerch = on
          ctx.storage.set('composerPerch', on)
          stage?.setComposerPerch(on)
        },
        throwBerry: () => stage?.throwBerry(),
        triggerRally: () => stage?.triggerRally(),
        lightCampfire: () => stage?.lightCampfire(),
        triggerCampfireFlare: () => stage?.triggerCampfireFlare(),
        setCampfireIntensity: v => stage?.setCampfireIntensity(v),
        triggerTrick: (id, kind) => stage?.triggerCompanionTrick(id, kind),
        setActiveCompanions: ids => {
          persistActiveCompanions(ids)
          stage?.setActiveCompanions?.(state.activeCompanions)
        },
        toggleCompanion: (id, forceOn) => {
          if (stage?.toggleCompanion) {
            return stage.toggleCompanion(id, forceOn)
          }
          const set = new Set(state.activeCompanions)
          const next = forceOn !== undefined ? Boolean(forceOn) : !set.has(id)
          if (next) set.add(id)
          else set.delete(id)
          persistActiveCompanions([...set])
          return next
        },
        getActiveCompanions: () => (stage?.getActiveCompanions ? stage.getActiveCompanions() : [...state.activeCompanions]),
        togglePicker: () => stage?.togglePicker?.(),
        openPicker: () => stage?.openPicker?.(),
        closePicker: () => stage?.closePicker?.(),
        openStarterModal: () => stage?.openStarterModal?.(),
        chooseStarter: (id, silent = false) => {
          const chosen = progression.chooseStarter(id, silent)
          stage?.closeStarterModal?.()
          apiHandle.setActiveCompanions([chosen])
          return chosen
        },
        setTeamLimit: n => {
          progression.setTeamLimit(n)
        },
        setSandboxUnlockAll: on => {
          const next = progression.setSandboxUnlockAll(on)
          if (next) {
            stage?.closeStarterModal?.()
          } else {
            const validNow = apiHandle.getActiveCompanions().filter(id => progression.isUnlocked(id))
            apiHandle.setActiveCompanions(validNow)
          }
          stage?.syncProgressionUi?.()
          return next
        },
        grantXp: pts => progression.grantBonusXp(pts),
        resetProgress: () => {
          progression.resetProgress()
          apiHandle.setActiveCompanions([])
          stage?.closePicker?.()
          stage?.openStarterModal?.()
        },
        fastForward: s => stage?.fastForward?.(s)
      }
      sdk.preview?.(apiHandle)

      // 1. Register theme in Hermes THEMES_AREA FIRST so ThemeProvider can immediately
      // resolve a persisted selection via $registryVersion before any DOM sync runs.
      themeDisposer = ctx.register({ id: NAME, area: THEMES_AREA, data: themePayload })

      const kw = themeConfig.keywords || [NAME, 'living', 'theme', 'animation']
      const elementIcons = {
        electric: '⚡',
        grass: '🌱',
        water: '💧',
        fire: '🔥',
        normal: '🦊',
        transform: '🟣',
        fairy: '🎤',
        ghost: '👻',
        snorlax: '😴'
      }

      const skyLabel = mode => {
        if (mode === 'auto') return i18n.t('cmd.skyAuto')
        if (mode === 'theme') return i18n.t('cmd.skyTheme')
        if (mode === 'day') return i18n.t('cmd.skyDay')
        if (mode === 'sunset') return i18n.t('cmd.skySunset')
        if (mode === 'night') return i18n.t('cmd.skyNight')
        return mode
      }

      const seasonLabel = mode => {
        if (mode === 'auto') return i18n.t('cmd.seasonAuto')
        if (mode === 'spring') return i18n.t('cmd.seasonSpring')
        if (mode === 'summer') return i18n.t('cmd.seasonSummer')
        if (mode === 'autumn') return i18n.t('cmd.seasonAutumn')
        if (mode === 'winter') return i18n.t('cmd.seasonWinter')
        return mode
      }

      const veilLabel = style => {
        if (style === 'black') return i18n.t('cmd.veilBlack')
        if (style === 'theme') return i18n.t('cmd.veilTheme')
        if (style === 'subtle') return i18n.t('cmd.veilSubtle')
        return style
      }

      registerPaletteCommands = () => {
        for (const dispose of paletteDisposers) {
          try {
            if (typeof dispose === 'function') dispose()
          } catch {
            // ignore
          }
        }
        paletteDisposers = []
        if (disposed) return

        const addCmd = def => {
          const d = ctx.register({ area: PALETTE_AREA, ...def })
          if (typeof d === 'function') paletteDisposers.push(d)
        }

        addCmd({
          id: 'companionPicker',
          data: {
            id: `${NAME}.companionPicker`,
            label: `${themeConfig.label}: ${i18n.t('cmd.picker')}`,
            keywords: [...kw, 'select', 'picker', 'seletor', 'escolher', 'equipe', 'team', 'pokeball', 'pokedex', 'xp'],
            detail: () => {
              const snap = progression.getSnapshot()
              const lim = snap.teamLimit > 0 ? `${snap.teamLimit}` : '∞'
              return i18n.t('cmd.pickerDetail', { level: snap.level, active: state.activeCompanions.length, limit: lim })
            },
            detailVariant: 'state',
            run: () => stage?.togglePicker?.()
          }
        })

        addCmd({
          id: 'sandboxUnlockAll',
          data: {
            id: `${NAME}.sandboxUnlockAll`,
            label: `${themeConfig.label}: ${i18n.t('cmd.sandbox')}`,
            keywords: [...kw, 'sandbox', 'free', 'livre', 'unlock', 'desbloquear', 'todos', 'all', 'pokedex'],
            detail: () => (progression.isSandboxUnlockAll() ? i18n.t('cmd.stateOn') : i18n.t('cmd.stateOff')),
            detailVariant: 'state',
            run: () => apiHandle.setSandboxUnlockAll(!progression.isSandboxUnlockAll())
          }
        })

        addCmd({
          id: 'language',
          data: {
            id: `${NAME}.language`,
            label: `${themeConfig.label}: ${i18n.t('cmd.language')}`,
            keywords: [...kw, 'language', 'idioma', 'locale', 'english', 'portugues', 'pt', 'en', 'es', 'ja', 'i18n'],
            detail: () => i18n.getModeLabel(),
            detailVariant: 'state',
            run: () => i18n.cycleAllLanguages()
          }
        })

        addCmd({
          id: 'teamLimit',
          data: {
            id: `${NAME}.teamLimit`,
            label: `${themeConfig.label}: ${i18n.t('cmd.teamLimit')}`,
            keywords: [...kw, 'limit', 'limite', 'team', 'time', '4', '6', 'ilimitado', 'unlimited', 'safari'],
            detail: () => {
              const lim = progression.getTeamLimit()
              return lim === 0 ? i18n.t('cmd.stateUnlimited') : `${lim}/${lim}`
            },
            detailVariant: 'state',
            run: () => {
              const order = [4, 6, 0]
              const idx = order.indexOf(progression.getTeamLimit())
              apiHandle.setTeamLimit(order[(idx + 1) % order.length])
            }
          }
        })

        addCmd({
          id: 'resetProgress',
          data: {
            id: `${NAME}.resetProgress`,
            label: `${themeConfig.label}: ${i18n.t('cmd.resetProgress')}`,
            keywords: [...kw, 'reset', 'starter', 'inicial', 'xp', 'pokedex', 'zerar'],
            run: () => apiHandle.resetProgress()
          }
        })

        for (const def of themeConfig.companions || []) {
          const icon = elementIcons[def.element] || '✨'
          addCmd({
            id: `toggle_${def.id}`,
            data: {
              id: `${NAME}.toggle.${def.id}`,
              label: `${themeConfig.label}: ${def.name} ${icon}`,
              keywords: [...kw, def.id, def.name.toLowerCase(), 'toggle', 'active', 'ativo', 'box', 'seletor'],
              detail: () => {
                if (!progression.isUnlocked(def.id)) {
                  const req = progression.getUnlockRequirement(def.id)
                  return i18n.t('cmd.stateLocked', { level: req.level })
                }
                return state.activeCompanions.includes(def.id) ? i18n.t('cmd.stateActive') : i18n.t('cmd.stateBox')
              },
              detailVariant: 'state',
              run: () => apiHandle.toggleCompanion(def.id)
            }
          })
        }

        addCmd({
          id: 'allCompanionsOn',
          data: {
            id: `${NAME}.allCompanionsOn`,
            label: `${themeConfig.label}: ${i18n.t('cmd.fillTeam')}`,
            keywords: [...kw, 'all', 'todos', 'fill', 'equipe', 'team'],
            run: () => apiHandle.setActiveCompanions(progression.getUnlockedIds())
          }
        })

        addCmd({
          id: 'animate',
          data: {
            id: `${NAME}.animate`,
            label: `${themeConfig.label}: ${i18n.t('cmd.animate')}`,
            keywords: [...kw, 'animation', 'pause', 'play'],
            detail: () => (state.animate ? i18n.t('cmd.stateOn') : i18n.t('cmd.stateOff')),
            detailVariant: 'state',
            run: () => {
              state.animate = !state.animate
              ctx.storage.set('animate', state.animate)
              stage?.setAnimate(state.animate)
            }
          }
        })

        addCmd({
          id: 'companions',
          data: {
            id: `${NAME}.companions`,
            label: `${themeConfig.label}: ${i18n.t('cmd.companions')}`,
            keywords: [...kw, 'companions', 'mascots', 'sprites'],
            detail: () => (state.companions ? i18n.t('cmd.stateOn') : i18n.t('cmd.stateOff')),
            detailVariant: 'state',
            run: () => {
              state.companions = !state.companions
              ctx.storage.set('companions', state.companions)
              stage?.setCompanions(state.companions)
            }
          }
        })

        addCmd({
          id: 'skyMode',
          data: {
            id: `${NAME}.skyMode`,
            label: `${themeConfig.label}: ${i18n.t('cmd.skyMode')}`,
            keywords: [...kw, 'day', 'night', 'sunset', 'clock', 'sky', 'time', 'dia', 'noite'],
            detail: () => skyLabel(state.skyMode),
            detailVariant: 'state',
            run: () => {
              const idx = SKY_MODES.indexOf(state.skyMode)
              state.skyMode = SKY_MODES[(idx + 1) % SKY_MODES.length]
              ctx.storage.set('skyMode', state.skyMode)
              stage?.setSkyMode(state.skyMode)
            }
          }
        })

        addCmd({
          id: 'seasonMode',
          data: {
            id: `${NAME}.seasonMode`,
            label: `${themeConfig.label}: ${i18n.t('cmd.seasonMode')}`,
            keywords: [...kw, 'season', 'estacao', 'spring', 'primavera', 'sakura', 'cherry', 'summer', 'verao', 'autumn', 'outono', 'winter', 'inverno', 'snow', 'neve'],
            detail: () => seasonLabel(state.seasonMode),
            detailVariant: 'state',
            run: () => {
              const idx = SEASON_MODES.indexOf(state.seasonMode)
              apiHandle.setSeasonMode(SEASON_MODES[(idx + 1) % SEASON_MODES.length])
            }
          }
        })

        addCmd({
          id: 'veilStyle',
          data: {
            id: `${NAME}.veilStyle`,
            label: `${themeConfig.label}: ${i18n.t('cmd.veilStyle')}`,
            keywords: [...kw, 'veil', 'chat', 'gradient', 'black', 'background', 'contrast', 'veu'],
            detail: () => veilLabel(state.veilStyle),
            detailVariant: 'state',
            run: () => {
              const idx = VEIL_STYLES.indexOf(state.veilStyle)
              state.veilStyle = VEIL_STYLES[(idx + 1) % VEIL_STYLES.length]
              ctx.storage.set('veilStyle', state.veilStyle)
              stage?.setVeilStyle(state.veilStyle)
            }
          }
        })

        addCmd({
          id: 'composerPerch',
          data: {
            id: `${NAME}.composerPerch`,
            label: `${themeConfig.label}: ${i18n.t('cmd.composerPerch')}`,
            keywords: [...kw, 'pikachu', 'composer', 'perch', 'bar', 'box'],
            detail: () => (state.composerPerch ? i18n.t('cmd.stateOn') : i18n.t('cmd.stateOff')),
            detailVariant: 'state',
            run: () => {
              state.composerPerch = !state.composerPerch
              ctx.storage.set('composerPerch', state.composerPerch)
              stage?.setComposerPerch(state.composerPerch)
            }
          }
        })

        addCmd({
          id: 'campfire',
          data: {
            id: `${NAME}.campfire`,
            label: `${themeConfig.label}: ${i18n.t('cmd.campfire')}`,
            keywords: [...kw, 'campfire', 'fogueira', 'charmander', 'fire', 'ember'],
            run: () => stage?.lightCampfire()
          }
        })

        addCmd({
          id: 'campfireFlare',
          data: {
            id: `${NAME}.campfireFlare`,
            label: `${themeConfig.label}: ${i18n.t('cmd.campfireFlare')}`,
            keywords: [...kw, 'campfire', 'fogueira', 'flare', 'squirtle', 'water', 'rescue', 'bombeiro'],
            run: () => stage?.triggerCampfireFlare()
          }
        })

        addCmd({
          id: 'throwBerry',
          data: {
            id: `${NAME}.throwBerry`,
            label: `${themeConfig.label}: ${i18n.t('cmd.throwBerry')}`,
            keywords: [...kw, 'berry', 'oran', 'feed', 'treat'],
            run: () => stage?.throwBerry()
          }
        })

        addCmd({
          id: 'rally',
          data: {
            id: `${NAME}.rally`,
            label: `${themeConfig.label}: ${i18n.t('cmd.rally')}`,
            keywords: [...kw, 'pokeball', 'call', 'cheer', 'party', 'chamar'],
            run: () => stage?.triggerRally()
          }
        })
      }

      registerPaletteCommands()

      // 2. Observe theme and dark/light class transitions AFTER theme registration.
      observer = new MutationObserver(scheduleSync)
      observer.observe(root, { attributes: true, attributeFilter: ['data-hermes-theme', 'class'] })

      // 3. Synchronize immediately, then reconcile once after microtask + paint frame so
      // asynchronous ThemeProvider commits (or same-value reload transitions) are never missed.
      sync()
      queueMicrotask(() => {
        if (!disposed) sync()
      })
      postRegisterRaf = requestAnimationFrame(() => {
        postRegisterRaf = 0
        if (!disposed) sync()
      })

      ctx.onDispose(() => {
        disposed = true
        observer?.disconnect()
        observer = null
        if (pendingRaf) {
          cancelAnimationFrame(pendingRaf)
          pendingRaf = 0
        }
        if (postRegisterRaf) {
          cancelAnimationFrame(postRegisterRaf)
          postRegisterRaf = 0
        }
        for (const dispose of paletteDisposers) {
          try {
            if (typeof dispose === 'function') dispose()
          } catch {}
        }
        paletteDisposers = []
        try {
          if (typeof themeDisposer === 'function') themeDisposer()
        } catch {}
        themeDisposer = null
        i18n.dispose()
        progression.dispose()
        destroyStage()
      })
    }
  }
}
