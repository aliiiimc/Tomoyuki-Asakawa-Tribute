// The sound of a concert harp, worked out string by string. No recording: each
// string is the sum of its partials, every one with its own strength and its
// own way of dying, which is what tells a plucked gut string from a bell or a
// guitar. Pure functions, so that they can be listened to by the tests.

export const STRINGS = 47; // from the low C to the high G, as on a concert harp
const NATURALS = [0, 2, 4, 5, 7, 9, 11], C1 = 32.703;

/** What a string gives with its pedal in the middle. */
export const natural = (i) => C1 * 2 ** ((NATURALS[i % 7] + 12 * Math.floor(i / 7)) / 12);

// Seven pedals, one for each note, C D E F G A B: each lowers or raises it by a
// semitone in every octave at once. Two neighbours can be made to agree, which
// is how a harpist plays a glissando without a wrong note.
export const TUNINGS = [
  { id: 'major', name: 'D major', pedals: [1, 0, 0, 1, 0, 0, 0] },
  { id: 'minor', name: 'D minor', pedals: [0, 0, 0, 0, 0, 0, -1] },
  { id: 'five', name: 'Five notes', pedals: [-1, 0, 0, 1, -1, 0, 0] },
  { id: 'night', name: 'Night', pedals: [0, 0, 1, 0, 0, 0, 1] },
  { id: 'sakura', name: 'Old Japan', pedals: [0, 0, -1, 0, 0, 0, -1] },
  { id: 'dream', name: 'Whole tones', pedals: [0, 0, 0, 1, 1, 1, 1] },
];
export const pitchOf = (i, tuning) => natural(i) * 2 ** (tuning.pedals[i % 7] / 12);

// Chords: one for each note of the tuning, counted from D, spread as a harpist
// spreads them, the root under the left hand and the rest under the right.
export const CHORDS = 8; // the seven, and the first again an octave higher
const SPREAD = [-7, -3, 0, 2, 4, 7];
/** The strings of chord `n` for hands at a given octave, from the lowest. */
export const chordOf = (n, octave) => SPREAD.map((s) => (octave + 1) * 7 + 1 + n + s).filter((i) => i >= 0 && i < STRINGS);
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const KINDS = { '4,7': '', '3,7': 'm', '3,6': '°', '4,8': '+', '2,7': 'sus2', '5,7': 'sus4' };
/** What a musician calls it, in the tuning of the pedals. */
export function chordName(n, tuning) {
  const at = [0, 2, 4].map((s) => (NATURALS[(1 + n + s) % 7] + tuning.pedals[(1 + n + s) % 7] + 12) % 12);
  const names = tuning.pedals.some((p) => p < 0) && !tuning.pedals.some((p) => p > 0) ? FLAT : SHARP;
  // The lowest note first; if that says nothing, the same three notes turned over.
  for (const root of at) {
    const kind = KINDS[at.map((a) => (a - root + 12) % 12).filter(Boolean).sort((a, b) => a - b).join()];
    if (kind !== undefined) return names[root] + kind;
  }
  return names[at[0]];
}

const noise = (seed) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
// The sound box: weak under its first air mode, with a few broad resonances.
const MODES = [[98, 2.6, 1.0], [172, 3.2, 1.3], [246, 3.0, 0.9], [398, 3.4, 0.8], [640, 2.8, 0.55], [1080, 2.4, 0.5], [2100, 1.8, 0.35]];
function box(f) {
  let g = 0.62 / (1 + (72 / f) ** 2.4) + 0.10;
  for (const [f0, q, k] of MODES) { const d = q * (f / f0 - f0 / f); g += 0.42 * k / Math.sqrt(1 + d * d); }
  return g;
}

/** One pluck of string `i`, both channels, at a given sample rate. */
export function renderString(i, rate) {
  const f0 = natural(i), r = noise(4711 + i * 977), high = i / (STRINGS - 1);
  const life = Math.min(9.8, 10.4 * (f0 / 62) ** -0.44); // seconds to fall by 60 dB
  const length = Math.floor(rate * Math.min(9, life * 1.12 + 0.3)), left = new Float32Array(length), right = new Float32Array(length);
  const stiff = Math.min(5e-4, 2.6e-5 * (f0 / 65) ** 1.05), where = 0.415 - 0.085 * high, finger = 1500 + 3.1 * f0;
  const partials = Math.min(64, Math.floor(Math.min(15000, rate * 0.45) / f0));
  // Twice each: across the strings, where the board drinks the sound quickly,
  // and along them, where it is weaker and stays. They are never quite in tune.
  const add = (f, gain, seconds, phase, tilt) => {
    if (f > rate * 0.47 || gain < 2e-5) return;
    const w = 2 * Math.PI * f / rate, d = Math.exp(-6.9078 / (seconds * rate)), c = 2 * d * Math.cos(w), dd = d * d;
    const n = Math.min(length, Math.ceil(seconds * rate * Math.log(gain / 1.2e-5) / 6.9078)), a = gain * (1 + tilt), b = gain * (1 - tilt);
    let y1 = Math.sin(phase - w) / d, y2 = Math.sin(phase - 2 * w) / dd;
    for (let k = 0; k < n; k++) { const y = c * y1 - dd * y2; left[k] += a * y; right[k] += b * y; y2 = y1; y1 = y; }
  };
  for (let n = 1; n <= partials; n++) {
    const f = n * f0 * Math.sqrt(1 + stiff * n * n);
    const gain = (Math.abs(Math.sin(n * Math.PI * where)) + 0.025) / n ** 1.08 * Math.exp(-((f / finger) ** 1.25)) * box(f) * (0.86 + 0.28 * r());
    const seconds = 1 / ((1 + 0.10 * (n - 1)) / life + (f / 5200) ** 1.7 * 1.5), tilt = 0.30 * Math.cos(n * 1.93 + i * 0.7);
    add(f, gain * 0.70, seconds * (0.46 + 0.08 * r()), 0.4 * r(), tilt);
    add(f * (1 + 0.00022 + 0.0002 * r()) + 0.10 + 0.10 * r(), gain * 0.48, seconds, 0.4 * r(), -tilt * 0.8);
  }
  // The flesh leaving the string, and the knock it gives the board.
  for (const [f, k, s] of [[104, 0.05, 0.20], [178, 0.055, 0.15], [252, 0.035, 0.11], [612, 0.018, 0.06]]) add(f * (0.97 + 0.06 * r()), k * (0.6 + 0.6 * high), s, 0, 0.2 * (r() - 0.5));
  let soft = 0, slow = 0;
  const brush = Math.floor(rate * 0.045), cut = Math.min(0.9, 2 * Math.PI * (1500 + 2.0 * f0) / rate), body = 2 * Math.PI * 420 / rate;
  for (let k = 0; k < brush; k++) { const x = r() * 2 - 1; soft += cut * (x - soft); slow += body * (x - slow); const e = 0.055 * Math.exp(-k / (rate * 0.0065)) * (soft - slow); left[k] += e; right[k] += e * 0.9; }
  // It starts from rest, and ends there.
  let peak = 1e-9;
  const rise = Math.max(24, Math.floor(rate * (0.0026 - 0.0016 * high))), fade = Math.floor(rate * 0.12);
  for (let k = 0; k < rise; k++) { const e = 0.5 - 0.5 * Math.cos(Math.PI * k / rise); left[k] *= e; right[k] *= e; }
  for (let k = 0; k < fade; k++) { const e = k / fade; left[length - 1 - k] *= e; right[length - 1 - k] *= e; }
  for (let k = 0; k < length; k++) peak = Math.max(peak, Math.abs(left[k]), Math.abs(right[k]));
  // Ears are less sensitive down there, and quicker to be hurt up there.
  const level = (0.94 - 0.36 * high ** 1.5) / peak;
  for (let k = 0; k < length; k++) { left[k] *= level; right[k] *= level; }
  return [left, right];
}

/** All the other strings, answering very softly whatever is played: only what is in tune with them. */
export function renderSympathy(tuning, rate) {
  const length = Math.floor(rate * 3.4), out = [new Float32Array(length), new Float32Array(length)], r = noise(1993);
  for (let i = 0; i < STRINGS; i++) for (let n = 1; n <= (i < 21 ? 4 : 2); n++) {
    const f = pitchOf(i, tuning) * n;
    if (f > 4200) continue;
    const seconds = 3.6 * (f / 130) ** -0.32, w = 2 * Math.PI * f / rate, d = Math.exp(-6.9078 / (seconds * rate)), c = 2 * d * Math.cos(w), dd = d * d;
    for (const ch of out) {
      const gain = (0.5 + r()) / n, phase = 6.283 * r();
      let y1 = Math.sin(phase - w) / d, y2 = Math.sin(phase - 2 * w) / dd;
      for (let k = 0; k < length; k++) { const y = c * y1 - dd * y2; ch[k] += gain * y; y2 = y1; y1 = y; }
    }
  }
  const bloom = Math.floor(rate * 0.09), fade = Math.floor(rate * 0.4);
  return out.map((ch) => { for (let k = 0; k < bloom; k++) ch[k] *= (k / bloom) ** 1.5; for (let k = 0; k < fade; k++) ch[length - 1 - k] *= k / fade; return even(ch); });
}

/** The air over the lagoon: a few reflections off the water and the banks, then a tail that darkens. */
export function renderAir(rate) {
  const length = Math.floor(rate * 3.6), r = noise(2002);
  return [0, 1].map((side) => {
    const ch = new Float32Array(length), start = Math.floor(rate * 0.021);
    let y = 0, z = 0;
    for (let k = start; k < length; k++) {
      const t = (k - start) / rate, a = 0.05 + 0.62 * Math.exp(-t * 2.3);
      y += a * (r() * 2 - 1 - y); z += 0.012 * (y - z);
      ch[k] = (y - z) * Math.exp(-6.9078 * t / 3.1) * Math.min(1, t / 0.05) / Math.sqrt(a);
    }
    for (const [ms, k] of [[11, 0.5], [19, -0.4], [31, 0.34], [47, 0.3], [68, -0.22]]) ch[Math.floor(rate * (ms + side * 3.1) / 1000)] += k * 5;
    return even(ch);
  });
}
function even(ch) {
  let e = 0;
  for (const v of ch) e += v * v;
  const k = 1 / Math.sqrt(e);
  for (let i = 0; i < ch.length; i++) ch[i] *= k;
  return ch;
}
