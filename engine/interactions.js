/* ── Hermes Living Skins — Campfire, Spontaneous Play, Berries & Petting ─── */

import { dist, pick, rand, uvToScreen } from './utils.js'

/**
 * Coordinates living-world interactions:
 *   - Interactive Campfire: click to summon Charmander to breathe Ember & light it;
 *     burns cozily and gradually dies down over ~3.5 minutes (210s) -> embers -> smoke -> out!
 *   - Spontaneous character tricks (Squirtle water fountain "chafariz", Bulbasaur Vine Whip,
 *     Pikachu hopping onto the chat bar, buddy play pairs)
 *   - Thrown Oran Berries (nearest Pokémon sprints/swims to catch & eat)
 *   - Petting ANY Pokémon (both in the meadow/pond AND perched on the chat bar!)
 *   - Poké Ball Rally cheer!
 */
export function createInteractionDirector(themeConfig) {
  let socialCooldown = rand(8, 15)
  let rallyTimer = 0
  let activePlay = null // { a, b, timer, phase }

  // Interactive stone-ring campfire in the grassy clearing!
  // 40% of the time after being lit, it playfully flares out of control and
  // Squirtle rushes out of the pond to extinguish it with a parabolic Water Gun!
  const campfireSpot = themeConfig.campfire || { u: 0.43, v: 0.80, burnDurationSec: 210 }
  const campfire = {
    u: campfireSpot.u,
    v: campfireSpot.v,
    intensity: 0, // 0 = unlit, 0.01..0.30 = low embers, 0.30..0.68 = medium, 0.68..1.0 = roaring
    burnDurationSec: campfireSpot.burnDurationSec || 210,
    pendingLight: false, // Charmander is sprinting over to light it!
    willFlare: false, // 40% chance rolled on ignition!
    flareCountdown: 0, // seconds until playful flare-up starts
    outOfControl: false, // runaway flames spread around logs!
    spreadLevel: 0, // 0..1 intensity of spread fire patches
    spreadSpots: [
      { dx: -36, dy: 6, scale: 0.74, phase: 0 },
      { dx: 34, dy: 7, scale: 0.78, phase: 1 },
      { dx: -18, dy: -9, scale: 0.62, phase: 2 },
      { dx: 20, dy: -8, scale: 0.64, phase: 3 }
    ],
    emberTimer: 0,
    smokeTimer: 0,
    justOutSmoke: 0
  }

  const berries = []
  const flyingBerries = []

  return {
    campfire,
    berries,
    flyingBerries,

    isRallyActive() {
      return rallyTimer > 0
    },

    triggerRally(companions, particles, xform) {
      rallyTimer = 3.2
      activePlay = null
      for (const c of companions) {
        if (c.disabled) continue
        c.emoteCooldown = 0
        c.hopVel = rand(115, 150)
        const p = c.onComposer ? { x: c.composerX, y: c.composerY } : uvToScreen(c.u, c.v, xform)
        const layer = c.onComposer ? 'front' : 'back'
        particles.spawnEmote('note', p.x, p.y - 64, layer)
        c.spawnElemental(particles, p.x, p.y - 28, layer, 6)
      }
    },

    /** Summons Charmander to run to the campfire, breathe Ember, and ignite/rekindle it! */
    requestLightCampfire(companions, particles, xform) {
      const charmander = companions.find(c => !c.disabled && c.def.element === 'fire')
      const squirtleActive = companions.some(c => !c.disabled && c.def.element === 'water')
      // Cancel any old flare state while lighting fresh; only roll 40% flare if Firefighter Squirtle is active!
      campfire.outOfControl = false
      campfire.spreadLevel = 0
      campfire.willFlare = squirtleActive && Math.random() < 0.40
      campfire.flareCountdown = campfire.willFlare ? rand(9, 20) : 0

      if (!charmander) {
        campfire.intensity = 1.0
        campfire.pendingLight = false
        const fp = uvToScreen(campfire.u, campfire.v, xform)
        particles.spawnEmbers(fp.x, fp.y - 18, 10, 'back')
        return true
      }
      campfire.pendingLight = true
      charmander.onComposer = false
      charmander.targetBerry = null
      charmander.buddyTarget = null
      charmander.fireMission = 'approach'
      charmander.fireBreathTimer = 0
      charmander.targetU = campfire.u - 0.056
      charmander.targetV = campfire.v + 0.004
      charmander.hopVel = 95
      const cp = uvToScreen(charmander.u, charmander.v, xform)
      particles.spawnEmote('bang', cp.x, cp.y - 68, 'back')
      return true
    },

    /** Starts the playful "runaway campfire" mini-event & dispatches Firefighter Squirtle! */
    triggerCampfireFlare(companions, particles, xform) {
      campfire.intensity = Math.max(campfire.intensity, 1.0)
      campfire.pendingLight = false
      campfire.willFlare = false
      campfire.flareCountdown = 0
      campfire.outOfControl = true
      campfire.spreadLevel = Math.max(campfire.spreadLevel, 0.55)

      const fp = uvToScreen(campfire.u, campfire.v, xform)
      particles.spawnEmbers(fp.x, fp.y - 18, 14, 'back')

      // Charmander gets startled ("oops, too much Ember!")
      const charmander = companions.find(c => !c.disabled && c.def.element === 'fire')
      if (charmander && !charmander.onComposer) {
        charmander.fireMission = null
        charmander.hopVel = 92
        const cp = uvToScreen(charmander.u, charmander.v, xform)
        particles.spawnEmote('bang', cp.x, cp.y - 70, 'back')
      }

      // Dispatch Firefighter Squirtle out of the pond to put it out!
      const squirtle = companions.find(c => !c.disabled && c.def.element === 'water')
      if (squirtle) {
        squirtle.onComposer = false
        squirtle.targetBerry = null
        squirtle.buddyTarget = null
        squirtle.trickKind = null
        squirtle.trickTimer = 0
        squirtle.waterMission = 'approach'
        squirtle.waterSprayTimer = 0
        squirtle.targetU = campfire.u + 0.098
        squirtle.targetV = campfire.v + 0.008
        squirtle.hopVel = 138
        const sp = uvToScreen(squirtle.u, squirtle.v, xform)
        particles.spawnEmote('bang', sp.x, sp.y - 68, 'back')
        particles.spawnWaterSplash(sp.x, sp.y - 6, 6, squirtle.inWater, 'back')
      }
      return true
    },

    tryClickCampfire(screenX, screenY, companions, particles, xform) {
      const fp = uvToScreen(campfire.u, campfire.v, xform)
      if (Math.abs(screenX - fp.x) < 42 && screenY >= fp.y - 54 && screenY <= fp.y + 18) {
        this.requestLightCampfire(companions, particles, xform)
        return true
      }
      return false
    },

    launchBerryArc(x0, y0, x1, y1, u1, v1, inWater) {
      flyingBerries.push({ x0, y0, x1, y1, u1, v1, inWater, age: 0, life: 0.58 })
    },

    placeBerry(u, v, inWater, companions, particles, xform) {
      const berry = {
        u,
        v,
        age: 0,
        life: 16,
        inWater,
        claimedBy: null,
        bobPhase: rand(0, Math.PI * 2)
      }
      berries.push(berry)
      if (berries.length > 5) berries.shift()

      const p = uvToScreen(u, v, xform)
      if (inWater) {
        particles.spawnRipple(p.x, p.y, 48, 1.5, '185, 238, 255')
        particles.spawnBubbles(p.x, p.y, 5, 'back')
      } else {
        particles.spawnLeaves(p.x, p.y, 4, 'back')
      }

      let best = null
      let bestD = Infinity
      for (const c of companions) {
        if (c.disabled || c.fireMission || c.waterMission) continue
        if (inWater && !c.def.canSwim) continue
        if (!inWater && c.def.waterOnly) continue
        const d = dist(c.u, c.v, u, v) + (c.targetBerry ? 0.35 : 0) + (c.onComposer ? 0.25 : 0)
        if (d < bestD) {
          bestD = d
          best = c
        }
      }
      if (best) {
        berry.claimedBy = best.id
        best.onComposer = false
        best.targetBerry = berry
        best.targetU = u
        best.targetV = v
        best.state = 'chase_berry'
        best.petTimer = 0
      }
    },

    /** Pet ANY companion — works BOTH on the chat bar (front) AND in the world (back)! */
    tryPetCompanion(screenX, screenY, companions, particles, xform) {
      for (const c of companions) {
        if (c.disabled) continue
        const p = c.onComposer ? { x: c.composerX, y: c.composerY } : uvToScreen(c.u, c.v, xform)
        const hitW = c.onComposer ? 38 : 48
        const hitH = c.onComposer ? 78 : 96
        if (Math.abs(screenX - p.x) < hitW && screenY >= p.y - hitH && screenY <= p.y + 12) {
          const layer = c.onComposer ? 'front' : 'back'
          c.petTimer = 2.4
          c.hopVel = 128
          particles.spawnEmote('heart', p.x, p.y - 68, layer)
          c.spawnElemental(particles, p.x, p.y - 30, layer, 6)
          // Signature playful reaction when petted!
          if (c.def.element === 'water') {
            c.trickKind = 'water_gun'
            c.trickTimer = 3.2
          } else if (c.def.element === 'grass') {
            c.trickKind = 'vine_whip'
            c.trickTimer = 2.6
          } else if (c.def.element === 'electric') {
            particles.spawnElectricArc(p.x, p.y - 34, 28, layer)
          } else if (c.def.element === 'transform') {
            c.squashX = 1.38
            c.squashY = 0.68
            c.trickKind = 'ditto_squish'
            c.trickTimer = 2.4
          } else if (c.def.element === 'fairy') {
            c.trickKind = 'sing_lullaby'
            c.trickTimer = 3.0
          } else if (c.def.element === 'ghost') {
            c.trickKind = 'shadow_peek'
            c.trickTimer = 2.4
          } else if (c.def.element === 'normal') {
            c.trickKind = 'swift_stars'
            c.trickTimer = 2.4
          }
          return c
        }
      }
      return null
    },

    step(dt, aiMode, companions, particles, xform) {
      if (rallyTimer > 0) rallyTimer = Math.max(0, rallyTimer - dt)

      // ── Campfire gradual burn-down + 40% playful runaway flare-up! ────────
      const fp = uvToScreen(campfire.u, campfire.v, xform)
      if (campfire.intensity > 0) {
        // Countdown to spontaneous 40% runaway flare-up while burning strong
        if (campfire.willFlare && !campfire.pendingLight && !campfire.outOfControl && aiMode === 'idle') {
          campfire.flareCountdown -= dt
          if (campfire.flareCountdown <= 0) {
            this.triggerCampfireFlare(companions, particles, xform)
          }
        }

        if (campfire.outOfControl) {
          // Ramp spread flames up while Squirtle is en route; safely subside if Squirtle was disabled!
          const squirtleOnDuty = companions.some(c => !c.disabled && c.waterMission)
          const squirtleSpraying = companions.some(c => !c.disabled && c.waterMission === 'spraying')
          if (!squirtleOnDuty) {
            campfire.spreadLevel = Math.max(0, campfire.spreadLevel - dt * 0.35)
            if (campfire.spreadLevel <= 0.01) {
              campfire.spreadLevel = 0
              campfire.outOfControl = false
            }
          } else if (!squirtleSpraying) {
            campfire.spreadLevel = Math.min(1, campfire.spreadLevel + dt * 0.65)
          }
        } else {
          const prev = campfire.intensity
          campfire.intensity = Math.max(0, campfire.intensity - dt / campfire.burnDurationSec)
          if (prev > 0 && campfire.intensity === 0) {
            campfire.justOutSmoke = 3.5
            particles.spawnSmoke(fp.x, fp.y - 12, 4, 'back')
          }
        }

        campfire.emberTimer -= dt
        campfire.smokeTimer -= dt
        if (campfire.intensity > 0.28 && campfire.emberTimer <= 0) {
          campfire.emberTimer = campfire.outOfControl ? rand(0.10, 0.22) : rand(0.28, 0.72) / Math.max(0.4, campfire.intensity)
          particles.spawnEmbers(fp.x, fp.y - 16, campfire.outOfControl ? 4 : campfire.intensity > 0.65 ? 2 : 1, 'back')
        }
        if (campfire.intensity <= 0.38 && campfire.smokeTimer <= 0) {
          campfire.smokeTimer = rand(0.55, 1.05)
          particles.spawnSmoke(fp.x, fp.y - 14, 1, 'back')
        }
      } else if (campfire.justOutSmoke > 0) {
        campfire.justOutSmoke = Math.max(0, campfire.justOutSmoke - dt)
        campfire.smokeTimer -= dt
        if (campfire.smokeTimer <= 0) {
          campfire.smokeTimer = 0.55
          particles.spawnSmoke(fp.x, fp.y - 10, 1, 'back')
        }
      }

      // Advance flying berry arcs -> land on meadow or pond
      for (let i = flyingBerries.length - 1; i >= 0; i--) {
        const fb = flyingBerries[i]
        fb.age += dt
        if (fb.age >= fb.life) {
          flyingBerries.splice(i, 1)
          this.placeBerry(fb.u1, fb.v1, fb.inWater, companions, particles, xform)
        }
      }

      // Advance resting berries & check consumption
      for (let i = berries.length - 1; i >= 0; i--) {
        const b = berries[i]
        b.age += dt
        b.bobPhase += dt * 3.4
        if (b.age >= b.life) {
          for (const c of companions) {
            if (c.targetBerry === b) c.targetBerry = null
          }
          berries.splice(i, 1)
          continue
        }

        for (const c of companions) {
          if (c.disabled || c.onComposer) continue
          if (dist(c.u, c.v, b.u, b.v) < 0.042) {
            const p = uvToScreen(b.u, b.v, xform)
            particles.spawnEmote('heart', p.x, p.y - 56, 'back')
            particles.spawnConfetti(p.x, p.y - 18, 7, 'back')
            c.hopVel = 132
            c.petTimer = 1.6
            c.targetBerry = null
            for (const other of companions) {
              if (other.targetBerry === b) other.targetBerry = null
            }
            berries.splice(i, 1)
            break
          }
        }
      }

      // Spontaneous social buddy play during calm idle periods
      if (aiMode !== 'idle' || rallyTimer > 0) {
        activePlay = null
        return
      }

      if (activePlay) {
        activePlay.timer -= dt
        const { a, b } = activePlay
        const d = dist(a.u, a.v, b.u, b.v)
        if (d < 0.09 && activePlay.phase === 'approach') {
          activePlay.phase = 'emote'
          activePlay.timer = Math.min(activePlay.timer, 2.5)
          a.facingRight = b.u >= a.u
          b.facingRight = a.u >= b.u
          a.hopVel = 104
          b.hopVel = 104
          const pa = uvToScreen(a.u, a.v, xform)
          const pb = uvToScreen(b.u, b.v, xform)
          particles.spawnEmote('note', (pa.x + pb.x) * 0.5, Math.min(pa.y, pb.y) - 64, 'back')
          a.spawnElemental(particles, pa.x, pa.y - 28, 'back', 4)
          b.spawnElemental(particles, pb.x, pb.y - 28, 'back', 4)
        }
        if (activePlay.timer <= 0 || a.disabled || b.disabled || a.targetBerry || b.targetBerry || a.fireMission || b.fireMission) {
          a.buddyTarget = null
          b.buddyTarget = null
          activePlay = null
          socialCooldown = rand(11, 20)
        }
        return
      }

      socialCooldown -= dt
      if (socialCooldown <= 0 && companions.length >= 2) {
        const pairs = themeConfig.socialPairs || [
          ['pikachu', 'charmander'],
          ['pikachu', 'bulbasaur'],
          ['bulbasaur', 'charmander'],
          ['bulbasaur', 'squirtle']
        ]
        const [idA, idB] = pick(pairs)
        const a = companions.find(c => c.id === idA && !c.disabled && !c.onComposer && !c.targetBerry && !c.fireMission)
        const b = companions.find(c => c.id === idB && !c.disabled && !c.onComposer && !c.targetBerry && !c.fireMission)
        if (a && b) {
          const meetup =
            b.inWater || a.inWater
              ? { u: 0.48, v: 0.74, bU: 0.71, bV: 0.77 }
              : { u: (a.u + b.u) * 0.5 - 0.03, v: (a.v + b.v) * 0.5, bU: (a.u + b.u) * 0.5 + 0.03, bV: (a.v + b.v) * 0.5 }
          a.targetU = meetup.u
          a.targetV = meetup.v
          b.targetU = meetup.bU
          b.targetV = meetup.bV
          a.buddyTarget = b
          b.buddyTarget = a
          activePlay = { a, b, timer: 6.5, phase: 'approach' }
        } else {
          socialCooldown = rand(6, 10)
        }
      }
    }
  }
}
