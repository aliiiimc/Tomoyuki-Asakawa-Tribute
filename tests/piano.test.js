import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, HIGH, LOW, ROOTS, hertz, renderHall, renderKey, rootOf } from '../src/audio/pianoVoice.js';
import { MANUAL, PLACES, SPAN, baseOf } from '../src/player/pianist.js';
import { keyAt } from '../src/world/piano.js';

const RATE = 44100;
const tone = (ch, f) => { let a = 0, b = 0; for (let k = 4410; k < 4410 + 22050; k++) { const w = 2 * Math.PI * f * k / RATE; a += ch[k] * Math.cos(w); b += ch[k] * Math.sin(w); } return Math.hypot(a, b); };
const energy = (ch, from, to) => { let e = 0; for (let k = Math.floor(from * RATE); k < Math.min(ch.length, to * RATE); k++) e += ch[k] ** 2; return e; };

test('every key has a recording within a semitone, in tune and gentle, in the three characters', () => {
  for (let n = LOW; n <= HIGH; n++) assert.ok(Math.abs(rootOf(n) - n) <= 1);
  assert.deepEqual(CHARACTERS.map((c) => c.id), ['felt', 'crystal', 'dream']);
  for (const c of CHARACTERS) for (const n of ROOTS.filter((_, k) => k % 6 === 2)) {
    const [left, right] = renderKey(n, RATE, c), f = hertz(n);
    assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite));
    assert.ok(left[0] === 0 && Math.abs(left.at(-1)) < 1e-3 && left.every((v) => Math.abs(v) <= 0.96), `${c.id} ${n} tears`);
    if (f > 150) for (const cents of [-45, 45]) assert.ok(tone(left, f) > 1.15 * tone(left, f * 2 ** (cents / 1200)), `${c.id}: key ${n} is out of tune`);
    assert.ok(energy(left, 0, 0.2) > 2 * energy(left, 1.8, 2.0), `${c.id}: key ${n} does not fade`);
  }
  // Felt: the note is not there at once.
  const [felt] = renderKey(63, RATE, CHARACTERS[0]);
  assert.ok(energy(felt, 0, 0.008) < 0.25 * energy(felt, 0.03, 0.038), 'a hard attack');
  // Crystal: brighter than felt.
  const shine = (ch) => tone(ch, hertz(63) * 6) / tone(ch, hertz(63));
  assert.ok(shine(renderKey(63, RATE, CHARACTERS[1])[0]) > 2 * shine(felt));
});

test('the hall gathers, then dies, the same size on both sides', () => {
  for (const c of CHARACTERS) {
    const [left, right] = renderHall(c.hall, RATE), e = energy(left, 0, 9);
    assert.ok(Math.abs(e - 1) < 1e-3 && Math.abs(energy(right, 0, 9) - 1) < 1e-3);
    assert.ok(energy(left, 0, c.hall[1]) === 0 && energy(left, c.hall[0] - 0.5, c.hall[0]) < 1e-3);
  }
});

test('the two manuals cover the span without a gap, black keys above white ones', () => {
  assert.deepEqual([...new Set(Object.values(MANUAL))].sort((a, b) => a - b), Array.from({ length: SPAN }, (_, k) => k));
  assert.equal(MANUAL.KeyQ - MANUAL.KeyZ, 12);
  assert.ok(baseOf(0) >= LOW && baseOf(PLACES - 1) + SPAN - 1 <= HIGH);
  for (let n = LOW + 1; n <= HIGH; n++) assert.ok(keyAt(n) > keyAt(n - 1));
  assert.ok(Math.abs(keyAt(LOW) + keyAt(HIGH)) < 1e-9, 'the keyboard is centred');
});
