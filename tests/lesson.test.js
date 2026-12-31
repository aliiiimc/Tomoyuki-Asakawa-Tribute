import test from 'node:test';
import assert from 'node:assert/strict';
import { createExample, createLesson, stepsOf } from '../src/player/lesson.js';
import { PIECES } from '../src/data/pieces/index.js';
import { STRINGS, TUNINGS } from '../src/audio/harpVoice.js';
import { stringOf } from '../src/player/midi.js';

// An exercise, not music: enough to try everything the lesson does.
const EXERCISE = {
  id: 'exercise', title: 'Exercise', beats: 3, tempo: 60, pedals: TUNINGS[0].pedals, sections: [{ name: 'A', bar: 1 }, { name: 'B', bar: 3 }],
  notes: [[0, 3, 43, 'l'], [1, 2, 59, 'r'], [1, 2, 62, 'r'], [1, 1, 78, 'm'], [2, 1, 81, 'm'], [3, 3, 50, 'l'], [3, 1, 74, 'm'], [6, 3, 43, 'l'], [6, 1, 55, 'r'], [6, 2, 79, 'm'], [8, 1, 78, 'm']],
};

test('played from end to end, a lesson gives back the music as it is written', () => {
  for (const piece of [EXERCISE, ...PIECES]) for (const level of ['melody', 'both']) {
    const lesson = createLesson(piece, level), heard = [], fold = (n) => 60 + n % 12; // everything in one octave
    let guard = 0;
    while (!lesson.done && guard++ < 1e5) {
      const at = lesson.step.start;
      heard.push(...lesson.hear(fold(lesson.waiting.at(-1))).map((n) => `${at}:${n}`));
    }
    const wanted = piece.notes.filter((n) => level === 'both' || n[3] === 'm').map(([start, , note]) => `${start}:${note}`);
    assert.deepEqual(heard.sort(), wanted.sort());
  }
});

test('it waits, forgives a wrong note, and takes a chord in any order', () => {
  const lesson = createLesson(EXERCISE);
  assert.equal(lesson.hear(44), null);
  assert.equal(lesson.index, 0);
  assert.deepEqual(lesson.hear(43), [43]);
  assert.deepEqual(lesson.hear(66), [78], 'an octave lower counts, and sounds as written');
  assert.equal(lesson.hear(78), null, 'already played');
  assert.equal(lesson.index, 1);
  lesson.hear(62); lesson.hear(59);
  assert.equal(lesson.index, 2);
  lesson.from(3);
  assert.deepEqual([lesson.step.start, lesson.section], [6, 1]);
  // One key is enough for the same letter in two octaves.
  assert.deepEqual(lesson.hear(67), [43, 55, 79]);
});

test('the example keeps time and stops at the end', () => {
  const lesson = createLesson(EXERCISE, 'both'), out = [];
  const example = createExample(lesson, (note, v, delay, seconds) => out.push([note, now + delay, seconds]));
  let now = -0.15, frames = 0;
  for (;;) { now += 1 / 30; if (!example.update(1 / 30) || frames++ > 1000) break; }
  assert.equal(out.length, EXERCISE.notes.length);
  for (const [k, [start, length, note]] of stepsOf(EXERCISE).flatMap((s) => s.notes.map((n) => [s.start, n.length, n.note])).entries()) assert.ok(out[k][0] === note && Math.abs(out[k][1] - start) < 0.002 && out[k][2] === length);
  assert.equal(lesson.index, 0, 'one is left where one was');
});

test('every piece can be played on both instruments, and its bars add up', () => {
  for (const p of [EXERCISE, ...PIECES]) {
    assert.ok(p.id && p.title && p.beats && p.tempo && p.pedals.length === 7 && p.sections[0].bar === 1);
    for (const [start, length, note, part] of p.notes) {
      assert.ok(start >= 0 && length > 0 && 'mrl'.includes(part));
      const found = stringOf(note, p);
      assert.ok(found && found.i < STRINGS, `${p.id}: ${note} is not on the harp`);
    }
    // One pedal cannot be in two places at once.
    for (const s of stepsOf(p)) {
      const pedals = new Map();
      for (const { note } of s.notes) { const { i, pedal } = stringOf(note, p); assert.ok(!pedals.has(i % 7) || pedals.get(i % 7) === pedal, `${p.id}, bar ${s.bar}: two pedals`); pedals.set(i % 7, pedal); }
    }
  }
});
