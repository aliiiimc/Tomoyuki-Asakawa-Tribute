import * as THREE from 'three';
import { U } from '../engine/uniforms.js';
import { NOISE, COMMON_UNIFORMS, SKY, FOG, PAINTERLY_LIGHT } from '../gl/chunks.js';
import { ball, limb, rng, sculptGeometry, sheetGeometry, smin } from './kit.js';
import { terrainHeight } from './terrain.js';
import { whiteZ } from './whiteShore.js';

// Umineko, the black-tailed gulls of the north-east coast. Some of them stand
// at the edge of the water; come too close and they open their wings, make a
// turn over the bay, and return when the sand is quiet. They never cry here.
const vert = /* glsl */ `
attribute vec3 aFold, aColor, aUnder;
attribute vec2 aPart; // along the wing 0..1, and 1 for what is a leg
attribute vec4 aState; // how open the wings are, the beat, the tone
varying vec3 vWorld, vNormal, vColor, vUnder;
void main(){
  float open = aState.x, beat = aState.y * open, span = aPart.x;
  vec3 p = mix(aFold, position, span > 0.0 ? open : 0.0), n = normal;
  if (span > 0.0){
    // The hand follows the arm a little late.
    p.y += beat * (0.30 * span + 0.26 * span * span);
    p.x *= 1.0 - 0.20 * abs(beat) * span;
    n = normalize(mix(vec3(sign(position.x), 0.35, 0.0), normalize(normal - vec3(sign(position.x) * beat * 0.9, 0.0, 0.0)), open));
  } else if (aPart.y > 0.5) {
    p.y = mix(p.y, 0.165 + (p.y - 0.165) * 0.12, open);
    p.z += open * 0.10 * (1.0 - p.y / 0.17);
  }
  vec4 wp = instanceMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  vNormal = normalize(mat3(instanceMatrix) * n);
  vColor = aColor * (0.95 + 0.10 * aState.z);
  vUnder = aUnder;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const frag = /* glsl */ `
#define SHADOW_TAPS 3
${COMMON_UNIFORMS}
${NOISE}
${SKY}
${FOG}
${PAINTERLY_LIGHT}
varying vec3 vWorld, vNormal, vColor, vUnder;
void main(){
  vec3 V = normalize(cameraPosition - vWorld), n = normalize(vNormal);
  bool under = vUnder.x >= 0.0 && !gl_FrontFacing;
  if (vUnder.x >= 0.0 && dot(n, V) < 0.0) n = -n;
  vec3 albedo = under ? vUnder : vColor;
  vec3 col = painterlyLight(albedo, n, V, 0.8, vUnder.x >= 0.0 ? 0.45 : 0.08, 0.72 + 0.28 * smoothstep(-0.6, 0.6, n.y));
  gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
}
`;

const WHITE = [0.86, 0.865, 0.86], SLATE = [0.245, 0.268, 0.305], BLACK = [0.028, 0.029, 0.034], YELLOW = [0.80, 0.56, 0.10], RED = [0.62, 0.08, 0.04];

function gullGeometry() {
  const pos = [], nrm = [], fold = [], col = [], under = [], part = [], idx = [];
  const take = (g, { color = null, back = [-1, -1, -1], leg = 0, wing = null } = {}) => {
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.aColor, first = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      const w = wing?.(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
      fold.push(...(w ? w.fold : [p.getX(i), p.getY(i), p.getZ(i)]));
      col.push(...(w ? w.color : c ? [c.getX(i), c.getY(i), c.getZ(i)] : color));
      under.push(...(w ? w.under : back));
      part.push(w ? Math.max(0.001, g.attributes.uv.getX(i)) : 0, leg);
    }
    const ix = g.index ? g.index.array : Uint32Array.from({ length: p.count }, (_, i) => i);
    for (const i of ix) idx.push(first + i);
  };
  // Forward is -z; the feet stand at y = 0.
  const body = (x, y, z) => {
    let d = ball(x, y, z, 0, 0.215, 0.005, 0.066, 0.068, 0.140);
    d = smin(d, limb(x, y, z, [0, 0.235, -0.085], [0, 0.305, -0.135], 0.046, 0.037), 0.05);
    d = smin(d, ball(x, y, z, 0, 0.325, -0.150, 0.036, 0.035, 0.044), 0.025);
    d = smin(d, limb(x, y, z, [0, 0.225, 0.10], [0, 0.222, 0.215], 0.040, 0.012), 0.05);
    return d;
  };
  take(sculptGeometry(body, [-0.09, 0.12, -0.22, 0.09, 0.38, 0.25], 0.0125, (x, y, z) => {
    if (z < -0.158 && y > 0.327 && Math.abs(x) > 0.019 && Math.hypot(z + 0.166, y - 0.336) < 0.011) return BLACK;
    if (z > 0.15) return z > 0.178 && z < 0.225 ? BLACK : WHITE;
    return y > 0.262 && z > -0.075 && z < 0.13 ? SLATE : WHITE;
  }));
  const bill = new THREE.ConeGeometry(0.0115, 0.062, 7).rotateX(-Math.PI / 2 - 0.10).translate(0, 0.318, -0.216), tip = new THREE.ConeGeometry(0.0072, 0.022, 7).rotateX(-Math.PI / 2 - 0.18).translate(0, 0.315, -0.242);
  take(bill, { color: YELLOW });
  take(tip, { color: RED });
  take(sheetGeometry(4, 2, (u, v) => [(u - 0.5) * (0.055 + 0.075 * v), 0.226 - 0.012 * v, 0.185 + 0.075 * v]), { color: WHITE, back: WHITE });
  for (const s of [-1, 1]) {
    take(new THREE.CylinderGeometry(0.0045, 0.0045, 0.16, 5).translate(s * 0.026, 0.085, 0.015), { color: YELLOW, leg: 1 });
    take(sheetGeometry(3, 1, (u, v) => [s * 0.026 + (u - 0.5) * 0.050 * v, 0.006, 0.018 - 0.055 * v]), { color: YELLOW, back: YELLOW, leg: 1 });
    // A long narrow wing: forward to the wrist, back to the tip.
    const chord = (u) => 0.150 * (1 - u ** 1.6) ** 0.72 + 0.004, lead = (u) => -0.062 - 0.050 * Math.sin(Math.min(1, u / 0.42) * 1.57) + 0.150 * Math.max(0, u - 0.42) ** 1.25;
    const g = sheetGeometry(14, 4, (u, v) => { const a = s > 0 ? u : 1 - u; return [s * (0.040 + 0.60 * a), 0.262 + 0.045 * Math.sin(a * 2.7) - 0.030 * a * a + 0.014 * Math.sin(v * 3.1) * (1 - a), lead(a) + chord(a) * v, a, v]; });
    take(g, { wing: (a, v) => ({
      fold: [s * (0.071 * Math.sqrt(Math.max(0.02, 1 - 0.95 * a * a)) * (0.70 + 0.30 * Math.sin(0.5 + 2.2 * v))), 0.282 - 0.102 * v * Math.sqrt(1 - a * 0.94) - 0.030 * a, -0.078 + 0.375 * a],
      color: a > 0.80 ? BLACK : v > 0.86 && a < 0.74 ? WHITE : SLATE,
      under: a > 0.86 ? BLACK : WHITE,
    }) });
  }
  const g = new THREE.BufferGeometry(), set = (name, list, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  set('position', pos, 3); set('normal', nrm, 3); set('aFold', fold, 3); set('aColor', col, 3); set('aUnder', under, 3); set('aPart', part, 2);
  g.setIndex(idx);
  return g;
}

export function createGulls({ lowPower = false } = {}) {
  const r = rng(808), resting = lowPower ? 8 : 13, soaring = lowPower ? 3 : 6, count = resting + soaring;
  const geometry = gullGeometry(), state = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  state.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aState', state);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide }), count);
  mesh.name = 'White shore · gulls';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const spots = [[2.4, 2.2], [3.9, 3.1], [5.6, 1.9], [0.4, 3.6], [38.2, 2.4], [40.3, 3.4], [36.4, 3.0], [-6.8, 2.6], [23.8, 1.6], [25.4, 2.4], [48.8, 2.8], [-8.6, 3.8], [7.2, 4.4]];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const flock = Array.from({ length: count }, (_, i) => {
    const rests = i < resting, [x, off] = rests ? spots[i] : [30 * r() - 5, 0], z = whiteZ(x) - off;
    const home = V(x, terrainHeight(x, z), z), a = r() * 6.28;
    const g = {
      rests, home, pos: home.clone(), vel: V(0, 0, 0), yaw: Math.PI + 1.5 * (r() - 0.5), face: 0, roll: 0, pitch: 0, open: rests ? 0 : 1, phase: r() * 6.28, seed: r(), size: 0.98 + 0.18 * r(),
      mode: rests ? 'stand' : 'fly', air: 0, stay: rests ? 16 + 20 * r() : Infinity, next: 6 + 30 * r(), to: null, glide: 0,
      // Its own round over the bay.
      cx: rests ? 40 + 8 * r() : 14 + 12 * r(), cz: 234 + 10 * r(), R: rests ? 20 + 18 * r() : 38 + 26 * r(), high: rests ? 6 + 8 * r() : 19 + 9 * r(), turn: (r() < 0.5 ? -1 : 1) * (rests ? 0.27 : 0.15), at: a,
    };
    if (!rests) { g.pos.set(g.cx + Math.cos(a) * g.R, g.high, g.cz + Math.sin(a) * g.R); g.vel.set(-Math.sin(a) * 7 * Math.sign(g.turn), 0, Math.cos(a) * 7 * Math.sign(g.turn)); }
    return g;
  });

  const goal = V(0, 0, 0), want = V(0, 0, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), size = V(1, 1, 1);
  const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
  function rise(g, t) { g.mode = 'fly'; g.air = 0; g.stay = 14 + 18 * r(); g.vel.set(-Math.sin(g.yaw) * 1.2, 1.6, -Math.cos(g.yaw) * 1.2); g.to = null; g.at = Math.atan2(g.pos.z - g.cz, g.pos.x - g.cx); }

  function step(g, dt, t, eye, walking) {
    const near = walking ? Math.hypot(eye.x - g.pos.x, eye.z - g.pos.z) : Infinity;
    if (g.mode === 'stand') {
      g.open += (0 - g.open) * Math.min(1, dt * 7);
      // One takes fright, and the ones beside it follow.
      if (near < 5.2 + 2.2 * g.seed && eye.y - g.pos.y < 5) return rise(g, t);
      if (t > g.next) {
        g.next = t + 5 + 22 * r();
        const x = g.home.x + 1.4 * (r() - 0.5), z = whiteZ(x) - Math.max(1.3, whiteZ(g.home.x) - g.home.z + 1.2 * (r() - 0.5));
        g.to = V(x, 0, z);
      }
      if (g.to) {
        const dx = g.to.x - g.pos.x, dz = g.to.z - g.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.05) g.to = null;
        else { const s = Math.min(d, 0.42 * dt); g.pos.x += dx / d * s; g.pos.z += dz / d * s; g.yaw = turnTo(g.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 5)); g.phase += dt * 9; }
      }
      g.pos.y = terrainHeight(g.pos.x, g.pos.z);
      g.face = 0.32 * Math.sin(t * 0.23 + g.seed * 40) * Math.sin(t * 0.61 + g.seed * 9);
      g.pitch *= Math.exp(-dt * 6); g.roll *= Math.exp(-dt * 6);
      return undefined;
    }
    g.air += dt;
    g.open += (1 - g.open) * Math.min(1, dt * 6);
    const quiet = !walking || Math.hypot(eye.x - g.home.x, eye.z - g.home.z) > 13, home = g.air > g.stay && quiet;
    let speed = g.rests ? 7.6 : 8.4, will = 1.0;
    if (home) {
      goal.copy(g.home).setY(terrainHeight(g.home.x, g.home.z));
      const d = goal.distanceTo(g.pos), flat = Math.hypot(goal.x - g.pos.x, goal.z - g.pos.z);
      // A long slope down to the sand, wings held up at the last moment.
      goal.y += Math.min(6, flat * 0.20);
      speed = Math.min(7.6, 0.7 + d * 0.85); will = 1.3 + 2.4 * Math.exp(-d * 0.25);
      if (d < 0.22) { g.mode = 'stand'; g.pos.copy(g.home).setY(terrainHeight(g.home.x, g.home.z)); g.next = t + 4 + 20 * r(); return undefined; }
    } else {
      g.at += g.turn * dt;
      const wide = g.R * (1 + 0.22 * Math.sin(g.at * 2 + g.seed * 6));
      goal.set(g.cx + Math.cos(g.at + 0.5 * Math.sign(g.turn)) * wide, g.high + 2.6 * Math.sin(t * 0.19 + g.seed * 30), g.cz + Math.sin(g.at + 0.5 * Math.sign(g.turn)) * wide);
    }
    want.subVectors(goal, g.pos);
    want.multiplyScalar(speed / Math.max(want.length(), 1e-3));
    if (!home) want.y = Math.max(-1.6, Math.min(g.air < 6 ? 3.0 : 1.4, (goal.y - g.pos.y) * 0.5));
    g.vel.lerp(want, 1 - Math.exp(-dt * will));
    g.pos.addScaledVector(g.vel, dt);
    const floor = Math.max(0, terrainHeight(g.pos.x, g.pos.z));
    if (g.pos.y < floor + (home ? 0.0 : 0.6)) g.pos.y = floor + (home ? 0.0 : 0.6);
    const heading = Math.atan2(-g.vel.x, -g.vel.z), swing = Math.atan2(Math.sin(heading - g.yaw), Math.cos(heading - g.yaw));
    g.yaw += swing * Math.min(1, dt * 4);
    g.roll += (Math.max(-0.75, Math.min(0.75, swing * 2.4)) - g.roll) * Math.min(1, dt * 2.5);
    const flare = home ? Math.exp(-g.pos.distanceTo(g.home) * 0.5) : 0;
    g.pitch += (Math.max(-0.3, Math.min(0.42, g.vel.y * 0.09)) + 0.5 * flare - g.pitch) * Math.min(1, dt * 3);
    g.face = 0;
    // Long glides; a few strokes when it climbs, brakes, or simply feels like it.
    const effort = Math.max(g.air < 3.2 && g.rests ? 1 : 0, Math.min(1, Math.max(0, g.vel.y * 0.7)), flare, 0.75 * THREE.MathUtils.smoothstep(Math.sin(t * 0.37 + g.seed * 50), 0.45, 0.85));
    g.glide += (effort - g.glide) * Math.min(1, dt * 3);
    g.phase += dt * (13 + 6 * g.glide) * (0.3 + 0.7 * g.glide);
    return undefined;
  }

  return {
    mesh, flock,
    update(dt, t, eye, walking) {
      flock.forEach((g, i) => {
        step(g, dt, t, eye, walking);
        const flying = g.mode === 'fly', beat = flying ? 0.16 + g.glide * 0.95 * Math.sin(g.phase) : 0.2;
        const waddle = !flying && g.to ? 0.05 * Math.sin(g.phase) : 0;
        q.setFromEuler(e.set(g.pitch, g.yaw + g.face, g.roll + waddle));
        size.setScalar(g.size * 1.12);
        m.compose(g.pos, q, size);
        mesh.setMatrixAt(i, m);
        state.setXYZW(i, g.open, beat, g.seed, 0);
      });
      mesh.instanceMatrix.needsUpdate = state.needsUpdate = true;
    },
  };
}
