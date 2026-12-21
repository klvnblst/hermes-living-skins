/* ── Nous Biscuit Camp — Multi-Language i18n (Native Hermes ctx.i18n + Override) ─── */

export const SUPPORTED_LANG_MODES = ['auto', 'en', 'pt-br', 'es', 'ja', 'zh', 'fr', 'de', 'ru']

export const LANG_LABELS = {
  auto: 'Auto (Hermes)',
  en: 'English',
  'pt-br': 'Português (BR)',
  es: 'Español',
  ja: '日本語',
  zh: '简体中文',
  fr: 'Français',
  de: 'Deutsch',
  ru: 'Русский'
}

export const LANG_SHORT = {
  auto: 'Auto',
  en: 'EN',
  'pt-br': 'PT',
  pt: 'PT',
  es: 'ES',
  ja: 'JA',
  zh: 'ZH',
  fr: 'FR',
  de: 'DE',
  ru: 'RU'
}

function fmt(template, vars) {
  if (typeof template !== 'string') return ''
  if (!vars || typeof vars !== 'object') return template
  return template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`))
}

const EN = {
  _locale: 'en',
  panel: {
    dialogAria: 'Nous Biscuit Camp Controls',
    title: 'Nous Biscuit Camp',
    closeTip: 'Close (Esc)',
    langTip: 'Language: {label} (click to switch)',
    seasonLabel: 'Season',
    seasonAuto: 'Auto',
    seasonAutoTip: 'Follow calendar season automatically',
    seasonSpringTip: 'Spring — Blooming Sakura',
    seasonSummerTip: 'Summer — Classic Clay Meadow',
    seasonAutumnTip: 'Autumn — Warm Amber Leaves',
    seasonWinterTip: 'Winter — Snow & Frost',
    skyLabel: 'Time',
    skyAutoTip: 'Follow computer clock (Day / Sunset / Night)',
    skyDayTip: 'Always Day',
    skySunsetTip: 'Always Sunset',
    skyNightTip: 'Always Night',
    skyThemeTip: 'Follow Hermes Light / Dark mode',
    actionsLabel: 'Camp Interactions',
    campfireLight: 'Light Campfire',
    campfireExtinguish: 'Extinguish ({left})',
    campfireTip: 'Click campfire to light it. Kettle steams after 2s and fire burns for 1 hour.',
    laptopSend: 'Send Girl to Laptop',
    laptopRecall: 'Return from Laptop',
    laptopTip: 'Send the Nous figurine to the desk to turn on the laptop and type.',
    veilLabel: 'Chat Veil',
    veilAuto: 'Auto',
    veilBlack: 'Dark',
    veilSubtle: 'Subtle',
    veilOff: 'Off',
    barOffsetLabel: 'Bar Align',
    barOffsetReset: 'Reset',
    companionsLabel: 'Figurines',
    girlOn: 'Nous Girl',
    robotOn: 'Hermes Bot',
    animateOn: 'Motion: ON',
    animateOff: 'Motion: PAUSED',
    hint: 'Tip: Click the campfire, coffee mug, or figurines!'
  },
  cmd: {
    panel: 'Open Camp Controls',
    campfire: 'Toggle Campfire (1h timer + kettle steam)',
    laptop: 'Send Girl to Laptop / Return',
    seasonMode: 'Cycle Season (Auto / Spring / Summer / Autumn / Winter)',
    skyMode: 'Cycle Time of Day (Auto / Theme / Day / Sunset / Night)',
    veilStyle: 'Cycle Chat Readability Veil',
    companions: 'Toggle Figurines',
    animate: 'Toggle Animation',
    language: 'Cycle Language',
    stateOn: 'On',
    stateOff: 'Off',
    stateLit: 'Lit ({left})',
    stateUnlit: 'Unlit',
    stateTyping: 'Typing',
    stateIdle: 'Idle',
    seasonAuto: 'Auto (Calendar)',
    seasonSpring: 'Spring',
    seasonSummer: 'Summer',
    seasonAutumn: 'Autumn',
    seasonWinter: 'Winter',
    skyAuto: 'Auto (Clock)',
    skyTheme: 'Follow Light/Dark',
    skyDay: 'Day',
    skySunset: 'Sunset',
    skyNight: 'Night',
    veilAuto: 'Auto',
    veilBlack: 'Dark',
    veilSubtle: 'Subtle',
    veilOff: 'Off'
  }
}

const PT_BR = {
  _locale: 'pt-br',
  panel: {
    dialogAria: 'Controles do Acampamento Biscuit',
    title: 'Nous Biscuit Camp',
    closeTip: 'Fechar (Esc)',
    langTip: 'Idioma: {label} (clique para alternar)',
    seasonLabel: 'Estação',
    seasonAuto: 'Auto',
    seasonAutoTip: 'Seguir a estação do ano pelo calendário',
    seasonSpringTip: 'Primavera — Cerejeiras em Flor',
    seasonSummerTip: 'Verão — Clareira Clássica',
    seasonAutumnTip: 'Outono — Folhas Douradas e Âmbar',
    seasonWinterTip: 'Inverno — Neve e Geada',
    skyLabel: 'Horário',
    skyAutoTip: 'Seguir o relógio real (Dia / Entardecer / Noite)',
    skyDayTip: 'Sempre Dia',
    skySunsetTip: 'Sempre Entardecer',
    skyNightTip: 'Sempre Noite',
    skyThemeTip: 'Seguir modo Claro / Escuro do Hermes',
    actionsLabel: 'Interações',
    campfireLight: 'Acender Fogueira',
    campfireExtinguish: 'Apagar ({left})',
    campfireTip: 'Acende a fogueira. A chaleira solta vapor após 2s e o fogo dura 1 hora.',
    laptopSend: 'Ir ao Laptop',
    laptopRecall: 'Voltar do Laptop',
    laptopTip: 'Manda a menina ir até a mesa ligar o laptop e digitar.',
    veilLabel: 'Véu do Chat',
    veilAuto: 'Auto',
    veilBlack: 'Escuro',
    veilSubtle: 'Suave',
    veilOff: 'Off',
    barOffsetLabel: 'Ajuste Barra',
    barOffsetReset: 'Reset',
    companionsLabel: 'Bonequinhos',
    girlOn: 'Menina Nous',
    robotOn: 'Robô Hermes',
    animateOn: 'Animação: ON',
    animateOff: 'Animação: PAUSA',
    hint: 'Dica: Clique na fogueira, na caneca de café ou nos bonequinhos!'
  },
  cmd: {
    panel: 'Abrir Controles do Acampamento',
    campfire: 'Acender/Apagar Fogueira (1h + vapor na chaleira)',
    laptop: 'Mandar Menina ao Laptop / Voltar',
    seasonMode: 'Alternar Estação (Auto / Primavera / Verão / Outono / Inverno)',
    skyMode: 'Alternar Horário (Auto / Tema / Dia / Entardecer / Noite)',
    veilStyle: 'Alternar Véu de Leitura do Chat',
    companions: 'Mostrar/Ocultar Bonequinhos',
    animate: 'Pausar/Retomar Animação',
    language: 'Alternar Idioma',
    stateOn: 'Ligado',
    stateOff: 'Desligado',
    stateLit: 'Acesa ({left})',
    stateUnlit: 'Apagada',
    stateTyping: 'Digitando',
    stateIdle: 'Livre',
    seasonAuto: 'Auto (Calendário)',
    seasonSpring: 'Primavera',
    seasonSummer: 'Verão',
    seasonAutumn: 'Outono',
    seasonWinter: 'Inverno',
    skyAuto: 'Auto (Relógio)',
    skyTheme: 'Seguir Claro/Escuro',
    skyDay: 'Dia',
    skySunset: 'Entardecer',
    skyNight: 'Noite',
    veilAuto: 'Auto',
    veilBlack: 'Escuro',
    veilSubtle: 'Suave',
    veilOff: 'Desligado'
  }
}

const ES = {
  _locale: 'es',
  panel: {
    ...EN.panel,
    dialogAria: 'Controles de Nous Biscuit Camp',
    closeTip: 'Cerrar (Esc)',
    seasonLabel: 'Estación',
    skyLabel: 'Horario',
    actionsLabel: 'Interacciones',
    campfireLight: 'Encender Fogata',
    campfireExtinguish: 'Apagar ({left})',
    laptopSend: 'Ir al Laptop',
    laptopRecall: 'Volver del Laptop',
    veilLabel: 'Velo Chat',
    barOffsetLabel: 'Ajuste Barra',
    companionsLabel: 'Figuras',
    girlOn: 'Chica Nous',
    robotOn: 'Robot Hermes',
    animateOn: 'Movimiento: ON',
    animateOff: 'Movimiento: PAUSA',
    hint: 'Tip: ¡Haz clic en la fogata, la taza o las figuras!'
  },
  cmd: {
    ...EN.cmd,
    seasonSpring: 'Primavera',
    seasonSummer: 'Verano',
    seasonAutumn: 'Otoño',
    seasonWinter: 'Invierno',
    skyDay: 'Día',
    skySunset: 'Atardecer',
    skyNight: 'Noche'
  }
}

const JA = {
  _locale: 'ja',
  panel: {
    ...EN.panel,
    title: 'Nous Biscuit Camp',
    seasonLabel: '季節',
    seasonAuto: '自動',
    skyLabel: '時間帯',
    actionsLabel: 'インタラクション',
    campfireLight: '焚き火をつける',
    campfireExtinguish: '消す ({left})',
    laptopSend: 'PCで入力させる',
    laptopRecall: 'バーに戻す',
    veilLabel: '背景ベール',
    companionsLabel: 'フィギュア',
    animateOn: 'アニメ: ON',
    animateOff: 'アニメ: 停止'
  },
  cmd: {
    ...EN.cmd,
    seasonSpring: '春',
    seasonSummer: '夏',
    seasonAutumn: '秋',
    seasonWinter: '冬',
    skyDay: '昼',
    skySunset: '夕方',
    skyNight: '夜'
  }
}

const ZH = {
  _locale: 'zh',
  panel: {
    ...EN.panel,
    seasonLabel: '季节',
    seasonAuto: '自动',
    skyLabel: '时段',
    actionsLabel: '互动',
    campfireLight: '点燃篝火',
    campfireExtinguish: '熄灭 ({left})',
    laptopSend: '去电脑打字',
    laptopRecall: '回到输入框',
    veilLabel: '聊天遮罩',
    companionsLabel: '人偶',
    animateOn: '动画: 开',
    animateOff: '动画: 暂停'
  },
  cmd: {
    ...EN.cmd,
    seasonSpring: '春',
    seasonSummer: '夏',
    seasonAutumn: '秋',
    seasonWinter: '冬',
    skyDay: '白天',
    skySunset: '黄昏',
    skyNight: '夜晚'
  }
}

const FR = {
  _locale: 'fr',
  panel: {
    ...EN.panel,
    seasonLabel: 'Saison',
    skyLabel: 'Heure',
    campfireLight: 'Allumer le feu',
    campfireExtinguish: 'Éteindre ({left})',
    laptopSend: 'Aller au PC',
    laptopRecall: 'Revenir',
    veilLabel: 'Voile Chat',
    companionsLabel: 'Figurines'
  },
  cmd: { ...EN.cmd, seasonSpring: 'Printemps', seasonSummer: 'Été', seasonAutumn: 'Automne', seasonWinter: 'Hiver' }
}

const DE = {
  _locale: 'de',
  panel: {
    ...EN.panel,
    seasonLabel: 'Jahreszeit',
    skyLabel: 'Tageszeit',
    campfireLight: 'Feuer anzünden',
    campfireExtinguish: 'Löschen ({left})',
    laptopSend: 'Zum Laptop',
    laptopRecall: 'Zurück',
    veilLabel: 'Chat-Schleier',
    companionsLabel: 'Figuren'
  },
  cmd: { ...EN.cmd, seasonSpring: 'Frühling', seasonSummer: 'Sommer', seasonAutumn: 'Herbst', seasonWinter: 'Winter' }
}

const RU = {
  _locale: 'ru',
  panel: {
    ...EN.panel,
    seasonLabel: 'Сезон',
    skyLabel: 'Время',
    campfireLight: 'Разжечь костёр',
    campfireExtinguish: 'Потушить ({left})',
    laptopSend: 'К ноутбуку',
    laptopRecall: 'Вернуть',
    veilLabel: 'Фон чата',
    companionsLabel: 'Фигурки'
  },
  cmd: { ...EN.cmd, seasonSpring: 'Весна', seasonSummer: 'Лето', seasonAutumn: 'Осень', seasonWinter: 'Зима' }
}

export const LOCALE_BUNDLES = { en: EN, 'pt-br': PT_BR, es: ES, ja: JA, zh: ZH, fr: FR, de: DE, ru: RU }

function normalizeLocale(raw) {
  const s = String(raw || '').toLowerCase().trim()
  if (!s) return 'en'
  if (s === 'pt-br' || s.startsWith('pt')) return 'pt-br'
  if (s.startsWith('es')) return 'es'
  if (s.startsWith('ja')) return 'ja'
  if (s.startsWith('zh')) return 'zh'
  if (s.startsWith('fr')) return 'fr'
  if (s.startsWith('de')) return 'de'
  if (s.startsWith('ru')) return 'ru'
  return 'en'
}

function getNested(obj, path) {
  const parts = String(path).split('.')
  let cur = obj
  for (const p of parts) {
    if (!cur || typeof cur !== 'object' || !(p in cur)) return undefined
    cur = cur[p]
  }
  return cur
}

export function createI18nManager({ ctxI18n, storage, onLocaleChange }) {
  const savedMode = storage?.get?.('language', 'auto')
  let langMode = SUPPORTED_LANG_MODES.includes(savedMode) ? savedMode : 'auto'
  const disposers = []

  if (ctxI18n && typeof ctxI18n.register === 'function') {
    try {
      const regOff = ctxI18n.register(LOCALE_BUNDLES)
      if (typeof regOff === 'function') disposers.push(regOff)
    } catch {
      // fallback to internal bundles
    }
  }

  const readHostLocale = () => {
    try {
      if (ctxI18n && typeof ctxI18n.getLocale === 'function') return normalizeLocale(ctxI18n.getLocale())
      if (ctxI18n?.locale) return normalizeLocale(ctxI18n.locale)
    } catch {}
    try {
      const docLang = document.documentElement?.lang || navigator.language || 'en'
      return normalizeLocale(docLang)
    } catch {}
    return 'en'
  }

  const getEffectiveLocale = () => (langMode === 'auto' ? readHostLocale() : normalizeLocale(langMode))

  const t = (key, vars) => {
    const loc = getEffectiveLocale()
    const bundle = LOCALE_BUNDLES[loc] || EN
    const val = getNested(bundle, key) ?? getNested(EN, key)
    if (typeof val === 'string') return fmt(val, vars)
    return key
  }

  const emitChange = () => {
    if (typeof onLocaleChange === 'function') onLocaleChange(getEffectiveLocale(), langMode)
  }

  if (ctxI18n && typeof ctxI18n.onLocaleChange === 'function') {
    try {
      const off = ctxI18n.onLocaleChange(() => {
        if (langMode === 'auto') emitChange()
      })
      if (typeof off === 'function') disposers.push(off)
    } catch {}
  }

  return {
    t,
    getMode: () => langMode,
    getEffectiveLocale,
    getShortCode: () => LANG_SHORT[langMode === 'auto' ? getEffectiveLocale() : langMode] || 'EN',
    getModeLabel: () => LANG_LABELS[langMode] || LANG_LABELS.auto,
    setMode(next) {
      const valid = SUPPORTED_LANG_MODES.includes(next) ? next : 'auto'
      if (valid === langMode) return langMode
      langMode = valid
      storage?.set?.('language', langMode)
      emitChange()
      return langMode
    },
    cycleLanguage() {
      const idx = SUPPORTED_LANG_MODES.indexOf(langMode)
      const next = SUPPORTED_LANG_MODES[(idx + 1) % SUPPORTED_LANG_MODES.length]
      return this.setMode(next)
    },
    toggleQuickLanguage() {
      const eff = getEffectiveLocale()
      return this.setMode(eff === 'pt-br' ? 'en' : 'pt-br')
    },
    dispose() {
      for (const off of disposers) {
        try { off() } catch {}
      }
      disposers.length = 0
    }
  }
}
