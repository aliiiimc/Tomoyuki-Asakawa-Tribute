import test from 'node:test';
import assert from 'node:assert/strict';
import { HIGH, LOW, ROOTS, hertz, renderKey, rootOf } from '../src/audio/pianoVoice.js';
import { MANUAL, PLACES, SPAN, baseOf } from '../src/player/pianist.js';
import { keyAt } from '../src/world/piano.js';

const RATE = 44100;
const tone = (ch, f) => { let a = 0, b = 0; for (let k = 4410; k < 4410 + 22050; k++) { const w = 2 * Math.PI * f * k / RATE; a += ch[k] * Math.cos(w); b += ch[k] * Math.sin(w); } return Math.hypot(a, b); };
const energy = (ch, from, to) => { let e = 0; for (let k = Math.floor(from * RATE); k < Math.min(ch.length, to * RATE); k++) e += ch[k] ** 2; return e; };

test('every key has a recording within a semitone, and they are in tune', () => {
  for (let n = LOW; n <= HIGH; n++) assert.ok(Math.abs(rootOf(n) - n) <= 1);
  for (const n of ROOTS.filter((_, k) => k % 4 === 2)) {
    const [left, right] = renderKey(n, RATE), f = hertz(n);
    assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite));
    assert.ok(left[0] === 0 && Math.abs(left.at(-1)) < 1e-3 && left.every((v) => Math.abs(v) <= 0.96));
    if (f > 150) for (const cents of [-40, 40]) assert.ok(tone(left, f) > 1.2 * tone(left, f * 2 ** (cents / 1200)), `key ${n} is out of tune`);
    assert.ok(energy(left, 0, 0.2) > 4 * energy(left, 1.2, 1.4), `key ${n} does not fade`);
  }
});

test('the two manuals cover the span without a gap, black keys above white ones', () => {
  assert.deepEqual([...new Set(Object.values(MANUAL))].sort((a, b) => a - b), Array.from({ length: SPAN }, (_, k) => k));
  assert.equal(MANUAL.KeyQ - MANUAL.KeyZ, 12);
  assert.ok(baseOf(0) >= LOW && baseOf(PLACES - 1) + SPAN - 1 <= HIGH);
  for (let n = LOW + 1; n <= HIGH; n++) assert.ok(keyAt(n) > keyAt(n - 1));
  assert.ok(Math.abs(keyAt(LOW) + keyAt(HIGH)) < 1e-9, 'the keyboard is centred');
});
