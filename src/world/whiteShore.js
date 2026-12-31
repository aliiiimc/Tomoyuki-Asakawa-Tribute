// The white shore: behind the hills, a small valley goes down to another sea.
// Numbers only, like lagoon.js, so that the relief, the water, the player, the
// sound and the tests all read the same plan.
//
// It comes from a record, and the record from a book. Ken-ichiro Isoda named
// "Beach of the Pliocene" (1990) after a chapter of Kenji Miyazawa's Night on
// the Galactic Railroad: a bank of white rock where every grain of the sand is
// a crystal with a small fire burning inside. Miyazawa's own white shore was
// Jodogahama, a day from his home: pale spires crowned with pines, still water.

// The path leaves Michi on the ridge, crosses the saddle and winds down.
export const WHITE_TRAIL = [[3.5, 107], [7, 115], [12.5, 124], [12, 134], [16, 144], [22.5, 153], [22, 163], [15.5, 171], [14, 180], [18, 188], [21, 194]];

// Spires out in the water: x, z, radius, height. They keep to one side.
// The rest of the horizon belongs to the sea.
export const SPIRES = [[-33, 243, 7.2, 15.5], [-24.5, 255.5, 5.4, 11.5], [-14.5, 263, 3.6, 7.6], [-7.5, 268.5, 2.2, 3.4], [-41, 255, 4.6, 8.8]];
export const DRIFTWOOD = { x: 27.5, z: 203.0, rotY: 0.16, length: 3.6 };
export const DINGHY = { x: 41, z: 206.0, rotY: 2.55 };
export const SIGN = { x: 23.4, z: 189.2, rotY: 2.72 };
// Things older than the island, that the sand gives back.
export const WALNUTS = [[8.6, 207.0], [31.8, 208.6], [-24, 206.5]];

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** The waterline, the sea at larger z: a bay to the east, and to the west one
 * long strand that hardly bends. */
export function whiteZ(x) {
  const a = x - 20, bend = a > 0 ? 0.0056 * Math.min(a, 85) ** 2 : 8 * (1 - Math.exp(-((a / 95) ** 2)));
  return 211 + bend + 1.3 * Math.sin(x * 0.11 + 0.4) + 0.6 * Math.sin(x * 0.27 + 1);
}
// The sand runs from here to there; everything about the place is measured
// from that line rather than from a point.
const WEST = -150, EAST = 18;
const along = (x) => x - clamp(x, WEST, EAST);
/** The middle of the valley, for a given distance down it. */
const valley = (z) => 7 + 11 * smooth(110, 158, z) + 2.2 * Math.sin(z * 0.075);

/** 1 where the ground is of white sand and white rock. */
export function whiteGround(x, z) {
  return 1 - smooth(0.80, 1.14, Math.hypot(along(x) / 88, (z - 250) / 100));
}
export const WHITE_GROUND = /* glsl */ `
float whiteGround(vec2 p){ return 1.0 - smoothstep(0.80, 1.14, length(vec2(p.x - clamp(p.x, ${WEST.toFixed(1)}, ${EAST.toFixed(1)}), p.y - 250.0) / vec2(88.0, 100.0))); }
`;
/** 1 where the water is pale and gentle, 0 in the open sea. */
export function paleSea(x, z) {
  return 1 - smooth(0.42, 1, Math.hypot(along(x) / 175, (z - 262) / 128));
}
/** The swell always comes in from the open sea: to the north on one side of the
 * island, to the south on the other, and on the flanks the two cross. */
export const southward = (z) => smooth(88, 176, z);
export const PALE_SEA = /* glsl */ `
float paleSea(vec2 p){ return 1.0 - smoothstep(0.42, 1.0, length(vec2(p.x - clamp(p.x, ${WEST.toFixed(1)}, ${EAST.toFixed(1)}), p.y - 262.0) / vec2(175.0, 128.0))); }
float southward(float z){ return smoothstep(88.0, 176.0, z); }
`;
/** How much of the place one is in: 0 on the ridge, 1 once the sand is near. */
export function atWhiteShore(x, z) {
  return smooth(136, 172, z) * (1 - smooth(1, 1.25, Math.hypot(along(x) / 88, (z - 236) / 100)));
}

/** 1 on the eastern side of the valley: steep, but turf to the top. */
export const softBank = (x, z) => smooth(24, 34, x) * (1 - smooth(100, 112, x)) * smooth(128, 140, z) * (1 - smooth(200, 210, z));

/** The relief of the island with the valley, its bay and the long strand. */
export function carveWhiteShore(x, z, h, broad, fine) {
  if (x < -262 || x > 135 || z < 110) return h;
  const e = whiteZ(x) - z, side = x - valley(z); // metres inland, metres off the axis
  let floor;
  if (e > 0) {
    // Sixty paces of sand, hardly rising, then the first turf.
    floor = 0.058 * Math.min(e, 46) + 11.6 * smooth(40, 88, e);
    // The last tide left a low ridge, and the wind a few long folds behind it.
    floor += 0.22 * Math.exp(-(((e - 13) / 4.5) ** 2)) + smooth(9, 30, e) * (1.5 * broad + 0.4 * fine);
    floor += 0.42 * Math.sin(e * 0.19 + 0.05 * x + 3 * broad) * smooth(16, 28, e) * (1 - smooth(44, 58, e));
  } else {
    // A long white shelf with two bars on it: the paler bands far out.
    const d = -e;
    floor = -0.062 * d - 0.00030 * d * d + 1.05 * Math.exp(-(((d - 34) / 8) ** 2)) + 1.1 * Math.exp(-(((d - 74) / 12) ** 2));
    floor += smooth(6, 30, d) * (0.5 * broad + 0.18 * fine);
  }
  // A narrow way down from the saddle. To the east the hill comes down slowly;
  // to the west there is no hill: only turf, then dunes, then sand, as far as
  // the low cape that ends the island.
  const open = smooth(146, 190, z), out = Math.max(0, -e);
  const half = 7 + 13 * smooth(112, 156, z) + 42 * open, edge = side < 0 ? 26 : 28 + 24 * open;
  const wide = half + 2.2 * Math.sin(z * 0.19 + 1) * smooth(140, 170, z) + 3 * fine;
  let w = 1 - smooth(wide, wide + edge, Math.abs(side));
  if (side < 0) w = Math.max(w, smooth(124, 158, z + 6 * broad) * (1 - smooth(168, 246, -x + 16 * broad)));
  // Under water it opens like a fan, and sinks into the deep without an edge.
  const fx = along(x), fan = 1 - smooth(34, 205, Math.hypot(fx, 1.12 * (z - 214)) + 30 * broad + 9 * Math.sin(Math.atan2(z - 214, fx) * 5 + 1));
  w = (w + (fan - w) * smooth(0, 16, out)) * smooth(110, 128, z);
  h += (floor - h) * w;
  // Each spire stands on its own reef.
  for (const [sx, sz, r] of SPIRES) {
    const q = Math.hypot(x - sx, z - sz) / r;
    if (q < 2.4) h = Math.max(h, 1.5 - 1.7 * q * q + 0.5 * fine);
  }
  return h;
}
