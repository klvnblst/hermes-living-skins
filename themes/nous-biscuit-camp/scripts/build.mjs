#!/usr/bin/env node
/**
 * Nous Biscuit Camp — Zero-Dependency Standalone Catalog-Ready Plugin Builder.
 *
 * Emits:
 *   - dist/nous-biscuit-camp/desktop/plugin.js  (100% self-contained, lazy-decoded seasonal maps)
 *   - dist/nous-biscuit-camp/plugin.yaml
 *   - dist/nous-biscuit-camp/after-install.md
 *   - dist/nous-biscuit-camp/README.md
 *   - preview/nous-biscuit-camp/nous-biscuit-camp.preview.js
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const THEME_DIR = path.resolve(__dirname, '..')
const REPO_ROOT = path.resolve(THEME_DIR, '..', '..')

const ENGINE_MODULES = [
  path.join(REPO_ROOT, 'engine', 'utils.js'),
  path.join(REPO_ROOT, 'engine', 'time-cycle.js'),
  path.join(REPO_ROOT, 'engine', 'seasons.js'),
  path.join(THEME_DIR, 'src', 'i18n.js'),
  path.join(THEME_DIR, 'src', 'hermes-events.js'),
  path.join(THEME_DIR, 'src', 'river-shader.js'),
  path.join(THEME_DIR, 'src', 'fire-shader.js'),
  path.join(THEME_DIR, 'src', 'stage.js'),
  path.join(THEME_DIR, 'src', 'runtime.js'),
  path.join(THEME_DIR, 'theme.config.js')
]

function stripModuleSyntax(src, label) {
  const cleaned = src
    .replace(/^\s*import\s+[\s\S]*?\s+from\s+['"]\.{1,2}\/[^'"]+['"]\s*;?\s*$/gm, '')
    .replace(/^export\s+(?=(?:const|let|var|function|async\s+function|class)\b)/gm, '')
  return `/* ── Module: ${label} ── */\n${cleaned.trim()}\n`
}

function main() {
  const compiledPath = path.join(THEME_DIR, 'compiled-assets.json')
  const yamlPath = path.join(THEME_DIR, 'plugin.yaml')
  const afterInstallPath = path.join(THEME_DIR, 'after-install.md')
  const readmePath = path.join(THEME_DIR, 'README.md')

  if (!fs.existsSync(compiledPath)) {
    throw new Error(`Missing ${compiledPath}. Run scripts/pack.py first.`)
  }

  const lite = process.argv.includes('--lite')
  const assetsObj = JSON.parse(fs.readFileSync(compiledPath, 'utf8'))

  // Embed non-summer seasonal maps for 100% self-contained 1-click installs (lazy-decoded on demand!)
  const seasonsDir = path.join(THEME_DIR, 'seasons')
  if (!lite && fs.existsSync(seasonsDir)) {
    const seasonalBackgrounds = {}
    for (const f of fs.readdirSync(seasonsDir).filter(x => x.endsWith('.webp') && !x.startsWith('summer_'))) {
      const key = path.basename(f, '.webp')
      seasonalBackgrounds[key] = 'data:image/webp;base64,' + fs.readFileSync(path.join(seasonsDir, f)).toString('base64')
    }
    assetsObj.seasonalBackgrounds = seasonalBackgrounds
  }

  const parts = ENGINE_MODULES.map(p => {
    const src = fs.readFileSync(p, 'utf8')
    const rel = path.relative(REPO_ROOT, p).replace(/\\/g, '/')
    return stripModuleSyntax(src, rel)
  })

  const sharedBody = [
    '/* __BEGIN_ASSETS__ */',
    `const COMPILED_ASSETS = ${JSON.stringify(assetsObj)}`,
    '/* __END_ASSETS__ */\n',
    ...parts
  ].join('\n')

  const header = `/**
 * nous-biscuit-camp — Photorealistic Polymer-Clay (Biscuit) Diorama Living Skin for Hermes Desktop
 * 100% offline · WebGL dual-phase seamless flowing river · Plugin-owned canvas geometry only
 * Zero host chat selectors · Zero host DOM observers · Zero external network requests
 */\n`

  const desktopPlugin =
    header +
    `import { host, PALETTE_AREA, THEMES_AREA } from '@hermes/plugin-sdk'\n\n` +
    sharedBody +
    `\nexport default createNousBiscuitPlugin({\n` +
    `  themeConfig: THEME_CONFIG,\n` +
    `  assets: COMPILED_ASSETS,\n` +
    `  sdk: { host, PALETTE_AREA, THEMES_AREA }\n` +
    `})\n`

  const distDir = path.join(REPO_ROOT, 'dist', 'nous-biscuit-camp')
  const distDesktopDir = path.join(distDir, 'desktop')
  fs.mkdirSync(distDesktopDir, { recursive: true })
  fs.writeFileSync(path.join(distDesktopDir, 'plugin.js'), desktopPlugin, 'utf8')
  fs.copyFileSync(yamlPath, path.join(distDir, 'plugin.yaml'))
  if (fs.existsSync(afterInstallPath)) fs.copyFileSync(afterInstallPath, path.join(distDir, 'after-install.md'))
  if (fs.existsSync(readmePath)) fs.copyFileSync(readmePath, path.join(distDir, 'README.md'))

  // Local preview bundle (dev hook lives strictly inside preview bundle, never in production plugin.js!)
  const previewDir = path.join(REPO_ROOT, 'preview', 'nous-biscuit-camp')
  fs.mkdirSync(previewDir, { recursive: true })
  const previewBundle =
    header +
    `const HERMES_SDK = window.__PREVIEW_HERMES_SDK__\n\n` +
    sharedBody +
    `\nwindow.__PREVIEW_PLUGIN__ = createNousBiscuitPlugin({\n` +
    `  themeConfig: THEME_CONFIG,\n` +
    `  assets: COMPILED_ASSETS,\n` +
    `  sdk: { ...HERMES_SDK, preview: api => { window.__NOUS_BISCUIT_API__ = api } }\n` +
    `})\n`
  fs.writeFileSync(path.join(previewDir, 'nous-biscuit-camp.preview.js'), previewBundle, 'utf8')

  const mib = (Buffer.byteLength(desktopPlugin, 'utf8') / 1048576).toFixed(2)
  console.log(`Built nous-biscuit-camp (${lite ? 'lite' : 'self-contained'}):`)
  console.log(`  -> ${path.join(distDesktopDir, 'plugin.js')} (${mib} MiB)`)
  console.log(`  -> ${path.join(distDir, 'plugin.yaml')}`)
  console.log(`  -> ${path.join(previewDir, 'nous-biscuit-camp.preview.js')}`)
}

main()
