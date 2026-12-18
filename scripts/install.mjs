#!/usr/bin/env node
// Desktop-only local installer. Preserves user progress, preferences, and other plugins (e.g. sumie-koi).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const id = process.argv[2] || 'kanto-companions'
assert.equal(id, 'kanto-companions')

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist', id)
const themeSrc = path.join(root, 'themes', id)
const home =
  process.env.HERMES_HOME ||
  (process.platform === 'win32'
    ? path.join(process.env.LOCALAPPDATA, 'hermes')
    : path.join(os.homedir(), '.hermes'))
const user =
  process.platform === 'win32'
    ? path.join(process.env.APPDATA, 'Hermes')
    : path.join(os.homedir(), process.platform === 'darwin' ? 'Library/Application Support' : '.config', 'Hermes')
const data = path.join(user, 'plugin-files', 'data', id)
const desktop = path.join(home, 'desktop-plugins', id)
const pkg = path.join(home, 'plugins', id)
const marker = path.join(desktop, '.hermes-package.json')
const target = path.join(desktop, 'plugin.js')
const source = fs.readFileSync(path.join(dist, 'desktop', 'plugin.js'))
const read = p => fs.readFileSync(p)

const legacy = fs.existsSync(pkg)
if (legacy || fs.existsSync(marker)) {
  assert(legacy && fs.existsSync(marker), 'Incomplete legacy install; inspect manually')
  const meta = JSON.parse(read(marker))
  assert(meta.package === id && !meta.linked && path.resolve(meta.source) === path.join(pkg, 'desktop'))
}
for (const p of [desktop, pkg, target, marker, data]) {
  if (fs.existsSync(p)) assert(!fs.lstatSync(p).isSymbolicLink())
}

// Optionally mirror external sprites/seasons from themes/<id> into plugin-files/data if present
let syncedAssets = 0
for (const folder of ['sprites', 'seasons']) {
  const srcDir = path.join(themeSrc, folder)
  if (!fs.existsSync(srcDir)) continue
  const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.webp'))
  for (const f of files) {
    const to = path.join(data, folder, f)
    const bytes = read(path.join(srcDir, f))
    fs.mkdirSync(path.dirname(to), { recursive: true })
    if (!fs.existsSync(to)) fs.writeFileSync(to, bytes, { flag: 'wx' })
    syncedAssets += 1
  }
}

fs.mkdirSync(desktop, { recursive: true })
if (!legacy && fs.existsSync(target) && read(target).equals(source)) {
  console.log('Already current:', target)
} else {
  const archive = path.join(home, 'backups', `${id}-${Date.now()}`)
  fs.mkdirSync(archive, { recursive: true })
  const old = path.join(archive, 'plugin.js')
  const mark = path.join(archive, '.hermes-package.json')
  const pack = path.join(archive, 'package')
  const tmp = path.join(archive, 'next.tmp')
  fs.writeFileSync(tmp, source, { flag: 'wx' })
  if (fs.existsSync(target)) fs.copyFileSync(target, old)
  try {
    if (legacy) {
      fs.renameSync(marker, mark)
      fs.renameSync(pkg, pack)
    }
    fs.renameSync(tmp, target)
    assert(read(target).equals(source))
  } catch (error) {
    if (fs.existsSync(old)) fs.copyFileSync(old, target)
    if (fs.existsSync(pack)) fs.renameSync(pack, pkg)
    if (fs.existsSync(mark)) fs.renameSync(mark, marker)
    throw error
  }
  console.log('Installed Desktop plugin:', target)
  console.log('Backup:', archive)
  if (syncedAssets) console.log('Data-folder assets verified:', syncedAssets)
}
