// An old upright, worked out string by string like the harp (harpVoice.js).
// What makes it a piano: a felt hammer close to the end of the string, two or
// three strings to a note that slowly fall out of step, and stiffness, which
// spreads the partials a little wider than they should be.
export const LOW = 21, HIGH = 108; // the eighty-eight keys, as MIDI counts
export const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

// One recording in three keys is enough: its neighbours are a semitone away.
export const ROOTS = Array.from({ length: 30 }, (_, k) => LOW + k * 3);
export const rootOf = (note) => ROOTS[Math.min(29, Math.max(0, Math.round((note - LOW) / 3)))];

const noise = (seed) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
// The soundboard of a small instrument: thin in the bass, warm in the middle.
const MODES = [[88, 2.2, 0.8], [135, 2.8, 1.0], [210, 2.6, 0.9], [340, 2.6, 0.75], [560, 2.2, 0.6], [950, 2.0, 0.5], [1900, 1.6, 0.4], [3200, 1.6, 0.22]];
function board(f) {
  let g = 0.55 / (1 + (68 / f) ** 2.6) + 0.12;
  for (const [f0, q, k] of MODES) { const d = q * (f / f0 - f0 / f); g += 0.40 * k / Math.sqrt(1 + d * d); }
  return g;
}

/** One key struck and held, both channels. */
export function renderKey(note, rate) {
  const f0 = hertz(note), high = (note - LOW) / (HIGH - LOW), r = noise(9029 + note * 613);
  const life = Math.min(15, 14 * (f0 / 70) ** -0.42); // seconds to fall by 60 dB
  const length = Math.floor(rate * Math.min(8.5, life * 1.02 + 0.2)), left = new Float32Array(length), right = new Float32Array(length);
  const stiff = 1.1e-4 * 2 ** (Math.abs(note - 42) / 9.5) * (note < 42 ? 0.7 : 1), where = 0.121 - 0.03 * high, felt = 1800 + 2.3 * f0;
  const partials = Math.min(48, Math.floor(Math.min(12000, rate * 0.45) / f0));
  const add = (f, gain, seconds, phase, tilt) => {
    if (f > rate * 0.47 || gain < 2.5e-5) return;
    const w = 2 * Math.PI * f / rate, d = Math.exp(-6.9078 / (seconds * rate)), c = 2 * d * Math.cos(w), dd = d * d;
    const n = Math.min(length, Math.ceil(seconds * rate * Math.log(gain / 1.5e-5) / 6.9078)), a = gain * (1 + tilt), b = gain * (1 - tilt);
    let y1 = Math.sin(phase - w) / d, y2 = Math.sin(phase - 2 * w) / dd;
    for (let k = 0; k < n; k++) { const y = c * y1 - dd * y2; left[k] += a * y; right[k] += b * y; y2 = y1; y1 = y; }
  };
  // The strings of one note, a hair apart, as an old tuner leaves them.
  const unison = note < 32 ? [0] : note < 48 ? [-0.35, 0.35] : [-0.55, 0.04, 0.6];
  for (let n = 1; n <= partials; n++) {
    const f = n * f0 * Math.sqrt((1 + stiff * n * n) / (1 + stiff));
    const gain = (Math.abs(Math.sin(n * Math.PI * where)) + 0.02) / n ** 0.60 * Math.exp(-((f / felt) ** 1.05)) * board(f) * (0.88 + 0.24 * r());
    const seconds = 1 / ((1 + 0.055 * (n - 1)) / life + (f / 4600) ** 1.8 * 1.3), tilt = 0.26 * Math.cos(n * 1.71 + note * 0.5);
    // Together at first, and the board drinks them; then apart, and they last.
    for (const cents of unison) {
      const ff = f * 2 ** (cents / 1200);
      add(ff, gain * 0.72 / unison.length, seconds * 0.46, 0.25 * r(), tilt);
      add(ff, gain * 0.42 / unison.length, seconds, 0.25 * r(), -tilt * 0.7);
    }
  }
  // Wood and felt: the key landing, the hammer, the board answering.
  for (const [f, k, s] of [[72, 0.030, 0.16], [118, 0.040, 0.13], [205, 0.030, 0.09], [430, 0.016, 0.05]]) add(f * (0.97 + 0.06 * r()), k * (0.7 + 0.9 * high), s, 0, 0.3 * (r() - 0.5));
  let soft = 0, slow = 0;
  const cut = Math.min(0.9, 2 * Math.PI * (1300 + 1.2 * f0) / rate), body = 2 * Math.PI * 300 / rate;
  for (let k = 0; k < rate * 0.05; k++) { const x = r() * 2 - 1; soft += cut * (x - soft); slow += body * (x - slow); const e = 0.05 * Math.exp(-k / (rate * 0.0075)) * (soft - slow); left[k] += e; right[k] += e * 0.92; }
  const rise = Math.max(20, Math.floor(rate * (0.0022 - 0.0014 * high))), fade = Math.floor(rate * 0.1);
  let peak = 1e-9;
  for (let k = 0; k < rise; k++) { const e = 0.5 - 0.5 * Math.cos(Math.PI * k / rise); left[k] *= e; right[k] *= e; }
  for (let k = 0; k < fade; k++) { const e = k / fade; left[length - 1 - k] *= e; right[length - 1 - k] *= e; }
  for (let k = 0; k < length; k++) peak = Math.max(peak, Math.abs(left[k]), Math.abs(right[k]));
  const level = (0.95 - 0.34 * high ** 1.4) / peak;
  for (let k = 0; k < length; k++) { left[k] *= level; right[k] *= level; }
  return [left, right];
}
/** The last keys have no damper: their strings are too short to need one. */
export const damped = (note) => note < 90;
