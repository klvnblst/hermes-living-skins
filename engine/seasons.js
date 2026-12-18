/* ── Hermes Living Skins — Real 4-Season Resolver (Spring / Summer / Autumn / Winter) ─── */

export const SEASON_MODES = ['auto', 'spring', 'summer', 'autumn', 'winter']

export function resolveSeason(mode, date = new Date()) {
  if (mode === 'spring' || mode === 'summer' || mode === 'autumn' || mode === 'winter') {
    return mode
  }
  // Meteorological season from real computer clock
  const m = date.getMonth() + 1 // 1..12
  if (m >= 3 && m <= 5) return 'spring'
  if (m >= 6 && m <= 8) return 'summer'
  if (m >= 9 && m <= 11) return 'autumn'
  return 'winter'
}
