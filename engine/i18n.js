/* ── Hermes Living Skins — Multi-Language i18n (Native Hermes ctx.i18n + Override) ─── */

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
  'zh-hant': '繁中',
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
  picker: {
    dialogAria: 'Kanto Team & Pokédex',
    title: 'Kanto Team',
    activeCount: '{active}/{limit} active',
    limit4Tip: 'Limit to 4 active Pokémon at once',
    limit6Tip: 'Classic 6-Pokémon Trainer team',
    limitInfTip: 'Unlimited Safari Mode (all unlocked)',
    closeTip: 'Close (Esc)',
    langTip: 'Language: {label} (click to switch)',
    trainerLevel: 'Trainer Lv. {level}',
    sandboxTag: 'Free Mode',
    xpProgress: '{xp} / {next} XP',
    statsLine: '✅ {tasks} tasks · 🔧 {tools} tools · ✨ {tokens} tok · {next}',
    nextUnlock: 'Next: ??? (Lv. {level} · {missing} XP left)',
    pokedexComplete: 'Pokédex {unlocked}/{total} complete!',
    lockedTitle: 'Unlocks at Lv. {level} ({xp} real Hermes XP)',
    lockedStatus: 'Lv. {level} · {xp} XP',
    activeStatus: '● Active · Lv.{level}',
    boxStatus: '○ In Box · Lv.{level}',
    unlockedTooltip: '{name} — {title} (Lv. {level})',
    hintLocked: '🔒 Locked! Need {missing} more XP (Lv. {level}) — or enable Free Mode 🔓 below.',
    hintTeamFull: 'Team full ({active}/{limit})! Recall 1 Pokémon or raise limit to {nextLimit}.',
    btnFillTeam: 'Fill Team',
    btnOnlyStarter: 'Only {name}',
    btnNone: 'None',
    btnRally: 'Call! 🎉',
    btnSandboxOff: '🔓 Free Mode',
    btnSandboxOn: '🔓 Free: ON',
    btnSandboxTip: 'Unlock all Pokémon instantly without grinding XP (keeps your real XP safe)',
    seasonLabel: 'Season',
    seasonAuto: 'Auto',
    seasonAutoTip: 'Follow real calendar season automatically',
    seasonSpringTip: 'Spring — Cherry Blossoms 🌸',
    seasonSummerTip: 'Summer — Classic Kanto Meadow ☀️',
    seasonAutumnTip: 'Autumn — Warm Amber & Brown Leaves 🍁',
    seasonWinterTip: 'Winter — Snowy Meadow ❄️',
    skyLabel: 'Time',
    skyAutoTip: 'Follow your real computer clock (Day / Sunset / Night)',
    skyDayTip: 'Always Day / Morning ☀️',
    skySunsetTip: 'Always Sunset / Golden Hour 🌇',
    skyNightTip: 'Always Night / Starry Moon 🌙',
    skyThemeTip: 'Follow Hermes Light / Dark mode 🌗'
  },
  starter: {
    dialogAria: 'Choose your Starter Pokémon',
    eyebrow: 'PROF. OAK’S LAB · KANTO MEADOW',
    title: 'Choose your Starter Pokémon!',
    subtitle: 'Your partner starts at Lv. 1 and levels up as you work in Hermes. Unlock the other 8 Pokémon over ~3 days of real work!',
    chooseBtn: 'Choose {name}',
    freeModeBtn: '🔓 Or skip XP & unlock all 9 (Free Mode)',
    pickHint: 'Click your first companion to release them from the Poké Ball!'
  },
  banner: {
    pokemonUnlocked: 'New Pokémon unlocked: {name}!',
    pokemonSub: '{title} · Click the Poké Ball to manage your team',
    badgeEarned: 'Badge earned: {name}!',
    levelUp: 'Trainer Level {level}!',
    levelUpSub: 'Keep working in Hermes to unlock more Pokémon!',
    starterChosen: 'Go, {name}!',
    starterChosenSub: 'Your Kanto adventure begins! Earn XP by completing tasks & using tools.'
  },
  badges: {
    boulder_name: 'Boulder Badge',
    boulder_desc: 'Complete 10 tasks in Hermes',
    cascade_name: 'Cascade Badge',
    cascade_desc: 'Run 25 tools or watch Squirtle extinguish the campfire',
    thunder_name: 'Thunder Badge',
    thunder_desc: 'Accumulate 50K real working tokens',
    rainbow_name: 'Rainbow Badge',
    rainbow_desc: 'Unlock 5 Pokémon in your Pokédex',
    soul_name: 'Soul Badge',
    soul_desc: 'Give 10 pets or toss 10 Oran Berries',
    master_name: 'Meadow Master',
    master_desc: 'Unlock every available Pokémon'
  },
  titles: {
    pikachu: 'Electric Partner',
    bulbasaur: 'Meadow Guardian',
    squirtle: 'Pond Firefighter',
    charmander: 'Campfire Lighter',
    eevee: 'Curious Meadow Scout',
    ditto: 'Squishy Shapeshifter',
    jigglypuff: 'Meadow Songstress',
    mimikyu: 'Shy Disguise Buddy',
    snorlax: 'Sleepy Gentle Giant'
  },
  cmd: {
    animate: 'Toggle animation',
    picker: 'Team, Pokédex & XP (Selector)',
    teamLimit: 'Simultaneous Pokémon limit (4 / 6 / Unlimited)',
    sandbox: 'Free Mode (Unlock all Pokémon without XP)',
    language: 'Language (Auto / English / Português / ...)',
    chooseStarter: 'Change Starter / Reset Progress',
    bonusXp: 'Grant +500 XP (Test Unlocks)',
    resetProgress: 'Reset Progress (XP, Starter & Pokédex)',
    fillTeam: 'Fill team with unlocked Pokémon',
    companions: 'Toggle Pokémon companions',
    skyMode: 'Cycle sky time (Auto / Light-Dark / Day / Sunset / Night)',
    seasonMode: 'Cycle season (Auto / Spring 🌸 / Summer ☀️ / Autumn 🍁 / Winter ❄️)',
    seasonAuto: 'Auto (Calendar)',
    seasonSpring: 'Spring 🌸',
    seasonSummer: 'Summer ☀️',
    seasonAutumn: 'Autumn 🍁',
    seasonWinter: 'Winter ❄️',
    veilStyle: 'Chat veil style (Black Gradient / Theme Color / Subtle)',
    composerPerch: 'Toggle Pokémon on chat bar',
    campfire: 'Light Charmander Campfire',
    campfireFlare: 'Campfire Flare-Up (Squirtle Rescue!)',
    throwBerry: 'Throw Oran Berry',
    rally: 'Poké Ball Call (Cheer!)',
    stateOn: 'On',
    stateOff: 'Off',
    stateActive: 'Active',
    stateBox: 'In Box',
    stateLocked: '🔒 Lv.{level}',
    stateUnlimited: 'Unlimited (∞)',
    pickerDetail: 'Lv.{level} · {active}/{limit}',
    skyAuto: 'Auto (Clock)',
    skyTheme: 'Follow Light/Dark',
    skyDay: 'Day',
    skySunset: 'Sunset',
    skyNight: 'Night',
    veilBlack: 'Black Gradient',
    veilTheme: 'Theme Color',
    veilSubtle: 'Subtle'
  }
}

const PT_BR = {
  _locale: 'pt-br',
  picker: {
    dialogAria: 'Equipe Kanto e Pokédex',
    title: 'Equipe Kanto',
    activeCount: '{active}/{limit} ativos',
    limit4Tip: 'Limite de 4 Pokémon simultâneos',
    limit6Tip: 'Time clássico de 6 Pokémon',
    limitInfTip: 'Modo Safari ilimitado (todos juntos)',
    closeTip: 'Fechar (Esc)',
    langTip: 'Idioma: {label} (clique para alternar)',
    trainerLevel: 'Treinador Nv. {level}',
    sandboxTag: 'Livre',
    xpProgress: '{xp} / {next} XP',
    statsLine: '✅ {tasks} tarefas · 🔧 {tools} tools · ✨ {tokens} tok · {next}',
    nextUnlock: 'Próximo: ??? (Nv. {level} · faltam {missing} XP)',
    pokedexComplete: 'Pokédex {unlocked}/{total} completa!',
    lockedTitle: 'Desbloqueia no Nv. {level} ({xp} XP reais no Hermes)',
    lockedStatus: 'Nv. {level} · {xp} XP',
    activeStatus: '● Ativo · Nv.{level}',
    boxStatus: '○ Na Box · Nv.{level}',
    unlockedTooltip: '{name} — {title} (Nv. {level})',
    hintLocked: '🔒 Bloqueado! Faltam {missing} XP (Nv. {level}) — ou ative o Modo Livre 🔓 abaixo.',
    hintTeamFull: 'Time cheio ({active}/{limit})! Recolha 1 Pokémon ou mude o limite para {nextLimit}.',
    btnFillTeam: 'Encher Time',
    btnOnlyStarter: 'Só {name}',
    btnNone: 'Nenhum',
    btnRally: 'Chamar! 🎉',
    btnSandboxOff: '🔓 Modo Livre',
    btnSandboxOn: '🔓 Livre: ON',
    btnSandboxTip: 'Libera todos os Pokémon na hora sem precisar subir XP (mantém seu XP real salvo)',
    seasonLabel: 'Estação',
    seasonAuto: 'Auto',
    seasonAutoTip: 'Seguir a estação do ano pelo calendário',
    seasonSpringTip: 'Primavera — Cerejeiras (Cherry Blossoms) 🌸',
    seasonSummerTip: 'Verão — Clareira Kanto Clássica ☀️',
    seasonAutumnTip: 'Outono — Folhas Douradas e Marrozinhas 🍁',
    seasonWinterTip: 'Inverno — Neve na Clareira ❄️',
    skyLabel: 'Horário',
    skyAutoTip: 'Seguir o relógio real do computador (Dia / Entardecer / Noite)',
    skyDayTip: 'Sempre Dia / Manhã ☀️',
    skySunsetTip: 'Sempre Entardecer / Tardezinha 🌇',
    skyNightTip: 'Sempre Noite Estrelada 🌙',
    skyThemeTip: 'Seguir o modo Claro / Escuro do Hermes 🌗'
  },
  starter: {
    dialogAria: 'Escolha seu Pokémon Inicial',
    eyebrow: 'LAB. DO PROF. CARVALHO · CLAREIRA KANTO',
    title: 'Escolha seu Pokémon inicial!',
    subtitle: 'Seu parceiro começa no Nv. 1 e evolui enquanto você trabalha no Hermes. Desbloqueie os outros 8 ao longo de ~3 dias de uso real!',
    chooseBtn: 'Escolher {name}',
    freeModeBtn: '🔓 Ou pular XP e liberar todos os 9 (Modo Livre)',
    pickHint: 'Clique no seu primeiro companheiro para soltá-lo da Pokébola!'
  },
  banner: {
    pokemonUnlocked: 'Novo Pokémon desbloqueado: {name}!',
    pokemonSub: '{title} · Clique na Pokébola para colocar na equipe',
    badgeEarned: 'Insígnia conquistada: {name}!',
    levelUp: 'Nível de Treinador {level}!',
    levelUpSub: 'Continue usando o Hermes para desbloquear novos Pokémon!',
    starterChosen: 'Vai, {name}!',
    starterChosenSub: 'Sua jornada começou! Ganhe XP concluindo tarefas e usando ferramentas.'
  },
  badges: {
    boulder_name: 'Insígnia Rocha',
    boulder_desc: 'Conclua 10 tarefas no Hermes',
    cascade_name: 'Insígnia Cascata',
    cascade_desc: 'Execute 25 ferramentas ou veja o Squirtle apagar a fogueira',
    thunder_name: 'Insígnia Trovão',
    thunder_desc: 'Acumule 50 mil tokens reais de trabalho',
    rainbow_name: 'Insígnia Arco-Íris',
    rainbow_desc: 'Desbloqueie 5 Pokémon na Pokédex',
    soul_name: 'Insígnia Alma',
    soul_desc: 'Faça 10 carinhos ou jogue 10 Oran Berries',
    master_name: 'Mestre da Clareira',
    master_desc: 'Desbloqueie todos os Pokémon disponíveis'
  },
  titles: {
    pikachu: 'Parceiro Elétrico',
    bulbasaur: 'Guardião do Gramado',
    squirtle: 'Bombeiro do Lago',
    charmander: 'Acendedor de Fogueira',
    eevee: 'Curioso da Clareira',
    ditto: 'Gelatina Metamorfa',
    jigglypuff: 'Cantora da Clareira',
    mimikyu: 'Disfarce Tímido',
    snorlax: 'Gigante Soneca'
  },
  cmd: {
    animate: 'Alternar animação',
    picker: 'Equipe, Pokédex & XP (Seletor)',
    teamLimit: 'Limite de Pokémon simultâneos (4 / 6 / Ilimitado)',
    sandbox: 'Modo Livre (Desbloquear todos sem XP)',
    language: 'Idioma (Auto / Inglês / Português / ...)',
    chooseStarter: 'Trocar Inicial / Resetar Progresso',
    bonusXp: 'Ganhar +500 XP (Testar Desbloqueios)',
    resetProgress: 'Resetar Progresso (XP, Inicial e Pokédex)',
    fillTeam: 'Encher equipe com desbloqueados',
    companions: 'Mostrar/ocultar Pokémon',
    skyMode: 'Ciclo do céu (Auto / Claro-Escuro / Dia / Entardecer / Noite)',
    seasonMode: 'Estação do ano (Auto / Primavera 🌸 / Verão ☀️ / Outono 🍁 / Inverno ❄️)',
    seasonAuto: 'Auto (Calendário)',
    seasonSpring: 'Primavera 🌸',
    seasonSummer: 'Verão ☀️',
    seasonAutumn: 'Outono 🍁',
    seasonWinter: 'Inverno ❄️',
    veilStyle: 'Estilo do véu do chat (Preto / Cor do Tema / Suave)',
    composerPerch: 'Pokémon na barra do chat',
    campfire: 'Acender fogueira do Charmander',
    campfireFlare: 'Fogueira descontrolada (Resgate do Squirtle!)',
    throwBerry: 'Jogar Oran Berry',
    rally: 'Chamar equipe na Pokébola!',
    stateOn: 'Ligado',
    stateOff: 'Desligado',
    stateActive: 'Ativo',
    stateBox: 'Na Box',
    stateLocked: '🔒 Nv.{level}',
    stateUnlimited: 'Ilimitado (∞)',
    pickerDetail: 'Nv.{level} · {active}/{limit}',
    skyAuto: 'Auto (Relógio)',
    skyTheme: 'Seguir Claro/Escuro',
    skyDay: 'Dia',
    skySunset: 'Entardecer',
    skyNight: 'Noite',
    veilBlack: 'Degradê Preto',
    veilTheme: 'Cor do Tema',
    veilSubtle: 'Suave'
  }
}

const ES = {
  _locale: 'es',
  picker: {
    dialogAria: 'Equipo Kanto y Pokédex',
    title: 'Equipo Kanto',
    activeCount: '{active}/{limit} activos',
    limit4Tip: 'Límite de 4 Pokémon simultáneos',
    limit6Tip: 'Equipo clásico de 6 Pokémon',
    limitInfTip: 'Modo Safari ilimitado',
    closeTip: 'Cerrar (Esc)',
    langTip: 'Idioma: {label} (clic para cambiar)',
    trainerLevel: 'Entrenador Nv. {level}',
    sandboxTag: 'Libre',
    xpProgress: '{xp} / {next} XP',
    statsLine: '✅ {tasks} tareas · 🔧 {tools} tools · ✨ {tokens} tok · {next}',
    nextUnlock: 'Próximo: ??? (Nv. {level} · faltan {missing} XP)',
    pokedexComplete: '¡Pokédex {unlocked}/{total} completa!',
    lockedTitle: 'Se desbloquea en Nv. {level} ({xp} XP reales)',
    lockedStatus: 'Nv. {level} · {xp} XP',
    activeStatus: '● Activo · Nv.{level}',
    boxStatus: '○ En Caja · Nv.{level}',
    unlockedTooltip: '{name} — {title} (Nv. {level})',
    hintLocked: '🔒 ¡Bloqueado! Faltan {missing} XP (Nv. {level}) — o activa Modo Libre 🔓.',
    hintTeamFull: '¡Equipo lleno ({active}/{limit})! Retira 1 Pokémon o cambia el límite a {nextLimit}.',
    btnFillTeam: 'Llenar Equipo',
    btnOnlyStarter: 'Solo {name}',
    btnNone: 'Ninguno',
    btnRally: '¡Llamar! 🎉',
    btnSandboxOff: '🔓 Modo Libre',
    btnSandboxOn: '🔓 Libre: ON',
    btnSandboxTip: 'Desbloquea todos los Pokémon al instante sin subir XP',
    seasonLabel: 'Estación',
    seasonAuto: 'Auto',
    seasonAutoTip: 'Seguir estación según el calendario',
    seasonSpringTip: 'Primavera — Cerezos en Flor 🌸',
    seasonSummerTip: 'Verano — Pradera Kanto Clásica ☀️',
    seasonAutumnTip: 'Otoño — Hojas Ámbar y Marrones 🍁',
    seasonWinterTip: 'Invierno — Pradera Nevada ❄️',
    skyLabel: 'Horario',
    skyAutoTip: 'Seguir el reloj real (Día / Atardecer / Noche)',
    skyDayTip: 'Siempre Día ☀️',
    skySunsetTip: 'Siempre Atardecer 🌇',
    skyNightTip: 'Siempre Noche 🌙',
    skyThemeTip: 'Seguir modo Claro / Oscuro 🌗'
  },
  starter: {
    dialogAria: 'Elige tu Pokémon Inicial',
    eyebrow: 'LAB. DEL PROF. OAK · PRADERA KANTO',
    title: '¡Elige tu Pokémon inicial!',
    subtitle: 'Tu compañero empieza en Nv. 1 y sube de nivel mientras trabajas en Hermes. ¡Desbloquea los otros 8 en ~3 días de uso real!',
    chooseBtn: 'Elegir a {name}',
    freeModeBtn: '🔓 O desbloquear los 9 ahora (Modo Libre)',
    pickHint: '¡Haz clic en tu primer compañero para sacarlo de la Pokébola!'
  },
  banner: {
    pokemonUnlocked: '¡Nuevo Pokémon desbloqueado: {name}!',
    pokemonSub: '{title} · Haz clic en la Pokébola para añadirlo al equipo',
    badgeEarned: '¡Medalla obtenida: {name}!',
    levelUp: '¡Nivel de Entrenador {level}!',
    levelUpSub: '¡Sigue trabajando en Hermes para desbloquear más Pokémon!',
    starterChosen: '¡Adelante, {name}!',
    starterChosenSub: '¡Tu aventura en Kanto comienza! Gana XP con tareas y herramientas.'
  },
  badges: {
    boulder_name: 'Medalla Roca',
    boulder_desc: 'Completa 10 tareas en Hermes',
    cascade_name: 'Medalla Cascada',
    cascade_desc: 'Ejecuta 25 herramientas o mira a Squirtle apagar la fogata',
    thunder_name: 'Medalla Trueno',
    thunder_desc: 'Acumula 50K tokens reales de trabajo',
    rainbow_name: 'Medalla Arcoíris',
    rainbow_desc: 'Desbloquea 5 Pokémon en tu Pokédex',
    soul_name: 'Medalla Alma',
    soul_desc: 'Da 10 caricias o lanza 10 Bayas Aranja',
    master_name: 'Maestro de la Pradera',
    master_desc: 'Desbloquea todos los Pokémon disponibles'
  },
  titles: {
    pikachu: 'Compañero Eléctrico',
    bulbasaur: 'Guardián del Prado',
    squirtle: 'Bombero del Lago',
    charmander: 'Encendedor de Fogatas',
    eevee: 'Explorador Curioso',
    ditto: 'Metamorfo Elástico',
    jigglypuff: 'Cantante del Prado',
    mimikyu: 'Disfraz Tímido',
    snorlax: 'Gigante Dormilón'
  },
  cmd: {
    animate: 'Alternar animación',
    picker: 'Equipo, Pokédex y XP (Selector)',
    teamLimit: 'Límite de Pokémon simultáneos (4 / 6 / Ilimitado)',
    sandbox: 'Modo Libre (Desbloquear todos sin XP)',
    language: 'Idioma (Auto / English / Español / ...)',
    chooseStarter: 'Cambiar Inicial / Reiniciar Progreso',
    bonusXp: 'Ganar +500 XP (Probar desbloqueos)',
    resetProgress: 'Reiniciar Progreso (XP y Pokédex)',
    fillTeam: 'Llenar equipo con desbloqueados',
    companions: 'Mostrar/ocultar Pokémon',
    skyMode: 'Ciclo del cielo (Auto / Claro-Oscuro / Día / Atardecer / Noche)',
    seasonMode: 'Estación del año (Auto / Primavera 🌸 / Verano ☀️ / Otoño 🍁 / Invierno ❄️)',
    seasonAuto: 'Auto (Calendario)',
    seasonSpring: 'Primavera 🌸',
    seasonSummer: 'Verano ☀️',
    seasonAutumn: 'Otoño 🍁',
    seasonWinter: 'Invierno ❄️',
    veilStyle: 'Estilo del velo del chat',
    composerPerch: 'Pokémon en la barra del chat',
    campfire: 'Encender fogata de Charmander',
    campfireFlare: '¡Fogata fuera de control (Rescate de Squirtle)!',
    throwBerry: 'Lanzar Baya Aranja',
    rally: '¡Llamar al equipo!',
    stateOn: 'Sí',
    stateOff: 'No',
    stateActive: 'Activo',
    stateBox: 'En Caja',
    stateLocked: '🔒 Nv.{level}',
    stateUnlimited: 'Ilimitado (∞)',
    pickerDetail: 'Nv.{level} · {active}/{limit}',
    skyAuto: 'Auto (Reloj)',
    skyTheme: 'Seguir Claro/Oscuro',
    skyDay: 'Día',
    skySunset: 'Atardecer',
    skyNight: 'Noche',
    veilBlack: 'Degradado Negro',
    veilTheme: 'Color del Tema',
    veilSubtle: 'Sutil'
  }
}

const JA = {
  _locale: 'ja',
  picker: {
    dialogAria: 'カントーチーム & ポケモン図鑑',
    title: 'カントーチーム',
    activeCount: '{active}/{limit} 匹',
    limit4Tip: '同時表示 4匹まで',
    limit6Tip: 'トレーナー定番 6匹チーム',
    limitInfTip: 'サファリモード（無制限）',
    closeTip: '閉じる (Esc)',
    langTip: '言語: {label} (クリックで切替)',
    trainerLevel: 'トレーナー Lv.{level}',
    sandboxTag: 'フリー',
    xpProgress: '{xp} / {next} XP',
    statsLine: '✅ {tasks} タスク · 🔧 {tools} ツール · ✨ {tokens} tok · {next}',
    nextUnlock: '次: ??? (Lv.{level} · あと {missing} XP)',
    pokedexComplete: '図鑑 {unlocked}/{total} コンプリート！',
    lockedTitle: 'Lv.{level} ({xp} XP) で解放',
    lockedStatus: 'Lv.{level} · {xp} XP',
    activeStatus: '● 参加中 · Lv.{level}',
    boxStatus: '○ ボックス · Lv.{level}',
    unlockedTooltip: '{name} — {title} (Lv.{level})',
    hintLocked: '🔒 未解放！あと {missing} XP (Lv.{level}) — 下の「フリー解放 🔓」でもすぐ使えます。',
    hintTeamFull: 'チーム満員 ({active}/{limit})！1匹戻すか上限を {nextLimit} に変更してください。',
    btnFillTeam: '全員出す',
    btnOnlyStarter: '{name}だけ',
    btnNone: '戻す',
    btnRally: '集合！🎉',
    btnSandboxOff: '🔓 フリー解放',
    btnSandboxOn: '🔓 フリー: ON',
    btnSandboxTip: 'XPなしで全ポケモンをすぐ解放（実際のXPは保持されます）',
    seasonLabel: '季節',
    seasonAuto: '自動',
    seasonAutoTip: 'カレンダーに合わせて季節を自動切替',
    seasonSpringTip: '春 — 桜・チェリーブロッサム 🌸',
    seasonSummerTip: '夏 — 定番のカントー草原 ☀️',
    seasonAutumnTip: '秋 — 紅葉・落ち葉 🍁',
    seasonWinterTip: '冬 — 雪景色 ❄️',
    skyLabel: '時間帯',
    skyAutoTip: '実時間に合わせて自動切替 (昼 / 夕方 / 夜)',
    skyDayTip: '常に昼 ☀️',
    skySunsetTip: '常に夕方 🌇',
    skyNightTip: '常に夜 🌙',
    skyThemeTip: 'ライト/ダークに連動 🌗'
  },
  starter: {
    dialogAria: '最初のパートナーを選ぼう',
    eyebrow: 'オーキド研究所 · カントーの草原',
    title: '最初のパートナーを選ぼう！',
    subtitle: '選んだ1匹とLv.1から冒険スタート！Hermesで作業しながら約3日で全9匹を解放できます。',
    chooseBtn: '{name}に決めた！',
    freeModeBtn: '🔓 XPをスキップして全9匹を解放（フリーモード）',
    pickHint: '最初のパートナーをクリックしてモンスターボールから出そう！'
  },
  banner: {
    pokemonUnlocked: '新しいポケモンを解放: {name}！',
    pokemonSub: '{title} · モンスターボールからチームに編成できます',
    badgeEarned: 'バッジ獲得: {name}！',
    levelUp: 'トレーナー Lv.{level} にアップ！',
    levelUpSub: 'Hermesを使ってさらに仲間を増やそう！',
    starterChosen: 'ゆけっ、{name}！',
    starterChosenSub: 'カントーの冒険が始まった！タスクやツールでXPを貯めよう。'
  },
  badges: {
    boulder_name: 'グレーバッジ',
    boulder_desc: 'Hermesでタスクを10回完了',
    cascade_name: 'ブルーバッジ',
    cascade_desc: 'ツールを25回実行、またはゼニガメの消火を見る',
    thunder_name: 'オレンジバッジ',
    thunder_desc: '実作業トークンを50K達成',
    rainbow_name: 'レインボーバッジ',
    rainbow_desc: '図鑑で5匹のポケモンを解放',
    soul_name: 'ピンクバッジ',
    soul_desc: 'なでる・オレンのみ合計10回',
    master_name: '草原のマスター',
    master_desc: 'すべてのポケモンを解放'
  },
  titles: {
    pikachu: 'でんきの相棒',
    bulbasaur: '草原の守り手',
    squirtle: '池の消防士',
    charmander: '焚き火係',
    eevee: '好奇心旺盛な相棒',
    ditto: 'ぷにぷに変身',
    jigglypuff: '草原の歌姫',
    mimikyu: '照れ屋なばけのかわ',
    snorlax: 'のんびり巨人'
  },
  cmd: {
    animate: 'アニメーション切替',
    picker: 'チーム・図鑑・XPを開く',
    teamLimit: '同時表示の上限 (4 / 6 / 無制限)',
    sandbox: 'フリーモード (XPなしで全解放)',
    language: '言語設定 (Auto / English / 日本語 / ...)',
    chooseStarter: 'パートナーを選び直す / リセット',
    bonusXp: '+500 XP 付与 (テスト用)',
    resetProgress: '進行状況をリセット',
    fillTeam: '解放済みでチームを満たす',
    companions: 'ポケモンの表示切替',
    skyMode: '空の時間帯切替',
    seasonMode: '季節切替 (自動 / 春 🌸 / 夏 ☀️ / 秋 🍁 / 冬 ❄️)',
    seasonAuto: '自動 (暦)',
    seasonSpring: '春 🌸',
    seasonSummer: '夏 ☀️',
    seasonAutumn: '秋 🍁',
    seasonWinter: '冬 ❄️',
    veilStyle: 'チャットの背景ベール切替',
    composerPerch: '入力バーの上に乗る切替',
    campfire: 'ヒトカゲの焚き火をつける',
    campfireFlare: '焚き火トラブル（ゼニガメ出動！）',
    throwBerry: 'オレンのみを投げる',
    rally: 'モンスターボールで集合！',
    stateOn: 'オン',
    stateOff: 'オフ',
    stateActive: '参加中',
    stateBox: 'ボックス',
    stateLocked: '🔒 Lv.{level}',
    stateUnlimited: '無制限 (∞)',
    pickerDetail: 'Lv.{level} · {active}/{limit}',
    skyAuto: '自動 (時刻)',
    skyTheme: 'テーマ連動',
    skyDay: '昼',
    skySunset: '夕方',
    skyNight: '夜',
    veilBlack: '黒グラデ',
    veilTheme: 'テーマ色',
    veilSubtle: '控えめ'
  }
}

const ZH = {
  _locale: 'zh',
  picker: {
    dialogAria: '关都小队与图鉴',
    title: '关都小队',
    activeCount: '{active}/{limit} 出战',
    limit4Tip: '最多同时出场 4 只',
    limit6Tip: '经典 6 只训练家队伍',
    limitInfTip: '无限狩猎区模式',
    closeTip: '关闭 (Esc)',
    langTip: '语言: {label}（点击切换）',
    trainerLevel: '训练家 Lv.{level}',
    sandboxTag: '自由',
    xpProgress: '{xp} / {next} XP',
    statsLine: '✅ {tasks} 任务 · 🔧 {tools} 工具 · ✨ {tokens} tok · {next}',
    nextUnlock: '下一只: ??? (Lv.{level} · 还差 {missing} XP)',
    pokedexComplete: '图鉴 {unlocked}/{total} 已集齐！',
    lockedTitle: 'Lv.{level}（{xp} 真实 XP）解锁',
    lockedStatus: 'Lv.{level} · {xp} XP',
    activeStatus: '● 出战 · Lv.{level}',
    boxStatus: '○ 盒子 · Lv.{level}',
    unlockedTooltip: '{name} — {title} (Lv.{level})',
    hintLocked: '🔒 未解锁！还差 {missing} XP（Lv.{level}）— 或点击下方「自由模式 🔓」。',
    hintTeamFull: '队伍已满 ({active}/{limit})！收回1只或将上限改为 {nextLimit}。',
    btnFillTeam: '满编出场',
    btnOnlyStarter: '仅{name}',
    btnNone: '全部收回',
    btnRally: '集合！🎉',
    btnSandboxOff: '🔓 自由模式',
    btnSandboxOn: '🔓 自由: 开',
    btnSandboxTip: '无需刷 XP 直接解锁全部宝可梦（保留你的真实 XP）',
    seasonLabel: '季节',
    seasonAuto: '自动',
    seasonAutoTip: '按日历自动切换四季',
    seasonSpringTip: '春季 — 樱花盛开 🌸',
    seasonSummerTip: '夏季 — 经典关都草地 ☀️',
    seasonAutumnTip: '秋季 — 暖棕秋叶 🍁',
    seasonWinterTip: '冬季 — 飘雪草地 ❄️',
    skyLabel: '时段',
    skyAutoTip: '跟随系统时间自动切换（白天 / 黄昏 / 夜晚）',
    skyDayTip: '始终白天 ☀️',
    skySunsetTip: '始终黄昏 🌇',
    skyNightTip: '始终夜晚 🌙',
    skyThemeTip: '跟随浅色 / 深色模式 🌗'
  },
  starter: {
    dialogAria: '选择你的初始宝可梦',
    eyebrow: '大木博士研究所 · 关都草地',
    title: '选择你的初始宝可梦！',
    subtitle: '你的伙伴从 Lv.1 出发，随着你在 Hermes 中工作不断升级，约 3 天正常使用即可解锁全部 9 只！',
    chooseBtn: '就决定是你了，{name}！',
    freeModeBtn: '🔓 跳过 XP 直接解锁全部 9 只（自由模式）',
    pickHint: '点击你的第一位伙伴，从精灵球中放出！'
  },
  banner: {
    pokemonUnlocked: '解锁新宝可梦：{name}！',
    pokemonSub: '{title} · 点击精灵球即可编入队伍',
    badgeEarned: '获得徽章：{name}！',
    levelUp: '训练家等级提升至 Lv.{level}！',
    levelUpSub: '继续在 Hermes 中工作以解锁更多伙伴！',
    starterChosen: '去吧，{name}！',
    starterChosenSub: '关都之旅启程！完成任务和使用工具即可获得 XP。'
  },
  badges: {
    boulder_name: '灰色徽章',
    boulder_desc: '在 Hermes 中完成 10 次任务',
    cascade_name: '蓝色徽章',
    cascade_desc: '运行 25 次工具，或观看杰尼龟扑灭篝火',
    thunder_name: '橙色徽章',
    thunder_desc: '累计 50K 真实工作 Token',
    rainbow_name: '彩虹徽章',
    rainbow_desc: '解锁 5 只宝可梦',
    soul_name: '粉红徽章',
    soul_desc: '抚摸或投喂橙橙果合计 10 次',
    master_name: '草地大师',
    master_desc: '解锁全部可用宝可梦'
  },
  titles: {
    pikachu: '电气伙伴',
    bulbasaur: '草地守护者',
    squirtle: '湖畔消防员',
    charmander: '篝火点亮者',
    eevee: '好奇探险家',
    ditto: '软萌百变怪',
    jigglypuff: '草地歌姬',
    mimikyu: '害羞画皮',
    snorlax: '瞌睡大暖男'
  },
  cmd: {
    animate: '切换动画',
    picker: '小队、图鉴与 XP（选择器）',
    teamLimit: '同时出场上限 (4 / 6 / 无限)',
    sandbox: '自由模式（免 XP 解锁全部）',
    language: '语言 (Auto / English / 中文 / ...)',
    chooseStarter: '重选初始伙伴 / 重置进度',
    bonusXp: '获得 +500 XP（测试解锁）',
    resetProgress: '重置进度（XP 与图鉴）',
    fillTeam: '用已解锁宝可梦填满队伍',
    companions: '显示/隐藏宝可梦',
    skyMode: '切换天空时间',
    seasonMode: '切换四季 (自动 / 春 🌸 / 夏 ☀️ / 秋 🍁 / 冬 ❄️)',
    seasonAuto: '自动 (日历)',
    seasonSpring: '春 🌸',
    seasonSummer: '夏 ☀️',
    seasonAutumn: '秋 🍁',
    seasonWinter: '冬 ❄️',
    veilStyle: '聊天背景遮罩风格',
    composerPerch: '输入框互动开关',
    campfire: '点燃小火龙篝火',
    campfireFlare: '篝火失控（杰尼龟救火！）',
    throwBerry: '投喂橙橙果',
    rally: '精灵球集合！',
    stateOn: '开',
    stateOff: '关',
    stateActive: '出战',
    stateBox: '盒子',
    stateLocked: '🔒 Lv.{level}',
    stateUnlimited: '无限 (∞)',
    pickerDetail: 'Lv.{level} · {active}/{limit}',
    skyAuto: '自动 (时钟)',
    skyTheme: '跟随明暗',
    skyDay: '白天',
    skySunset: '黄昏',
    skyNight: '夜晚',
    veilBlack: '纯黑渐变',
    veilTheme: '主题色',
    veilSubtle: '柔和'
  }
}

const FR = {
  _locale: 'fr',
  picker: {
    dialogAria: 'Équipe Kanto & Pokédex',
    title: 'Équipe Kanto',
    activeCount: '{active}/{limit} actifs',
    limit4Tip: 'Limite de 4 Pokémon simultanés',
    limit6Tip: 'Équipe classique de 6 Pokémon',
    limitInfTip: 'Mode Safari illimité',
    closeTip: 'Fermer (Échap)',
    langTip: 'Langue : {label} (cliquer pour changer)',
    trainerLevel: 'Dresseur Nv. {level}',
    sandboxTag: 'Libre',
    xpProgress: '{xp} / {next} XP',
    statsLine: '✅ {tasks} tâches · 🔧 {tools} outils · ✨ {tokens} tok · {next}',
    nextUnlock: 'Suivant : ??? (Nv. {level} · reste {missing} XP)',
    pokedexComplete: 'Pokédex {unlocked}/{total} complet !',
    lockedTitle: 'Débloqué au Nv. {level} ({xp} XP réels)',
    lockedStatus: 'Nv. {level} · {xp} XP',
    activeStatus: '● Actif · Nv.{level}',
    boxStatus: '○ Boîte · Nv.{level}',
    unlockedTooltip: '{name} — {title} (Nv. {level})',
    hintLocked: '🔒 Verrouillé ! Il manque {missing} XP (Nv. {level}) — ou activez le Mode Libre 🔓.',
    hintTeamFull: 'Équipe complète ({active}/{limit}) ! Rappelez 1 Pokémon ou passez à {nextLimit}.',
    btnFillTeam: 'Remplir',
    btnOnlyStarter: 'Seul {name}',
    btnNone: 'Aucun',
    btnRally: 'Appeler ! 🎉',
    btnSandboxOff: '🔓 Mode Libre',
    btnSandboxOn: '🔓 Libre : ON',
    btnSandboxTip: 'Débloque tous les Pokémon immédiatement sans XP'
  },
  starter: {
    dialogAria: 'Choisissez votre Pokémon de départ',
    eyebrow: 'LABO DU PROF. CHEN · PRAIRIE KANTO',
    title: 'Choisissez votre Pokémon de départ !',
    subtitle: 'Votre partenaire commence au Nv. 1 et progresse avec votre travail sur Hermes. Débloquez les 8 autres en ~3 jours !',
    chooseBtn: 'Choisir {name}',
    freeModeBtn: '🔓 Ou tout débloquer sans XP (Mode Libre)',
    pickHint: 'Cliquez sur votre premier compagnon pour le libérer !'
  },
  banner: {
    pokemonUnlocked: 'Nouveau Pokémon débloqué : {name} !',
    pokemonSub: '{title} · Cliquez sur la Poké Ball pour gérer l’équipe',
    badgeEarned: 'Badge obtenu : {name} !',
    levelUp: 'Dresseur Niveau {level} !',
    levelUpSub: 'Continuez sur Hermes pour débloquer d’autres Pokémon !',
    starterChosen: 'En avant, {name} !',
    starterChosenSub: 'Votre aventure commence ! Gagnez de l’XP avec vos tâches.'
  },
  badges: {
    boulder_name: 'Badge Roche',
    boulder_desc: 'Terminer 10 tâches dans Hermes',
    cascade_name: 'Badge Cascade',
    cascade_desc: 'Lancer 25 outils ou voir Carapuce éteindre le feu',
    thunder_name: 'Badge Foudre',
    thunder_desc: 'Cumuler 50K tokens réels',
    rainbow_name: 'Badge Prisme',
    rainbow_desc: 'Débloquer 5 Pokémon',
    soul_name: 'Badge Âme',
    soul_desc: '10 caresses ou Baies Oran lancées',
    master_name: 'Maître de la Prairie',
    master_desc: 'Débloquer tous les Pokémon'
  },
  titles: {
    pikachu: 'Partenaire Électrik',
    bulbasaur: 'Gardien du Pré',
    squirtle: 'Pompier du Lac',
    charmander: 'Allumeur de Feu',
    eevee: 'Éclaireur Curieux',
    ditto: 'Métamorphe Mou',
    jigglypuff: 'Chanteuse du Pré',
    mimikyu: 'Déguisement Timide',
    snorlax: 'Géant Dormeur'
  },
  cmd: { ...EN.cmd, stateOn: 'Oui', stateOff: 'Non', stateActive: 'Actif', stateBox: 'Boîte', stateUnlimited: 'Illimité (∞)' }
}

const DE = {
  _locale: 'de',
  picker: {
    dialogAria: 'Kanto-Team & Pokédex',
    title: 'Kanto-Team',
    activeCount: '{active}/{limit} aktiv',
    limit4Tip: 'Maximal 4 Pokémon gleichzeitig',
    limit6Tip: 'Klassisches 6er-Trainerteam',
    limitInfTip: 'Unbegrenzter Safari-Modus',
    closeTip: 'Schließen (Esc)',
    langTip: 'Sprache: {label} (Klick zum Wechseln)',
    trainerLevel: 'Trainer Lv. {level}',
    sandboxTag: 'Frei',
    xpProgress: '{xp} / {next} XP',
    statsLine: '✅ {tasks} Aufgaben · 🔧 {tools} Tools · ✨ {tokens} tok · {next}',
    nextUnlock: 'Nächstes: ??? (Lv. {level} · noch {missing} XP)',
    pokedexComplete: 'Pokédex {unlocked}/{total} komplett!',
    lockedTitle: 'Freischaltung auf Lv. {level} ({xp} echte XP)',
    lockedStatus: 'Lv. {level} · {xp} XP',
    activeStatus: '● Aktiv · Lv.{level}',
    boxStatus: '○ Box · Lv.{level}',
    unlockedTooltip: '{name} — {title} (Lv. {level})',
    hintLocked: '🔒 Gesperrt! Noch {missing} XP (Lv. {level}) — oder aktiviere Freien Modus 🔓.',
    hintTeamFull: 'Team voll ({active}/{limit})! Rufe 1 Pokémon zurück oder erhöhe auf {nextLimit}.',
    btnFillTeam: 'Team füllen',
    btnOnlyStarter: 'Nur {name}',
    btnNone: 'Keine',
    btnRally: 'Rufen! 🎉',
    btnSandboxOff: '🔓 Freier Modus',
    btnSandboxOn: '🔓 Frei: AN',
    btnSandboxTip: 'Alle Pokémon sofort ohne XP freischalten'
  },
  starter: {
    dialogAria: 'Wähle dein Starter-Pokémon',
    eyebrow: 'PROF. EICHS LABOR · KANTO-WIESE',
    title: 'Wähle dein Starter-Pokémon!',
    subtitle: 'Dein Partner startet auf Lv. 1 und wächst mit deiner Arbeit in Hermes. Schalte die anderen 8 in ~3 Tagen frei!',
    chooseBtn: '{name} wählen',
    freeModeBtn: '🔓 Oder alle 9 sofort freischalten (Freier Modus)',
    pickHint: 'Klicke auf deinen ersten Begleiter!'
  },
  banner: {
    pokemonUnlocked: 'Neues Pokémon freigeschaltet: {name}!',
    pokemonSub: '{title} · Klicke auf den Pokéball für dein Team',
    badgeEarned: 'Orden erhalten: {name}!',
    levelUp: 'Trainer-Level {level}!',
    levelUpSub: 'Arbeite weiter in Hermes für neue Pokémon!',
    starterChosen: 'Los, {name}!',
    starterChosenSub: 'Dein Abenteuer beginnt! Sammle XP mit Aufgaben & Tools.'
  },
  badges: {
    boulder_name: 'Felsorden',
    boulder_desc: '10 Aufgaben in Hermes abschließen',
    cascade_name: 'Quellorden',
    cascade_desc: '25 Tools nutzen oder Schiggy löschen sehen',
    thunder_name: 'Donnerorden',
    thunder_desc: '50K echte Tokens sammeln',
    rainbow_name: 'Farborden',
    rainbow_desc: '5 Pokémon freischalten',
    soul_name: 'Seelenorden',
    soul_desc: '10× streicheln oder Sinelbeeren werfen',
    master_name: 'Wiesen-Meister',
    master_desc: 'Alle Pokémon freischalten'
  },
  titles: EN.titles,
  cmd: { ...EN.cmd, stateOn: 'An', stateOff: 'Aus', stateActive: 'Aktiv', stateBox: 'Box', stateUnlimited: 'Unbegrenzt (∞)' }
}

const RU = {
  _locale: 'ru',
  picker: {
    dialogAria: 'Команда Канто и Покедекс',
    title: 'Команда Канто',
    activeCount: '{active}/{limit} актив.',
    limit4Tip: 'Лимит: 4 покемона одновременно',
    limit6Tip: 'Классическая команда из 6 покемонов',
    limitInfTip: 'Безлимитный режим Сафари',
    closeTip: 'Закрыть (Esc)',
    langTip: 'Язык: {label} (нажмите для смены)',
    trainerLevel: 'Тренер Ур. {level}',
    sandboxTag: 'Своб.',
    xpProgress: '{xp} / {next} XP',
    statsLine: '✅ {tasks} задач · 🔧 {tools} инстр. · ✨ {tokens} tok · {next}',
    nextUnlock: 'След.: ??? (Ур. {level} · ещё {missing} XP)',
    pokedexComplete: 'Покедекс {unlocked}/{total} собран!',
    lockedTitle: 'Откроется на Ур. {level} ({xp} реальных XP)',
    lockedStatus: 'Ур. {level} · {xp} XP',
    activeStatus: '● В команде · Ур.{level}',
    boxStatus: '○ В боксе · Ур.{level}',
    unlockedTooltip: '{name} — {title} (Ур. {level})',
    hintLocked: '🔒 Закрыто! Нужно ещё {missing} XP (Ур. {level}) — или включите Свободный режим 🔓.',
    hintTeamFull: 'Команда полна ({active}/{limit})! Уберите 1 покемона или увеличьте лимит до {nextLimit}.',
    btnFillTeam: 'Заполнить',
    btnOnlyStarter: 'Только {name}',
    btnNone: 'Никого',
    btnRally: 'Позвать! 🎉',
    btnSandboxOff: '🔓 Свободный',
    btnSandboxOn: '🔓 Свобод.: ВКЛ',
    btnSandboxTip: 'Открыть всех покемонов сразу без накопления XP'
  },
  starter: {
    dialogAria: 'Выберите стартового покемона',
    eyebrow: 'ЛАБОРАТОРИЯ ПРОФ. ОУКА · ЛУГ КАНТО',
    title: 'Выберите стартового покемона!',
    subtitle: 'Ваш напарник начнёт с Ур. 1 и будет расти вместе с работой в Hermes. Откройте остальных 8 примерно за 3 дня!',
    chooseBtn: 'Выбрать {name}',
    freeModeBtn: '🔓 Или открыть всех 9 сразу (Свободный режим)',
    pickHint: 'Нажмите на первого спутника, чтобы выпустить его!'
  },
  banner: {
    pokemonUnlocked: 'Открыт новый покемон: {name}!',
    pokemonSub: '{title} · Нажмите на Покебол, чтобы добавить в команду',
    badgeEarned: 'Получен значок: {name}!',
    levelUp: 'Уровень тренера {level}!',
    levelUpSub: 'Продолжайте работать в Hermes, чтобы открыть новых покемонов!',
    starterChosen: 'Вперёд, {name}!',
    starterChosenSub: 'Приключение началось! Получайте XP за задачи и инструменты.'
  },
  badges: {
    boulder_name: 'Значок Валуна',
    boulder_desc: 'Выполните 10 задач в Hermes',
    cascade_name: 'Значок Каскада',
    cascade_desc: '25 инструментов или спасение костра Сквиртлом',
    thunder_name: 'Значок Грома',
    thunder_desc: 'Накопите 50K реальных токенов',
    rainbow_name: 'Значок Радуги',
    rainbow_desc: 'Откройте 5 покемонов',
    soul_name: 'Значок Души',
    soul_desc: '10 поглаживаний или ягод Оран',
    master_name: 'Мастер Луга',
    master_desc: 'Откройте всех доступных покемонов'
  },
  titles: EN.titles,
  cmd: { ...EN.cmd, stateOn: 'Вкл', stateOff: 'Выкл', stateActive: 'Активен', stateBox: 'В боксе', stateUnlimited: 'Без лимита (∞)' }
}

const BUNDLES = {
  en: EN,
  'pt-br': PT_BR,
  pt: PT_BR,
  es: ES,
  ja: JA,
  zh: ZH,
  'zh-hant': ZH,
  fr: FR,
  de: DE,
  ru: RU
}

function resolvePath(obj, key) {
  let cur = obj
  for (const part of key.split('.')) {
    if (!cur || typeof cur !== 'object') return undefined
    cur = cur[part]
  }
  return cur
}

function normalizeLang(raw) {
  if (!raw || typeof raw !== 'string') return 'en'
  const lower = raw.trim().toLowerCase().replace('_', '-')
  if (BUNDLES[lower]) return lower
  const base = lower.split('-')[0]
  if (BUNDLES[base]) return base
  return 'en'
}

export function createI18nManager({ ctxI18n, storage, onLocaleChange } = {}) {
  const saved = storage?.get?.('language', 'auto')
  let mode = SUPPORTED_LANG_MODES.includes(saved) ? saved : 'auto'
  const listeners = new Set()
  if (typeof onLocaleChange === 'function') listeners.add(onLocaleChange)

  let disposeRegister = null
  let disposeLocale = null

  if (ctxI18n && typeof ctxI18n.register === 'function') {
    try {
      disposeRegister = ctxI18n.register(BUNDLES)
    } catch {
      // ignore
    }
  }

  const notify = () => {
    for (const fn of listeners) {
      try {
        fn()
      } catch {
        // keep listeners isolated
      }
    }
  }

  if (ctxI18n && typeof ctxI18n.onLocaleChange === 'function') {
    try {
      disposeLocale = ctxI18n.onLocaleChange(() => {
        if (mode === 'auto') notify()
      })
    } catch {
      // ignore
    }
  }

  const detectFallbackLocale = () => {
    try {
      const htmlLang = typeof document !== 'undefined' ? document.documentElement?.lang : ''
      if (htmlLang) return normalizeLang(htmlLang)
    } catch {
      // ignore
    }
    try {
      const navLang = typeof navigator !== 'undefined' ? navigator.language : ''
      if (navLang) return normalizeLang(navLang)
    } catch {
      // ignore
    }
    return 'en'
  }

  const getActiveLocale = () => {
    if (mode !== 'auto') return normalizeLang(mode)
    if (ctxI18n && typeof ctxI18n.t === 'function') {
      try {
        const probe = ctxI18n.t('_locale')
        if (probe && probe !== '_locale' && BUNDLES[probe]) return probe
      } catch {
        // fall through
      }
    }
    return detectFallbackLocale()
  }

  const t = (key, vars) => {
    let raw = null
    if (mode === 'auto' && ctxI18n && typeof ctxI18n.t === 'function') {
      try {
        const res = ctxI18n.t(key)
        if (typeof res === 'string' && res !== key) raw = res
      } catch {
        // fall back locally
      }
    }
    if (raw === null) {
      const loc = getActiveLocale()
      const bundle = BUNDLES[loc] || EN
      raw = resolvePath(bundle, key)
      if (typeof raw !== 'string') raw = resolvePath(EN, key)
      if (typeof raw !== 'string') raw = key
    }
    return fmt(raw, vars)
  }

  return {
    t,
    getMode: () => mode,
    getActiveLocale,
    getShortCode: () => {
      if (mode === 'auto') {
        const loc = getActiveLocale()
        return LANG_SHORT[loc] || 'EN'
      }
      return LANG_SHORT[mode] || 'EN'
    },
    getModeLabel: () => LANG_LABELS[mode] || LANG_LABELS.auto,
    setMode(next) {
      const valid = SUPPORTED_LANG_MODES.includes(next) ? next : 'auto'
      if (valid === mode) return mode
      mode = valid
      storage?.set?.('language', mode)
      notify()
      return mode
    },
    /** Quick toggle for the Poké Ball header button: switches immediately between EN and PT-BR (or back to Auto). */
    toggleQuickLanguage() {
      const cur = getActiveLocale()
      if (mode === 'auto') {
        return this.setMode(cur.startsWith('pt') ? 'en' : 'pt-br')
      }
      if (mode === 'pt-br') return this.setMode('en')
      if (mode === 'en') return this.setMode('auto')
      return this.setMode('auto')
    },
    cycleAllLanguages() {
      const idx = SUPPORTED_LANG_MODES.indexOf(mode)
      return this.setMode(SUPPORTED_LANG_MODES[(idx + 1) % SUPPORTED_LANG_MODES.length])
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    dispose() {
      listeners.clear()
      try {
        disposeLocale?.()
      } catch {}
      try {
        disposeRegister?.()
      } catch {}
    }
  }
}
