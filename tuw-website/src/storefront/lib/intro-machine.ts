export const INTRO_DELAYS = {
  emblem: 100,
  letters: 320,
  tagline: 1250,
  shutter: 2050,
} as const;

export const INTRO_LETTER_STAGGER_MS = 45;
export const INTRO_EMBLEM_DURATION_MS = 700;
export const INTRO_LETTER_DURATION_MS = 650;
export const INTRO_TAGLINE_DURATION_MS = 700;
export const INTRO_SHUTTER_DURATION_MS = 950;

export const INTRO_TOTAL_MS = INTRO_DELAYS.shutter + INTRO_SHUTTER_DURATION_MS;
