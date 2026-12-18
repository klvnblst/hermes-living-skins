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

  const ev = fn => page.evaluate(fn)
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
      progression: { version: 2, starterId: 'pikachu', teamLimit: 4, sandboxUnlockAll: true },
      seasonMode: 'winter'
    }
    window.events = {}
    window.stopFns = []
    window.stat = { bg: 0, fg: 0, veil: 0 }
    window.sid = 'A'
    window.host = {
      state: {
        focusedSessionId: { get: () => sid },
        focusedSessionProfile: { get: () => 'default' }
      }
    }
    window.ctx = {
      // Simulate clean Catalog install with ZERO pre-copied files in plugin-files/data!
      files: { dataFolder: 'data', readDataUrl: async () => ({ ok: false }) },
      storage: { get: (k, d) => o[k] ?? d, set: (k, v) => (o[k] = structuredClone(v)) },
      onEvent: (k, v) => {
        events[k] = v
        return () => delete events[k]
      },
      register: x => {
        if (x.area === 'themes') {
          const style = document.createElement('style')
          style.textContent = x.data.customCSS
          document.head.append(style)
        }
        return () => {}
      },
      onDispose: f => stopFns.push(f)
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

  await ev(() => stopFns.forEach(f => f()))
  assert.equal(await ev(() => document.querySelectorAll('canvas').length), 0)
  assert.deepEqual(errors, [])
  console.log('Desktop OK (Catalog-portable, zero DOM mutation, zero errors)')
} finally {
  await browser.close()
}
