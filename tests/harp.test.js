import test from 'node:test';
import assert from 'node:assert/strict';
import { CHORDS, STRINGS, TUNINGS, chordName, chordOf, natural, pitchOf, renderString, renderSympathy } from '../src/audio/harpVoice.js';
import { OCTAVES, ROWS, glide, stringFor } from '../src/player/harpist.js';

const RATE = 44100;
const energy = (ch, from, to) => { let e = 0; for (let k = Math.floor(from * RATE); k < Math.min(ch.length, to * RATE); k++) e += ch[k] ** 2; return e / ((to - from) * RATE); };
/** How much of a frequency there is in half a second of sound. */
const tone = (ch, f) => { let a = 0, b = 0; for (let k = 4410; k < 4410 + 22050; k++) { const w = 2 * Math.PI * f * k / RATE; a += ch[k] * Math.cos(w); b += ch[k] * Math.sin(w); } return Math.hypot(a, b); };

test('forty-seven strings, from the low C to the high G of a concert harp', () => {
  assert.equal(STRINGS, 47);
  assert.ok(Math.abs(natural(0) - 32.7) < 0.05 && Math.abs(natural(26) - 440 * 2 ** (0 / 12)) < 1 && Math.abs(natural(46) - 3136) < 3);
  for (const t of TUNINGS) {
    assert.equal(t.pedals.length, 7);
    assert.ok(t.pedals.every((p) => [-1, 0, 1].includes(p)), `${t.id}: a pedal has three places`);
    for (let i = 1; i < STRINGS; i++) assert.ok(pitchOf(i, t) >= pitchOf(i - 1, t) * 0.9999, `${t.id} goes back down at ${i}`);
  }
});

test('each string is in tune, never saturates, starts at rest and dies away', () => {
  for (const i of [2, 9, 17, 25, 33, 41, 46]) {
    const [left, right] = renderString(i, RATE), f = natural(i);
    assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite));
    assert.ok(Math.max(...left.map(Math.abs).subarray(0, 40000)) <= 0.95 && left[0] === 0 && Math.abs(left.at(-1)) < 1e-3);
    if (f > 60) for (const cents of [-35, 35]) assert.ok(tone(left, f * 1.0002) > 1.25 * tone(left, f * 2 ** (cents / 1200)) || f < 150, `string ${i} is out of tune`);
    assert.ok(energy(left, 0, 0.3) > 8 * energy(left, 1.5, 1.8), `string ${i} does not fade`);
  }
  // The low strings ring long after the high ones are silent.
  assert.ok(renderString(4, RATE)[0].length > 2.5 * renderString(44, RATE)[0].length);
});

test('the other strings answer in the tuning of the pedals', () => {
  const [major] = renderSympathy(TUNINGS[0], RATE);
  assert.ok(tone(major, pitchOf(21, TUNINGS[0])) > 4 * tone(major, natural(21)), 'C sharp, and not C');
});

test('every string is under some key, and an octave is one row up', () => {
  const reached = new Set();
  for (let o = 0; o < OCTAVES; o++) for (const row of ROWS) for (const code of row) { const i = stringFor(code, o); if (i >= 0) reached.add(i); }
  assert.equal(reached.size, STRINGS);
  assert.equal(stringFor('KeyQ', 1) - stringFor('KeyA', 1), 7);
  assert.equal(stringFor('KeyA', 2) - stringFor('KeyA', 1), 7);
  assert.equal(stringFor('Enter', 1), -1);
});

test('the chords are named for what they really sound', () => {
  const names = (id) => Array.from({ length: CHORDS }, (_, n) => chordName(n, TUNINGS.find((t) => t.id === id)));
  assert.deepEqual(names('major'), ['D', 'Em', 'F♯m', 'G', 'A', 'Bm', 'C♯°', 'D']);
  assert.deepEqual(names('minor'), ['Dm', 'E°', 'F', 'Gm', 'Am', 'B♭', 'C', 'Dm']);
  for (let o = 0; o < OCTAVES; o++) for (let n = 0; n < CHORDS; n++) {
    const strings = chordOf(n, o);
    assert.ok(strings.length >= 5 && strings.every((s, k) => s < STRINGS && (!k || s > strings[k - 1])), `chord ${n} at ${o}`);
  }
});

test('a glissando leaves from the hand, and always has an octave of room', () => {
  assert.deepEqual(glide(20, 1), { at: 20, step: 1 });
  assert.deepEqual(glide(27, -1), { at: 27, step: -1 });
  assert.equal(glide(STRINGS - 1, 1).step, -1);
  assert.equal(glide(2, -1).step, 1);
});
