import type { CSSProperties } from 'react';
import TuwEmblem from './TuwEmblem';
import { buildIntroBootstrapScript } from '@storefront/lib/intro';
import {
  INTRO_DELAYS,
  INTRO_EMBLEM_DURATION_MS,
  INTRO_LETTER_DURATION_MS,
  INTRO_LETTER_STAGGER_MS,
  INTRO_SHUTTER_DURATION_MS,
  INTRO_TAGLINE_DURATION_MS,
  INTRO_TOTAL_MS,
} from '@storefront/lib/intro-machine';

// Server-rendered brand introduction. The choreography (emblem bloom,
// staggered letters, tagline, shutter reveal) is CSS keyframes driven by
// the custom properties below — it starts at first paint and finishes on
// its own, without waiting for React hydration. The inline bootstrap
// script (see lib/intro) enables the overlay only for eligible homepage
// document visits and owns skip/inert/focus handling until then.
const BRAND_WORDS = [
  { word: 'THE', chars: ['T', 'H', 'E'] },
  { word: 'UNPLUGGED', chars: ['U', 'N', 'P', 'L', 'U', 'G', 'G', 'E', 'D'] },
  { word: 'WEAR', chars: ['W', 'E', 'A', 'R'] },
];

export default function BrandIntro() {
  const introVars = {
    '--intro-emblem-delay': `${INTRO_DELAYS.emblem}ms`,
    '--intro-emblem-duration': `${INTRO_EMBLEM_DURATION_MS}ms`,
    '--intro-letter-duration': `${INTRO_LETTER_DURATION_MS}ms`,
    '--intro-tagline-delay': `${INTRO_DELAYS.tagline}ms`,
    '--intro-tagline-duration': `${INTRO_TAGLINE_DURATION_MS}ms`,
    '--intro-shutter-delay': `${INTRO_DELAYS.shutter}ms`,
    '--intro-shutter-duration': `${INTRO_SHUTTER_DURATION_MS}ms`,
    '--intro-total': `${INTRO_TOTAL_MS}ms`,
  } as CSSProperties;

  // Compute the global running letter index for cross-word staggering.
  let globalCharIndex = 0;

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: buildIntroBootstrapScript() }} />
      <aside
        aria-label="The Unplugged Wear Brand Introduction"
        aria-live="polite"
        style={introVars}
        className="intro-shutter-wrap select-none cursor-pointer"
      >
        {/* Centered Brand Presentation matching Homespace ID standard */}
        <div className="relative z-10 flex flex-col items-center justify-center px-4 max-w-5xl mx-auto text-center pointer-events-none">
          {/* Official Leaping Deer Stag Emblem */}
          <div className="intro-emblem-motion flex items-center justify-center mb-5 sm:mb-6">
            <TuwEmblem className="w-16 h-16 sm:w-20 sm:h-20 text-white drop-shadow-2xl" />
          </div>

          {/* Brand Text Wrapper with Staggered Letter-by-Letter Masks.
              Rendered as <p> rather than <h1> so the page keeps exactly one
              content heading (the hero) for crawlers and screen readers. */}
          <p className="flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-6 gap-y-2 intro-brand-typography font-heading font-medium text-white tracking-tight">
            {BRAND_WORDS.map((item, wordIdx) => (
              <span key={wordIdx} className="inline-flex items-center whitespace-nowrap">
                {item.chars.map((char, charIdx) => {
                  const letterDelay = INTRO_DELAYS.letters + globalCharIndex * INTRO_LETTER_STAGGER_MS;
                  globalCharIndex += 1;
                  return (
                    <span key={charIdx} className="intro-letter-mask">
                      <span
                        style={{ '--intro-letter-delay': `${letterDelay}ms` } as CSSProperties}
                        className="intro-letter-char"
                      >
                        {char}
                      </span>
                    </span>
                  );
                })}
              </span>
            ))}
          </p>

          {/* Architectural Subtitle & Refined Gold Accent Rule */}
          <div className="intro-tagline-motion flex flex-col items-center space-y-3 mt-5 sm:mt-6">
            <div className="w-16 h-px bg-store-gold opacity-80" />
            <p className="font-sans font-medium text-sm uppercase tracking-widest text-white/70">
              Slow-Living Luxury • Architectural Form
            </p>
          </div>
        </div>

        {/* Architectural Shutter Bottom Lip (20vh tail extending below panel) */}
        <div className="intro-shutter-lip">
          <div className="w-full h-px bg-gradient-to-r from-transparent via-store-gold/40 to-transparent" />
        </div>

        {/* Skip control: dismissal is wired by the bootstrap script, so it
            works before hydration; there is deliberately no React handler. */}
        <button
          type="button"
          className="absolute top-6 right-6 min-h-6 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-sans uppercase tracking-wider text-white/80 hover:text-white transition-colors z-20 cursor-pointer pointer-events-auto"
        >
          Skip [Esc]
        </button>
      </aside>
    </>
  );
}
