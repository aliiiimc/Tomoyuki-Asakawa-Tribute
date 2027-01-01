import { CHARACTERS, HIGH, LOW } from '../audio/pianoVoice.js';

// The computer keyboard laid out as every piano on a computer is: the bottom
// row and the one above it make a first manual, the two top rows a second one
// an octave higher. Read by where a key is, never by what is printed on it.
export const MANUAL = Object.fromEntries([
  ...['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma', 'KeyL', 'Period', 'Semicolon', 'Slash'].map((code, k) => [code, k]),
  ...['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP', 'BracketLeft', 'Equal', 'BracketRight'].map((code, k) => [code, 12 + k]),
]);
export const SPAN = 32; // keys under the hands at once
export const PLACES = 5; // octaves the hands can start from, from the second C
/** The lowest key under the hands. */
export const baseOf = (octave) => 24 + 12 * octave;

const STORE = 'endless-tide-piano-v1';
function loadCharacter() {
  try { return CHARACTERS.find((c) => c.id === localStorage.getItem(STORE)) || CHARACTERS[0]; } catch { return CHARACTERS[0]; }
}

/** The visitor's hands on the piano of the house. It never plays by itself. */
export function createPianist({ audio, piano, sounding, reachable, hear = () => null, onPress, onNext, onChange }) {
  let octave = 2, character = loadCharacter();
  const down = new Map(); // what holds a key down → the keys
  function press(note, strength = 0.6, by = `key ${note}`) {
    if (note < LOW || note > HIGH) return;
    if (down.has(by)) release(by);
    // In a lesson a note counts in any octave, and sounds where it was written.
    const notes = hear(note) || [note];
    down.set(by, notes);
    for (const n of notes) {
      piano.press(n, true);
      onPress?.(n, true);
      if (sounding()) audio.strike(n, strength);
    }
  }
  function release(by) {
    const notes = down.get(by);
    if (!notes) return;
    down.delete(by);
    const still = [...down.values()].flat();
    for (const note of notes) if (!still.includes(note)) {
      piano.press(note, false);
      onPress?.(note, false);
      audio.lift(note);
    }
  }
  const change = () => onChange?.({ octave, base: baseOf(octave), pedal, character });
  let pedal = false;
  const api = {
    press, release,
    get seated() { return reachable(); },
    get octave() { return octave; },
    shift(by) {
      octave = Math.max(0, Math.min(PLACES - 1, octave + by));
      change();
    },
    place(at) { api.shift(at - octave); },
    get character() { return character; },
    /** Another piano, without a sound: only the next keys will tell. */
    choose(id) {
      const next = CHARACTERS.find((c) => c.id === id);
      if (!next || next === character) return;
      character = next;
      audio.setCharacter(id);
      try { localStorage.setItem(STORE, id); } catch { /* storage unavailable */ }
      change();
    },
    // ---- what a teacher needs of the piano
    begin() {}, end() {},
    sound(note, strength, delay, seconds, string, until) {
      const tap = (on, when) => setTimeout(() => { piano.press(note, on); onPress?.(note, on); }, when * 1000);
      tap(true, delay);
      tap(false, delay + Math.max(0.12, seconds - 0.05));
      // The example changes the pedal with the harmony, and lets the rest ring.
      if (sounding()) audio.strike(note, strength, delay, Math.max(seconds, until ?? 0));
    },
    showNext(notes) {
      piano.show(notes);
      onNext?.(notes);
    },
    hush: () => audio.liftAll(),
    pedal(on) {
      if (on === pedal) return;
      pedal = on;
      audio.setPedal(on);
      change();
    },
    prepare() {
      audio.setCharacter(character.id);
      audio.warmPiano();
      change();
    },
    /** Hands off: when one stands up or looks away. */
    leave() {
      for (const by of [...down.keys()]) release(by);
      pedal = false;
      audio.setPedal(false);
      change();
    },
  };

  // Seated, the whole keyboard belongs to the piano; Escape alone goes through.
  addEventListener('keydown', (e) => {
    if (!reachable() || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape' || e.key === 'Tab') return;
    if (e.target.closest?.('textarea,input,select,[contenteditable]')) return;
    if (/^F\d/.test(e.key) || (e.key === 'Enter' && e.target.closest?.('button'))) return;
    const step = MANUAL[e.code];
    if (step === undefined && !/^(Key|Digit|Intl|Home|Minus|Equal|Quote|Space|Arrow|Backspace|Enter|Shift)/.test(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (step !== undefined) press(baseOf(octave) + step, e.shiftKey ? 0.86 : 0.56 + 0.05 * (Math.random() - 0.5), e.code);
    else if (e.code === 'Space') api.pedal(true);
    else if (e.code === 'ArrowUp' || e.code === 'ArrowRight') api.shift(1);
    else if (e.code === 'ArrowDown' || e.code === 'ArrowLeft') api.shift(-1);
  }, true);
  addEventListener('keyup', (e) => {
    if (e.code === 'Space') api.pedal(false);
    else release(e.code);
  });
  addEventListener('blur', api.leave);
  return api;
}
