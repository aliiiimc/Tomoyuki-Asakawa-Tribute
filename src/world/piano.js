import * as THREE from 'three';
import { modeller, CLOTH, LACQUER, METAL, PAINT, TIMBER } from './kit.js';
import { HIGH, LOW } from '../audio/pianoVoice.js';

// An old low upright, its back to the window: whoever plays it looks at the
// sea over the lid. Its own frame: x along the keys, z towards the player.
const WIDE = 1.46, KEY = 0.0235, BED = 0.725;
const BLACK = new Set([1, 3, 6, 8, 10]);
/** Where a key lies along the keyboard, in metres from its middle. */
export function keyAt(note) {
  let white = 0;
  for (let n = LOW; n < note; n++) if (!BLACK.has(n % 12)) white++;
  return (white - 26 + (BLACK.has(note % 12) ? 0 : 0.5)) * KEY;
}

function casework() {
  const m = modeller(88), WALNUT = [0.33, 0.145, 0.070], DEEP = [0.26, 0.108, 0.052], BRASS = [0.86, 0.62, 0.26];
  // Carcass: two cheeks, a panelled front, the lid that hangs over a little.
  m.ink(WALNUT, LACQUER);
  for (const s of [-1, 1]) {
    m.box(0.045, 0.97, 0.38, s * (WIDE / 2 - 0.0225), 0.485, -0.17, 0, 0, 0, 0.008);
    m.box(0.045, 0.12, 0.27, s * (WIDE / 2 - 0.0225), 0.735, 0.115, 0, 0, 0, 0.012);
    m.turn([[0.034, 0], [0.036, 0.03], [0.024, 0.06], [0.022, 0.30], [0.030, 0.42], [0.022, 0.50], [0.034, 0.62], [0.036, 0.655]], s * (WIDE / 2 - 0.05), 0.02, 0.185, 16);
    m.box(0.09, 0.05, 0.30, s * (WIDE / 2 - 0.045), 0.025, 0.09, 0, 0, 0, 0.012);
  }
  m.box(WIDE + 0.05, 0.028, 0.43, 0, 0.984, -0.165, 0, 0, 0, 0.011);
  m.box(WIDE - 0.09, 0.62, 0.02, 0, 0.36, -0.005, 0, 0, 0, 0.004);
  m.box(WIDE - 0.09, 0.20, 0.018, 0, 0.862, -0.012, 0, -0.10, 0, 0.004);
  m.box(WIDE, 0.05, 0.30, 0, 0.680, 0.10, 0, 0, 0, 0.012);
  m.box(WIDE - 0.09, 0.022, 0.03, 0, 0.722, 0.222, 0, 0, 0, 0.006);
  m.box(WIDE - 0.02, 0.05, 0.05, 0, 0.03, 0.02, 0, 0, 0, 0.01);
  // The fall, folded back above the keys.
  m.box(WIDE - 0.095, 0.105, 0.016, 0, 0.812, 0.012, 0, -0.16, 0, 0.006);
  // Fielded panels, a thread of brass, a strip of red felt behind the keys.
  m.ink(DEEP, LACQUER);
  for (const x of [-0.45, 0, 0.45]) m.box(0.40, 0.44, 0.014, x, 0.36, 0.008, 0, 0, 0, 0.006);
  m.ink(BRASS, METAL).box(WIDE - 0.14, 0.003, 0.003, 0, 0.845, 0.024, 0, 0, 0, 0.001);
  m.box(0.10, 0.012, 0.004, 0, 0.812, 0.026, 0, -0.16, 0, 0.001);
  m.ink([0.42, 0.035, 0.040], CLOTH).box(WIDE - 0.10, 0.012, 0.010, 0, BED + 0.018, 0.036, 0, 0, 0, 0.002);
  // Two brass arms for candles, as on every parlour piano; the candles are half burnt.
  for (const s of [-1, 1]) {
    m.ink(BRASS, METAL).orb(0.020, s * 0.56, 0.885, 0.006, 1, 1, 0.5, 8);
    m.tube([[s * 0.56, 0.885, 0.01], [s * 0.60, 0.868, 0.06], [s * 0.615, 0.875, 0.10], [s * 0.605, 0.900, 0.112]], 0.0045, 0.004, 7, 14);
    m.turn([[0.004, 0], [0.026, 0.004], [0.028, 0.008], [0.011, 0.012], [0.012, 0.030], [0.010, 0.032]], s * 0.605, 0.898, 0.112, 16);
    m.ink([0.86, 0.80, 0.66], PAINT).rod(0.0095, 0.009, s > 0 ? 0.075 : 0.055, s * 0.605, s > 0 ? 0.965 : 0.955, 0.112);
    m.ink([0.05, 0.04, 0.04], PAINT).rod(0.0012, 0.0008, 0.012, s * 0.605, s > 0 ? 1.007 : 0.987, 0.112);
  }
  // The desk and the sheets on it, read so often that their corners curl.
  m.ink(DEEP, LACQUER).box(0.62, 0.012, 0.030, 0, 0.872, 0.028, 0, 0, 0, 0.004).box(0.56, 0.17, 0.008, 0, 0.955, 0.006, 0, -0.17, 0, 0.003);
  for (const s of [-1, 1]) {
    m.ink([0.80, 0.76, 0.66], PAINT).sheet(8, 6, (u, v) => [s * (0.004 + u * 0.205), 0.879 + v * 0.262, 0.027 - v * 0.040 + 0.012 * Math.sin(u * 2.6) + 0.02 * Math.max(0, u - 0.8) * v]);
    m.ink([0.20, 0.17, 0.15], PAINT);
    for (let line = 0; line < 5; line++) for (let k = 0; k < 5; k++) m.sheet(6, 1, (u, v) => {
      const q = 0.08 + u * 0.84, y = 0.10 + line * 0.18 + k * 0.016 + v * 0.0028;
      return [s * (0.004 + q * 0.205), 0.879 + y * 0.262, 0.0295 - y * 0.040 + 0.012 * Math.sin(q * 2.6) + 0.02 * Math.max(0, q - 0.8) * y];
    });
  }
  // Pedals.
  m.ink(BRASS, METAL);
  for (const x of [-0.055, 0.055]) m.tube([[x, 0.06, 0.02], [x, 0.062, 0.09], [x * 1.05, 0.05, 0.145]], (t) => 0.007 + 0.009 * t, 0, 8, 8);
  // A stool with a worn velvet seat, set well back.
  m.at(0, 0, 0.62, () => {
    m.ink(WALNUT, LACQUER).box(0.52, 0.035, 0.31, 0, 0.462, 0, 0, 0, 0, 0.008).box(0.46, 0.05, 0.25, 0, 0.425, 0, 0, 0, 0, 0.006);
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.rod(0.013, 0.020, 0.41, a * 0.215, 0.205, b * 0.115, 0, b * 0.05, -a * 0.05);
    m.ink([0.16, 0.24, 0.20], CLOTH).add(new THREE.SphereGeometry(1, 20, 10).scale(0.255, 0.040, 0.150), 0, 0.482, 0);
  });
  return m.build();
}

function keyboard() {
  const m = modeller(21);
  for (let n = LOW; n <= HIGH; n++) {
    const x = keyAt(n);
    if (BLACK.has(n % 12)) m.ink([0.028, 0.026, 0.030], LACQUER).box(0.0112, 0.022, 0.092, x, BED + 0.022, 0.091, 0, 0, 0, 0.0025);
    // Ivory does not yellow evenly.
    else m.ink([0.80 - 0.035 * m.rand(), 0.765 - 0.04 * m.rand(), 0.66 - 0.05 * m.rand()], LACQUER).box(KEY - 0.0011, 0.019, 0.150, x, BED + 0.0085, 0.120, 0, 0, 0, 0.0018);
  }
  const g = m.build(), count = g.attributes.position.count, each = count / (HIGH - LOW + 1);
  g.setAttribute('aKey', new THREE.Float32BufferAttribute(Float32Array.from({ length: count }, (_, i) => Math.floor(i / each)), 1));
  return g;
}

/** `inked` gives a material of the room; with `keys`, one whose keys go down and light up. */
export function createPiano(inked) {
  const group = new THREE.Group(), uKeys = { value: Array.from({ length: HIGH - LOW + 1 }, () => new THREE.Vector2()) };
  group.name = 'Piano';
  const wood = new THREE.Mesh(casework(), inked());
  wood.name = 'Piano · case';
  const keys = new THREE.Mesh(keyboard(), inked(uKeys));
  keys.name = 'Piano · keys';
  group.add(wood, keys);
  const goal = new Float32Array(uKeys.value.length), mark = new Float32Array(uKeys.value.length);
  let moving = false;
  return {
    group,
    press(note, down) { goal[note - LOW] = down ? 1 : 0; moving = true; },
    /** Lights the keys to play next, and no others. */
    show(notes) {
      mark.fill(0);
      for (const n of notes) if (n >= LOW && n <= HIGH) mark[n - LOW] = 1;
      moving = true;
    },
    update(dt) {
      if (!moving) return;
      moving = false;
      uKeys.value.forEach((k, i) => {
        k.x += (goal[i] - k.x) * Math.min(1, dt * (goal[i] ? 60 : 26));
        k.y += (mark[i] - k.y) * Math.min(1, dt * 14);
        if (Math.abs(goal[i] - k.x) + Math.abs(mark[i] - k.y) > 0.002) moving = true;
      });
    },
  };
}
