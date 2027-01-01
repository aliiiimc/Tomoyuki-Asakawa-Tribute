import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The one rule every sound of an instrument obeys: no hand, no note.
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('only the players reach the strings and the keys', () => {
  const main = read('../src/main.js'), players = read('../src/player/harpist.js') + read('../src/player/pianist.js');
  assert.doesNotMatch(main, /audio\.(string|strike|pluck|chime)\(/, 'main.js plays an instrument by itself');
  assert.match(players, /audio\.string\(/);
  assert.match(players, /audio\.strike\(/);
});

test('the garden has no tuned sound of its own', () => {
  assert.doesNotMatch(read('../src/audio/gardenSound.js'), /chime|BELLS|ping/);
});
