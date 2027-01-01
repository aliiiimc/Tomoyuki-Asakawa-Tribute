// A piano that is half a room and half a memory. Each key is worked out string
// by string like the harp (harpVoice.js), then surrounded: a bloom that rises
// after the hammer has gone, a long hall, the other strings when the pedal is
// down. Three characters, and no recording anywhere.
export const LOW = 21, HIGH = 108; // the eighty-eight keys, as MIDI counts
export const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

export const CHARACTERS = [
  {
    // Felt between the hammers and the strings; the attack is a breath.
    id: 'felt', name: 'Felt',
    hammer: [620, 1.35], slope: 0.92, rise: [0.022, 0.008], life: 1.35, after: 0.62, unison: 1.25, stiff: 0.35, knock: 0.34, brush: 0.55,
    bloom: [[1, 0.20, 0.34], [2, 0.085, 0.55], [3, 0.018, 0.8]],
    colour: [1.3, 5.5, 260, 1500], release: 0.34, dry: 0.74, wet: 0.56, hall: [6.2, 0.030, 0.13, 2400, 0.55], level: 1.0,
  },
  {
    // Glass and water: clear at the top, with a halo an octave above.
    id: 'crystal', name: 'Crystal',
    hammer: [2100, 2.5], slope: 0.78, rise: [0.005, 0.0016], life: 1.55, after: 0.56, unison: 0.7, stiff: 0.45, knock: 0.20, brush: 0.30,
    bloom: [[2, 0.095, 0.50], [4, 0.040, 0.9], [3, 0.030, 0.7], [1, 0.07, 0.3]],
    colour: [2.2, 13, 700, 4200], release: 0.46, dry: 0.66, wet: 0.66, hall: [7.5, 0.024, 0.10, 6800, 0.30], level: 1.16,
  },
  {
    // Heard through an old tape and a closed door: warm, far, never quite still.
    id: 'dream', name: 'Old dream',
    hammer: [880, 1.6], slope: 0.88, rise: [0.010, 0.004], life: 1.15, after: 0.52, unison: 2.1, stiff: 0.55, knock: 0.42, brush: 0.70,
    bloom: [[1, 0.13, 0.28], [2, 0.05, 0.5]],
    colour: [1.5, 7, 320, 1900], release: 0.30, dry: 0.62, wet: 0.58, hall: [4.8, 0.040, 0.17, 1700, 0.70], level: 1.02,
    wow: [0.47, 0.0021], veil: [150, 2900],
  },
];

// One recording in three keys is enough: its neighbours are a semitone away.
export const ROOTS = Array.from({ length: 30 }, (_, k) => LOW + k * 3);
export const rootOf = (note) => ROOTS[Math.min(29, Math.max(0, Math.round((note - LOW) / 3)))];

const noise = (seed) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
// The soundboard: full in the bass, warm in the middle, no glare above.
const MODES = [[74, 1.9, 0.9], [128, 2.4, 1.0], [205, 2.4, 0.9], [330, 2.2, 0.75], [560, 1.9, 0.55], [960, 1.7, 0.40], [1900, 1.4, 0.26]];
function board(f) {
  let g = 0.60 / (1 + (52 / f) ** 2.4) + 0.14;
  for (const [f0, q, k] of MODES) { const d = q * (f / f0 - f0 / f); g += 0.36 * k / Math.sqrt(1 + d * d); }
  return g;
}

/** One key struck and held, both channels. */
export function renderKey(note, rate, c = CHARACTERS[0]) {
  const f0 = hertz(note), high = (note - LOW) / (HIGH - LOW), r = noise(9029 + note * 613);
  const life = Math.min(17, 13 * c.life * (f0 / 70) ** -0.36); // seconds to fall by 60 dB
  const length = Math.floor(rate * Math.min(8.5, life * 1.02 + 0.3)), left = new Float32Array(length), right = new Float32Array(length);
  const stiff = c.stiff * 1.0e-4 * 2 ** (Math.abs(note - 42) / 9.5), where = 0.125 - 0.03 * high, felt = c.hammer[0] + c.hammer[1] * f0;
  const partials = Math.min(40, Math.floor(Math.min(11000, rate * 0.45) / f0));
  // A partial, and how long it takes to come: at once for the string, slowly for the bloom.
  const add = (f, gain, seconds, phase, tilt, swell = 0) => {
    if (f > rate * 0.47 || gain < 2.5e-5) return;
    const w = 2 * Math.PI * f / rate, d = Math.exp(-6.9078 / (seconds * rate)), k2 = 2 * d * Math.cos(w), dd = d * d;
    const n = Math.min(length, Math.ceil(seconds * rate * Math.log(gain / 1.2e-5) / 6.9078)), a = gain * (1 + tilt), b = gain * (1 - tilt);
    let y1 = Math.sin(phase - w) / d, y2 = Math.sin(phase - 2 * w) / dd, up = swell ? 0 : 1;
    const step = swell ? 1 - Math.exp(-1 / (swell * rate)) : 0;
    for (let k = 0; k < n; k++) { const y = k2 * y1 - dd * y2; up += (1 - up) * step; left[k] += a * y * up; right[k] += b * y * up; y2 = y1; y1 = y; }
  };
  const unison = (note < 32 ? [0] : note < 48 ? [-0.5, 0.5] : [-1, 0.08, 1.06]).map((u) => u * c.unison);
  for (let n = 1; n <= partials; n++) {
    const f = n * f0 * Math.sqrt((1 + stiff * n * n) / (1 + stiff));
    const gain = (Math.abs(Math.sin(n * Math.PI * where)) + 0.02) / n ** c.slope * Math.exp(-((f / felt) ** 1.15)) * board(f) * (0.90 + 0.20 * r());
    const seconds = 1 / ((1 + 0.05 * (n - 1)) / life + (f / 4300) ** 1.7 * 1.25), tilt = 0.30 * Math.cos(n * 1.71 + note * 0.5);
    // Together at first, and the board drinks them; then apart, and they last.
    for (const [k, cents] of unison.entries()) {
      const ff = f * 2 ** (cents / 1200), wide = (k - (unison.length - 1) / 2) * 0.28;
      add(ff, gain * (1 - c.after) * 1.15 / unison.length, seconds * 0.42, 0.25 * r(), tilt);
      add(ff, gain * c.after / unison.length, seconds, 0.25 * r(), wide - tilt * 0.5);
    }
  }
  // What rises once the hammer has gone: pure tones, one leaning to each side.
  const body = (Math.abs(Math.sin(Math.PI * where)) + 0.02) * board(f0) * Math.exp(-((f0 / felt) ** 1.15));
  for (const [ratio, share, swell] of c.bloom) {
    const f = f0 * ratio, soft = 1 / (1 + (f / 2600) ** 2);
    for (const side of [-1, 1]) add(f * (1 + side * 0.0007), body * share * 2.1 * soft, life * 0.80 / ratio ** 0.35, r() * 6.283, side * 0.85, swell * (1 - 0.45 * high));
  }
  // Wood and felt: the key landing, the hammer, the board answering.
  for (const [f, k, s] of [[68, 0.030, 0.18], [112, 0.034, 0.14], [196, 0.022, 0.09]]) add(f * (0.97 + 0.06 * r()), k * c.knock * (0.7 + 0.9 * high), s, 0, 0.3 * (r() - 0.5));
  let soft = 0, slow = 0;
  const cut = Math.min(0.9, 2 * Math.PI * (700 + 0.7 * f0) / rate), low = 2 * Math.PI * 240 / rate;
  for (let k = 0; k < rate * 0.07; k++) { const x = r() * 2 - 1; soft += cut * (x - soft); slow += low * (x - slow); const e = 0.034 * c.brush * Math.exp(-k / (rate * 0.012)) * (soft - slow); left[k] += e; right[k] += e * 0.9; }
  const rise = Math.max(24, Math.floor(rate * (c.rise[0] + (c.rise[1] - c.rise[0]) * high))), fade = Math.floor(rate * 0.25);
  let energy = 1e-9, peak = 1e-9;
  for (let k = 0; k < rise; k++) { const e = (0.5 - 0.5 * Math.cos(Math.PI * k / rise)) ** 1.2; left[k] *= e; right[k] *= e; }
  for (let k = 0; k < fade; k++) { const e = k / fade; left[length - 1 - k] *= e; right[length - 1 - k] *= e; }
  for (let k = 0; k < length; k++) peak = Math.max(peak, Math.abs(left[k]), Math.abs(right[k]));
  for (let k = 0; k < rate * 0.4; k++) energy += left[k] ** 2 + right[k] ** 2;
  // Evened by what the ear receives, not by the height of the blow.
  // The middle of the keyboard sings a little over the rest.
  const sing = (0.80 + 0.42 * Math.min(1, Math.max(0, (high - 0.28) / 0.30))) * (1 - 0.30 * high ** 2.2);
  const loud = Math.sqrt(energy / (rate * 0.8)), level = Math.min(0.95 / peak, 0.215 * sing / loud);
  for (let k = 0; k < length; k++) { left[k] *= level; right[k] *= level; }
  return [left, right];
}

/** The hall of a character: it gathers before it fades, and darkens as it goes. */
export function renderHall([seconds, before, gather, bright, dark], rate) {
  const length = Math.floor(rate * seconds), start = Math.floor(before * rate);
  return [0, 1].map((side) => {
    const r = noise(3301 + side * 977), ch = new Float32Array(length);
    let y = 0, y2 = 0, z = 0;
    for (let k = start; k < length; k++) {
      const t = (k - start) / rate, f = bright * ((1 - dark) * Math.exp(-t * 0.9) + dark * Math.exp(-t * 3)) + 260, a = 1 - Math.exp(-2 * Math.PI * f / rate);
      y += a * (r() * 2 - 1 - y); y2 += a * (y - y2); z += 0.010 * (y2 - z);
      ch[k] = (y2 - z) * (1 - Math.exp(-t / gather)) ** 1.5 * Math.exp(-6.9078 * t / (seconds * 0.96)) / a ** 0.75 * Math.min(1, (length - k) / (rate * 0.3));
    }
    return even(ch);
  });
}
/** All the strings of the piano, free: what the pedal lets out. */
export function renderOpenStrings(rate) {
  const length = Math.floor(rate * 4.2), r = noise(4409), out = [new Float32Array(length), new Float32Array(length)];
  for (let n = 31; n < 86; n++) for (const ratio of [1, 2]) {
    const f = hertz(n) * ratio * (1 + 0.0006 * (r() - 0.5));
    if (f > 3200) continue;
    const s = 4.4 * (f / 130) ** -0.30, w = 2 * Math.PI * f / rate, d = Math.exp(-6.9078 / (s * rate)), c = 2 * d * Math.cos(w), dd = d * d;
    for (const ch of out) {
      const gain = (0.5 + r()) / ratio, phase = 6.283 * r();
      let y1 = Math.sin(phase - w) / d, y2 = Math.sin(phase - 2 * w) / dd;
      for (let k = 0; k < length; k++) { const y = c * y1 - dd * y2; ch[k] += gain * y; y2 = y1; y1 = y; }
    }
  }
  const bloom = Math.floor(rate * 0.16), fade = Math.floor(rate * 0.5);
  return out.map((ch) => { for (let k = 0; k < bloom; k++) ch[k] *= (k / bloom) ** 1.5; for (let k = 0; k < fade; k++) ch[length - 1 - k] *= k / fade; return even(ch); });
}
function even(ch) {
  let e = 0;
  for (const v of ch) e += v * v;
  const k = 1 / Math.sqrt(e);
  for (let i = 0; i < ch.length; i++) ch[i] *= k;
  return ch;
}
/** The last keys have no damper: their strings are too short to need one. */
export const damped = (note) => note < 90;
