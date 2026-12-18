// Read-only chat layout observer: detects whether the focused pane is empty so
// the background canvas drops its readability veil on blank chats (never mutates core DOM).
const CHAT_SURFACE = '[data-chat-surface]'
const THREAD_BODY = '[data-slot="aui_thread-content"]'
const INTRO_MARK = '[data-slot="aui_intro"]'
const MESSAGE = '[data-message-id], [data-slot="aui_user-message-root"], [data-slot="aui_assistant-message-root"], [data-slot="turn-pair"]'

export function watchChatLayout(root, changed) {
  let pending = 0
  function read() {
    const covered = root.hasAttribute('data-route-covered')
    const panes = covered
      ? []
      : Array.from(document.querySelectorAll(CHAT_SURFACE)).filter(
          p => !p.closest('[data-pane-hidden], [inert]') && p.getClientRects().length
        )
    const focus = document.activeElement?.closest(CHAT_SURFACE)
    const pane = panes.find(p => p === focus) || panes.find(p => !p.hasAttribute('data-chat-unfocused')) || panes[0]
    const body = pane?.querySelector(THREAD_BODY)
    const fresh =
      pane &&
      !pane.querySelector(MESSAGE) &&
      !pane.matches('[data-setup-chat], [data-chat-empty-owned]') &&
      !pane.querySelector('[data-chat-empty-host]:not(:empty), [data-intro-holding]') &&
      (pane.dataset.chatLanding === 'true' ||
        pane.querySelector(INTRO_MARK) ||
        body?.querySelector(':scope > .grid.flex-1') ||
        (body && !body.textContent.trim()))
    const fallbackIntro = !pane && !document.querySelector(CHAT_SURFACE) && Boolean(document.querySelector(INTRO_MARK))
    return { pane, covered, empty: !covered && Boolean(pane ? fresh : fallbackIntro) }
  }
  function queue() {
    pending ||= requestAnimationFrame(() => {
      pending = 0
      changed()
    })
  }
  const relevant = `${CHAT_SURFACE}, ${THREAD_BODY}, [data-slot="composer-dock"], [data-slot="composer-surface"], ${INTRO_MARK}`
  const observer = new MutationObserver(records => {
    if (pending) return
    for (const r of records) {
      if (r.type === 'attributes' || r.target.matches?.(`${THREAD_BODY}, [data-chat-empty-host]`)) return queue()
      // Ignore token streaming, picker updates and other unrelated UI churn.
      if (r.target.closest?.('[data-message-id], [data-role="assistant"], [data-role="user"]')) continue
      for (const nodes of [r.addedNodes, r.removedNodes]) {
        for (const n of nodes) {
          if (
            n.nodeType === 1 &&
            (n.matches(relevant) || n.querySelector(relevant) || n.matches(MESSAGE) || n.querySelector(MESSAGE))
          ) {
            return queue()
          }
        }
      }
    }
  })
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      'data-pane-hidden',
      'data-chat-landing',
      'data-chat-unfocused',
      'data-route-covered',
      'data-chat-empty-owned',
      'data-setup-chat',
      'data-intro-holding',
      'data-session-anchor',
      'data-composer-target',
      'data-popped-out'
    ]
  })
  document.addEventListener('focusin', queue)
  return {
    read,
    dispose() {
      observer.disconnect()
      document.removeEventListener('focusin', queue)
      cancelAnimationFrame(pending)
    }
  }
}
