import * as THREE from 'three';
import { U } from '../engine/uniforms.js';
import { COMMON_UNIFORMS, FOG, NOISE, SKY } from '../gl/chunks.js';
import { waveHeightAt } from '../scene/seaField.js';
import { MIRROR, SHADOW, onLayers } from '../render/layers.js';
import { modeller, BARK, CLOTH, GLOW, LACQUER, METAL, PAINT, TIMBER } from './kit.js';
import { craftMaterial, craftVariant } from './craft.js';
import { COURSE, DECK, HALTS, LAP, PIER_END } from './seaRail.js';
import { terrainHeight } from './terrain.js';

// Two old cars that go round the island on the sea. A homage to the most silent
// train in cinema; drawn for this shore, with a wave on its brow. In the frame
// of a car: -z is ahead, +x the side of the island and of the platforms, and y
// starts at the floor.
const HALF = 1.32, LONG = 6.35, NOSE = 1.25, GAP = 13.3; // half width, half length, how round the ends are, from car to car
const RED = [0.30, 0.058, 0.036], CREAM = [0.80, 0.60, 0.30], ROOF = [0.21, 0.052, 0.040], VELVET = [0.200, 0.012, 0.022], BRASS = [0.86, 0.62, 0.26], DARK = [0.045, 0.036, 0.034];

// The outline of a car, walked round from the middle of its left side.
const STRAIGHT = 2 * (LONG - NOSE);
const END = (() => { const pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = 2 / 2.7; pts.push([-Math.sign(c) * Math.abs(c) ** q * HALF, -(LONG - NOSE) - s ** q * NOSE]); } return pts; })();
const ENDS = END.reduce((sum, p, i) => { sum.push(i ? sum[i - 1] + Math.hypot(p[0] - END[i - 1][0], p[1] - END[i - 1][1]) : 0); return sum; }, []);
const ARC = ENDS.at(-1), ROUND = 2 * (STRAIGHT + ARC);
/** x, z and the way the wall faces, `s` metres along the outline from the left rear corner. */
export function outline(s) {
  s = ((s % ROUND) + ROUND) % ROUND;
  const back = s >= STRAIGHT + ARC;
  if (back) s -= STRAIGHT + ARC;
  let x, z, face;
  if (s <= STRAIGHT) { x = -HALF; z = STRAIGHT / 2 - s; face = -Math.PI / 2; }
  else {
    const d = s - STRAIGHT;
    let i = 1;
    while (i < 60 && ENDS[i] < d) i++;
    const [ax, az] = END[i - 1], [bx, bz] = END[i], k = (d - ENDS[i - 1]) / (ENDS[i] - ENDS[i - 1]);
    x = ax + (bx - ax) * k; z = az + (bz - az) * k;
    face = Math.atan2(bz - az, ax - bx); // outward
  }
  return back ? [-x, -z, face + Math.PI] : [x, z, face];
}
// Openings, by their middle and width along each half of the outline.
const DOORS = [2.0, STRAIGHT - 2.0], PANES = [];
for (let k = 0; k < 6; k++) PANES.push([3.12 + (STRAIGHT - 6.24) * k / 5, 0.67]);
PANES.push([0.72, 0.78], [STRAIGHT - 0.72, 0.78]);
for (const k of [-1, 0, 1]) PANES.push([STRAIGHT + ARC / 2 + k * 0.93, k ? 0.78 : 0.86]);

function car() {
  const m = modeller(631), WALL = 0.055;
  const wall = (s, w, h, y, d = WALL, out = 0, bevel = 0.006) => { const [x, z, a] = outline(s), o = out - d / 2; m.box(w, h, d, x + Math.sin(a) * o, y, z + Math.cos(a) * o, a, 0, 0, bevel); };
  const both = (s, ...rest) => { wall(s, ...rest); wall(s + ROUND / 2, ...rest); };
  const isDoor = (s) => DOORS.some((d) => Math.abs(s - d) < 0.50);
  // Tongue and groove, brick red, from the skirt to the sill.
  const N = Math.round(ROUND / 2 / 0.205), step = ROUND / 2 / N;
  for (let i = 0; i < N; i++) {
    const s = (i + 0.5) * step;
    if (isDoor(s)) continue;
    m.ink(RED, LACQUER, { jitter: 0.09 });
    both(s, step + 0.004, 1.83, -0.035);
  }
  // Rails of cream and brass that run all round, and the fascia over the windows:
  // one length for each side, short pieces only where the ends turn.
  const band = (h, y, d, out, bevel) => {
    both(STRAIGHT / 2, STRAIGHT + 0.02, h, y, d, out, bevel);
    for (let i = 0; i < 16; i++) both(STRAIGHT + (i + 0.5) * ARC / 16, ARC / 16 + 0.03, h, y, d, out, bevel);
  };
  m.ink(CREAM, LACQUER);
  band(0.075, 0.905, 0.085, 0.018);
  band(0.26, 1.93, 0.07, 0.006);
  m.ink(DARK, METAL);
  band(0.05, -0.955, 0.08, 0.014);
  m.ink(BRASS, METAL);
  band(0.014, 0.957, 0.09, 0.022, 0.003);
  // Pillars: whatever is left between the panes.
  const cuts = PANES.map(([c, w]) => [c - w / 2, c + w / 2]).concat(DOORS.map((d) => [d - 0.47, d + 0.47])).sort((a, b) => a[0] - b[0]);
  m.ink(CREAM, LACQUER);
  for (let k = 0; k < cuts.length; k++) {
    const from = cuts[k][1], to = k + 1 < cuts.length ? cuts[k + 1][0] : ROUND / 2 + cuts[0][0], w = to - from, bits = Math.max(1, Math.ceil(w / 0.14));
    for (let q = 0; q < bits; q++) both(from + (q + 0.5) * w / bits, w / bits + 0.006, 0.88, 1.38, 0.06);
  }
  for (const [c, w] of PANES) {
    const bits = c > STRAIGHT ? 4 : 1;
    for (let q = 0; q < bits; q++) for (const y of [0.965, 1.785]) both(c - w / 2 + (q + 0.5) * w / bits, w / bits + 0.01, 0.045, y, 0.05);
    if (c < STRAIGHT) both(c, w, 0.022, 1.50, 0.03, -0.012); // the sash
  }
  // Doors, cream, with a tall pane.
  for (const d of DOORS) {
    m.ink(CREAM, LACQUER);
    both(d, 0.90, 0.98, 0.40, 0.045, -0.012);
    for (const e of [-0.39, 0.39]) both(d + e, 0.13, 0.94, 1.36, 0.045, -0.012);
    both(d, 0.90, 0.10, 1.80, 0.045, -0.012);
    m.ink(RED, LACQUER);
    both(d, 0.62, 0.62, 0.36, 0.02, 0.0);
    both(d, 1.02, 0.86, -0.52, 0.05);
    for (const e of [-0.53, 0.53]) both(d + e, 0.17, 1.83, -0.035, 0.05);
    m.ink(BRASS, METAL);
    both(d + 0.33, 0.025, 0.16, 0.98, 0.03, 0.022, 0.006);
    m.ink(DARK, METAL);
    both(d, 0.92, 0.035, -0.22, 0.24, 0.20);
  }
  // The roof is a shallow boat turned over; the ceiling follows it inside.
  const dome = (y, high, grow) => m.sheet(110, 7, (u, v) => { const [x, z] = outline(u * ROUND), k = 1 - v; return [x * k * grow, y + high * (1 - k ** 3.2), (Math.abs(z) > LONG - NOSE ? Math.sign(z) * (LONG - NOSE) + (z - Math.sign(z) * (LONG - NOSE)) * k : z) * (0.35 + 0.65 * k ** 0.25) * grow, u * 30, v]; });
  m.ink(ROOF, LACQUER);
  dome(2.05, 0.47, 1.045);
  m.ink([0.74, 0.62, 0.42], PAINT);
  dome(1.98, 0.36, 0.95);
  m.ink(ROOF, LACQUER);
  for (let k = 0; k < 5; k++) m.box(0.42, 0.13, 0.95, 0, 2.55, (k - 2) * 2.05, 0, 0, 0, 0.035);
  m.ink(DARK, METAL).tube([[0.62, 2.50, -4.4], [0.62, 2.56, -2], [0.62, 2.56, 2], [0.62, 2.50, 4.4]], 0.022, 0.022, 6, 12);
  // Floor, long velvet benches with their brass feet, straps, three globes.
  m.ink([0.34, 0.19, 0.10], TIMBER, { jitter: 0.1 });
  for (let k = 0; k < 11; k++) m.box(0.225, 0.05, 2 * LONG - 0.7, (k - 5) * 0.232, -0.026, 0, 0, 0, 0, 0.004);
  const bench = 5.9;
  for (const e of [-1, 1]) {
    m.ink(VELVET, CLOTH);
    for (let k = 0; k < 8; k++) {
      const z = (k - 3.5) * bench / 8;
      m.box(0.46, 0.15, bench / 8 - 0.012, e * 1.005, 0.40, z, 0, 0, 0, 0.055);
      m.box(0.13, 0.46, bench / 8 - 0.012, e * 1.175, 0.665, z, 0, 0, e * -0.10, 0.05);
    }
    m.ink([0.30, 0.15, 0.075], LACQUER).box(0.40, 0.30, bench, e * 1.03, 0.16, 0, 0, 0, 0, 0.01);
    for (const z of [-bench / 2 - 0.03, bench / 2 + 0.03]) m.box(0.50, 0.42, 0.045, e * 1.0, 0.50, z, 0, 0, 0, 0.015);
    m.ink(BRASS, METAL);
    for (const z of [-bench / 2 - 0.03, bench / 2 + 0.03]) m.rod(0.016, 0.016, 1.62, e * 0.76, 1.20, z);
    m.tube([[e * 0.70, 1.86, -4.4], [e * 0.70, 1.86, 0], [e * 0.70, 1.86, 4.4]], 0.013, 0.013, 6, 6);
    for (let k = 0; k < 13; k++) {
      const z = (k - 6) * 0.62;
      m.ink([0.32, 0.20, 0.11], CLOTH).box(0.022, 0.20, 0.006, e * 0.70, 1.755, z);
      m.ink([0.78, 0.72, 0.60], PAINT).ring(0.052, 0.009, e * 0.70, 1.60, z, 0, 0, 0, Math.PI * 2, 6, 16);
    }
  }
  for (const z of [-3.4, 0, 3.4]) {
    m.ink(BRASS, METAL).turn([[0.10, 0], [0.105, 0.02], [0.05, 0.035], [0.04, 0.06]], 0, 2.20, z, 16);
    m.ink([1.3, 0.95, 0.55], GLOW).orb(0.115, 0, 2.13, z, 1, 0.85, 1, 12);
  }
  // Below: frame, bogies, wheels that the sea hides, buffers.
  m.ink(DARK, METAL).box(1.9, 0.20, 2 * LONG - 1.6, 0, -0.60, 0, 0, 0, 0, 0.03);
  for (const z of [-4.2, 4.2]) {
    for (const x of [-0.80, 0.80]) {
      m.box(0.10, 0.22, 2.3, x, -0.86, z, 0, 0, 0, 0.03);
      for (const w of [-0.85, 0.85]) m.rod(0.36, 0.36, 0.11, x * 0.94, -0.93, z + w, 0, 0, Math.PI / 2, 20);
    }
  }
  for (const e of [-1, 1]) for (const x of [-0.52, 0.52]) m.rod(0.045, 0.045, 0.42, x, -0.52, e * (LONG + 0.06), 0, Math.PI / 2).rod(0.13, 0.13, 0.035, x, -0.52, e * (LONG + 0.28), 0, Math.PI / 2, 0, 18);
  // On the brow, a board with three waves; a lamp on either side of it.
  for (const e of [0, Math.PI]) m.at(0, 0, 0, () => {
    const z = -LONG - 0.012;
    m.ink(DARK, LACQUER).box(0.52, 0.62, 0.05, 0, 0.42, z, 0, 0, 0, 0.012);
    m.ink([0.58, 0.115, 0.070], LACQUER).box(0.45, 0.55, 0.05, 0, 0.42, z - 0.008, 0, 0, 0, 0.008);
    m.ink(BRASS, METAL);
    for (let k = 0; k < 3; k++) m.tube(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [(u - 0.5) * 0.34, 0.57 - k * 0.15 + 0.034 * Math.sin(u * Math.PI * 4 + k), z - 0.036]; }), 0.011, 0.011, 6, 30);
    m.ink(DARK, METAL);
    for (const x of [-0.72, 0.72]) m.rod(0.085, 0.10, 0.16, x, 0.42, z + 0.09, 0, Math.PI / 2, 0, 18);
  }, { ry: e });
  return m.build();
}

const cabin = () => {
  const material = craftVariant({ uniforms: { uCabin: { value: 0 } } });
  material.defines = { CABIN: 1 };
  return material;
};

// ---- the wake: two ribbons of foam that climb the skirt and open behind ----
const wakeVert = /* glsl */ `
attribute float aFoam;
varying vec3 vWorld;
varying float vFoam;
void main(){ vWorld = position; vFoam = aFoam; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }
`;
const wakeFrag = /* glsl */ `
${COMMON_UNIFORMS}
${NOISE}
${SKY}
${FOG}
varying vec3 vWorld;
varying float vFoam;
void main(){
  float a = vnoise(vWorld.xz * 2.1 + uTime * vec2(0.22, -0.16)), b = vnoise(vWorld.xz * 6.3 - uTime * vec2(0.31, 0.12)), c = vnoise(vWorld.xz * 15.0);
  float lace = smoothstep(1.02 - vFoam * 0.86, 1.18 - vFoam * 0.62, a * 0.50 + b * 0.32 + c * 0.18 + vFoam * 0.42);
  vec3 light = uSkyHorizon * 0.50 + uSkyTop * 0.34 + (uMoonColor * 0.34 + uGlow * 0.10) * (0.35 + 0.65 * uSunPower);
  gl_FragColor = vec4(applyFog(light * (0.82 + 0.25 * c), vWorld), lace * smoothstep(0.0, 0.12, vFoam) * 0.92);
}
`;

function track() {
  // Eight metres of line: rails that the swell covers and uncovers, sleepers, two posts.
  const m = modeller(88), L = 8.1;
  m.ink([0.30, 0.24, 0.20], METAL);
  for (const x of [-0.72, 0.72]) m.box(0.07, 0.12, L, x, -0.02, 0, 0, 0, 0, 0.012);
  m.ink([0.13, 0.095, 0.07], TIMBER, { jitter: 0.2 });
  for (let k = 0; k < 9; k++) m.box(2.3, 0.14, 0.24, 0, -0.15, (k - 4) * L / 9);
  for (const x of [-0.85, 0.85]) m.box(0.2, 0.22, L, x, -0.33, 0);
  m.ink([0.11, 0.085, 0.065], BARK);
  for (const x of [-0.95, 0.95]) m.rod(0.17, 0.15, 7, x, -3.8, 0, 0, 0, x * 0.05, 8);
  return m.build();
}

const along = new THREE.Vector3(), ahead = new THREE.Vector3();
/** Where the line is, and where it is going. */
function on(way, p, t) {
  const u = (((way % LAP) + LAP) % LAP) / LAP;
  COURSE.getPointAt(u, p);
  if (t) COURSE.getTangentAt(u, t);
  return p;
}
const HALTED = HALTS.map((h) => {
  const at = on(h.way, new THREE.Vector3(), along).clone(), right = new THREE.Vector3(-along.z, 0, along.x).multiplyScalar(h.side);
  const yaw = Math.atan2(-along.x, -along.z);
  // The way in from the land: from the pier's end, or from the sand.
  const foot = h.id === 'pier' ? PIER_END + 0.5 : 204.5;
  return { ...h, at, right, yaw, foot, x: at.x };
});
const EDGE = 1.50, DEEP = 2.7, HALFWAY = 7.6, PATH = 0.95; // platform: from the rail, its depth, half its length; half the width of the way in

function halts() {
  const m = modeller(411), WOOD = [0.34, 0.255, 0.175], OLD = [0.25, 0.185, 0.13];
  for (const h of HALTED) {
    m.at(h.at.x, 0, h.at.z, () => {
      // In the frame of the line: x towards the platform.
      const mid = EDGE + DEEP / 2;
      for (let k = 0; k < 45; k++) m.ink(WOOD, TIMBER, { jitter: 0.13 }).box(DEEP + 0.05 * Math.sin(k * 7), 0.07, 0.31, mid, DECK - 0.035, (k - 22) * 0.338, 0, 0, 0, 0.012);
      m.ink(OLD, TIMBER);
      for (const x of [EDGE + 0.25, EDGE + DEEP - 0.25]) m.box(0.16, 0.24, 2 * HALFWAY, x, DECK - 0.19, 0);
      for (let k = 0; k < 5; k++) for (const x of [EDGE + 0.3, EDGE + DEEP - 0.3]) {
        const z = (k - 2) * 3.5, p = m.toWorld(x, 0, z), bed = Math.min(-0.4, terrainHeight(p.x, p.z)) - 0.7;
        m.ink([0.16, 0.12, 0.09], BARK).rod(0.14, 0.12, DECK - bed - 0.1, x, (DECK + bed) / 2 - 0.05, z, 0, 0, 0, 9);
      }
      // A bench under a plain board, a lamp on its post, a white line not to cross.
      m.ink([0.72, 0.70, 0.64], PAINT).box(0.10, 0.006, 2 * HALFWAY - 0.4, EDGE + 0.42, DECK + 0.003, 0, 0, 0, 0, 0.002);
      m.ink(WOOD, TIMBER, { jitter: 0.1 });
      for (const x of [0.10, 0.27, 0.44]) m.box(0.14, 0.04, 2.1, EDGE + DEEP - 0.85 + x, DECK + 0.44, -3.4);
      m.box(0.05, 0.30, 2.1, EDGE + DEEP - 0.24, DECK + 0.74, -3.4, 0, 0, -0.14);
      for (const z of [-4.2, -2.6]) m.box(0.42, 0.42, 0.06, EDGE + DEEP - 0.58, DECK + 0.21, z);
      for (const z of [4.4, 6.0]) m.rod(0.045, 0.040, 2.0, EDGE + DEEP - 0.2, DECK + 1.0, z);
      m.ink([0.78, 0.74, 0.64], PAINT).box(0.04, 0.42, 1.75, EDGE + DEEP - 0.2, DECK + 1.68, 5.2);
      m.ink(OLD, TIMBER).box(0.08, 0.05, 1.95, EDGE + DEEP - 0.2, DECK + 1.93, 5.2);
      m.ink([0.10, 0.17, 0.24], PAINT);
      for (let k = 0; k < 3; k++) m.tube(Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [EDGE + DEEP - 0.226, DECK + 1.79 - k * 0.10 + 0.022 * Math.sin(u * Math.PI * 6 + k), 5.2 + (u - 0.5) * 1.3]; }), 0.008, 0.008, 5, 40);
      m.ink([0.09, 0.08, 0.075], METAL).rod(0.05, 0.035, 2.9, EDGE + DEEP - 0.25, DECK + 1.45, -6.6).tube([[EDGE + DEEP - 0.25, DECK + 2.86, -6.6], [EDGE + DEEP - 0.5, DECK + 3.02, -6.6], [EDGE + DEEP - 0.8, DECK + 2.94, -6.6]], 0.022, 0.016, 7, 10);
      m.ink([1.4, 1.0, 0.58], GLOW).orb(0.13, EDGE + DEEP - 0.8, DECK + 2.79, -6.6, 1, 1.05, 1, 12);
    }, { ry: h.yaw });
    // The footbridge.
    const from = h.at.z + h.right.z * (EDGE + DEEP), dir = Math.sign(h.foot - from), long = Math.abs(h.foot - from), n = Math.round(long / 0.34);
    for (let k = 0; k < n; k++) m.ink(WOOD, TIMBER, { jitter: 0.14 }).box(2 * PATH + 0.06 * Math.sin(k * 5), 0.07, 0.30, h.x, DECK - 0.035, from + dir * (k + 0.5) * long / n, 0, 0, 0, 0.012);
    m.ink(OLD, TIMBER);
    for (const x of [-0.7, 0.7]) m.box(0.13, 0.2, long, h.x + x, DECK - 0.17, from + dir * long / 2);
    for (let k = 0; k * 3.4 < long - 1; k++) for (const x of [-0.82, 0.82]) {
      const z = from + dir * (1.2 + k * 3.4), bed = Math.min(DECK - 0.4, terrainHeight(h.x + x, z)) - 0.6, top = DECK + (k % 2 ? 0.02 : 0.62);
      m.ink([0.17, 0.13, 0.095], BARK).rod(0.105, 0.09, top - bed, h.x + x, (top + bed) / 2, z, 0, 0, 0, 8);
    }
  }
  return m.build();
}

const CRUISE = 10.5, EASE = 0.62, PAUSE = 13;
/** The journey itself, without a picture: where the train is, how fast, and where it waits. */
export function createJourney() {
  let way = HALTS[0].way, speed = 0, stopped = 0, rest = PAUSE, next = 0;
  const left = (h) => (((HALTS[h].way - way) % LAP) + LAP) % LAP;
  return {
    get way() { return way; },
    get speed() { return speed; },
    /** The halt it stands at, or null. */
    get halt() { return stopped >= 0 ? HALTS[stopped] : null; },
    get next() { return HALTS[next]; },
    /** `waiting`: someone stands on the platform it is at, and has not boarded. */
    step(dt, { waiting = false, aboard = false } = {}) {
      if (stopped >= 0) {
        rest -= dt;
        if (waiting) rest = Math.max(rest, 5);
        if (aboard) rest = Math.min(rest, 3.5);
        if (rest <= 0) { next = (stopped + 1) % HALTS.length; stopped = -1; }
        return;
      }
      const d = left(next);
      const wish = Math.min(CRUISE, Math.sqrt(2 * EASE * d) + 0.02);
      speed = wish < speed ? wish : Math.min(wish, speed + EASE * dt);
      const go = speed * dt;
      if (go >= d || d < 0.02) { way = HALTS[next].way; speed = 0; stopped = next; rest = PAUSE; return; }
      way = (way + go) % LAP;
    },
    /** Someone walks up to a halt: rather than a long wait, it is already on its way. */
    call(h, before = 210) {
      const i = HALTS.findIndex((x) => x.id === h);
      if (stopped === i || (next === i && stopped < 0 && left(i) <= before)) return;
      stopped = -1;
      next = i;
      way = (HALTS[i].way - before + LAP) % LAP;
      speed = CRUISE;
    },
    /** For whoever wants to be there now. */
    arrive(h) {
      stopped = next = HALTS.findIndex((x) => x.id === h);
      way = HALTS[next].way;
      speed = 0;
      rest = PAUSE;
    },
  };
}

export function createSeaTrain({ lowPower = false } = {}) {
  const group = new THREE.Group();
  group.name = 'Sea train';
  const journey = createJourney(), body = car(), paint = cabin();
  const cars = [0, 1].map((k) => {
    const mesh = new THREE.Mesh(body, paint);
    mesh.name = `Sea train · car ${k + 1}`;
    group.add(mesh);
    return mesh;
  });
  // Warm lamps ahead, red ones behind: they change ends with nobody.
  const lampOf = (color, k, e) => {
    const m = modeller(3);
    m.ink(color, GLOW);
    for (const x of [-0.72, 0.72]) m.orb(0.075, x, 0.42, e * (LONG + 0.03), 1, 1, 0.45, 10);
    const mesh = new THREE.Mesh(m.build(), craftMaterial());
    cars[k].add(mesh);
  };
  lampOf([1.9, 1.45, 0.85], 0, -1);
  lampOf([1.7, 0.10, 0.06], 1, 1);
  onLayers(group, SHADOW, MIRROR);

  const stations = new THREE.Mesh(halts(), craftMaterial());
  stations.name = 'Sea train · halts';
  onLayers(stations, SHADOW, MIRROR);
  group.add(stations);

  const PIECES = Math.floor(LAP / 8), NEAR = lowPower ? 22 : 44;
  const line = new THREE.InstancedMesh(track(), craftMaterial(), NEAR);
  line.name = 'Sea train · line';
  line.frustumCulled = false;
  group.add(line);
  const pieces = Array.from({ length: PIECES }, (_, k) => {
    const s = (k + 0.5) * LAP / PIECES, p = on(s, new THREE.Vector3(), ahead).clone();
    return { p, m: new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-ahead.x, -ahead.z)), new THREE.Vector3(1, 1, 1)) };
  });
  let laid = -1;
  function lay(eye, t) {
    if (t - laid < 0.7 && t >= laid) return;
    laid = t;
    pieces.sort((a, b) => a.p.distanceToSquared(eye) - b.p.distanceToSquared(eye));
    let n = 0;
    while (n < NEAR && pieces[n].p.distanceToSquared(eye) < 260 * 260) { line.setMatrixAt(n, pieces[n].m); n++; }
    line.count = n;
    line.instanceMatrix.needsUpdate = true;
  }

  const ROWS = lowPower ? 26 : 44, foam = new THREE.BufferGeometry(), idx = [];
  foam.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROWS * 2 * 3 * 3), 3));
  foam.setAttribute('aFoam', new THREE.BufferAttribute(new Float32Array(ROWS * 2 * 3), 1));
  for (let side = 0; side < 2; side++) for (let i = 0; i < ROWS - 1; i++) for (let c = 0; c < 2; c++) {
    const k = (side * ROWS + i) * 3 + c;
    idx.push(k, k + 1, k + 3, k + 3, k + 1, k + 4);
  }
  foam.setIndex(idx);
  const wake = new THREE.Mesh(foam, new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: wakeVert, fragmentShader: wakeFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  wake.name = 'Sea train · wake';
  wake.frustumCulled = false;
  wake.renderOrder = 2;
  group.add(wake);
  const p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3();
  function churn() {
    const pos = foam.attributes.position, how = foam.attributes.aFoam, go = Math.min(1, journey.speed / CRUISE);
    for (let i = 0; i < ROWS; i++) {
      // Closer together at the bow, where the water climbs.
      const u = i / (ROWS - 1), back = u * u * 78, s = LONG + 0.10 - back, tail = Math.max(0, back - GAP - 2 * LONG - 0.2);
      on(journey.way + s, p, t);
      const hull = back < NOSE ? HALF * (1 - (1 - back / NOSE) ** 2.7) ** (1 / 2.7) : HALF;
      const inner = tail ? Math.max(0, HALF - tail * 0.12) : hull, climb = 0.62 * go * Math.exp(-back / 1.6), open = (0.55 + 0.055 * back) * (0.35 + 0.65 * go);
      for (let side = 0; side < 2; side++) for (let c = 0; c < 3; c++) {
        // Before the brow the water is pushed ahead, along the sides outwards.
        const e = side ? 1 : -1, w = [0, 0.45, 1][c] * open, front = Math.max(0, 1 - back / NOSE), o = inner + w * (1 - front), k = (side * ROWS + i) * 3 + c;
        const x = p.x - e * t.z * o + t.x * w * front, z = p.z + e * t.x * o + t.z * w * front;
        pos.setXYZ(k, x, waveHeightAt(x, z) + 0.035 + climb * [1, 0.42, 0][c], z);
        how.setX(k, go * [0.95, 0.62, 0][c] * Math.exp(-back / 34) * (tail ? 0.8 : 1));
      }
    }
    pos.needsUpdate = how.needsUpdate = true;
  }

  function pose() {
    cars.forEach((mesh, k) => {
      const mid = journey.way - k * GAP;
      on(mid + 4.2, p); on(mid - 4.2, q);
      mesh.position.set((p.x + q.x) / 2, DECK, (p.z + q.z) / 2);
      mesh.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
    });
  }
  pose();

  let aboard = false, asked = false, sway = 0;
  const near = (pos, reach) => HALTED.find((h) => Math.hypot(pos.x - h.at.x - h.right.x * (EDGE + 1.2), pos.z - h.at.z - h.right.z * (EDGE + 1.2)) < reach);
  const local = new THREE.Vector3();
  const seat = {
    steady: true, // one does not leave a moving train by walking
    enter: () => { aboard = true; asked = false; return { yaw: cars[0].rotation.y - Math.PI / 2 + 0.30, pitch: -0.02 }; },
    eye: (out) => out.set(-0.90, 1.20, 0.55).applyAxisAngle(THREE.Object3D.DEFAULT_UP, cars[0].rotation.y).add(cars[0].position),
    turn: () => cars[0].rotation.y,
    roll: () => sway,
    /** True when one must wait for the next halt; it will be done there. */
    hold() {
      if (journey.halt) return false;
      asked = !asked;
      return true;
    },
    leave(standing) {
      aboard = asked = false;
      const h = journey.halt && HALTED.find((x) => x.id === journey.halt.id);
      if (!h) return standing;
      return standing.copy(h.at).addScaledVector(h.right, EDGE + 1.1).setY(DECK + 1.68);
    },
  };
  const place = { kind: 'train', at: new THREE.Vector3(), reach: 3.6, seat, way: 'alight' };
  return {
    group, journey, place, halts: HALTED,
    get aboard() { return aboard; },
    get asked() { return asked; },
    distance: (eye) => Math.min(...cars.map((c) => c.position.distanceTo(eye))),
    /** Somebody who can board from here, now. */
    nearest(pos) {
      const h = journey.halt && HALTED.find((x) => x.id === journey.halt.id);
      if (!h || pos.y < DECK + 0.8) return null;
      local.set(pos.x - h.at.x, 0, pos.z - h.at.z);
      const out = local.dot(h.right), side = Math.abs(local.x * h.right.z - local.z * h.right.x);
      return out > 0 && out < EDGE + DEEP + 0.3 && side < HALFWAY ? place : null;
    },
    floorAt(x, z) {
      for (const h of HALTED) {
        const dx = x - h.at.x, dz = z - h.at.z, out = dx * h.right.x + dz * h.right.z, side = dx * h.right.z - dz * h.right.x;
        if (out > EDGE - 0.1 && out < EDGE + DEEP + 0.1 && Math.abs(side) < HALFWAY + 0.1) return { y: DECK, wood: true };
        const from = h.at.z + h.right.z * (EDGE + DEEP);
        if (Math.abs(x - h.x) < PATH && z > Math.min(from, h.foot) - 0.15 && z < Math.max(from, h.foot) + 0.15) return { y: DECK, wood: true };
      }
      return null;
    },
    /** A wall of brick-red boards, whether it moves or not. */
    resolveCollision(pos, radius) {
      if (aboard || pos.y > DECK + 4 || !group.visible) return;
      for (const mesh of cars) {
        local.copy(pos).sub(mesh.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -mesh.rotation.y);
        const w = HALF + radius * 0.6, l = LONG + radius;
        if (Math.abs(local.x) > w || Math.abs(local.z) > l) continue;
        if (w - Math.abs(local.x) < l - Math.abs(local.z)) local.x = Math.sign(local.x || 1) * w;
        else local.z = Math.sign(local.z) * l;
        const y = pos.y;
        pos.copy(local.applyAxisAngle(THREE.Object3D.DEFAULT_UP, mesh.rotation.y).add(mesh.position)).setY(y);
      }
    },
    /** Returns 'arrived' on the frame it stops, for whoever asked to get off. */
    update(dt, time, eye, walking, night) {
      group.visible = walking;
      if (!walking) return null;
      const here = near(eye, 13), coming = !aboard && near(eye, 58), was = journey.halt;
      if (coming && !here && !journey.halt && cars[0].position.distanceTo(eye) > 250) journey.call(coming.id);
      else if (coming && journey.halt && journey.halt.id !== coming.id) journey.call(coming.id);
      else if (here && !journey.halt && journey.next.id !== here.id && cars[0].position.distanceTo(eye) > 200) journey.call(here.id);
      journey.step(dt, { waiting: !!here && !aboard && journey.halt?.id === here.id, aboard });
      pose();
      sway = 0.0042 * Math.min(1, journey.speed / 4) * Math.sin(time * 1.9) + 0.003 * Math.sin(time * 0.7);
      for (const mesh of cars) mesh.rotation.z = sway * 0.7;
      paint.uniforms.uCabin.value = night;
      const far = cars[0].position.distanceTo(eye);
      wake.visible = journey.speed > 0.3 && far < 420;
      if (wake.visible) churn();
      lay(eye, time);
      return !was && journey.halt ? 'arrived' : null;
    },
  };
}
