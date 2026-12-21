/* ── Theme Config: Nous Biscuit Camp (Photorealistic Polymer-Clay Diorama) ── */

export const THEME_CONFIG = {
  id: 'nous-biscuit-camp',
  label: 'Nous Biscuit Camp',
  description:
    'Photorealistic handcrafted polymer-clay (biscuit) miniature campsite diorama for Hermes Desktop: animated Nous Girl & Hermes Robot figurines (idle reading, 3/4 desk working & task-completion celebration), seamless flowing resin river, wind-swaying hanging stars & moon, interactive grounded tripod campfire with kettle steam & 1-hour auto-extinguish timer, closed glowing night tents, steaming coffee mug controls, 4 real seasons, Day/Sunset/Night lighting, and 8 languages.',
  keywords: ['nous', 'biscuit', 'clay', 'diorama', 'camp', 'campfire', 'laptop', 'river', 'robot', 'cozy', 'seasons'],

  // Exact calibrated coordinates from summer_day.jpg (1344x756)
  campfire: {
    u: 0.412,
    v: 0.712,
    tripodScale: 0.65,        // Grounded 3-legged iron tripod straddling the outer rim of the stone ring!
    tripodBaseV: 0.752,       // Level horizontal baseline on dirt/outer stones around the ring
    fireOffsetY: -4,          // Places volumetric fire base dead-center INSIDE the crossed wooden logs!
    steamDelaySec: 2.0,       // Steam begins 2 seconds after lighting!
    burnDurationSec: 3600     // Burns for 1 full hour (3600s), then auto-extinguishes!
  },

  // 5 Wind-driven hanging ornaments anchored directly to main bare oak branches (aligned across all 4 seasons!)
  hangingOrnaments: [
    { id: 'star-l1', kind: 'star', u: 0.278, v: 0.169, stringLen: 0.125, scale: 0.88, phase: 0.0 },
    { id: 'star-l2', kind: 'star', u: 0.320, v: 0.155, stringLen: 0.088, scale: 0.74, phase: 1.9 },
    { id: 'star-l3', kind: 'star', u: 0.362, v: 0.152, stringLen: 0.122, scale: 0.94, phase: 3.7 },
    { id: 'star-r1', kind: 'star', u: 0.828, v: 0.204, stringLen: 0.095, scale: 0.84, phase: 5.1 },
    { id: 'moon-r2', kind: 'moon', u: 0.872, v: 0.204, stringLen: 0.105, scale: 1.00, phase: 2.6 }
  ],

  // Walkable dry terrain polygons (camp clearing, dirt trail, right bank by bridge)
  zones: {
    meadow: [
      [0.24, 0.68],
      [0.54, 0.67],
      [0.59, 0.72],
      [0.55, 0.76],
      [0.47, 0.77],
      [0.35, 0.77],
      [0.25, 0.74]
    ],
    clearing: [
      [0.34, 0.67],
      [0.53, 0.67],
      [0.55, 0.73],
      [0.47, 0.75],
      [0.35, 0.74]
    ]
  },

  companions: [
    {
      id: 'nous_girl',
      name: 'Nous Girl',
      home: { u: 0.434, v: 0.674 },
      barSlot: 0.36, // Sits on left-center of text bar reading her book!
      scaleMult: 1.0,
      barScaleMult: 1.08,
      clips: {
        walk:      { frames: [0, 1, 2, 3], fps: 6.5, loop: true },
        run:       { frames: [0, 1, 2, 3], fps: 9.5, loop: true },
        idle:      { frames: [4, 5],       fps: 1.4, loop: true },
        rest:      { frames: [6],          fps: 1.0, loop: true },
        sleep:     { frames: [7],          fps: 1.0, loop: true },
        celebrate: { frames: [8, 9],       fps: 4.5, loop: true },
        error:     { frames: [10, 11],     fps: 3.5, loop: true },
        typing:    { frames: [12, 13],     fps: 5.5, loop: true },
        tool:      { frames: [12, 13],     fps: 5.0, loop: true },
        think:     { frames: [14, 15],     fps: 1.8, loop: true },
        work:      { frames: [12, 13],     fps: 5.0, loop: true }
      }
    },
    {
      id: 'hermes_robot',
      name: 'Hermes Bot',
      home: { u: 0.516, v: 0.692 },
      barSlot: 0.48, // Sits right next to Nous Girl & coffee mug on text bar!
      scaleMult: 0.70,
      barScaleMult: 0.68,
      clips: {
        walk:      { frames: [0, 1, 2, 3], fps: 6.5, loop: true },
        run:       { frames: [0, 1, 2, 3], fps: 9.5, loop: true },
        idle:      { frames: [4, 5],       fps: 1.5, loop: true },
        rest:      { frames: [6],          fps: 1.0, loop: true },
        sleep:     { frames: [7],          fps: 1.0, loop: true },
        celebrate: { frames: [8, 9],       fps: 4.8, loop: true },
        error:     { frames: [10, 11],     fps: 3.8, loop: true },
        typing:    { frames: [12, 13],     fps: 4.8, loop: true },
        tool:      { frames: [12, 13],     fps: 4.8, loop: true },
        think:     { frames: [14, 15],     fps: 2.2, loop: true },
        work:      { frames: [12, 13],     fps: 4.6, loop: true }
      }
    }
  ],

  // Warm tactile ceramic/clay Light Palette ("Biscuit Morning")
  colors: {
    background: '#F6F3EC',
    foreground: '#23201D',
    card: '#FBF9F4',
    cardForeground: '#23201D',
    muted: '#ECE7DC',
    mutedForeground: '#615A51',
    popover: '#FCFBF8',
    popoverForeground: '#23201D',
    primary: '#C86A3B',
    primaryForeground: '#FFFDF8',
    secondary: '#ECE7DC',
    secondaryForeground: '#23201D',
    accent: '#E7E3D9',
    accentForeground: '#2E3A33',
    border: '#D9D2C5',
    input: '#CDC5B6',
    ring: '#C86A3B',
    midground: '#52796F',
    midgroundForeground: '#FFFDF8',
    composerRing: '#C86A3B',
    destructive: '#BA3B34',
    destructiveForeground: '#FFFDF8',
    sidebarBackground: '#F0ECE2',
    sidebarBorder: '#DBD4C7',
    userBubble: '#EAE5DA',
    userBubbleBorder: '#D5CEBF'
  },

  // Deep obsidian campfire Dark Palette ("Starlight Biscuit Night")
  darkColors: {
    background: '#0D0E12',
    foreground: '#F2EFE9',
    card: '#14161D',
    cardForeground: '#F2EFE9',
    muted: '#1A1D26',
    mutedForeground: '#9E9A92',
    popover: '#13151C',
    popoverForeground: '#F2EFE9',
    primary: '#E8B85A',
    primaryForeground: '#18140D',
    secondary: '#191C25',
    secondaryForeground: '#F2EFE9',
    accent: '#212532',
    accentForeground: '#F4CE79',
    border: '#262B38',
    input: '#303647',
    ring: '#E8B85A',
    midground: '#E8B85A',
    midgroundForeground: '#14110B',
    composerRing: '#E8B85A',
    destructive: '#E06253',
    destructiveForeground: '#1D0C0A',
    sidebarBackground: '#0A0B0F',
    sidebarBorder: '#1D202A',
    userBubble: '#181B24',
    userBubbleBorder: '#282D3B'
  },

  terminal: {
    foreground: '#23201D',
    cursor: '#C86A3B',
    selectionBackground: '#52796F30',
    black: '#23201D',
    red: '#BA3B34',
    green: '#3C7A57',
    yellow: '#B8841E',
    blue: '#3A729E',
    magenta: '#8B547E',
    cyan: '#317C80',
    white: '#615A51',
    brightBlack: '#766F66',
    brightRed: '#D4524B',
    brightGreen: '#4E946C',
    brightYellow: '#CF9A2F',
    brightBlue: '#4F89B8',
    brightMagenta: '#A36B96',
    brightCyan: '#419599',
    brightWhite: '#181614'
  },

  darkTerminal: {
    foreground: '#F2EFE9',
    cursor: '#E8B85A',
    selectionBackground: '#E8B85A30',
    black: '#0D0E12',
    red: '#E06253',
    green: '#70C287',
    yellow: '#E8B85A',
    blue: '#6BB8E8',
    magenta: '#C58FD6',
    cyan: '#6AD4CC',
    white: '#DBD6CC',
    brightBlack: '#727582',
    brightRed: '#EE8174',
    brightGreen: '#8ED6A1',
    brightYellow: '#F4CE79',
    brightBlue: '#8ECBF2',
    brightMagenta: '#D8ACE6',
    brightCyan: '#8CE6DF',
    brightWhite: '#FBF9F4'
  }
}
