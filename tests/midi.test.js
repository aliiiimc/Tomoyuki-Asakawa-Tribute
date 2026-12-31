import test from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, TUNINGS, natural, pitchOf } from '../src/audio/harpVoice.js';
import { KNOBS, force, read, stringOf, tuningAt } from '../src/player/midi.js';

const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

test('every piano key within the harp sounds its own note, whatever the style', () => {
  for (const tuning of TUNINGS) for (let note = 24; note <= 103; note++) {
    const { i, pedal } = stringOf(note, tuning);
    assert.ok([-1, 0, 1].includes(pedal));
    assert.ok(Math.abs(1200 * Math.log2(natural(i) * 2 ** (pedal / 12) / hertz(note))) < 1, `${tuning.id}: key ${note}`);
  }
  assert.equal(stringOf(23, TUNINGS[0]), null);
  assert.equal(stringOf(105, TUNINGS[0]), null);
});

test('in the style, seven white keys are the seven strings and no key is wrong', () => {
  for (const tuning of TUNINGS) for (let note = 24; note <= 103; note++) {
    const { i, pedal } = stringOf(note, tuning, true);
    assert.ok(i >= 0 && i < STRINGS);
    assert.ok(Math.abs(natural(i) * 2 ** (pedal / 12) / pitchOf(i, tuning) - 1) < 1e-9);
  }
  assert.deepEqual([60, 62, 64, 65, 67, 69, 71].map((n) => stringOf(n, TUNINGS[0], true).i), [21, 22, 23, 24, 25, 26, 27]);
});

test('the messages of an MPK mini mk3', () => {
  assert.deepEqual(read([0x90, 60, 100]), { type: 'note', note: 60, strength: force(100) });
  for (const up of [[0x90, 60, 0], [0x80, 60, 64]]) assert.deepEqual(read(up), { type: 'off', note: 60 });
  assert.deepEqual([read([0xb0, 64, 127]).down, read([0xb0, 64, 0]).down], [true, false]);
  for (let p = 0; p < 16; p++) {
    const { type, n, up } = read([0x99, 36 + p, 90]);
    assert.deepEqual([type, n, up], ['chord', p % 8, p < 8 ? 0 : 1], 'bank B is an octave higher');
  }
  assert.equal(read([0x90, 48, 90], { channel: 0, note: 48 }).type, 'chord', 'pads that were learnt');
  KNOBS.forEach((name, k) => assert.deepEqual(read([0xb0, 70 + k, 127]), { type: 'knob', name, value: 1 }));
  assert.equal(read([0xe0, 0, 64]).value, 0);
  assert.equal(read([0xe0, 0, 0]).value, -1);
  for (const other of [[0xf8], [0xfe], [0xb0, 1, 90], [0xd9, 50], [0xc0, 3]]) assert.equal(read(other), null);
  assert.equal(tuningAt(0), TUNINGS[0]);
  assert.equal(tuningAt(1), TUNINGS.at(-1));
  assert.ok(force(1) > 0.1 && force(127) <= 1 && force(40) < force(90));
});
