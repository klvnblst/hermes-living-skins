/* ── Hermes Living Skins — Day / Sunset / Night Cycle Engine ─────────────── */

import { clamp } from './utils.js'

export const SKY_MODES = ['auto', 'theme', 'day', 'sunset', 'night']

/**
 * Compute smooth blend weights { day, sunset, night, nightness, sunsetness }
 * from either:
 *   - 'auto': real local computer time (smooth transitions at dawn & dusk!)
 *   - 'theme': follows Hermes Desktop light/dark mode
 *   - 'day' / 'sunset' / 'night': pinned manually
 */
export function computeSkyWeights(mode, isDarkTheme, nowDate = new Date()) {
  if (mode === 'day') {
    return { day: 1, sunset: 0, night: 0, nightness: 0, sunsetness: 0 }
  }
  if (mode === 'sunset') {
    return { day: 0, sunset: 1, night: 0, nightness: 0.28, sunsetness: 1 }
  }
  if (mode === 'night') {
    return { day: 0, sunset: 0, night: 1, nightness: 1, sunsetness: 0 }
  }
  if (mode === 'theme') {
    return isDarkTheme
      ? { day: 0, sunset: 0, night: 1, nightness: 1, sunsetness: 0 }
      : { day: 1, sunset: 0, night: 0, nightness: 0, sunsetness: 0 }
  }

  // 'auto': continuous real-time clock cycle
  const h = nowDate.getHours() + nowDate.getMinutes() / 60
  let day = 0
  let sunset = 0
  let night = 0

  if (h >= 5.25 && h < 6.5) {
    // Dawn: night -> sunset glow -> day
    const t = (h - 5.25) / 1.25
    night = 1 - t
    sunset = Math.sin(t * Math.PI) * 0.75
    day = Math.max(0, t - sunset * 0.35)
  } else if (h >= 6.5 && h < 16.5) {
    day = 1
  } else if (h >= 16.5 && h < 17.75) {
    // Afternoon -> Golden Hour Sunset
    const t = (h - 16.5) / 1.25
    day = 1 - t
    sunset = t
  } else if (h >= 17.75 && h < 19.0) {
    // Golden Hour Sunset
    sunset = 1
  } else if (h >= 19.0 && h < 20.25) {
    // Dusk: Sunset -> Starry Night
    const t = (h - 19.0) / 1.25
    sunset = 1 - t
    night = t
  } else {
    night = 1
  }

  const total = day + sunset + night || 1
  day /= total
  sunset /= total
  night /= total

  return {
    day: clamp(day, 0, 1),
    sunset: clamp(sunset, 0, 1),
    night: clamp(night, 0, 1),
    nightness: clamp(night + sunset * 0.24, 0, 1),
    sunsetness: clamp(sunset, 0, 1)
  }
}
