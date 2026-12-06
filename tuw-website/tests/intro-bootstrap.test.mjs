import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIntroBootstrapScript } from '../src/storefront/lib/intro.ts';
import { INTRO_TOTAL_MS } from '../src/storefront/lib/intro-machine.ts';

/**
 * Brand-intro lifecycle guardrails. The intro is a server-rendered,
 * CSS-choreographed overlay enabled by a pre-paint bootstrap script; these
 * tests pin the contracts that keep it fail-safe (storefront accessible by
 * default), document-entry-only, and free of any React phase machine.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => readFileSync(join(repoRoot, relative), 'utf8');

const script = buildIntroBootstrapScript();

describe('intro bootstrap script', () => {
  test('runs only while parsing, only on the homepage path', () => {
    assert.ok(script.includes('document.readyState!=="loading"'));
    assert.ok(script.includes('window.location.pathname!=="/"'));
    assert.ok(script.includes('window.__tuwIntroBootstrapped'));
  });

  test('plays on every homepage document visit with no seen-state storage', () => {
    assert.ok(!script.includes('sessionStorage'));
    assert.ok(!script.includes('document.cookie'));
    assert.ok(!script.includes('tuw_intro_seen'));
    assert.ok(!script.includes('markSeen'));
    assert.ok(!script.includes('isSeen'));
  });

  test('reduced motion returns without showing the overlay', () => {
    assert.ok(script.includes('prefers-reduced-motion: reduce'));
    assert.ok(script.includes('if(reduced){return;}'));
  });

  test('dismissal paths all remove the enable attribute and inert state', () => {
    assert.ok(script.includes('root.setAttribute("data-tuw-intro","on")'));
    assert.ok(script.includes('root.removeAttribute("data-tuw-intro")'));
    assert.ok(script.includes('removeAttribute("inert")'));
    assert.ok(script.includes('"Escape"'));
    assert.ok(script.includes('"Tab"'));
    assert.ok(script.includes('pagehide'));
    assert.ok(script.includes('pageshow'));
    assert.ok(script.includes('tuw-intro-overlay-end'));
    assert.ok(script.includes(`var TOTAL=${INTRO_TOTAL_MS}`));
  });
});

describe('intro composition', () => {
  test('BrandIntro is a server component with no timer state machine', () => {
    const src = read('src/storefront/components/layout/BrandIntro.tsx');
    assert.ok(!src.includes("'use client'"));
    assert.ok(!src.includes('useState'));
    assert.ok(!src.includes('setTimeout'));
    assert.ok(!src.includes('usePathname'));
    assert.ok(src.includes('buildIntroBootstrapScript()'));
    assert.ok(src.includes('INTRO_DELAYS'));
    assert.ok(src.includes('Skip [Esc]'));
  });

  test('the root layout carries the intro in the static shell, gate-free', () => {
    const layout = read('src/app/layout.tsx');
    assert.ok(layout.includes('<BrandIntro />'));
    assert.ok(!layout.includes('IntroGate'));
    assert.ok(!layout.includes('cookies()'));
    assert.ok(!layout.includes('suppressHydrationWarning className={outfit.variable}'));
  });

  test('the homepage page itself does not render the intro', () => {
    assert.ok(!read('src/app/page.tsx').includes('BrandIntro'));
  });

  test('styles gate visibility on the bootstrap attribute and hide for reduced motion', () => {
    const css = read('src/app/globals.css');
    assert.ok(css.includes("html[data-tuw-intro='on'] .intro-shutter-wrap"));
    assert.ok(css.includes('@keyframes tuw-intro-shutter-out'));
    assert.ok(css.includes('@keyframes tuw-intro-overlay-end'));
    assert.ok(css.includes('@keyframes tuw-intro-letter-in'));
    assert.ok(
      /html\[data-tuw-intro='on'\] \.intro-letter-char \{[^}]*animation-fill-mode: both;/.test(css),
      'letters hold their revealed state until the shutter instead of resetting one by one',
    );
    assert.ok(/html\[data-tuw-intro='on'\] \.intro-shutter-wrap \{\s*display: none !important;/.test(css));
    // The old transition/state-class choreography must not return.
    assert.ok(!css.includes('.intro-letter-revealed'));
    assert.ok(!css.includes('.intro-shutter-up'));
  });
});
