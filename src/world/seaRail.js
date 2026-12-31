import * as THREE from 'three';
import { PIER_POS } from './terrain.js';

// The line that goes round the island, a hand under the surface. Points of
// open water; the pier has a halt at its end, the white shore one of its own.
export const PIER_END = PIER_POS.z - 16;
const BY_PIER = PIER_END - 21.5; // beyond the last rock of the bay
const LINE = [
  [-160, BY_PIER - 1.4], [-124, BY_PIER], [-88, BY_PIER - 3], [-46, -30], [6, -56], [76, -66], [160, -56], [232, -24], [268, 44], [270, 124],
  [244, 196], [190, 236], [132, 244.5], [88, 242.5], [44, 249], [6, 276], [-48, 296], [-120, 300], [-200, 288], [-276, 246], [-322, 176], [-330, 100],
  [-316, 34], [-280, -16], [-222, -25],
];
export const COURSE = new THREE.CatmullRomCurve3(LINE.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
COURSE.arcLengthDivisions = 1600;
export const LAP = COURSE.getLength();
/** The distance along the line that passes closest to a point. */
export function nearestWay(x, z) {
  const p = new THREE.Vector3();
  let best = 0, least = Infinity;
  for (let s = 0; s < LAP; s += 0.5) { COURSE.getPointAt(s / LAP, p); const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < least) { least = d; best = s; } }
  return best;
}
export const DECK = 1.15; // height of the platforms, and of the floor of the cars
/** Where it stops. `side` is where the platform stands, looking the way the train goes: 1 on the right. */
export const HALTS = [
  { id: 'pier', name: 'The Pier', way: nearestWay(-124, BY_PIER), side: 1 },
  { id: 'white', name: 'The White Shore', way: nearestWay(90, 242.6), side: 1 },
];
