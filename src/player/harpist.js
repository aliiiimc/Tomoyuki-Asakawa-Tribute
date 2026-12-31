import * as THREE from 'three';
import { STAGE } from '../world/lagoon.js';
import { STRINGS, TUNINGS, pitchOf } from '../audio/harpVoice.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// The keyboard as four rows of strings, read by where a key is and not by what
// is printed on it. Along a row one goes up string by string; each row starts
// an octave above the one below, so that a chord falls under one hand.
export const ROWS = [
  ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'],
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'],
  ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
];
const PLACE = new Map(ROWS.flatMap((row, r) => row.map((code, k) => [code, (3 - r) * 7 + k])));
export const OCTAVES = 3; // how many places the hands can take along the strings
/** The string under a key, for hands at a given octave, or -1. */
export function stringFor(code, octave) {
  const place = PLACE.get(code), i = place === undefined ? -1 : place + octave * 7;
  return i < STRINGS ? i : -1;
}

/** The visitor's hands on the harp of the garden. It never plays by itself. */
export function createHarpist({ canvas, camera, garden, audio, sounding, reachable, onNote, onChange }) {
  const { harp, life } = garden;
  let tuning = TUNINGS[0], chosen = false, octave = 1;
  const fingers = new Map(); // one per pointer, so that ten can play on glass
  const p = new THREE.Vector2(), away = new THREE.Vector3();
  const near = () => camera.position.distanceTo(harp.group.position) < 70;

  function show(i, strength) {
    if (!near()) return;
    harp.pluck(i, strength);
    const from = harp.middle(i);
    away.set(from.x - STAGE.x, 0.25, from.z - STAGE.z).multiplyScalar(0.5).add(new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5));
    life.notes.emit(from, away, 1 - i / STRINGS);
    onNote?.(strength, i);
  }
  function touch(i, strength) {
    show(i, strength);
    if (!sounding()) return;
    audio.tuneStrings(tuning);
    audio.string(i, pitchOf(i, tuning), strength, (i / STRINGS - 0.5) * 0.9);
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
    // Seated, a mouse only has to brush the strings; elsewhere one must press.
    const can = reachable(), last = fingers.get(e.pointerId), held = !!last?.held;
    if (!can || (!held && (can !== 'seated' || e.pointerType !== 'mouse'))) { fingers.delete(e.pointerId); return; }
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

  let run = null, upward = true; // a glissando under way: up the first time, down the next
  const change = () => onChange?.({ tuning, octave });
  const api = {
    press,
    get tuning() { return tuning; },
    get octave() { return octave; },
    /** The pedals follow the light, until someone sets them. */
    tune(id) {
      if (chosen || tuning.id === id) return;
      tuning = TUNINGS.find((t) => t.id === id) || TUNINGS[0];
      change();
    },
    choose(id) {
      chosen = true;
      tuning = TUNINGS.find((t) => t.id === id) || tuning;
      if (sounding()) audio.tuneStrings(tuning);
      change();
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
    damp: () => audio.dampStrings(),
    glissando() {
      run = upward ? { at: 7, step: 1, clock: 0 } : { at: STRINGS - 4, step: -1, clock: 0 };
      upward = !upward;
    },
    update(dt) {
      if (!run) return;
      run.clock += dt;
      while (run.clock > 0.044) {
        run.clock -= 0.044;
        touch(run.at, 0.36 + 0.30 * (1 - Math.abs((run.at / STRINGS) * 2 - 1)));
        run.at += run.step;
        if (run.at < 7 || run.at > STRINGS - 4) { run = null; return; }
      }
    },
  };

  // Seated, the whole keyboard belongs to the harp. Listening first keeps every
  // other shortcut of the page quiet; Escape alone goes through, to stand up.
  addEventListener('keydown', (e) => {
    if (reachable() !== 'seated' || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape' || e.key === 'Tab') return;
    if (e.target.closest?.('textarea,input,select,[contenteditable]')) return;
    const { code } = e, i = stringFor(code, octave), act = {
      Space: api.glissando, Enter: () => {}, Backspace: api.damp,
      ArrowUp: () => api.shift(1), ArrowDown: () => api.shift(-1),
      ArrowRight: () => api.choose(TUNINGS[(TUNINGS.indexOf(tuning) + 1) % TUNINGS.length].id),
      ArrowLeft: () => api.choose(TUNINGS[(TUNINGS.indexOf(tuning) + TUNINGS.length - 1) % TUNINGS.length].id),
    }[code];
    if (/^F\d/.test(e.key) || (i < 0 && !act && !/^(Key|Digit|Intl|Home)/.test(code) && !PLACE.has(code))) return;
    if (e.key === 'Enter' && e.target.closest?.('button')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (i >= 0) touch(i, (e.shiftKey ? 0.94 : 0.66) + 0.06 * (Math.random() - 0.5));
    else act?.();
  }, true);
  return api;
}
