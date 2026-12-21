/* ── Nous Biscuit Camp — Dual-Canvas Photorealistic Living Diorama Stage ── */

import { createFireRenderer } from './fire-shader.js'
import { createRiverRenderer } from './river-shader.js'
import { resolveSeason } from '../../../engine/seasons.js'
import { computeSkyWeights } from '../../../engine/time-cycle.js'
import { clamp, coverTransform, loadImage, mulberry32, rand, uvToScreen } from '../../../engine/utils.js'

const INTERACTIVE_UI =
  'button, a, input, textarea, select, [contenteditable="true"], [role="button"], [role="menuitem"], [role="dialog"]'

function resolveClipFrame(clipDef, animTime) {
  const frames = clipDef?.frames ?? [4]
  if (frames.length <= 1) return frames[0] ?? 0
  const idx = Math.floor(animTime * (clipDef.fps ?? 3))
  return clipDef.loop !== false ? frames[idx % frames.length] : frames[Math.min(frames.length - 1, idx)]
}

function formatTimer(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

function drawSmoothCell(ctx, img, cellSize, col, x, y, opts = {}) {
  if (!img || !img.width) return
  const {
    scale = 1,
    flipX = false,
    alpha = 1,
    hopY = 0,
    squashX = 1,
    squashY = 1,
    rotation = 0,
    anchor = 'bottom', // 'bottom' | 'top' | 'center'
    pivotOffsetY = 0
  } = opts

  const drawSize = cellSize * scale
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  if (alpha < 1) ctx.globalAlpha *= alpha

  ctx.translate(x, y - hopY)
  if (rotation) ctx.rotate(rotation)
  ctx.scale((flipX ? -1 : 1) * squashX, squashY)

  let dy = -drawSize
  if (anchor === 'top') dy = -pivotOffsetY * scale
  else if (anchor === 'center') dy = -drawSize * 0.5

  ctx.drawImage(img, col * cellSize, 0, cellSize, cellSize, -drawSize * 0.5, dy, drawSize, drawSize)
  ctx.restore()
}

export function createLivingStage({
  themeConfig,
  assets,
  host,
  activityBridge,
  initialState,
  ctxFiles,
  i18n,
  onPersist
}) {
  const tr = (key, vars) => (i18n ? i18n.t(key, vars) : key)
  const root = document.documentElement
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')

  const back = document.createElement('div')
  back.setAttribute('aria-hidden', 'true')
  back.dataset.livingSkinStage = themeConfig.id
  back.style.cssText =
    'position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;background-color:var(--ui-bg-chrome);'

  const bgCanvas = document.createElement('canvas')
  bgCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;'
  back.append(bgCanvas)

  const front = document.createElement('canvas')
  front.setAttribute('aria-hidden', 'true')
  front.dataset.livingSkinFront = themeConfig.id
  front.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:45;pointer-events:none;'

  const bg = bgCanvas.getContext('2d')
  const fg = front.getContext('2d')

  if (!bg || !fg) {
    return {
      wake() {}, refresh() {}, setAnimate() {}, setSeasonMode() {}, setSkyMode() {}, setVeilStyle() {},
      toggleCampfire() {}, lightCampfire() {}, extinguishCampfire() {},
      openPanel() {}, closePanel() {}, togglePanel() {},
      syncLocaleUi() {}, fastForward() {}, inspectState() { return null }, destroy() {}
    }
  }

  document.body.prepend(back)
  document.body.append(front)

  const bgNativeW = assets.meta?.bgWidth || 1344
  const bgNativeH = assets.meta?.bgHeight || 756
  const cellSize = assets.meta?.cellSize || 192
  const cellNorm = 160 / cellSize
  const idleCellSize = assets.meta?.idleCellSize || 224
  const workCellSize = assets.meta?.workCellSize || 256
  const tripodCellSize = assets.meta?.tripodCellSize || 224
  const tripodAnchors = assets.meta?.tripodAnchors || {
    spout: { u: 0.623, v: 0.476 },
    belly: { u: 0.481, v: 0.555 },
    feet: [
      { u: 0.178, v: 0.973 },
      { u: 0.468, v: 0.826 },
      { u: 0.811, v: 0.978 }
    ]
  }

  let W = window.innerWidth
  let H = window.innerHeight
  let dpr = Math.min(2, window.devicePixelRatio || 1)
  let dark = root.classList.contains('dark')
  let groundCss = dark ? '#0D0E12' : '#F6F3EC'
  let running = false
  let destroyed = false

  let animateEnabled = initialState.animate !== false
  let seasonMode = initialState.seasonMode || 'summer'
  let skyMode = initialState.skyMode || 'auto'
  let veilStyle = initialState.veilStyle || 'auto'
  let girlVisible = initialState.girlVisible !== false
  let robotVisible = initialState.robotVisible !== false
  let barOffsetY = Number(initialState.barOffsetY) || 0
  let barOffsetX = Number(initialState.barOffsetX) || 0
  let active = animateEnabled

  let focused = document.hasFocus()
  let seen = performance.now()
  let raf = 0
  let loopGen = 0
  let idleTimer = 0
  let lastFrame = 0
  let lastBgDraw = 0
  let frontKey = null
  let nextPaint = 0
  let remainder = 0
  let inFrame = false
  let clock = rand(0, 60)
  let simTimeOffsetMs = 0
  const nowMs = () => Date.now() + simTimeOffsetMs

  let parallaxX = 0
  let parallaxY = 0
  let targetParallaxX = 0
  let targetParallaxY = 0
  let hoverCampfire = false
  let hoverMug = false

  let dimLevel = 1
  let targetDim = 1

  // Campfire state (1-hour auto-extinguish + 2-second steam delay!)
  const cfCfg = themeConfig.campfire
  const campfire = {
    lit: Boolean(initialState.campfireLitAt > 0 && initialState.campfireEndsAt > nowMs()),
    litAtMs: initialState.campfireLitAt || 0,
    endsAtMs: initialState.campfireEndsAt || 0,
    justOutSmokeSec: 0,
    steamStrength: 0
  }
  if (campfire.lit && nowMs() - campfire.litAtMs >= cfCfg.steamDelaySec * 1000) {
    campfire.steamStrength = 1
  }

  // Hanging biscuit ornaments (5 independent wind-driven pendulums)
  const ornaments = (themeConfig.hangingOrnaments || []).map((o, idx) => ({
    ...o,
    angle: Math.sin(o.phase) * 0.04,
    angVel: 0,
    gustBias: 0.72 + (idx % 3) * 0.24
  }))

  // Soft particles: kettle steam, coffee mug steam, campfire embers, campfire smoke, hearts
  const particles = []
  const spawnParticle = p => {
    particles.push(p)
    if (particles.length > 220) particles.shift()
  }

  const rng = mulberry32(42026)
  const stars = [
    // Curated crisp round white stars strictly inside open night sky (zero constellation lines)
    { u: 0.165, v: 0.095, r: 1.35, phase: 0.4, speed: 1.6, sparkle: false },
    { u: 0.215, v: 0.125, r: 1.75, phase: 2.1, speed: 1.9, sparkle: true },
    { u: 0.305, v: 0.085, r: 1.30, phase: 1.2, speed: 2.2, sparkle: false },
    { u: 0.342, v: 0.165, r: 1.60, phase: 4.0, speed: 1.5, sparkle: false },
    { u: 0.395, v: 0.068, r: 2.05, phase: 0.9, speed: 1.4, sparkle: true },
    { u: 0.438, v: 0.145, r: 1.25, phase: 3.3, speed: 2.3, sparkle: false },
    { u: 0.468, v: 0.055, r: 1.55, phase: 5.1, speed: 1.8, sparkle: false },
    { u: 0.495, v: 0.215, r: 1.30, phase: 2.6, speed: 2.0, sparkle: false },
    { u: 0.525, v: 0.112, r: 2.15, phase: 1.7, speed: 1.3, sparkle: true },
    { u: 0.558, v: 0.062, r: 1.35, phase: 4.6, speed: 2.4, sparkle: false },
    { u: 0.576, v: 0.188, r: 1.50, phase: 0.2, speed: 1.7, sparkle: false },
    { u: 0.618, v: 0.092, r: 1.95, phase: 3.8, speed: 1.5, sparkle: true },
    { u: 0.648, v: 0.258, r: 1.25, phase: 5.5, speed: 2.1, sparkle: false },
    { u: 0.665, v: 0.148, r: 1.65, phase: 2.3, speed: 1.6, sparkle: false },
    { u: 0.692, v: 0.058, r: 1.40, phase: 1.1, speed: 2.2, sparkle: false },
    { u: 0.724, v: 0.195, r: 2.00, phase: 4.2, speed: 1.4, sparkle: true },
    { u: 0.742, v: 0.098, r: 1.30, phase: 0.7, speed: 1.9, sparkle: false },
    { u: 0.768, v: 0.142, r: 1.55, phase: 3.1, speed: 1.7, sparkle: false },
    { u: 0.415, v: 0.255, r: 1.30, phase: 2.8, speed: 2.3, sparkle: false },
    { u: 0.542, v: 0.295, r: 1.80, phase: 5.0, speed: 1.6, sparkle: true },
    { u: 0.605, v: 0.325, r: 1.20, phase: 1.9, speed: 2.0, sparkle: false },
    { u: 0.798, v: 0.115, r: 1.85, phase: 4.4, speed: 1.5, sparkle: true }
  ]
  const fireflies = Array.from({ length: 18 }, () => ({
    u: 0.16 + rng() * 0.68,
    v: 0.56 + rng() * 0.36,
    vx: rand(-0.009, 0.009),
    vy: rand(-0.006, 0.006),
    phase: rng() * Math.PI * 2,
    speed: 1.6 + rng() * 2.2
  }))
  const weatherMotes = Array.from({ length: 68 }, () => ({
    x: rng(),
    y: rng(),
    depth: 0.35 + rng() * 0.65,
    phase: rng() * Math.PI * 2,
    swaySpeed: 1.0 + rng() * 1.8,
    fallSpeed: 0.028 + rng() * 0.044,
    driftX: 0.010 + rng() * 0.022,
    spin: rng() * Math.PI * 2,
    spinSpeed: (rng() - 0.5) * 3.0,
    tint: Math.floor(rng() * 4)
  }))

  // Nous Girl idle micro-animation state (leg swing + page turn + blink), 4-frame faithful working, 6-frame celebration!
  const GIRL_WORK_SEQ = [0, 1, 2, 1, 0, 2, 3, 3, 1, 0] // 0=base, 1=look-down typing, 2=focus, 3=thinking chin
  const GIRL_CEL_SEQ = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]
  const BOT_WORK_SEQ = [0, 2, 3, 4, 5, 3, 1, 2]
  const BOT_CEL_SEQ = [0, 2, 3, 4, 1, 2, 3]

  const girl = {
    barX: 0,
    barY: 0,
    working: false,
    prevWorking: false,
    celebrating: false,
    celebrateUntil: -1,
    celebrateTime: 0,
    celebrateFrame: 0,
    idleFrame: 1, // 0=swingL, 1=neutral, 2=swingR, 3=pageFlip, 4=blink, 5=blinkSwing
    workFrame: 0,
    workTime: 0,
    swingPhase: 0,
    nextBlinkAt: rand(3.2, 5.5),
    blinkUntil: -1,
    nextFlipAt: rand(4.8, 7.6),
    flipUntil: -1,
    petTimer: 0,
    hopY: 0,
    hopVel: 0,
    sawFrames: new Set([1]),
    sawWorkFrames: new Set(),
    sawCelFrames: new Set()
  }

  // Hermes Robot perched strictly ON TOP of the far-right corner near the white round voice button!
  const robotDef = themeConfig.companions[1]
  const robot = {
    def: robotDef,
    barX: 0,
    barY: 0,
    clip: 'rest',
    celebrating: false,
    workTime: 0,
    workFrame: 0,
    celTime: 0,
    celFrame: 0,
    animTime: rand(0, 5),
    nextBlinkAt: rand(3.5, 6.2),
    blinkUntil: -1,
    petTimer: 0,
    hopY: 0,
    hopVel: 0
  }

  const spawnCelebrationBurst = (x, y, count = 12) => {
    const colors = ['#FFE27A', '#FFB8CF', '#8AD8FF', '#F9A86A', '#FFFDF4']
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + rand(-1.05, 1.05)
      const spd = rand(38, 92)
      const isSparkle = i % 3 === 0
      const isHeart = i % 5 === 0
      spawnParticle({
        kind: isHeart ? 'heart' : isSparkle ? 'sparkle' : 'confetti',
        layer: 'front',
        x: x + rand(-16, 16),
        y: y + rand(-8, 8),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - rand(10, 26),
        sway: rand(0, Math.PI * 2),
        size: isSparkle ? rand(5.5, 9.0) : rand(3.5, 6.0),
        color: colors[i % colors.length],
        rot: rand(0, Math.PI * 2),
        rotVel: rand(-7, 7),
        gravity: isHeart ? 12 : 68,
        age: 0,
        life: rand(1.1, 2.0)
      })
    }
  }

  // Loaded images & WebGL shaders
  let girlImg = null
  let girlIdleImg = null
  let girlWorkImg = null
  let girlCelImg = null
  let tripodImg = null
  let botImg = null
  let botWorkImg = null
  let botCelImg = null
  let propsImg = null
  let bgDayImg = null
  let bgSunsetImg = null
  let bgNightImg = null
  let riverRenderer = null
  const fireRenderer = createFireRenderer()
  const tripodTintCanvas = document.createElement('canvas')
  tripodTintCanvas.width = tripodCellSize
  tripodTintCanvas.height = tripodCellSize
  const tripodTintCtx = tripodTintCanvas.getContext('2d')

  const getLitTripodCanvas = (sky, isLit, flicker) => {
    if (!tripodImg || !tripodTintCtx) return tripodImg
    const sz = tripodCellSize
    tripodTintCtx.clearRect(0, 0, sz, sz)
    tripodTintCtx.globalCompositeOperation = 'source-over'
    tripodTintCtx.globalAlpha = 1
    tripodTintCtx.drawImage(tripodImg, 0, 0, sz, sz)

    // Harmonize studio-cutout tripod/kettle into the scene lighting (source-atop preserves clean alpha!)
    tripodTintCtx.globalCompositeOperation = 'source-atop'

    // Subtle neutral-warm ambient grounding so pewter kettle keeps natural metallic depth during Day
    tripodTintCtx.fillStyle = 'rgba(72, 58, 46, 0.14)'
    tripodTintCtx.fillRect(0, 0, sz, sz)

    // Sunset amber-peach relight
    if (sky.sunsetness > 0.02) {
      tripodTintCtx.fillStyle = `rgba(218, 118, 58, ${(0.28 * sky.sunsetness).toFixed(3)})`
      tripodTintCtx.fillRect(0, 0, sz, sz)
    }

    // Night cool moonlit indigo darkening so iron legs & kettle top match dark night scene!
    if (sky.nightness > 0.02) {
      tripodTintCtx.fillStyle = `rgba(14, 22, 46, ${(0.62 * sky.nightness).toFixed(3)})`
      tripodTintCtx.fillRect(0, 0, sz, sz)
    }

    // Flickering warm orange campfire under-lighting bouncing onto kettle belly & inner legs
    if (isLit) {
      const bx = (tripodAnchors.belly?.u ?? 0.481) * sz
      const by = Math.min(0.84, (tripodAnchors.belly?.v ?? 0.555) + 0.13) * sz
      const fireLight = (0.34 + 0.34 * sky.nightness) * flicker
      const fgGrad = tripodTintCtx.createRadialGradient(bx, by, sz * 0.02, bx, by, sz * 0.36)
      fgGrad.addColorStop(0, `rgba(255, 152, 48, ${clamp(fireLight, 0, 0.78).toFixed(3)})`)
      fgGrad.addColorStop(0.55, `rgba(255, 96, 22, ${clamp(fireLight * 0.46, 0, 0.44).toFixed(3)})`)
      fgGrad.addColorStop(1, 'rgba(255, 68, 12, 0)')
      tripodTintCtx.fillStyle = fgGrad
      tripodTintCtx.fillRect(0, 0, sz, sz)
    }

    tripodTintCtx.globalCompositeOperation = 'source-over'
    return tripodTintCanvas
  }

  // Seasonal lazy decoding + GPU RAM eviction
  const seasonalSkyImages = new Map()
  const seasonalSkyPending = new Set()
  let skyCache = null
  let skyCacheVersion = 0

  const evictUnusedSeasons = keepSeason => {
    const prefix = `${keepSeason}:`
    for (const k of Array.from(seasonalSkyImages.keys())) {
      if (!k.startsWith(prefix)) seasonalSkyImages.delete(k)
    }
    skyCache = null
    skyCacheVersion += 1
  }

  const ensureSeasonalSky = (season, skyKey) => {
    if (season === 'summer') return
    const key = `${season}:${skyKey}`
    if (seasonalSkyImages.has(key) || seasonalSkyPending.has(key)) return
    seasonalSkyPending.add(key)

    const relPath = `seasons/${season}_${skyKey}.webp`
    const resolveUri = async () => {
      if (ctxFiles && typeof ctxFiles.readDataUrl === 'function') {
        try {
          const res = await ctxFiles.readDataUrl(ctxFiles.dataFolder || 'data', relPath)
          if (res?.ok && res.url) return res.url
        } catch {}
      }
      if (assets.seasonalBackgrounds?.[`${season}_${skyKey}`]) {
        return assets.seasonalBackgrounds[`${season}_${skyKey}`]
      }
      return `./${relPath}`
    }

    resolveUri()
      .then(uri => loadImage(uri))
      .then(img => {
        seasonalSkyPending.delete(key)
        if (destroyed || !img || resolveSeason(seasonMode) !== season) return
        seasonalSkyImages.set(key, img)
        skyCache = null
        skyCacheVersion += 1
        renderStill()
      })
      .catch(() => { seasonalSkyPending.delete(key) })
  }

  const getSeasonalSky = (season, skyKey, baseImg) => {
    if (!baseImg || season === 'summer') return baseImg
    const loaded = seasonalSkyImages.get(`${season}:${skyKey}`)
    if (loaded) return loaded
    ensureSeasonalSky(season, skyKey)
    return baseImg
  }

  const sceneImage = (season, sky) => {
    const day = sky.day > 0.01 && getSeasonalSky(season, 'day', bgDayImg)
    const sunset = sky.sunset > 0.01 && getSeasonalSky(season, 'sunset', bgSunsetImg)
    const night = sky.night > 0.01 && getSeasonalSky(season, 'night', bgNightImg)
    const base = day || sunset || night
    if (!base) return null
    if (!(day && sunset || day && night || sunset && night)) {
      if (!skyCache || skyCache.single !== base) {
        skyCache = { single: base, canvas: base, version: ++skyCacheVersion }
      }
      return base
    }
    if (
      skyCache && !skyCache.single &&
      skyCache.day === day && skyCache.sunset === sunset && skyCache.night === night &&
      Math.abs(skyCache.a - sky.sunset) < 0.005 && Math.abs(skyCache.b - sky.night) < 0.005
    ) {
      return skyCache.canvas
    }
    const canvas = (skyCache && !skyCache.single && skyCache.canvas) || document.createElement('canvas')
    canvas.width = base.naturalWidth
    canvas.height = base.naturalHeight
    const cctx = canvas.getContext('2d')
    cctx.globalAlpha = 1
    cctx.drawImage(base, 0, 0)
    if (sunset && day) { cctx.globalAlpha = sky.sunset; cctx.drawImage(sunset, 0, 0) }
    if (night) { cctx.globalAlpha = sky.night; cctx.drawImage(night, 0, 0) }
    cctx.globalAlpha = 1
    skyCache = { day, sunset, night, canvas, a: sky.sunset, b: sky.night, version: ++skyCacheVersion }
    return canvas
  }

  // ── Plugin-Owned Canvas Geometry Ledge (Rule 8 & Catalog PR Compliant — ZERO host DOM selectors!) ─
  let currentLedge = null

  const updateLedge = () => {
    const rect = bgCanvas.getBoundingClientRect()
    const cw = rect.width > 0 ? rect.width : W
    const ch = rect.height > 0 ? rect.height : H
    const vp = host?.state?.viewport?.get?.()
    const narrow = Boolean(vp?.narrow) || cw < 760
    const sidebarW = narrow ? 0 : Math.min(280, Math.round(cw * 0.195))
    const mainW = Math.max(320, cw - sidebarW)
    const barW = Math.min(narrow ? cw - 28 : 880, Math.round(mainW * 0.78))
    const leftX = Math.round(sidebarW + (mainW - barW) * 0.5 + barOffsetX)
    currentLedge = {
      leftX: clamp(leftX, 16, Math.max(16, cw - 260)),
      rightX: clamp(leftX + barW, 260, cw - 16),
      width: barW,
      y: clamp(Math.round(ch - 91 + barOffsetY), 64, ch - 36),
      tracked: false
    }
    return currentLedge
  }

  // Exact bar-top anchor coordinates
  const getMugPos = () => {
    if (!currentLedge) updateLedge()
    return { x: currentLedge.leftX + 36, y: currentLedge.y + 3 }
  }
  const getGirlPos = () => {
    if (!currentLedge) updateLedge()
    // Right to the left of `GPT-6.2-sol Low 🎤 [⚪]` control cluster!
    const x = clamp(currentLedge.rightX - 278, currentLedge.leftX + 128, currentLedge.rightX - 185)
    return { x, y: currentLedge.y + 2 }
  }
  const getRobotPos = () => {
    if (!currentLedge) updateLedge()
    // Far right corner right over/beside the white round voice button!
    return { x: currentLedge.rightX - 36, y: currentLedge.y + 3 }
  }

  const getSceneryTransform = () => coverTransform(W, H, bgNativeW, bgNativeH, parallaxX, parallaxY)

  const present = () => {
    seen = performance.now()
    activityBridge.notifyUserPresent()
    if (!active && running && animateEnabled) {
      active = true
      ensureLoop()
    }
  }

  // ── Campfire Controls (1h timer + 2s kettle steam delay) ──────────────────
  const setCampfireLit = (lit, fromUser = false) => {
    const t = nowMs()
    if (lit) {
      campfire.lit = true
      campfire.litAtMs = t
      campfire.endsAtMs = t + cfCfg.burnDurationSec * 1000
      campfire.steamStrength = 0
      campfire.justOutSmokeSec = 0
      onPersist?.('campfireLitAt', campfire.litAtMs)
      onPersist?.('campfireEndsAt', campfire.endsAtMs)
      if (fromUser) {
        const fp = uvToScreen(cfCfg.u, cfCfg.v, getSceneryTransform())
        for (let i = 0; i < 12; i++) {
          spawnParticle({
            kind: 'ember', layer: 'back',
            x: fp.x + rand(-12, 12), y: fp.y - 4,
            vx: rand(-22, 22), vy: rand(-70, -28),
            size: rand(2.2, 4.0), color: i % 2 === 0 ? '#FFE27A' : '#FF7B2E',
            age: 0, life: rand(0.5, 1.0)
          })
        }
      }
    } else {
      if (campfire.lit) campfire.justOutSmokeSec = 4.0
      campfire.lit = false
      campfire.litAtMs = 0
      campfire.endsAtMs = 0
      campfire.steamStrength = 0
      onPersist?.('campfireLitAt', 0)
      onPersist?.('campfireEndsAt', 0)
    }
    syncPanelVisuals()
    present()
    ensureLoop()
    renderStill()
  }
  const toggleCampfire = () => setCampfireLit(!campfire.lit, true)

  // ── Floating Control Panel (click steaming Coffee Mug!) ───────────────────
  let panelOpen = false
  let panelEl = null
  let panelTitleEl = null
  let panelLangBtn = null
  let panelCloseBtn = null
  let panelSeasonLabel = null
  let panelSeasonBtns = []
  let panelSkyLabel = null
  let panelSkyBtns = []
  let panelActionsLabel = null
  let panelCampfireBtn = null
  let panelVeilLabel = null
  let panelVeilBtns = []
  let panelBarLabel = null
  let panelGirlBtn = null
  let panelRobotBtn = null
  let panelAnimBtn = null
  let panelHintEl = null
  let panelTimerInterval = 0

  const positionPanel = () => {
    if (!panelEl || !panelOpen) return
    const mug = getMugPos()
    const pw = panelEl.offsetWidth || 344
    const ph = panelEl.offsetHeight || 320
    const left = clamp(Math.round(mug.x - 20), 14, Math.max(14, W - pw - 14))
    const top = clamp(Math.round(mug.y - ph - 52), 14, Math.max(14, H - ph - 14))
    panelEl.style.left = `${left}px`
    panelEl.style.top = `${top}px`
  }

  const syncPanelVisuals = () => {
    if (!panelEl) return
    const isDark = dark
    panelEl.setAttribute('aria-label', tr('panel.dialogAria'))
    panelEl.style.background = isDark ? 'rgba(15, 17, 23, 0.94)' : 'rgba(251, 249, 244, 0.96)'
    panelEl.style.color = isDark ? '#F2EFE9' : '#23201D'
    panelEl.style.borderColor = isDark ? 'rgba(232, 184, 90, 0.28)' : 'rgba(35, 32, 29, 0.14)'
    panelEl.style.boxShadow = isDark
      ? '0 20px 48px rgba(0, 0, 0, 0.58), 0 0 0 1px rgba(255,255,255,0.04) inset'
      : '0 18px 42px rgba(28, 22, 16, 0.18)'

    const styleChip = (btn, selected) => {
      btn.style.background = selected
        ? (isDark ? 'rgba(232, 184, 90, 0.24)' : 'rgba(200, 106, 59, 0.18)')
        : (isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(35, 32, 29, 0.05)')
      btn.style.borderColor = selected
        ? (isDark ? '#E8B85A' : '#C86A3B')
        : (isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(35, 32, 29, 0.12)')
      btn.style.color = selected
        ? (isDark ? '#F7D78C' : '#9B481F')
        : (isDark ? '#D2CDC3' : '#433D36')
    }

    if (panelTitleEl) panelTitleEl.textContent = tr('panel.title')
    if (panelCloseBtn) panelCloseBtn.title = tr('panel.closeTip')
    if (panelLangBtn && i18n) {
      panelLangBtn.textContent = `🌐 ${i18n.getShortCode()}`
      panelLangBtn.title = tr('panel.langTip', { label: i18n.getModeLabel() })
      styleChip(panelLangBtn, false)
    }

    if (panelSeasonLabel) panelSeasonLabel.textContent = tr('panel.seasonLabel')
    const seasonTips = {
      auto: tr('panel.seasonAutoTip'), spring: tr('panel.seasonSpringTip'),
      summer: tr('panel.seasonSummerTip'), autumn: tr('panel.seasonAutumnTip'), winter: tr('panel.seasonWinterTip')
    }
    for (const b of panelSeasonBtns) {
      const sv = b.dataset.seasonVal
      if (sv === 'auto') b.textContent = tr('panel.seasonAuto')
      b.title = seasonTips[sv] || ''
      styleChip(b, sv === seasonMode)
    }

    if (panelSkyLabel) panelSkyLabel.textContent = tr('panel.skyLabel')
    const skyTips = {
      auto: tr('panel.skyAutoTip'), day: tr('panel.skyDayTip'),
      sunset: tr('panel.skySunsetTip'), night: tr('panel.skyNightTip'), theme: tr('panel.skyThemeTip')
    }
    for (const b of panelSkyBtns) {
      const kv = b.dataset.skyVal
      if (kv === 'auto') b.textContent = tr('panel.seasonAuto')
      b.title = skyTips[kv] || ''
      styleChip(b, kv === skyMode)
    }

    if (panelActionsLabel) panelActionsLabel.textContent = tr('panel.actionsLabel')
    if (panelCampfireBtn) {
      const rem = campfire.lit ? Math.max(0, campfire.endsAtMs - nowMs()) : 0
      panelCampfireBtn.textContent = campfire.lit
        ? `🔥 ${tr('panel.campfireExtinguish', { left: formatTimer(rem) })}`
        : `🪵 ${tr('panel.campfireLight')}`
      panelCampfireBtn.title = tr('panel.campfireTip')
      styleChip(panelCampfireBtn, campfire.lit)
    }

    if (panelVeilLabel) panelVeilLabel.textContent = tr('panel.veilLabel')
    const veilNames = {
      auto: tr('panel.veilAuto'), black: tr('panel.veilBlack'),
      subtle: tr('panel.veilSubtle'), off: tr('panel.veilOff')
    }
    for (const b of panelVeilBtns) {
      const vv = b.dataset.veilVal
      b.textContent = veilNames[vv] || vv
      styleChip(b, vv === veilStyle)
    }

    if (panelBarLabel) panelBarLabel.textContent = tr('panel.barOffsetLabel')
    if (panelGirlBtn) { panelGirlBtn.textContent = tr('panel.girlOn'); styleChip(panelGirlBtn, girlVisible) }
    if (panelRobotBtn) { panelRobotBtn.textContent = tr('panel.robotOn'); styleChip(panelRobotBtn, robotVisible) }
    if (panelAnimBtn) { panelAnimBtn.textContent = animateEnabled ? tr('panel.animateOn') : tr('panel.animateOff'); styleChip(panelAnimBtn, animateEnabled) }
    if (panelHintEl) { panelHintEl.textContent = tr('panel.hint'); panelHintEl.style.color = isDark ? '#9E9A92' : '#6D655B' }
  }

  const ensurePanelDom = () => {
    if (panelEl) return panelEl
    const el = document.createElement('div')
    el.dataset.livingSkinPicker = themeConfig.id
    el.setAttribute('role', 'dialog')
    el.style.cssText = [
      'position:fixed', 'z-index:60', 'box-sizing:border-box',
      'width:348px', 'max-width:calc(100vw - 24px)',
      'padding:13px 14px', 'border-radius:16px',
      'border:1px solid rgba(255,255,255,0.14)',
      'backdrop-filter:blur(18px) saturate(1.2)',
      '-webkit-backdrop-filter:blur(18px) saturate(1.2)',
      'font-family:system-ui,-apple-system,Segoe UI,sans-serif',
      'user-select:none', 'display:none', 'pointer-events:auto'
    ].join(';')
    el.addEventListener('pointerdown', e => e.stopPropagation())

    const chipCss = 'height:24px;padding:0 8px;border-radius:7px;border:1px solid transparent;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;'
    const makeRow = () => {
      const r = document.createElement('div')
      r.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;'
      return r
    }

    const header = makeRow()
    const leftH = document.createElement('div')
    leftH.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;'
    const dot = document.createElement('span'); dot.textContent = '☕'; dot.style.cssText = 'font-size:14px;'
    panelTitleEl = document.createElement('strong'); panelTitleEl.style.cssText = 'font-size:13px;font-weight:700;'
    leftH.append(dot, panelTitleEl)
    const rightH = document.createElement('div'); rightH.style.cssText = 'display:flex;align-items:center;gap:4px;'
    panelLangBtn = document.createElement('button'); panelLangBtn.type = 'button'; panelLangBtn.style.cssText = chipCss
    panelLangBtn.addEventListener('click', () => i18n?.toggleQuickLanguage?.())
    panelCloseBtn = document.createElement('button'); panelCloseBtn.type = 'button'; panelCloseBtn.textContent = '×'
    panelCloseBtn.style.cssText = 'width:24px;height:24px;border:0;background:transparent;color:inherit;font-size:18px;cursor:pointer;opacity:0.75;'
    panelCloseBtn.addEventListener('click', () => closePanel())
    rightH.append(panelLangBtn, panelCloseBtn)
    header.append(leftH, rightH); el.append(header)

    const sRow = makeRow()
    panelSeasonLabel = document.createElement('span'); panelSeasonLabel.style.cssText = 'font-size:11px;font-weight:700;'
    const sWrap = document.createElement('div'); sWrap.style.cssText = 'display:flex;gap:4px;'
    panelSeasonBtns = [['auto', 'Auto'], ['spring', '🌸'], ['summer', '☀️'], ['autumn', '🍁'], ['winter', '❄️']].map(([v, lbl]) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.seasonVal = v; b.textContent = lbl
      b.style.cssText = chipCss + 'min-width:28px;padding:0 6px;'
      b.addEventListener('click', () => { seasonMode = v; evictUnusedSeasons(resolveSeason(seasonMode)); onPersist?.('seasonMode', v); syncPanelVisuals(); renderStill() })
      sWrap.append(b); return b
    })
    sRow.append(panelSeasonLabel, sWrap); el.append(sRow)

    const kRow = makeRow()
    panelSkyLabel = document.createElement('span'); panelSkyLabel.style.cssText = 'font-size:11px;font-weight:700;'
    const kWrap = document.createElement('div'); kWrap.style.cssText = 'display:flex;gap:4px;'
    panelSkyBtns = [['auto', 'Auto'], ['day', '☀️'], ['sunset', '🌇'], ['night', '🌙'], ['theme', '🌗']].map(([v, lbl]) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.skyVal = v; b.textContent = lbl
      b.style.cssText = chipCss + 'min-width:28px;padding:0 6px;'
      b.addEventListener('click', () => { skyMode = v; skyCache = null; skyCacheVersion += 1; onPersist?.('skyMode', v); syncPanelVisuals(); renderStill() })
      kWrap.append(b); return b
    })
    kRow.append(panelSkyLabel, kWrap); el.append(kRow)

    panelActionsLabel = document.createElement('div'); panelActionsLabel.style.cssText = 'font-size:10.5px;font-weight:700;opacity:0.8;margin:4px 0 5px;'
    el.append(panelActionsLabel)
    panelCampfireBtn = document.createElement('button'); panelCampfireBtn.type = 'button'
    panelCampfireBtn.style.cssText = chipCss + 'height:30px;width:100%;margin-bottom:9px;'
    panelCampfireBtn.addEventListener('click', () => toggleCampfire())
    el.append(panelCampfireBtn)

    const vRow = makeRow()
    panelVeilLabel = document.createElement('span'); panelVeilLabel.style.cssText = 'font-size:11px;font-weight:700;'
    const vWrap = document.createElement('div'); vWrap.style.cssText = 'display:flex;gap:3px;'
    panelVeilBtns = ['auto', 'black', 'subtle', 'off'].map(v => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.veilVal = v
      b.style.cssText = chipCss + 'padding:0 6px;font-size:10px;'
      b.addEventListener('click', () => { veilStyle = v; onPersist?.('veilStyle', v); syncPanelVisuals(); renderStill() })
      vWrap.append(b); return b
    })
    vRow.append(panelVeilLabel, vWrap); el.append(vRow)

    const bRow = makeRow()
    panelBarLabel = document.createElement('span'); panelBarLabel.style.cssText = 'font-size:11px;font-weight:700;'
    const bWrap = document.createElement('div'); bWrap.style.cssText = 'display:flex;gap:4px;'
    const mkNudge = (txt, fn) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = txt
      b.style.cssText = chipCss + 'padding:0 7px;'
      b.addEventListener('click', () => { fn(); onPersist?.('barOffsetY', barOffsetY); onPersist?.('barOffsetX', barOffsetX); updateLedge(); frontKey = null; positionPanel(); renderStill() })
      bWrap.append(b)
    }
    mkNudge('↑', () => { barOffsetY = clamp(barOffsetY - 4, -80, 40) })
    mkNudge('↓', () => { barOffsetY = clamp(barOffsetY + 4, -80, 40) })
    mkNudge('←', () => { barOffsetX = clamp(barOffsetX - 8, -200, 200) })
    mkNudge('→', () => { barOffsetX = clamp(barOffsetX + 8, -200, 200) })
    mkNudge('↺', () => { barOffsetY = 0; barOffsetX = 0 })
    bRow.append(panelBarLabel, bWrap); el.append(bRow)

    const fRow = document.createElement('div'); fRow.style.cssText = 'display:flex;gap:5px;margin:8px 0 6px;'
    panelGirlBtn = document.createElement('button'); panelGirlBtn.type = 'button'; panelGirlBtn.style.cssText = chipCss + 'flex:1;'
    panelGirlBtn.addEventListener('click', () => { girlVisible = !girlVisible; onPersist?.('girlVisible', girlVisible); syncPanelVisuals(); frontKey = null; renderStill() })
    panelRobotBtn = document.createElement('button'); panelRobotBtn.type = 'button'; panelRobotBtn.style.cssText = chipCss + 'flex:1;'
    panelRobotBtn.addEventListener('click', () => { robotVisible = !robotVisible; onPersist?.('robotVisible', robotVisible); syncPanelVisuals(); frontKey = null; renderStill() })
    panelAnimBtn = document.createElement('button'); panelAnimBtn.type = 'button'; panelAnimBtn.style.cssText = chipCss + 'flex:1.15;'
    panelAnimBtn.addEventListener('click', () => { animateEnabled = !animateEnabled; onPersist?.('animate', animateEnabled); syncPanelVisuals(); play() })
    fRow.append(panelGirlBtn, panelRobotBtn, panelAnimBtn); el.append(fRow)

    panelHintEl = document.createElement('div'); panelHintEl.style.cssText = 'font-size:10px;line-height:1.35;margin-top:4px;opacity:0.85;'
    el.append(panelHintEl)

    document.body.append(el)
    panelEl = el
    syncPanelVisuals()
    return el
  }

  const openPanel = () => {
    updateLedge(); ensurePanelDom()
    panelOpen = true; panelEl.style.display = 'block'
    syncPanelVisuals(); positionPanel()
    clearInterval(panelTimerInterval)
    panelTimerInterval = setInterval(() => { if (panelOpen && campfire.lit) syncPanelVisuals() }, 1000)
    present(); ensureLoop(); renderStill()
  }
  const closePanel = () => {
    if (!panelOpen) return
    panelOpen = false; clearInterval(panelTimerInterval); panelTimerInterval = 0
    if (panelEl) panelEl.style.display = 'none'
    renderStill()
  }
  const togglePanel = () => (panelOpen ? closePanel() : openPanel())

  // ── Simulation Step ───────────────────────────────────────────────────────
  let kettleSteamTimer = 0
  let mugSteamTimer = 0
  let emberTimer = 0
  let smokeTimer = 0

  const step = dt => {
    const aiMode = activityBridge.getMode(performance.now())
    const tMs = nowMs()
    const xform = getSceneryTransform()
    updateLedge()

    parallaxX += (targetParallaxX - parallaxX) * Math.min(1, dt * 4)
    parallaxY += (targetParallaxY - parallaxY) * Math.min(1, dt * 4)

    // 1. Readability veil target
    const hasChat = activityBridge.snapshot.hasConversation || activityBridge.snapshot.busy || activityBridge.snapshot.awaiting
    if (veilStyle === 'off') targetDim = 1
    else if (veilStyle === 'auto') targetDim = hasChat ? (dark ? 0.24 : 0.36) : 1
    else if (veilStyle === 'subtle') targetDim = 0.68
    else targetDim = dark ? 0.22 : 0.34
    dimLevel += (targetDim - dimLevel) * (1 - Math.exp(-dt / 0.28))

    // 2. Hanging stars & crescent moon breeze pendulums
    const gust = Math.sin(clock * 0.42) * 0.045 + Math.sin(clock * 0.93) * 0.032 + Math.sin(clock * 0.17) * 0.025
    for (const o of ornaments) {
      const targetAngle = (gust + Math.sin(clock * (1.15 + o.gustBias * 0.25) + o.phase) * 0.048) * o.gustBias
      const acc = (targetAngle - o.angle) * 6.5 - o.angVel * 2.6
      o.angVel += acc * dt
      o.angle = clamp(o.angle + o.angVel * dt, -0.26, 0.26)
    }

    // 3. Campfire 1-hour timer + 2-second delayed kettle steam from exact tripod kettle spout!
    if (campfire.lit) {
      if (tMs >= campfire.endsAtMs) {
        setCampfireLit(false, false)
      } else {
        const elapsedSec = Math.max(0, (tMs - campfire.litAtMs) / 1000)
        const remainSec = Math.max(0, (campfire.endsAtMs - tMs) / 1000)
        const fadeOut = remainSec < 10 ? remainSec / 10 : 1
        campfire.steamStrength = elapsedSec >= cfCfg.steamDelaySec
          ? clamp((elapsedSec - cfCfg.steamDelaySec) / 1.5, 0, 1) * fadeOut
          : 0

        const fp = uvToScreen(cfCfg.u, cfCfg.v, xform)
        emberTimer -= dt
        if (emberTimer <= 0) {
          emberTimer = rand(0.28, 0.68)
          spawnParticle({
            kind: 'ember', layer: 'back',
            x: fp.x + rand(-10, 10), y: fp.y - 4,
            vx: rand(-14, 14), vy: rand(-48, -22),
            size: rand(1.8, 3.4), color: Math.random() < 0.4 ? '#FFE484' : '#FF822D',
            age: 0, life: rand(0.7, 1.35)
          })
        }

        if (campfire.steamStrength > 0.05) {
          kettleSteamTimer -= dt
          if (kettleSteamTimer <= 0) {
            kettleSteamTimer = rand(0.14, 0.24)
            const baseScale = clamp(W / 1344, 0.72, 1.25)
            const tpSize = tripodCellSize * cfCfg.tripodScale * baseScale
            const tpBase = uvToScreen(cfCfg.u, cfCfg.tripodBaseV, xform)
            const spoutX = tpBase.x + (tripodAnchors.spout.u - 0.5) * tpSize
            const spoutY = tpBase.y - (1.0 - tripodAnchors.spout.v) * tpSize - 2 * baseScale
            spawnParticle({
              kind: 'steam', layer: 'back',
              x: spoutX + rand(-2, 2), y: spoutY,
              vx: rand(6, 15), vy: rand(-38, -22),
              sway: rand(0, Math.PI * 2),
              size: rand(6, 10) * baseScale,
              alpha: campfire.steamStrength * 0.64,
              age: 0, life: rand(1.3, 2.2)
            })
          }
        }
      }
    } else if (campfire.justOutSmokeSec > 0) {
      campfire.justOutSmokeSec = Math.max(0, campfire.justOutSmokeSec - dt)
      smokeTimer -= dt
      if (smokeTimer <= 0) {
        smokeTimer = 0.45
        const fp = uvToScreen(cfCfg.u, cfCfg.v, xform)
        spawnParticle({
          kind: 'steam', layer: 'back',
          x: fp.x + rand(-6, 6), y: fp.y - 6,
          vx: rand(-6, 10), vy: rand(-26, -15),
          sway: rand(0, Math.PI * 2),
          size: rand(8, 13), alpha: 0.34,
          age: 0, life: rand(1.4, 2.1)
        })
      }
    }

    // 4. Steaming coffee mug strictly ON TOP of top-left corner of composer bar!
    mugSteamTimer -= dt
    if (mugSteamTimer <= 0 && currentLedge) {
      mugSteamTimer = rand(0.24, 0.38)
      const mug = getMugPos()
      spawnParticle({
        kind: 'steam', layer: 'front',
        x: mug.x - 1 + rand(-4, 4), y: mug.y - 38,
        vx: rand(-3, 7), vy: rand(-28, -18),
        sway: rand(0, Math.PI * 2),
        size: rand(7.5, 12),
        alpha: 0.60,
        age: 0, life: rand(1.4, 2.2)
      })
    }

    // 5. Companion hop physics helper
    const stepHop = c => {
      if (c.hopY > 0 || c.hopVel !== 0) {
        c.hopY += c.hopVel * dt
        c.hopVel -= 420 * dt
        if (c.hopY <= 0) { c.hopY = 0; c.hopVel = 0 }
      }
    }

    // ── Nous Girl: idle reading vs 4-frame working (Hermes AI ONLY!) vs 6-frame celebrating! ──
    const isWorkingMode = ['working', 'tool', 'subagent', 'responding', 'thinking'].includes(aiMode)
    const gPos = getGirlPos()
    const rPos = getRobotPos()
    girl.barX = gPos.x
    girl.barY = gPos.y
    robot.barX = rPos.x
    robot.barY = rPos.y
    if (girl.petTimer > 0) girl.petTimer = Math.max(0, girl.petTimer - dt)
    if (robot.petTimer > 0) robot.petTimer = Math.max(0, robot.petTimer - dt)
    stepHop(girl)
    stepHop(robot)

    const shouldStartCelebrate =
      !girl.celebrating &&
      (aiMode === 'celebrate' ||
        (girl.prevWorking && !isWorkingMode && !['error', 'approval', 'sleep', 'typing', 'sent'].includes(aiMode)))

    if (shouldStartCelebrate) {
      girl.celebrateUntil = clock + 5.2
      girl.celebrateTime = 0
      robot.celTime = 0
      girl.hopVel = 62
      robot.hopVel = 92
      if (girlVisible) spawnCelebrationBurst(girl.barX, girl.barY - 98, 14)
      if (robotVisible) spawnCelebrationBurst(robot.barX, robot.barY - 48, 8)
    }

    if (isWorkingMode) {
      girl.celebrateUntil = -1
      girl.celebrating = false
      girl.working = true
      girl.workTime += dt
      const wf = GIRL_WORK_SEQ[Math.floor(girl.workTime * 2.8) % GIRL_WORK_SEQ.length]
      girl.workFrame = wf
      girl.sawWorkFrames.add(wf)
    } else if (aiMode === 'celebrate' || clock < girl.celebrateUntil || girl.petTimer > 0) {
      girl.working = false
      girl.celebrating = true
      girl.celebrateTime += dt
      const cf = GIRL_CEL_SEQ[Math.floor(girl.celebrateTime * 3.0) % GIRL_CEL_SEQ.length]
      girl.celebrateFrame = cf
      girl.sawCelFrames.add(cf)
    } else {
      girl.working = false
      girl.celebrating = false
      // Gentle rhythmic dangling-leg swing (~1.15 Hz)
      girl.swingPhase += dt * 2.15
      const sw = Math.sin(girl.swingPhase)
      let frame = sw < -0.34 ? 0 : sw > 0.34 ? 2 : 1

      // Periodic book page turn!
      if (clock >= girl.nextFlipAt && clock > girl.blinkUntil) {
        girl.flipUntil = clock + 0.72
        girl.nextFlipAt = clock + rand(5.2, 8.2)
      }
      // Periodic serene natural eye blink!
      if (clock >= girl.nextBlinkAt && clock > girl.flipUntil) {
        girl.blinkUntil = clock + 0.22
        girl.nextBlinkAt = clock + rand(3.6, 6.2)
      }

      if (clock < girl.flipUntil) frame = 3
      else if (clock < girl.blinkUntil) frame = frame === 2 ? 5 : 4

      girl.idleFrame = frame
      girl.sawFrames.add(frame)
    }
    girl.prevWorking = isWorkingMode

    // ── Hermes Robot perched strictly ON TOP of far-right corner near white round button! ──
    robot.animTime += dt
    robot.celebrating = girl.celebrating || robot.petTimer > 0 || aiMode === 'celebrate' || aiMode === 'affection'

    if (robot.celebrating) {
      robot.clip = 'celebrate'
      robot.celTime += dt
      robot.celFrame = BOT_CEL_SEQ[Math.floor(robot.celTime * 3.2) % BOT_CEL_SEQ.length]
    } else if (aiMode === 'sleep') robot.clip = 'sleep'
    else if (aiMode === 'error' || aiMode === 'approval') robot.clip = 'error'
    else if (isWorkingMode) {
      robot.clip = 'work'
      robot.workTime += dt
      robot.workFrame = BOT_WORK_SEQ[Math.floor(robot.workTime * 2.8) % BOT_WORK_SEQ.length]
    } else {
      if (clock >= robot.nextBlinkAt) {
        robot.blinkUntil = clock + 0.24
        robot.nextBlinkAt = clock + rand(3.6, 6.4)
      }
      robot.clip = clock < robot.blinkUntil ? 'idle' : 'rest'
    }

    // 6. Night fireflies
    for (const f of fireflies) {
      f.phase += f.speed * dt
      f.u += (f.vx + Math.sin(f.phase * 0.7) * 0.006) * dt
      f.v += (f.vy + Math.cos(f.phase * 0.9) * 0.005) * dt
      if (f.u < 0.14) f.vx = Math.abs(f.vx)
      if (f.u > 0.86) f.vx = -Math.abs(f.vx)
      if (f.v < 0.55) f.vy = Math.abs(f.vy)
      if (f.v > 0.92) f.vy = -Math.abs(f.vy)
    }

    // 7. Seasonal weather
    const activeSeason = resolveSeason(seasonMode)
    if (activeSeason !== 'summer') {
      const windMult = activeSeason === 'winter' ? 0.55 : activeSeason === 'spring' ? 1.1 : 0.92
      const fallMult = activeSeason === 'winter' ? 0.80 : activeSeason === 'spring' ? 0.72 : 0.88
      for (const m of weatherMotes) {
        m.phase += m.swaySpeed * dt
        m.spin += m.spinSpeed * dt
        m.x += (m.driftX * windMult * m.depth + Math.sin(m.phase) * 0.013 * m.depth) * dt
        m.y += m.fallSpeed * fallMult * m.depth * dt
        if (m.y > 1.03) { m.y = -0.03; m.x = (m.x + 0.37) % 1 }
        if (m.x > 1.04) m.x -= 1.08
        if (m.x < -0.04) m.x += 1.08
      }
    }

    // 8. Soft particles step
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.age += dt
      if (p.age >= p.life) { particles.splice(i, 1); continue }
      if (p.sway !== undefined) { p.sway += dt * 2.2; p.x += Math.sin(p.sway) * 12 * dt }
      if (p.gravity) p.vy += p.gravity * dt
      if (p.rotVel) p.rot = (p.rot || 0) + p.rotVel * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.kind === 'ember') p.vy -= 8 * dt
    }
  }

  const drawSoftParticles = (ctx, layer) => {
    for (const p of particles) {
      if (p.layer !== layer) continue
      const t = clamp(p.age / p.life, 0, 1)
      if (p.kind === 'steam') {
        const fade = t < 0.2 ? t / 0.2 : Math.pow(1 - (t - 0.2) / 0.8, 1.5)
        const rad = p.size * (0.65 + t * 1.45)
        const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, rad)
        g.addColorStop(0, `rgba(248, 250, 252, ${(p.alpha * fade).toFixed(3)})`)
        g.addColorStop(1, 'rgba(248, 250, 252, 0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2)
        ctx.fill()
      } else if (p.kind === 'ember') {
        ctx.fillStyle = p.color
        ctx.globalAlpha = 1 - t
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * (1 - t * 0.4), 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1
      } else if (p.kind === 'heart') {
        ctx.save()
        ctx.globalAlpha = 1 - t
        ctx.fillStyle = '#FF6B8B'
        ctx.font = 'bold 14px system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('♥', p.x, p.y)
        ctx.restore()
      } else if (p.kind === 'sparkle') {
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot || 0)
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.95
        const sr = p.size
        ctx.fillStyle = p.color || '#FFE27A'
        ctx.beginPath()
        ctx.moveTo(0, -sr); ctx.lineTo(sr * 0.28, -sr * 0.28)
        ctx.lineTo(sr, 0); ctx.lineTo(sr * 0.28, sr * 0.28)
        ctx.lineTo(0, sr); ctx.lineTo(-sr * 0.28, sr * 0.28)
        ctx.lineTo(-sr, 0); ctx.lineTo(-sr * 0.28, -sr * 0.28)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      } else if (p.kind === 'confetti') {
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot || 0)
        ctx.globalAlpha = 1 - t
        ctx.fillStyle = p.color || '#FFB8CF'
        ctx.fillRect(-p.size * 0.55, -p.size * 0.3, p.size * 1.1, p.size * 0.6)
        ctx.restore()
      }
    }
  }

  // ── Back Canvas Paint ─────────────────────────────────────────────────────
  const paintBackground = () => {
    bg.setTransform(dpr, 0, 0, dpr, 0, 0)
    bg.clearRect(0, 0, W, H)

    const sky = computeSkyWeights(skyMode, dark)
    const activeSeason = resolveSeason(seasonMode)
    const xform = getSceneryTransform()
    const baseScale = clamp(W / 1344, 0.72, 1.32)

    // 1. Full-res 1344x756 seasonal diorama
    bg.imageSmoothingEnabled = true
    bg.imageSmoothingQuality = 'high'
    const scene = sceneImage(activeSeason, sky)
    if (scene) bg.drawImage(scene, xform.drawX, xform.drawY, xform.drawW, xform.drawH)

    // 2. Seamless Flowing Resin River (WebGL dual-phase flow advection!)
    if (riverRenderer && scene) {
      const riverCanvas = riverRenderer.update(scene, skyCacheVersion, clock, {
        nightness: sky.nightness, sunsetness: sky.sunsetness, winter: activeSeason === 'winter'
      })
      if (riverCanvas) {
        const b = riverRenderer.bounds
        const p0 = uvToScreen(b.u0, b.v0, xform)
        const p1 = uvToScreen(b.u1, b.v1, xform)
        bg.drawImage(riverCanvas, p0.x, p0.y, p1.x - p0.x, p1.y - p0.y)
      }
    }

    // 3. Night sky: crisp round sparkling white stars (zero constellation lines!)
    if (sky.nightness > 0.25) {
      const na = clamp((sky.nightness - 0.25) / 0.75, 0, 1)
      bg.save()
      for (const s of stars) {
        const wave = 0.5 + 0.5 * Math.sin(clock * s.speed + s.phase)
        const tw = 0.42 + 0.58 * Math.pow(wave, 1.35)
        const p = uvToScreen(s.u, s.v, xform)
        const glowR = s.r * (3.6 + tw * 2.4) * baseScale
        const halo = bg.createRadialGradient(p.x, p.y, 0.3, p.x, p.y, glowR)
        halo.addColorStop(0, `rgba(255, 255, 255, ${(tw * na * 0.62).toFixed(3)})`)
        halo.addColorStop(0.38, `rgba(210, 232, 255, ${(tw * na * 0.22).toFixed(3)})`)
        halo.addColorStop(1, 'rgba(200, 224, 255, 0)')
        bg.fillStyle = halo
        bg.beginPath()
        bg.arc(p.x, p.y, glowR, 0, Math.PI * 2)
        bg.fill()

        // Delicate 4-point sparkle glint on a few hero stars when peaking
        if (s.sparkle && tw > 0.65) {
          const sp = clamp((tw - 0.65) / 0.35, 0, 1) * na
          const arm = s.r * (2.8 + sp * 3.8) * baseScale
          bg.strokeStyle = `rgba(255, 255, 255, ${(sp * 0.68).toFixed(3)})`
          bg.lineWidth = Math.max(0.75, 0.9 * baseScale)
          bg.beginPath()
          bg.moveTo(p.x - arm, p.y); bg.lineTo(p.x + arm, p.y)
          bg.moveTo(p.x, p.y - arm); bg.lineTo(p.x, p.y + arm)
          bg.stroke()
        }

        // Crisp pure-white round star dot core
        const coreR = s.r * (0.85 + 0.22 * tw) * baseScale
        bg.fillStyle = `rgba(255, 255, 255, ${clamp((0.55 + 0.45 * tw) * na, 0, 1).toFixed(3)})`
        bg.beginPath()
        bg.arc(p.x, p.y, coreR, 0, Math.PI * 2)
        bg.fill()
      }
      bg.restore()
    }

    // 4. Wind-swaying hanging biscuit stars & crescent moon
    if (propsImg) {
      for (const o of ornaments) {
        const pv = uvToScreen(o.u, o.v, xform)
        const lenPx = o.stringLen * xform.drawH
        const endX = pv.x + Math.sin(o.angle) * lenPx
        const endY = pv.y + Math.cos(o.angle) * lenPx
        const col = o.kind === 'moon' ? 3 : 2
        const ornScale = 0.29 * o.scale * cellNorm * baseScale

        if (sky.nightness > 0.25 || sky.sunsetness > 0.4) {
          const gStr = Math.max(sky.nightness * 0.42, sky.sunsetness * 0.22)
          const g = bg.createRadialGradient(endX, endY + 14 * baseScale, 2, endX, endY + 14 * baseScale, 32 * baseScale)
          g.addColorStop(0, `rgba(255, 224, 130, ${gStr.toFixed(3)})`)
          g.addColorStop(1, 'rgba(255, 200, 90, 0)')
          bg.fillStyle = g
          bg.beginPath()
          bg.arc(endX, endY + 14 * baseScale, 32 * baseScale, 0, Math.PI * 2)
          bg.fill()
        }

        bg.save()
        bg.strokeStyle = sky.nightness > 0.5 ? 'rgba(215, 200, 178, 0.58)' : 'rgba(92, 74, 56, 0.72)'
        bg.lineWidth = Math.max(1, 1.3 * baseScale)
        bg.beginPath()
        bg.moveTo(pv.x, pv.y); bg.lineTo(endX, endY + 2 * baseScale)
        bg.stroke()
        bg.restore()

        drawSmoothCell(bg, propsImg, cellSize, col, endX, endY, {
          scale: ornScale, rotation: -o.angle * 0.92, anchor: 'top', pivotOffsetY: 12
        })
      }
    }

    // 5. Realistic Campfire + Grounded 3-Legged Tripod Kettle!
    const fp = uvToScreen(cfCfg.u, cfCfg.v, xform)
    const tpBase = uvToScreen(cfCfg.u, cfCfg.tripodBaseV, xform)
    const tpSize = tripodCellSize * cfCfg.tripodScale * baseScale

    if (hoverCampfire) {
      bg.save()
      bg.strokeStyle = 'rgba(255, 212, 110, 0.68)'
      bg.lineWidth = 2
      bg.beginPath()
      bg.ellipse(fp.x, fp.y + 4 * baseScale, 48 * baseScale, 19 * baseScale, 0, 0, Math.PI * 2)
      bg.stroke()
      bg.restore()
    }

    // 5a. Rich grounded contact AO pads + directional cast leg shadows (matching upper-left key light!)
    const shadowMult = (1.0 - sky.nightness * 0.32) * (activeSeason === 'winter' ? 0.85 : 1.0)
    bg.save()
    for (let i = 0; i < (tripodAnchors.feet || []).length; i++) {
      const foot = tripodAnchors.feet[i]
      const fx = tpBase.x + (foot.u - 0.5) * tpSize
      const fy = tpBase.y - (1.0 - foot.v) * tpSize
      const isRearLeg = i === 1

      // Directional soft cast shadow stretching diagonally right-and-slightly-down across dirt/stones
      const shLenX = (isRearLeg ? 12 : 20) * baseScale
      const shLenY = (isRearLeg ? 4 : 6.5) * baseScale
      const shGrad = bg.createLinearGradient(fx, fy, fx + shLenX, fy + shLenY)
      shGrad.addColorStop(0, `rgba(14, 10, 6, ${(0.36 * shadowMult).toFixed(3)})`)
      shGrad.addColorStop(1, 'rgba(14, 10, 6, 0)')
      bg.strokeStyle = shGrad
      bg.lineWidth = (isRearLeg ? 3.2 : 4.4) * baseScale
      bg.lineCap = 'round'
      bg.beginPath()
      bg.moveTo(fx, fy + 0.5 * baseScale)
      bg.lineTo(fx + shLenX, fy + shLenY)
      bg.stroke()

      // Smooth radial AO contact shadow (zero hard flat ellipse edge!)
      const aoR = 11.5 * baseScale
      bg.save()
      bg.translate(fx + 0.6 * baseScale, fy + 1.0 * baseScale)
      bg.scale(1.0, 0.38)
      const ao = bg.createRadialGradient(0, 0, 0.5 * baseScale, 0, 0, aoR)
      ao.addColorStop(0, `rgba(10, 7, 4, ${(0.72 * shadowMult).toFixed(3)})`)
      ao.addColorStop(0.45, `rgba(12, 8, 5, ${(0.38 * shadowMult).toFixed(3)})`)
      ao.addColorStop(1, 'rgba(12, 8, 5, 0)')
      bg.fillStyle = ao
      bg.beginPath()
      bg.arc(0, 0, aoR, 0, Math.PI * 2)
      bg.fill()
      bg.restore()
    }
    bg.restore()

    // 5b. Organic shadow under kettle on logs when unlit
    if (!campfire.lit) {
      const bx = tpBase.x + (tripodAnchors.belly.u - 0.5) * tpSize
      bg.fillStyle = `rgba(12, 9, 6, ${(0.38 * shadowMult).toFixed(3)})`
      bg.beginPath()
      bg.ellipse(bx + 4 * baseScale, fp.y + 5 * baseScale, 24 * baseScale, 8.5 * baseScale, 0, 0, Math.PI * 2)
      bg.fill()
    }

    // 5c. True 3D depth-layered campfire: back glow -> scene-lit tripod/kettle -> front wrapping flames!
    let fireCanvas = null
    let fireInt = 1
    let flicker = 1
    const fw = 76 * baseScale
    const fh = 88 * baseScale
    const fireX = fp.x - fw * 0.5
    const fireY = fp.y + (cfCfg.fireOffsetY ?? -4) * baseScale - fh + 26 * baseScale

    if (campfire.lit) {
      const remainSec = Math.max(0, (campfire.endsAtMs - nowMs()) / 1000)
      fireInt = remainSec < 10 ? remainSec / 10 : 1
      flicker = 0.88 + 0.12 * Math.sin(clock * 13.0) + 0.06 * Math.cos(clock * 21.0)
      const nightBoost = 0.48 + 0.52 * sky.nightness
      const rad = 132 * baseScale * flicker
      const g = bg.createRadialGradient(fp.x, fp.y - 4 * baseScale, 4 * baseScale, fp.x, fp.y - 4 * baseScale, rad)
      g.addColorStop(0, `rgba(255, 198, 92, ${(0.52 * fireInt * nightBoost * flicker).toFixed(3)})`)
      g.addColorStop(0.45, `rgba(255, 114, 34, ${(0.28 * fireInt * nightBoost * flicker).toFixed(3)})`)
      g.addColorStop(1, 'rgba(255, 72, 16, 0)')
      bg.fillStyle = g
      bg.beginPath()
      bg.arc(fp.x, fp.y - 4 * baseScale, rad, 0, Math.PI * 2)
      bg.fill()

      // Soft curved glowing ember bed tucked cleanly inside the crossed logs
      const coal = bg.createRadialGradient(fp.x, fp.y + 4 * baseScale, 2 * baseScale, fp.x, fp.y + 4 * baseScale, 28 * baseScale)
      coal.addColorStop(0, `rgba(255, 224, 130, ${(0.78 * fireInt).toFixed(3)})`)
      coal.addColorStop(0.55, `rgba(255, 96, 22, ${(0.48 * fireInt).toFixed(3)})`)
      coal.addColorStop(1, 'rgba(200, 32, 8, 0)')
      bg.fillStyle = coal
      bg.beginPath()
      bg.ellipse(fp.x, fp.y + 4 * baseScale, 30 * baseScale, 11 * baseScale, 0, 0, Math.PI * 2)
      bg.fill()

      // Back-layer volumetric fire behind the kettle & tripod (full organic flames, zero hard cut!)
      fireCanvas = fireRenderer.update(clock, fireInt)
      if (fireCanvas) {
        bg.save()
        bg.globalCompositeOperation = 'screen'
        bg.globalAlpha = 0.88
        bg.drawImage(fireCanvas, fireX, fireY, fw, fh)
        bg.restore()
      }
    }

    // 5d. Scene-matched 3-legged iron tripod suspending compact pewter kettle!
    if (tripodImg) {
      const litTripod = getLitTripodCanvas(sky, campfire.lit, flicker)
      drawSmoothCell(bg, litTripod, tripodCellSize, 0, tpBase.x, tpBase.y, {
        scale: cfCfg.tripodScale * baseScale,
        anchor: 'bottom'
      })
    }

    // 5e. Soft radial firelight core in the logs (no hard rect clip!) so the rear leg blends
    //     naturally into the blazing fire while keeping the kettle belly silhouette razor clean!
    if (campfire.lit && fireCanvas) {
      const fcX = fp.x
      const fcY = fp.y + 1 * baseScale
      const coreR = 26 * baseScale * flicker
      bg.save()
      bg.globalCompositeOperation = 'screen'
      const fcGrad = bg.createRadialGradient(fcX, fcY, 2 * baseScale, fcX, fcY, coreR)
      fcGrad.addColorStop(0, `rgba(255, 224, 138, ${(0.88 * fireInt).toFixed(3)})`)
      fcGrad.addColorStop(0.45, `rgba(255, 136, 38, ${(0.62 * fireInt).toFixed(3)})`)
      fcGrad.addColorStop(0.80, `rgba(235, 68, 16, ${(0.22 * fireInt).toFixed(3)})`)
      fcGrad.addColorStop(1, 'rgba(200, 32, 8, 0)')
      bg.fillStyle = fcGrad
      bg.beginPath()
      bg.ellipse(fcX, fcY, coreR, coreR * 0.72, 0, 0, Math.PI * 2)
      bg.fill()
      bg.restore()
    }

    // 6. Back-layer particles (kettle steam, embers, smoke)
    drawSoftParticles(bg, 'back')

    // 7. Night fireflies
    if (sky.nightness > 0.35 && activeSeason !== 'winter') {
      const fStr = clamp((sky.nightness - 0.35) / 0.65, 0, 1)
      for (const f of fireflies) {
        const p = uvToScreen(f.u, f.v, xform)
        const gl = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(f.phase))
        const r = 10 * gl
        const grad = bg.createRadialGradient(p.x, p.y, 1, p.x, p.y, r)
        grad.addColorStop(0, `rgba(255, 240, 150, ${(gl * fStr * 0.85).toFixed(3)})`)
        grad.addColorStop(1, 'rgba(255, 210, 80, 0)')
        bg.fillStyle = grad
        bg.beginPath()
        bg.arc(p.x, p.y, r, 0, Math.PI * 2)
        bg.fill()
      }
    }

    // 8. Seasonal weather
    if (activeSeason !== 'summer') {
      bg.save()
      const count = activeSeason === 'winter' ? 66 : activeSeason === 'spring' ? 42 : 34
      for (let i = 0; i < count; i++) {
        const m = weatherMotes[i]
        const px = m.x * W
        const py = m.y * H
        const alpha = (0.48 + m.depth * 0.44) * (0.72 + 0.28 * dimLevel)
        if (activeSeason === 'spring') {
          const cols = ['#FFB8CF', '#FFD6E5', '#FF9EB8', '#FFF0F5']
          bg.save(); bg.globalAlpha = alpha; bg.translate(px, py); bg.rotate(Math.sin(m.phase) * 0.8)
          bg.fillStyle = cols[m.tint]; bg.beginPath(); bg.ellipse(0, 0, 3.6 + m.depth * 2.2, 2.0 + m.depth * 1.1, 0, 0, Math.PI * 2); bg.fill(); bg.restore()
        } else if (activeSeason === 'autumn') {
          const cols = ['#C9782F', '#DF9D38', '#9F5224', '#8A863E']
          bg.save(); bg.globalAlpha = alpha; bg.translate(px, py); bg.rotate(m.spin * 0.4)
          bg.fillStyle = cols[m.tint]; bg.beginPath(); bg.ellipse(0, 0, 4.4 + m.depth * 2.2, 2.4 + m.depth * 1.3, 0, 0, Math.PI * 2); bg.fill(); bg.restore()
        } else {
          const r = 1.4 + m.depth * 2.4
          bg.globalAlpha = alpha * 0.9
          bg.fillStyle = sky.nightness > 0.55 ? '#DCEBFF' : '#FFFFFF'
          bg.beginPath(); bg.arc(px, py, r, 0, Math.PI * 2); bg.fill()
        }
      }
      bg.restore()
    }

    // 9. Neutral readability veil
    const veilStrength = clamp(1 - dimLevel, 0, 0.90)
    if (veilStrength > 0.01) {
      bg.save()
      const r = dark ? 8 : 247, g = dark ? 9 : 245, b = dark ? 13 : 240
      const barStop = currentLedge ? clamp(currentLedge.y / Math.max(1, H), 0.52, 0.92) : 0.86
      const grad = bg.createLinearGradient(0, 0, 0, H)
      grad.addColorStop(0.0, `rgba(${r},${g},${b},${clamp(veilStrength * 1.02, 0, 0.88).toFixed(3)})`)
      grad.addColorStop(clamp(barStop - 0.18, 0.36, 0.72), `rgba(${r},${g},${b},${clamp(veilStrength * 0.90, 0, 0.78).toFixed(3)})`)
      grad.addColorStop(barStop, `rgba(${r},${g},${b},${clamp(veilStrength * 0.78, 0, 0.68).toFixed(3)})`)
      grad.addColorStop(1.0, `rgba(${r},${g},${b},${clamp(veilStrength * 0.36, 0, 0.34).toFixed(3)})`)
      bg.fillStyle = grad
      bg.fillRect(0, 0, W, H)
      bg.restore()
    }
  }

  // ── Front Canvas Paint (ALL elements strictly anchored to composer TOP edge!) ─
  const paintForeground = (force = true) => {
    const hasFrontSteam = particles.some(p => p.layer === 'front')
    updateLedge()
    const key = hasFrontSteam || girlVisible || robotVisible
      ? null
      : [currentLedge?.leftX, currentLedge?.y, currentLedge?.width, hoverMug, panelOpen, Boolean(propsImg)].join(':')
    if (!force && key !== null && key === frontKey) return
    frontKey = key

    fg.setTransform(dpr, 0, 0, dpr, 0, 0)
    fg.clearRect(0, 0, W, H)

    // 1. Steaming white ceramic coffee mug strictly ON TOP of top-left edge!
    const mug = getMugPos()
    if (propsImg) {
      if (hoverMug || panelOpen) {
        const g = fg.createRadialGradient(mug.x, mug.y - 18, 3, mug.x, mug.y - 18, 32)
        g.addColorStop(0, 'rgba(255, 214, 138, 0.48)')
        g.addColorStop(1, 'rgba(255, 200, 110, 0)')
        fg.fillStyle = g
        fg.beginPath(); fg.arc(mug.x, mug.y - 18, 32, 0, Math.PI * 2); fg.fill()
      }
      fg.fillStyle = 'rgba(12, 10, 8, 0.34)'
      fg.beginPath(); fg.ellipse(mug.x, mug.y, 16, 4.5, 0, 0, Math.PI * 2); fg.fill()
      drawSmoothCell(fg, propsImg, cellSize, 1, mug.x, mug.y + 1, {
        scale: (hoverMug || panelOpen ? 0.29 : 0.27) * cellNorm,
        anchor: 'bottom'
      })
    }

    // 2. Nous Girl — IDLE (reading on bar), WORKING (6-frame 3/4 desk), OR CELEBRATING (6-frame joyful desk!)
    if (girlVisible) {
      if (girl.celebrating && girlCelImg) {
        fg.fillStyle = 'rgba(10, 8, 6, 0.38)'
        fg.beginPath()
        fg.ellipse(girl.barX, girl.barY, 50, 6.2, 0, 0, Math.PI * 2)
        fg.fill()
        // Warm celebratory golden aura behind her!
        const cg = fg.createRadialGradient(girl.barX, girl.barY - 76, 6, girl.barX, girl.barY - 76, 64)
        cg.addColorStop(0, 'rgba(255, 224, 128, 0.26)')
        cg.addColorStop(1, 'rgba(255, 198, 92, 0)')
        fg.fillStyle = cg
        fg.beginPath(); fg.arc(girl.barX, girl.barY - 76, 64, 0, Math.PI * 2); fg.fill()

        drawSmoothCell(fg, girlCelImg, workCellSize, girl.celebrateFrame, girl.barX, girl.barY + 2, {
          scale: 0.66,
          hopY: girl.hopY * 0.45,
          anchor: 'bottom'
        })
      } else if (girl.working && girlWorkImg) {
        // Working mode: chair + wooden desk + laptop typing vignette strictly ABOVE the bar top edge (ZERO overhang!)
        fg.fillStyle = 'rgba(10, 8, 6, 0.38)'
        fg.beginPath()
        fg.ellipse(girl.barX, girl.barY, 48, 6, 0, 0, Math.PI * 2)
        fg.fill()
        // Subtle warm/cool screen reflection aura above laptop side
        const lg = fg.createRadialGradient(girl.barX - 18, girl.barY - 68, 4, girl.barX - 18, girl.barY - 68, 44)
        lg.addColorStop(0, 'rgba(148, 224, 255, 0.22)')
        lg.addColorStop(1, 'rgba(120, 190, 255, 0)')
        fg.fillStyle = lg
        fg.beginPath(); fg.arc(girl.barX - 18, girl.barY - 68, 44, 0, Math.PI * 2); fg.fill()

        drawSmoothCell(fg, girlWorkImg, workCellSize, girl.workFrame, girl.barX, girl.barY + 2, {
          scale: 0.66,
          hopY: girl.hopY,
          anchor: 'bottom'
        })
      } else if (girlIdleImg) {
        // Idle mode: skirt flush on top border, crossed dangling legs swinging gracefully, page turns & blinks!
        fg.fillStyle = 'rgba(10, 8, 6, 0.34)'
        fg.beginPath()
        fg.ellipse(girl.barX, girl.barY, 22, 4.8, 0, 0, Math.PI * 2)
        fg.fill()
        drawSmoothCell(fg, girlIdleImg, idleCellSize, girl.idleFrame, girl.barX, girl.barY + 50, {
          scale: 0.62,
          hopY: girl.hopY,
          anchor: 'bottom'
        })
      }
    }

    // 3. Hermes Robot strictly ON TOP of far-right corner near white round voice button!
    if (robotVisible && botImg) {
      fg.fillStyle = 'rgba(10, 8, 6, 0.34)'
      fg.beginPath(); fg.ellipse(robot.barX, robot.barY, 17, 4.2, 0, 0, Math.PI * 2); fg.fill()
      if (robot.clip === 'celebrate' && botCelImg) {
        drawSmoothCell(fg, botCelImg, cellSize, robot.celFrame, robot.barX, robot.barY + 2, {
          scale: 0.56 * cellNorm,
          hopY: robot.hopY,
          anchor: 'bottom'
        })
      } else if (robot.clip === 'work' && botWorkImg) {
        drawSmoothCell(fg, botWorkImg, cellSize, robot.workFrame, robot.barX, robot.barY + 2, {
          scale: 0.56 * cellNorm,
          hopY: robot.hopY,
          anchor: 'bottom'
        })
      } else {
        const frame = resolveClipFrame(robot.def.clips[robot.clip] || robot.def.clips.rest, robot.animTime)
        drawSmoothCell(fg, botImg, cellSize, frame, robot.barX, robot.barY + 2, {
          scale: 0.54 * cellNorm,
          hopY: robot.hopY,
          anchor: 'bottom'
        })
      }
    }

    // 4. Rising coffee mug steam & pet hearts
    drawSoftParticles(fg, 'front')
  }

  // ── Input Handlers ────────────────────────────────────────────────────────
  const onMove = event => {
    if (focused && !active && running && animateEnabled) present()
    if (W > 0 && H > 0) {
      targetParallaxX = clamp((event.clientX / W - 0.5) * -10, -7, 7)
      targetParallaxY = clamp((event.clientY / H - 0.5) * -6, -4, 4)

      const xform = getSceneryTransform()
      const fp = uvToScreen(cfCfg.u, cfCfg.v, xform)
      hoverCampfire = Math.abs(event.clientX - fp.x) < 52 && Math.abs(event.clientY - fp.y) < 52

      const mug = getMugPos()
      hoverMug = Math.abs(event.clientX - mug.x) < 28 && event.clientY >= mug.y - 46 && event.clientY <= mug.y + 8
    }
  }

  const onDown = event => {
    present()
    if (event.button !== 0 || !running) return
    const mx = event.clientX
    const my = event.clientY
    const target = event.target instanceof Element ? event.target : null
    if (panelOpen && panelEl && target && panelEl.contains(target)) return

    const mug = getMugPos()
    if (Math.abs(mx - mug.x) < 28 && my >= mug.y - 46 && my <= mug.y + 8) {
      togglePanel()
      return
    }
    if (panelOpen) { closePanel(); return }

    // Pet Nous Girl or Hermes Robot perched on the bar!
    if (girlVisible && Math.abs(mx - girl.barX) < 52 && my >= girl.barY - 126 && my <= girl.barY + 46) {
      girl.petTimer = 2.0; girl.hopVel = 78
      spawnParticle({ kind: 'heart', layer: 'front', x: girl.barX, y: girl.barY - (girl.working ? 132 : 84), vx: rand(-6, 6), vy: -24, age: 0, life: 1.2 })
      ensureLoop(); return
    }
    if (robotVisible && Math.abs(mx - robot.barX) < 30 && my >= robot.barY - 68 && my <= robot.barY + 10) {
      robot.petTimer = 2.0; robot.hopVel = 82
      spawnParticle({ kind: 'heart', layer: 'front', x: robot.barX, y: robot.barY - 64, vx: rand(-6, 6), vy: -24, age: 0, life: 1.2 })
      ensureLoop(); return
    }

    if (target && target.closest(INTERACTIVE_UI)) return

    // Click campfire stone ring / tripod -> toggle fire!
    const fp = uvToScreen(cfCfg.u, cfCfg.v, getSceneryTransform())
    if (Math.abs(mx - fp.x) < 56 && Math.abs(my - fp.y) < 58) {
      toggleCampfire()
    }
  }

  const onKey = event => {
    present()
    if (event.key === 'Escape' && panelOpen) { closePanel(); return }
    if (!running) return
    if (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Enter') {
      activityBridge.notifyTyping()
      ensureLoop()
    }
  }

  const stopLoop = () => {
    loopGen += 1; nextPaint = remainder = 0
    if (raf) { cancelAnimationFrame(raf); raf = 0 }
  }
  const scheduleFrame = () => {
    const gen = loopGen
    raf = requestAnimationFrame(now => frame(now, gen))
  }
  const checkPresence = now => {
    const quiet = (now - seen) / 1000
    const fxActive = activityBridge.isAiActive(now) || campfire.lit || girl.celebrating || robot.celebrating || particles.length > 0
    active = animateEnabled && (quiet < (focused ? 90 : 4) || (focused && fxActive))
  }

  const frame = (now, gen) => {
    if (gen !== loopGen) return
    raf = 0
    if (destroyed || !running || !active) { lastFrame = 0; lastBgDraw = 0; return }
    const interval = 1000 / (focused ? 60 : 12)
    if (now + 0.25 < nextPaint) { scheduleFrame(); return }
    nextPaint = (nextPaint && now - nextPaint < interval ? nextPaint : now) + interval
    const dt = lastFrame ? Math.min(0.1, Math.max(0, now - lastFrame) / 1000) : 1 / 60
    lastFrame = now
    inFrame = true
    try {
      remainder += dt
      while (remainder >= 1 / 60) { clock += 1 / 60; step(1 / 60); remainder -= 1 / 60 }
      const fast = activityBridge.isAiActive(now) || campfire.lit || Math.abs(dimLevel - targetDim) > 0.01
      const bgInterval = 1000 / (fast ? 30 : 20) - 0.5
      if (!lastBgDraw || now - lastBgDraw >= bgInterval) { lastBgDraw = now; paintBackground() }
      paintForeground(false)
    } catch (err) {
      console.warn(`[${themeConfig.id}] frame error recovered:`, err)
    } finally {
      inFrame = false
    }
    if (gen === loopGen && !destroyed && running && active) scheduleFrame()
  }

  const ensureLoop = () => {
    if (!destroyed && running && active && !raf && !inFrame) { lastFrame = 0; lastBgDraw = 0; scheduleFrame() }
  }
  const renderStill = () => { updateLedge(); dimLevel = targetDim; paintBackground(); paintForeground(true) }
  const play = () => {
    stopLoop(); clearInterval(idleTimer); idleTimer = 0
    running = !motion.matches && !document.hidden
    active = animateEnabled && running
    if (running && focused) seen = performance.now()
    renderStill()
    if (running) {
      idleTimer = setInterval(() => {
        checkPresence(performance.now())
        if (!active && raf) stopLoop()
        else if (active && !raf) ensureLoop()
      }, 1000)
      ensureLoop()
    }
  }
  const resize = () => {
    W = window.innerWidth; H = window.innerHeight
    dpr = Math.min(2, window.devicePixelRatio || 1)
    bgCanvas.width = Math.round(W * dpr); bgCanvas.height = Math.round(H * dpr)
    front.width = Math.round(W * dpr); front.height = Math.round(H * dpr)
    updateLedge(); positionPanel(); frontKey = null; renderStill()
  }
  const readGround = () => {
    const fb = dark ? '#0D0E12' : '#F6F3EC'
    const p = document.createElement('i')
    p.style.cssText = `position:absolute;width:0;height:0;visibility:hidden;color:var(--ui-bg-chrome, ${fb})`
    document.body.append(p)
    const col = getComputedStyle(p).color; p.remove()
    return col || fb
  }

  const onFocus = () => { focused = true; present() }
  const onBlur = () => { focused = false }
  const onVis = () => play()
  const onMotion = () => play()
  const ownResizeObserver = new ResizeObserver(() => { if (!destroyed) resize() })

  window.addEventListener('resize', resize)
  window.addEventListener('focus', onFocus)
  window.addEventListener('blur', onBlur)
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('pointerdown', onDown, true)
  window.addEventListener('keydown', onKey, true)
  document.addEventListener('visibilitychange', onVis)
  motion.addEventListener('change', onMotion)
  ownResizeObserver.observe(bgCanvas)

  resize()
  groundCss = readGround()
  play()

  Promise.all([
    loadImage(assets.sprites?.nous_girl),
    loadImage(assets.sprites?.girl_idle),
    loadImage(assets.sprites?.girl_work),
    loadImage(assets.sprites?.girl_celebrate),
    loadImage(assets.sprites?.tripod_kettle),
    loadImage(assets.sprites?.hermes_robot),
    loadImage(assets.sprites?.robot_work),
    loadImage(assets.sprites?.robot_celebrate),
    loadImage(assets.sprites?.props),
    loadImage(assets.bgDay),
    loadImage(assets.bgSunset),
    loadImage(assets.bgNight),
    loadImage(assets.river?.mask),
    loadImage(assets.river?.flow),
    loadImage(assets.river?.noise)
  ])
    .then(([gIm, giIm, gwIm, gcIm, tpIm, bIm, bwIm, bcIm, pIm, dIm, sIm, nIm, rmIm, rfIm, rnIm]) => {
      if (destroyed) return
      girlImg = gIm; girlIdleImg = giIm; girlWorkImg = gwIm; girlCelImg = gcIm; tripodImg = tpIm
      botImg = bIm; botWorkImg = bwIm; botCelImg = bcIm; propsImg = pIm; bgDayImg = dIm; bgSunsetImg = sIm; bgNightImg = nIm
      if (rmIm && rfIm && rnIm) {
        riverRenderer = createRiverRenderer({
          riverBounds: assets.meta?.riverBounds,
          maskImg: rmIm, flowImg: rfIm, noiseImg: rnIm
        })
      }
      frontKey = null
      renderStill()
    })
    .catch(err => { console.warn(`[${themeConfig.id}] asset load warning:`, err) })

  return {
    wake() { present(); ensureLoop() },
    refresh() {
      const nextDark = root.classList.contains('dark')
      const nextGround = readGround()
      if (nextDark !== dark || nextGround !== groundCss) {
        dark = nextDark; groundCss = nextGround
        skyCache = null; skyCacheVersion += 1
        syncPanelVisuals()
      }
      renderStill()
    },
    setAnimate(on) { animateEnabled = Boolean(on); syncPanelVisuals(); play() },
    setSeasonMode(mode) { seasonMode = mode; evictUnusedSeasons(resolveSeason(seasonMode)); syncPanelVisuals(); renderStill() },
    setSkyMode(mode) { skyMode = mode; skyCache = null; skyCacheVersion += 1; syncPanelVisuals(); renderStill() },
    setVeilStyle(style) { veilStyle = style; syncPanelVisuals(); renderStill() },
    toggleCampfire,
    lightCampfire: () => setCampfireLit(true, true),
    extinguishCampfire: () => setCampfireLit(false, false),
    openPanel, closePanel, togglePanel,
    syncLocaleUi: () => syncPanelVisuals(),
    fastForward(seconds) {
      const totalSec = Math.max(0, Number(seconds) || 0)
      simTimeOffsetMs += totalSec * 1000
      const steps = Math.min(280, Math.ceil(totalSec / 0.05))
      const stepDt = steps > 0 ? Math.min(0.1, totalSec / steps) : 0
      for (let i = 0; i < steps; i++) { clock += stepDt; step(stepDt) }
      renderStill()
    },
    inspectState() {
      const mug = getMugPos()
      return {
        seasonMode, skyMode, veilStyle, animateEnabled,
        campfireLit: campfire.lit,
        campfireRemainingMs: campfire.lit ? Math.max(0, campfire.endsAtMs - nowMs()) : 0,
        kettleSteamStrength: campfire.steamStrength,
        fireMode: fireRenderer.getMode(),
        riverMode: riverRenderer?.getMode() || 'none',
        ledgeY: currentLedge?.y ?? 0,
        ledgeTracked: Boolean(currentLedge?.tracked),
        mugPos: mug,
        girlPos: { x: girl.barX, y: girl.barY },
        robotPos: { x: robot.barX, y: robot.barY },
        girlWorking: girl.working,
        girlCelebrating: girl.celebrating,
        girlIdleFrame: girl.idleFrame,
        girlWorkFrame: girl.workFrame,
        girlCelFrame: girl.celebrateFrame,
        girlSeenIdleFrames: Array.from(girl.sawFrames).sort(),
        girlSeenWorkFrames: Array.from(girl.sawWorkFrames).sort(),
        girlSeenCelFrames: Array.from(girl.sawCelFrames).sort(),
        robotClip: robot.clip,
        robotCelebrating: robot.celebrating,
        robotWorkFrame: robot.workFrame,
        robotCelFrame: robot.celFrame,
        ornamentAngles: ornaments.map(o => Number(o.angle.toFixed(5))),
        steamParticleCount: particles.filter(p => p.kind === 'steam' && p.layer === 'back').length,
        mugSteamCount: particles.filter(p => p.kind === 'steam' && p.layer === 'front').length
      }
    },
    destroy() {
      destroyed = true
      stopLoop(); clearInterval(idleTimer); clearInterval(panelTimerInterval)
      ownResizeObserver.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
      document.removeEventListener('visibilitychange', onVis)
      motion.removeEventListener('change', onMotion)
      riverRenderer?.dispose(); riverRenderer = null
      fireRenderer.dispose()
      tripodTintCanvas.width = 0; tripodTintCanvas.height = 0
      seasonalSkyImages.clear()
      panelEl?.remove(); panelEl = null
      back.remove(); front.remove()
    }
  }
}
