import * as THREE from 'three';
import { U } from '../engine/uniforms.js';
import { NOISE, COMMON_UNIFORMS, SKY, FOG, PAINTERLY_LIGHT } from '../gl/chunks.js';
import { obstacleField } from './coastalCraft.js';
import { craftMaterial } from './craft.js';
import { bush, planted, tree } from './gardenPlants.js';
import { seat } from './gardenCraft.js';
import { contactShadows } from './contact.js';
import { canopy, meadow, AJISAI, PINE } from './botany.js';
import { crag, limb, modeller, rng, sculptGeometry, smin, BARK, CLOTH, GLAZE, METAL, PAINT, PETAL, STONE, TIMBER } from './kit.js';
import { pathInfo, terrainHeight, terrainNormal } from './terrain.js';
import { createGulls } from './gulls.js';
import { createFootprints } from './footprints.js';
import { DINGHY, DRIFTWOOD, SIGN, SPIRES, WALNUTS, WHITE_TRAIL, whiteZ } from './whiteShore.js';
import { onLayers, MIRROR, SHADOW } from '../render/layers.js';

const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const SILVER = [1.34, 1.27, 1.17]; // timber the sea has worked on for years
const pale = (r) => { const l = 0.62 + 0.10 * r(), w = 0.05 * (r() - 0.35); return [l * (1 + w), l, l * (0.95 - w)]; };

// ---- Spires of white rock ----------------------------------------------------
// A tall stone, and smaller ones that split from it and lean away.
function spires(m, solid) {
  const crowns = [], r = rng(1933);
  let seed = 3300;
  const stone = (x, y, z, a, b, c, detail, turn = r() * TAU, lean = 0.10) => {
    const g = crag(seed++, a, b, c, detail), rx = (r() - 0.5) * lean, rz = (r() - 0.5) * lean;
    const skin = detail > 8 && g.attributes.position.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, turn, rz, 'YXZ')).setPosition(x, y, z));
    m.ink(pale(r), STONE).add(g, x, y, z, turn, rx, rz);
    return skin;
  };
  SPIRES.forEach(([x, z, R, h], n) => {
    const skin = stone(x, h * 0.36, z, R * 0.66, h * 0.74, R * 0.56, 9, r() * TAU, 0.05);
    // How high the rock is under a root, a little way from its top.
    crowns.push({ x, z, R, at: (px, pz) => { let top = -Infinity; for (let i = 0; i < skin.count; i++) if (Math.hypot(skin.getX(i) - px, skin.getZ(i) - pz) < 0.5) top = Math.max(top, skin.getY(i)); return top; } });
    solid(x, z, -4, h * 0.9, R * 0.62);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.39996 + n, d = R * (0.52 + 0.34 * r()), k = 0.62 - 0.07 * i + 0.12 * r(), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      stone(px, h * k * 0.30, pz, R * (0.24 + 0.14 * r()), h * k * 0.66, R * (0.22 + 0.12 * r()), 6, r() * TAU, 0.22);
    }
    for (let i = 0; i < 9; i++) {
      const a = r() * TAU, d = R * (0.92 + 0.42 * r()), s = R * (0.08 + 0.13 * r() * r()), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      stone(px, terrainHeight(px, pz) + s * 0.35, pz, s * 1.4, s * 1.1, s * 1.15, 3);
    }
  });
  // What has come down from the cliff, half taken back by the sand.
  for (const [x, z, s] of [[-14.6, 178.4, 1.7], [-12.4, 181.6, 0.8], [-15.0, 184.6, 1.15], [-11.6, 186.0, 0.45], [-16.2, 191.4, 1.9], [-13.0, 194.6, 0.75], [-15.4, 198.6, 1.2], [-11.0, 196.6, 0.36], [-9.4, 180.4, 0.32], [64.5, 184.0, 0.9], [67.2, 187.2, 1.3], [62.0, 187.6, 0.4], [70.4, 196.4, 1.0]]) {
    const a = s * (1.0 + 0.3 * r()), b = s * (0.75 + 0.3 * r()), c = s * (0.85 + 0.3 * r()), y = seat(x, z, a, b, c, 0.22);
    stone(x, y, z, a, b, c, s > 1 ? 7 : 4);
    if (b > 0.4) solid(x, z, y - b, y + b, Math.max(a, c) * 0.72);
  }
  return crowns;
}

// ---- A trunk the sea has brought: the only bench of this shore ----------------
function driftwood(m, solid) {
  const { x, z, rotY, length: L } = DRIFTWOOD, y = terrainHeight(x, z), roots = [], half = L / 2;
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + 0.35, s = 0.62 + 0.55 * ((i * 0.618) % 1), up = 0.25 + 0.46 * s * Math.sin(a), out = 0.05 + 0.46 * s * Math.cos(a);
    if (up < -0.16) continue; // that one is under the sand
    const elbow = [-half - 0.14 * s, 0.20 + 0.22 * s * Math.sin(a + 0.2), 0.05 + 0.24 * s * Math.cos(a + 0.2)];
    roots.push([[-half + 0.20, 0.18 + 0.08 * Math.sin(a), 0.05 + 0.08 * Math.cos(a)], elbow, 0.105, 0.062], [elbow, [-half - 0.36 * s, up, out], 0.064, 0.032]);
  }
  // It has settled: most of its length is a hand deep in the sand.
  const spine = [[-half, 0.18, 0.05], [-L * 0.22, 0.145, -0.03], [L * 0.16, 0.13, 0.03], [half, 0.115, -0.09]], girth = [0.235, 0.215, 0.180, 0.135];
  const sdf = (px, py, pz) => {
    let d = 9;
    for (let i = 1; i < spine.length; i++) d = smin(d, limb(px, py, pz, spine[i - 1], spine[i], girth[i - 1], girth[i]), 0.10);
    for (const [a, b, ra, rb] of roots) d = smin(d, limb(px, py, pz, a, b, ra, rb), 0.10);
    d = smin(d, limb(px, py, pz, [L * 0.20, 0.18, 0.02], [L * 0.25, 0.66, 0.20], 0.060, 0.040), 0.07);
    d = smin(d, limb(px, py, pz, [L * 0.25, 0.66, 0.20], [L * 0.235, 0.84, 0.36], 0.044, 0.030), 0.04);
    d = smin(d, limb(px, py, pz, [L * 0.33, 0.15, -0.06], [L * 0.48, 0.44, -0.40], 0.058, 0.032), 0.06);
    // Long checks, opened by the sun.
    const a = Math.atan2(py - 0.15, pz);
    return d + 0.010 * Math.max(0, Math.sin(a * 6 + 1.3 * Math.sin(px * 1.7))) ** 6 + 0.004 * Math.sin(a * 15 + px * 2.3);
  };
  const g = sculptGeometry(sdf, [-half - 0.62, -0.16, -0.62, half + 0.24, 0.96, 0.62], 0.031), p = g.attributes.position, uv = [];
  for (let i = 0; i < p.count; i++) uv.push(Math.atan2(p.getY(i) - 0.15, p.getZ(i)) * 0.22, p.getX(i));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const fall = terrainHeight(x + Math.cos(rotY) * half, z - Math.sin(rotY) * half) - terrainHeight(x - Math.cos(rotY) * half, z + Math.sin(rotY) * half);
  m.ink(SILVER, TIMBER).add(g, x, y, z, rotY, 0, Math.atan2(fall, L));
  for (let i = -2; i <= 2; i++) solid(x + Math.cos(rotY) * i * L * 0.2, z - Math.sin(rotY) * i * L * 0.2, y - 0.5, y + 0.45, 0.24);
}

// ---- The dinghy --------------------------------------------------------------
function dinghy(m, solid) {
  const { x, z, rotY } = DINGHY, y = terrainHeight(x, z), L = 1.75;
  const section = (k, q) => { // k: -1 bow .. 1 stern, q: -1 .. 1 from gunwale to gunwale
    const end = k < 0 ? (-k) ** 2.5 : 0.40 * k ** 3, w = 0.70 * (1 - 0.985 * end), a = Math.abs(q), t = a * 1.42;
    const keel = 0.05 * k * k + (k < 0 ? 0.24 * k ** 4 : 0.03 * k ** 4), lap = 0.013 * (1 - (a * 7) % 1) * (1 - 0.7 * end);
    return [Math.sign(q) * (w * Math.sin(t) / Math.sin(1.42) + lap), keel + (0.47 + 0.13 * k * k - keel * 0.6) * (1 - Math.cos(t)) / (1 - Math.cos(1.42)), k * L];
  };
  m.at(x, y - 0.045, z, () => {
    const skin = (from, to, inset, color, kind) => { m.ink(color, kind); for (const s of [-1, 1]) m.sheet(18, 34, (u, v) => { const q = s * (from + (to - from) * (s > 0 ? u : 1 - u)), p = section((2 * v - 1) * (inset ? 0.985 : 1), q); return [p[0] * (1 - inset), p[1] + inset * 0.55, p[2], u * 0.6, v * 3.5]; }); };
    skin(0, 0.80, 0, [0.80, 0.785, 0.74], PAINT);
    skin(0.80, 1, 0, [0.17, 0.37, 0.52], PAINT); // one blue strake, gone chalky
    // Seen from inside, and wound the other way.
    m.ink([0.66, 0.655, 0.62], PAINT);
    m.sheet(30, 34, (u, v) => { const p = section((2 * v - 1) * 0.985, 1 - 2 * u); return [p[0] * 0.95, p[1] + 0.028, p[2], u, v * 3.5]; });
    m.ink([0.70, 0.69, 0.65], PAINT).sheet(16, 3, (u, v) => { const p = section(0.995, 1 - 2 * u), top = section(1, 1)[1]; return [p[0] * 0.99, p[1] + (top - p[1]) * v, p[2], u, v]; });
    m.sheet(16, 3, (u, v) => { const p = section(0.965, 2 * u - 1), top = section(1, 1)[1]; return [p[0] * 0.95, p[1] + 0.02 + (top - p[1] - 0.02) * v, p[2], u, v]; });
    m.ink(SILVER, TIMBER, { jitter: 0.06 });
    for (const s of [-1, 1]) m.tube(Array.from({ length: 15 }, (_, i) => { const p = section(i / 7 - 1, s); return [p[0], p[1] + 0.012, p[2]]; }), 0.027, 0.027, 7, 36);
    m.tube([...[0.96, 0.6, 0.2, -0.2, -0.5, -0.72, -0.86, -0.95].map((k) => [0, section(k, 0)[1] - 0.010, k * L]), [0, 0.40, -L * 0.995], [0, 0.66, -L * 1.03]], 0.026, 0.022, 6, 34);
    for (const [k, d] of [[-0.40, 0.21], [0.14, 0.24], [0.70, 0.30]]) { const p = section(k, 0.72); m.box(Math.abs(p[0]) * 1.86, 0.030, d, 0, p[1] + 0.03, k * L); }
    for (let i = -4; i <= 4; i++) { const p = section(i * 0.19, 0.30); m.box(Math.abs(p[0]) * 1.6, 0.018, 0.035, 0, p[1] + 0.045, i * 0.19 * L); }
    // Oars laid across the thwarts, and a line that is tied to nothing any more.
    for (const s of [-1, 1]) m.tube([[s * 0.17, 0.45, 1.00], [s * 0.20, 0.44, -0.3], [s * 0.13, 0.52, -1.24]], 0.021, 0.018, 7, 8).box(0.115, 0.016, 0.46, s * 0.165, 0.452, 1.20, 0, 0, s * 0.05);
    m.ink([0.62, 0.56, 0.44], CLOTH);
    m.tube([[0, 0.60, -L * 1.02], [0.10, 0.34, -2.05], [0.30, 0.085, -2.35], [0.12, 0.07, -2.75], [0.42, 0.07, -3.02], [0.72, 0.07, -2.80], [0.62, 0.065, -2.50]], 0.013, 0.012, 6, 44);
  }, { ry: rotY, rz: 0.20 });
  for (let i = -3; i <= 3; i++) solid(x + Math.sin(rotY) * i * 0.5, z + Math.cos(rotY) * i * 0.5, y - 0.4, y + 0.75, 0.50 - 0.035 * i * i);
}

// "On a smooth porcelain plate stood the words: Pliocene Coast." (Miyazawa)
function signBoard() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 512;
  const c = cv.getContext('2d');
  c.fillStyle = '#f3f3ec'; c.fillRect(0, 0, 128, 512);
  c.strokeStyle = '#27508f'; c.lineWidth = 3; c.strokeRect(9, 9, 110, 494); c.lineWidth = 1.5; c.strokeRect(16, 16, 96, 480);
  c.fillStyle = '#1d4384'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '600 54px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif';
  // In a column the long vowel would turn; here there is none to turn.
  [...'プリオシン海岸'].forEach((ch, i) => c.fillText(ch, 64, 58 + i * 66));
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.235, 0.94), new THREE.ShaderMaterial({
    uniforms: { ...U, uMap: { value: map } },
    vertexShader: 'varying vec3 vWorld, vNormal; varying vec2 vUv; void main(){ vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vWorld = p.xyz; vNormal = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `${COMMON_UNIFORMS}${NOISE}${SKY}${FOG}${PAINTERLY_LIGHT}
      uniform sampler2D uMap; varying vec3 vWorld, vNormal; varying vec2 vUv;
      void main(){
        vec3 V = normalize(cameraPosition - vWorld), N = normalize(vNormal), albedo = texture2D(uMap, vUv).rgb * 0.86;
        vec3 col = painterlyLight(albedo, N, V, 0.3, 0.1, 1.0), R = reflect(-V, N);
        col += (R.y > 0.0 ? skyGradient(R) : uSkyHorizon * 0.5) * (0.05 + 0.6 * pow(1.0 - max(dot(N, V), 0.0), 5.0));
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  }));
  mesh.name = 'White shore · porcelain sign';
  return mesh;
}

function smallThings(m, solid) {
  const { x, z, rotY } = SIGN, y = terrainHeight(x, z), r = rng(77);
  m.at(x, y, z, () => {
    m.ink(SILVER, TIMBER, { jitter: 0.05 }).box(0.075, 1.72, 0.065, 0, 0.62, -0.055, 0, 0, 0.035).ink([0.80, 0.80, 0.76], GLAZE).box(0.275, 0.98, 0.022, 0.022, 0.92, 0, 0, 0, 0.035, 0.008);
    m.ink([0.3, 0.25, 0.2], METAL).orb(0.009, 0.007, 1.36, 0.012).orb(0.009, 0.038, 0.48, 0.012);
  }, { ry: rotY });
  solid(x, z, y - 0.3, y + 1.5, 0.12);
  // Fossil walnuts: long, pointed, as the scholars on the bank explain.
  for (const [wx, wz] of WALNUTS) m.at(wx, terrainHeight(wx, wz) + 0.012, wz, () => {
    m.ink([0.20, 0.135, 0.09], STONE).sheet(26, 16, (u, v) => { const a = u * TAU, t = v * Math.PI, w = 0.046 * Math.sin(t) ** 0.8 * (1 + 0.07 * Math.sin(a * 9 + 3 * Math.sin(t * 5)) + 0.05 * Math.sin(a * 17 + t * 9) + 0.10 * Math.exp(-((Math.sin(a) / 0.16) ** 2))); return [-Math.cos(t) * 0.072, w * Math.cos(a), w * Math.sin(a)]; });
  }, { ry: r() * TAU, rz: 0.2 });
  // The tide line: shells, pebbles, a little weed.
  for (let i = 0; i < 190; i++) {
    const px = -22 + 92 * r(), line = [3.6, 6.4, 11.8][Math.floor(r() * 3)] + 0.8 * (r() - 0.5) + 0.5 * Math.sin(px * 0.5), pz = whiteZ(px) - line, py = terrainHeight(px, pz), s = 0.016 + 0.030 * r() ** 2;
    if (py < 0.12) continue;
    m.at(px, py, pz, () => {
      const kind = r();
      if (kind < 0.42) m.ink(r() < 0.4 ? [0.80, 0.62, 0.58] : [0.80, 0.77, 0.70], GLAZE).sheet(12, 6, (u, v) => { const a = (u - 0.5) * 2.5, q = v * (1 + 0.05 * Math.cos(a * 22)); return [Math.sin(a) * q * s * 1.6, s * 0.75 * Math.sin(v * 2.2) * (1 - 0.35 * a * a / 1.6), Math.cos(a) * q * s * 1.6]; });
      else if (kind < 0.60) m.ink([0.74, 0.66, 0.55], GLAZE).add(new THREE.ConeGeometry(s * 0.62, s * 2.5, 9, 5).rotateZ(1.35), 0, s * 0.5, 0);
      else m.ink(pale(r), STONE).add(crag(5000 + i, s * 1.2, s * 0.7, s, 1), 0, s * 0.2, 0);
    }, { ry: r() * TAU, rx: 0.2 * (r() - 0.5) });
  }
}

// Susuki: arching blades, and plumes that have caught the light and kept it.
function susuki() {
  const m = modeller(45), blade = (a, h, out, w, green) => m.at(0, 0, 0, () => {
    m.ink(green, PETAL).sheet(1, 5, (u, v) => [(u - 0.5) * w * (1 - v ** 2.4), h * (v - 0.42 * v ** 3.2), out * v ** 1.7 + 0.02]);
  }, { ry: a });
  for (let i = 0; i < 9; i++) blade(i * 2.4, 0.62 + 0.34 * ((i * 0.618) % 1), 0.28 + 0.16 * (i % 3), 0.017, i % 3 ? [0.20, 0.27, 0.10] : [0.30, 0.31, 0.14]);
  for (const [a, h, lean] of [[0.3, 1.18, 0.10], [2.6, 1.02, 0.15], [4.4, 1.30, 0.07]]) m.at(0, 0, 0, () => {
    m.ink([0.34, 0.33, 0.17], PETAL).sheet(1, 4, (u, v) => [(u - 0.5) * 0.008, h * v, lean * v * v]);
    // Each plume is a dozen loose threads, all blown to the same side.
    for (let i = 0; i < 22; i++) {
      const q = (i * 0.618) % 1, t = i / 21, y = h * (0.80 + 0.20 * t), z = lean * (0.80 + 0.20 * t) ** 2, s = Math.sin(i * 2.4) * (0.022 + 0.030 * (1 - t)), l = (0.20 + 0.11 * q) * (1 - 0.25 * t), tone = 0.86 + 0.16 * q;
      m.ink([0.68 * tone, 0.645 * tone, 0.575 * tone], PETAL).sheet(1, 3, (u, v) => [s * v + (u - 0.5) * 0.0125 * Math.sin(0.4 + v * 2.5), y + l * (0.78 * v - (0.50 + 0.25 * q) * v * v), z + l * (0.52 + 0.24 * q) * v]);
    }
  }, { ry: a });
  return m.build();
}

/** The white shore and everything on it. */
export function createWhiteShore({ lowPower = false } = {}) {
  const group = new THREE.Group();
  group.name = 'White shore';
  const obstacles = obstacleField(), craft = craftMaterial(), contacts = [];
  const solid = (x, z, y0, y1, r) => {
    obstacles.add(x, z, y0, y1, r);
    if (r < 1.5 && terrainHeight(x, z) > 0.05) contacts.push([x, z, r * 1.7 + 0.1, r * 1.7 + 0.1, 0, 0.5]);
  };
  const zone = (name, seed, make) => { const m = modeller(seed), out = make(m), mesh = new THREE.Mesh(m.build(), craft); mesh.name = `White shore · ${name}`; group.add(mesh); return [mesh, out]; };

  const [, crowns] = zone('spires', 41, (m) => spires(m, solid));
  const [timber] = zone('dinghy and driftwood', 42, (m) => { driftwood(m, solid); dinghy(m, solid); });
  const [small] = zone('small things', 43, (m) => smallThings(m, solid));
  const sign = signBoard();
  sign.position.set(SIGN.x + 0.022 * Math.cos(SIGN.rotY) + 0.013 * Math.sin(SIGN.rotY), terrainHeight(SIGN.x, SIGN.z) + 0.92, SIGN.z - 0.022 * Math.sin(SIGN.rotY) + 0.013 * Math.cos(SIGN.rotY));
  sign.rotation.set(0, SIGN.rotY, 0.035, 'YXZ');
  group.add(sign);

  // Pines hold on to the spires, and lean over the sand from the last of the turf.
  const wood = modeller(44).ink([0.60, 0.50, 0.43], BARK), pads = [], blooms = [], tint = [0.96, 1, 0.97];
  const pine = (o) => tree(wood, pads, o.on === undefined ? solid : () => {}, { tint, limbs: 7, reach: 0.52, pad: 0.34, flat: 0.8, start: 0.40, rise: 0.14, girth: 0.046, dense: lowPower ? 3 : 4, ...o });
  for (const [i, h, lean, side] of [[0, 5.2, [0.26, 0.12], 0.2], [0, 3.7, [-0.20, 0.16], -0.9], [1, 4.4, [0.30, -0.05], 0.1], [2, 3.0, [0.22, 0.14], 0], [4, 3.6, [-0.12, 0.24], 0]]) {
    const c = crowns[i], x = c.x + side * c.R * 0.18, z = c.z + side * c.R * 0.12;
    pine({ x, z, on: c.at(x, z) - 0.10, h, lean, seed: 70 + i * 5 + Math.round(h * 10) });
  }
  pine({ x: 57.5, z: 171.0, h: 8.2, lean: [-0.34, 0.26], seed: 301, limbs: 8 });
  pine({ x: 62.4, z: 175.4, h: 6.6, lean: [-0.30, 0.34], seed: 302 });
  pine({ x: 66.0, z: 170.2, h: 7.4, lean: [-0.16, 0.20], seed: 303 });
  // The hydrangeas of the island come this far, and look at the sea.
  for (const [i, [x, z, s]] of [[48.6, 178.6, 0.75], [50.6, 180.0, 0.55], [52.2, 177.4, 0.9], [-8.4, 172.6, 0.7], [-10.2, 174.8, 0.55], [35.4, 176.8, 0.6]].entries()) { bush(blooms, x, z, s, 500 + i, [1.16, 0.98, 1.04], AJISAI); solid(x, z, 0, 3, s * 0.7); }
  const trunks = new THREE.Mesh(wood.build(), craft);
  trunks.name = 'White shore · trunks';
  const needles = canopy(pads, PINE, lowPower), flowers = canopy(blooms, AJISAI, lowPower);
  needles.name = 'White shore · canopy'; flowers.name = 'White shore · blossom';
  group.add(trunks, needles, flowers);

  // Silver susuki all the way down, white daisies where the hill lets go.
  const r = rng(1924), reeds = [], sown = [];
  for (let i = 0; i < 4200 && reeds.length < (lowPower ? 260 : 620); i++) {
    const k = 1 + Math.floor(r() * (WHITE_TRAIL.length - 1)), [ax, az] = WHITE_TRAIL[k - 1], [bx, bz] = WHITE_TRAIL[k], t = r();
    const drift = (r() < 0.5 ? -1 : 1) * (1.5 + 13 * r() ** 1.7), l = Math.hypot(bx - ax, bz - az), x = ax + (bx - ax) * t - (bz - az) / l * drift, z = az + (bz - az) * t + (bx - ax) / l * drift, y = terrainHeight(x, z);
    const clump = Math.sin(x * 0.42 + 1.3) * Math.sin(z * 0.31 + 0.4) + 0.5 * Math.sin(x * 0.9 + z * 0.7);
    if (z < 119 || z > 185 || y < 1.4 || pathInfo(x, z).dist < 1.65 || terrainNormal(x, z).y < 0.74 || clump < 0.02 + 0.5 * r()) continue;
    // The plumes all look downwind: a quarter turn at most between two of them.
    reeds.push([x, y - 0.04, z, 0.82 + 0.55 * r(), 1.1 + 0.9 * (r() - 0.5)]);
  }
  const plumes = planted(susuki(), reeds);
  plumes.name = 'White shore · reeds';
  group.add(plumes);
  for (const [cx, cz, R, n] of [[4, 124, 5, 70], [21, 128, 5.5, 80], [8, 139, 4, 46], [27, 150, 4.5, 60], [9, 160, 4, 44], [30, 171, 5, 54], [44, 176, 4, 40]]) for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = R * Math.sqrt(r()), x = cx + Math.cos(a) * d * 1.3, z = cz + Math.sin(a) * d, y = terrainHeight(x, z);
    if (y > 1.2 && pathInfo(x, z).dist > 1.2) sown.push([x, y - 0.04, z, 0.42 + 0.36 * r(), r() * (lowPower ? 0.57 : 1), r() < 0.94 ? 0 : 2, r() * Math.PI]);
  }
  const grasses = meadow(sown, lowPower);
  grasses.name = 'White shore · daisies';
  for (const mesh of grasses.children) mesh.name = 'White shore · petals';
  group.add(grasses);

  contacts.push([DINGHY.x, DINGHY.z, 0.85, 1.95, DINGHY.rotY, 0.62], [DRIFTWOOD.x, DRIFTWOOD.z, DRIFTWOOD.length * 0.56, 0.44, DRIFTWOOD.rotY, 0.6]);
  const footing = contactShadows(contacts), gulls = createGulls({ lowPower }), prints = createFootprints();
  footing.name = 'White shore · contact shadows';
  onLayers(group, SHADOW, MIRROR);
  for (const mesh of [...grasses.children, plumes, small]) { mesh.layers.disable(SHADOW); mesh.layers.disable(MIRROR); }
  onLayers(gulls.mesh, SHADOW);
  group.add(gulls.mesh, footing, prints.mesh);

  const lying = V(DRIFTWOOD.x, terrainHeight(DRIFTWOOD.x, DRIFTWOOD.z), DRIFTWOOD.z), found = new Set();
  const places = [
    {
      kind: 'driftwood', at: lying, reach: 2.3,
      // Facing the water, a little to the right of the middle: the spires come in from the edge.
      seat: { enter: () => ({ yaw: Math.PI + 0.10, pitch: -0.045 }), eye: (out) => out.copy(lying).add(V(-0.25, 1.22, 0.16)), leave: () => V(lying.x - 0.3, lying.y + 1.68, lying.z + 0.95) },
    },
    ...WALNUTS.map(([x, z], i) => ({ kind: 'walnut', at: V(x, 0, z), reach: 1.15, id: i })),
    { kind: 'sign', at: V(SIGN.x, 0, SIGN.z), reach: 1.7 },
  ];
  return {
    group, gulls, prints, places,
    nearest(pos, swimming) {
      if (swimming || pos.z < 170) return null;
      let best = null, least = 1;
      for (const p of places) { const d = Math.hypot(pos.x - p.at.x, pos.z - p.at.z) / p.reach; if (d < least) { least = d; best = p; } }
      return best;
    },
    /** How many of them have been found, this one included. */
    find(id) { found.add(id); return found.size; },
    resolveCollision: obstacles.resolveCollision,
    update(dt, t, eye, walking) {
      const near = Math.hypot(eye.x - 16, eye.z - 205);
      group.visible = near < (lowPower ? 260 : 420);
      if (!group.visible) return;
      grasses.visible = plumes.visible = near < 130;
      small.visible = footing.visible = near < 80;
      timber.visible = sign.visible = near < 200;
      gulls.update(dt, t, eye, walking);
      prints.update(t);
      prints.mesh.visible = near < 70;
    },
  };
}
