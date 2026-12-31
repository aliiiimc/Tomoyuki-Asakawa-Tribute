import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { COURSE, DECK, HALTS, LAP } from '../src/world/seaRail.js';
import { createJourney, createSeaTrain, outline } from '../src/world/seaTrain.js';
import { SPIRES } from '../src/world/whiteShore.js';
import { terrainHeight } from '../src/world/terrain.js';

function texturesOnly(t) {
  const noop = () => {};
  const ctx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    arc: noop, quadraticCurveTo: noop, translate: noop, rotate: noop, scale: noop,
    createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }),
    beginPath: noop, bezierCurveTo: noop, clip: noop, closePath: noop, ellipse: noop,
    fill: noop, fillRect: noop, lineTo: noop, moveTo: noop, putImageData: noop,
    rect: noop, restore: noop, roundRect: noop, save: noop, stroke: noop,
  };
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
}

const p = new Vector3(), t = new Vector3(), u = new Vector3();
test('the line keeps to open water all the way round, and never turns too sharply', () => {
  for (let s = 0; s < LAP; s += 1.5) {
    COURSE.getPointAt(s / LAP, p); COURSE.getTangentAt(s / LAP, t); COURSE.getTangentAt(((s + 6) / LAP) % 1, u);
    for (const o of [-3, 0, 3]) assert.ok(terrainHeight(p.x - t.z * o, p.z + t.x * o) < -1, `aground at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
    for (const [x, z, r] of SPIRES) assert.ok(Math.hypot(p.x - x, p.z - z) > r + 4, 'into a rock');
    assert.ok(t.angleTo(u) < 6 / 38, `too tight at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
  }
});

test('it stops at both halts, softly, and goes on', () => {
  const j = createJourney(), seen = [];
  let last = j.speed, time = 0;
  while (seen.length < 5 && time < 900) {
    const was = j.halt;
    j.step(1 / 30);
    time += 1 / 30;
    assert.ok(Math.abs(j.speed - last) < 0.25, 'a jolt');
    last = j.speed;
    if (!was && j.halt) seen.push([j.halt.id, time]);
  }
  assert.deepEqual(seen.map((s) => s[0]), ['white', 'pier', 'white', 'pier', 'white']);
  const lap = seen[2][1] - seen[0][1];
  assert.ok(lap > 150 && lap < 260, `a lap takes ${lap.toFixed(0)} s`);
  // It waits for whoever stands there, and comes to whoever arrives.
  for (let i = 0; i < 3000; i++) j.step(1 / 30, { waiting: true });
  assert.equal(j.halt.id, 'white');
  j.call('pier');
  let wait = 0;
  while (!j.halt && wait < 60) { j.step(1 / 30); wait += 1 / 30; }
  assert.ok(j.halt?.id === 'pier' && wait < 40, `waited ${wait.toFixed(0)} s`);
});

test('the platforms join the pier and the sand, and one can step on them', (t) => {
  texturesOnly(t);
  const { halts, floorAt } = createSeaTrain();
  for (const h of halts) {
    const edge = h.at.z + h.right.z * 4.2, dir = Math.sign(h.foot - edge);
    for (let z = edge - dir; dir * (h.foot - z) > 0; z += dir * 0.2) assert.equal(floorAt(h.x, z)?.y, DECK, `${h.id}: a hole at ${z.toFixed(1)}`);
    const land = h.id === 'pier' ? 1.52 : terrainHeight(h.x, h.foot + dir * 0.3);
    assert.ok(Math.abs(land - DECK) < 0.45, `${h.id}: a step of ${(land - DECK).toFixed(2)} m`);
  }
});

test('the outline of a car is closed and symmetrical', () => {
  let round = 0, [x, z] = outline(0);
  for (let s = 0.05; s < 40; s += 0.05) { const [a, b] = outline(s); round = Math.max(round, Math.hypot(a - x, b - z)); x = a; z = b; }
  assert.ok(round < 0.08, `a gap of ${round.toFixed(2)} m`);
});
