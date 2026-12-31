import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE, PRESETS } from '../src/data/moods.js';
import { COLOR_KEYS } from '../src/engine/uniforms.js';
import { createGovernor } from '../src/render/governor.js';
import { LOOKS, createPacer, densityFor, loadLook } from '../src/render/looks.js';
import { createGrassField } from '../src/world/grassField.js';
import { PerspectiveCamera, Vector3 } from 'three';
import { createGroundGeometry, terrainHeight } from '../src/world/terrain.js';

test('every mood only uses known keys, with the type the shaders expect', () => {
  for (const [name, mood] of Object.entries(PRESETS)) {
    for (const [key, value] of Object.entries(mood)) {
      if (key === 'label') continue;
      assert.ok(key in BASE, `${name}.${key} is not declared in BASE`);
      if (COLOR_KEYS.includes(key)) assert.match(value, /^#[0-9a-f]{6}$/i, `${name}.${key}`);
      else assert.ok(Number.isFinite(value), `${name}.${key}`);
    }
  }
  for (const key of COLOR_KEYS) assert.match(BASE[key], /^#[0-9a-f]{6}$/i, key);
});

test('the frame-rate governor steps down when slow and never pulses', () => {
  const levels = [];
  const governor = createGovernor({ onChange: (level) => levels.push(level) });
  let now = 1;
  const run = (ms, frames) => { for (let i = 0; i < frames; i++) governor.tick(now += ms); };
  run(16, 1000);
  assert.deepEqual(levels, [], 'sixty frames a second need no help');
  run(40, 2000);
  assert.deepEqual(levels, [1, 2, 3]);
  for (let i = 0; i < 5; i++) { run(8, 400); run(40, 400); }
  assert.deepEqual(levels, [1, 2, 3], 'and stays there');
});

test('a calm pace of thirty is not mistaken for a slow machine', () => {
  const governor = createGovernor({ onChange: () => assert.fail('changed') });
  for (let i = 0, now = 1; i < 3000; i++) governor.tick(now += 33.4, 30);
});

test('the picture keeps to its budget and its pace', () => {
  const [light, balanced, finest] = LOOKS;
  for (const [w, h] of [[1440, 900], [1280, 720], [2560, 1440], [390, 844]]) {
    const at = (look) => densityFor(look, w, h, 1.5) ** 2 * w * h;
    assert.ok(at(light) <= light.pixels * 1.001 && at(balanced) <= balanced.pixels * 1.001 && densityFor(finest, w, h, 1.5) === 1.5);
  }
  assert.equal(loadLook({ getItem: () => 'nonsense' }).id, 'balanced');
  assert.equal(loadLook({ getItem: () => { throw new Error('sandbox'); } }).id, 'balanced');
  for (const [screen, rate, most] of [[60, 30, 31], [60, 60, 61], [120, 60, 61], [120, 30, 31]]) {
    const pacer = createPacer();
    let n = 0;
    for (let i = 0; i < screen * 10; i++) n += pacer.due(i * 1000 / screen + (i % 3) * 0.4, rate);
    assert.ok(n / 10 >= rate - 1 && n / 10 <= most, `${n / 10} pictures a second for ${rate} on a ${screen} Hz screen`);
  }
});

test('grass is only left out where the eye cannot see it', () => {
  const field = createGrassField(), camera = new PerspectiveCamera(60, 1.6, 0.15, 16000), all = field.group.children.reduce((n, m) => n + m.userData.count, 0);
  const v = new Vector3();
  let kept = 0, views = 0;
  for (const [x, z] of [[-48, 40], [-90, 70], [20, 60], [-20.3, 101.7]]) for (let k = 0; k < 8; k++) {
    camera.position.set(x, terrainHeight(x, z) + 1.7, z);
    camera.rotation.set(-0.1 * (k % 3), k * Math.PI / 4, 0, 'YXZ');
    field.update(camera.position, camera);
    if (!field.group.visible) continue;
    views++;
    for (const m of field.group.children) {
      if (m.visible) { kept += m.geometry.instanceCount; continue; }
      const { box } = m.userData, seed = m.geometry.attributes.aSeed;
      for (let i = 0; i < seed.count; i += 7) {
        const w = (s, e) => { const d = s * box - e + box / 2; return e + d - Math.floor(d / box) * box - box / 2; };
        const gx = w(seed.getX(i), x), gz = w(seed.getY(i), z);
        if (Math.hypot(gx - x, gz - z) > box * 0.485) continue;
        v.set(gx, terrainHeight(gx, gz) + 0.2, gz).project(camera);
        assert.ok(!(v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1), `a tuft vanished at ${gx.toFixed(1)}, ${gz.toFixed(1)}`);
      }
    }
  }
  assert.ok(views > 8 && kept / views < all * 0.5, `still draws ${Math.round(100 * kept / views / all)} % of the tufts`);
});

test('a forced quality is left alone', () => {
  const governor = createGovernor({ enabled: false, onChange: () => assert.fail('changed') });
  for (let now = 1; now < 40000; now += 50) governor.tick(now);
});

test('the relaxed ground shading stays finite and faces up on the turf', () => {
  const { normal, aBiome } = createGroundGeometry().attributes;
  for (let i = 0; i < normal.count; i++) {
    assert.ok(Number.isFinite(normal.getX(i) + normal.getY(i) + normal.getZ(i)));
    if (aBiome.getY(i) > 0.95) assert.ok(normal.getY(i) > 0.3);
  }
});
