#!/usr/bin/env node
/**
 * Isolated standalone installer for Nous Biscuit Camp (Desktop-only plugin).
 * Never touches kanto-companions, sumie-koi, or Hermes core files.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ID = 'nous-biscuit-camp'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..')
const distPlugin = path.join(REPO_ROOT, 'dist', ID, 'desktop', 'plugin.js')
assert(fs.existsSync(distPlugin), `Missing build output: ${distPlugin}`)

const home =
  process.env.HERMES_HOME ||
  (process.platform === 'win32'
    ? path.join(process.env.LOCALAPPDATA, 'hermes')
    : path.join(os.homedir(), '.hermes'))

const targetDir = path.join(home, 'desktop-plugins', ID)
const targetFile = path.join(targetDir, 'plugin.js')

fs.mkdirSync(targetDir, { recursive: true })
const bytes = fs.readFileSync(distPlugin)
fs.writeFileSync(targetFile, bytes)
assert(fs.readFileSync(targetFile).equals(bytes), 'Copy integrity mismatch!')
console.log(`Installed standalone Desktop plugin: ${targetFile} (${(bytes.length / 1048576).toFixed(2)} MiB)`)
