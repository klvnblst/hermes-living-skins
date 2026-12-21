/* ── Nous Biscuit Camp — Real Hermes Desktop SDK Activity Bridge ────────── */

function classifyToolName(raw) {
  const name = String(raw || '').toLowerCase()
  if (!name) return 'general'
  if (/browser|web|fetch|http|url|search_web|scrape|playwright|chrome/.test(name)) return 'web'
  if (/read|file|grep|glob|search|find|memory|skill|doc|note|list/.test(name)) return 'search'
  if (/exec|shell|term|bash|cmd|powershell|python|node|code|edit|write|patch|git/.test(name)) return 'code'
  return 'general'
}

export function createHermesActivityBridge({ host, ctx, onChange, onProgressEvent }) {
  const unsubs = []
  const emitProgress = (kind, payload) => {
    if (typeof onProgressEvent === 'function') {
      try { onProgressEvent(kind, payload) } catch {}
    }
  }

  const snapshot = {
    mode: 'idle',
    busy: false,
    awaiting: false,
    hasConversation: false,
    activeTools: 0,
    activeToolKind: 'general',
    activeSubagents: 0,
    pendingApproval: false,
    gateway: 'open',
    usagePercent: 0,
    totalTokens: 0,
    lastDeltaAt: -99999,
    lastThinkingAt: -99999,
    lastTypingAt: -99999,
    lastUserActivityAt: performance.now(),
    pulseKind: null,
    pulseUntil: 0,
    simulatedMode: null
  }

  let prevBusy = false

  const computeMode = now => {
    if (snapshot.simulatedMode) return snapshot.simulatedMode
    if (snapshot.pendingApproval) return 'approval'
    if (snapshot.pulseKind && now < snapshot.pulseUntil) {
      if (snapshot.pulseKind === 'error') return 'error'
      if (snapshot.pulseKind === 'affection') return 'affection'
      if (snapshot.pulseKind === 'celebrate' && !snapshot.busy) return 'celebrate'
    }
    if (snapshot.activeSubagents > 0) return 'subagent'
    if (snapshot.activeTools > 0) return 'tool'
    if (snapshot.busy) {
      if (snapshot.lastDeltaAt > 0 && now - snapshot.lastDeltaAt < 1800) return 'responding'
      if (snapshot.awaiting || (snapshot.lastThinkingAt > 0 && now - snapshot.lastThinkingAt < 2200)) return 'thinking'
      return 'working'
    }
    if (snapshot.pulseKind === 'sent' && now < snapshot.pulseUntil) return 'sent'
    if (snapshot.lastTypingAt > 0 && now - snapshot.lastTypingAt < 1600) return 'typing'
    if (now - snapshot.lastUserActivityAt > 90000) return 'sleep'
    return 'idle'
  }

  const emitChange = () => {
    const prev = snapshot.mode
    snapshot.mode = computeMode(performance.now())
    if (onChange) onChange(snapshot, prev !== snapshot.mode)
  }

  const triggerPulse = (kind, durationMs) => {
    snapshot.pulseKind = kind
    snapshot.pulseUntil = performance.now() + durationMs
    emitChange()
  }

  const matchesFocusedSession = event => {
    const state = host?.state
    const sid = state?.focusedSessionId?.get?.()
    const profile = state?.focusedSessionProfile?.get?.()
    const connection = state?.focusedSessionOwner?.get?.()?.connectionId ?? state?.connectionId?.get?.()
    if (event?.profile && profile && event.profile !== profile) return false
    if (event?.connectionId && connection && event.connectionId !== connection) return false
    return Boolean(sid && event?.session_id === sid)
  }

  const watchAtom = (atomObj, handler) => {
    if (!atomObj || typeof atomObj.get !== 'function') return
    try {
      if (typeof atomObj.subscribe === 'function') {
        const off = atomObj.subscribe(handler)
        if (typeof off === 'function') unsubs.push(off)
      } else {
        handler(atomObj.get())
      }
    } catch {}
  }

  watchAtom(host?.state?.busy, val => {
    const nextBusy = Boolean(val)
    const wasBusy = prevBusy
    prevBusy = nextBusy
    snapshot.busy = nextBusy
    if (nextBusy) snapshot.hasConversation = true
    if (!nextBusy) {
      snapshot.activeTools = 0
      snapshot.activeSubagents = 0
      if (wasBusy) {
        snapshot.lastUserActivityAt = performance.now()
        if (snapshot.pulseKind !== 'error' || performance.now() > snapshot.pulseUntil) {
          triggerPulse('celebrate', 4200)
          return
        }
      }
    } else {
      snapshot.lastUserActivityAt = performance.now()
    }
    emitChange()
  })

  watchAtom(host?.state?.awaitingResponse, val => {
    snapshot.awaiting = Boolean(val)
    if (snapshot.awaiting) {
      snapshot.hasConversation = true
      snapshot.lastThinkingAt = performance.now()
    }
    emitChange()
  })

  watchAtom(host?.state?.gateway, val => {
    snapshot.gateway = String(val || 'open')
    emitChange()
  })

  watchAtom(host?.state?.focusedUsage, usage => {
    const pct = Number(usage?.context_percent || 0)
    const total = Number(usage?.total_tokens || usage?.input_tokens || usage?.output_tokens || 0)
    snapshot.usagePercent = pct
    snapshot.totalTokens = total
    snapshot.hasConversation = total > 0 || pct > 0 || snapshot.busy || snapshot.awaiting
    emitChange()
  })

  watchAtom(host?.state?.focusedSessionId, () => {
    snapshot.activeTools = 0
    snapshot.activeSubagents = 0
    snapshot.pendingApproval = false
    snapshot.pulseKind = null
    snapshot.lastDeltaAt = -99999
    snapshot.lastThinkingAt = -99999
    snapshot.busy = prevBusy = Boolean(host?.state?.busy?.get?.())
    const usage = host?.state?.focusedUsage?.get?.()
    const total = Number(usage?.total_tokens || usage?.input_tokens || usage?.output_tokens || 0)
    snapshot.totalTokens = total
    snapshot.hasConversation = total > 0 || snapshot.busy
    snapshot.lastUserActivityAt = performance.now()
    emitChange()
  })

  const watchEvent = (type, fn) => {
    if (typeof ctx?.onEvent !== 'function') return
    try {
      const off = ctx.onEvent(type, event => {
        if (event?.replayed || !matchesFocusedSession(event)) return
        fn(event)
      })
      if (typeof off === 'function') unsubs.push(off)
    } catch {}
  }

  watchEvent('message.start', () => {
    snapshot.busy = true
    snapshot.hasConversation = true
    snapshot.lastThinkingAt = performance.now()
    snapshot.lastUserActivityAt = performance.now()
    emitChange()
  })
  watchEvent('reasoning.delta', () => { snapshot.lastThinkingAt = performance.now(); emitChange() })
  watchEvent('thinking.delta', () => { snapshot.lastThinkingAt = performance.now(); emitChange() })
  watchEvent('tool.generating', event => {
    snapshot.activeTools = Math.max(1, snapshot.activeTools)
    const tName = event?.payload?.tool_name || event?.payload?.name || event?.payload?.tool
    if (tName) snapshot.activeToolKind = classifyToolName(tName)
    emitChange()
  })
  watchEvent('tool.start', event => {
    snapshot.activeTools = Math.min(8, snapshot.activeTools + 1)
    const tName = event?.payload?.tool_name || event?.payload?.name || event?.payload?.tool
    snapshot.activeToolKind = classifyToolName(tName)
    emitChange()
  })
  watchEvent('tool.complete', event => {
    snapshot.activeTools = Math.max(0, snapshot.activeTools - 1)
    emitProgress('tool', { event })
    emitChange()
  })
  watchEvent('subagent.start', () => { snapshot.activeSubagents = Math.min(8, snapshot.activeSubagents + 1); emitChange() })
  watchEvent('subagent.complete', () => { snapshot.activeSubagents = Math.max(0, snapshot.activeSubagents - 1); emitProgress('subagent', {}); emitChange() })
  watchEvent('message.delta', () => { snapshot.lastDeltaAt = performance.now(); snapshot.hasConversation = true; emitChange() })
  watchEvent('message.interim', () => { snapshot.lastDeltaAt = performance.now(); emitChange() })
  watchEvent('message.complete', event => {
    snapshot.activeTools = 0
    snapshot.activeSubagents = 0
    snapshot.lastUserActivityAt = performance.now()
    emitProgress('task', { event })
    triggerPulse('celebrate', 4200)
  })
  watchEvent('error', () => { snapshot.activeTools = 0; triggerPulse('error', 4600) })
  watchEvent('tool.output_risk', () => { triggerPulse('error', 4200) })
  watchEvent('approval.request', () => { snapshot.pendingApproval = true; emitChange() })
  watchEvent('approval.settled', () => { snapshot.pendingApproval = false; emitChange() })
  watchEvent('approval.cancelled', () => { snapshot.pendingApproval = false; emitChange() })
  watchEvent('reaction', () => { snapshot.lastUserActivityAt = performance.now(); triggerPulse('affection', 4500) })

  return {
    snapshot,
    getMode(now = performance.now()) {
      snapshot.mode = computeMode(now)
      return snapshot.mode
    },
    isAiActive(now = performance.now()) {
      const m = this.getMode(now)
      return (
        snapshot.busy ||
        snapshot.pendingApproval ||
        m === 'thinking' ||
        m === 'tool' ||
        m === 'subagent' ||
        m === 'responding' ||
        m === 'working' ||
        m === 'celebrate' ||
        m === 'error' ||
        m === 'affection' ||
        m === 'sent'
      )
    },
    notifyTyping() {
      const now = performance.now()
      snapshot.lastTypingAt = now
      snapshot.lastUserActivityAt = now
      emitChange()
    },
    notifyMessageSent() {
      snapshot.lastUserActivityAt = performance.now()
      snapshot.hasConversation = true
      triggerPulse('sent', 1800)
    },
    notifyUserPresent() {
      snapshot.lastUserActivityAt = performance.now()
    },
    setSimulatedMode(modeOrNull, toolKind = 'general') {
      snapshot.simulatedMode = modeOrNull || null
      snapshot.activeToolKind = toolKind || 'general'
      snapshot.busy = Boolean(modeOrNull && ['thinking', 'tool', 'subagent', 'responding', 'working'].includes(modeOrNull))
      if (snapshot.busy) snapshot.hasConversation = true
      emitChange()
    },
    dispose() {
      for (const off of unsubs) {
        try { off() } catch {}
      }
      unsubs.length = 0
    }
  }
}
