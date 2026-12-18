/* ── Hermes Living Skins — Crisp HD Pixel Particle, Lightning, Fountain & Smoke Engine ── */

import { clamp, rand } from './utils.js'

const BITMAPS = {
  heart: [
    '.11.11.',
    '1111111',
    '1111111',
    '.11111.',
    '..111..',
    '...1...'
  ],
  bolt: [
    '..111',
    '.11..',
    '11111',
    '..11.',
    '.11..',
    '1....'
  ],
  note: [
    '..111',
    '..1.1',
    '..1..',
    '111..',
    '111..'
  ],
  bang: [
    '.11.',
    '.11.',
    '.11.',
    '....',
    '.11.'
  ],
  zzz: [
    '1111',
    '..1.',
    '.1..',
    '1111'
  ],
  star: [
    '..1..',
    '.111.',
    '11111',
    '.111.',
    '..1..'
  ]
}

function drawBitmap(ctx, rows, x, y, pixelSize, fill, outline = '#171923') {
  const h = rows.length
  const w = rows[0].length
  const ox = Math.round(x - w * pixelSize * 0.5)
  const oy = Math.round(y - h * pixelSize * 0.5)

  if (outline) {
    ctx.fillStyle = outline
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (rows[r][c] !== '1') continue
        ctx.fillRect(ox + c * pixelSize - 1, oy + r * pixelSize, pixelSize + 2, pixelSize)
        ctx.fillRect(ox + c * pixelSize, oy + r * pixelSize - 1, pixelSize, pixelSize + 2)
      }
    }
  }

  ctx.fillStyle = fill
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (rows[r][c] === '1') {
        ctx.fillRect(ox + c * pixelSize, oy + r * pixelSize, pixelSize, pixelSize)
      }
    }
  }
}

export function createParticleSystem(maxCount = 260) {
  const items = []

  const push = p => {
    items.push(p)
    if (items.length > maxCount) items.shift()
  }

  return {
    items,

    clear() {
      items.length = 0
    },

    /** Luminous white/pink/gold anime pixel stars & glints for Poké Ball release/recall! */
    spawnPokeballGlitter(x, y, count = 4, layer = 'front') {
      const colors = ['#FFFFFF', '#FFD6E8', '#FFF2A6', '#C8F4FF']
      for (let i = 0; i < count; i++) {
        const ang = rand(0, Math.PI * 2)
        const spd = rand(18, 68)
        const isStar = i % 2 === 0
        push({
          kind: isStar ? 'star' : 'square',
          layer,
          x: x + rand(-10, 10),
          y: y + rand(-10, 10),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 14,
          gravity: 16,
          size: isStar ? rand(1.8, 2.5) : rand(2.5, 4.2),
          color: colors[i % colors.length],
          outline: isStar ? '#8F2952' : '#B84A7A',
          age: 0,
          life: rand(0.36, 0.72)
        })
      }
    },

    /** Golden Swift stars (Eevee) */
    spawnSwiftStars(x, y, count = 4, layer = 'back') {
      for (let i = 0; i < count; i++) {
        const ang = rand(0, Math.PI * 2)
        const spd = rand(24, 72)
        push({
          kind: i % 2 === 0 ? 'star' : 'square',
          layer,
          x: x + rand(-14, 14),
          y: y + rand(-18, 2),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          gravity: 18,
          size: i % 2 === 0 ? 2.3 : rand(3, 4.5),
          color: i % 2 === 0 ? '#FFE875' : '#FFF7C2',
          outline: '#7A4E12',
          age: 0,
          life: rand(0.55, 1.0)
        })
      }
    },

    /** Shimmering lavender-pink Transform glitter (Ditto) */
    spawnTransformGlitter(x, y, count = 5, layer = 'back') {
      const colors = ['#E89CFF', '#C47CFF', '#B8F4FF', '#FFFFFF']
      for (let i = 0; i < count; i++) {
        push({
          kind: i % 2 === 0 ? 'star' : 'square',
          layer,
          x: x + rand(-18, 18),
          y: y + rand(-18, 4),
          vx: rand(-28, 28),
          vy: rand(-48, -14),
          gravity: -4,
          sway: rand(0, Math.PI * 2),
          size: i % 2 === 0 ? 2.1 : rand(3, 4.8),
          color: colors[i % colors.length],
          outline: '#5B2378',
          age: 0,
          life: rand(0.65, 1.15)
        })
      }
    },

    /** Floating pastel-pink lullaby notes (Jigglypuff) */
    spawnMusicNotes(x, y, count = 3, layer = 'back') {
      const colors = ['#FF9ED2', '#FFB8E6', '#A6F0FF']
      for (let i = 0; i < count; i++) {
        push({
          kind: 'note',
          layer,
          x: x + rand(-16, 16),
          y: y + rand(-24, -4),
          vx: rand(-16, 20),
          vy: rand(-42, -22),
          gravity: -5,
          sway: rand(0, Math.PI * 2),
          size: rand(2.2, 2.7),
          color: colors[i % colors.length],
          outline: '#59183D',
          age: 0,
          life: rand(0.95, 1.5)
        })
      }
    },

    /** Cute spooky violet Shadow wisps (Mimikyu) */
    spawnGhostWisps(x, y, count = 4, layer = 'back') {
      const colors = ['#8F6BFF', '#5B39A8', '#D1B3FF']
      for (let i = 0; i < count; i++) {
        push({
          kind: 'smoke',
          layer,
          x: x + rand(-16, 16),
          y: y + rand(-16, 2),
          vx: rand(-18, 18),
          vy: rand(-44, -18),
          gravity: -8,
          sway: rand(0, Math.PI * 2),
          size: rand(5, 8.5),
          color: colors[i % colors.length],
          age: 0,
          life: rand(0.7, 1.25)
        })
      }
    },

    /** Electric yellow/white sparks (Pikachu) */
    spawnSparks(x, y, count = 5, layer = 'back') {
      for (let i = 0; i < count; i++) {
        const ang = rand(0, Math.PI * 2)
        const spd = rand(34, 96)
        push({
          kind: i % 2 === 0 ? 'bolt' : 'square',
          layer,
          x: x + rand(-14, 14),
          y: y + rand(-18, 2),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 22,
          gravity: 26,
          size: i % 2 === 0 ? 2.5 : rand(3, 5),
          color: i % 2 === 0 ? '#FFE248' : '#FFF9BF',
          outline: '#593A00',
          age: 0,
          life: rand(0.42, 0.85)
        })
      }
    },

    /** Crackling jagged pixel lightning arc ("início de choquinho" around Pikachu!) */
    spawnElectricArc(x, y, radius = 26, layer = 'back') {
      const segs = 4 + Math.floor(Math.random() * 3)
      const ang0 = rand(0, Math.PI * 2)
      const pts = []
      let cx = x + Math.cos(ang0) * rand(6, 14)
      let cy = y + Math.sin(ang0) * rand(4, 12)
      pts.push([cx, cy])
      for (let i = 1; i <= segs; i++) {
        const a = ang0 + rand(-0.75, 0.75)
        const step = radius / segs + rand(3, 8)
        cx += Math.cos(a) * step
        cy += Math.sin(a) * step
        pts.push([cx, cy])
      }
      push({
        kind: 'arc',
        layer,
        pts,
        color: Math.random() < 0.35 ? '#FFFFFF' : '#FFE84D',
        glow: '#FFBF00',
        age: 0,
        life: rand(0.14, 0.26)
      })
    },

    /** Floating emerald leaves (Bulbasaur) */
    spawnLeaves(x, y, count = 4, layer = 'back') {
      for (let i = 0; i < count; i++) {
        push({
          kind: 'leaf',
          layer,
          x: x + rand(-20, 20),
          y: y + rand(-24, -2),
          vx: rand(-34, 34),
          vy: rand(-52, -20),
          gravity: 34,
          sway: rand(0, Math.PI * 2),
          size: rand(4, 6.5),
          color: i % 2 === 0 ? '#69DF5B' : '#3AB04E',
          outline: '#194520',
          age: 0,
          life: rand(0.95, 1.6)
        })
      }
    },

    /** Rising glossy water bubbles (Squirtle) */
    spawnBubbles(x, y, count = 5, layer = 'back') {
      for (let i = 0; i < count; i++) {
        push({
          kind: 'bubble',
          layer,
          x: x + rand(-16, 16),
          y: y + rand(-18, 2),
          vx: rand(-24, 24),
          vy: rand(-56, -24),
          gravity: -6,
          sway: rand(0, Math.PI * 2),
          size: rand(4, 7.5),
          color: i % 2 === 0 ? '#8BE8FF' : '#E0FAFF',
          outline: '#1F638C',
          age: 0,
          life: rand(0.85, 1.5)
        })
      }
    },

    /** Squirtle parabolic Water Gun droplets + landing splash! */
    spawnWaterSplash(x, y, count = 5, onWater = true, layer = 'back') {
      for (let i = 0; i < count; i++) {
        const ang = rand(-Math.PI * 0.92, -Math.PI * 0.08)
        const spd = rand(28, 72)
        push({
          kind: i % 3 === 0 ? 'bubble' : 'droplet',
          layer,
          x: x + rand(-6, 6),
          y: y + rand(-3, 3),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 14,
          gravity: 220,
          size: rand(3, 5.5),
          color: i % 2 === 0 ? '#9AEFFF' : '#E8FDFF',
          outline: '#1D6B99',
          splashY: y + 4,
          makeRipple: onWater,
          age: 0,
          life: rand(0.32, 0.58)
        })
      }
      if (onWater && Math.random() < 0.55) {
        this.spawnRipple(x, y, rand(20, 36), 1.05, '198, 244, 255')
      }
    },

    /** Bright white sizzling steam puffs when Squirtle extinguishes fire! */
    spawnSteam(x, y, count = 3, layer = 'back') {
      for (let i = 0; i < count; i++) {
        push({
          kind: 'steam',
          layer,
          x: x + rand(-14, 14),
          y: y + rand(-8, 4),
          vx: rand(-16, 16),
          vy: rand(-52, -26),
          gravity: -10,
          sway: rand(0, Math.PI * 2),
          size: rand(6, 11),
          color: i % 2 === 0 ? '#FFFFFF' : '#E2F1FA',
          age: 0,
          life: rand(0.75, 1.35)
        })
      }
    },

    /** Warm orange-gold glowing embers (Charmander & Campfire) */
    spawnEmbers(x, y, count = 4, layer = 'back', dirX = 0) {
      for (let i = 0; i < count; i++) {
        push({
          kind: 'ember',
          layer,
          x: x + rand(-12, 12),
          y: y + rand(-14, 0),
          vx: dirX ? dirX * rand(48, 115) + rand(-14, 14) : rand(-22, 22),
          vy: dirX ? rand(-32, 10) : rand(-64, -26),
          gravity: dirX ? 20 : -14,
          sway: rand(0, Math.PI * 2),
          size: rand(3, 5.5),
          color: i % 3 === 0 ? '#FFF282' : i % 2 === 0 ? '#FF8A2B' : '#FF4726',
          outline: '#541408',
          age: 0,
          life: rand(0.45, 1.05)
        })
      }
    },

    /** Gentle pixel smoke wisps for dying/extinguished campfire */
    spawnSmoke(x, y, count = 2, layer = 'back') {
      for (let i = 0; i < count; i++) {
        push({
          kind: 'smoke',
          layer,
          x: x + rand(-8, 8),
          y: y + rand(-6, 0),
          vx: rand(-10, 14),
          vy: rand(-34, -18),
          gravity: -4,
          sway: rand(0, Math.PI * 2),
          size: rand(5, 9),
          color: i % 2 === 0 ? '#CBD5E1' : '#94A3B8',
          age: 0,
          life: rand(1.1, 1.9)
        })
      }
    },

    /** Pixel emote bubble: 'heart' | 'zzz' | 'bang' | 'note' | 'star' | 'bolt' */
    spawnEmote(kind, x, y, layer = 'back') {
      const palette = {
        heart: { fill: '#FF5C8A', outline: '#4A1024', vy: -24, life: 1.4,  size: 2.5 },
        zzz:   { fill: '#C9E4FF', outline: '#1E2C4A', vy: -16, life: 1.9,  size: 2.4 },
        bang:  { fill: '#FFDF4A', outline: '#4A1908', vy: -20, life: 1.1,  size: 2.8 },
        note:  { fill: '#7CF29C', outline: '#144028', vy: -26, life: 1.3,  size: 2.5 },
        star:  { fill: '#FFE66D', outline: '#4D3300', vy: -28, life: 1.0,  size: 2.4 },
        bolt:  { fill: '#FFE14D', outline: '#4A3100', vy: -26, life: 0.95, size: 2.4 }
      }
      const cfg = palette[kind] || palette.star
      push({
        kind,
        layer,
        x: x + rand(-6, 6),
        y,
        vx: kind === 'zzz' ? rand(7, 13) : rand(-8, 8),
        vy: cfg.vy,
        gravity: 0,
        sway: rand(0, Math.PI * 2),
        size: cfg.size,
        color: cfg.fill,
        outline: cfg.outline,
        age: 0,
        life: cfg.life
      })
    },

    /** Concentric pond water ripple */
    spawnRipple(x, y, maxR = 38, life = 1.45, color = '185, 238, 255') {
      push({
        kind: 'ripple',
        layer: 'back',
        x,
        y,
        r: 4,
        maxR,
        color,
        age: 0,
        life
      })
    },

    /** Celebratory multi-color pixel confetti burst */
    spawnConfetti(x, y, count = 12, layer = 'back') {
      const colors = ['#FFE14D', '#69D45B', '#67C8FF', '#FF7247', '#FF6BA8']
      for (let i = 0; i < count; i++) {
        const ang = rand(-Math.PI * 0.92, -Math.PI * 0.08)
        const spd = rand(45, 118)
        push({
          kind: i % 4 === 0 ? 'star' : 'square',
          layer,
          x: x + rand(-10, 10),
          y: y - 12,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          gravity: 145,
          size: i % 4 === 0 ? 2.2 : rand(3, 5),
          color: colors[i % colors.length],
          outline: '#1B1F2A',
          age: 0,
          life: rand(0.8, 1.4)
        })
      }
    },

    step(dt) {
      for (let i = items.length - 1; i >= 0; i--) {
        const p = items[i]
        p.age += dt
        if (p.age >= p.life) {
          items.splice(i, 1)
          continue
        }
        if (p.kind === 'arc') continue
        if (p.kind === 'ripple') {
          const t = p.age / p.life
          p.r = 4 + (p.maxR - 4) * (1 - Math.pow(1 - t, 2))
          continue
        }
        p.vy += (p.gravity || 0) * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        if (p.sway !== undefined) {
          p.sway += dt * 4.2
          p.x += Math.sin(p.sway) * 14 * dt
        }
        // Splash water droplets create pond ripples only when landing on water
        if (p.kind === 'droplet' && p.splashY !== undefined && p.y >= p.splashY && p.vy > 0) {
          const sx = p.x
          const sy = p.splashY
          const ripple = p.makeRipple !== false
          items.splice(i, 1)
          if (ripple && Math.random() < 0.35) {
            this.spawnRipple(sx, sy, rand(14, 24), 0.85, '200, 244, 255')
          }
        }
      }
    },

    paint(ctx, layer = 'back', pass = 'all') {
      ctx.save()
      ctx.imageSmoothingEnabled = false
      for (const p of items) {
        if (p.layer !== layer) continue
        if (pass === 'ripples' && p.kind !== 'ripple') continue
        if (pass === 'above' && p.kind === 'ripple') continue
        const t = clamp(p.age / p.life, 0, 1)
        const fade = p.kind === 'arc' ? 1 - t : t < 0.14 ? t / 0.14 : 1 - Math.pow((t - 0.14) / 0.86, 1.7)
        if (fade <= 0.01) continue

        ctx.globalAlpha = fade

        if (p.kind === 'arc') {
          ctx.save()
          ctx.lineCap = 'square'
          ctx.lineJoin = 'miter'
          // Outer golden glow stroke
          ctx.strokeStyle = p.glow
          ctx.lineWidth = 4.5
          ctx.globalAlpha = fade * 0.48
          ctx.beginPath()
          p.pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(Math.round(px), Math.round(py)) : ctx.lineTo(Math.round(px), Math.round(py))))
          ctx.stroke()
          // Crisp bright lightning core
          ctx.strokeStyle = p.color
          ctx.lineWidth = 2.2
          ctx.globalAlpha = fade
          ctx.stroke()
          ctx.restore()
          continue
        }

        if (p.kind === 'ripple') {
          ctx.strokeStyle = `rgba(${p.color}, ${(fade * 0.58).toFixed(3)})`
          ctx.lineWidth = 1.8
          ctx.beginPath()
          ctx.ellipse(Math.round(p.x), Math.round(p.y), p.r, p.r * 0.36, 0, 0, Math.PI * 2)
          ctx.stroke()
          continue
        }

        if (BITMAPS[p.kind]) {
          drawBitmap(ctx, BITMAPS[p.kind], p.x, p.y, Math.max(1, Math.round(p.size)), p.color, p.outline)
          continue
        }

        const rx = Math.round(p.x)
        const ry = Math.round(p.y)
        const sz = Math.max(2, Math.round(p.size))

        if (p.kind === 'smoke' || p.kind === 'steam') {
          ctx.globalAlpha = fade * (p.kind === 'steam' ? 0.72 : 0.52)
          const grow = Math.round(sz * (1 + t * 1.05))
          ctx.fillStyle = p.color
          ctx.fillRect(rx - Math.round(grow * 0.5), ry - Math.round(grow * 0.5), grow, grow)
          if (p.kind === 'steam') {
            ctx.fillRect(rx - Math.round(grow * 0.35), ry - Math.round(grow * 0.65), Math.round(grow * 0.7), Math.round(grow * 1.3))
          }
          continue
        }

        if (p.kind === 'bubble' || p.kind === 'droplet') {
          ctx.fillStyle = p.outline
          ctx.fillRect(rx - Math.round(sz * 0.5) - 1, ry - Math.round(sz * 0.5) - 1, sz + 2, sz + 2)
          ctx.fillStyle = p.color
          ctx.fillRect(rx - Math.round(sz * 0.5), ry - Math.round(sz * 0.5), sz, sz)
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(rx - Math.round(sz * 0.5) + 1, ry - Math.round(sz * 0.5) + 1, Math.max(1, Math.floor(sz * 0.36)), Math.max(1, Math.floor(sz * 0.36)))
          continue
        }

        if (p.kind === 'leaf') {
          ctx.fillStyle = p.outline
          ctx.fillRect(rx - 1, ry - 1, sz + 3, sz + 1)
          ctx.fillStyle = p.color
          ctx.fillRect(rx, ry, sz + 1, Math.max(2, sz - 1))
          continue
        }

        if (p.outline) {
          ctx.fillStyle = p.outline
          ctx.fillRect(rx - 1, ry - 1, sz + 2, sz + 2)
        }
        ctx.fillStyle = p.color
        ctx.fillRect(rx, ry, sz, sz)
      }
      ctx.restore()
    }
  }
}
