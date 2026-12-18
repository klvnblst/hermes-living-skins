/* ── Hermes Living Skins — Shared Math & Pixel Helpers ───────────────────── */

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const rand = (lo, hi) => lo + Math.random() * (hi - lo)
export const pick = arr => arr[Math.floor(Math.random() * arr.length)]
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay)
export const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3)

export function mulberry32(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Convert a normalized 16:9 cover-fitted scenery coordinate (u, v in 0..1)
 *  into viewport screen pixels matching CSS object-fit: cover + parallax. */
export function coverTransform(viewW, viewH, imgW, imgH, parallaxX = 0, parallaxY = 0) {
  const bleed = 22
  const targetW = viewW + bleed * 2
  const targetH = viewH + bleed * 2
  const scale = Math.max(targetW / imgW, targetH / imgH)
  const drawW = imgW * scale
  const drawH = imgH * scale
  // Anchor slightly lower (0.62) on narrow/tall screens so meadow & pond stay visible!
  const drawX = (viewW - drawW) * 0.5 + parallaxX
  const drawY = (viewH - drawH) * 0.62 + parallaxY
  return { drawX, drawY, drawW, drawH, scale }
}

export function uvToScreen(u, v, xform) {
  return {
    x: xform.drawX + u * xform.drawW,
    y: xform.drawY + v * xform.drawH
  }
}

export function screenToUv(x, y, xform) {
  return {
    u: (x - xform.drawX) / Math.max(1, xform.drawW),
    v: (y - xform.drawY) / Math.max(1, xform.drawH)
  }
}

/** Point-in-polygon hit test in normalized (u, v) scenery space. */
export function pointInPoly(u, v, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    const intersect = yi > v !== yj > v && u < ((xj - xi) * (v - yi)) / (yj - yi + 1e-9) + xi
    if (intersect) inside = !inside
  }
  return inside
}

/** Pick a random (u, v) point inside a polygon zone, keeping inside visible screen bounds. */
export function randomPointInZone(poly, xform, viewW, viewH, margin = 38) {
  let minU = 1
  let maxU = 0
  let minV = 1
  let maxV = 0
  for (const [u, v] of poly) {
    if (u < minU) minU = u
    if (u > maxU) maxU = u
    if (v < minV) minV = v
    if (v > maxV) maxV = v
  }
  for (let tries = 0; tries < 28; tries++) {
    const u = rand(minU, maxU)
    const v = rand(minV, maxV)
    if (!pointInPoly(u, v, poly)) continue
    const p = uvToScreen(u, v, xform)
    if (p.x >= margin && p.x <= viewW - margin && p.y >= margin && p.y <= viewH - 18) {
      return { u, v }
    }
  }
  // Fallback: centroid clamped to visible viewport
  let cu = 0
  let cv = 0
  for (const [u, v] of poly) {
    cu += u
    cv += v
  }
  cu /= poly.length
  cv /= poly.length
  const sp = uvToScreen(cu, cv, xform)
  const clampedX = clamp(sp.x, margin, Math.max(margin + 1, viewW - margin))
  const clampedY = clamp(sp.y, margin, Math.max(margin + 1, viewH - 22))
  return screenToUv(clampedX, clampedY, xform)
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src || typeof Image === 'undefined') {
      resolve(null)
      return
    }
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}
