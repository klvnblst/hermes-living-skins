/* ── Hermes Living Skins — Reactive + Autonomous Companion State Machine ─── */

import { DEFAULT_CLIPS, resolveFrameIndex } from './animation.js'
import { clamp, dist, pointInPoly, rand, randomPointInZone, uvToScreen } from './utils.js'

/**
 * Spawns one companion entity (Pikachu, Bulbasaur, Squirtle, Charmander) with:
 *   - Multi-Pokémon chat-bar (composer ledge) interaction slots!
 *   - Charmander campfire ignition mission!
 *   - Squirtle spontaneous "chafariz" (water fountain) play!
 *   - Bulbasaur spontaneous + active Vine Whip!
 *   - Pikachu crackling electric arcs ("início de choquinho") while working!
 */
export function createCompanion(def) {
  const start = def.home || { u: 0.3, v: 0.82 }

  return {
    id: def.id,
    name: def.name,
    row: def.row,
    def,
    disabled: false,
    u: start.u,
    v: start.v,
    targetU: start.u,
    targetV: start.v,
    facingRight: def.initialFacingRight !== false,
    inWater: Boolean(def.startsInWater),

    // Composer ledge perch state (ALL 4 can visit/interact with the chat bar!)
    onComposer: false,
    composerOffsetX: def.composerSlot ?? 0.5,
    composerTargetX: def.composerSlot ?? 0.5,
    composerX: 0,
    composerY: 0,
    idleBarTimer: def.id === 'pikachu' ? rand(4, 10) : rand(14, 26),
    idleBarStay: 0,

    // Animation, physics & special tricks
    clip: 'idle',
    animTime: rand(0, 10),
    hopY: 0,
    hopVel: 0,
    squashX: 1,
    squashY: 1,
    idleTimer: rand(2.5, 5.5),
    resting: false,
    petTimer: 0,
    particleTimer: rand(0.18, 0.65),
    arcTimer: rand(0.2, 0.6),
    emoteCooldown: rand(1.0, 2.2),
    rippleTimer: rand(0.4, 1.0),
    trickCooldown: rand(6, 13),
    trickTimer: 0,
    trickKind: null, // 'water_gun' | 'vine_whip' | 'spark_play'
    fireMission: null, // 'approach' | 'breathing' | null
    fireBreathTimer: 0,
    waterMission: null, // 'approach' | 'spraying' | 'proud' | 'return' | null
    waterSprayTimer: 0,
    waterArcActive: false,
    waterArcTarget: null, // { u, v, onWater } in normalized scenery UV (resize-safe!)
    targetBerry: null,
    buddyTarget: null,
    waitTimer: 0,
    collisionCooldown: 0,

    spawnElemental(particles, x, y, layer = 'back', count = 4, dirX = 0) {
      switch (def.element) {
        case 'electric':
          particles.spawnSparks(x, y, count, layer)
          break
        case 'grass':
          particles.spawnLeaves(x, y, count, layer)
          break
        case 'water':
          particles.spawnBubbles(x, y, count, layer)
          break
        case 'fire':
          particles.spawnEmbers(x, y, count, layer, dirX)
          break
        case 'normal':
          particles.spawnSwiftStars(x, y, count, layer)
          break
        case 'transform':
          particles.spawnTransformGlitter(x, y, count, layer)
          break
        case 'fairy':
          particles.spawnMusicNotes(x, y, Math.max(1, Math.ceil(count * 0.6)), layer)
          break
        case 'ghost':
          particles.spawnGhostWisps(x, y, count, layer)
          break
        case 'snorlax':
          particles.spawnEmote('zzz', x + rand(-10, 10), y - 24, layer)
          break
        default:
          particles.spawnSparks(x, y, count, layer)
      }
    },

    getClipDef(name) {
      return (def.clips && def.clips[name]) || DEFAULT_CLIPS[name] || DEFAULT_CLIPS.idle
    },

    getCurrentFrame() {
      return resolveFrameIndex(this.getClipDef(this.clip), this.animTime)
    }
  }
}

function shouldPerchOnComposer(c, aiMode, activeToolKind, ledge, composerPerchEnabled) {
  if (!composerPerchEnabled || !ledge || ledge.rect.width < 320) return false
  if (c.def.canPerch === false) return false
  if (c.fireMission || c.waterMission || c.targetBerry) return false

  const wide = ledge.rect.width >= 500
  const el = c.def.element

  // Pikachu is the main chat-bar buddy — climbs up on typing, active AI, AND spontaneous idle visits!
  if (el === 'electric') {
    if (aiMode === 'idle') return c.idleBarStay > 0
    if (aiMode === 'sleep') return false
    return true
  }

  // On narrower message boxes keep only Pikachu perched so sprites never crowd
  if (!wide) return false

  // All perchable teammates can celebrate/rally on the bar!
  if (aiMode === 'subagent' || aiMode === 'celebrate' || aiMode === 'approval' || aiMode === 'affection') {
    return true
  }

  // Thematic chat-bar visits during specific Hermes work states:
  if (el === 'fire') {
    return aiMode === 'sent' || (aiMode === 'tool' && (activeToolKind === 'code' || activeToolKind === 'general'))
  }
  if (el === 'grass') {
    return (
      aiMode === 'responding' ||
      (aiMode === 'tool' && (activeToolKind === 'search' || activeToolKind === 'general')) ||
      (aiMode === 'idle' && c.idleBarStay > 0)
    )
  }
  if (el === 'water') {
    return aiMode === 'sent' || (aiMode === 'tool' && activeToolKind === 'web')
  }
  if (el === 'normal' || el === 'transform') {
    return aiMode === 'typing' || aiMode === 'responding' || (aiMode === 'idle' && c.idleBarStay > 0)
  }
  if (el === 'fairy' || el === 'ghost') {
    return aiMode === 'thinking' || aiMode === 'error'
  }

  return false
}

export function stepCompanions({
  dt,
  clock,
  companions,
  aiMode,
  activeToolKind,
  rallyActive,
  campfire,
  ledge,
  composerPerchEnabled,
  particles,
  xform,
  viewW,
  viewH,
  themeConfig,
  onCareEvent
}) {
  const zones = themeConfig.zones
  const waterPoly = zones.pond

  for (const c of companions) {
    if (c.disabled || c.releaseHidden) {
      c.onComposer = false
      c.waterArcActive = false
      c.waterArcTarget = null
      c.fireMission = null
      c.waterMission = null
      c.targetBerry = null
      c.buddyTarget = null
      continue
    }
    c.animTime += dt
    c.particleTimer -= dt
    c.arcTimer -= dt
    c.emoteCooldown -= dt
    c.waterArcActive = false
    c.waterArcTarget = null
    if (c.petTimer > 0) c.petTimer = Math.max(0, c.petTimer - dt)
    if (c.waitTimer > 0) c.waitTimer = Math.max(0, c.waitTimer - dt)
    if (c.collisionCooldown > 0) c.collisionCooldown = Math.max(0, c.collisionCooldown - dt)
    if (c.trickTimer > 0) {
      c.trickTimer = Math.max(0, c.trickTimer - dt)
      if (c.trickTimer === 0) c.trickKind = null
    }

    // Spring-bounce hop physics
    if (c.hopY > 0 || c.hopVel !== 0) {
      c.hopY += c.hopVel * dt
      c.hopVel -= 470 * dt
      if (c.hopY <= 0) {
        c.hopY = 0
        c.hopVel = 0
        c.squashX = 1.14
        c.squashY = 0.86
      }
    }
    c.squashX += (1 - c.squashX) * Math.min(1, dt * 11)
    c.squashY += (1 - c.squashY) * Math.min(1, dt * 11)

    // Spontaneous idle visit timer for hopping onto the chat bar!
    if (
      aiMode === 'idle' &&
      c.def.canPerch !== false &&
      (c.def.element === 'electric' || c.def.element === 'grass' || c.def.element === 'normal' || c.def.element === 'transform')
    ) {
      if (c.idleBarStay > 0) {
        c.idleBarStay = Math.max(0, c.idleBarStay - dt)
        if (c.idleBarStay === 0) {
          c.idleBarTimer = c.def.element === 'electric' ? rand(10, 18) : rand(20, 32)
        }
      } else {
        c.idleBarTimer -= dt
        if (c.idleBarTimer <= 0) {
          c.idleBarStay = c.def.element === 'electric' ? rand(7, 13) : rand(6, 10)
        }
      }
    }

    // ── Priority 0: Charmander Campfire Lighting Mission! ───────────────────
    if (c.fireMission && campfire) {
      c.onComposer = false
      if (c.fireMission === 'approach') {
        const d = dist(c.u, c.v, c.targetU, c.targetV)
        if (d > 0.012) {
          const step = Math.min(d, 0.16 * dt)
          const dx = c.targetU - c.u
          const dy = c.targetV - c.v
          c.u += (dx / d) * step
          c.v += (dy / d) * step
          c.facingRight = dx >= 0
          c.clip = 'run'
          continue
        }
        // Arrived right beside campfire -> breathe Ember!
        c.fireMission = 'breathing'
        c.fireBreathTimer = 1.25
        c.facingRight = campfire.u >= c.u
        c.hopVel = 75
      }

      if (c.fireMission === 'breathing') {
        c.fireBreathTimer -= dt
        c.clip = 'tool'
        c.facingRight = campfire.u >= c.u
        const cp = uvToScreen(c.u, c.v, xform)
        const dir = c.facingRight ? 1 : -1
        if (c.particleTimer <= 0) {
          c.particleTimer = 0.12
          particles.spawnEmbers(cp.x + dir * 24, cp.y - 34, 4, 'back', dir)
        }
        // Ignite campfire halfway through the Ember breath!
        if (c.fireBreathTimer <= 0.65 && campfire.pendingLight) {
          campfire.pendingLight = false
          campfire.intensity = 1.0
          campfire.justOutSmoke = 0
          const fp = uvToScreen(campfire.u, campfire.v, xform)
          particles.spawnEmbers(fp.x, fp.y - 18, 12, 'back')
          particles.spawnEmote('note', cp.x, cp.y - 68, 'back')
        }
        if (c.fireBreathTimer <= 0) {
          c.fireMission = null
          c.petTimer = 1.1 // brief happy celebrate after lighting!
        }
        continue
      }
    }

    // ── Priority 0b: Squirtle Firefighter Rescue Mission! ───────────────────
    if (c.waterMission && campfire) {
      c.onComposer = false
      c.inWater = Boolean(waterPoly && pointInPoly(c.u, c.v, waterPoly))

      if (c.waterMission === 'approach') {
        const d = dist(c.u, c.v, c.targetU, c.targetV)
        if (d > 0.015) {
          const step = Math.min(d, 0.21 * dt)
          const dx = c.targetU - c.u
          const dy = c.targetV - c.v
          c.u += (dx / d) * step
          c.v += (dy / d) * step
          c.facingRight = dx >= 0
          c.clip = c.inWater ? 'swim' : 'run'
          emitSwimRippleIfNeeded(c, dt, particles, xform)
          continue
        }
        c.waterMission = 'spraying'
        c.waterSprayTimer = 3.5
        c.facingRight = campfire.u >= c.u
        c.hopVel = 76
      }

      if (c.waterMission === 'spraying') {
        c.waterSprayTimer -= dt
        c.facingRight = campfire.u >= c.u
        c.clip = 'tool'
        // Sweep the parabolic Water Gun smoothly across the spread flames & logs in resize-safe UV!
        const sweepU = Math.sin(clock * 6.0) * 0.017 * Math.max(0.28, campfire.spreadLevel)
        const targetU = campfire.u + sweepU
        const targetV = campfire.v - 0.006
        const tp = uvToScreen(targetU, targetV, xform)
        c.waterArcActive = true
        c.waterArcTarget = { u: targetU, v: targetV, onWater: false }

        // Douse spread flames first, then extinguish main campfire with sizzling steam!
        if (campfire.spreadLevel > 0) {
          campfire.spreadLevel = Math.max(0, campfire.spreadLevel - dt * 0.44)
        } else {
          campfire.intensity = Math.max(0, campfire.intensity - dt * 0.56)
        }

        if (c.particleTimer <= 0) {
          c.particleTimer = 0.10
          particles.spawnWaterSplash(tp.x, tp.y, 5, false, 'back')
          particles.spawnSteam(tp.x, tp.y - 12, 4, 'back')
        }

        if (c.waterSprayTimer <= 0 || (campfire.spreadLevel <= 0 && campfire.intensity <= 0.01)) {
          campfire.spreadLevel = 0
          campfire.intensity = 0
          campfire.outOfControl = false
          campfire.justOutSmoke = 3.2
          const fp = uvToScreen(campfire.u, campfire.v, xform)
          particles.spawnSteam(fp.x, fp.y - 12, 8, 'back')
          c.waterArcActive = false
          c.waterArcTarget = null
          c.waterMission = 'proud'
          c.waterSprayTimer = 1.8
          c.hopVel = 128
          const sp = uvToScreen(c.u, c.v, xform)
          particles.spawnEmote('note', sp.x, sp.y - 68, 'back')
          // Charmander breathes a sigh of relief & cheers!
          const charmander = companions.find(m => !m.disabled && m.def.element === 'fire')
          if (charmander) {
            charmander.petTimer = 1.6
            charmander.hopVel = 100
          }
          if (typeof onCareEvent === 'function') onCareEvent('rescue')
        }
        continue
      }

      if (c.waterMission === 'proud') {
        c.waterSprayTimer -= dt
        c.clip = 'celebrate'
        if (c.hopY === 0 && Math.random() < dt * 3.5) c.hopVel = 108
        if (c.waterSprayTimer <= 0) {
          c.waterMission = 'return'
          c.targetU = c.def.home.u
          c.targetV = c.def.home.v
        }
        continue
      }

      if (c.waterMission === 'return') {
        const d = dist(c.u, c.v, c.targetU, c.targetV)
        if (d > 0.02) {
          const step = Math.min(d, 0.11 * dt)
          const dx = c.targetU - c.u
          const dy = c.targetV - c.v
          c.u += (dx / d) * step
          c.v += (dy / d) * step
          c.facingRight = dx >= 0
          c.clip = c.inWater ? 'swim' : 'walk'
          emitSwimRippleIfNeeded(c, dt, particles, xform)
          continue
        }
        c.waterMission = null
        continue
      }
    }

    // Charmander reacts nervously while its campfire is out of control!
    if (c.def.element === 'fire' && campfire && campfire.outOfControl && !c.onComposer) {
      c.facingRight = campfire.u >= c.u
      c.clip = 'error'
      if (c.hopY === 0 && Math.random() < dt * 1.4) c.hopVel = 62
      continue
    }

    // ── Decide composer-ledge perch ─────────────────────────────────────────
    const wantsComposer = shouldPerchOnComposer(c, aiMode, activeToolKind, ledge, composerPerchEnabled)
    if (wantsComposer && !c.onComposer) {
      c.onComposer = true
      c.hopVel = 128
      const baseSlot = c.def.composerSlot ?? 0.5
      c.composerOffsetX = clamp(baseSlot, 0.18, 0.82)
      c.composerTargetX = clamp(baseSlot + rand(-0.08, 0.08), 0.18, 0.82)
    } else if (!wantsComposer && c.onComposer) {
      c.onComposer = false
      c.hopVel = 100
    }

    // ── Composer-perch update (Front Canvas!) ───────────────────────────────
    if (c.onComposer && ledge) {
      const span = Math.max(80, ledge.rightX - ledge.leftX - 110)
      const leftEdge = ledge.leftX + 55
      const minSlot = c.def.composerRange ? c.def.composerRange[0] : 0.16
      const maxSlot = c.def.composerRange ? c.def.composerRange[1] : 0.84

      const patrols =
        c.def.element === 'electric' &&
        (aiMode === 'typing' || aiMode === 'sent' || aiMode === 'idle' || aiMode === 'working')

      let movingBar = false
      if (patrols) {
        const moveSpd = aiMode === 'sent' || aiMode === 'typing' ? 0.28 : 0.12
        const dx = c.composerTargetX - c.composerOffsetX
        if (Math.abs(dx) < 0.02) {
          c.composerTargetX = rand(minSlot, maxSlot)
        } else {
          c.facingRight = dx >= 0
          c.composerOffsetX += Math.sign(dx) * Math.min(Math.abs(dx), moveSpd * dt)
          movingBar = true
        }
      } else {
        // Settle gently toward assigned slot
        const target = c.def.composerSlot ?? 0.5
        const dx = target - c.composerOffsetX
        if (Math.abs(dx) > 0.012) {
          c.facingRight = dx >= 0
          c.composerOffsetX += Math.sign(dx) * Math.min(Math.abs(dx), 0.25 * dt)
          movingBar = true
        } else {
          c.facingRight = target < 0.55
        }
      }

      c.composerX = leftEdge + c.composerOffsetX * span
      c.composerY = ledge.y + 4

      if (rallyActive || c.petTimer > 0) {
        c.clip = 'celebrate'
        if (c.hopY === 0 && Math.random() < dt * 3.5) c.hopVel = rand(95, 130)
      } else if (aiMode === 'idle') {
        c.clip = movingBar ? 'walk' : c.def.element === 'electric' ? 'rest' : 'idle'
        if (c.def.element === 'electric' && !movingBar && c.arcTimer <= 0 && Math.random() < 0.35) {
          c.arcTimer = rand(2.2, 4.0)
          particles.spawnElectricArc(c.composerX, c.composerY - 34, 22, 'front')
        }
      } else {
        updateClipAndEffects(c, aiMode, activeToolKind, dt, particles, c.composerX, c.composerY, 'front', true, movingBar)
      }
      continue
    }

    // ── Background-world navigation (natural anti-jitter collision handling!) ──
    const personalRadius = m => 0.044 * (m.def.scaleMult || 1)
    const findBlocker = (nu, nv) => {
      const myR = personalRadius(c)
      for (const other of companions) {
        if (other === c || other.disabled || other.releaseHidden || other.onComposer) continue
        if (other.inWater !== c.inWater) continue
        const minDist = (myR + personalRadius(other)) * 0.92
        const curD = Math.hypot(other.u - c.u, (other.v - c.v) * 1.75)
        const nextD = Math.hypot(other.u - nu, (other.v - nv) * 1.75)
        // Only trigger if our step would enter (or move deeper into) the other Pokémon's space!
        if (nextD < minDist && nextD < curD - 0.0001) {
          return { other, minDist }
        }
      }
      return null
    }

    const pickAvoidanceTarget = blocker => {
      const polyKey = c.def.habitats
        ? c.def.habitats[Math.floor(Math.random() * c.def.habitats.length)]
        : c.inWater
          ? 'pond'
          : 'meadow'
      const poly = zones[polyKey] || zones.meadow
      let best = null
      let bestClearance = -1
      for (let attempt = 0; attempt < 6; attempt++) {
        const pt = randomPointInZone(poly, xform, viewW, viewH)
        let minClear = 999
        for (const other of companions) {
          if (other === c || other.disabled || other.releaseHidden || other.onComposer) continue
          const d = Math.hypot(other.u - pt.u, (other.v - pt.v) * 1.75)
          if (d < minClear) minClear = d
        }
        if (minClear > bestClearance) {
          bestClearance = minClear
          best = pt
        }
      }
      if (best) {
        c.targetU = best.u
        c.targetV = best.v
      } else if (blocker) {
        const du = c.u - blocker.u
        const dv = (c.v - blocker.v) * 1.75
        const len = Math.hypot(du, dv) || 1
        const side = Math.random() < 0.5 ? 1 : -1
        const nu = clamp(c.u + (-dv / len) * 0.11 * side, 0.15, 0.88)
        const nv = clamp(c.v + ((du / len) * 0.08 * side) / 1.75, 0.72, 0.91)
        if (c.def.canSwim || !waterPoly || !pointInPoly(nu, nv, waterPoly)) {
          c.targetU = nu
          c.targetV = nv
        }
      }
    }

    const moveToTarget = (speedUv, allowAvoid = true) => {
      // Politely paused waiting for another Pokémon to pass!
      if (allowAvoid && c.waitTimer > 0) return false
      const d = dist(c.u, c.v, c.targetU, c.targetV)
      if (d <= 0.006) return false
      const step = Math.min(d, speedUv * dt)
      const dx = c.targetU - c.u
      const dy = c.targetV - c.v
      const nu = c.u + (dx / d) * step
      const nv = c.v + (dy / d) * step

      if (allowAvoid) {
        const hit = findBlocker(nu, nv)
        if (hit) {
          if (c.collisionCooldown <= 0) {
            c.collisionCooldown = rand(1.1, 1.9)
            // Randomly choose between:
            //   50% -> stop calmly & wait ~1-1.9s facing the friend
            //   50% -> smoothly pick a new clear direction (ZERO trembling!)
            if (Math.random() < 0.5) {
              c.waitTimer = rand(0.95, 1.85)
              c.facingRight = hit.other.u >= c.u
            } else {
              pickAvoidanceTarget(hit.other)
            }
          } else {
            // Still in cooldown -> stay calm in place instead of pushing/jittering!
            c.waitTimer = Math.max(c.waitTimer, 0.55)
          }
          return false
        }
      }

      c.u = nu
      c.v = nv
      if (Math.abs(dx) > 0.002) c.facingRight = dx > 0
      return true
    }

    c.inWater = Boolean(waterPoly && pointInPoly(c.u, c.v, waterPoly))

    // Priority 1: Rally or Petting celebration
    if (rallyActive || c.petTimer > 0) {
      const p = uvToScreen(c.u, c.v, xform)
      if (c.trickKind === 'water_gun' && c.def.element === 'water') {
        c.clip = 'tool'
        const dir = c.facingRight ? 1 : -1
        const tu = c.u + dir * (0.062 + Math.sin(clock * 4.5) * 0.007)
        const tv = c.v + 0.004
        const tp = uvToScreen(tu, tv, xform)
        c.waterArcActive = true
        c.waterArcTarget = { u: tu, v: tv, onWater: c.inWater }
        if (c.particleTimer <= 0) {
          c.particleTimer = 0.12
          particles.spawnWaterSplash(tp.x, tp.y, 5, c.inWater, 'back')
        }
      } else if (c.trickKind === 'vine_whip') {
        c.clip = 'tool'
        if (c.particleTimer <= 0) {
          c.particleTimer = 0.35
          particles.spawnLeaves(p.x, p.y - 32, 3, 'back')
        }
      } else {
        c.clip = 'celebrate'
        if (c.hopY === 0 && Math.random() < dt * 3.4) c.hopVel = rand(98, 136)
        if (c.particleTimer <= 0) {
          c.particleTimer = 0.4
          c.spawnElemental(particles, p.x, p.y - 30, 'back', 3)
        }
      }
      continue
    }

    // Priority 2: Chasing a thrown Berry!
    if (c.targetBerry) {
      c.targetU = c.targetBerry.u
      c.targetV = c.targetBerry.v
      const moving = moveToTarget(c.inWater ? 0.09 : 0.13)
      c.clip = c.inWater ? 'swim' : moving ? 'run' : 'idle'
      emitSwimRippleIfNeeded(c, dt, particles, xform)
      continue
    }

    // Priority 3: Active AI / User state reactions!
    if (aiMode !== 'idle') {
      const instantModes =
        aiMode === 'sleep' ||
        aiMode === 'error' ||
        aiMode === 'approval' ||
        aiMode === 'affection' ||
        aiMode === 'celebrate'
      const anchor = instantModes ? null : c.def.reactionSpots?.[aiMode] || c.def.reactionSpots?.active || null
      if (anchor) {
        c.targetU = anchor.u
        c.targetV = anchor.v
      }

      const fastModes = aiMode === 'sent' || aiMode === 'subagent' || aiMode === 'tool'
      const moving = anchor && dist(c.u, c.v, anchor.u, anchor.v) > 0.016 ? moveToTarget(fastModes ? 0.14 : 0.10) : false
      c.inWater = Boolean(waterPoly && pointInPoly(c.u, c.v, waterPoly))

      if (!moving && anchor?.faceRight !== undefined) {
        c.facingRight = anchor.faceRight
      } else if (!moving && !instantModes && ledge) {
        const p = uvToScreen(c.u, c.v, xform)
        const cx = (ledge.leftX + ledge.rightX) * 0.5
        if (Math.abs(cx - p.x) > 30) c.facingRight = cx > p.x
      }

      const p = uvToScreen(c.u, c.v, xform)
      if (moving) {
        c.clip = c.inWater ? 'swim' : fastModes ? 'run' : 'walk'
      } else {
        updateClipAndEffects(c, aiMode, activeToolKind, dt, particles, p.x, p.y, 'back', false, false)
      }
      emitSwimRippleIfNeeded(c, dt, particles, xform)
      continue
    }

    // Priority 4: Spontaneous Idle Signature Tricks!
    //   - Squirtle parabolic Water Gun ("jatinho de água em parábola da boca"!)
    //   - Bulbasaur playful Vine Whip!
    //   - Pikachu cute cheek static spark!
    if (c.trickTimer > 0 && c.trickKind) {
      const p = uvToScreen(c.u, c.v, xform)
      if (c.trickKind === 'water_gun') {
        c.clip = 'tool'
        const dir = c.facingRight ? 1 : -1
        const tu = c.u + dir * (0.062 + Math.sin(clock * 4.5) * 0.007)
        const tv = c.v + 0.004
        const tp = uvToScreen(tu, tv, xform)
        c.waterArcActive = true
        c.waterArcTarget = { u: tu, v: tv, onWater: c.inWater }
        if (c.particleTimer <= 0) {
          c.particleTimer = 0.12
          particles.spawnWaterSplash(tp.x, tp.y, 5, c.inWater, 'back')
        }
        emitSwimRippleIfNeeded(c, dt, particles, xform)
        continue
      }
      if (c.trickKind === 'vine_whip') {
        c.clip = 'tool'
        if (c.particleTimer <= 0) {
          c.particleTimer = 0.36
          particles.spawnLeaves(p.x + (c.facingRight ? 26 : -26), p.y - 32, 3, 'back')
        }
        continue
      }
      if (c.trickKind === 'spark_play') {
        c.clip = 'tool'
        if (c.arcTimer <= 0) {
          c.arcTimer = 0.24
          particles.spawnElectricArc(p.x, p.y - 36, 28, 'back')
          particles.spawnSparks(p.x, p.y - 34, 2, 'back')
        }
        continue
      }
      if (c.trickKind === 'sing_lullaby') {
        c.clip = 'tool'
        if (c.particleTimer <= 0) {
          c.particleTimer = 0.42
          particles.spawnMusicNotes(p.x, p.y - 44, 2, 'back')
        }
        continue
      }
      if (c.trickKind === 'ditto_squish') {
        c.clip = 'tool'
        c.squashX = 1.18 + Math.sin(clock * 8) * 0.14
        c.squashY = 0.84 - Math.sin(clock * 8) * 0.12
        if (c.particleTimer <= 0) {
          c.particleTimer = 0.35
          particles.spawnTransformGlitter(p.x, p.y - 26, 3, 'back')
        }
        continue
      }
      if (c.trickKind === 'shadow_peek') {
        c.clip = 'tool'
        if (c.particleTimer <= 0) {
          c.particleTimer = 0.36
          particles.spawnGhostWisps(p.x + (c.facingRight ? 20 : -20), p.y - 24, 2, 'back')
        }
        continue
      }
      if (c.trickKind === 'swift_stars') {
        c.clip = 'tool'
        if (c.particleTimer <= 0) {
          c.particleTimer = 0.34
          particles.spawnSwiftStars(p.x, p.y - 36, 3, 'back')
        }
        continue
      }
      if (c.trickKind === 'belly_yawn') {
        c.clip = 'tool'
        if (c.emoteCooldown <= 0) {
          c.emoteCooldown = 1.4
          particles.spawnEmote('zzz', p.x + 14, p.y - 68, 'back')
        }
        continue
      }
    }

    // Priority 5: Autonomous habitat roaming + campfire gathering + spontaneous trick trigger
    const speed = c.inWater ? 0.044 : c.def.sleepyNature ? 0.036 : 0.058
    const moving = moveToTarget(speed)
    c.inWater = Boolean(waterPoly && pointInPoly(c.u, c.v, waterPoly))

    if (moving) {
      c.resting = false
      c.clip = c.inWater ? 'swim' : 'walk'
    } else {
      c.idleTimer -= dt
      c.trickCooldown -= dt

      // Trigger signature spontaneous tricks during idle!
      if (!c.buddyTarget && c.trickCooldown <= 0) {
        if (c.def.element === 'water') {
          c.trickKind = 'water_gun'
          c.trickTimer = rand(3.0, 4.4)
          c.trickCooldown = rand(13, 22)
          // Aim inward toward open water if near right edge
          if (c.u > 0.80) c.facingRight = false
          else if (c.u < 0.72) c.facingRight = true
          const p = uvToScreen(c.u, c.v, xform)
          particles.spawnEmote('note', p.x, p.y - 62, 'back')
          continue
        }
        if (c.def.element === 'grass') {
          c.trickKind = 'vine_whip'
          c.trickTimer = rand(2.6, 3.8)
          c.trickCooldown = rand(14, 24)
          continue
        }
        if (c.def.element === 'electric') {
          c.trickKind = 'spark_play'
          c.trickTimer = rand(2.0, 3.0)
          c.trickCooldown = rand(15, 25)
          continue
        }
        if (c.def.element === 'fairy') {
          c.trickKind = 'sing_lullaby'
          c.trickTimer = rand(3.2, 4.6)
          c.trickCooldown = rand(12, 20)
          continue
        }
        if (c.def.element === 'transform') {
          c.trickKind = 'ditto_squish'
          c.trickTimer = rand(2.6, 3.8)
          c.trickCooldown = rand(12, 21)
          continue
        }
        if (c.def.element === 'ghost') {
          c.trickKind = 'shadow_peek'
          c.trickTimer = rand(2.5, 3.6)
          c.trickCooldown = rand(13, 22)
          continue
        }
        if (c.def.element === 'normal') {
          c.trickKind = 'swift_stars'
          c.trickTimer = rand(2.4, 3.4)
          c.trickCooldown = rand(13, 22)
          continue
        }
        if (c.def.element === 'snorlax') {
          c.trickKind = 'belly_yawn'
          c.trickTimer = rand(2.6, 3.8)
          c.trickCooldown = rand(16, 26)
          continue
        }
        c.trickCooldown = rand(12, 20)
      }

      if (c.buddyTarget) {
        c.clip = 'celebrate'
        if (c.hopY === 0 && Math.random() < dt * 2.2) c.hopVel = 98
      } else if (c.def.sleepyNature && c.resting) {
        c.clip = 'sleep'
        if (c.emoteCooldown <= 0) {
          c.emoteCooldown = rand(2.6, 4.2)
          const p = uvToScreen(c.u, c.v, xform)
          particles.spawnEmote('zzz', p.x + 14, p.y - 54, 'back')
        }
      } else {
        c.clip = c.inWater ? 'swim' : c.resting ? 'rest' : 'idle'
      }

      if (c.idleTimer <= 0 && !c.buddyTarget) {
        const restChance = c.def.sleepyNature ? 0.72 : 0.36
        if (!c.resting && Math.random() < restChance) {
          c.resting = true
          c.idleTimer = c.def.sleepyNature ? rand(7.5, 13.0) : rand(4.5, 8.0)
        } else {
          c.resting = false
          // If campfire is lit and cozy, land Pokémon sometimes wander near the warm fire!
          if (campfire && campfire.intensity > 0.35 && !c.def.canSwim && Math.random() < 0.38) {
            const side = c.def.element === 'fire' ? -0.055 : c.def.element === 'grass' ? -0.095 : 0.068
            c.targetU = clamp(campfire.u + side + rand(-0.02, 0.02), 0.14, 0.52)
            c.targetV = clamp(campfire.v + rand(-0.025, 0.03), 0.74, 0.91)
          } else {
            const habitatKey = c.def.habitats
              ? c.def.habitats[Math.floor(Math.random() * c.def.habitats.length)]
              : 'meadow'
            const poly = zones[habitatKey] || zones.meadow
            const pt = randomPointInZone(poly, xform, viewW, viewH)
            c.targetU = pt.u
            c.targetV = pt.v
          }
          c.idleTimer = rand(3.5, 7.2)
        }
      }
    }

    // Ambient Charmander tail ember spark
    if (c.def.element === 'fire' && c.particleTimer <= 0) {
      c.particleTimer = rand(1.0, 2.0)
      const p = uvToScreen(c.u, c.v, xform)
      const tailOffsetX = c.facingRight ? -24 : 24
      particles.spawnEmbers(p.x + tailOffsetX, p.y - 34, 1, 'back')
    }

    emitSwimRippleIfNeeded(c, dt, particles, xform)
  }

  resolveCompanionCollisions(companions, dt, zones, ledge)
}

/**
 * Gentle, jitter-free overlap safety resolver (for initial spawns / chat bar spacing).
 * Active walking avoidance is handled cleanly BEFORE stepping in `moveToTarget()` (randomly
 * pausing ~1-1.85s or smoothly picking a new open direction), so Pokémon NEVER tremble!
 */
function resolveCompanionCollisions(companions, dt, zones, ledge) {
  const waterPoly = zones?.pond
  const stepScale = Math.min(1, dt * 5.5)

  // 1. Only resolve genuine deep overlap (e.g. initial spawn or Poké Ball release on same spot)
  const ground = companions.filter(c => !c.disabled && !c.releaseHidden && !c.onComposer)
  for (let i = 0; i < ground.length; i++) {
    for (let j = i + 1; j < ground.length; j++) {
      const a = ground[i]
      const b = ground[j]
      if (a.inWater !== b.inWater) continue

      const ra = 0.044 * (a.def.scaleMult || 1)
      const rb = 0.044 * (b.def.scaleMult || 1)
      // Deadzone well inside look-ahead trigger (0.84 vs 0.92) guarantees ZERO back-and-forth jitter!
      const minDist = (ra + rb) * 0.84

      const du = b.u - a.u
      const dvScaled = (b.v - a.v) * 1.75
      const d = Math.hypot(du, dvScaled)
      if (d >= minDist) continue

      let nx = 1
      let ny = 0
      if (d > 0.0004) {
        nx = du / d
        ny = dvScaled / d
      } else {
        const ang = (i * 2.399 + j * 1.618) % (Math.PI * 2)
        nx = Math.cos(ang)
        ny = Math.sin(ang)
      }

      const overlap = minDist - d
      const massA = a.fireMission || a.waterMission ? 4.5 : a.def.sleepyNature && a.resting ? 3.8 : a.resting ? 1.8 : 1.0
      const massB = b.fireMission || b.waterMission ? 4.5 : b.def.sleepyNature && b.resting ? 3.8 : b.resting ? 1.8 : 1.0
      const invTotal = 1 / (massA + massB)
      const shareA = massB * invTotal
      const shareB = massA * invTotal

      const push = overlap * stepScale * 0.60
      const tryMove = (c, deltaU, deltaV) => {
        const nu = clamp(c.u + deltaU, 0.13, 0.90)
        const nv = clamp(c.v + deltaV, 0.70, 0.935)
        if (!c.def.canSwim && waterPoly && pointInPoly(nu, nv, waterPoly)) return
        if (c.inWater && waterPoly && !pointInPoly(nu, nv, waterPoly)) return
        c.u = nu
        c.v = nv
      }

      tryMove(a, -nx * push * shareA, (-ny * push * shareA) / 1.75)
      tryMove(b, nx * push * shareB, (ny * push * shareB) / 1.75)
    }
  }

  // 2. Chat-bar horizontal separation so perched Pokémon never overlap on the composer
  if (ledge) {
    const perched = companions
      .filter(c => !c.disabled && !c.releaseHidden && c.onComposer)
      .sort((a, b) => a.composerX - b.composerX)
    const minGap = 62
    const minX = ledge.leftX + 34
    const maxX = ledge.rightX - 34
    for (let i = 0; i < perched.length - 1; i++) {
      const left = perched[i]
      const right = perched[i + 1]
      const gap = right.composerX - left.composerX
      if (gap < minGap) {
        const shift = (minGap - gap) * 0.5 * stepScale
        left.composerX = clamp(left.composerX - shift, minX, maxX)
        right.composerX = clamp(right.composerX + shift, minX, maxX)
      }
    }
  }
}

function emitSwimRippleIfNeeded(c, dt, particles, xform) {
  if (!c.inWater || c.onComposer) return
  c.rippleTimer -= dt
  if (c.rippleTimer <= 0) {
    c.rippleTimer = rand(0.8, 1.45)
    const p = uvToScreen(c.u, c.v, xform)
    particles.spawnRipple(p.x, p.y - 6, rand(26, 40), 1.45, '185, 238, 255')
  }
}

function updateClipAndEffects(c, aiMode, activeToolKind, dt, particles, x, y, layer, isPerch, movingBar) {
  const el = c.def.element
  const isSpotlighted =
    aiMode === 'subagent' ||
    activeToolKind === 'general' ||
    (activeToolKind === 'code' && (el === 'electric' || el === 'fire')) ||
    (activeToolKind === 'search' && el === 'grass') ||
    (activeToolKind === 'web' && el === 'water')

  // Pikachu's signature crackling electric charge ("início de choquinho") while working!
  const emitPikachuCrackle = (fast = false) => {
    if (el !== 'electric') return
    if (c.arcTimer <= 0) {
      c.arcTimer = fast ? rand(0.16, 0.34) : rand(0.32, 0.68)
      particles.spawnElectricArc(x, y - 36, fast ? 32 : 24, layer)
    }
  }

  switch (aiMode) {
    case 'sleep':
      c.clip = c.def.sleepClip || 'sleep'
      if (c.emoteCooldown <= 0) {
        c.emoteCooldown = rand(2.5, 4.0)
        particles.spawnEmote('zzz', x + (c.facingRight ? 16 : -16), y - 44, layer)
      }
      break

    case 'typing':
      c.clip = movingBar ? 'walk' : c.inWater ? 'swim' : 'think'
      emitPikachuCrackle(false)
      if (isPerch && c.particleTimer <= 0) {
        c.particleTimer = 0.5
        c.spawnElemental(particles, x, y - 28, layer, 2)
      }
      break

    case 'sent':
      c.clip = 'celebrate'
      emitPikachuCrackle(true)
      if (c.hopY === 0 && Math.random() < dt * 5.0) c.hopVel = rand(110, 148)
      if (c.particleTimer <= 0) {
        c.particleTimer = 0.25
        c.spawnElemental(particles, x, y - 30, layer, 4)
      }
      break

    case 'thinking':
      c.clip = el === 'electric' || el === 'grass' ? 'tool' : 'think'
      emitPikachuCrackle(true)
      if (c.particleTimer <= 0) {
        c.particleTimer = el === 'electric' ? 0.36 : 0.72
        c.spawnElemental(particles, x + (c.facingRight ? 16 : -16), y - 32, layer, el === 'electric' ? 4 : 3)
      }
      break

    case 'tool':
      // Bulbasaur ALWAYS shows off Vine Whip on tools/search; Pikachu crackles; Squirtle bubbles/fountain; Charmander embers!
      c.clip = isSpotlighted || el === 'grass' || el === 'electric' ? 'tool' : 'work'
      emitPikachuCrackle(true)
      if (isSpotlighted && c.hopY === 0 && Math.random() < dt * 1.5) c.hopVel = 88
      if (c.particleTimer <= 0) {
        c.particleTimer = isSpotlighted ? 0.28 : 0.65
        if (el === 'water' && isSpotlighted && !isPerch) {
          const dir = c.facingRight ? 1 : -1
          const tu = c.u + dir * 0.062
          const tv = c.v + 0.004
          c.waterArcActive = true
          c.waterArcTarget = { u: tu, v: tv, onWater: c.inWater }
          particles.spawnWaterSplash(x + dir * 88, y + 2, 5, c.inWater, layer)
        } else {
          c.spawnElemental(particles, x + (c.facingRight ? 20 : -20), y - 32, layer, isSpotlighted ? 5 : 3)
        }
      }
      if (el === 'water' && isSpotlighted && !isPerch) {
        const dir = c.facingRight ? 1 : -1
        c.waterArcActive = true
        c.waterArcTarget = { u: c.u + dir * 0.062, v: c.v + 0.004, onWater: c.inWater }
      }
      break

    case 'subagent':
      c.clip = 'tool'
      emitPikachuCrackle(true)
      if (c.hopY === 0 && Math.random() < dt * 2.2) c.hopVel = 104
      if (c.particleTimer <= 0) {
        c.particleTimer = 0.24
        c.spawnElemental(particles, x + (c.facingRight ? 20 : -20), y - 32, layer, 5)
      }
      if (c.emoteCooldown <= 0) {
        c.emoteCooldown = rand(1.5, 2.5)
        particles.spawnEmote('star', x, y - 66, layer)
      }
      break

    case 'responding':
    case 'working':
      // Pikachu shows crackling electric charge ("início de choquinho") while working!
      c.clip = el === 'electric' ? 'tool' : el === 'grass' ? 'tool' : 'work'
      emitPikachuCrackle(true)
      if (c.particleTimer <= 0) {
        c.particleTimer = el === 'electric' ? 0.42 : rand(0.55, 0.95)
        c.spawnElemental(particles, x + (c.facingRight ? 16 : -16), y - 30, layer, 3)
      }
      break

    case 'celebrate':
      c.clip = 'celebrate'
      if (c.hopY === 0 && Math.random() < dt * 4.2) c.hopVel = rand(115, 152)
      if (el === 'water' && c.inWater && c.particleTimer <= 0) {
        c.particleTimer = 0.28
        particles.spawnBubbles(x, y - 24, 4, layer)
      }
      if (c.emoteCooldown <= 0) {
        c.emoteCooldown = rand(0.85, 1.5)
        particles.spawnEmote(Math.random() < 0.5 ? 'note' : 'star', x, y - 68, layer)
        particles.spawnConfetti(x, y - 30, 5, layer)
      }
      break

    case 'affection':
      c.clip = 'celebrate'
      if (c.hopY === 0 && Math.random() < dt * 2.8) c.hopVel = 104
      if (c.emoteCooldown <= 0) {
        c.emoteCooldown = rand(0.7, 1.3)
        particles.spawnEmote('heart', x, y - 68, layer)
      }
      break

    case 'approval':
      c.clip = 'celebrate'
      if (c.hopY === 0 && Math.random() < dt * 3.8) c.hopVel = 120
      if (c.emoteCooldown <= 0) {
        c.emoteCooldown = rand(0.85, 1.35)
        particles.spawnEmote('bang', x, y - 70, layer)
      }
      break

    case 'error':
      c.clip = 'error'
      if (c.hopY === 0 && Math.random() < dt * 1.8) c.hopVel = 76
      if (c.emoteCooldown <= 0) {
        c.emoteCooldown = rand(1.1, 1.8)
        particles.spawnEmote('bang', x, y - 64, layer)
      }
      break

    default:
      c.clip = c.inWater ? 'swim' : 'idle'
      break
  }
}
