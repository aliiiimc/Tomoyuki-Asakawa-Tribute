import test from 'node:test';
import assert from 'node:assert/strict';
import { U } from '../src/engine/uniforms.js';
import { waveHeightAt } from '../src/scene/seaField.js';
import { LANDMARKS, surfaceType, terrainHeight } from '../src/world/terrain.js';
import { DINGHY, DRIFTWOOD, SIGN, SPIRES, WALNUTS, WHITE_TRAIL, atWhiteShore, whiteGround, whiteZ } from '../src/world/whiteShore.js';

test('the path goes down to the white shore, and never back up by more than a step', () => {
  const heights = [];
  for (let i = 1; i < WHITE_TRAIL.length; i++) for (let k = 0; k < 20; k++) {
    const [ax, az] = WHITE_TRAIL[i - 1], [bx, bz] = WHITE_TRAIL[i];
    heights.push(terrainHeight(ax + (bx - ax) * k / 20, az + (bz - az) * k / 20));
  }
  const top = Math.max(...heights);
  assert.ok(top > 12 && heights.at(-1) < 1.4, `${top} to ${heights.at(-1)}`);
  let low = Infinity;
  for (const h of heights.slice(heights.indexOf(top))) { assert.ok(h < low + 0.35, 'it climbs again'); low = Math.min(low, h); }
});

test('sand to the edge, pale water over a long shelf, then the open sea', () => {
  for (let x = -12; x <= 60; x += 4) {
    const z = whiteZ(x);
    assert.ok(Math.abs(terrainHeight(x, z)) < 0.25, `waterline at ${x}`);
    assert.match(surfaceType(x, z - 6, terrainHeight(x, z - 6)), /sand|path/);
    if (x < 48) assert.ok(terrainHeight(x, z + 40) > -5, `no shelf at ${x}`);
    assert.ok(terrainHeight(x, z + 120) < -7, `no depth at ${x}`);
    // Nothing breaks the horizon in front of the beach.
    for (let far = 20; far < 110; far += 3) assert.ok(terrainHeight(x, z + far) < 0.05 || SPIRES.some(([sx, sz, r]) => Math.hypot(x - sx, z + far - sz) < r * 1.3));
  }
  assert.ok(SPIRES.every(([x]) => x < 0), 'the spires keep to one side');
});

test('what lies on the sand lies on dry sand', () => {
  for (const { x, z } of [DINGHY, DRIFTWOOD, SIGN, ...WALNUTS.map(([x, z]) => ({ x, z }))]) {
    assert.ok(terrainHeight(x, z) > 0.12 && whiteGround(x, z) > 0.9, `${x}, ${z}`);
  }
});

test('the silence of the shore begins on the way down and stays there', () => {
  for (const { id, pos: [x, , z] } of LANDMARKS) assert.equal(atWhiteShore(x, z), 0, id);
  let last = 0;
  for (const [x, z] of WHITE_TRAIL) { const k = atWhiteShore(x, z); assert.ok(k >= last - 1e-9); last = k; }
  assert.ok(last > 0.99);
});

test('on both sides of the island the swell comes in from the open sea', () => {
  U.uWaveHeight.value = 1; U.uChop.value = 0.3; U.uTremble.value = 0;
  const along = (x, z, step) => {
    // Which way the pattern has moved after a quarter of a second.
    const n = 60, at = (time) => { U.uWaveTime.value = time; return Array.from({ length: n + 9 }, (_, i) => waveHeightAt(x, z + i * step)); };
    let sum = 0;
    for (let t = 3; t < 60; t += 1.7) { const a = at(t), b = at(t + 0.25); for (let i = 4; i < n; i++) sum += (b[i] - a[i]) * (a[i + 1] - a[i - 1]); }
    return -Math.sign(sum); // + when it travels towards larger z
  };
  assert.equal(along(-60, -260, 1), 1, 'to the north');
  assert.equal(along(20, 380, 1), -1, 'to the south');
});
