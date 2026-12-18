import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const home = process.env.HERMES_HOME || path.join(process.env.LOCALAPPDATA || '', 'hermes')
const { chromium } = createRequire(path.resolve(home, 'hermes-agent/apps/desktop/package.json'))('@playwright/test')
const read = file => fs.readFileSync(file, 'utf8')
const file = read(process.argv[2] || 'dist/kanto-companions/desktop/plugin.js')

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--disable-background-networking']
})

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 160))
  })
  await page.route('**/*', r => r.abort())

  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = ms => page.waitForTimeout(ms)

  await page.setContent(`
    <html data-shell="portal" class="dark">
      <body style="margin:0">
        <div data-session-anchor="workspace" data-chat-surface data-chat-landing="true" id="surface" style="height:100vh;width:100%;position:relative">
          <div data-slot="aui_thread-viewport">
            <div data-slot="aui_thread-content" id="thread"><div class="grid flex-1"></div></div>
          </div>
          <div data-slot="composer-dock" data-redesigned-composer id="dock" style="position:absolute;left:50%;bottom:20px;translate:-50% 0;width:680px">
            <div data-slot="composer-surface" style="height:90px"></div>
          </div>
        </div>
      </body>
    </html>
  `)
  await page.addStyleTag({ content: 'html{font-size:16px;--ui-bg-chrome:#121212}' })

  await ev(() => {
    window.o = {
      activeCompanions: ['pikachu', 'bulbasaur', 'jigglypuff', 'mimikyu'],
      progression: { version: 2, starterId: 'pikachu', teamLimit: 4, sandboxUnlockAll: true, xp: 420 },
      seasonMode: 'winter',
      skyMode: 'night',
      language: 'pt-br'
    }
    window.events = {}
    window.stopFns = []
    window.registeredThemes = new Map()
    window.registeredPalette = new Map()
    window.lifecycleOrder = []
    window.observerTracker = { live: 0, created: 0, disconnected: 0 }
    window.listenerTracker = { added: 0, removed: 0 }
    window.stat = { bg: 0, fg: 0, veil: 0 }
    window.sid = 'A'

    const OrigMO = window.MutationObserver
    window.MutationObserver = class TrackedMutationObserver extends OrigMO {
      constructor(cb) {
        super(cb)
        this._trackedObserving = false
        window.observerTracker.created++
      }
      observe(...args) {
        if (!this._trackedObserving) {
          this._trackedObserving = true
          window.observerTracker.live++
        }
        return super.observe(...args)
      }
      disconnect() {
        if (this._trackedObserving) {
          this._trackedObserving = false
          window.observerTracker.live--
          window.observerTracker.disconnected++
        }
        return super.disconnect()
      }
    }

    const origAdd = window.addEventListener.bind(window)
    const origRemove = window.removeEventListener.bind(window)
    window.addEventListener = function (...args) {
      window.listenerTracker.added++
      return origAdd(...args)
    }
    window.removeEventListener = function (...args) {
      window.listenerTracker.removed++
      return origRemove(...args)
    }

    const origPrepend = Element.prototype.prepend
    Element.prototype.prepend = function (...nodes) {
      if (this === document.body && nodes.some(n => n?.dataset?.livingSkinStage)) {
        window.lifecycleOrder.push('stage_mounted')
      }
      return origPrepend.apply(this, nodes)
    }

    window.host = {
      state: {
        focusedSessionId: { get: () => sid },
        focusedSessionProfile: { get: () => 'default' }
      }
    }
    window.ctx = {
      // Simulate clean Catalog install with ZERO pre-copied files in plugin-files/data!
      files: { dataFolder: 'data', readDataUrl: async () => ({ ok: false }) },
      storage: { get: (k, d) => (k in o ? structuredClone(o[k]) : d), set: (k, v) => (o[k] = structuredClone(v)) },
      onEvent: (k, v) => {
        events[k] = v
        return () => delete events[k]
      },
      register: x => {
        if (x.area === 'themes') {
          window.lifecycleOrder.push(`theme_registered:${x.id}`)
          window.registeredThemes.set(x.id, x.data)
          let style = document.getElementById('test-theme-css')
          if (!style) {
            style = document.createElement('style')
            style.id = 'test-theme-css'
            document.head.append(style)
          }
          style.textContent = x.data.customCSS
          return () => {
            window.registeredThemes.delete(x.id)
          }
        }
        if (x.area === 'palette') {
          window.registeredPalette.set(x.id, x.data)
          return () => {
            window.registeredPalette.delete(x.id)
          }
        }
        return () => {}
      },
      onDispose: f => stopFns.push(f)
    }
    window.unloadPlugin = () => {
      const fns = stopFns.splice(0)
      for (const f of fns) f()
    }
    const proto = CanvasRenderingContext2D.prototype
    for (const key of ['clearRect', 'createLinearGradient']) {
      const original = proto[key]
      proto[key] = function (...args) {
        if (this.canvas.dataset.livingSkinFront && key === 'clearRect') stat.fg++
        if (this.canvas.parentElement?.dataset.livingSkinStage) {
          if (key === 'clearRect') stat.bg++
          else if (args[3] === innerHeight) stat.veil++
        }
        return original.apply(this, args)
      }
    }
  })

  const injected = file
    .replace(/^import .*plugin-sdk.*$/m, `const host=window.host,PALETTE_AREA='palette',THEMES_AREA='themes'`)
    .replace('export default createLivingSkinPlugin', 'window.plug=createLivingSkinPlugin')
    .replace('const apiHandle = {', 'const apiHandle = window.api = {')

  await page.addScriptTag({ type: 'module', content: injected })
  await page.waitForFunction(() => window.plug != null)

  // 0a. Cold startup with fallback theme + delayed ThemeProvider reconciliation (TEST 03 & TEST 10)
  await ev(() => {
    document.documentElement.dataset.hermesTheme = 'portal'
    window.lifecycleOrder = []
    plug.register(ctx)
  })
  await wait(80)
  assert.equal(await ev(() => window.registeredThemes.has(plug.id)), true, 'theme must register immediately on load')
  assert.equal(await ev(() => document.querySelectorAll('[data-living-skin-stage]').length), 0, 'must not mount stage while fallback theme is painted')
  assert.equal(await ev(() => Object.keys(events).length), 0, 'zero gateway listeners while inactive')
  assert.equal(await ev(() => document.documentElement.dataset.hermesTheme), 'portal', 'must never forcibly override active theme')

  // Simulate ThemeProvider resolving persisted selection asynchronously after $registryVersion bumps
  await wait(220)
  await ev(() => {
    document.documentElement.dataset.hermesTheme = plug.id
  })
  await wait(160)
  assert.equal(await ev(() => document.querySelectorAll('[data-living-skin-stage]').length), 1, 'delayed theme commit must mount stage automatically')
  assert.deepEqual(
    await ev(() => window.lifecycleOrder),
    ['theme_registered:kanto-companions', 'stage_mounted'],
    'THEMES_AREA registration must strictly precede stage mounting'
  )

  // 0b. Different theme selected: plugin must respect user preference & remain inert (TEST 07)
  await ev(() => {
    window.unloadPlugin()
    document.documentElement.dataset.hermesTheme = 'everforest'
    window.lifecycleOrder = []
    plug.register(ctx)
  })
  await wait(180)
  assert.equal(await ev(() => document.documentElement.dataset.hermesTheme), 'everforest', 'must not override another selected theme')
  assert.equal(await ev(() => document.querySelectorAll('[data-living-skin-stage]').length), 0)
  assert.equal(await ev(() => Object.keys(events).length), 0)

  // 0c. Accent variant cold startup & live switching (TEST 12)
  await ev(() => {
    window.unloadPlugin()
    document.documentElement.dataset.hermesTheme = `${plug.id}-accent-ff8800`
    window.lifecycleOrder = []
    plug.register(ctx)
  })
  await wait(160)
  assert.equal(await ev(() => document.querySelectorAll('[data-living-skin-stage]').length), 1, 'accent variant must activate on startup')
  assert.deepEqual(
    await ev(() => window.lifecycleOrder),
    ['theme_registered:kanto-companions', 'stage_mounted'],
    'even when theme is already active on boot, THEMES_AREA must register BEFORE stage mounts'
  )
  await ev(() => {
    document.documentElement.dataset.hermesTheme = `${plug.id}-accent-22aaee`
  })
  await wait(80)
  assert.equal(await ev(() => document.querySelectorAll('[data-living-skin-stage]').length), 1, 'switching accent variants must keep a single stage')

  // 0d. Plugin reload while active & repeated reloads leak check (TEST 05, TEST 09, TEST 11)
  await ev(() => {
    document.documentElement.dataset.hermesTheme = plug.id
  })
  await wait(120)
  for (let i = 0; i < 5; i++) {
    await ev(cycle => {
      window.unloadPlugin()
      // Alternate between batched reload (attribute stays kanto-companions) and flushed reload (flips via portal)
      if (cycle % 2 === 1) document.documentElement.dataset.hermesTheme = 'portal'
      window.lifecycleOrder = []
      plug.register(ctx)
      if (cycle % 2 === 1) {
        queueMicrotask(() => {
          document.documentElement.dataset.hermesTheme = plug.id
        })
      }
    }, i)
    await wait(100)
    assert.equal(await ev(() => document.querySelectorAll('[data-living-skin-stage]').length), 1, `reload #${i + 1} must have exactly 1 stage`)
    assert.equal(await ev(() => document.querySelectorAll('canvas').length), 2, `reload #${i + 1} must have exactly 2 canvases (bg + front)`)
    assert.deepEqual(
      await ev(() => window.lifecycleOrder),
      ['theme_registered:kanto-companions', 'stage_mounted'],
      `reload #${i + 1} must register theme before mounting stage`
    )
  }
  assert.deepEqual(
    await ev(() => [api.progression.getSnapshot().xp, o.seasonMode, o.skyMode, o.language, api.getActiveCompanions().length]),
    [420, 'winter', 'night', 'pt-br', 4],
    'repeated reloads must preserve XP, season, sky, language, and active companions'
  )

  // 0e. Disabled / disposed teardown must not resurrect stage on later theme change (TEST 08)
  await ev(() => {
    window.unloadPlugin()
  })
  await wait(80)
  assert.equal(await ev(() => window.observerTracker.live), 0, 'all MutationObservers must disconnect on dispose')
  assert.equal(await ev(() => window.listenerTracker.added - window.listenerTracker.removed), 0, 'all window listeners must be removed on dispose')
  assert.equal(await ev(() => window.registeredThemes.size), 0, 'theme must unregister on dispose')
  assert.equal(await ev(() => window.registeredPalette.size), 0, 'palette commands must unregister on dispose')
  await ev(() => {
    document.documentElement.dataset.hermesTheme = 'other'
    document.documentElement.dataset.hermesTheme = plug.id
  })
  await wait(80)
  assert.equal(await ev(() => document.querySelectorAll('[data-living-skin-stage]').length), 0, 'disposed plugin must never resurrect stage')

  // Fresh active mount for full interactive & performance verification
  await ev(() => {
    document.documentElement.dataset.hermesTheme = plug.id
    plug.register(ctx)
  })
  await wait(820)

  // 1. Read-only empty tab detection (ZERO DOM mutations on Hermes core markup!)
  assert.equal(await ev(() => document.querySelectorAll('[data-living-skin-stage]').length), 1)
  assert.equal(await ev(() => surface.hasAttribute('data-living-empty')), false, 'must not mutate core DOM attributes')
  assert.equal(await ev(() => stat.veil), 0, 'empty landing must have zero readability veil')

  // Active conversation enables readability veil; clearing back to empty drops it cleanly
  await ev(() => {
    surface.dataset.chatLanding = 'false'
    thread.innerHTML = '<div data-slot="aui_user-message-root" data-message-id="1"></div>'
    stat.veil = 0
  })
  await wait(520)
  assert((await ev(() => stat.veil)) > 0, 'active chat should paint readability veil')

  await ev(() => {
    thread.innerHTML = '<div class="grid flex-1"></div>'
    stat.veil = 0
  })
  await wait(240)
  assert.equal(await ev(() => stat.veil), 0, 'returning to empty tab should drop readability veil')

  // 2. Team limit enforcement
  await ev(() => {
    api.openPicker()
    document.querySelector('[data-limit-val="0"]').click()
    api.setActiveCompanions(api.progression.getUnlockedIds())
    document.querySelector('[data-limit-val="4"]').click()
    api.closePicker()
  })
  assert.deepEqual(await ev(() => [api.getActiveCompanions().length, o.activeCompanions.length, api.progression.getTeamLimit()]), [4, 4, 4])

  // 3. Session / profile isolation & XP
  const xp = () => ev(() => api.progression.getSnapshot().xp)
  const base = await xp()
  await ev(() => {
    events['approval.request']({ session_id: 'B' })
    events['subagent.complete']({ session_id: 'B' })
  })
  assert.deepEqual(await ev(() => [api.activityBridge.snapshot.pendingApproval, api.progression.getSnapshot().xp]), [false, base])
  await ev(() => {
    events['approval.request']({ session_id: 'A' })
    events['approval.settled']({ session_id: 'B' })
  })
  assert(await ev(() => api.activityBridge.snapshot.pendingApproval))
  await ev(() => {
    events['approval.settled']({ session_id: 'A' })
    events['tool.complete']({ session_id: 'A', replayed: true })
    events['tool.complete']({ session_id: 'A', profile: 'other' })
    events['tool.complete']({ session_id: 'A' })
    sid = null
    events['tool.complete']({ session_id: 'B' })
    sid = 'A'
  })
  assert.equal(await xp(), base + 10)

  // 4. Full suspension when switching away to another theme (0 listeners, 0 canvases)
  await ev(() => (document.documentElement.dataset.hermesTheme = 'other'))
  await wait(150)
  assert.equal(await ev(() => Object.keys(events).length), 0)
  assert.equal(await ev(() => document.querySelectorAll('canvas').length), 0)
  await ev(() => (document.documentElement.dataset.hermesTheme = plug.id))
  await wait(380)
  assert.equal(await ev(() => api.getActiveCompanions().length), 4)
  await ev(() => events['subagent.complete']({ session_id: 'A' }))
  assert.equal(await xp(), base + 35)

  // 5. Performance budgets (Astra optimizations preserved!)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(q => [q.name, q.value]))
  async function sample(label) {
    await wait(380)
    await ev(() => (stat = { fg: 0, bg: 0, veil: 0 }))
    const a = await metrics()
    await wait(1600)
    const b = await metrics()
    const dt = b.Timestamp - a.Timestamp
    const { fg, bg } = await ev(() => stat)
    const v = {
      fg: Math.round(fg / dt),
      bg: Math.round(bg / dt),
      task: Math.round(((b.TaskDuration - a.TaskDuration) * 1000) / dt),
      script: Math.round(((b.ScriptDuration - a.ScriptDuration) * 1000) / dt)
    }
    console.log(label, v)
    return v
  }
  const idle = await sample('idle')
  await ev(() => api.activityBridge.setSimulatedMode('thinking'))
  const active = await sample('active')
  await ev(() => api.getStage().setAnimate(false))
  const paused = await sample('paused')
  await ev(() => {
    api.activityBridge.setSimulatedMode(null)
    api.getStage().setAnimate(true)
  })
  const again = await sample('idle2')
  assert(idle.bg > 0 && idle.bg <= 25 && again.bg <= 25 && idle.fg <= 61 && active.fg <= 61 && active.bg <= 61 && !paused.fg && !paused.bg)

  // 6. No dev global leaked in production build + self-contained assets work with empty ctx.files!
  assert.equal(await ev(() => typeof window.__HERMES_LIVING_SKIN__), 'undefined')
  assert(file.includes('"seasonalBackgrounds":') && file.includes('"extraSprites":'), 'catalog build must be self-contained')

  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    await page.evaluate(s => api.setSeasonMode(s), season)
    await wait(160)
    await ev(() => {
      for (const sky of ['day', 'sunset', 'night']) api.setSkyMode(sky)
    })
  }

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await wait(180)
  await ev(() => (stat.fg = stat.bg = 0))
  await wait(250)
  assert.deepEqual(await ev(() => [stat.bg, stat.fg]), [0, 0])

  await ev(() => window.unloadPlugin())
  assert.equal(await ev(() => document.querySelectorAll('canvas').length), 0)
  assert.equal(await ev(() => window.observerTracker.live), 0, 'zero leaked MutationObservers at end of run')
  assert.equal(await ev(() => window.listenerTracker.added - window.listenerTracker.removed), 0, 'zero leaked window listeners at end of run')
  assert.deepEqual(errors, [])
  console.log('Desktop OK (Catalog-portable, startup/reload/lifecycle verified, zero DOM mutation, zero leaks, zero errors)')
} finally {
  await browser.close()
}
