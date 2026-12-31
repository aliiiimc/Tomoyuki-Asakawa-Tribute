import * as THREE from 'three';
import { U } from '../engine/uniforms.js';
import { NOISE, COMMON_UNIFORMS, FOG, SKY } from '../gl/chunks.js';
import { terrainHeight } from './terrain.js';
import { whiteGround, whiteZ } from './whiteShore.js';

// Bare feet in white sand. Nobody hears a step on this shore: it is written
// down instead. Someone walked here before; their line goes down to the water
// and does not come back. Yours stays a while, and the wave takes the rest.
const OLD = 30, YOURS = 96;

export function createFootprints() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5], 3));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  const n = OLD + YOURS, place = new Float32Array(n * 4).fill(-900), mark = new Float32Array(n * 4);
  const aPlace = new THREE.InstancedBufferAttribute(place, 4), aMark = new THREE.InstancedBufferAttribute(mark, 4);
  aPlace.setUsage(THREE.DynamicDrawUsage); aMark.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aPlace', aPlace); // x, y, z, heading
  g.setAttribute('aMark', aMark); // which foot, when, how long it lasts, how deep
  g.instanceCount = n;
  const put = (i, x, z, heading, foot, when, life, depth) => {
    const s = Math.sin(heading), c = Math.cos(heading), px = x + c * 0.105 * foot, pz = z - s * 0.105 * foot;
    place.set([px, terrainHeight(px, pz) + 0.007, pz, heading], i * 4);
    mark.set([foot, when, life, depth], i * 4);
  };
  // From the end of the path, a small detour, then straight to the edge.
  const line = new THREE.CatmullRomCurve3([[18.6, 188.6], [17.2, 191.2], [13.6, 193.6], [10.6, 196.4], [8.8, 200.6]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  for (let i = 0; i < OLD; i++) {
    const p = line.getPointAt(i / (OLD - 1)), d = line.getTangentAt(i / (OLD - 1));
    put(i, p.x, p.z, Math.atan2(-d.x, -d.z), i % 2 ? 1 : -1, -1e4, 1e9, 0.8 - 0.35 * (i / OLD) ** 3);
  }
  let next = 0, foot = 1;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...U },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: /* glsl */ `
      ${COMMON_UNIFORMS}
      attribute vec4 aPlace, aMark;
      varying vec2 vUv, vSun;
      varying vec3 vWorld;
      varying float vDeep;
      void main(){
        float c = cos(aPlace.w), s = sin(aPlace.w);
        vec2 q = position.xz * vec2(0.17, 0.33);
        vWorld = aPlace.xyz + vec3(c * q.x + s * q.y, 0.0, -s * q.x + c * q.y);
        vUv = vec2(position.x * aMark.x, -position.z) * 2.0;
        // The sun as the print sees it, so that the far wall catches it.
        vec2 L = normalize(uMoonDir.xz + 1e-4);
        vSun = vec2((c * L.x - s * L.y) * aMark.x, -(s * L.x + c * L.y));
        float age = uTime - aMark.y;
        vDeep = aMark.w * smoothstep(0.0, 0.18, age) * (1.0 - smoothstep(aMark.z * 0.6, aMark.z, age)) * (1.0 - smoothstep(16.0, 34.0, distance(cameraPosition, vWorld)));
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON_UNIFORMS}
      ${NOISE}
      ${SKY}
      ${FOG}
      varying vec2 vUv, vSun;
      varying vec3 vWorld;
      varying float vDeep;
      float blob(vec2 p, vec2 c, vec2 r){ vec2 q = (p - c) / r; return exp(-dot(q, q) * 1.35); }
      float sole(vec2 p){
        float d = max(blob(p, vec2(-0.06, 0.24), vec2(0.62, 0.34)), blob(p, vec2(0.04, -0.62), vec2(0.44, 0.30)));
        d = max(d, 0.62 * blob(p, vec2(0.20, -0.18), vec2(0.34, 0.50)));
        d = max(d, blob(p, vec2(-0.40, 0.74), vec2(0.21, 0.13)));
        for (int i = 0; i < 4; i++) d = max(d, 0.85 * blob(p, vec2(-0.10 + 0.19 * float(i), 0.80 - 0.055 * float(i * i) * 0.6), vec2(0.115, 0.085)));
        return smoothstep(0.30, 0.72, d);
      }
      void main(){
        if (vDeep < 0.01) discard;
        float here = sole(vUv), wall = sole(vUv + vSun * 0.10) - sole(vUv - vSun * 0.10);
        vec3 light = uMoonColor * 0.62 + uSkyMid * 0.22, dark = uSkyMid * 0.13 + uMoonColor * 0.10;
        float a = clamp(abs(wall) * 0.55 + here * 0.26, 0.0, 0.7) * vDeep;
        gl_FragColor = vec4(applyFog(wall < 0.0 ? light : dark, vWorld), a);
      }`,
  }));
  mesh.name = 'White shore · footprints';
  mesh.frustumCulled = false;
  return {
    mesh,
    /** One step of the walker, if it falls on this sand. */
    step(pos, heading) {
      const inland = whiteZ(pos.x) - pos.z;
      if (whiteGround(pos.x, pos.z) < 0.6 || inland < 0.6 || inland > 24) return;
      put(OLD + next, pos.x, pos.z, heading, foot, U.uTime.value, inland < 3.4 ? 4 + 5 * inland : 150, 1);
      foot = -foot;
      next = (next + 1) % YOURS;
      aPlace.needsUpdate = aMark.needsUpdate = true;
    },
    update() {},
  };
}
