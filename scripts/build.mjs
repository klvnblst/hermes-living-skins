#!/usr/bin/env node
/**
 * Hermes Living Skins — Zero-Dependency Standalone Plugin Compiler.
 *
 * Default build emits a 100% self-contained, Catalog-ready `dist/<themeId>/desktop/plugin.js`
 * (every sprite & seasonal 4K map embedded as lazy-decoded WebP data URIs so 1-click installs
 * from the Hermes Plugin Catalog work identically on Windows, macOS, and Linux, while unused
 * seasons & boxed companions stay undecoded / evicted from GPU RAM!).
 *
 * Pass `--lite` to omit embedded extra sprites & seasonal maps for local external-file dev testing.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const ENGINE_FILES = [
  'utils.js',
  'i18n.js',
  'animation.js',
  'time-cycle.js',
  'seasons.js',
  'particles.js',
  'hermes-events.js',
  'progression.js',
  'interactions.js',
  'behavior.js',
  'chat-layout.js',
  'stage.js',
  'runtime.js'
]

function stripModuleSyntax(src, label) {
  const cleaned = src
    .replace(/^\s*import\s+[\s\S]*?\s+from\s+['"]\.\/[^'"]+['"]\s*;?\s*$/gm, '')
    .replace(/^export\s+(?=(?:const|let|var|function|async\s+function|class)\b)/gm, '')
  return `/* ── Module: ${label} ── */\n${cleaned.trim()}\n`
}

function buildTheme(themeId) {
  const themeDir = path.join(ROOT, 'themes', themeId)
  const configPath = path.join(themeDir, 'theme.config.js')
  const yamlPath = path.join(themeDir, 'plugin.yaml')
  const assetsPath = path.join(themeDir, 'compiled-assets.json')

  for (const p of [configPath, yamlPath, assetsPath]) {
    if (!fs.existsSync(p)) {
      throw new Error(`Missing required theme file: ${p}`)
    }
  }

  const lite = process.argv.includes('--lite')
  const assetsObj = JSON.parse(fs.readFileSync(assetsPath, 'utf8'))
  const folders = { sprites: 'extraSprites', seasons: 'seasonalBackgrounds' }
  const counts = {}

  for (const [folder, key] of Object.entries(folders)) {
    const dir = path.join(themeDir, folder)
    if (!fs.existsSync(dir)) continue
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.webp'))
    counts[folder] = files.length
    if (!lite) {
      assetsObj[key] = Object.fromEntries(
        files.map(f => [
          path.basename(f, '.webp'),
          'data:image/webp;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64')
        ])
      )
    }
    // Always mirror external copies into preview/ (and dist/ in --lite mode)
    const mirrorTargets = lite ? [path.join(ROOT, 'dist', themeId, folder), path.join(ROOT, 'preview', folder)] : [path.join(ROOT, 'preview', folder)]
    for (const out of mirrorTargets) {
      fs.mkdirSync(out, { recursive: true })
      for (const f of files) fs.copyFileSync(path.join(dir, f), path.join(out, f))
    }
  }

  const assetsJson = JSON.stringify(assetsObj)
  const themeConfigSrc = fs.readFileSync(configPath, 'utf8')
  const engineParts = ENGINE_FILES.map(f => {
    const src = fs.readFileSync(path.join(ROOT, 'engine', f), 'utf8')
    return stripModuleSyntax(src, `engine/${f}`)
  })

  const sharedBody = [
    '/* __BEGIN_ASSETS__ */',
    `const COMPILED_ASSETS = ${assetsJson.trim()}`,
    '/* __END_ASSETS__ */\n',
    ...engineParts,
    stripModuleSyntax(themeConfigSrc, `themes/${themeId}/theme.config.js`)
  ].join('\n')

  const header = `/**
 * ${themeId} — Built by Hermes Living Skins Engine
 * Zero external requests · 100% offline WebP sprites & 4-Season Day/Sunset/Night scenery
 * Real-time Hermes Desktop SDK integration (host.state.* + ctx.onEvent + ctx.i18n)
 */\n`

  // 1. Standalone Catalog-ready Hermes Desktop plugin (imports @hermes/plugin-sdk)
  const desktopPlugin =
    header +
    `import { host, PALETTE_AREA, THEMES_AREA } from '@hermes/plugin-sdk'\n\n` +
    sharedBody +
    `\nexport default createLivingSkinPlugin({\n` +
    `  themeConfig: THEME_CONFIG,\n` +
    `  assets: COMPILED_ASSETS,\n` +
    `  sdk: { host, PALETTE_AREA, THEMES_AREA }\n` +
    `})\n`

  const distDir = path.join(ROOT, 'dist', themeId)
  const distDesktopDir = path.join(distDir, 'desktop')
  fs.mkdirSync(distDesktopDir, { recursive: true })
  fs.writeFileSync(path.join(distDesktopDir, 'plugin.js'), desktopPlugin, 'utf8')
  fs.copyFileSync(yamlPath, path.join(distDir, 'plugin.yaml'))
  const afterInstallPath = path.join(themeDir, 'after-install.md')
  const hasAfterInstall = fs.existsSync(afterInstallPath)
  if (hasAfterInstall) {
    fs.copyFileSync(afterInstallPath, path.join(distDir, 'after-install.md'))
  }

  // Clean up legacy duplicate dist/portable folder or stale dist/sprites|seasons in default self-contained build
  if (!lite) {
    for (const stale of ['portable', 'sprites', 'seasons']) {
      const p = path.join(distDir, stale)
      if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true })
    }
  }

  // 2. Local browser preview bundle (reads mock SDK from window.__PREVIEW_HERMES_SDK__)
  const previewBundle =
    header +
    `const HERMES_SDK = window.__PREVIEW_HERMES_SDK__\n\n` +
    sharedBody +
    `\nwindow.__PREVIEW_PLUGIN__ = createLivingSkinPlugin({\n` +
    `  themeConfig: THEME_CONFIG,\n` +
    `  assets: COMPILED_ASSETS,\n` +
    `  sdk: { ...HERMES_SDK, preview: api => { window.__HERMES_LIVING_SKIN__ = api } }\n` +
    `})\n`

  const previewDir = path.join(ROOT, 'preview')
  fs.mkdirSync(previewDir, { recursive: true })
  fs.writeFileSync(path.join(previewDir, `${themeId}.preview.js`), previewBundle, 'utf8')

  const sizeMiB = (Buffer.byteLength(desktopPlugin, 'utf8') / 1048576).toFixed(2)
  console.log(`Built ${themeId} (${lite ? 'lite external' : 'portable catalog-ready'}):`)
  console.log(`  -> ${path.join(distDesktopDir, 'plugin.js')} (${sizeMiB} MiB)`)
  console.log(`  -> ${path.join(distDir, 'plugin.yaml')}`)
  if (hasAfterInstall) {
    console.log(`  -> ${path.join(distDir, 'after-install.md')}`)
  }
  console.log(`  -> ${path.join(previewDir, `${themeId}.preview.js`)}`)
  if (counts.sprites || counts.seasons) {
    console.log(`  -> ${counts.sprites || 0} lazy species + ${counts.seasons || 0} seasonal 4K maps ${lite ? 'copied externally' : 'embedded for lazy on-demand decode'}`)
  }
}

const themeId = process.argv.find(a => !a.startsWith('-') && a !== process.argv[0] && a !== process.argv[1]) || 'kanto-companions'
buildTheme(themeId)
