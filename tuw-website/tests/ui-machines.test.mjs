import { test } from 'node:test';
import assert from 'node:assert/strict';
import { purchaseReducer } from '../src/storefront/lib/purchase-machine.ts';
import { navMenuReducer, initialNavMenu } from '../src/storefront/lib/nav-menu-machine.ts';
import {
  INTRO_DELAYS,
  INTRO_LETTER_STAGGER_MS,
  INTRO_LETTER_DURATION_MS,
  INTRO_SHUTTER_DURATION_MS,
  INTRO_TOTAL_MS,
} from '../src/storefront/lib/intro-machine.ts';

test('purchase feedback has one active reason', () => {
  assert.deepEqual(purchaseReducer({ kind: 'idle' }, { type: 'ADD' }), { kind: 'added' });
  assert.deepEqual(purchaseReducer({ kind: 'added' }, { type: 'BUY' }), { kind: 'buying' });
  assert.deepEqual(purchaseReducer({ kind: 'buying' }, { type: 'FAIL', message: 'x' }), { kind: 'error', message: 'x' });
  assert.deepEqual(purchaseReducer({ kind: 'error', message: 'x' }, { type: 'RESET' }), { kind: 'idle' });
});

test('storefront nav menu closes on click and suppresses rehover', () => {
  let s = navMenuReducer(initialNavMenu, { type: 'ENTER_GROUP', key: 'Men' });
  assert.equal(s.kind, 'open');
  s = navMenuReducer(s, { type: 'CLICK_TRIGGER', key: 'Men' });
  assert.deepEqual(s, { kind: 'closed', suppressed: 'Men' });
  assert.deepEqual(navMenuReducer(s, { type: 'ENTER_GROUP', key: 'Men' }), s);
  assert.equal(navMenuReducer(s, { type: 'NAVIGATE' }).kind, 'closed');
  assert.deepEqual(navMenuReducer(initialNavMenu, { type: 'NAVIGATE' }), initialNavMenu);
});

test('intro choreography keeps the original sequence and a bounded total', () => {
  assert.deepEqual(INTRO_DELAYS, { emblem: 100, letters: 320, tagline: 1250, shutter: 2050 });
  assert.equal(INTRO_LETTER_STAGGER_MS, 45);
  // Letters (320ms start, 45ms stagger over 16 chars, 650ms sweep) finish
  // before the shutter lifts, overlapping the tagline's entrance as
  // originally designed. The overlay lifetime is exactly the shutter
  // start plus its 950ms sweep — no second timing source may drift.
  const lastLetterEnds = INTRO_DELAYS.letters + 15 * INTRO_LETTER_STAGGER_MS + INTRO_LETTER_DURATION_MS;
  assert.ok(lastLetterEnds < INTRO_DELAYS.shutter, `letters end at ${lastLetterEnds}ms, before the shutter`);
  assert.equal(INTRO_TOTAL_MS, INTRO_DELAYS.shutter + INTRO_SHUTTER_DURATION_MS);
  assert.equal(INTRO_TOTAL_MS, 3000);
});
