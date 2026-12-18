/* ── Theme Config: Kanto Companions Pixel Art Edition ─────────────────────── */

export const THEME_CONFIG = {
  id: 'kanto-companions',
  label: 'Kanto Companions',
  description:
    'Pixel Art HD-2D gamified living Kanto meadow & pond theme for Hermes Desktop: pick your starter Pokémon, unlock 9 lossless companions through real Hermes XP (or toggle Free Mode anytime), collect 6 Kanto Badges, and automatically match Hermes Desktop language.',
  keywords: ['pokemon', 'kanto', 'pikachu', 'bulbasaur', 'squirtle', 'charmander', 'eevee', 'ditto', 'jigglypuff', 'mimikyu', 'snorlax', 'pixel', 'campfire'],
  spriteScale: 1.05,

  // Interactive Stone-Ring Campfire right in the grassy clearing between path & pond!
  campfire: {
    u: 0.43,
    v: 0.80,
    burnDurationSec: 210 // 3.5 minutes gradual decay -> low embers -> smoke -> unlit!
  },

  // Exact normalized (u, v) terrain polygons calibrated to kanto_4k_day / sunset / night
  zones: {
    meadow: [
      [0.14, 0.70],
      [0.52, 0.70],
      [0.54, 0.77],
      [0.49, 0.85],
      [0.48, 0.93],
      [0.15, 0.94],
      [0.12, 0.82]
    ],
    clearing: [
      [0.24, 0.76],
      [0.49, 0.76],
      [0.49, 0.87],
      [0.22, 0.88]
    ],
    pondCape: [
      [0.43, 0.71],
      [0.56, 0.71],
      [0.54, 0.76],
      [0.43, 0.76]
    ],
    pond: [
      [0.65, 0.72],
      [0.78, 0.72],
      [0.80, 0.76],
      [0.89, 0.78],
      [0.89, 0.90],
      [0.70, 0.91],
      [0.69, 0.84],
      [0.68, 0.77]
    ]
  },

  socialPairs: [
    ['pikachu', 'charmander'],
    ['pikachu', 'bulbasaur'],
    ['pikachu', 'mimikyu'],
    ['pikachu', 'eevee'],
    ['bulbasaur', 'charmander'],
    ['bulbasaur', 'squirtle'],
    ['eevee', 'ditto'],
    ['jigglypuff', 'snorlax'],
    ['mimikyu', 'ditto']
  ],

  companions: [
    {
      id: 'pikachu',
      name: 'Pikachu',
      dex: 25,
      title: 'Electric Partner',
      starterCandidate: true,
      unlockXp: 0,
      unlockLevel: 1,
      row: 0,
      element: 'electric',
      canSwim: false,
      composerSlot: 0.54,
      composerRange: [0.34, 0.70],
      home: { u: 0.28, v: 0.78 },
      habitats: ['meadow', 'clearing', 'pondCape'],
      reactionSpots: {
        sent:       { u: 0.32, v: 0.75, faceRight: true },
        thinking:   { u: 0.30, v: 0.77, faceRight: true },
        tool:       { u: 0.31, v: 0.77, faceRight: true },
        subagent:   { u: 0.31, v: 0.77, faceRight: true },
        responding: { u: 0.30, v: 0.77, faceRight: true },
        working:    { u: 0.30, v: 0.77, faceRight: true }
      }
    },
    {
      id: 'bulbasaur',
      name: 'Bulbasaur',
      dex: 1,
      title: 'Meadow Guardian',
      starterCandidate: true,
      unlockXp: 0,
      unlockLevel: 1,
      row: 1,
      element: 'grass',
      canSwim: false,
      composerSlot: 0.36,
      composerRange: [0.28, 0.44],
      sleepClip: 'sleep',
      home: { u: 0.19, v: 0.84 },
      habitats: ['meadow', 'clearing', 'pondCape'],
      reactionSpots: {
        typing:     { u: 0.21, v: 0.81, faceRight: true },
        sent:       { u: 0.23, v: 0.77, faceRight: true },
        thinking:   { u: 0.21, v: 0.80, faceRight: true },
        tool:       { u: 0.22, v: 0.80, faceRight: true },
        subagent:   { u: 0.22, v: 0.80, faceRight: true },
        responding: { u: 0.21, v: 0.80, faceRight: true },
        working:    { u: 0.21, v: 0.80, faceRight: true }
      },
      clips: {
        rest: { frames: [6], fps: 1, loop: true }
      }
    },
    {
      id: 'squirtle',
      name: 'Squirtle',
      dex: 7,
      title: 'Pond Firefighter',
      starterCandidate: true,
      unlockXp: 0,
      unlockLevel: 1,
      row: 2,
      element: 'water',
      canSwim: true,
      startsInWater: true,
      composerSlot: 0.78,
      composerRange: [0.72, 0.84],
      home: { u: 0.76, v: 0.80 },
      habitats: ['pond', 'pond', 'pondCape'],
      reactionSpots: {
        typing:     { u: 0.72, v: 0.78, faceRight: false },
        sent:       { u: 0.51, v: 0.74, faceRight: false },
        thinking:   { u: 0.73, v: 0.79, faceRight: false },
        tool:       { u: 0.72, v: 0.79, faceRight: false },
        subagent:   { u: 0.51, v: 0.74, faceRight: false },
        responding: { u: 0.73, v: 0.79, faceRight: false },
        working:    { u: 0.73, v: 0.79, faceRight: false }
      },
      clips: {
        swim:  { frames: [6], fps: 1.5, loop: true },
        error: { frames: [10, 11, 11, 11], fps: 3.5, loop: true }
      }
    },
    {
      id: 'charmander',
      name: 'Charmander',
      dex: 4,
      title: 'Campfire Lighter',
      starterCandidate: true,
      unlockXp: 0,
      unlockLevel: 1,
      row: 3,
      element: 'fire',
      canSwim: false,
      composerSlot: 0.20,
      composerRange: [0.16, 0.26],
      home: { u: 0.36, v: 0.81 },
      habitats: ['clearing', 'meadow'],
      reactionSpots: {
        typing:     { u: 0.36, v: 0.80, faceRight: true },
        sent:       { u: 0.37, v: 0.77, faceRight: true },
        thinking:   { u: 0.36, v: 0.80, faceRight: true },
        tool:       { u: 0.37, v: 0.80, faceRight: true },
        subagent:   { u: 0.37, v: 0.80, faceRight: true },
        responding: { u: 0.36, v: 0.80, faceRight: true },
        working:    { u: 0.36, v: 0.80, faceRight: true }
      }
    },
    {
      id: 'eevee',
      name: 'Eevee',
      dex: 133,
      title: 'Curious Meadow Scout',
      unlockXp: 2900,
      unlockLevel: 5,
      externalSprite: 'sprites/eevee.webp',
      row: 0,
      element: 'normal',
      scaleMult: 0.98,
      canSwim: false,
      composerSlot: 0.45,
      composerRange: [0.30, 0.62],
      home: { u: 0.31, v: 0.86 },
      habitats: ['meadow', 'clearing', 'pondCape'],
      reactionSpots: {
        typing:     { u: 0.33, v: 0.83, faceRight: true },
        sent:       { u: 0.34, v: 0.79, faceRight: true },
        thinking:   { u: 0.32, v: 0.82, faceRight: true },
        tool:       { u: 0.33, v: 0.82, faceRight: true },
        subagent:   { u: 0.34, v: 0.80, faceRight: true },
        responding: { u: 0.32, v: 0.82, faceRight: true },
        working:    { u: 0.32, v: 0.82, faceRight: true }
      }
    },
    {
      id: 'ditto',
      name: 'Ditto',
      dex: 132,
      title: 'Squishy Shapeshifter',
      unlockXp: 4300,
      unlockLevel: 6,
      externalSprite: 'sprites/ditto.webp',
      row: 0,
      element: 'transform',
      scaleMult: 0.86,
      canSwim: false,
      composerSlot: 0.64,
      composerRange: [0.52, 0.74],
      home: { u: 0.46, v: 0.87 },
      habitats: ['clearing', 'meadow', 'pondCape'],
      reactionSpots: {
        typing:     { u: 0.45, v: 0.84, faceRight: false },
        sent:       { u: 0.44, v: 0.80, faceRight: false },
        thinking:   { u: 0.45, v: 0.84, faceRight: false },
        tool:       { u: 0.45, v: 0.84, faceRight: false },
        subagent:   { u: 0.46, v: 0.81, faceRight: false },
        responding: { u: 0.45, v: 0.84, faceRight: false },
        working:    { u: 0.45, v: 0.84, faceRight: false }
      }
    },
    {
      id: 'jigglypuff',
      name: 'Jigglypuff',
      dex: 39,
      title: 'Meadow Songstress',
      unlockXp: 6000,
      unlockLevel: 7,
      externalSprite: 'sprites/jigglypuff.webp',
      row: 0,
      element: 'fairy',
      scaleMult: 0.88,
      canSwim: false,
      composerSlot: 0.28,
      composerRange: [0.20, 0.38],
      home: { u: 0.24, v: 0.74 },
      habitats: ['meadow', 'clearing', 'pondCape'],
      reactionSpots: {
        typing:     { u: 0.25, v: 0.74, faceRight: true },
        sent:       { u: 0.27, v: 0.74, faceRight: true },
        thinking:   { u: 0.25, v: 0.74, faceRight: true },
        tool:       { u: 0.26, v: 0.75, faceRight: true },
        subagent:   { u: 0.27, v: 0.74, faceRight: true },
        responding: { u: 0.25, v: 0.74, faceRight: true },
        working:    { u: 0.25, v: 0.74, faceRight: true }
      }
    },
    {
      id: 'mimikyu',
      name: 'Mimikyu',
      dex: 778,
      title: 'Shy Disguise Buddy',
      unlockXp: 8000,
      unlockLevel: 8,
      externalSprite: 'sprites/mimikyu.webp',
      row: 0,
      element: 'ghost',
      scaleMult: 0.96,
      canSwim: false,
      composerSlot: 0.68,
      composerRange: [0.58, 0.78],
      home: { u: 0.16, v: 0.77 },
      habitats: ['meadow', 'clearing'],
      reactionSpots: {
        typing:     { u: 0.18, v: 0.77, faceRight: true },
        sent:       { u: 0.20, v: 0.76, faceRight: true },
        thinking:   { u: 0.18, v: 0.77, faceRight: true },
        tool:       { u: 0.19, v: 0.77, faceRight: true },
        subagent:   { u: 0.20, v: 0.76, faceRight: true },
        responding: { u: 0.18, v: 0.77, faceRight: true },
        working:    { u: 0.18, v: 0.77, faceRight: true }
      }
    },
    {
      id: 'snorlax',
      name: 'Snorlax',
      dex: 143,
      title: 'Sleepy Gentle Giant',
      unlockXp: 10500,
      unlockLevel: 9,
      externalSprite: 'sprites/snorlax.webp',
      row: 0,
      element: 'snorlax',
      scaleMult: 1.36,
      canPerch: false,
      canSwim: false,
      sleepyNature: true,
      home: { u: 0.50, v: 0.75 },
      habitats: ['clearing', 'meadow'],
      reactionSpots: {
        typing:     { u: 0.50, v: 0.75, faceRight: false },
        sent:       { u: 0.49, v: 0.75, faceRight: false },
        thinking:   { u: 0.50, v: 0.75, faceRight: false },
        tool:       { u: 0.49, v: 0.75, faceRight: false },
        subagent:   { u: 0.49, v: 0.75, faceRight: false },
        responding: { u: 0.50, v: 0.75, faceRight: false },
        working:    { u: 0.50, v: 0.75, faceRight: false }
      },
      clips: {
        walk: { frames: [0, 1, 2, 3], fps: 5.0, loop: true },
        run:  { frames: [0, 1, 2, 3], fps: 7.5, loop: true }
      }
    }
  ],

  // Light Palette ("Kanto Morning"): clean crisp ivory paper, charcoal ink, Poké crimson & sunlit accents
  colors: {
    background: '#F5F6F2',
    foreground: '#181C20',
    card: '#FAFBFA',
    cardForeground: '#181C20',
    muted: '#EAECE7',
    mutedForeground: '#545E66',
    popover: '#FCFDFC',
    popoverForeground: '#181C20',
    primary: '#D93B3B',
    primaryForeground: '#FFFDF9',
    secondary: '#EAECE7',
    secondaryForeground: '#181C20',
    accent: '#E6ECEF',
    accentForeground: '#1D3342',
    border: '#D5DAE0',
    input: '#C8CFD7',
    ring: '#D93B3B',
    midground: '#2D8659',
    midgroundForeground: '#FFFDF9',
    composerRing: '#D93B3B',
    destructive: '#C92F2F',
    destructiveForeground: '#FFFDF9',
    sidebarBackground: '#EFF1ED',
    sidebarBorder: '#D8DDE3',
    userBubble: '#E9EDF0',
    userBubbleBorder: '#D2D8DF'
  },

  // Dark Palette ("Obsidian Kanto"): pure neutral carbon-black chrome (ZERO muddy green!) + crisp white & Pikachu gold
  darkColors: {
    background: '#0C0E13',
    foreground: '#EEF1F6',
    card: '#13161E',
    cardForeground: '#EEF1F6',
    muted: '#191D27',
    mutedForeground: '#9AA3B2',
    popover: '#12151C',
    popoverForeground: '#EEF1F6',
    primary: '#E8544B',
    primaryForeground: '#FFFDF9',
    secondary: '#181C26',
    secondaryForeground: '#EEF1F6',
    accent: '#202532',
    accentForeground: '#F5D05C',
    border: '#252B39',
    input: '#2E3546',
    ring: '#F2C94C',
    midground: '#F2C94C',
    midgroundForeground: '#0C0E13',
    composerRing: '#F2C94C',
    destructive: '#E8544B',
    destructiveForeground: '#1B0908',
    sidebarBackground: '#0A0C10',
    sidebarBorder: '#1C202B',
    userBubble: '#171B24',
    userBubbleBorder: '#272D3C'
  },

  terminal: {
    foreground: '#181C20',
    cursor: '#D93B3B',
    selectionBackground: '#2D865930',
    black: '#181C20',
    red: '#D93B3B',
    green: '#2D8659',
    yellow: '#C98A14',
    blue: '#2979B5',
    magenta: '#9A4C86',
    cyan: '#24828A',
    white: '#606B74',
    brightBlack: '#545E66',
    brightRed: '#EC4F4F',
    brightGreen: '#3EA36D',
    brightYellow: '#DF9D1D',
    brightBlue: '#3B91CF',
    brightMagenta: '#B563A0',
    brightCyan: '#319BA4',
    brightWhite: '#101418'
  },

  darkTerminal: {
    foreground: '#EEF1F6',
    cursor: '#F2C94C',
    selectionBackground: '#F2C94C30',
    black: '#0C0E13',
    red: '#E8544B',
    green: '#62CC7A',
    yellow: '#F2C94C',
    blue: '#5CC8F2',
    magenta: '#C78AE0',
    cyan: '#5CE0D8',
    white: '#D4DAE3',
    brightBlack: '#6D7688',
    brightRed: '#F7746B',
    brightGreen: '#82E398',
    brightYellow: '#FFE07D',
    brightBlue: '#84DBFC',
    brightMagenta: '#DCA8F2',
    brightCyan: '#84F2EC',
    brightWhite: '#F8FBFF'
  }
}
