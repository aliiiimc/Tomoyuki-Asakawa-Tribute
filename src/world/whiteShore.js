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

// Spires at the foot of the western head: x, z, radius, height.
// They keep to one side. The rest of the horizon belongs to the sea.
export const SPIRES = [[-33, 226, 7.2, 15.5], [-24.5, 238.5, 5.4, 11.5], [-14.5, 246, 3.6, 7.6], [-7.5, 251.5, 2.2, 3.4], [-41, 238, 4.6, 8.8]];
export const DRIFTWOOD = { x: 27.5, z: 193.6, rotY: 0.16, length: 3.6 };
export const DINGHY = { x: 41, z: 196.2, rotY: 2.55 };
export const SIGN = { x: 23.4, z: 189.2, rotY: 2.72 };
// Things older than the island, that the sand gives back.
export const WALNUTS = [[8.6, 197.4], [31.8, 199.0], [-9.5, 199.6]];

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** The waterline: a crescent open to the south, the sea at larger z. */
export function whiteZ(x) {
  const a = clamp(x - 20, -75, 85);
  return 201.5 + 0.0056 * a * a + 1.3 * Math.sin(x * 0.11 + 0.4) + 0.6 * Math.sin(x * 0.27 + 1);
}
/** The middle of the valley, for a given distance down it. */
const valley = (z) => 7 + 11 * smooth(110, 158, z) + 2.2 * Math.sin(z * 0.075);

/** 1 where the ground is of white sand and white rock. */
export function whiteGround(x, z) {
  return 1 - smooth(0.80, 1.14, Math.hypot((x - 18) / 88, (z - 236) / 72));
}
export const WHITE_GROUND = /* glsl */ `
float whiteGround(vec2 p){ return 1.0 - smoothstep(0.80, 1.14, length((p - vec2(18.0, 236.0)) / vec2(88.0, 72.0))); }
`;
/** 1 where the water is pale and gentle, 0 in the open sea. */
export function paleSea(x, z) {
  return 1 - smooth(0.42, 1, Math.hypot((x - 20) / 175, (z - 252) / 128));
}
/** The swell always comes in from the open sea: to the north on one side of the
 * island, to the south on the other, and on the flanks the two cross. */
export const southward = (z) => smooth(88, 176, z);
export const PALE_SEA = /* glsl */ `
float paleSea(vec2 p){ return 1.0 - smoothstep(0.42, 1.0, length((p - vec2(20.0, 252.0)) / vec2(175.0, 128.0))); }
float southward(float z){ return smoothstep(88.0, 176.0, z); }
`;
/** How much of the place one is in: 0 on the ridge, 1 once the sand is near. */
export function atWhiteShore(x, z) {
  return smooth(136, 172, z) * (1 - smooth(1, 1.25, Math.hypot((x - 18) / 88, (z - 226) / 90)));
}

/** 1 on the eastern side of the valley: steep, but turf to the top. */
export const softBank = (x, z) => smooth(24, 34, x) * (1 - smooth(100, 112, x)) * smooth(128, 140, z) * (1 - smooth(192, 200, z));

/** The relief of the island with the valley and its bay opened in it. */
export function carveWhiteShore(x, z, h, broad, fine) {
  if (x < -90 || x > 135 || z < 110) return h;
  const e = whiteZ(x) - z, side = x - valley(z); // metres inland, metres off the axis
  let floor;
  if (e > 0) {
    floor = 0.075 * Math.min(e, 26) + 12.6 * smooth(22, 80, e);
    // The last tide left a low ridge, and the wind a few folds behind it.
    floor += 0.22 * Math.exp(-(((e - 13) / 4.5) ** 2)) + smooth(9, 30, e) * (1.7 * broad + 0.45 * fine);
  } else {
    // A long white shelf with two bars on it: the paler bands far out.
    const d = -e;
    floor = -0.062 * d - 0.00030 * d * d + 1.05 * Math.exp(-(((d - 34) / 8) ** 2)) + 1.1 * Math.exp(-(((d - 74) / 12) ** 2));
    floor += smooth(6, 30, d) * (0.5 * broad + 0.18 * fine);
  }
  // Narrow at the saddle, wide on the sand. To the west it ends at the foot of
  // a cliff; to the east the hill comes down slowly.
  const open = smooth(150, 198, z), out = Math.max(0, -e);
  const half = 7 + 13 * smooth(112, 156, z) + (side < 0 ? 24 : 34) * open;
  const edge = side < 0 ? 24 - 11 * open : 28 + 20 * open;
  const wide = half + 2.2 * Math.sin(z * 0.19 + 1) * smooth(140, 170, z) + 3 * fine;
  // The cliff to the west stands in buttresses.
  const ribs = side < 0 ? 3.6 * open * Math.sin(z * 0.24 + 0.8 * Math.sin(z * 0.11)) ** 2 : 0;
  let w = 1 - smooth(wide - ribs, wide - ribs + edge, Math.abs(side));
  // Under water it opens like a fan, and sinks into the deep without an edge.
  const fan = 1 - smooth(34, 205, Math.hypot(x - 20, 1.12 * (z - 204)) + 30 * broad + 9 * Math.sin(Math.atan2(z - 204, x - 20) * 5 + 1));
  w = (w + (fan - w) * smooth(0, 16, out)) * smooth(110, 128, z);
  h += (floor - h) * w;
  // Each spire stands on its own reef.
  for (const [sx, sz, r] of SPIRES) {
    const q = Math.hypot(x - sx, z - sz) / r;
    if (q < 2.4) h = Math.max(h, 1.5 - 1.7 * q * q + 0.5 * fine);
  }
  return h;
}
