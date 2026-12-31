import * as THREE from 'three';
import { STAGE } from '../world/lagoon.js';
import { placeOf, stringOf } from './midi.js';
import { CHORDS, STRINGS, TUNINGS, chordOf, natural, pitchOf } from '../audio/harpVoice.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// The letters are three rows of strings, read by where a key is and not by what
// is printed on it. Along a row one goes up string by string; each row starts
// an octave above the one below. The figures above them are whole chords.
export const ROWS = [
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'],
  ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
];
const PLACE = new Map(ROWS.flatMap((row, r) => row.map((code, k) => [code, (2 - r) * 7 + k])));
export const OCTAVES = 4; // how many places the hands can take along the strings
/** The string under a key, for hands at a given octave, or -1. */
export function stringFor(code, octave) {
  const place = PLACE.get(code), i = place === undefined ? -1 : place + octave * 7;
  return i < STRINGS ? i : -1;
}

const OCTAVE = 8, PACE = 0.048; // strings in a short glissando, seconds between two of them
/** Where a glissando goes from a string: on from the hand, never back to the end of the harp. */
export function glide(from, back) {
  const step = from + OCTAVE - 1 >= STRINGS ? -1 : from - OCTAVE + 1 < 0 ? 1 : back;
  return { at: from, step };
}

/** The visitor's hands on the harp of the garden. It never plays by itself. */
export function createHarpist({ canvas, camera, garden, audio, sounding, reachable, hear = () => null, onNote, onNext, onChord, onChange }) {
  const { harp, life } = garden;
  let tuning = TUNINGS[0], chosen = false, octave = 1;
  const fingers = new Map(); // one per pointer, so that ten can play on glass
  const p = new THREE.Vector2(), away = new THREE.Vector3();
  const near = () => camera.position.distanceTo(harp.group.position) < 70;

  let last = -1, back = 1; // where the hand is, and which way it goes next
  function show(i, strength) {
    if (!near()) return;
    harp.pluck(i, strength);
    const from = harp.middle(i);
    away.set(from.x - STAGE.x, 0.25, from.z - STAGE.z).multiplyScalar(0.5).add(new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5));
    life.notes.emit(from, away, 1 - i / STRINGS);
    onNote?.(strength, i);
  }
  /** In a lesson a string is asked by its letter, and sounds where the music wrote it. */
  function taught(note, strength) {
    const written = hear(note);
    if (!written) return false;
    for (const n of written) sound(n, strength);
    return true;
  }
  // C sharp and D flat are two strings: the music says which, step by step.
  let now = new Map(), coming = new Map();
  const spelling = (step) => new Map(step?.notes.filter((n) => n.string !== undefined).map((n) => [n.note, n.string]));
  const place = (note, string) => placeOf(note, lent || tuning, string);
  /** One written note, with whatever its pedal must do for it. */
  function sound(note, strength, delay = 0, string = now.get(note)) {
    const found = place(note, string);
    if (!found) return;
    last = found.i;
    back = 1;
    delay ? setTimeout(() => show(found.i, strength), delay * 1000) : show(found.i, strength);
    if (sounding()) audio.string(found.i, natural(found.i) * 2 ** (found.pedal / 12), strength, (found.i / STRINGS - 0.5) * 0.9, 1, delay);
  }
  let lent = null; // the key of a lesson, while it lasts
  const letterOf = (i) => next.find((n) => place(n, coming.get(n))?.i % 7 === i % 7);
  function touch(i, strength) {
    const asked = lent ? letterOf(i) : undefined;
    if (asked !== undefined && taught(asked, strength)) return;
    last = i;
    back = 1;
    show(i, strength);
    if (!sounding()) return;
    audio.tuneStrings(tuning);
    audio.string(i, pitchOf(i, lent || tuning), strength, (i / STRINGS - 0.5) * 0.9);
  }
  let next = [];
  let chord = [];
  /** A chord, rolled from the bottom as on a real harp. */
  function strum(n, strength = 0.6, up = 0) {
    const next = chordOf(n, Math.min(OCTAVES - 1, octave + up));
    run = null;
    if (sounding()) {
      // The hand leaves the chord before, so that two harmonies never blur.
      audio.tuneStrings(tuning);
      audio.dampStrings(chord.filter((i) => !next.includes(i)), 0.4);
    }
    chord = next;
    onChord?.(n);
    next.forEach((i, k) => {
      const v = strength * (k === 0 ? 1 : 0.80 + 0.03 * k), late = k * 0.034;
      setTimeout(() => show(i, v), late * 1000);
      if (sounding()) audio.string(i, pitchOf(i, tuning), v, (i / STRINGS - 0.5) * 0.9, 1, late);
    });
    last = next.at(-1);
    back = 1;
  }
  /** A key of a MIDI keyboard: the very note it bears, or the string of the style under it. */
  function key(note, strength, inStyle) {
    if (lent && taught(note, strength)) return;
    const found = stringOf(note, tuning, inStyle);
    if (!found) return;
    const { i, pedal } = found;
    last = i;
    back = 1;
    show(i, strength);
    if (!sounding()) return;
    audio.tuneStrings(tuning);
    audio.string(i, natural(i) * 2 ** (pedal / 12), strength, (i / STRINGS - 0.5) * 0.9, 1, 0, `key ${note}`);
  }
  const at = (e, out) => out.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);

  /** Returns true when the finger found a string. */
  function press(e) {
    if (!reachable()) return false;
    at(e, p);
    fingers.set(e.pointerId, { x: p.x, y: p.y, time: e.timeStamp, held: true });
    const i = harp.nearest(p, camera, e.pointerType === 'mouse' ? 0.024 : 0.045);
    if (i >= 0) touch(i, 0.74);
    return i >= 0;
  }
  canvas.addEventListener('pointermove', (e) => {
    // A mouse only has to brush the strings; a finger must press.
    const last = fingers.get(e.pointerId), held = !!last?.held;
    if (!reachable() || (!held && e.pointerType !== 'mouse')) { fingers.delete(e.pointerId); return; }
    at(e, p);
    if (last) {
      const pace = Math.hypot((p.x - last.x) * camera.aspect, p.y - last.y) / Math.max(8, e.timeStamp - last.time) * 1000;
      const hits = harp.sweep(last, p, camera);
      for (const i of hits) touch(i, clamp((held ? 0.42 : 0.26) + pace * 0.09, 0.22, 0.95) / (1 + hits.length * 0.03));
    }
    fingers.set(e.pointerId, { x: p.x, y: p.y, time: e.timeStamp, held });
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => {
    const f = fingers.get(e.pointerId);
    if (f && e.pointerType === 'mouse') f.held = false;
    else fingers.delete(e.pointerId);
  });

  let run = null; // a glissando under way
  const change = () => onChange?.({ tuning, octave });
  const api = {
    press,
    get seated() { return reachable(); },
    get running() { return !!run; },
    get tuning() { return tuning; },
    get octave() { return octave; },
    /** The pedals follow the light, until someone sets them. */
    tune(id) {
      if (chosen || tuning.id === id) return;
      tuning = TUNINGS.find((t) => t.id === id) || TUNINGS[0];
      change();
    },
    /** Sets the pedals, without a sound: only the next strings touched will tell. */
    choose(id) {
      chosen = true;
      tuning = TUNINGS.find((t) => t.id === id) || tuning;
      if (sounding()) audio.tuneStrings(tuning);
      change();
    },
    place(at) {
      api.shift(at - octave);
    },
    shift(by) {
      octave = clamp(octave + by, 0, OCTAVES - 1);
      change();
    },
    prepare() {
      audio.tuneStrings(tuning);
      audio.warmStrings();
      change();
    },
    touch,
    strum,
    key,
    // ---- what a teacher needs of the harp
    begin(piece) { lent = { pedals: piece.pedals }; },
    end() { lent = null; },
    spelled(step) { now = spelling(step); },
    sound: (note, strength, delay, seconds, string) => sound(note, strength, delay, string),
    showNext(notes, step) {
      next = notes;
      coming = spelling(step);
      const strings = notes.map((n) => place(n, coming.get(n))?.i).filter((i) => i !== undefined);
      harp.show(strings);
      onNext?.(strings);
    },
    hush: () => audio.dampStrings(),
    damp() {
      run = null;
      audio.dampStrings();
    },
    /** From where the hand is, one octave and no more, or for as long as it is held; the next one comes back. */
    glissando() {
      const path = glide(last < 0 ? (octave + 1) * 7 + 1 : last, back);
      run = { ...path, clock: PACE, count: 0, held: true };
    },
    release() {
      if (run) run.held = false;
    },
    update(dt) {
      if (!run) return;
      run.clock += dt;
      if (!reachable()) { run = null; return; }
      while (run.clock >= PACE) {
        run.clock -= PACE;
        const { at: i, step } = run;
        touch(i, 0.34 + 0.24 * Math.min(1, run.count / (OCTAVE - 1)));
        back = -step;
        run.count++;
        run.at += step;
        if (run.at < 0 || run.at >= STRINGS || (!run.held && run.count >= OCTAVE)) { run = null; return; }
      }
    },
  };

  // Seated, the whole keyboard belongs to the harp. Listening first keeps every
  // other shortcut of the page quiet; Escape alone goes through, to stand up.
  addEventListener('keydown', (e) => {
    if (!reachable() || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape' || e.key === 'Tab') return;
    if (e.target.closest?.('textarea,input,select,[contenteditable]')) return;
    const { code } = e, i = stringFor(code, octave), n = /^Digit[1-9]$/.test(code) ? Number(code.at(-1)) - 1 : -1, act = {
      Space: api.glissando, Enter: () => {}, Backspace: api.damp,
      ArrowUp: () => api.shift(1), ArrowDown: () => api.shift(-1),
      ArrowRight: () => api.choose(TUNINGS[(TUNINGS.indexOf(tuning) + 1) % TUNINGS.length].id),
      ArrowLeft: () => api.choose(TUNINGS[(TUNINGS.indexOf(tuning) + TUNINGS.length - 1) % TUNINGS.length].id),
    }[code];
    if (/^F\d/.test(e.key) || (i < 0 && !act && !/^(Key|Digit|Intl|Home|Minus|Equal)/.test(code) && !PLACE.has(code))) return;
    if (e.key === 'Enter' && e.target.closest?.('button')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (n >= 0 && n < CHORDS) strum(n, e.shiftKey ? 0.88 : 0.6);
    else if (i >= 0) touch(i, (e.shiftKey ? 0.94 : 0.66) + 0.06 * (Math.random() - 0.5));
    else act?.();
  }, true);
  addEventListener('keyup', (e) => { if (e.code === 'Space') api.release(); });
  addEventListener('blur', api.release);
  return api;
}
