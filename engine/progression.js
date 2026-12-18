/* ── Hermes Living Skins — Real-XP RPG Gamification, Starter Choice & Kanto Badges ─── */

// 3-Day Real-Work RPG Curve:
// ~2,800 - 3,500 XP/day from normal Hermes usage (tasks + tools + real token deltas + care)
// Lv.1 (0)      -> Chosen Starter (Pikachu / Bulbasaur / Squirtle / Charmander)
// Lv.2 (350)    -> 2nd Kanto Starter (~1-2h of work)
// Lv.3 (900)    -> 3rd Kanto Starter (~mid Day 1)
// Lv.4 (1750)   -> 4th Kanto Starter (~end of Day 1 -> full Kanto quartet!)
// Lv.5 (2900)   -> Eevee (~Day 2 morning)
// Lv.6 (4300)   -> Ditto (~Day 2 afternoon)
// Lv.7 (6000)   -> Jigglypuff (~Day 3 morning)
// Lv.8 (8000)   -> Mimikyu (~Day 3 afternoon)
// Lv.9 (10500)  -> Snorlax (~end of Day 3 — the ultimate sleepy boss!)
export const TRAINER_LEVEL_XP = [0, 350, 900, 1750, 2900, 4300, 6000, 8000, 10500, 13500, 17000]

export const STARTER_SLOT_TIERS = [
  { level: 2, xp: 350 },
  { level: 3, xp: 900 },
  { level: 4, xp: 1750 }
]

export const BADGE_DEFS = [
  {
    id: 'boulder',
    icon: '🪨',
    check: s => s.tasksCompleted >= 10
  },
  {
    id: 'cascade',
    icon: '💧',
    check: s => s.toolsCompleted >= 25 || s.rescuesWitnessed >= 1
  },
  {
    id: 'thunder',
    icon: '⚡',
    check: s => s.tokensTracked >= 50000
  },
  {
    id: 'rainbow',
    icon: '🌈',
    check: (_s, unlockedCount) => unlockedCount >= 5
  },
  {
    id: 'soul',
    icon: '❤️',
    check: s => s.petsGiven + s.berriesTossed >= 10
  },
  {
    id: 'master',
    icon: '👑',
    check: (_s, unlockedCount, totalCount) => totalCount > 0 && unlockedCount >= totalCount
  }
]

export function computeTrainerLevel(xp) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0))
  for (let i = TRAINER_LEVEL_XP.length - 1; i >= 0; i--) {
    if (safeXp >= TRAINER_LEVEL_XP[i]) {
      const baseLevel = i + 1
      if (i === TRAINER_LEVEL_XP.length - 1) {
        const extra = Math.floor((safeXp - TRAINER_LEVEL_XP[i]) / 4000)
        const level = baseLevel + extra
        const curFloor = TRAINER_LEVEL_XP[i] + extra * 4000
        const nextFloor = curFloor + 4000
        return { level, xp: safeXp, curFloor, nextFloor, progress: (safeXp - curFloor) / 4000 }
      }
      const curFloor = TRAINER_LEVEL_XP[i]
      const nextFloor = TRAINER_LEVEL_XP[i + 1]
      return {
        level: baseLevel,
        xp: safeXp,
        curFloor,
        nextFloor,
        progress: (safeXp - curFloor) / Math.max(1, nextFloor - curFloor)
      }
    }
  }
  return { level: 1, xp: 0, curFloor: 0, nextFloor: TRAINER_LEVEL_XP[1], progress: 0 }
}

export function computeCompanionLevel(xp) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0))
  return Math.min(99, 1 + Math.floor(Math.sqrt(safeXp / 45)))
}

export function formatCompactNumber(n) {
  const val = Math.max(0, Math.floor(Number(n) || 0))
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (val >= 10_000) return `${(val / 1000).toFixed(1).replace(/\.0$/, '')}K`
  return String(val)
}

/**
 * Manages persisted real-work RPG progression, Starter selection, 3-day XP curve,
 * dynamic unlock order, Kanto badges, Sandbox Free Mode, and team limit (4 | 6 | 0=∞).
 */
export function createProgressionManager({
  storage,
  companionDefs,
  getActiveCompanionIds,
  onUnlock,
  onChange
}) {
  const defs = Array.isArray(companionDefs) ? companionDefs : []
  const starterPoolDefs = defs.filter(d => d.starterCandidate || (d.unlockXp || 0) <= 0)
  const starterPoolIds = starterPoolDefs.map(d => d.id)
  const defaultStarterId = starterPoolIds[0] || defs[0]?.id || 'pikachu'

  const saved = storage?.get?.('progression', null)
  const isLegacyV1 = saved && typeof saved === 'object' && Number(saved.version || 1) < 2

  const initialXp = Math.max(0, Number(saved?.xp) || 0)
  const initialSandbox = Boolean(saved?.sandboxUnlockAll)
  let initialStarter = typeof saved?.starterId === 'string' && starterPoolIds.includes(saved.starterId)
    ? saved.starterId
    : null
  // Existing users who already had real XP in v3.0 keep progressing smoothly without getting blocked
  if (isLegacyV1 && !initialStarter && (initialXp > 0 || initialSandbox)) {
    initialStarter = defaultStarterId
  }

  const state = {
    version: 2,
    starterId: initialStarter,
    xp: initialXp,
    tasksCompleted: Math.max(0, Number(saved?.tasksCompleted) || 0),
    toolsCompleted: Math.max(0, Number(saved?.toolsCompleted) || 0),
    subagentsCompleted: Math.max(0, Number(saved?.subagentsCompleted) || 0),
    tokensTracked: Math.max(0, Number(saved?.tokensTracked) || 0),
    berriesTossed: Math.max(0, Number(saved?.berriesTossed) || 0),
    petsGiven: Math.max(0, Number(saved?.petsGiven) || 0),
    campfiresLit: Math.max(0, Number(saved?.campfiresLit) || 0),
    rescuesWitnessed: Math.max(0, Number(saved?.rescuesWitnessed) || 0),
    teamLimit: [4, 6, 0].includes(Number(saved?.teamLimit)) ? Number(saved.teamLimit) : 4,
    sandboxUnlockAll: initialSandbox,
    companionXp: saved?.companionXp && typeof saved.companionXp === 'object' ? { ...saved.companionXp } : {},
    unlockedIds: Array.isArray(saved?.unlockedIds) && !isLegacyV1
      ? [...new Set(saved.unlockedIds)]
      : initialStarter
        ? [initialStarter]
        : [],
    badges: Array.isArray(saved?.badges) ? [...new Set(saved.badges)] : []
  }

  // Per-session token watermark so switching chats NEVER double-counts tokens!
  const sessionTokenWatermark = new Map()
  let tokenRemainder = 0
  let lastCareXpAt = 0
  let saveTimer = 0

  const persistNow = () => {
    saveTimer = 0
    try {
      storage?.set?.('progression', state)
    } catch {
      // ignore storage write errors
    }
  }

  const schedulePersist = () => {
    if (saveTimer) return
    saveTimer = setTimeout(persistNow, 350)
  }

  const emitChange = () => {
    if (typeof onChange === 'function') onChange(getSnapshot())
  }

  /**
   * Computes the exact unlock requirement (level + XP) for any Pokémon given the chosen starter.
   * The chosen starter unlocks at Lv.1 (0 XP); the other 3 starters take Lv.2/3/4 (350/900/1750 XP);
   * Eevee..Snorlax take Lv.5..9 (2900..10500 XP).
   */
  const getUnlockRequirement = id => {
    const def = defs.find(d => d.id === id)
    if (!def) return { level: 1, xp: 0 }

    const isStarterPool = starterPoolIds.includes(id)
    if (isStarterPool) {
      const chosen = state.starterId || defaultStarterId
      if (state.starterId && id === chosen) {
        return { level: 1, xp: 0 }
      }
      const others = starterPoolIds.filter(sid => sid !== chosen)
      const slotIdx = others.indexOf(id)
      if (!state.starterId && id === chosen) {
        return { level: 1, xp: 0 }
      }
      const tier = STARTER_SLOT_TIERS[Math.max(0, Math.min(STARTER_SLOT_TIERS.length - 1, slotIdx))]
      return { level: tier.level, xp: tier.xp }
    }

    return {
      level: Number(def.unlockLevel) || 5,
      xp: Number(def.unlockXp) || 2900
    }
  }

  const isUnlocked = id => {
    if (state.sandboxUnlockAll) return true
    if (state.starterId && id === state.starterId) return true
    return state.unlockedIds.includes(id)
  }

  const getUnlockedIds = () => defs.filter(d => isUnlocked(d.id)).map(d => d.id)

  const evaluateUnlocks = (prevLevel, silent = false) => {
    const curLvl = computeTrainerLevel(state.xp).level
    const newlyUnlockedPokemon = []

    // 1. Unlock Pokémon whose RPG XP milestone has been reached (only after starter is chosen!)
    if (state.starterId) {
      if (!state.unlockedIds.includes(state.starterId)) {
        state.unlockedIds.push(state.starterId)
      }
      for (const def of defs) {
        if (state.unlockedIds.includes(def.id)) continue
        const req = getUnlockRequirement(def.id)
        if (state.xp >= req.xp) {
          state.unlockedIds.push(def.id)
          newlyUnlockedPokemon.push({ def, req })
        }
      }
    }

    // Sort announcements by unlock XP so multiple unlocks feel orderly
    newlyUnlockedPokemon.sort((a, b) => a.req.xp - b.req.xp)
    if (!silent && typeof onUnlock === 'function') {
      for (const item of newlyUnlockedPokemon) {
        onUnlock({ kind: 'pokemon', def: item.def })
      }
    }

    // 2. Check Kanto Badges
    const unlockedCount = getUnlockedIds().length
    for (const badge of BADGE_DEFS) {
      if (state.badges.includes(badge.id)) continue
      if (badge.check(state, unlockedCount, defs.length)) {
        state.badges.push(badge.id)
        if (!silent && typeof onUnlock === 'function') {
          onUnlock({ kind: 'badge', badge })
        }
      }
    }

    // 3. Level-up celebration (only if no Pokémon unlock already announced this level)
    if (!silent && curLvl > prevLevel && newlyUnlockedPokemon.length === 0) {
      if (typeof onUnlock === 'function') {
        onUnlock({ kind: 'level', level: curLvl })
      }
    }
  }

  const awardXp = (amount, _reason = 'activity', silent = false) => {
    const pts = Math.max(0, Math.floor(Number(amount) || 0))
    if (pts <= 0) return 0
    // If user receives XP before picking a starter, quietly anchor default starter so XP isn't lost
    if (!state.starterId && !state.sandboxUnlockAll) {
      state.starterId = defaultStarterId
      if (!state.unlockedIds.includes(state.starterId)) state.unlockedIds.push(state.starterId)
    }
    const prevLevel = computeTrainerLevel(state.xp).level
    state.xp += pts

    // Distribute XP to currently active team Pokémon!
    const activeIds = typeof getActiveCompanionIds === 'function' ? getActiveCompanionIds() : [state.starterId || defaultStarterId]
    for (const id of activeIds) {
      state.companionXp[id] = (state.companionXp[id] || 0) + pts
    }

    evaluateUnlocks(prevLevel, silent)
    schedulePersist()
    emitChange()
    return pts
  }

  // Ensure initial unlock consistency for loaded state
  evaluateUnlocks(computeTrainerLevel(state.xp).level, true)

  const getSnapshot = () => {
    const lvl = computeTrainerLevel(state.xp)
    const unlocked = getUnlockedIds()
    const nextLockedEntry = defs
      .filter(d => !isUnlocked(d.id))
      .map(d => ({ def: d, req: getUnlockRequirement(d.id) }))
      .sort((a, b) => a.req.xp - b.req.xp)[0] || null

    return {
      ...state,
      level: lvl.level,
      levelProgress: lvl.progress,
      levelFloor: lvl.curFloor,
      nextLevelXp: lvl.nextFloor,
      unlockedIds: unlocked,
      nextLocked: nextLockedEntry
        ? { ...nextLockedEntry.def, unlockLevel: nextLockedEntry.req.level, unlockXp: nextLockedEntry.req.xp }
        : null,
      totalPokemon: defs.length
    }
  }

  return {
    getSnapshot,
    isUnlocked,
    getUnlockedIds,
    getUnlockRequirement,
    getStarterPoolIds: () => [...starterPoolIds],
    getStarterId: () => state.starterId,
    hasChosenStarter: () => Boolean(state.starterId) || state.sandboxUnlockAll,
    getTeamLimit: () => state.teamLimit,
    isSandboxUnlockAll: () => state.sandboxUnlockAll,
    getCompanionLevel: id => computeCompanionLevel(state.companionXp[id] || 0),
    getCompanionXp: id => state.companionXp[id] || 0,

    chooseStarter(id, silent = false) {
      const validId = starterPoolIds.includes(id) ? id : defaultStarterId
      state.starterId = validId
      state.unlockedIds = [validId]
      evaluateUnlocks(computeTrainerLevel(state.xp).level, true)
      persistNow()
      emitChange()
      const def = defs.find(d => d.id === validId)
      if (!silent && def && typeof onUnlock === 'function') {
        onUnlock({ kind: 'starter', def })
      }
      return validId
    },

    setTeamLimit(limit) {
      const valid = [4, 6, 0].includes(Number(limit)) ? Number(limit) : 4
      state.teamLimit = valid
      persistNow()
      emitChange()
      return valid
    },

    setSandboxUnlockAll(on) {
      state.sandboxUnlockAll = Boolean(on)
      if (state.sandboxUnlockAll && !state.starterId) {
        state.starterId = defaultStarterId
        if (!state.unlockedIds.includes(defaultStarterId)) state.unlockedIds.push(defaultStarterId)
      }
      evaluateUnlocks(computeTrainerLevel(state.xp).level, true)
      persistNow()
      emitChange()
      return state.sandboxUnlockAll
    },

    resetProgress() {
      state.starterId = null
      state.xp = 0
      state.tasksCompleted = 0
      state.toolsCompleted = 0
      state.subagentsCompleted = 0
      state.tokensTracked = 0
      state.berriesTossed = 0
      state.petsGiven = 0
      state.campfiresLit = 0
      state.rescuesWitnessed = 0
      state.sandboxUnlockAll = false
      state.companionXp = {}
      state.unlockedIds = []
      state.badges = []
      tokenRemainder = 0
      sessionTokenWatermark.clear()
      persistNow()
      emitChange()
    },

    grantBonusXp(amount) {
      return awardXp(amount, 'bonus', false)
    },

    // Real Hermes SDK work signals -> RPG XP (tuned for ~3 days of real work to unlock Snorlax!)
    recordTaskCompleted() {
      state.tasksCompleted += 1
      awardXp(35, 'task')
    },

    recordToolCompleted() {
      state.toolsCompleted += 1
      awardXp(10, 'tool')
    },

    recordSubagentCompleted() {
      state.subagentsCompleted += 1
      awardXp(25, 'subagent')
    },

    /** Tracks ONLY positive token deltas within a session (never double-counts chat switches!) */
    resetUsageBaseline() { sessionTokenWatermark.clear() },
    recordUsageSnapshot(sessionId, usage) {
      if (!usage || typeof usage !== 'object') return
      const key = String(sessionId || 'default')
      const total = Math.max(
        0,
        Number(usage.total_tokens) ||
          (Number(usage.input_tokens) || 0) + (Number(usage.output_tokens) || 0) ||
          Number(usage.context_used) ||
          0
      )
      if (!total) return
      if (!sessionTokenWatermark.has(key)) {
        sessionTokenWatermark.set(key, total)
        return
      }
      const prev = sessionTokenWatermark.get(key)
      if (total <= prev) {
        if (total < prev) sessionTokenWatermark.set(key, total)
        return
      }
      const delta = Math.min(total - prev, 25000)
      sessionTokenWatermark.set(key, total)
      state.tokensTracked += delta
      tokenRemainder += delta
      const xpEarned = Math.floor(tokenRemainder / 400)
      if (xpEarned > 0) {
        tokenRemainder -= xpEarned * 400
        awardXp(xpEarned, 'tokens')
      } else {
        schedulePersist()
        emitChange()
      }
    },

    // Cozy care & interaction XP (lightly throttled so it stays fun & balanced)
    recordCareInteraction(kind) {
      const now = performance.now()
      if (kind === 'berry') state.berriesTossed += 1
      else if (kind === 'pet') state.petsGiven += 1
      else if (kind === 'campfire') state.campfiresLit += 1
      else if (kind === 'rescue') state.rescuesWitnessed += 1

      if (kind === 'rescue') {
        awardXp(25, 'rescue')
        return
      }
      if (now - lastCareXpAt < 3000) {
        schedulePersist()
        emitChange()
        return
      }
      lastCareXpAt = now
      const pts = kind === 'campfire' ? 10 : kind === 'berry' ? 6 : 4
      awardXp(pts, kind)
    },

    dispose() {
      if (saveTimer) {
        clearTimeout(saveTimer)
        persistNow()
      }
    }
  }
}
