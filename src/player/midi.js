import { CHORDS, STRINGS, TUNINGS } from '../audio/harpVoice.js';

// A small MIDI keyboard at the harp, made for the Akai MPK mini mk3 and happy
// with any other: keys are strings, pads are chords, knobs shape the sound.
const LOWEST = 24; // the low C of the harp, as MIDI counts
const WHITE = [0, 2, 4, 5, 7, 9, 11];
export const PADS = { channel: 9, note: 36 }; // pad 1 as it leaves the factory
export const KNOBS = ['volume', 'brightness', 'echo', 'answer', 'tuning', 'octave']; // K1 to K6, controls 70 to 75

/** The string that sounds a piano key, and by how much its pedal must move it, or null. */
export function stringOf(note, tuning, inStyle = false) {
  const step = note - LOWEST, octave = Math.floor(step / 12), degree = step - octave * 12;
  let at = WHITE.indexOf(degree);
  if (at >= 0 || inStyle) {
    // In the style of the harp there is no wrong note: a black key joins its neighbour.
    if (at < 0) at = WHITE.indexOf(degree - 1);
    const i = octave * 7 + at;
    return i >= 0 && i < STRINGS ? { i, pedal: inStyle ? tuning.pedals[at] : 0 } : null;
  }
  const low = WHITE.indexOf(degree - 1), i = octave * 7 + low;
  // A black key belongs to two strings: take the one already set for it.
  const flat = tuning.pedals[low] !== 1 && tuning.pedals[low + 1] === -1 && i + 1 < STRINGS;
  return i >= 0 && i < STRINGS ? { i: flat ? i + 1 : i, pedal: flat ? -1 : 1 } : null;
}

/** A string, written or not, with what its pedal must do for a note. */
export function placeOf(note, tuning, string) {
  if (string === undefined) return stringOf(note, tuning);
  return { i: string, pedal: note - LOWEST - 12 * Math.floor(string / 7) - WHITE[string % 7] };
}
/** The name of a note as its key writes it: G flat in D flat major, F sharp in D. */
export function nameOf(note, tuning, string) {
  const found = placeOf(note, tuning, string);
  return found ? 'CDEFGAB'[found.i % 7] + ['♭', '', '♯'][found.pedal + 1] : '';
}

/** Fingers are heavier on small keys than on a piano: quiet notes stay within reach, loud ones too. */
export const force = (velocity) => 0.14 + 0.82 * (velocity / 127) ** 0.8;

/** What a message asks for, or null. */
export function read([status, a = 0, b = 0], pads = PADS) {
  const kind = status & 0xf0, channel = status & 0x0f;
  if (kind === 0x80 || (kind === 0x90 && !b)) return { type: 'off', note: a };
  if (kind === 0xb0 && a === 64) return { type: 'pedal', down: b >= 64 };
  if (kind === 0x90) {
    const n = a - pads.note;
    if (channel === pads.channel && n >= 0 && n < CHORDS * 2) return { type: 'chord', n: n % CHORDS, up: Math.floor(n / CHORDS), note: a, strength: force(b) };
    return { type: 'note', note: a, strength: force(b) };
  }
  if (kind === 0xe0) return { type: 'bend', value: ((b << 7 | a) - 8192) / 8192 };
  if (kind === 0xb0 && KNOBS[a - 70]) return { type: 'knob', name: KNOBS[a - 70], value: b / 127 };
  return null;
}
/** A knob turned through a few choices. */
export const choice = (value, count) => Math.min(count - 1, Math.floor(value * count));
export const tuningAt = (value) => TUNINGS[choice(value, TUNINGS.length)];

const STORE = 'endless-tide-pads-v1';
function loadPads() {
  try {
    const { channel, note } = JSON.parse(localStorage.getItem(STORE));
    if (Number.isInteger(channel) && Number.isInteger(note)) return { channel, note };
  } catch { /* nothing learnt, or storage unavailable */ }
  return PADS;
}

/** Listens to every keyboard plugged in, now or later. States: off, asking, waiting, on, blocked, denied, absent. */
export function createMidi({ onAction, onState }) {
  let access = null, state = 'off', name = '', pads = loadPads(), learning = false;
  const set = (next) => { state = next; onState({ state, name, learning }); };
  function hear({ data }) {
    if (learning && (data[0] & 0xf0) === 0x90 && data[2] > 0) {
      pads = { channel: data[0] & 0x0f, note: data[1] };
      learning = false;
      try { localStorage.setItem(STORE, JSON.stringify(pads)); } catch { /* storage unavailable */ }
      set(state);
    }
    const action = read(data, pads);
    if (action) onAction(action);
  }
  function plug() {
    const inputs = [...access.inputs.values()].filter((port) => port.state !== 'disconnected');
    for (const port of inputs) port.onmidimessage = hear;
    const best = inputs.find((port) => /mpk|akai/i.test(port.name)) || inputs[0];
    name = best?.name || '';
    set(best ? 'on' : 'waiting');
  }
  // Firefox does not say what a frame may do: inside another page, a refusal is that page's.
  const framed = () => { try { return window.self !== window.top; } catch { return true; } };
  const allowed = () => (document.permissionsPolicy || document.featurePolicy)?.allowsFeature?.('midi') !== false;
  return {
    get state() { return state; },
    async connect() {
      if (access) return plug();
      if (!allowed()) return set('blocked');
      if (!navigator.requestMIDIAccess) return set(framed() ? 'blocked' : 'absent');
      set('asking');
      try {
        access = await navigator.requestMIDIAccess();
        access.onstatechange = plug;
        plug();
      } catch (e) {
        set(framed() ? 'blocked' : 'denied');
      }
    },
    /** Without a question, for someone who has already said yes. */
    async resume() {
      if (access || state !== 'off' || !navigator.requestMIDIAccess || !allowed()) return;
      try { if ((await navigator.permissions.query({ name: 'midi' })).state === 'granted') this.connect(); } catch { /* not known: wait to be asked */ }
    },
    learn() {
      learning = !learning;
      set(state);
    },
  };
}
