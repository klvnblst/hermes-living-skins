/* ── Hermes Living Skins — Crisp 16-bit SpriteSheet Animation Renderer ───── */

/**
 * Standard 16-frame 4x4 character row layout (0..15):
 *   0..3   walk cycle (facing right)
 *   4..5   idle breathing
 *   6      rest / sit / sunbathe / swim
 *   7      sleep curled up
 *   8..9   celebrate jump
 *   10..11 startled / error / hide-in-shell
 *   12..13 signature elemental move (tool / special)
 *   14..15 focused / eager working pose
 */
export const DEFAULT_CLIPS = {
  walk:      { frames: [0, 1, 2, 3], fps: 7.5, loop: true },
  run:       { frames: [0, 1, 2, 3], fps: 11.5, loop: true },
  idle:      { frames: [4, 5],       fps: 2.2, loop: true },
  rest:      { frames: [6],          fps: 1.0, loop: true },
  swim:      { frames: [6, 4],       fps: 2.8, loop: true },
  sleep:     { frames: [7],          fps: 1.0, loop: true },
  celebrate: { frames: [8, 9],       fps: 5.5, loop: true },
  error:     { frames: [10, 11],     fps: 5.0, loop: true },
  tool:      { frames: [12, 13],     fps: 5.5, loop: true },
  think:     { frames: [14, 15],     fps: 3.0, loop: true },
  work:      { frames: [14, 15],     fps: 5.0, loop: true }
}

export function resolveFrameIndex(clipDef, animTime) {
  const frames = clipDef?.frames ?? [4]
  if (frames.length <= 1) return frames[0] ?? 0
  const fps = clipDef.fps ?? 4
  const idx = Math.floor(animTime * fps)
  return clipDef.loop !== false ? frames[idx % frames.length] : frames[Math.min(frames.length - 1, idx)]
}

/**
 * Draw one sprite cell from the unified atlas with crisp pixel rendering
 * (nearest-neighbor), bottom-center foot anchor, optional horizontal flip,
 * squash/stretch, jump height offset, and optional waterline clip for swimmers.
 */
export function drawAtlasSprite(ctx, atlasImg, cellSize, col, row, x, y, opts = {}) {
  if (!atlasImg || !atlasImg.width) return

  const {
    scale = 1,
    flipX = false,
    alpha = 1,
    hopY = 0,
    squashX = 1,
    squashY = 1,
    waterClipRatio = 0, // 0..0.45: clips bottom of sprite for swimming immersion
    rotation = 0,
    anchor = 'bottom' // 'bottom' | 'center'
  } = opts

  const drawSize = Math.round(cellSize * scale)
  const sx = col * cellSize
  const sy = row * cellSize
  const clipPx = waterClipRatio > 0 ? Math.round(cellSize * waterClipRatio) : 0
  const sh = Math.max(1, cellSize - clipPx)
  const dh = Math.round(sh * scale)

  ctx.save()
  ctx.imageSmoothingEnabled = false
  if (alpha < 1) ctx.globalAlpha *= alpha

  const px = Math.round(x)
  const py = Math.round(y - hopY)
  ctx.translate(px, py)
  if (rotation) ctx.rotate(rotation)
  ctx.scale((flipX ? -1 : 1) * squashX, squashY)

  if (anchor === 'center') {
    ctx.drawImage(atlasImg, sx, sy, cellSize, sh, -Math.round(drawSize * 0.5), -Math.round(dh * 0.5), drawSize, dh)
  } else {
    ctx.drawImage(atlasImg, sx, sy, cellSize, sh, -Math.round(drawSize * 0.5), -dh, drawSize, dh)
  }

  ctx.restore()
}
