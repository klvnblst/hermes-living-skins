/* ── Hermes Living Skins — Pixel-4K Dual-Canvas Living World Stage ───────── */

import { drawAtlasSprite } from './animation.js'
import { createCompanion, stepCompanions } from './behavior.js'
import { createInteractionDirector } from './interactions.js'
import { createParticleSystem } from './particles.js'
import { BADGE_DEFS, formatCompactNumber } from './progression.js'
import { resolveSeason } from './seasons.js'
import { computeSkyWeights } from './time-cycle.js'
import { clamp, coverTransform, easeOutCubic, lerp, loadImage, mulberry32, pointInPoly, rand, screenToUv, uvToScreen } from './utils.js'

import { watchChatLayout } from './chat-layout.js'

const COMPOSER = '[data-slot="composer-surface"]'
const DOCK = '[data-slot="composer-dock"]'
const TRAY = '[data-slot="composer-status-stack"] > div'
const INTERACTIVE_UI =
  'button, a, input, textarea, select, [contenteditable="true"], [role="button"], [role="menuitem"], [data-slot="sidebar"], [data-slot="global-nav"], [data-slot="composer-surface"], [data-slot="composer-dock"]'

function ledgeOf(el) {
  const box = el.getBoundingClientRect()
  const tray = el.closest(DOCK)?.querySelector(TRAY)
  if (tray) {
    const rect = tray.getBoundingClientRect()
    if (rect.height > 6 && rect.width > 120 && Math.abs(rect.bottom - box.top) < 14) {
      return { el: tray, rect }
    }
  }
  return { el, rect: box }
}

/**
 * Draws crisp animated 16-bit pixel-art Vine Whip tendrils extending cleanly
 * upward & forward from behind Bulbasaur's bulb (never blocking its face!).
 */
function drawBulbasaurVines(ctx, x, y, facingRight, scale, clock) {
  const dir = facingRight ? 1 : -1
  const baseX = x - dir * 10 * scale
  const baseY = y - 48 * scale
  const reach = 56 * scale

  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (let v = 0; v < 2; v++) {
    const phase = clock * 7.2 + v * 2.1
    const endX = baseX + dir * (reach * (0.86 + 0.16 * Math.sin(phase)))
    const endY = baseY + (v === 0 ? -24 : -4) * scale + Math.sin(phase * 1.15) * 10 * scale
    const cpX = baseX + dir * reach * 0.44
    const cpY = baseY + (v === 0 ? -42 : -22) * scale + Math.cos(phase) * 9 * scale

    // Crisp dark outline matching Bulbasaur's sprite outline
    ctx.strokeStyle = '#1B3A26'
    ctx.lineWidth = Math.max(3.5, 4.6 * scale)
    ctx.beginPath()
    ctx.moveTo(Math.round(baseX), Math.round(baseY))
    ctx.quadraticCurveTo(Math.round(cpX), Math.round(cpY), Math.round(endX), Math.round(endY))
    ctx.stroke()

    // Lush emerald vine body
    ctx.strokeStyle = v === 0 ? '#5CC858' : '#43AD4D'
    ctx.lineWidth = Math.max(2, 2.5 * scale)
    ctx.stroke()

    // Tapered pixel-art leaf bud tip
    const lx = Math.round(endX)
    const ly = Math.round(endY)
    const r = Math.max(3, Math.round(4.2 * scale))
    ctx.fillStyle = '#1B3A26'
    ctx.fillRect(lx - r, ly - r + 1, r * 2, r * 2 - 2)
    ctx.fillRect(lx - r + 1, ly - r, r * 2 - 2, r * 2)
    ctx.fillStyle = '#6AD963'
    ctx.fillRect(lx - r + 1, ly - r + 1, r * 2 - 2, r * 2 - 2)
    ctx.fillStyle = '#B8FF9E'
    ctx.fillRect(lx - r + 2, ly - r + 1, Math.max(2, r - 1), Math.max(2, r - 2))
  }

  ctx.restore()
}

/**
 * Draws Squirtle's playful parabolic Water Gun ("jatinho de água em parábola da boca"):
 * starts right at Squirtle's open mouth, arches gently under gravity, and lands with
 * an animated pixel splash crown & mist droplets on the water or grass!
 */
function drawSquirtleWaterArc(ctx, mouthX, mouthY, targetX, targetY, scale, clock) {
  const mx = Math.round(mouthX)
  const my = Math.round(mouthY)
  const tx = Math.round(targetX)
  const ty = Math.round(targetY)

  // Gentle gravity parabola ("jatinho fraquinho em parábola"): rises gently out of
  // Squirtle's mouth then arcs downward naturally under gravity into the ground/pond!
  const cpX = Math.round(lerp(mx, tx, 0.38))
  const cpY = Math.round(Math.min(my, ty) - (20 + Math.sin(clock * 11) * 2.5) * scale)

  const evalArc = t => {
    const inv = 1 - t
    return {
      x: inv * inv * mx + 2 * inv * t * cpX + t * t * tx,
      y: inv * inv * my + 2 * inv * t * cpY + t * t * ty
    }
  }

  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.lineCap = 'round'

  // 1. Crisp deep-aqua outline along the full parabola
  ctx.strokeStyle = 'rgba(22, 112, 174, 0.88)'
  ctx.lineWidth = Math.max(5.2, 6.8 * scale)
  ctx.beginPath()
  ctx.moveTo(mx, my)
  ctx.quadraticCurveTo(cpX, cpY, tx, ty)
  ctx.stroke()

  // 2. Vivid shimmering cyan stream core
  ctx.strokeStyle = 'rgba(116, 224, 255, 0.96)'
  ctx.lineWidth = Math.max(3.2, 4.4 * scale)
  ctx.stroke()

  // 3. Fast-flowing white pixel specular dashes racing along the arc
  ctx.strokeStyle = 'rgba(242, 254, 255, 0.96)'
  ctx.lineWidth = Math.max(1.6, 2.1 * scale)
  ctx.setLineDash([4.5 * scale, 6.5 * scale])
  ctx.lineDashOffset = -clock * 135
  ctx.stroke()
  ctx.setLineDash([])

  // 4. Pixel foam beads & loose spray droplets riding the parabola (16-bit texture!)
  for (let i = 0; i < 6; i++) {
    const t = ((clock * 2.4 + i / 6) % 1)
    const pt = evalArc(t)
    const jitterY = Math.sin(clock * 18 + i * 2.3) * (1.5 + t * 2.5) * scale
    const sz = Math.max(2, Math.round((2.6 + t * 1.4) * scale))
    ctx.fillStyle = i % 2 === 0 ? 'rgba(245, 254, 255, 0.95)' : 'rgba(148, 236, 255, 0.92)'
    ctx.fillRect(Math.round(pt.x - sz * 0.5), Math.round(pt.y + jitterY - sz * 0.5), sz, sz)
  }

  // 5. Crisp compact mouth nozzle gleam (keeps Squirtle's puckered mouth clearly visible!)
  const nr = Math.max(2, Math.round(2.6 * scale))
  ctx.fillStyle = 'rgba(28, 134, 196, 0.65)'
  ctx.fillRect(mx - nr, my - nr, nr * 2, nr * 2)
  ctx.fillStyle = 'rgba(236, 254, 255, 0.96)'
  ctx.fillRect(mx - nr + 1, my - nr + 1, Math.max(2, nr * 2 - 2), Math.max(2, nr * 2 - 2))

  // 6. Animated pixel splash crown & surface spray right where the jet hits!
  const splashW = Math.round((13 + Math.sin(clock * 19) * 3) * scale)
  const splashH = Math.round((9 + Math.cos(clock * 17) * 2.8) * scale)
  // Base puddle foam ring
  ctx.strokeStyle = 'rgba(210, 248, 255, 0.80)'
  ctx.lineWidth = Math.max(1.5, 2.0 * scale)
  ctx.beginPath()
  ctx.ellipse(tx, ty + 1, splashW * 1.15, Math.max(3, 4.2 * scale), 0, 0, Math.PI * 2)
  ctx.stroke()
  // Bright splash core + 3 pixel crown prongs jumping upward
  ctx.fillStyle = 'rgba(66, 196, 245, 0.88)'
  ctx.fillRect(tx - splashW, ty - 3, splashW * 2, 5)
  ctx.fillStyle = 'rgba(235, 253, 255, 0.96)'
  ctx.fillRect(tx - Math.round(splashW * 0.65), ty - splashH, Math.round(splashW * 1.3), splashH)
  // Left, center, and right pixel spray ears
  const ear = Math.max(3, Math.round(3.6 * scale))
  ctx.fillRect(tx - splashW - 2, ty - splashH - 1, ear, ear)
  ctx.fillRect(tx - Math.round(ear * 0.5), ty - splashH - ear - 2, ear, ear)
  ctx.fillRect(tx + splashW - 1, ty - splashH, ear, ear)

  ctx.restore()
}

export function createLivingStage({
  themeConfig,
  assets,
  activityBridge,
  initialState,
  onActiveCompanionsChange,
  onSeasonModeChange,
  onSkyModeChange,
  progression,
  ctxFiles,
  i18n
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

  // Reusable offscreen scratch canvas for exact pixel-accurate glowing Pokémon silhouettes!
  const silCanvas = document.createElement('canvas')
  silCanvas.width = 128
  silCanvas.height = 128
  const silCtx = silCanvas.getContext('2d')

  if (!bg || !fg) {
    return {
      wake() {},
      refresh() {},
      setAnimate() {},
      setCompanions() {},
      setSkyMode() {},
      setSeasonMode() {},
      setVeilStyle() {},
      setComposerPerch() {},
      throwBerry() {},
      triggerRally() {},
      lightCampfire() {},
      triggerCampfireFlare() {},
      triggerCompanionTrick() {},
      setActiveCompanions() {},
      toggleCompanion() {},
      getActiveCompanions() { return [] },
      togglePicker() {},
      openPicker() {},
      closePicker() {},
      openStarterModal() {},
      closeStarterModal() {},
      syncProgressionUi() {},
      syncLocaleUi() {},
      showUnlockBanner() {},
      destroy() {}
    }
  }

  document.body.prepend(back)
  document.body.append(front)

  let W = window.innerWidth
  let H = window.innerHeight
  let dpr = Math.min(2, window.devicePixelRatio || 1)
  let dark = root.classList.contains('dark')
  let groundCss = dark ? '#0D1016' : '#F4F6F0'
  let landing = false
  let running = false
  let animateEnabled = initialState.animate !== false
  let companionsEnabled = initialState.companions !== false
  let skyMode = initialState.skyMode || 'auto'
  let seasonMode = initialState.seasonMode || 'summer'
  let veilStyle = initialState.veilStyle || 'black' // 'black' | 'theme' | 'subtle'
  let composerPerchEnabled = initialState.composerPerch !== false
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
  let clock = rand(0, 40)
  let dimLevel = 1
  let targetDim = 1
  let destroyed = false
  let parallaxX = 0
  let parallaxY = 0
  let targetParallaxX = 0
  let targetParallaxY = 0
  let hoverCampfire = false
  let hoverPokeball = false
  let pickerOpen = false
  let pickerEl = null
  const pickerCards = new Map() // id -> { card, thumb, nameEl, statusEl }
  let pickerTitleEl = null
  let pickerCountEl = null
  let pickerLangBtn = null
  let pickerCloseBtn = null
  let pickerLimitBtns = []
  let pickerLevelEl = null
  let pickerXpTextEl = null
  let pickerXpFillEl = null
  let pickerStatsEl = null
  let pickerBadgesEl = null
  let pickerSandboxBtn = null
  let pickerSeasonLabelEl = null
  let pickerSeasonBtns = []
  let pickerSkyLabelEl = null
  let pickerSkyBtns = []
  let pickerFooterBtns = {}
  let pickerHintEl = null
  let pickerHintTimer = 0
  let starterEl = null
  let starterOpen = false
  const starterCards = new Map() // id -> { card, thumb, nameEl, subEl }
  let starterEyebrowEl = null
  let starterTitleEl = null
  let starterSubEl = null
  let starterFreeBtn = null
  let starterLangBtn = null
  let bannerEl = null
  let bannerTimer = 0

  // Lazy-loaded external sprite sheets (sprites/<id>.webp via ctx.files or ./sprites/) + tiny embedded portraits!
  const externalSheets = new Map() // id -> HTMLImageElement
  const externalPending = new Set()
  const portraitImgs = new Map() // id -> HTMLImageElement (tiny 48x48 embedded icons)

  let currentLedge = null
  const refreshGeometry = () => {
    if (destroyed) return
    const wasEmpty = landing
    updateLedge()
    if (!active || !running) renderStill()
    else if (wasEmpty !== landing) {
      if (landing) dimLevel = 1
      paintBackground()
      paintForeground()
    }
  }
  const sizes = new ResizeObserver(refreshGeometry)
  const layout = watchChatLayout(root, refreshGeometry)

  // Lazy loader for REAL hand-drawn Pixel-4K seasonal scenery (`seasons/<season>_<sky>.webp`)
  // Priority: 1. Hermes ctx.files dataFolder -> 2. Self-contained embedded fallback -> 3. Preview relative URL
  // Unused seasons rest undecoded (0 MB GPU RAM); switching seasons evicts previous decoded bitmaps!
  const seasonalSkyImages = new Map() // `${season}:${skyKey}` -> HTMLImageElement
  const seasonalSkyPending = new Set()
  const evictUnusedSeasons = keepSeason => {
    const prefix = `${keepSeason}:`
    for (const key of Array.from(seasonalSkyImages.keys())) {
      if (!key.startsWith(prefix)) seasonalSkyImages.delete(key)
    }
    skyCache = null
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
          if (res && res.ok && res.url) return res.url
        } catch {
          // fall through to embedded community fallback / preview path
        }
      }
      if (assets.seasonalBackgrounds && assets.seasonalBackgrounds[`${season}_${skyKey}`]) {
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
        renderStill()
      })
      .catch(err => {
        seasonalSkyPending.delete(key)
        console.warn(`[${themeConfig.id}] failed to load seasonal sky ${relPath}:`, err)
      })
  }

  const getSeasonalSky = (season, skyKey, baseImg) => {
    if (!baseImg || season === 'summer') return baseImg
    const key = `${season}:${skyKey}`
    const loaded = seasonalSkyImages.get(key)
    if (loaded) return loaded
    ensureSeasonalSky(season, skyKey)
    return baseImg
  }

  // Loaded HD raster images
  let atlasImg = null
  let bgDayImg = null
  let bgSunsetImg = null
  let bgNightImg = null

  const bgNativeW = assets.meta?.bgWidth || 1344
  const bgNativeH = assets.meta?.bgHeight || 756
  const cellSize = assets.meta?.cellSize || 128
  const propMap = assets.meta?.props || {
    pokeball: { col: 0, row: 4 },
    pokeballGlow: { col: 1, row: 4 },
    berryBasket: { col: 2, row: 4 },
    oranBerry: { col: 3, row: 4 },
    campfireBaseUnlit: { col: 4, row: 4 },
    campfireBaseLit: { col: 5, row: 4 },
    flameLow0: { col: 6, row: 4 },
    flameLow1: { col: 7, row: 4 },
    flameMed0: { col: 8, row: 4 },
    flameMed1: { col: 9, row: 4 },
    flameHigh0: { col: 10, row: 4 },
    flameHigh1: { col: 11, row: 4 },
    flameHigh2: { col: 12, row: 4 }
  }

  // Interactive composer prop animations
  const pokeballProp = { shake: 0, glow: 0 }
  const basketProp = { bob: 0 }
  const enterSweeps = []
  const pokeballFx = [] // Anime release & recall beams + glowing Pokémon silhouettes!

  // Ambient stars, fireflies, pond glints (deterministic)
  const rng = mulberry32(251996)
  const stars = Array.from({ length: 42 }, () => ({
    u: rng(),
    v: 0.03 + rng() * 0.45,
    size: rng() > 0.72 ? 3 : 2,
    phase: rng() * Math.PI * 2,
    speed: 1.5 + rng() * 2.8
  }))
  const fireflies = Array.from({ length: 22 }, () => ({
    u: 0.06 + rng() * 0.88,
    v: 0.56 + rng() * 0.38,
    vx: rand(-0.012, 0.012),
    vy: rand(-0.008, 0.008),
    phase: rng() * Math.PI * 2,
    speed: 2.0 + rng() * 2.5
  }))
  const pondGlints = Array.from({ length: 16 }, () => ({
    u: 0.68 + rng() * 0.21,
    v: 0.74 + rng() * 0.16,
    w: 8 + rng() * 16,
    phase: rng() * Math.PI * 2
  }))
  // Persistent seasonal weather motes (cherry blossom petals, autumn leaves, winter snowflakes)
  const weatherMotes = Array.from({ length: 64 }, () => ({
    x: rng(),
    y: rng(),
    depth: 0.35 + rng() * 0.65,
    phase: rng() * Math.PI * 2,
    swaySpeed: 1.1 + rng() * 1.9,
    fallSpeed: 0.032 + rng() * 0.048,
    driftX: 0.012 + rng() * 0.024,
    spin: rng() * Math.PI * 2,
    spinSpeed: (rng() - 0.5) * 3.4,
    tint: Math.floor(rng() * 4)
  }))

  const particles = createParticleSystem(260)
  const director = createInteractionDirector(themeConfig)
  const companions = themeConfig.companions.map(def => createCompanion(def))

  // Lazy-load one external 2048x128 WebP sprite strip on demand (0ms boot cost for unused Pokémon!)
  const ensureExternalSheet = def => {
    if (!def?.externalSprite || externalSheets.has(def.id) || externalPending.has(def.id)) return
    externalPending.add(def.id)

    const resolveUri = async () => {
      if (ctxFiles && typeof ctxFiles.readDataUrl === 'function') {
        try {
          const res = await ctxFiles.readDataUrl(ctxFiles.dataFolder || 'data', def.externalSprite)
          if (res && res.ok && res.url) return res.url
        } catch {
          // fall through to embedded community fallback / preview path
        }
      }
      if (assets.extraSprites && assets.extraSprites[def.id]) {
        return assets.extraSprites[def.id]
      }
      return `./${def.externalSprite}`
    }

    resolveUri()
      .then(uri => loadImage(uri))
      .then(img => {
        externalPending.delete(def.id)
        if (destroyed || !img) return
        externalSheets.set(def.id, img)
        drawPickerThumbnails()
        renderStill()
      })
      .catch(err => {
        externalPending.delete(def.id)
        console.warn(`[${themeConfig.id}] failed to load lazy sprite ${def.externalSprite}:`, err)
      })
  }

  const getCompanionSheet = c => {
    if (c.def.externalSprite) {
      const img = externalSheets.get(c.id)
      if (!img) {
        ensureExternalSheet(c.def)
        return null
      }
      return { img, row: 0 }
    }
    if (!atlasImg) return null
    return { img: atlasImg, row: c.row }
  }

  // Pre-decode tiny embedded 48x48 portrait icons (~1.5KB each) for instant 0ms Pokédex cards
  if (assets.portraits && typeof assets.portraits === 'object') {
    for (const [id, uri] of Object.entries(assets.portraits)) {
      loadImage(uri)
        .then(img => {
          if (destroyed || !img) return
          portraitImgs.set(id, img)
          drawPickerThumbnails()
        })
        .catch(() => {})
    }
  }

  // Apply persisted active companion selection (only unlocked Pokémon may start active!)
  if (Array.isArray(initialState.activeCompanions)) {
    const allowed = new Set(initialState.activeCompanions)
    for (const c of companions) {
      const unlocked = !progression || progression.isUnlocked(c.id)
      c.disabled = !(unlocked && allowed.has(c.id))
      if (!c.disabled && c.def.externalSprite) ensureExternalSheet(c.def)
    }
  } else {
    for (const c of companions) {
      const unlocked = !progression || progression.isUnlocked(c.id)
      c.disabled = !unlocked || Boolean(c.def.unlockXp)
    }
  }

  const getActiveCompanionIds = () => companions.filter(c => !c.disabled).map(c => c.id)

  const notifyActiveCompanions = () => {
    if (typeof onActiveCompanionsChange === 'function') {
      try {
        onActiveCompanionsChange(getActiveCompanionIds())
      } catch {
        // ignore storage errors
      }
    }
  }

  const ELEMENT_META = {
    electric:  { icon: '⚡', label: 'Elétrico', accent: '#F2C94C', softDark: 'rgba(242, 201, 76, 0.16)', softLight: 'rgba(220, 165, 20, 0.14)' },
    grass:     { icon: '🌱', label: 'Planta',   accent: '#59C967', softDark: 'rgba(89, 201, 103, 0.16)', softLight: 'rgba(45, 134, 89, 0.14)' },
    water:     { icon: '💧', label: 'Água',     accent: '#5CC8F2', softDark: 'rgba(92, 200, 242, 0.16)', softLight: 'rgba(41, 121, 181, 0.14)' },
    fire:      { icon: '🔥', label: 'Fogo',     accent: '#F58549', softDark: 'rgba(245, 133, 73, 0.16)', softLight: 'rgba(217, 90, 43, 0.14)' },
    normal:    { icon: '🦊', label: 'Normal',   accent: '#D89B5B', softDark: 'rgba(216, 155, 91, 0.17)', softLight: 'rgba(186, 125, 62, 0.14)' },
    transform: { icon: '🟣', label: 'Ditto',    accent: '#D48CFF', softDark: 'rgba(212, 140, 255, 0.17)', softLight: 'rgba(164, 86, 212, 0.14)' },
    fairy:     { icon: '🎤', label: 'Fada',     accent: '#FF8FC4', softDark: 'rgba(255, 143, 196, 0.17)', softLight: 'rgba(224, 92, 155, 0.14)' },
    ghost:     { icon: '👻', label: 'Fantasma', accent: '#A882FF', softDark: 'rgba(168, 130, 255, 0.17)', softLight: 'rgba(116, 78, 204, 0.14)' },
    snorlax:   { icon: '😴', label: 'Dorminhoco', accent: '#62B6CB', softDark: 'rgba(98, 182, 203, 0.18)', softLight: 'rgba(54, 128, 148, 0.14)' }
  }

  const drawPickerThumbnails = () => {
    if (!pickerCards.size && !starterCards.size) return
    for (const c of companions) {
      const entry = pickerCards.get(c.id)
      if (!entry) continue
      const tctx = entry.thumb.getContext('2d')
      if (!tctx) continue
      tctx.clearRect(0, 0, entry.thumb.width, entry.thumb.height)
      tctx.imageSmoothingEnabled = false
      if (c.def.externalSprite) {
        const pImg = portraitImgs.get(c.id)
        const sImg = externalSheets.get(c.id)
        if (sImg) {
          tctx.drawImage(sImg, 4 * cellSize, 0, cellSize, cellSize, 0, 0, entry.thumb.width, entry.thumb.height)
        } else if (pImg) {
          tctx.drawImage(pImg, 0, 0, pImg.width, pImg.height, 0, 0, entry.thumb.width, entry.thumb.height)
        }
      } else if (atlasImg) {
        tctx.drawImage(atlasImg, 4 * cellSize, c.row * cellSize, cellSize, cellSize, 0, 0, entry.thumb.width, entry.thumb.height)
      }
    }
    if (atlasImg && starterCards.size > 0) {
      for (const [id, entry] of starterCards.entries()) {
        const c = companions.find(m => m.id === id)
        if (!c) continue
        const sctx = entry.thumb.getContext('2d')
        if (!sctx) continue
        sctx.clearRect(0, 0, entry.thumb.width, entry.thumb.height)
        sctx.imageSmoothingEnabled = false
        sctx.drawImage(atlasImg, 4 * cellSize, c.row * cellSize, cellSize, cellSize, 0, 0, entry.thumb.width, entry.thumb.height)
      }
    }
  }

  const showPickerHint = msg => {
    if (!pickerHintEl) return
    pickerHintEl.textContent = msg
    pickerHintEl.style.display = 'block'
    clearTimeout(pickerHintTimer)
    pickerHintTimer = setTimeout(() => {
      if (pickerHintEl) pickerHintEl.style.display = 'none'
    }, 3400)
  }

  const positionPicker = () => {
    if (!pickerEl || !pickerOpen) return
    const props = getPropRects(currentLedge)
    const panelW = pickerEl.offsetWidth || 396
    const panelH = pickerEl.offsetHeight || 420
    let left = Math.round((W - panelW) * 0.5)
    let top = Math.round(H - panelH - 92)
    if (props) {
      left = Math.round(props.pokeball.x - 24)
      top = Math.round(props.pokeball.y - panelH - 52)
    }
    left = clamp(left, 14, Math.max(14, W - panelW - 14))
    top = clamp(top, 14, Math.max(14, H - panelH - 14))
    pickerEl.style.left = `${left}px`
    pickerEl.style.top = `${top}px`
  }

  const syncPickerVisuals = () => {
    if (!pickerEl) return
    const isDark = dark
    pickerEl.style.background = isDark ? 'rgba(13, 16, 24, 0.95)' : 'rgba(252, 253, 251, 0.97)'
    pickerEl.style.color = isDark ? '#EEF1F6' : '#181C20'
    pickerEl.style.borderColor = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(24, 28, 32, 0.14)'
    pickerEl.style.boxShadow = isDark
      ? '0 20px 50px rgba(0, 0, 0, 0.62), 0 0 0 1px rgba(255,255,255,0.04) inset'
      : '0 18px 42px rgba(15, 23, 42, 0.20), 0 0 0 1px rgba(255,255,255,0.75) inset'

    const snap = progression?.getSnapshot?.() || null
    const limit = snap ? snap.teamLimit : 4
    const activeCount = companions.filter(c => !c.disabled).length
    if (pickerEl) pickerEl.setAttribute('aria-label', tr('picker.dialogAria'))
    if (pickerTitleEl) pickerTitleEl.textContent = tr('picker.title')
    if (pickerCloseBtn) pickerCloseBtn.title = tr('picker.closeTip')
    if (pickerCountEl) {
      pickerCountEl.textContent = tr('picker.activeCount', {
        active: activeCount,
        limit: limit > 0 ? limit : companions.length
      })
      pickerCountEl.style.background = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(24, 28, 32, 0.07)'
      pickerCountEl.style.color = isDark ? '#CBD5E1' : '#475569'
    }

    if (pickerLangBtn && i18n) {
      pickerLangBtn.textContent = `🌐 ${i18n.getShortCode()}`
      pickerLangBtn.title = tr('picker.langTip', { label: i18n.getModeLabel() })
      pickerLangBtn.style.background = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(24, 28, 32, 0.06)'
      pickerLangBtn.style.borderColor = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(24, 28, 32, 0.12)'
      pickerLangBtn.style.color = isDark ? '#E2E8F0' : '#334155'
    }

    const limitTips = {
      4: tr('picker.limit4Tip'),
      6: tr('picker.limit6Tip'),
      0: tr('picker.limitInfTip')
    }
    for (const lb of pickerLimitBtns) {
      const val = Number(lb.dataset.limitVal)
      const selected = val === limit
      lb.title = limitTips[val] || ''
      lb.style.background = selected
        ? isDark
          ? 'rgba(242, 201, 76, 0.22)'
          : 'rgba(217, 59, 59, 0.14)'
        : isDark
          ? 'rgba(255, 255, 255, 0.05)'
          : 'rgba(24, 28, 32, 0.05)'
      lb.style.borderColor = selected
        ? isDark
          ? '#F2C94C'
          : '#D93B3B'
        : isDark
          ? 'rgba(255, 255, 255, 0.10)'
          : 'rgba(24, 28, 32, 0.10)'
      lb.style.color = selected
        ? isDark
          ? '#FFE07D'
          : '#B91C1C'
        : isDark
          ? '#94A3B8'
          : '#475569'
    }

    if (snap && pickerLevelEl && pickerXpTextEl && pickerXpFillEl && pickerStatsEl) {
      const baseLvl = tr('picker.trainerLevel', { level: snap.level })
      pickerLevelEl.textContent = snap.sandboxUnlockAll ? `${baseLvl} · ${tr('picker.sandboxTag')}` : baseLvl
      pickerXpTextEl.textContent = tr('picker.xpProgress', {
        xp: formatCompactNumber(snap.xp),
        next: formatCompactNumber(snap.nextLevelXp)
      })
      pickerXpFillEl.style.width = `${Math.round(clamp(snap.levelProgress, 0, 1) * 100)}%`
      const nextHint = snap.nextLocked
        ? tr('picker.nextUnlock', {
            level: snap.nextLocked.unlockLevel,
            missing: formatCompactNumber(Math.max(0, snap.nextLocked.unlockXp - snap.xp))
          })
        : tr('picker.pokedexComplete', {
            unlocked: snap.unlockedIds.length,
            total: snap.totalPokemon
          })
      pickerStatsEl.textContent = tr('picker.statsLine', {
        tasks: snap.tasksCompleted,
        tools: snap.toolsCompleted,
        tokens: formatCompactNumber(snap.tokensTracked),
        next: nextHint
      })
      pickerStatsEl.style.color = isDark ? '#9AA3B2' : '#545E66'
    }

    if (snap && pickerBadgesEl) {
      for (const el of pickerBadgesEl.children) {
        const bid = el.dataset.badgeId
        const earned = snap.badges.includes(bid)
        el.title = `${tr(`badges.${bid}_name`)} — ${tr(`badges.${bid}_desc`)}`
        el.style.opacity = earned ? '1' : '0.32'
        el.style.filter = earned ? 'none' : 'grayscale(1)'
        el.style.borderColor = earned
          ? isDark
            ? 'rgba(242, 201, 76, 0.55)'
            : 'rgba(217, 155, 20, 0.55)'
          : isDark
            ? 'rgba(255, 255, 255, 0.08)'
            : 'rgba(24, 28, 32, 0.08)'
        el.style.background = earned
          ? isDark
            ? 'rgba(242, 201, 76, 0.14)'
            : 'rgba(242, 201, 76, 0.16)'
          : 'transparent'
      }
    }

    if (snap && pickerSandboxBtn) {
      const on = Boolean(snap.sandboxUnlockAll)
      pickerSandboxBtn.textContent = on ? tr('picker.btnSandboxOn') : tr('picker.btnSandboxOff')
      pickerSandboxBtn.title = tr('picker.btnSandboxTip')
      pickerSandboxBtn.setAttribute('aria-pressed', String(on))
      pickerSandboxBtn.style.background = on
        ? isDark
          ? 'rgba(242, 201, 76, 0.24)'
          : 'rgba(242, 201, 76, 0.28)'
        : isDark
          ? 'rgba(255, 255, 255, 0.06)'
          : 'rgba(24, 28, 32, 0.06)'
      pickerSandboxBtn.style.borderColor = on
        ? isDark
          ? '#F2C94C'
          : '#D99B14'
        : isDark
          ? 'rgba(255, 255, 255, 0.14)'
          : 'rgba(24, 28, 32, 0.14)'
      pickerSandboxBtn.style.color = on
        ? isDark
          ? '#FFE07D'
          : '#8A5A00'
        : isDark
          ? '#CBD5E1'
          : '#334155'
    }

    for (const c of companions) {
      const entry = pickerCards.get(c.id)
      if (!entry) continue
      const meta = ELEMENT_META[c.def.element] || ELEMENT_META.electric
      const unlocked = !progression || progression.isUnlocked(c.id)
      const isOn = unlocked && !c.disabled
      const cLvl = progression ? progression.getCompanionLevel(c.id) : 1
      const req = progression?.getUnlockRequirement?.(c.id) || { level: c.def.unlockLevel || 2, xp: c.def.unlockXp || 0 }

      entry.card.setAttribute('aria-pressed', String(isOn))
      if (!unlocked) {
        entry.nameEl.textContent = '??? 🔒'
        entry.card.title = tr('picker.lockedTitle', { level: req.level, xp: formatCompactNumber(req.xp) })
        entry.card.style.borderColor = isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(24, 28, 32, 0.08)'
        entry.card.style.background = isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(24, 28, 32, 0.025)'
        entry.card.style.opacity = '0.62'
        entry.thumb.style.filter = isDark ? 'brightness(0) opacity(0.65)' : 'brightness(0) opacity(0.55)'
        entry.statusEl.textContent = tr('picker.lockedStatus', { level: req.level, xp: formatCompactNumber(req.xp) })
        entry.statusEl.style.color = isDark ? '#8892A6' : '#64748B'
      } else {
        const pokeTitle = tr(`titles.${c.id}`)
        entry.nameEl.textContent = `${c.name} ${meta.icon}`
        entry.card.title = tr('picker.unlockedTooltip', {
          name: c.name,
          title: pokeTitle !== `titles.${c.id}` ? pokeTitle : c.def.title || meta.label,
          level: cLvl
        })
        entry.card.style.borderColor = isOn
          ? meta.accent
          : isDark
            ? 'rgba(255, 255, 255, 0.09)'
            : 'rgba(24, 28, 32, 0.10)'
        entry.card.style.background = isOn
          ? isDark
            ? meta.softDark
            : meta.softLight
          : isDark
            ? 'rgba(255, 255, 255, 0.03)'
            : 'rgba(24, 28, 32, 0.03)'
        entry.card.style.opacity = isOn ? '1' : '0.62'
        entry.thumb.style.filter = isOn ? 'none' : 'grayscale(0.85) opacity(0.78)'
        entry.statusEl.textContent = isOn ? tr('picker.activeStatus', { level: cLvl }) : tr('picker.boxStatus', { level: cLvl })
        entry.statusEl.style.color = isOn ? meta.accent : isDark ? '#94A3B8' : '#64748B'
      }
    }

    const starterId = progression?.getStarterId?.() || 'pikachu'
    const starterName = companions.find(m => m.id === starterId)?.name || 'Pikachu'
    if (pickerSeasonLabelEl) {
      pickerSeasonLabelEl.textContent = tr('picker.seasonLabel')
      pickerSeasonLabelEl.style.color = isDark ? '#9AA3B2' : '#545E66'
    }
    const seasonTips = {
      auto: tr('picker.seasonAutoTip'),
      spring: tr('picker.seasonSpringTip'),
      summer: tr('picker.seasonSummerTip'),
      autumn: tr('picker.seasonAutumnTip'),
      winter: tr('picker.seasonWinterTip')
    }
    for (const sb of pickerSeasonBtns) {
      const sv = sb.dataset.seasonVal
      const selected = sv === seasonMode
      if (sv === 'auto') sb.textContent = tr('picker.seasonAuto')
      sb.title = seasonTips[sv] || ''
      sb.style.background = selected
        ? isDark
          ? 'rgba(242, 201, 76, 0.22)'
          : 'rgba(217, 155, 20, 0.18)'
        : isDark
          ? 'rgba(255, 255, 255, 0.05)'
          : 'rgba(24, 28, 32, 0.05)'
      sb.style.borderColor = selected
        ? isDark
          ? '#F2C94C'
          : '#D99B14'
        : isDark
          ? 'rgba(255, 255, 255, 0.10)'
          : 'rgba(24, 28, 32, 0.10)'
      sb.style.color = selected
        ? isDark
          ? '#FFE07D'
          : '#8A5A00'
        : isDark
          ? '#CBD5E1'
          : '#334155'
    }
    if (pickerSkyLabelEl) {
      pickerSkyLabelEl.textContent = tr('picker.skyLabel')
      pickerSkyLabelEl.style.color = isDark ? '#9AA3B2' : '#545E66'
    }
    const skyTips = {
      auto: tr('picker.skyAutoTip'),
      day: tr('picker.skyDayTip'),
      sunset: tr('picker.skySunsetTip'),
      night: tr('picker.skyNightTip'),
      theme: tr('picker.skyThemeTip')
    }
    for (const kb of pickerSkyBtns) {
      const kv = kb.dataset.skyVal
      const selected = kv === skyMode
      if (kv === 'auto') kb.textContent = tr('picker.seasonAuto')
      kb.title = skyTips[kv] || ''
      kb.style.background = selected
        ? isDark
          ? 'rgba(242, 201, 76, 0.22)'
          : 'rgba(217, 155, 20, 0.18)'
        : isDark
          ? 'rgba(255, 255, 255, 0.05)'
          : 'rgba(24, 28, 32, 0.05)'
      kb.style.borderColor = selected
        ? isDark
          ? '#F2C94C'
          : '#D99B14'
        : isDark
          ? 'rgba(255, 255, 255, 0.10)'
          : 'rgba(24, 28, 32, 0.10)'
      kb.style.color = selected
        ? isDark
          ? '#FFE07D'
          : '#8A5A00'
        : isDark
          ? '#CBD5E1'
          : '#334155'
    }
    if (pickerFooterBtns.all) pickerFooterBtns.all.textContent = tr('picker.btnFillTeam')
    if (pickerFooterBtns.starter) pickerFooterBtns.starter.textContent = tr('picker.btnOnlyStarter', { name: starterName })
    if (pickerFooterBtns.none) pickerFooterBtns.none.textContent = tr('picker.btnNone')
    if (pickerFooterBtns.rally) pickerFooterBtns.rally.textContent = tr('picker.btnRally')

    for (const btn of pickerEl.querySelectorAll('button[data-picker-action]')) {
      btn.style.background = isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(24, 28, 32, 0.06)'
      btn.style.color = isDark ? '#E2E8F0' : '#1E293B'
      btn.style.borderColor = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(24, 28, 32, 0.10)'
    }
  }

  /** Golden RPG Unlock Banner for new Pokémon, Kanto Badges, and Level Ups! */
  const showUnlockBannerCommand = event => {
    if (!event || destroyed) return
    if (!bannerEl) {
      const b = document.createElement('div')
      b.dataset.livingSkinBanner = themeConfig.id
      b.style.cssText = [
        'position:fixed',
        'left:50%',
        'bottom:96px',
        'transform:translateX(-50%) translateY(10px)',
        'z-index:62',
        'display:flex',
        'align-items:center',
        'gap:10px',
        'padding:10px 16px',
        'border-radius:14px',
        'border:1.5px solid #F2C94C',
        'background:rgba(14, 17, 26, 0.94)',
        'color:#FFFDF7',
        'box-shadow:0 16px 40px rgba(0,0,0,0.52), 0 0 22px rgba(242,201,76,0.22)',
        'backdrop-filter:blur(14px)',
        '-webkit-backdrop-filter:blur(14px)',
        'font-family:system-ui,-apple-system,Segoe UI,sans-serif',
        'pointer-events:none',
        'opacity:0',
        'transition:opacity 220ms ease,transform 220ms ease'
      ].join(';')
      document.body.append(b)
      bannerEl = b
    }

    let badge = '✨'
    let headline = ''
    let sub = ''
    if (event.kind === 'starter' && event.def) {
      const meta = ELEMENT_META[event.def.element] || ELEMENT_META.electric
      badge = meta.icon
      headline = tr('banner.starterChosen', { name: event.def.name })
      sub = tr('banner.starterChosenSub')
    } else if (event.kind === 'pokemon' && event.def) {
      const meta = ELEMENT_META[event.def.element] || ELEMENT_META.electric
      const pokeTitle = tr(`titles.${event.def.id}`)
      badge = meta.icon
      headline = tr('banner.pokemonUnlocked', { name: event.def.name })
      sub = tr('banner.pokemonSub', {
        title: pokeTitle !== `titles.${event.def.id}` ? pokeTitle : event.def.title || 'Kanto'
      })
      // If there's room in the active team, release it immediately with the anime Poké Ball beam!
      const limit = progression ? progression.getTeamLimit() : 4
      const activeCount = companions.filter(c => !c.disabled).length
      if (limit === 0 || activeCount < limit) {
        toggleCompanionCommand(event.def.id, true)
      }
    } else if (event.kind === 'badge' && event.badge) {
      badge = event.badge.icon
      headline = tr('banner.badgeEarned', { name: tr(`badges.${event.badge.id}_name`) })
      sub = tr(`badges.${event.badge.id}_desc`)
    } else if (event.kind === 'level') {
      badge = '⭐'
      headline = tr('banner.levelUp', { level: event.level })
      sub = tr('banner.levelUpSub')
    } else {
      return
    }

    bannerEl.textContent = ''
    const iconSpan = document.createElement('span')
    iconSpan.textContent = badge
    iconSpan.style.cssText = 'font-size:20px;line-height:1;'
    const textWrap = document.createElement('div')
    const hEl = document.createElement('div')
    hEl.textContent = headline
    hEl.style.cssText = 'font-size:12.5px;font-weight:700;color:#FFE07D;'
    const sEl = document.createElement('div')
    sEl.textContent = sub
    sEl.style.cssText = 'font-size:11px;color:#CBD5E1;margin-top:1px;'
    textWrap.append(hEl, sEl)
    bannerEl.append(iconSpan, textWrap)

    bannerEl.style.opacity = '1'
    bannerEl.style.transform = 'translateX(-50%) translateY(0)'
    clearTimeout(bannerTimer)
    bannerTimer = setTimeout(() => {
      if (bannerEl) {
        bannerEl.style.opacity = '0'
        bannerEl.style.transform = 'translateX(-50%) translateY(10px)'
      }
    }, 5200)
  }

  const getPokeballOrigin = () => {
    const props = getPropRects(currentLedge)
    if (props) return { x: props.pokeball.x, y: props.pokeball.y - 16 }
    return { x: Math.round(W * 0.5), y: Math.round(H - 60) }
  }

  const spawnPokeballTransition = (c, kind, delay = 0, fromScreen = null) => {
    // Replace any existing transition for this companion cleanly
    for (let i = pokeballFx.length - 1; i >= 0; i--) {
      if (pokeballFx[i].id === c.id) pokeballFx.splice(i, 1)
    }
    const origin = getPokeballOrigin()
    const fx = {
      id: c.id,
      c,
      kind, // 'release' | 'recall'
      row: c.row,
      frame: kind === 'release' ? 8 : c.getCurrentFrame(),
      facingRight: c.facingRight,
      inWater: kind === 'release' ? Boolean(c.def.startsInWater) : c.inWater,
      u: c.u,
      v: c.v,
      fromScreen, // optional { x, y } if recalled directly from chat bar
      originX: origin.x,
      originY: origin.y,
      age: -delay,
      duration: kind === 'release' ? 1.02 : 0.72,
      launched: false,
      impacted: false,
      revealed: false,
      sparkTimer: 0
    }
    if (kind === 'release') {
      c.releaseHidden = true
    }
    pokeballFx.push(fx)
  }

  /** Renders an exact glowing silhouette of a sprite cell using the offscreen scratch canvas! */
  const drawGlowingSilhouette = (ctx, sheetImg, col, row, x, y, opts, coreColor, haloColor, alpha = 1) => {
    if (!sheetImg || !silCtx || alpha <= 0.01) return
    const {
      scale = 1,
      flipX = false,
      hopY = 0,
      squashX = 1,
      squashY = 1,
      waterClipRatio = 0
    } = opts

    const clipPx = waterClipRatio > 0 ? Math.round(cellSize * waterClipRatio) : 0
    const sh = Math.max(1, cellSize - clipPx)
    if (silCanvas.width !== cellSize || silCanvas.height !== cellSize) {
      silCanvas.width = cellSize
      silCanvas.height = cellSize
    }

    const drawSize = Math.round(cellSize * scale)
    const dh = Math.round(sh * scale)
    const px = Math.round(x)
    const py = Math.round(y - hopY)

    const paintTint = (color, extraScale, layerAlpha) => {
      silCtx.globalCompositeOperation = 'source-over'
      silCtx.clearRect(0, 0, cellSize, cellSize)
      silCtx.imageSmoothingEnabled = false
      silCtx.drawImage(sheetImg, col * cellSize, row * cellSize, cellSize, sh, 0, 0, cellSize, sh)
      silCtx.globalCompositeOperation = 'source-in'
      silCtx.fillStyle = color
      silCtx.fillRect(0, 0, cellSize, sh)
      silCtx.globalCompositeOperation = 'source-over'

      ctx.save()
      ctx.imageSmoothingEnabled = false
      ctx.globalAlpha = clamp(layerAlpha, 0, 1)
      ctx.translate(px, py)
      ctx.scale((flipX ? -1 : 1) * squashX * extraScale, squashY * extraScale)
      ctx.drawImage(silCanvas, 0, 0, cellSize, sh, -Math.round(drawSize * 0.5), -dh, drawSize, dh)
      ctx.restore()
    }

    // Soft anime outer silhouette glow + crisp luminous core silhouette
    paintTint(haloColor, 1.12, alpha * 0.62)
    paintTint(coreColor, 1.0, alpha)
  }

  /** Draws the iconic anime Poké Ball comet beam ("cauda de brilho") as a silky liquid-light ribbon! */
  const drawAnimeBeamArc = (ctx, x0, y0, cpX, cpY, x1, y1, headT, tailT, isRecall) => {
    const evalPt = t => {
      const inv = 1 - t
      return {
        x: inv * inv * x0 + 2 * inv * t * cpX + t * t * x1,
        y: inv * inv * y0 + 2 * inv * t * cpY + t * t * y1
      }
    }

    const steps = 24
    const pts = []
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      pts.push({ f, ...evalPt(lerp(tailT, headT, f)) })
    }

    // Build a smooth filled tapered ribbon polygon around the curve (zero dotted segment seams!)
    const fillTaperedRibbon = (maxHalfW, fillStyle) => {
      const left = []
      const right = []
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        const prev = pts[Math.max(0, i - 1)]
        const next = pts[Math.min(pts.length - 1, i + 1)]
        const tx = next.x - prev.x
        const ty = next.y - prev.y
        const len = Math.hypot(tx, ty) || 1
        const nx = -ty / len
        const ny = tx / len
        const hw = Math.max(0.6, Math.pow(p.f, 0.85) * maxHalfW)
        left.push([p.x + nx * hw, p.y + ny * hw])
        right.push([p.x - nx * hw, p.y - ny * hw])
      }
      ctx.fillStyle = fillStyle
      ctx.beginPath()
      ctx.moveTo(left[0][0], left[0][1])
      for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1])
      for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1])
      ctx.closePath()
      ctx.fill()
    }

    ctx.save()
    const outerRgb = isRecall ? '255, 58, 96' : '255, 86, 128'
    const midRgb = isRecall ? '255, 165, 196' : '205, 245, 255'
    const tail = pts[0]
    const head = pts[pts.length - 1]

    const makeGrad = (rgb, a0, a1) => {
      const g = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y)
      g.addColorStop(0, `rgba(${rgb}, ${a0})`)
      g.addColorStop(0.55, `rgba(${rgb}, ${((a0 + a1) * 0.55).toFixed(3)})`)
      g.addColorStop(1, `rgba(${rgb}, ${a1})`)
      return g
    }

    // 1. Wide luminous anime aura
    fillTaperedRibbon(12.5, makeGrad(outerRgb, 0.0, 0.62))
    // 2. Shimmering energy inner trail
    fillTaperedRibbon(6.8, makeGrad(midRgb, 0.05, 0.92))
    // 3. Pure blinding white core streak
    fillTaperedRibbon(3.4, makeGrad('255, 255, 255', 0.12, 0.99))

    // Blazing energy comet head orb
    const grad = ctx.createRadialGradient(head.x, head.y, 1, head.x, head.y, 26)
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)')
    grad.addColorStop(0.35, `rgba(${midRgb}, 0.90)`)
    grad.addColorStop(0.7, `rgba(${outerRgb}, 0.44)`)
    grad.addColorStop(1, `rgba(${outerRgb}, 0)`)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(head.x, head.y, 26, 0, Math.PI * 2)
    ctx.fill()

    // Crisp 4-point pixel star gleam on comet head
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(Math.round(head.x) - 8, Math.round(head.y) - 1, 16, 3)
    ctx.fillRect(Math.round(head.x) - 1, Math.round(head.y) - 8, 3, 16)

    ctx.restore()
  }

  const applyCompanionEnabled = (c, on, withBurst = true, staggerDelay = 0) => {
    const nextDisabled = !on
    if (c.disabled === nextDisabled) return false
    c.disabled = nextDisabled
    const xform = getSceneryTransform()
    if (!nextDisabled) {
      // Lazy-load external sprite sheet right away so it is decoded before Beat 2 silhouette!
      if (c.def.externalSprite) ensureExternalSheet(c.def)
      // Pop out of Poké Ball with authentic anime beam -> glowing silhouette -> real Pokémon!
      c.onComposer = false
      c.fireMission = null
      c.waterMission = null
      c.targetBerry = null
      c.buddyTarget = null
      c.u = c.def.home.u
      c.v = c.def.home.v
      c.targetU = c.def.home.u
      c.targetV = c.def.home.v
      c.inWater = Boolean(c.def.startsInWater)
      if (withBurst && animateEnabled && !motion.matches) {
        c.hopY = 0
        c.hopVel = 0
        spawnPokeballTransition(c, 'release', staggerDelay)
      } else {
        c.releaseHidden = false
        c.hopVel = 132
        c.petTimer = 1.2
      }
    } else {
      // Recall back into Poké Ball with reverse glowing silhouette -> crimson-white beam!
      const fromScreen = c.onComposer ? { x: c.composerX, y: c.composerY } : null
      if (withBurst && animateEnabled && !motion.matches && !c.releaseHidden) {
        spawnPokeballTransition(c, 'recall', staggerDelay, fromScreen)
      } else if (c.def.externalSprite) {
        // Let boxed Pokémon rest undecoded in memory until called out again!
        externalSheets.delete(c.id)
      }
      c.releaseHidden = false
      c.onComposer = false
      c.waterArcActive = false
      c.waterArcTarget = null
      c.fireMission = null
      c.waterMission = null
      c.targetBerry = null
      c.buddyTarget = null
    }
    return true
  }

  const setActiveCompanionsCommand = (ids, withBurst = true) => {
    const rawList = Array.isArray(ids) ? ids : companions.map(c => c.id)
    const unlockedList = rawList.filter(id => !progression || progression.isUnlocked(id))
    const limit = progression ? progression.getTeamLimit() : 0
    const finalIds = limit > 0 ? unlockedList.slice(0, limit) : unlockedList
    const allowed = new Set(finalIds)
    let changed = false
    let staggerIdx = 0
    for (const c of companions) {
      const wantOn = allowed.has(c.id)
      if (c.disabled === wantOn) {
        if (applyCompanionEnabled(c, wantOn, withBurst, staggerIdx * 0.13)) {
          changed = true
          staggerIdx += 1
        }
      }
    }
    if (changed) {
      pokeballProp.shake = 0.9
      pokeballProp.glow = 1.0
      notifyActiveCompanions()
    }
    syncPickerVisuals()
    present()
    ensureLoop()
    renderStill()
  }

  const toggleCompanionCommand = (id, forceOn) => {
    const c = companions.find(m => m.id === id)
    if (!c) return false
    const nextOn = forceOn !== undefined ? Boolean(forceOn) : c.disabled
    if (nextOn && progression && !progression.isUnlocked(c.id)) {
      const snap = progression.getSnapshot()
      const req = progression.getUnlockRequirement(c.id)
      const missing = Math.max(0, req.xp - snap.xp)
      showPickerHint(tr('picker.hintLocked', { missing: formatCompactNumber(missing), level: req.level }))
      return false
    }
    if (nextOn && c.disabled && progression) {
      const limit = progression.getTeamLimit()
      const activeCount = companions.filter(m => !m.disabled).length
      if (limit > 0 && activeCount >= limit) {
        showPickerHint(
          tr('picker.hintTeamFull', {
            active: activeCount,
            limit,
            nextLimit: limit === 4 ? '6/6 · ∞' : '∞'
          })
        )
        return false
      }
    }
    if (applyCompanionEnabled(c, nextOn, true, 0)) {
      pokeballProp.shake = 0.85
      pokeballProp.glow = 1.0
      notifyActiveCompanions()
    }
    syncPickerVisuals()
    present()
    ensureLoop()
    renderStill()
    return !c.disabled
  }

  const closeStarterModalCommand = () => {
    if (!starterOpen) return
    starterOpen = false
    if (starterEl) starterEl.style.display = 'none'
    renderStill()
  }

  const positionStarterModal = () => {
    if (!starterEl || !starterOpen) return
    const modalW = starterEl.offsetWidth || 444
    const modalH = starterEl.offsetHeight || 355
    const left = clamp(Math.round((W - modalW) * 0.5), 14, Math.max(14, W - modalW - 14))
    let top = Math.round((H - modalH) * 0.44)
    if (currentLedge) {
      top = Math.min(top, Math.round(currentLedge.y - modalH - 36))
    }
    top = clamp(top, 18, Math.max(18, H - modalH - 18))
    starterEl.style.left = `${left}px`
    starterEl.style.top = `${top}px`
  }

  const syncStarterVisuals = () => {
    if (!starterEl) return
    const isDark = dark
    starterEl.setAttribute('aria-label', tr('starter.dialogAria'))
    starterEl.style.background = isDark ? 'rgba(13, 16, 24, 0.96)' : 'rgba(252, 253, 251, 0.98)'
    starterEl.style.color = isDark ? '#EEF1F6' : '#181C20'
    starterEl.style.borderColor = isDark ? 'rgba(242, 201, 76, 0.34)' : 'rgba(217, 155, 20, 0.38)'
    starterEl.style.boxShadow = isDark
      ? '0 24px 64px rgba(0, 0, 0, 0.68), 0 0 28px rgba(242, 201, 76, 0.12)'
      : '0 20px 52px rgba(15, 23, 42, 0.24), 0 0 0 1px rgba(255,255,255,0.8) inset'

    if (starterEyebrowEl) starterEyebrowEl.textContent = tr('starter.eyebrow')
    if (starterTitleEl) starterTitleEl.textContent = tr('starter.title')
    if (starterSubEl) {
      starterSubEl.textContent = tr('starter.subtitle')
      starterSubEl.style.color = isDark ? '#9AA3B2' : '#52606D'
    }
    if (starterLangBtn && i18n) {
      starterLangBtn.textContent = `🌐 ${i18n.getShortCode()}`
      starterLangBtn.title = tr('picker.langTip', { label: i18n.getModeLabel() })
      starterLangBtn.style.background = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(24,28,32,0.06)'
      starterLangBtn.style.borderColor = isDark ? 'rgba(255,255,255,0.13)' : 'rgba(24,28,32,0.13)'
      starterLangBtn.style.color = isDark ? '#E2E8F0' : '#334155'
    }
    if (starterFreeBtn) {
      starterFreeBtn.textContent = tr('starter.freeModeBtn')
      starterFreeBtn.style.background = isDark ? 'rgba(242, 201, 76, 0.10)' : 'rgba(242, 201, 76, 0.16)'
      starterFreeBtn.style.borderColor = isDark ? 'rgba(242, 201, 76, 0.35)' : 'rgba(217, 155, 20, 0.42)'
      starterFreeBtn.style.color = isDark ? '#FFE07D' : '#8A5A00'
    }

    for (const [id, entry] of starterCards.entries()) {
      const c = companions.find(m => m.id === id)
      if (!c) continue
      const meta = ELEMENT_META[c.def.element] || ELEMENT_META.electric
      const pokeTitle = tr(`titles.${c.id}`)
      entry.nameEl.textContent = `${c.name} ${meta.icon}`
      entry.subEl.textContent = pokeTitle !== `titles.${c.id}` ? pokeTitle : c.def.title || ''
      entry.subEl.style.color = isDark ? '#A3AFC2' : '#5A6775'
      entry.card.style.borderColor = isDark ? 'rgba(255,255,255,0.11)' : 'rgba(24,28,32,0.12)'
      entry.card.style.background = isDark ? meta.softDark : meta.softLight
      entry.card.dataset.accent = meta.accent
    }
  }

  const ensureStarterDom = () => {
    if (starterEl) return starterEl

    const modal = document.createElement('div')
    modal.dataset.livingSkinStarter = themeConfig.id
    modal.setAttribute('role', 'dialog')
    modal.style.cssText = [
      'position:fixed',
      'z-index:61',
      'box-sizing:border-box',
      'width:444px',
      'max-width:calc(100vw - 28px)',
      'padding:16px 16px 14px',
      'border-radius:18px',
      'border:1.5px solid rgba(242,201,76,0.34)',
      'backdrop-filter:blur(20px) saturate(1.25)',
      '-webkit-backdrop-filter:blur(20px) saturate(1.25)',
      'font-family:system-ui,-apple-system,Segoe UI,sans-serif',
      'user-select:none',
      'display:none',
      'pointer-events:auto'
    ].join(';')
    modal.addEventListener('pointerdown', e => e.stopPropagation())

    const topRow = document.createElement('div')
    topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;'

    starterEyebrowEl = document.createElement('span')
    starterEyebrowEl.style.cssText = 'font-size:10px;font-weight:800;letter-spacing:0.08em;color:#F2C94C;'

    starterLangBtn = document.createElement('button')
    starterLangBtn.type = 'button'
    starterLangBtn.style.cssText =
      'height:22px;padding:0 7px;border-radius:7px;border:1px solid transparent;font-size:10.5px;font-weight:700;cursor:pointer;'
    starterLangBtn.addEventListener('click', () => {
      i18n?.toggleQuickLanguage?.()
    })

    topRow.append(starterEyebrowEl, starterLangBtn)

    starterTitleEl = document.createElement('div')
    starterTitleEl.style.cssText = 'font-size:16.5px;font-weight:800;letter-spacing:-0.01em;margin-bottom:4px;'

    starterSubEl = document.createElement('div')
    starterSubEl.style.cssText = 'font-size:11.5px;line-height:1.42;margin-bottom:12px;'

    const grid = document.createElement('div')
    grid.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:9px;margin-bottom:11px;'

    const poolIds = progression?.getStarterPoolIds?.() || ['pikachu', 'bulbasaur', 'squirtle', 'charmander']
    for (const id of poolIds) {
      const c = companions.find(m => m.id === id)
      if (!c) continue
      const meta = ELEMENT_META[c.def.element] || ELEMENT_META.electric

      const card = document.createElement('button')
      card.type = 'button'
      card.style.cssText = [
        'box-sizing:border-box',
        'width:100%',
        'display:flex',
        'align-items:center',
        'gap:10px',
        'padding:9px 10px',
        'border-radius:13px',
        'border:1.5px solid transparent',
        'cursor:pointer',
        'text-align:left',
        'color:inherit',
        'transition:transform 120ms ease,border-color 140ms ease,box-shadow 140ms ease'
      ].join(';')
      card.addEventListener('pointerenter', () => {
        card.style.transform = 'translateY(-2px)'
        card.style.borderColor = meta.accent
        card.style.boxShadow = `0 8px 20px ${meta.softDark}`
      })
      card.addEventListener('pointerleave', () => {
        card.style.transform = 'translateY(0)'
        card.style.borderColor = dark ? 'rgba(255,255,255,0.11)' : 'rgba(24,28,32,0.12)'
        card.style.boxShadow = 'none'
      })
      card.addEventListener('click', () => {
        if (!progression) return
        closeStarterModalCommand()
        progression.chooseStarter(c.id)
        setActiveCompanionsCommand([c.id], true)
      })

      const thumb = document.createElement('canvas')
      thumb.width = 56
      thumb.height = 56
      thumb.style.cssText = 'width:50px;height:50px;image-rendering:pixelated;flex-shrink:0;'

      const info = document.createElement('div')
      info.style.cssText = 'display:flex;flex-direction:column;min-width:0;'

      const nameEl = document.createElement('span')
      nameEl.style.cssText = 'font-size:13px;font-weight:800;white-space:nowrap;'

      const subEl = document.createElement('span')
      subEl.style.cssText = 'font-size:10.5px;font-weight:600;margin-top:2px;line-height:1.25;'

      info.append(nameEl, subEl)
      card.append(thumb, info)
      grid.append(card)
      starterCards.set(c.id, { card, thumb, nameEl, subEl })
    }

    starterFreeBtn = document.createElement('button')
    starterFreeBtn.type = 'button'
    starterFreeBtn.style.cssText = [
      'box-sizing:border-box',
      'width:100%',
      'padding:8px 10px',
      'border-radius:10px',
      'border:1px solid transparent',
      'font-size:11.5px',
      'font-weight:700',
      'cursor:pointer',
      'text-align:center'
    ].join(';')
    starterFreeBtn.addEventListener('click', () => {
      if (!progression) return
      progression.setSandboxUnlockAll(true)
      closeStarterModalCommand()
      setActiveCompanionsCommand(progression.getUnlockedIds(), true)
      openPickerCommand()
    })

    modal.append(topRow, starterTitleEl, starterSubEl, grid, starterFreeBtn)
    document.body.append(modal)
    starterEl = modal
    drawPickerThumbnails()
    syncStarterVisuals()
    return modal
  }

  const openStarterModalCommand = () => {
    updateLedge()
    closePickerCommand()
    ensureStarterDom()
    starterOpen = true
    starterEl.style.display = 'block'
    drawPickerThumbnails()
    syncStarterVisuals()
    positionStarterModal()
    present()
    ensureLoop()
    renderStill()
  }

  const closePickerCommand = () => {
    if (!pickerOpen) return
    pickerOpen = false
    if (pickerEl) pickerEl.style.display = 'none'
    renderStill()
  }

  const ensurePickerDom = () => {
    if (pickerEl) return pickerEl

    const panel = document.createElement('div')
    panel.dataset.livingSkinPicker = themeConfig.id
    panel.setAttribute('role', 'dialog')
    panel.setAttribute('aria-label', tr('picker.dialogAria'))
    panel.style.cssText = [
      'position:fixed',
      'z-index:60',
      'box-sizing:border-box',
      'width:404px',
      'max-width:calc(100vw - 24px)',
      'padding:12px',
      'border-radius:16px',
      'border:1px solid rgba(255,255,255,0.13)',
      'backdrop-filter:blur(18px) saturate(1.2)',
      '-webkit-backdrop-filter:blur(18px) saturate(1.2)',
      'font-family:system-ui,-apple-system,Segoe UI,sans-serif',
      'user-select:none',
      'display:none',
      'pointer-events:auto'
    ].join(';')
    panel.addEventListener('pointerdown', e => e.stopPropagation())

    // 1. Header with Poké Ball title + Team Counter + Language pill + 4/6/∞ Limit Switcher + Close
    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;'

    const titleWrap = document.createElement('div')
    titleWrap.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;'

    const dot = document.createElement('span')
    dot.style.cssText =
      'width:12px;height:12px;border-radius:999px;display:inline-block;background:linear-gradient(180deg,#EF4444 0 47%,#1E293B 47% 55%,#F8FAFC 55% 100%);border:1.5px solid #1E293B;flex-shrink:0;'

    pickerTitleEl = document.createElement('strong')
    pickerTitleEl.style.cssText = 'font-size:13px;font-weight:700;letter-spacing:0.01em;white-space:nowrap;'

    pickerCountEl = document.createElement('span')
    pickerCountEl.style.cssText = 'font-size:10.5px;font-weight:600;padding:2px 6px;border-radius:999px;white-space:nowrap;'

    titleWrap.append(dot, pickerTitleEl, pickerCountEl)

    const rightControls = document.createElement('div')
    rightControls.style.cssText = 'display:flex;align-items:center;gap:4px;flex-shrink:0;'

    if (i18n) {
      pickerLangBtn = document.createElement('button')
      pickerLangBtn.type = 'button'
      pickerLangBtn.style.cssText =
        'height:22px;padding:0 6px;border-radius:7px;border:1px solid transparent;font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap;'
      pickerLangBtn.addEventListener('click', () => {
        i18n.toggleQuickLanguage()
      })
      rightControls.append(pickerLangBtn)
    }

    pickerLimitBtns = []
    for (const [val, label] of [
      [4, '4'],
      [6, '6'],
      [0, '∞']
    ]) {
      const lb = document.createElement('button')
      lb.type = 'button'
      lb.dataset.limitVal = String(val)
      lb.textContent = label
      lb.style.cssText =
        'height:22px;min-width:23px;padding:0 5px;border-radius:7px;border:1px solid transparent;font-size:11px;font-weight:700;cursor:pointer;'
      lb.addEventListener('click', () => {
        if (!progression) return
        progression.setTeamLimit(val)
      })
      pickerLimitBtns.push(lb)
      rightControls.append(lb)
    }

    pickerCloseBtn = document.createElement('button')
    pickerCloseBtn.type = 'button'
    pickerCloseBtn.textContent = '×'
    pickerCloseBtn.style.cssText =
      'width:22px;height:22px;border-radius:7px;border:0;background:transparent;color:inherit;font-size:17px;line-height:1;cursor:pointer;opacity:0.7;margin-left:1px;'
    pickerCloseBtn.addEventListener('click', () => closePickerCommand())
    rightControls.append(pickerCloseBtn)

    header.append(titleWrap, rightControls)
    panel.append(header)

    // 2. Trainer XP Progress Bar & Real Work Stats + Kanto Badges + Visible Free Mode Button!
    if (progression) {
      const xpBox = document.createElement('div')
      xpBox.style.cssText =
        'padding:8px 10px;border-radius:11px;margin-bottom:9px;background:rgba(128,128,128,0.08);border:1px solid rgba(128,128,128,0.14);'

      const xpTop = document.createElement('div')
      xpTop.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;'

      pickerLevelEl = document.createElement('span')
      pickerLevelEl.style.cssText = 'font-size:11.5px;font-weight:700;color:#F2C94C;'

      pickerXpTextEl = document.createElement('span')
      pickerXpTextEl.style.cssText = 'font-size:10.5px;font-weight:600;opacity:0.85;'

      xpTop.append(pickerLevelEl, pickerXpTextEl)

      const barTrack = document.createElement('div')
      barTrack.style.cssText =
        'width:100%;height:6px;border-radius:999px;background:rgba(128,128,128,0.22);overflow:hidden;margin-bottom:6px;'

      pickerXpFillEl = document.createElement('div')
      pickerXpFillEl.style.cssText =
        'height:100%;width:0%;border-radius:999px;background:linear-gradient(90deg,#F2C94C,#FF9F43);transition:width 260ms ease;'
      barTrack.append(pickerXpFillEl)

      pickerStatsEl = document.createElement('div')
      pickerStatsEl.style.cssText = 'font-size:10px;line-height:1.35;margin-bottom:7px;'

      const badgeRow = document.createElement('div')
      badgeRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;'

      pickerBadgesEl = document.createElement('div')
      pickerBadgesEl.style.cssText = 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;'
      for (const b of BADGE_DEFS) {
        const chip = document.createElement('span')
        chip.dataset.badgeId = b.id
        chip.textContent = b.icon
        chip.style.cssText =
          'display:inline-flex;align-items:center;justify-content:center;width:23px;height:23px;border-radius:7px;border:1px solid transparent;font-size:12px;transition:opacity 180ms ease;'
        pickerBadgesEl.append(chip)
      }

      pickerSandboxBtn = document.createElement('button')
      pickerSandboxBtn.type = 'button'
      pickerSandboxBtn.style.cssText =
        'height:24px;padding:0 9px;border-radius:8px;border:1px solid transparent;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:background 140ms ease,border-color 140ms ease;'
      pickerSandboxBtn.addEventListener('click', () => {
        const nextOn = !progression.isSandboxUnlockAll()
        progression.setSandboxUnlockAll(nextOn)
        if (!nextOn) {
          // Recall any currently active Pokémon that are locked again
          const activeNow = getActiveCompanionIds().filter(id => progression.isUnlocked(id))
          setActiveCompanionsCommand(activeNow, true)
        } else {
          syncPickerVisuals()
        }
      })

      badgeRow.append(pickerBadgesEl, pickerSandboxBtn)
      xpBox.append(xpTop, barTrack, pickerStatsEl, badgeRow)
      panel.append(xpBox)
    }

    // Inline feedback hint (e.g. team full or locked Pokémon)
    pickerHintEl = document.createElement('div')
    pickerHintEl.style.cssText =
      'display:none;padding:6px 9px;border-radius:9px;margin-bottom:8px;font-size:11px;font-weight:600;background:rgba(242,201,76,0.16);border:1px solid rgba(242,201,76,0.48);color:#FFE07D;'
    panel.append(pickerHintEl)

    // 3. Scrollable 2-Column Pokédex & Box Grid (all 9+ Pokémon!)
    const grid = document.createElement('div')
    grid.style.cssText =
      'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:7px;margin-bottom:10px;max-height:min(306px,42vh);overflow-y:auto;padding-right:2px;'

    for (const c of companions) {
      const meta = ELEMENT_META[c.def.element] || ELEMENT_META.electric
      const card = document.createElement('button')
      card.type = 'button'
      card.style.cssText = [
        'box-sizing:border-box',
        'width:100%',
        'display:flex',
        'align-items:center',
        'gap:7px',
        'padding:6px 8px',
        'border-radius:11px',
        'border:1.5px solid transparent',
        'cursor:pointer',
        'text-align:left',
        'color:inherit',
        'transition:transform 110ms ease,opacity 140ms ease,border-color 140ms ease,background 140ms ease'
      ].join(';')
      card.addEventListener('click', () => toggleCompanionCommand(c.id))

      const thumb = document.createElement('canvas')
      thumb.width = 44
      thumb.height = 44
      thumb.style.cssText = 'width:38px;height:38px;image-rendering:pixelated;flex-shrink:0;'

      const info = document.createElement('div')
      info.style.cssText = 'display:flex;flex-direction:column;min-width:0;'

      const nameEl = document.createElement('span')
      nameEl.textContent = `${c.name} ${meta.icon}`
      nameEl.style.cssText = 'font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'

      const statusEl = document.createElement('span')
      statusEl.style.cssText = 'font-size:10px;font-weight:600;margin-top:2px;white-space:nowrap;'

      info.append(nameEl, statusEl)
      card.append(thumb, info)
      grid.append(card)
      pickerCards.set(c.id, { card, thumb, nameEl, statusEl })
    }
    panel.append(grid)

    // 3b. Compact Season & Time-of-Day Switchers (4 Seasons + Day / Sunset / Night / Theme / Auto)
    const envBox = document.createElement('div')
    envBox.style.cssText =
      'display:flex;flex-direction:column;gap:5px;margin-bottom:9px;padding:6px 8px;border-radius:10px;background:rgba(128,128,128,0.08);border:1px solid rgba(128,128,128,0.13);'

    const seasonRow = document.createElement('div')
    seasonRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;'

    pickerSeasonLabelEl = document.createElement('span')
    pickerSeasonLabelEl.style.cssText = 'font-size:10.5px;font-weight:700;white-space:nowrap;'

    const seasonBtnsWrap = document.createElement('div')
    seasonBtnsWrap.style.cssText = 'display:flex;align-items:center;gap:4px;'
    pickerSeasonBtns = []
    for (const [val, icon] of [
      ['auto', 'Auto'],
      ['spring', '🌸'],
      ['summer', '☀️'],
      ['autumn', '🍁'],
      ['winter', '❄️']
    ]) {
      const sb = document.createElement('button')
      sb.type = 'button'
      sb.dataset.seasonVal = val
      sb.textContent = icon
      sb.style.cssText =
        'height:22px;min-width:28px;padding:0 6px;border-radius:7px;border:1px solid transparent;font-size:11px;font-weight:700;cursor:pointer;line-height:1;'
      sb.addEventListener('click', () => {
        seasonMode = val
        evictUnusedSeasons(resolveSeason(seasonMode))
        onSeasonModeChange?.(val)
        syncPickerVisuals()
        present()
        ensureLoop()
        renderStill()
      })
      pickerSeasonBtns.push(sb)
      seasonBtnsWrap.append(sb)
    }
    seasonRow.append(pickerSeasonLabelEl, seasonBtnsWrap)

    const skyRow = document.createElement('div')
    skyRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;'

    pickerSkyLabelEl = document.createElement('span')
    pickerSkyLabelEl.style.cssText = 'font-size:10.5px;font-weight:700;white-space:nowrap;'

    const skyBtnsWrap = document.createElement('div')
    skyBtnsWrap.style.cssText = 'display:flex;align-items:center;gap:4px;'
    pickerSkyBtns = []
    for (const [val, icon] of [
      ['auto', 'Auto'],
      ['day', '☀️'],
      ['sunset', '🌇'],
      ['night', '🌙'],
      ['theme', '🌗']
    ]) {
      const kb = document.createElement('button')
      kb.type = 'button'
      kb.dataset.skyVal = val
      kb.textContent = icon
      kb.style.cssText =
        'height:22px;min-width:28px;padding:0 6px;border-radius:7px;border:1px solid transparent;font-size:11px;font-weight:700;cursor:pointer;line-height:1;'
      kb.addEventListener('click', () => {
        skyMode = val
        skyCache = null
        onSkyModeChange?.(val)
        syncPickerVisuals()
        present()
        ensureLoop()
        renderStill()
      })
      pickerSkyBtns.push(kb)
      skyBtnsWrap.append(kb)
    }
    skyRow.append(pickerSkyLabelEl, skyBtnsWrap)

    envBox.append(seasonRow, skyRow)
    panel.append(envBox)

    // 4. Quick preset + Rally footer
    const footer = document.createElement('div')
    footer.style.cssText = 'display:flex;align-items:center;gap:6px;'

    const addFooterBtn = (action, onClick) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.dataset.pickerAction = action
      b.style.cssText = [
        'box-sizing:border-box',
        'flex:1 1 auto',
        'padding:6px 7px',
        'border-radius:8px',
        'border:1px solid transparent',
        'font-size:11px',
        'font-weight:600',
        'cursor:pointer',
        'white-space:nowrap',
        'text-align:center'
      ].join(';')
      b.addEventListener('click', onClick)
      footer.append(b)
      pickerFooterBtns[action] = b
    }

    addFooterBtn('all', () => {
      const unlocked = progression ? progression.getUnlockedIds() : companions.map(c => c.id)
      setActiveCompanionsCommand(unlocked)
    })
    addFooterBtn('starter', () => {
      const sid = progression?.getStarterId?.() || 'pikachu'
      setActiveCompanionsCommand([sid])
    })
    addFooterBtn('none', () => setActiveCompanionsCommand([]))
    addFooterBtn('rally', () => {
      closePickerCommand()
      triggerRallyCommand()
    })

    panel.append(footer)
    document.body.append(panel)
    pickerEl = panel
    drawPickerThumbnails()
    syncPickerVisuals()
    return panel
  }

  const openPickerCommand = () => {
    if (progression && !progression.hasChosenStarter()) {
      openStarterModalCommand()
      return
    }
    updateLedge()
    closeStarterModalCommand()
    ensurePickerDom()
    pickerOpen = true
    pickerEl.style.display = 'block'
    drawPickerThumbnails()
    syncPickerVisuals()
    positionPicker()
    pokeballProp.shake = 0.7
    pokeballProp.glow = 0.95
    present()
    ensureLoop()
    renderStill()
  }

  const togglePickerCommand = () => {
    if (pickerOpen) closePickerCommand()
    else openPickerCommand()
  }

  const readGround = () => {
    const fallback = dark ? '#0D1016' : '#F4F6F0'
    const probe = document.createElement('i')
    probe.style.cssText = `position:absolute;width:0;height:0;visibility:hidden;color:var(--ui-bg-chrome, ${fallback})`
    document.body.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color || fallback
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

  const getPropRects = ledge => {
    if (!ledge || ledge.rect.width < 300) return null
    const pad = Math.max(16, ledge.radius + 8)
    const y = ledge.y
    return {
      pokeball: { x: ledge.rect.left + pad + 20, y, size: 38 },
      basket: { x: ledge.rect.right - pad - 22, y, size: 42 }
    }
  }

  const updateLedge = () => {
    const { pane, covered, empty } = layout.read()
    landing = empty
    targetDim = landing ? 1 : dark ? 0.18 : 0.34

    let found = null
    if (!covered) {
      for (const el of (pane || document).querySelectorAll(COMPOSER)) {
        const rect = el.getBoundingClientRect()
        if (rect.width < 120 || rect.height < 20 || rect.bottom < 0 || rect.top > H) continue
        const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
        if (!top || !(el.contains(top) || top.contains(el))) continue

        const ledge = ledgeOf(el)
        const radius = parseFloat(getComputedStyle(ledge.el).borderTopLeftRadius) || 12
        const pad = Math.max(16, radius + 10)
        found = {
          el,
          dock: el.closest(DOCK),
          rect: ledge.rect,
          radius,
          y: ledge.rect.top + 1,
          leftX: ledge.rect.left + pad,
          rightX: ledge.rect.right - pad
        }
        break
      }
    }

    if (found && (!currentLedge || currentLedge.el !== found.el)) {
      sizes.disconnect()
      sizes.observe(found.el)
      if (found.dock) sizes.observe(found.dock)
    } else if (!found && currentLedge) {
      sizes.disconnect()
    }
    currentLedge = found
  }

  const throwBerryCommand = (fromBasket = false) => {
    updateLedge()
    const xform = getSceneryTransform()
    const toPond = Math.random() < 0.34
    const targetU = toPond ? rand(0.70, 0.87) : rand(0.16, 0.48)
    const targetV = toPond ? rand(0.76, 0.89) : rand(0.76, 0.91)
    const dest = uvToScreen(targetU, targetV, xform)
    const props = getPropRects(currentLedge)
    progression?.recordCareInteraction?.('berry')

    if (props && (fromBasket || currentLedge)) {
      basketProp.bob = 1
      if (motion.matches || !animateEnabled) {
        director.placeBerry(targetU, targetV, toPond, companions, particles, xform)
        renderStill()
        return
      }
      director.launchBerryArc(props.basket.x, props.basket.y - 22, dest.x, dest.y, targetU, targetV, toPond)
      present()
      ensureLoop()
      return
    }
    director.placeBerry(targetU, targetV, toPond, companions, particles, xform)
    present()
    ensureLoop()
  }

  const triggerRallyCommand = () => {
    updateLedge()
    pokeballProp.shake = 1
    pokeballProp.glow = 1
    const props = getPropRects(currentLedge)
    if (props) {
      particles.spawnSparks(props.pokeball.x, props.pokeball.y - 20, 9, 'front')
    }
    director.triggerRally(companions, particles, getSceneryTransform())
    present()
    ensureLoop()
    if (motion.matches || !animateEnabled) renderStill()
  }

  const lightCampfireCommand = () => {
    updateLedge()
    director.requestLightCampfire(companions, particles, getSceneryTransform())
    progression?.recordCareInteraction?.('campfire')
    present()
    ensureLoop()
  }

  const triggerCampfireFlareCommand = () => {
    updateLedge()
    director.triggerCampfireFlare(companions, particles, getSceneryTransform())
    present()
    ensureLoop()
  }

  const triggerCompanionTrickCommand = (id, trickKind) => {
    const c = companions.find(m => m.id === id)
    if (!c) return
    if (c.disabled) applyCompanionEnabled(c, true, false)
    c.trickKind = trickKind
    c.trickTimer = 4.2
    c.hopVel = 88
    if (trickKind === 'water_gun') {
      c.onComposer = false
      c.u = 0.79
      c.v = 0.80
      c.targetU = 0.79
      c.targetV = 0.80
      c.facingRight = false
      c.inWater = true
    }
    present()
    ensureLoop()
  }

  const triggerEnterSweep = () => {
    activityBridge.notifyMessageSent()
    if (!currentLedge) return
    pokeballProp.glow = Math.max(pokeballProp.glow, 0.9)
    enterSweeps.push({
      left: currentLedge.leftX - 4,
      right: currentLedge.rightX + 4,
      y: currentLedge.y,
      age: 0,
      life: 0.65
    })
    const span = currentLedge.rightX - currentLedge.leftX
    for (let i = 0; i < 6; i++) {
      const x = currentLedge.leftX + span * ((i + 0.5) / 6)
      particles.spawnSparks(x, currentLedge.y - 4, 2, 'front')
      if (i % 2 === 0) particles.spawnElectricArc(x, currentLedge.y - 6, 20, 'front')
    }
    present()
    ensureLoop()
  }

  const checkPresence = now => {
    const aiActive = activityBridge.isAiActive(now)
    const quiet = (now - seen) / 1000
    const fxActive =
      aiActive ||
      director.campfire.intensity > 0 ||
      director.campfire.pendingLight ||
      companions.some(c => c.trickTimer > 0 || c.waterMission || c.fireMission) ||
      enterSweeps.length > 0 ||
      director.flyingBerries.length > 0 ||
      director.berries.length > 0 ||
      director.isRallyActive() ||
      pokeballFx.length > 0 ||
      pokeballProp.glow > 0.02 ||
      basketProp.bob > 0.02

    const lullLimit = focused ? 90 : 4
    active = animateEnabled && (quiet < lullLimit || (focused && fxActive))
  }

  // ── Input Listeners (Passive, Non-Blocking) ───────────────────────────────
  const onMove = event => {
    if (focused && !active && running && animateEnabled) present()
    if (W > 0 && H > 0) {
      targetParallaxX = clamp((event.clientX / W - 0.5) * -12, -8, 8)
      targetParallaxY = clamp((event.clientY / H - 0.5) * -7, -4, 4)
      const fp = uvToScreen(director.campfire.u, director.campfire.v, getSceneryTransform())
      hoverCampfire =
        Math.abs(event.clientX - fp.x) < 42 && event.clientY >= fp.y - 54 && event.clientY <= fp.y + 18
      const props = getPropRects(currentLedge)
      hoverPokeball = Boolean(
        props &&
          Math.abs(event.clientX - props.pokeball.x) < 28 &&
          event.clientY >= props.pokeball.y - 46 &&
          event.clientY <= props.pokeball.y + 8
      )
    }
  }

  const onDown = event => {
    present()
    if (event.button !== 0 || !running) return
    const mx = event.clientX
    const my = event.clientY

    const target = event.target instanceof Element ? event.target : null
    if (pickerOpen && pickerEl && target && pickerEl.contains(target)) return
    if (starterOpen && starterEl && target && starterEl.contains(target)) return

    // 1. Composer corner props (Left: Poké Ball -> Pokémon Selector, Right: Berry Basket -> Toss Berry)
    const props = getPropRects(currentLedge)
    if (props) {
      if (Math.abs(mx - props.pokeball.x) < 28 && my >= props.pokeball.y - 46 && my <= props.pokeball.y + 8) {
        togglePickerCommand()
        return
      }
      if (Math.abs(mx - props.basket.x) < 30 && my >= props.basket.y - 46 && my <= props.basket.y + 8) {
        if (pickerOpen) closePickerCommand()
        throwBerryCommand(true)
        return
      }
    }

    if (pickerOpen) {
      closePickerCommand()
      return
    }

    // 2. Pet a Pokémon perched on the chat bar (works even above composer!)
    const xform = getSceneryTransform()
    if (companionsEnabled) {
      const barCompanions = companions.filter(c => !c.disabled && c.onComposer)
      if (barCompanions.length && director.tryPetCompanion(mx, my, barCompanions, particles, xform)) {
        progression?.recordCareInteraction?.('pet')
        ensureLoop()
        return
      }
    }

    if (target && target.closest(INTERACTIVE_UI)) return

    // 3. Click the Campfire stone ring -> Charmander sprints over & ignites it!
    if (companionsEnabled && director.tryClickCampfire(mx, my, companions, particles, xform)) {
      progression?.recordCareInteraction?.('campfire')
      ensureLoop()
      return
    }

    // 4. Click directly on any world Pokémon to pet it (triggers signature reaction!)
    if (companionsEnabled) {
      const worldCompanions = companions.filter(c => !c.disabled && !c.onComposer)
      if (director.tryPetCompanion(mx, my, worldCompanions, particles, xform)) {
        progression?.recordCareInteraction?.('pet')
        ensureLoop()
        return
      }
    }

    // 5. Click empty landing meadow/pond to toss a fresh Oran Berry right there!
    if (landing && companionsEnabled) {
      const uv = screenToUv(mx, my, xform)
      const clampedU = clamp(uv.u, 0.14, 0.90)
      const clampedV = clamp(uv.v, 0.72, 0.93)
      const inWater = pointInPoly(clampedU, clampedV, themeConfig.zones.pond)
      director.placeBerry(clampedU, clampedV, inWater, companions, particles, xform)
      progression?.recordCareInteraction?.('berry')
      ensureLoop()
    }
  }

  const onKey = event => {
    present()
    if (event.key === 'Escape') {
      if (pickerOpen) {
        closePickerCommand()
        return
      }
      if (starterOpen) {
        closeStarterModalCommand()
        return
      }
    }
    if (!running || !currentLedge) return
    const target = event.target instanceof Element ? event.target : null
    const inComposer = Boolean(
      target &&
        (target.closest(`${DOCK}, [data-slot="composer-root"], ${COMPOSER}`) ||
          target.matches('textarea, input[type="text"], [contenteditable="true"]'))
    )
    if (!inComposer) return

    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      triggerEnterSweep()
      return
    }
    if (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Tab') {
      activityBridge.notifyTyping()
      const rx = rand(currentLedge.leftX + 28, currentLedge.rightX - 28)
      if (Math.random() < 0.65) {
        particles.spawnSparks(rx, currentLedge.y - 2, 2, 'front')
      }
      if (Math.random() < 0.25) {
        particles.spawnElectricArc(rx, currentLedge.y - 6, 18, 'front')
      }
      ensureLoop()
    }
  }

  // ── Simulation Step ───────────────────────────────────────────────────────
  const step = dt => {
    const now = performance.now()
    const aiMode = activityBridge.getMode(now)

    parallaxX += (targetParallaxX - parallaxX) * Math.min(1, dt * 4)
    parallaxY += (targetParallaxY - parallaxY) * Math.min(1, dt * 4)

    pokeballProp.shake = Math.max(0, pokeballProp.shake - dt * 1.9)
    pokeballProp.glow = Math.max(0, pokeballProp.glow - dt * 0.9)
    if (activityBridge.snapshot.busy) {
      pokeballProp.glow = Math.max(pokeballProp.glow, 0.58 + 0.32 * Math.sin(clock * 4.5))
    }
    basketProp.bob = Math.max(0, basketProp.bob - dt * 2.6)

    for (let i = enterSweeps.length - 1; i >= 0; i--) {
      enterSweeps[i].age += dt
      if (enterSweeps[i].age >= enterSweeps[i].life) enterSweeps.splice(i, 1)
    }

    const xformFx = getSceneryTransform()
    for (let i = pokeballFx.length - 1; i >= 0; i--) {
      const fx = pokeballFx[i]
      fx.age += dt
      if (fx.age < 0) continue

      const t = clamp(fx.age / fx.duration, 0, 1)
      const origin = getPokeballOrigin()
      fx.originX = origin.x
      fx.originY = origin.y
      const dest = fx.fromScreen || uvToScreen(fx.u, fx.v, xformFx)

      if (fx.kind === 'release') {
        if (!fx.launched) {
          fx.launched = true
          pokeballProp.shake = Math.max(pokeballProp.shake, 0.85)
          pokeballProp.glow = 1.0
          particles.spawnPokeballGlitter(origin.x, origin.y, 7, 'front')
        }
        // Trailing anime stars peeling off the comet tail during Beat 1
        if (t < 0.42) {
          fx.sparkTimer -= dt
          if (fx.sparkTimer <= 0) {
            fx.sparkTimer = 0.045
            const bt = easeOutCubic(t / 0.42)
            const cpX = lerp(origin.x, dest.x, 0.48)
            const cpY = Math.min(origin.y, dest.y - 26) - 125
            const inv = 1 - bt
            const px = inv * inv * origin.x + 2 * inv * bt * cpX + bt * bt * dest.x
            const py = inv * inv * origin.y + 2 * inv * bt * cpY + bt * bt * (dest.y - 26)
            particles.spawnPokeballGlitter(px, py, 2, 'front')
          }
        }
        // Impact burst when beam hits the landing spot (Beat 2 starts!)
        if (t >= 0.42 && !fx.impacted) {
          fx.impacted = true
          if (fx.inWater) {
            particles.spawnWaterSplash(dest.x, dest.y - 4, 7, true, 'back')
            particles.spawnPokeballGlitter(dest.x, dest.y - 22, 6, 'front')
          } else {
            particles.spawnPokeballGlitter(dest.x, dest.y - 22, 9, 'front')
          }
        }
        // Reveal real full-color Pokémon underneath fading white silhouette (Beat 3!)
        if (t >= 0.74 && !fx.revealed) {
          fx.revealed = true
          if (!fx.c.disabled) {
            fx.c.releaseHidden = false
            fx.c.hopVel = 126
            fx.c.petTimer = 1.25
            fx.c.clip = 'celebrate'
            fx.c.spawnElemental(particles, dest.x, dest.y - 28, 'back', 7)
            particles.spawnEmote('star', dest.x, dest.y - 68, 'back')
          }
        }
      } else {
        // Recall: shrink silhouette -> beam zips back into Poké Ball
        if (!fx.launched) {
          fx.launched = true
          particles.spawnPokeballGlitter(dest.x, dest.y - 28, 6, 'front')
        }
        if (t >= 0.36 && t < 0.96) {
          fx.sparkTimer -= dt
          if (fx.sparkTimer <= 0) {
            fx.sparkTimer = 0.05
            const bt = easeOutCubic((t - 0.36) / 0.62)
            const cpX = lerp(dest.x, origin.x, 0.52)
            const cpY = Math.min(origin.y, dest.y - 26) - 115
            const inv = 1 - bt
            const px = inv * inv * dest.x + 2 * inv * bt * cpX + bt * bt * origin.x
            const py = inv * inv * (dest.y - 26) + 2 * inv * bt * cpY + bt * bt * origin.y
            particles.spawnPokeballGlitter(px, py, 2, 'front')
          }
        }
        if (t >= 0.95 && !fx.impacted) {
          fx.impacted = true
          pokeballProp.shake = Math.max(pokeballProp.shake, 0.75)
          pokeballProp.glow = 0.95
          particles.spawnPokeballGlitter(origin.x, origin.y, 7, 'front')
        }
      }

      if (fx.age >= fx.duration) {
        if (fx.kind === 'release') fx.c.releaseHidden = false
        else if (fx.kind === 'recall' && fx.c.disabled && fx.c.def.externalSprite) {
          // Free decoded GPU sprite sheet once the Pokémon is safely back in the Box!
          externalSheets.delete(fx.c.id)
        }
        pokeballFx.splice(i, 1)
      }
    }

    for (const f of fireflies) {
      f.phase += f.speed * dt
      f.u += (f.vx + Math.sin(f.phase * 0.7) * 0.008) * dt
      f.v += (f.vy + Math.cos(f.phase * 0.9) * 0.006) * dt
      if (f.u < 0.05) f.vx = Math.abs(f.vx)
      if (f.u > 0.95) f.vx = -Math.abs(f.vx)
      if (f.v < 0.55) f.vy = Math.abs(f.vy)
      if (f.v > 0.94) f.vy = -Math.abs(f.vy)
    }

    const activeSeason = resolveSeason(seasonMode)
    if (activeSeason !== 'summer') {
      const windMult = activeSeason === 'winter' ? 0.62 : activeSeason === 'spring' ? 1.15 : 0.95
      const fallMult = activeSeason === 'winter' ? 0.85 : activeSeason === 'spring' ? 0.78 : 0.92
      for (const m of weatherMotes) {
        m.phase += m.swaySpeed * dt
        m.spin += m.spinSpeed * dt
        const sway = Math.sin(m.phase) * (activeSeason === 'autumn' ? 0.022 : 0.012) * m.depth
        m.x += (m.driftX * windMult * m.depth + sway) * dt
        m.y += m.fallSpeed * fallMult * m.depth * dt
        if (m.y > 1.03) {
          m.y = -0.03
          m.x = (m.x + 0.37) % 1
        }
        if (m.x > 1.04) m.x -= 1.08
        if (m.x < -0.04) m.x += 1.08
      }
    }

    const xform = getSceneryTransform()
    if (companionsEnabled) {
      director.step(dt, aiMode, companions, particles, xform)
      stepCompanions({
        dt,
        clock,
        companions,
        aiMode,
        activeToolKind: activityBridge.snapshot.activeToolKind,
        rallyActive: director.isRallyActive(),
        campfire: director.campfire,
        ledge: currentLedge,
        composerPerchEnabled,
        particles,
        xform,
        viewW: W,
        viewH: H,
        themeConfig,
        onCareEvent: kind => progression?.recordCareInteraction?.(kind)
      })
    }

    particles.step(dt)
  }

  // ── Back Canvas Painting (Pixel-4K Crisp HD-2D!) ──────────────────────────
  // Cache the sky at source resolution, not another window-sized DPR bitmap.
  // Auto mode changes blend weights once a minute. Parallax only translates it.
  let skyCache = null
  const sceneImage = (season, sky) => {
    const day = sky.day > 0.01 && getSeasonalSky(season, 'day', bgDayImg)
    const sunset = sky.sunset > 0.01 && getSeasonalSky(season, 'sunset', bgSunsetImg)
    const night = sky.night > 0.01 && getSeasonalSky(season, 'night', bgNightImg)
    const base = day || sunset || night
    if (!base || !(day && sunset || day && night || sunset && night)) return base
    if (skyCache && skyCache.day === day && skyCache.sunset === sunset && skyCache.night === night &&
        skyCache.a === sky.sunset && skyCache.b === sky.night) return skyCache.canvas
    const canvas = skyCache?.canvas || document.createElement('canvas')
    canvas.width = base.naturalWidth
    canvas.height = base.naturalHeight
    const context = canvas.getContext('2d')
    context.drawImage(base, 0, 0)
    if (sunset && day) { context.globalAlpha = sky.sunset; context.drawImage(sunset, 0, 0) }
    if (night) { context.globalAlpha = sky.night; context.drawImage(night, 0, 0) }
    skyCache = { day, sunset, night, canvas, a: sky.sunset, b: sky.night }
    return canvas
  }

  const paintBackground = () => {
    bg.setTransform(dpr, 0, 0, dpr, 0, 0)
    bg.clearRect(0, 0, W, H)

    const sky = computeSkyWeights(skyMode, dark)
    const activeSeason = resolveSeason(seasonMode)
    const xform = getSceneryTransform()

    // 1. Full-Res 1344x756 HD-2D Day / Sunset / Night crossfade with lazy seasonal palette transform!
    bg.imageSmoothingEnabled = true
    bg.imageSmoothingQuality = 'high'
    const scene = sceneImage(activeSeason, sky)
    if (scene) bg.drawImage(scene, xform.drawX, xform.drawY, xform.drawW, xform.drawH)

    // 2. Twinkling night stars
    if (sky.nightness > 0.25) {
      bg.imageSmoothingEnabled = false
      for (const s of stars) {
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock * s.speed + s.phase))
        const a = tw * clamp((sky.nightness - 0.25) / 0.75, 0, 1) * 0.88
        if (a < 0.04) continue
        const p = uvToScreen(s.u, s.v, xform)
        bg.fillStyle = `rgba(248, 250, 255, ${a.toFixed(3)})`
        bg.fillRect(Math.round(p.x), Math.round(p.y), s.size, s.size)
      }
    }

    // 3. Shimmering pixel glints on the Kanto pond
    bg.imageSmoothingEnabled = false
    for (const gl of pondGlints) {
      const p = uvToScreen(gl.u, gl.v, xform)
      const pulse = 0.5 + 0.5 * Math.sin(clock * 2.1 + gl.phase)
      const shift = Math.sin(clock * 0.9 + gl.phase) * 5
      bg.fillStyle =
        sky.nightness > 0.55
          ? `rgba(186, 224, 255, ${(0.14 + pulse * 0.28).toFixed(3)})`
          : sky.sunsetness > 0.45
            ? `rgba(255, 220, 170, ${(0.16 + pulse * 0.30).toFixed(3)})`
            : `rgba(242, 253, 255, ${(0.20 + pulse * 0.35).toFixed(3)})`
      bg.fillRect(Math.round(p.x + shift), Math.round(p.y), Math.round(gl.w * (0.7 + pulse * 0.4)), 2)
    }

    // 4. Dynamic warm firelight from Charmander's tail + lit Campfire!
    const cf = director.campfire
    if (cf.intensity > 0.01) {
      const fp = uvToScreen(cf.u, cf.v, xform)
      const flicker = 0.88 + 0.12 * Math.sin(clock * 13.5) + 0.06 * Math.cos(clock * 21.0)
      const radius = (72 + 128 * cf.intensity) * flicker
      const nightBoost = 0.34 + 0.66 * sky.nightness
      const strength = clamp(0.18 + cf.intensity * 0.46, 0.12, 0.62) * nightBoost * flicker
      const grad = bg.createRadialGradient(fp.x, fp.y - 16, 6, fp.x, fp.y - 16, radius)
      grad.addColorStop(0, `rgba(255, 206, 96, ${strength.toFixed(3)})`)
      grad.addColorStop(0.45, `rgba(255, 128, 40, ${(strength * 0.52).toFixed(3)})`)
      grad.addColorStop(1, 'rgba(255, 86, 20, 0)')
      bg.fillStyle = grad
      bg.beginPath()
      bg.arc(fp.x, fp.y - 16, radius, 0, Math.PI * 2)
      bg.fill()
    }

    if (companionsEnabled && sky.nightness > 0.18) {
      const charmander = companions.find(c => !c.disabled && !c.releaseHidden && c.def.element === 'fire' && !c.onComposer)
      if (charmander) {
        const cp = uvToScreen(charmander.u, charmander.v, xform)
        const flicker = 0.86 + 0.14 * Math.sin(clock * 11.5)
        const busyBoost = activityBridge.snapshot.busy ? 1.35 : 1.0
        const radius = 98 * flicker * busyBoost
        const strength = clamp(sky.nightness, 0.2, 1) * 0.4 * flicker
        const grad = bg.createRadialGradient(cp.x, cp.y - 32, 4, cp.x, cp.y - 32, radius)
        grad.addColorStop(0, `rgba(255, 182, 74, ${strength.toFixed(3)})`)
        grad.addColorStop(0.55, `rgba(255, 114, 42, ${(strength * 0.44).toFixed(3)})`)
        grad.addColorStop(1, 'rgba(255, 96, 24, 0)')
        bg.fillStyle = grad
        bg.beginPath()
        bg.arc(cp.x, cp.y - 32, radius, 0, Math.PI * 2)
        bg.fill()
      }
    }

    // 5. Water ripples under sprites
    particles.paint(bg, 'back', 'ripples')

    // 6. Depth-sorted Interactive Campfire + Oran Berries + 4 BIGGER Crisp 128px Pokémon!
    if (companionsEnabled && atlasImg) {
      // Because cellSize=128, spriteScale ~0.78..0.95 draws 100..122px tall with 1:1 ultra-crisp detail!
      const baseScreenFactor = clamp(W / 1280, 0.85, 1.32)
      const spriteScale = (themeConfig.spriteScale || 0.86) * baseScreenFactor * (64 / cellSize) * 1.48
      const renderables = []

      // Interactive Stone-Ring Campfire in clearing
      const fp = uvToScreen(cf.u, cf.v, xform)
      renderables.push({ sortY: fp.y, kind: 'campfire', x: fp.x, y: fp.y })

      for (const b of director.berries) {
        const bp = uvToScreen(b.u, b.v, xform)
        renderables.push({ sortY: bp.y, kind: 'berry', berry: b, x: bp.x, y: bp.y })
      }
      for (const c of companions) {
        if (c.disabled || c.releaseHidden || c.onComposer) continue
        const cp = uvToScreen(c.u, c.v, xform)
        renderables.push({ sortY: cp.y, kind: 'companion', c, x: cp.x, y: cp.y })
      }

      renderables.sort((a, b) => a.sortY - b.sortY)

      for (const item of renderables) {
        if (item.kind === 'campfire') {
          const cfScale = 0.68 * baseScreenFactor * (128 / cellSize)
          const baseSprite = cf.intensity <= 0.005 ? propMap.campfireBaseUnlit : propMap.campfireBaseLit

          // Ground shadow under stone ring
          bg.fillStyle = 'rgba(12, 18, 14, 0.34)'
          bg.beginPath()
          bg.ellipse(Math.round(item.x), Math.round(item.y - 2), 28 * baseScreenFactor, 9 * baseScreenFactor, 0, 0, Math.PI * 2)
          bg.fill()

          // Subtle hover highlight ring so the user feels it's clickable!
          if (hoverCampfire) {
            bg.strokeStyle = 'rgba(255, 214, 96, 0.65)'
            bg.lineWidth = 2
            bg.beginPath()
            bg.ellipse(Math.round(item.x), Math.round(item.y - 4), 34 * baseScreenFactor, 12 * baseScreenFactor, 0, 0, Math.PI * 2)
            bg.stroke()
          }

          // 1. STATIC stone ring + crossed logs (100% still — NEVER bounces or squashes!)
          drawAtlasSprite(bg, atlasImg, cellSize, baseSprite.col, baseSprite.row, item.x, item.y + 6, {
            scale: cfScale,
            squashX: 1,
            squashY: 1,
            anchor: 'bottom'
          })

          // 2. SEPARATE ANIMATED FLAME LAYER ONLY! (dances smoothly while stones stay planted!)
          if (cf.intensity > 0.005) {
            const tick = Math.floor(clock * 8.5)
            const flameSprite =
              cf.intensity <= 0.30
                ? tick % 2 === 0 ? propMap.flameLow0 : propMap.flameLow1
                : cf.intensity <= 0.68
                  ? tick % 2 === 0 ? propMap.flameMed0 : propMap.flameMed1
                  : [propMap.flameHigh0, propMap.flameHigh1, propMap.flameHigh2][tick % 3]

            if (flameSprite) {
              const flickerY = 1 + Math.sin(clock * 15.0) * 0.045
              const flickerX = 1 - Math.sin(clock * 15.0) * 0.025
              drawAtlasSprite(bg, atlasImg, cellSize, flameSprite.col, flameSprite.row, item.x, item.y + 6, {
                scale: cfScale * (cf.outOfControl ? 1.15 : 1),
                squashX: flickerX,
                squashY: flickerY,
                anchor: 'bottom'
              })
            }

            // 3. Playful runaway spread grass flames around the stone ring!
            if (cf.spreadLevel > 0.02) {
              const level = clamp(cf.spreadLevel, 0, 1)
              for (const sp of cf.spreadSpots) {
                const spSprite =
                  level > 0.40
                    ? [propMap.flameHigh0, propMap.flameHigh1, propMap.flameHigh2][(tick + sp.phase) % 3]
                    : (tick + sp.phase) % 2 === 0
                      ? propMap.flameMed0
                      : propMap.flameMed1
                if (!spSprite) continue
                const sScale = cfScale * sp.scale * lerp(0.55, 1.0, level)
                const sx = item.x + sp.dx * baseScreenFactor
                const sy = item.y + sp.dy * baseScreenFactor + 10
                drawAtlasSprite(bg, atlasImg, cellSize, spSprite.col, spSprite.row, sx, sy, {
                  scale: sScale,
                  squashX: 1 - Math.sin(clock * 16 + sp.phase) * 0.05,
                  squashY: 1 + Math.sin(clock * 16 + sp.phase) * 0.07,
                  anchor: 'bottom'
                })
              }
            }
          }
          continue
        }

        if (item.kind === 'berry') {
          const bob = Math.sin(item.berry.bobPhase) * 3
          bg.fillStyle = 'rgba(15, 24, 18, 0.26)'
          bg.beginPath()
          bg.ellipse(Math.round(item.x), Math.round(item.y), 11, 4.5, 0, 0, Math.PI * 2)
          bg.fill()
          drawAtlasSprite(bg, atlasImg, cellSize, propMap.oranBerry.col, propMap.oranBerry.row, item.x, item.y - 2, {
            scale: 0.3 * baseScreenFactor * (128 / cellSize),
            hopY: bob,
            anchor: 'bottom'
          })
          continue
        }

        const { c, x, y } = item
        const sheet = getCompanionSheet(c)
        if (!sheet) continue
        const cScale = spriteScale * (c.def.scaleMult || 1)
        // When Squirtle is actively shooting Water Gun, lock on frame 13 (mouth open blowing!)
        const frame = c.def.element === 'water' && c.waterArcActive ? 13 : c.getCurrentFrame()

        if (c.inWater) {
          bg.strokeStyle = 'rgba(215, 248, 255, 0.56)'
          bg.lineWidth = 2.2
          bg.beginPath()
          bg.ellipse(Math.round(x), Math.round(y - 6), 30 * baseScreenFactor, 9 * baseScreenFactor, 0, 0, Math.PI * 2)
          bg.stroke()

          const waterBob = Math.sin(clock * 3.5 + c.row) * 2.5
          const clipRatio = c.hopY > 10 ? 0 : 0.24
          drawAtlasSprite(bg, sheet.img, cellSize, frame, sheet.row, x, y + 6, {
            scale: cScale,
            flipX: !c.facingRight,
            hopY: c.hopY + waterBob,
            squashX: c.squashX,
            squashY: c.squashY,
            waterClipRatio: clipRatio
          })

          // Squirtle parabolic Water Gun from exact open-mouth position (frame 13)!
          if (c.def.element === 'water' && c.waterArcActive && c.waterArcTarget) {
            const dir = c.facingRight ? 1 : -1
            const mouthFromBottom = (cellSize * (1 - clipRatio) - 72) * cScale
            const mx = x + dir * 19 * baseScreenFactor
            const my = y + 6 - mouthFromBottom - c.hopY - waterBob
            const tp = uvToScreen(c.waterArcTarget.u, c.waterArcTarget.v, xform)
            drawSquirtleWaterArc(bg, mx, my, tp.x, tp.y, baseScreenFactor, clock)
          }
        } else {
          // Ground contact shadow snugly hugging feet/belly (zero floating gap when sleeping!)
          const scaleMult = c.def.scaleMult || 1
          const isLying = c.clip === 'sleep' || c.clip === 'rest'
          const shadowScale = clamp(1 - c.hopY / 120, 0.55, 1) * scaleMult
          const shadowY = isLying ? y - 5 : y - 3
          const shadowRx = (isLying ? 31 : 25) * baseScreenFactor * shadowScale
          const shadowRy = (isLying ? 6.5 : 7.0) * baseScreenFactor * shadowScale
          const spriteOffsetY = isLying ? 5 : 3

          bg.fillStyle =
            sky.nightness > 0.5
              ? 'rgba(4, 6, 14, 0.50)'
              : activeSeason === 'winter'
                ? 'rgba(48, 74, 108, 0.28)'
                : 'rgba(14, 24, 16, 0.30)'
          bg.beginPath()
          bg.ellipse(Math.round(x), Math.round(shadowY), shadowRx, shadowRy, 0, 0, Math.PI * 2)
          bg.fill()

          drawAtlasSprite(bg, sheet.img, cellSize, frame, sheet.row, x, y + spriteOffsetY, {
            scale: cScale,
            flipX: !c.facingRight,
            hopY: c.hopY,
            squashX: c.squashX,
            squashY: c.squashY
          })

          // Draw Bulbasaur's animated pixel Vine Whip in front of its body!
          if (c.def.element === 'grass' && c.clip === 'tool') {
            drawBulbasaurVines(bg, x, y - c.hopY, c.facingRight, baseScreenFactor, clock)
          }

          // Draw Squirtle's parabolic Water Gun on land (e.g. putting out the runaway campfire!)
          if (c.def.element === 'water' && c.waterArcActive && c.waterArcTarget) {
            const dir = c.facingRight ? 1 : -1
            const mx = x + dir * 19 * baseScreenFactor
            const my = y - 39 * baseScreenFactor - c.hopY
            const tp = uvToScreen(c.waterArcTarget.u, c.waterArcTarget.v, xform)
            drawSquirtleWaterArc(bg, mx, my, tp.x, tp.y, baseScreenFactor, clock)
          }
        }
      }
    }

    // 6b. Foreground back-layer particles (sparks, embers, fountain droplets, leaves, emotes ON TOP of sprites!)
    particles.paint(bg, 'back', 'above')

    // 7. Glowing golden fireflies at night (spring/summer/autumn)
    if (sky.nightness > 0.35 && activeSeason !== 'winter') {
      const fStrength = clamp((sky.nightness - 0.35) / 0.65, 0, 1)
      for (const f of fireflies) {
        const p = uvToScreen(f.u, f.v, xform)
        const glow = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(f.phase))
        const a = glow * fStrength
        const rad = 12 * glow
        const grad = bg.createRadialGradient(p.x, p.y, 1, p.x, p.y, rad)
        grad.addColorStop(0, `rgba(255, 244, 150, ${(a * 0.85).toFixed(3)})`)
        grad.addColorStop(1, 'rgba(255, 220, 90, 0)')
        bg.fillStyle = grad
        bg.beginPath()
        bg.arc(p.x, p.y, rad, 0, Math.PI * 2)
        bg.fill()
        bg.fillStyle = `rgba(255, 252, 200, ${a.toFixed(3)})`
        bg.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2)
      }
    }

    // 7b. Seasonal Weather Layer (🌸 Cherry Blossoms, 🍁 Autumn Leaves, ❄️ Winter Snowflakes!)
    if (activeSeason !== 'summer') {
      bg.save()
      bg.imageSmoothingEnabled = false
      const count = activeSeason === 'winter' ? 64 : activeSeason === 'spring' ? 46 : 34
      for (let i = 0; i < count; i++) {
        const m = weatherMotes[i]
        const px = Math.round(m.x * W)
        const py = Math.round(m.y * H)
        const alpha = (0.48 + m.depth * 0.46) * (0.7 + 0.3 * dimLevel)

        if (activeSeason === 'spring') {
          // Fluttering pastel sakura cherry-blossom pixel petals!
          const colors =
            sky.nightness > 0.55
              ? ['#E6B8D6', '#F2D4E8', '#D199BF', '#FCEAF6']
              : sky.sunsetness > 0.45
                ? ['#FFB6C4', '#FFD1DC', '#FF99AF', '#FFE5EC']
                : ['#FFB3CE', '#FFD6E6', '#FF8FB8', '#FFEAF3']
          const flip = Math.cos(m.spin)
          const pw = Math.max(2, Math.round((3.5 + m.depth * 3.5) * (0.55 + 0.45 * Math.abs(flip))))
          const ph = Math.max(2, Math.round(2.5 + m.depth * 2.5))
          bg.save()
          bg.globalAlpha = clamp(alpha, 0, 0.94)
          bg.translate(px, py)
          bg.rotate(Math.sin(m.phase) * 0.7)
          bg.fillStyle = colors[m.tint % colors.length]
          bg.fillRect(-Math.round(pw * 0.5), -Math.round(ph * 0.5), pw, ph)
          bg.fillStyle = 'rgba(255, 255, 255, 0.55)'
          bg.fillRect(-Math.round(pw * 0.5), -Math.round(ph * 0.5), Math.max(1, pw - 2), 1)
          bg.restore()
        } else if (activeSeason === 'autumn') {
          // Tumbling warm golden-ochre & chestnut-brown autumn leaves (with a touch of olive!)
          const colors =
            sky.nightness > 0.55
              ? ['#A67244', '#8B5934', '#BA8B4E', '#6E7342']
              : ['#C47431', '#D99B38', '#9E5629', '#8A8D45']
          const flip = Math.cos(m.spin)
          const lw = Math.max(3, Math.round((4.5 + m.depth * 3.8) * (0.5 + 0.5 * Math.abs(flip))))
          const lh = Math.max(2, Math.round(3.0 + m.depth * 2.5))
          bg.save()
          bg.globalAlpha = clamp(alpha, 0, 0.94)
          bg.translate(px, py)
          bg.rotate(Math.sin(m.phase) * 1.1)
          bg.fillStyle = '#3B2312'
          bg.fillRect(-Math.round(lw * 0.5) - 1, -Math.round(lh * 0.5), lw + 2, lh)
          bg.fillStyle = colors[m.tint % colors.length]
          bg.fillRect(-Math.round(lw * 0.5), -Math.round(lh * 0.5), lw, lh)
          bg.restore()
        } else if (activeSeason === 'winter') {
          // Multi-depth fluffy pixel snowflakes!
          const sz = m.depth > 0.78 ? 4 : m.depth > 0.52 ? 3 : 2
          const snowColor =
            sky.nightness > 0.55
              ? '#DCEBFF'
              : sky.sunsetness > 0.45
                ? '#FFF0F5'
                : '#FFFFFF'
          bg.globalAlpha = clamp(alpha * (sz >= 4 ? 0.92 : 0.78), 0, 0.95)
          if (sz >= 4) {
            bg.fillStyle = 'rgba(205, 232, 255, 0.34)'
            bg.fillRect(px - 3, py - 3, 6, 6)
            bg.fillStyle = snowColor
            bg.fillRect(px - 2, py - 1, 4, 2)
            bg.fillRect(px - 1, py - 2, 2, 4)
          } else {
            bg.fillStyle = snowColor
            bg.fillRect(px, py, sz, sz)
          }
        }
      }
      bg.restore()
    }

    // 8. Sleek Active-Chat Readability Veil (Obsidian Black Gradient OR Active Theme Color Gradient — ZERO green mud!)
    const veilStrength = clamp(1 - dimLevel, 0, 0.92)
    if (veilStrength > 0.01) {
      bg.save()
      const grad = bg.createLinearGradient(0, 0, 0, H)

      let r = 8
      let g = 10
      let b = 14
      let mult = 1.0

      if (veilStyle === 'theme') {
        const rgbMatch = groundCss.match(/\d+/g)
        if (rgbMatch && rgbMatch.length >= 3) {
          r = Number(rgbMatch[0])
          g = Number(rgbMatch[1])
          b = Number(rgbMatch[2])
        }
      } else if (veilStyle === 'subtle') {
        if (!dark) {
          r = 248
          g = 249
          b = 250
        }
        mult = 0.72
      } else {
        // 'black' default: Pure sleek neutral obsidian-black gradient in Dark Mode,
        // or soft neutral frosted white-paper gradient in Light Mode so dark text stays razor-crisp!
        if (dark) {
          r = 6
          g = 8
          b = 12
        } else {
          r = 246
          g = 247
          b = 249
        }
      }

      // Extend the readability gradient smoothly all the way down to the writing bar
      // so chat text sitting right above the composer stays effortless to read even on bright Day scenery!
      const barStop = currentLedge ? clamp(currentLedge.y / Math.max(1, H), 0.72, 0.90) : 0.85
      const midStop = clamp(barStop - 0.20, 0.50, 0.70)
      const subStop = clamp(barStop + 0.08, barStop + 0.02, 0.96)

      const topA = clamp(veilStrength * 1.08 * mult, 0, 0.90)
      const midA = clamp(veilStrength * 0.96 * mult, 0, 0.82)
      const barA = clamp(veilStrength * 0.86 * mult, 0, 0.74)
      const subA = clamp(veilStrength * 0.58 * mult, 0, 0.52)
      const botA = clamp(veilStrength * 0.42 * mult, 0, 0.38)

      grad.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, ${topA.toFixed(3)})`)
      grad.addColorStop(midStop, `rgba(${r}, ${g}, ${b}, ${midA.toFixed(3)})`)
      grad.addColorStop(barStop, `rgba(${r}, ${g}, ${b}, ${barA.toFixed(3)})`)
      grad.addColorStop(subStop, `rgba(${r}, ${g}, ${b}, ${subA.toFixed(3)})`)
      grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, ${botA.toFixed(3)})`)

      bg.fillStyle = grad
      bg.fillRect(0, 0, W, H)
      bg.restore()
    }
  }

  // ── Front Canvas Painting (Composer Props, Multi-Pokémon Chat Bar, Sparks) ─
  const paintForeground = (force = true) => {
    // A static props layer can stay in the compositor until its geometry changes.
    const dynamic = pokeballProp.shake || pokeballProp.glow || basketProp.bob || enterSweeps.length ||
      pokeballFx.length || director.flyingBerries.length || particles.items.some(p => p.layer === 'front') ||
      (companionsEnabled && companions.some(c => c.onComposer && !c.disabled))
    const box = currentLedge?.rect
    const key = dynamic ? null : [box?.left, box?.top, box?.right, currentLedge?.radius, hoverPokeball, pickerOpen, !!atlasImg].join(':')
    if (!force && key !== null && key === frontKey) return
    frontKey = key
    fg.setTransform(dpr, 0, 0, dpr, 0, 0)
    fg.clearRect(0, 0, W, H)

    const scaleNorm = 128 / cellSize

    // 1. Composer corner props (Poké Ball -> Pokémon Selector + Berry Basket)
    const props = getPropRects(currentLedge)
    if (props && atlasImg) {
      const ballRot =
        pokeballProp.shake > 0 ? Math.sin(pokeballProp.shake * Math.PI * 5) * 0.24 * pokeballProp.shake : 0
      const ballGlow = Math.max(pokeballProp.glow, pickerOpen ? 0.85 : hoverPokeball ? 0.55 : 0)
      const ballCell = ballGlow > 0.2 ? propMap.pokeballGlow : propMap.pokeball
      if (ballGlow > 0.08) {
        const g = fg.createRadialGradient(props.pokeball.x, props.pokeball.y - 18, 2, props.pokeball.x, props.pokeball.y - 18, 30)
        g.addColorStop(0, `rgba(110, 232, 255, ${(ballGlow * 0.6).toFixed(3)})`)
        g.addColorStop(1, 'rgba(110, 232, 255, 0)')
        fg.fillStyle = g
        fg.beginPath()
        fg.arc(props.pokeball.x, props.pokeball.y - 18, 30, 0, Math.PI * 2)
        fg.fill()
      }
      drawAtlasSprite(fg, atlasImg, cellSize, ballCell.col, ballCell.row, props.pokeball.x, props.pokeball.y + 4, {
        scale: (hoverPokeball || pickerOpen ? 0.36 : 0.34) * scaleNorm,
        rotation: ballRot,
        anchor: 'bottom'
      })

      const basketHop = Math.sin(basketProp.bob * Math.PI) * 8
      drawAtlasSprite(fg, atlasImg, cellSize, propMap.berryBasket.col, propMap.berryBasket.row, props.basket.x, props.basket.y + 5, {
        scale: 0.37 * scaleNorm,
        hopY: basketHop,
        anchor: 'bottom'
      })
    }

    // 2. Enter golden-electric sweep along top of message box
    for (const sw of enterSweeps) {
      const t = clamp(sw.age / sw.life, 0, 1)
      const prog = easeOutCubic(t)
      const headX = lerp(sw.left, sw.right, prog)
      const tailX = lerp(sw.left, sw.right, clamp((t - 0.18) / 0.82, 0, 1))
      const alpha = (1 - t) * 0.95
      fg.save()
      fg.strokeStyle = `rgba(255, 224, 72, ${alpha.toFixed(3)})`
      fg.lineWidth = 3.5
      fg.beginPath()
      fg.moveTo(tailX, sw.y)
      fg.lineTo(headX, sw.y)
      fg.stroke()
      fg.fillStyle = `rgba(255, 252, 200, ${alpha.toFixed(3)})`
      fg.fillRect(Math.round(headX) - 3, Math.round(sw.y) - 3, 7, 7)
      fg.restore()
    }

    // 3. Flying Oran Berries arcing from basket into the world
    if (atlasImg) {
      for (const fb of director.flyingBerries) {
        const t = clamp(fb.age / fb.life, 0, 1)
        const x = lerp(fb.x0, fb.x1, t)
        const arc = Math.sin(t * Math.PI) * 100
        const y = lerp(fb.y0, fb.y1, t) - arc
        drawAtlasSprite(fg, atlasImg, cellSize, propMap.oranBerry.col, propMap.oranBerry.row, x, y, {
          scale: 0.28 * scaleNorm,
          rotation: t * Math.PI * 2,
          anchor: 'center'
        })
      }
    }

    // 4. All Composer-perched Pokémon interacting with the chat bar!
    if (companionsEnabled && atlasImg) {
      const barScale = 0.64 * scaleNorm // Crisp ~82px tall right on the composer bar!
      for (const c of companions) {
        if (c.disabled || !c.onComposer) continue
        const sheet = getCompanionSheet(c)
        if (!sheet) continue
        const frame = c.getCurrentFrame()
        const cBarScale = barScale * Math.min(1.06, c.def.scaleMult || 1)

        // Warm subtle glow on the chat bar under Charmander!
        if (c.def.element === 'fire') {
          const g = fg.createRadialGradient(c.composerX, c.composerY - 22, 3, c.composerX, c.composerY - 22, 42)
          g.addColorStop(0, 'rgba(255, 162, 58, 0.28)')
          g.addColorStop(1, 'rgba(255, 110, 30, 0)')
          fg.fillStyle = g
          fg.beginPath()
          fg.arc(c.composerX, c.composerY - 22, 42, 0, Math.PI * 2)
          fg.fill()
        }

        // Crisp ground contact shadow right on the top edge of the chat bar
        fg.fillStyle = 'rgba(10, 14, 22, 0.30)'
        fg.beginPath()
        fg.ellipse(Math.round(c.composerX), Math.round(c.composerY - 1), 22, 5, 0, 0, Math.PI * 2)
        fg.fill()

        drawAtlasSprite(fg, sheet.img, cellSize, frame, sheet.row, c.composerX, c.composerY, {
          scale: cBarScale,
          flipX: !c.facingRight,
          hopY: c.hopY,
          squashX: c.squashX,
          squashY: c.squashY
        })

        // Bulbasaur Vine Whip rendered right along the chat bar!
        if (c.def.element === 'grass' && c.clip === 'tool') {
          drawBulbasaurVines(fg, c.composerX, c.composerY - c.hopY, c.facingRight, 0.82, clock)
        }
      }
    }

    // 4b. Anime Poké Ball Release & Recall Animations (glowing comet tail -> glowing Pokémon silhouette -> real Pokémon!)
    if (pokeballFx.length && atlasImg) {
      const xform = getSceneryTransform()
      const baseScreenFactor = clamp(W / 1280, 0.85, 1.32)
      const worldSpriteScale = (themeConfig.spriteScale || 0.86) * baseScreenFactor * (64 / cellSize) * 1.48

      for (const fx of pokeballFx) {
        if (fx.age < 0) continue
        const t = clamp(fx.age / fx.duration, 0, 1)
        const ox = fx.originX
        const oy = fx.originY
        const dest = fx.fromScreen || uvToScreen(fx.u, fx.v, xform)
        const dy = dest.y
        const dx = dest.x
        const fxScaleMult = fx.c.def.scaleMult || 1
        const spriteScale = fx.fromScreen ? 0.64 * scaleNorm * Math.min(1.06, fxScaleMult) : worldSpriteScale * fxScaleMult
        const fxSheet = getCompanionSheet(fx.c)
        const anchorY = fx.fromScreen ? dy : fx.inWater ? dy + 6 : dy + 3
        const clipRatio = !fx.fromScreen && fx.inWater ? 0.24 : 0

        if (fx.kind === 'release') {
          // Poké Ball opening flash burst!
          if (t < 0.28) {
            const p = t / 0.28
            const rad = lerp(12, 54, easeOutCubic(p))
            const a = (1 - p) * 0.92
            const g = fg.createRadialGradient(ox, oy, 2, ox, oy, rad)
            g.addColorStop(0, `rgba(255, 255, 255, ${a.toFixed(3)})`)
            g.addColorStop(0.42, `rgba(255, 140, 175, ${(a * 0.72).toFixed(3)})`)
            g.addColorStop(1, 'rgba(255, 70, 110, 0)')
            fg.fillStyle = g
            fg.beginPath()
            fg.arc(ox, oy, rad, 0, Math.PI * 2)
            fg.fill()
          }

          // Beat 1: Luminous comet beam ("cauda de brilho") shooting from Poké Ball -> landing spot!
          if (t < 0.48) {
            const bt = clamp(t / 0.42, 0, 1)
            const headT = easeOutCubic(bt)
            const tailT = t < 0.42 ? Math.max(0, headT - 0.56) : lerp(0.44, 1.0, (t - 0.42) / 0.06)
            const cpX = lerp(ox, dx, 0.48)
            const cpY = Math.min(oy, dy - 26) - 125
            drawAnimeBeamArc(fg, ox, oy, cpX, cpY, dx, dy - 26, headT, tailT, false)
          }

          // Beat 2 & Beat 3: Expanding impact light + exact glowing Pokémon silhouette morphing into real Pokémon!
          if (t >= 0.40) {
            const mt = clamp((t - 0.40) / 0.34, 0, 1) // 0..1 silhouette growth
            const rt = clamp((t - 0.74) / 0.26, 0, 1) // 0..1 flash reveal fade-out

            // Expanding ground light shockwave ring
            const ringP = clamp((t - 0.40) / 0.46, 0, 1)
            if (ringP < 1) {
              const rx = lerp(10, 56 * baseScreenFactor, easeOutCubic(ringP))
              const ry = rx * 0.34
              fg.save()
              fg.strokeStyle = `rgba(255, 245, 252, ${((1 - ringP) * 0.88).toFixed(3)})`
              fg.lineWidth = 3 * (1 - ringP * 0.5)
              fg.beginPath()
              fg.ellipse(Math.round(dx), Math.round(dy - 4), rx, ry, 0, 0, Math.PI * 2)
              fg.stroke()
              fg.restore()
            }

            // Radiant anime aura behind the forming silhouette
            const auraAlpha = t < 0.74 ? Math.sin(mt * Math.PI * 0.85) * 0.85 : (1 - rt) * 0.9
            if (auraAlpha > 0.02) {
              const auraR = (38 + 38 * easeOutCubic(mt)) * baseScreenFactor
              const g = fg.createRadialGradient(dx, dy - 36 * baseScreenFactor, 4, dx, dy - 36 * baseScreenFactor, auraR)
              g.addColorStop(0, `rgba(255, 255, 255, ${(auraAlpha * 0.92).toFixed(3)})`)
              g.addColorStop(0.45, `rgba(255, 170, 205, ${(auraAlpha * 0.55).toFixed(3)})`)
              g.addColorStop(0.75, `rgba(155, 236, 255, ${(auraAlpha * 0.30).toFixed(3)})`)
              g.addColorStop(1, 'rgba(155, 236, 255, 0)')
              fg.fillStyle = g
              fg.beginPath()
              fg.arc(dx, dy - 36 * baseScreenFactor, auraR, 0, Math.PI * 2)
              fg.fill()
            }

            // Exact Pokémon-shaped glowing silhouette!
            const grow = easeOutCubic(mt)
            const overshoot = mt < 0.78 ? lerp(0.24, 1.12, grow) : lerp(1.12, 1.0, (mt - 0.78) / 0.22)
            const sqX = t < 0.74 ? overshoot * lerp(0.78, 1.0, mt) : fx.c.squashX
            const sqY = t < 0.74 ? overshoot * lerp(1.26, 1.0, mt) : fx.c.squashY
            const silAlpha = t < 0.74 ? clamp(mt * 2.2, 0.25, 1) : 1 - easeOutCubic(rt)
            const silFrame = t >= 0.74 ? fx.c.getCurrentFrame() : fx.frame
            const silHop = t >= 0.74 ? fx.c.hopY : 0

            if (fxSheet) {
              drawGlowingSilhouette(
                fg,
                fxSheet.img,
                silFrame,
                fxSheet.row,
                dx,
                anchorY,
                {
                  scale: spriteScale,
                  flipX: !fx.facingRight,
                  hopY: silHop,
                  squashX: sqX,
                  squashY: sqY,
                  waterClipRatio: silHop > 10 ? 0 : clipRatio
                },
                '#FFFFFF',
                '#FF94B8',
                silAlpha
              )
            }
          }
        } else {
          // RECALL: Pokémon turns into glowing crimson-white silhouette -> shrinks -> beams back into Poké Ball!
          if (t < 0.42) {
            const st = clamp(t / 0.36, 0, 1)
            const shrink = lerp(1.0, 0.20, easeOutCubic(st))
            const alpha = t < 0.36 ? 1 : 1 - (t - 0.36) / 0.06
            const auraR = lerp(52, 22, st) * baseScreenFactor
            const g = fg.createRadialGradient(dx, dy - 32 * baseScreenFactor, 3, dx, dy - 32 * baseScreenFactor, auraR)
            g.addColorStop(0, `rgba(255, 240, 245, ${(alpha * 0.88).toFixed(3)})`)
            g.addColorStop(0.5, `rgba(255, 72, 112, ${(alpha * 0.56).toFixed(3)})`)
            g.addColorStop(1, 'rgba(255, 50, 90, 0)')
            fg.fillStyle = g
            fg.beginPath()
            fg.arc(dx, dy - 32 * baseScreenFactor, auraR, 0, Math.PI * 2)
            fg.fill()

            if (fxSheet) {
              drawGlowingSilhouette(
                fg,
                fxSheet.img,
                fx.frame,
                fxSheet.row,
                dx,
                anchorY,
                {
                  scale: spriteScale,
                  flipX: !fx.facingRight,
                  hopY: 0,
                  squashX: shrink * lerp(1.0, 0.75, st),
                  squashY: shrink * lerp(1.0, 1.3, st),
                  waterClipRatio: clipRatio
                },
                '#FFF0F5',
                '#FF406A',
                alpha
              )
            }
          }
          if (t >= 0.34) {
            const bt = clamp((t - 0.34) / 0.62, 0, 1)
            const headT = easeOutCubic(bt)
            const tailT = Math.max(0, headT - 0.54)
            const cpX = lerp(dx, ox, 0.52)
            const cpY = Math.min(oy, dy - 26) - 115
            drawAnimeBeamArc(fg, dx, dy - 26, cpX, cpY, ox, oy, headT, tailT, true)
          }
        }
      }
    }

    // 5. Front-layer particles (Pikachu lightning arcs, typing sparks, chat-bar embers/leaves/bubbles)
    particles.paint(fg, 'front')
  }

  // ── Animation Loop ────────────────────────────────────────────────────────
  const stopLoop = () => {
    loopGen += 1
    nextPaint = remainder = 0
    if (raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }

  const scheduleFrame = () => {
    const gen = loopGen
    raf = requestAnimationFrame(now => frame(now, gen))
  }

  const frame = (now, gen) => {
    if (gen !== loopGen) return
    raf = 0
    if (destroyed || !running || !active) {
      lastFrame = 0
      lastBgDraw = 0
      return
    }
    const interval = 1000 / (focused ? 60 : 12)
    if (now + 0.25 < nextPaint) {
      scheduleFrame()
      return
    }
    nextPaint = (nextPaint && now - nextPaint < interval ? nextPaint : now) + interval
    const dt = lastFrame ? Math.min(0.1, Math.max(0, now - lastFrame) / 1000) : 1 / 60
    lastFrame = now
    inFrame = true
    try {
      dimLevel += (targetDim - dimLevel) * (1 - Math.exp(-dt / 0.25))
      remainder += dt
      while (remainder >= 1 / 60) {
        clock += 1 / 60
        step(1 / 60)
        remainder -= 1 / 60
      }

      const fast =
        Math.abs(dimLevel - targetDim) > 0.01 ||
        activityBridge.isAiActive(now) ||
        director.campfire.intensity > 0 ||
        director.campfire.pendingLight ||
        companions.some(c => c.trickTimer > 0 || c.waterMission || c.fireMission) ||
        director.berries.length > 0 ||
        director.flyingBerries.length > 0 ||
        enterSweeps.length > 0 ||
        pokeballFx.length > 0

      const bgInterval = 1000 / (fast ? 30 : 20) - 0.5
      if (!lastBgDraw || now - lastBgDraw >= bgInterval) {
        lastBgDraw = now
        paintBackground()
      }
      paintForeground(false)
    } catch (err) {
      console.warn(`[${themeConfig.id}] frame error recovered:`, err)
    } finally {
      inFrame = false
    }

    if (gen === loopGen && !destroyed && running && active) {
      scheduleFrame()
    }
  }

  const ensureLoop = () => {
    if (!destroyed && running && active && !raf && !inFrame) {
      lastFrame = 0
      lastBgDraw = 0
      scheduleFrame()
    }
  }

  const renderStill = () => {
    updateLedge()
    dimLevel = targetDim
    paintBackground()
    paintForeground()
  }

  const play = () => {
    stopLoop()
    clearInterval(idleTimer)
    idleTimer = 0
    running = !motion.matches && !document.hidden
    active = animateEnabled && running
    if (running && focused) seen = performance.now()

    renderStill()

    if (running) {
      idleTimer = setInterval(() => {
        const now = performance.now()
        checkPresence(now)
        if (!active && raf) stopLoop()
        else if (active && !raf) ensureLoop()
      }, 1000)
      ensureLoop()
    }
  }

  const resize = () => {
    W = window.innerWidth
    H = window.innerHeight
    dpr = Math.min(2, window.devicePixelRatio || 1)
    bgCanvas.width = Math.round(W * dpr)
    bgCanvas.height = Math.round(H * dpr)
    front.width = Math.round(W * dpr)
    front.height = Math.round(H * dpr)
    positionPicker()
    positionStarterModal()
    renderStill()
  }

  const repaintMode = () => {
    dark = root.classList.contains('dark')
    groundCss = readGround()
    syncPickerVisuals()
    syncStarterVisuals()
    renderStill()
  }

  const onFocus = () => {
    focused = true
    nextPaint = 0
    present()
  }
  const onBlur = () => {
    focused = false
    seen = performance.now()
  }

  const listen = { capture: true, passive: true }
  window.addEventListener('resize', resize)
  window.addEventListener('focus', onFocus)
  window.addEventListener('blur', onBlur)
  window.addEventListener('pointermove', onMove, listen)
  window.addEventListener('pointerdown', onDown, listen)
  window.addEventListener('keydown', onKey, listen)
  window.addEventListener('wheel', present, listen)
  document.addEventListener('visibilitychange', play)
  motion.addEventListener('change', play)

  groundCss = readGround()
  resize()
  play()

  Promise.all([
    loadImage(assets.atlasUri),
    loadImage(assets.backgrounds?.day),
    loadImage(assets.backgrounds?.sunset),
    loadImage(assets.backgrounds?.night)
  ])
    .then(([atlas, dayImg, sunsetImg, nightImg]) => {
      if (destroyed) return
      atlasImg = atlas
      bgDayImg = dayImg
      bgSunsetImg = sunsetImg
      bgNightImg = nightImg
      drawPickerThumbnails()
      if (progression && !progression.hasChosenStarter()) {
        openStarterModalCommand()
      }
      renderStill()
    })
    .catch(err => {
      console.warn(`[${themeConfig.id}] failed to decode embedded artwork:`, err)
    })

  return {
    wake() {
      if (running && animateEnabled) {
        active = true
        seen = performance.now()
        ensureLoop()
      }
    },
    refresh() {
      const nextDark = root.classList.contains('dark')
      const nextGround = readGround()
      if (nextDark !== dark || nextGround !== groundCss) repaintMode()
    },
    setAnimate(on) {
      animateEnabled = Boolean(on)
      seen = performance.now()
      play()
    },
    setCompanions(on) {
      companionsEnabled = Boolean(on)
      if (!on) particles.clear()
      renderStill()
    },
    setSkyMode(mode) {
      skyMode = mode
      skyCache = null
      syncPickerVisuals()
      present()
      ensureLoop()
      renderStill()
    },
    setSeasonMode(mode) {
      seasonMode = mode
      evictUnusedSeasons(resolveSeason(seasonMode))
      syncPickerVisuals()
      present()
      ensureLoop()
      renderStill()
    },
    setVeilStyle(style) {
      veilStyle = style
      renderStill()
    },
    setComposerPerch(on) {
      composerPerchEnabled = Boolean(on)
      if (!on) {
        for (const c of companions) c.onComposer = false
      }
      renderStill()
    },
    throwBerry() {
      throwBerryCommand(false)
    },
    triggerRally() {
      triggerRallyCommand()
    },
    lightCampfire() {
      lightCampfireCommand()
    },
    triggerCampfireFlare() {
      triggerCampfireFlareCommand()
    },
    setCampfireIntensity(val) {
      director.campfire.intensity = clamp(Number(val) || 0, 0, 1)
      director.campfire.pendingLight = false
      present()
      ensureLoop()
    },
    triggerCompanionTrick(id, trickKind) {
      triggerCompanionTrickCommand(id, trickKind)
    },
    setActiveCompanions(ids) {
      setActiveCompanionsCommand(ids, true)
    },
    toggleCompanion(id, forceOn) {
      return toggleCompanionCommand(id, forceOn)
    },
    getActiveCompanions() {
      return getActiveCompanionIds()
    },
    togglePicker() {
      togglePickerCommand()
    },
    openPicker() {
      openPickerCommand()
    },
    closePicker() {
      closePickerCommand()
    },
    openStarterModal() {
      openStarterModalCommand()
    },
    closeStarterModal() {
      closeStarterModalCommand()
    },
    syncProgressionUi() {
      if (pickerOpen) syncPickerVisuals()
      if (starterOpen) syncStarterVisuals()
    },
    syncLocaleUi() {
      syncPickerVisuals()
      syncStarterVisuals()
    },
    showUnlockBanner(event) {
      showUnlockBannerCommand(event)
    },
    fastForward(seconds) {
      const steps = Math.max(1, Math.round((Number(seconds) || 0) / (1 / 30)))
      for (let i = 0; i < steps; i++) {
        clock += 1 / 30
        step(1 / 30)
      }
      paintBackground()
      paintForeground()
    },
    destroy() {
      destroyed = true
      stopLoop()
      clearInterval(idleTimer)
      sizes.disconnect()
      layout.dispose()
      window.removeEventListener('resize', resize)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('pointermove', onMove, listen)
      window.removeEventListener('pointerdown', onDown, listen)
      window.removeEventListener('keydown', onKey, listen)
      window.removeEventListener('wheel', present, listen)
      document.removeEventListener('visibilitychange', play)
      motion.removeEventListener('change', play)
      back.remove()
      front.remove()
      if (pickerEl) {
        pickerEl.remove()
        pickerEl = null
      }
      if (starterEl) {
        starterEl.remove()
        starterEl = null
      }
      if (bannerEl) {
        bannerEl.remove()
        bannerEl = null
      }
      clearTimeout(pickerHintTimer)
      clearTimeout(bannerTimer)
      pickerCards.clear()
      starterCards.clear()
      externalSheets.clear()
      portraitImgs.clear()
      seasonalSkyImages.clear()
      seasonalSkyPending.clear()
      skyCache = null
    }
  }
}
