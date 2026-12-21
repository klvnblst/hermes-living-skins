import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const THEME_ID = 'nous-biscuit-camp'
const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..')
const distPluginPath = process.argv[2] || path.join(REPO_ROOT, 'dist', THEME_ID, 'desktop', 'plugin.js')
const catalogMediaDir = path.join(REPO_ROOT, 'screenshots', THEME_ID)
const shotDir = path.join(REPO_ROOT, 'themes', THEME_ID, 'qa-screenshots')
fs.mkdirSync(catalogMediaDir, { recursive: true })
fs.mkdirSync(shotDir, { recursive: true })

const home = process.env.HERMES_HOME || path.join(process.env.LOCALAPPDATA || '', 'hermes')
const { chromium } = createRequire(path.resolve(home, 'hermes-agent/apps/desktop/package.json'))('@playwright/test')
const file = fs.readFileSync(distPluginPath, 'utf8')

// Strict Static Rule 8 & PR #172238 Safety Audit
assert.equal(/subtree\s*:\s*true/.test(file), false, 'Forbidden subtree:true MutationObserver found!')
assert.equal(/window\.__NOUS_BISCUIT_API__/.test(file), false, 'Dev hook leaked into production plugin.js!')
assert.equal(/https?:\/\//.test(file), false, 'External HTTP URL found in offline plugin!')
assert.equal(/\[data-message-id/.test(file), false, 'Forbidden message-id selector found!')
assert.equal(/querySelector(?:All)?\s*\([^)]*data-slot/.test(file), false, 'Forbidden host [data-slot] DOM query found!')
assert.equal(/readComposerLedge|composerResizeObserver/.test(file), false, 'Forbidden host composer observer found!')
console.log('Static audit OK (100% offline, zero host DOM queries/observers, zero message queries, zero subtree observers)')

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--disable-background-networking', '--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-webgl', '--ignore-gpu-blocklist']
})

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => { console.error('PAGEERROR:', e.message); errors.push(e.message) })
  page.on('console', m => {
    if (m.type() === 'error') { console.error('CONSOLE_ERROR:', m.text()); errors.push(m.text().slice(0, 220)) }
  })
  await page.route('**/*', r => r.abort())

  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = ms => page.waitForTimeout(ms)

  // Clean privacy-safe mock Hermes Desktop UI (matches standard Hermes Desktop geometry)
  await page.setContent(`
    <html data-shell="portal" class="dark">
      <head>
        <style>
          html{font-size:16px;--ui-bg-chrome:#0D0E12;--ui-bg-editor:#14161D;--theme-foreground:#F2EFE9;--theme-midground:#E8B85A;font-family:system-ui,-apple-system,sans-serif}
          body{margin:0;width:100vw;height:100vh;overflow:hidden}
          .mock-sidebar{position:fixed;left:0;top:0;bottom:0;width:280px;background:rgba(13,14,18,0.72);backdrop-filter:blur(12px);border-right:1px solid rgba(255,255,255,0.1);padding:20px 16px;color:#F2EFE9;z-index:2;pointer-events:none}
          .mock-dock{position:fixed;left:calc(280px + (100vw - 280px - 880px)/2);width:880px;bottom:34px;z-index:5}
          .mock-composer{box-sizing:border-box;width:100%;min-height:56px;border-radius:16px;background:rgba(24,26,34,0.86);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,0.16);display:flex;align-items:center;justify-content:space-between;padding:12px 14px;color:rgba(242,239,233,0.82);font-size:14px}
          .mock-left{display:flex;align-items:center;gap:12px;opacity:.75}
          .mock-right{display:flex;align-items:center;gap:12px;font-size:13px;font-weight:600}
          .mock-voice{width:32px;height:32px;border-radius:999px;background:#F5F5F2;color:#18181B;display:inline-flex;align-items:center;justify-content:center;font-weight:900}
        </style>
      </head>
      <body>
        <aside class="mock-sidebar">
          <div style="font-size:20px;font-weight:700;margin-bottom:18px">Chats</div>
          <div style="opacity:.65;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.06);margin-bottom:14px">New chat</div>
          <div style="opacity:.5;font-size:11px;margin:14px 0 8px">Agents</div>
          <div style="padding:6px 0">• Hermes</div>
        </aside>
        <div class="mock-dock">
          <div class="mock-composer" id="composer">
            <div class="mock-left"><span style="font-size:18px">+</span><span>Ask Hermes anything</span></div>
            <div class="mock-right"><span>Hermes-4</span><span style="opacity:.7">Low ⌄</span><span style="opacity:.7">🎤</span><span class="mock-voice">ılı</span></div>
          </div>
        </div>
      </body>
    </html>
  `)

  await ev(() => {
    window.store = { seasonMode: 'summer', skyMode: 'day', language: 'en' }
    window.events = {}
    window.stopFns = []
    window.registeredThemes = new Map()
    window.registeredPalette = new Map()
    window.observerTracker = { live: 0 }
    window.listenerTracker = { added: 0, removed: 0 }
    window.sid = 'A'

    const OrigMO = window.MutationObserver
    window.MutationObserver = class extends OrigMO {
      constructor(cb) { super(cb); this._obs = false; this._pw = String(new Error().stack || '').includes('InjectedScript') }
      observe(...a) { if (!this._pw && !this._obs) { this._obs = true; window.observerTracker.live++ } return super.observe(...a) }
      disconnect() { if (!this._pw && this._obs) { this._obs = false; window.observerTracker.live-- } return super.disconnect() }
    }
    const origAdd = window.addEventListener.bind(window)
    const origRem = window.removeEventListener.bind(window)
    window.addEventListener = (...a) => { if (!String(new Error().stack || '').includes('InjectedScript')) window.listenerTracker.added++; return origAdd(...a) }
    window.removeEventListener = (...a) => { if (!String(new Error().stack || '').includes('InjectedScript')) window.listenerTracker.removed++; return origRem(...a) }

    const mkAtom = v => {
      let val = v; const subs = new Set()
      return { get: () => val, set: n => { val = n; subs.forEach(f => f(val)) }, subscribe: f => { subs.add(f); f(val); return () => subs.delete(f) } }
    }
    window.busyAtom = mkAtom(false)
    window.host = {
      state: {
        busy: window.busyAtom,
        awaitingResponse: mkAtom(false),
        focusedSessionId: { get: () => window.sid },
        focusedSessionProfile: { get: () => 'default' },
        focusedUsage: mkAtom({ total_tokens: 0 }),
        viewport: mkAtom({ width: 1440, height: 860, narrow: false })
      }
    }
    window.ctx = {
      files: { dataFolder: 'data', readDataUrl: async () => ({ ok: false }) },
      storage: { get: (k, d) => (k in store ? structuredClone(store[k]) : d), set: (k, v) => (store[k] = structuredClone(v)) },
      onEvent: (k, fn) => { events[k] = fn; return () => delete events[k] },
      register: x => {
        if (x.area === 'themes') {
          window.registeredThemes.set(x.id, x.data)
          let st = document.getElementById('test-theme-css')
          if (!st) { st = document.createElement('style'); st.id = 'test-theme-css'; document.head.append(st) }
          st.textContent = x.data.customCSS
          return () => window.registeredThemes.delete(x.id)
        }
        if (x.area === 'palette') { window.registeredPalette.set(x.id, x.data); return () => window.registeredPalette.delete(x.id) }
        return () => {}
      },
      onDispose: f => stopFns.push(f)
    }
    window.unloadPlugin = () => { for (const f of stopFns.splice(0)) f() }
  })

  const injected = file
    .replace(/^import .*plugin-sdk.*$/m, `const host=window.host,PALETTE_AREA='palette',THEMES_AREA='themes'`)
    .replace('export default createNousBiscuitPlugin', 'window.plug=createNousBiscuitPlugin')
    .replace('const apiHandle = {', 'const apiHandle = window.api = {')

  await page.addScriptTag({ type: 'module', content: injected })
  await page.waitForFunction(() => window.plug != null)

  await ev(() => { document.documentElement.dataset.hermesTheme = plug.id; plug.register(ctx) })
  await wait(950)

  // Verify idle micro-animations & plugin-owned canvas geometry!
  await ev(() => { api.lightCampfire(); api.fastForward(4.0) })
  await ev(() => api.fastForward(5.0))
  const stIdle = await ev(() => api.inspectState())
  console.log('Idle state:', stIdle)
  assert.equal(stIdle.ledgeTracked, false, 'Must use plugin-owned canvas geometry only (Rule 8)!')
  assert.equal(stIdle.fireMode, 'webgl', `Fire shader mode unexpected: ${stIdle.fireMode}`)
  assert.equal(stIdle.riverMode, 'webgl', `River shader mode unexpected: ${stIdle.riverMode}`)
  assert(stIdle.girlSeenIdleFrames.includes(0) && stIdle.girlSeenIdleFrames.includes(2), 'Girl must swing legs left & right!')
  assert(stIdle.girlSeenIdleFrames.includes(3), 'Girl must turn book page!')
  assert(stIdle.girlSeenIdleFrames.includes(4) || stIdle.girlSeenIdleFrames.includes(5), 'Girl must blink!')

  // Catalog Shot 01: Summer Day + Campfire Lit + Kettle Steam + Idle Girl & Robot
  await page.screenshot({ path: path.join(catalogMediaDir, '01-summer-day-campfire.png') })
  await page.screenshot({ path: path.join(shotDir, 'qa-04-campfire-closeup.png'), clip: { x: 470, y: 470, width: 250, height: 220 } })

  // Catalog Shot 02: Spring Sakura Day + Falling Petals + Idle Girl Reading
  await ev(() => { api.setSeasonMode('spring'); api.setSkyMode('day'); api.fastForward(2.2) })
  await wait(320)
  await page.screenshot({ path: path.join(catalogMediaDir, '02-spring-sakura-idle.png') })

  // Verify user typing NEVER triggers working desk OR fake celebration!
  await ev(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })) })
  await ev(() => api.fastForward(0.5))
  assert.equal(await ev(() => api.inspectState().girlWorking), false, 'User typing MUST NOT trigger working desk!')
  assert.equal(await ev(() => api.inspectState().girlCelebrating), false, 'User typing MUST NOT trigger celebration!')
  await ev(() => api.fastForward(2.0))
  assert.equal(await ev(() => api.inspectState().girlCelebrating), false, 'Stopping user typing MUST NOT trigger celebration!')

  // Catalog Shot 03: Autumn Sunset + Working (4 faithful face-locked frames + Robot working!)
  await ev(() => { api.setSeasonMode('autumn'); api.setSkyMode('sunset'); window.busyAtom.set(true); api.fastForward(4.5) })
  await wait(320)
  const stWork = await ev(() => api.inspectState())
  console.log('Working state:', { working: stWork.girlWorking, robotClip: stWork.robotClip, seenWorkFrames: stWork.girlSeenWorkFrames })
  assert.equal(stWork.girlWorking, true, 'Girl must switch to working 3/4 desk vignette!')
  assert.deepEqual(stWork.girlSeenWorkFrames, [0, 1, 2, 3], `Expected exact 4 faithful frames, got=${stWork.girlSeenWorkFrames}`)
  await page.screenshot({ path: path.join(catalogMediaDir, '03-autumn-sunset-working.png') })

  // Catalog Shot 04: Winter Night + Closed Glowing Snow Tent + Sparkling Round Stars + Lit Campfire
  await ev(() => { api.setSeasonMode('winter'); api.setSkyMode('night'); api.fastForward(2.5) })
  await wait(320)
  await page.screenshot({ path: path.join(catalogMediaDir, '04-winter-night-closed-tent.png') })

  // Catalog Shot 05: Celebration right when Hermes finishes work (busy: true -> false)!
  await ev(() => { api.setSeasonMode('summer'); api.setSkyMode('day'); api.setVeilStyle('off'); window.busyAtom.set(false); api.fastForward(0.95) })
  await wait(280)
  const stCel = await ev(() => api.inspectState())
  console.log('Celebrate state:', { girlCelebrating: stCel.girlCelebrating, robotCelebrating: stCel.robotCelebrating, girlCelFrame: stCel.girlCelFrame })
  assert.equal(stCel.girlCelebrating, true, 'Girl MUST celebrate when Hermes finishes work!')
  assert.equal(stCel.robotCelebrating, true, 'Robot MUST celebrate when Hermes finishes work!')
  await page.screenshot({ path: path.join(catalogMediaDir, '05-celebration-on-bar.png') })
  await ev(() => api.fastForward(2.4))
  assert((await ev(() => api.inspectState().girlSeenCelFrames)).length >= 4, 'Celebration must cycle multiple joyful frames!')

  // Catalog Shot 06: Camp Controls Popover (English, zero Theme veil button!)
  await ev(() => { api.setVeilStyle('auto'); api.openPanel() })
  await wait(180)
  const veilValues = await ev(() => Array.from(document.querySelectorAll('[data-veil-val]')).map(b => b.dataset.veilVal))
  console.log('Veil buttons:', veilValues)
  assert.deepEqual(veilValues, ['auto', 'black', 'subtle', 'off'])
  assert.equal(await ev(() => document.querySelector('[data-veil-val="theme"]')), null)
  await page.screenshot({ path: path.join(catalogMediaDir, '06-controls-popover.png') })
  await ev(() => api.closePanel())

  // Verify Campfire 1h auto-extinguish & 2s kettle steam delay
  await ev(() => api.fastForward(3605))
  assert.equal(await ev(() => api.inspectState().campfireLit), false, 'Campfire MUST auto-extinguish after 1 hour!')
  await ev(() => api.lightCampfire())
  assert.equal(await ev(() => api.inspectState().kettleSteamStrength), 0, 'No steam at 0s!')
  await ev(() => api.fastForward(1.0))
  assert.equal(await ev(() => api.inspectState().kettleSteamStrength), 0, 'No steam at 1.0s!')
  await ev(() => api.fastForward(2.2))
  assert((await ev(() => api.inspectState().kettleSteamStrength)) > 0.5, 'Steam MUST start after 2s!')

  // Clean dispose check
  await ev(() => window.unloadPlugin())
  assert.equal(await ev(() => window.observerTracker.live), 0)
  assert.equal(await ev(() => window.listenerTracker.added - window.listenerTracker.removed), 0)
  assert.deepEqual(errors, [], `Errors: ${errors.join(' | ')}`)
  console.log('ALL CATALOG-READY QA TESTS PASSED!')
} finally {
  await browser.close()
}
