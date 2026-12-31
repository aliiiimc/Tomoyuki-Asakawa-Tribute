import { ROWS, OCTAVES, stringFor } from '../player/harpist.js';
import { CHORDS, TUNINGS, chordName } from '../audio/harpVoice.js';
import { createMidiView } from './midiView.js';
import { keyName, onKeyNames } from './keyNames.js';

// What one sees of the harp when seated at it: the pedals, where the hands are,
// and which key is which string. C is red and F is blue, as on the strings.
export function createHarpPanel({ onTune, onShift, onStand, onKey, onChord, onMidi, onLearn, onStyle }) {
  const el = document.createElement('section');
  el.id = 'harp-panel';
  el.className = 'instrument';
  el.setAttribute('aria-label', 'Harp');
  el.innerHTML = `
    <div class="harp-bar">
      <div class="harp-tunings" role="group" aria-label="Tuning">${TUNINGS.map((t) => `<button data-tuning="${t.id}">${t.name}</button>`).join('')}</div>
      <div class="harp-octave" role="group" aria-label="Octave"><button data-shift="-1" aria-label="Lower strings">−</button><span>Octave <b></b></span><button data-shift="1" aria-label="Higher strings">+</button></div>
      <span class="slot"></span>
      <button class="midi-button" aria-live="polite">MIDI</button>
      <button class="harp-stand"><kbd>Esc</kbd> Stand up</button>
    </div>
    <div class="harp-chords" role="group" aria-label="Chords">${Array.from({ length: CHORDS }, (_, n) => `<button data-chord="${n}"><kbd>${n + 1}</kbd><span></span></button>`).join('')}</div>
    <div class="harp-keys" aria-hidden="true">${ROWS.map((row, r) => `<div class="harp-row r${r}">${row.map((code) => `<button tabindex="-1" data-code="${code}"></button>`).join('')}</div>`).join('')}</div>
    <p class="midi-line" hidden></p>
    <p class="harp-help keys-help"><kbd>1–8</kbd> chords <kbd>Space</kbd> glissando, hold for more <kbd>Shift</kbd> louder <kbd>⌫</kbd> still the strings <kbd>← →</kbd> tuning <kbd>↑ ↓</kbd> octave</p>`;
  document.getElementById('hud').before(el);
  const keys = [...el.querySelectorAll('[data-code]')], byCode = new Map(keys.map((k) => [k.dataset.code, k]));
  let octave = 1, lit = new Map();

  onKeyNames(() => { for (const k of keys) k.textContent = keyName(k.dataset.code); });
  let inStyle = false;
  const midi = createMidiView(el, {
    usual: 'Pads: chords · K1 volume · K2 brightness · K3 echo · K4 resonance · K5 style · K6 octave',
    before: () => `<button data-style="false" aria-pressed="${!inStyle}">True notes</button><button data-style="true" aria-pressed="${inStyle}">In the style</button>`,
    after: (learning) => `<button class="learn" aria-pressed="${learning}">Set pads</button>`,
  });

  el.addEventListener('pointerdown', (e) => {
    const { code, chord } = e.target.closest?.('[data-code],[data-chord]')?.dataset ?? {};
    if (chord) { e.preventDefault(); return onChord(Number(chord)); }
    if (!code) return;
    e.preventDefault();
    onKey(stringFor(code, octave));
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest?.('button');
    if (!b) return;
    if (b.dataset.tuning) onTune(b.dataset.tuning);
    if (b.dataset.chord && e.detail === 0) onChord(Number(b.dataset.chord)); // from a screen reader
    if (b.dataset.shift) onShift(Number(b.dataset.shift));
    if (b.classList.contains('harp-stand')) onStand();
    if (b === midi.button) onMidi();
    if (b.classList.contains('learn')) onLearn();
    if (b.dataset.style) {
      inStyle = b.dataset.style === 'true';
      for (const o of midi.line.querySelectorAll('[data-style]')) o.setAttribute('aria-pressed', String(o === b));
      onStyle(inStyle);
    }
    b.blur(); // the keyboard goes back to the strings
  });
  return {
    el, midi,
    show(on) { document.body.classList.toggle('at-harp', on); },
    set({ tuning, octave: at }) {
      octave = at;
      for (const b of el.querySelectorAll('[data-tuning]')) b.setAttribute('aria-pressed', String(b.dataset.tuning === tuning.id));
      for (const b of el.querySelectorAll('[data-chord]')) b.lastElementChild.textContent = chordName(Number(b.dataset.chord), tuning);
      el.querySelector('.harp-octave b').textContent = at + 1;
      el.querySelector('[data-shift="-1"]').disabled = at === 0;
      el.querySelector('[data-shift="1"]').disabled = at === OCTAVES - 1;
      for (const k of keys) {
        const i = stringFor(k.dataset.code, at);
        k.classList.toggle('c', i >= 0 && i % 7 === 0);
        k.classList.toggle('f', i >= 0 && i % 7 === 3);
        k.disabled = i < 0;
      }
    },
    chord(n) {
      const b = el.querySelector(`[data-chord="${n}"]`);
      b.classList.add('lit');
      clearTimeout(lit.get(b));
      lit.set(b, setTimeout(() => b.classList.remove('lit'), 420));
    },
    /** The strings to play next: their keys, or those of the nearest octave. */
    mark(strings) {
      const seen = keys.map((k) => stringFor(k.dataset.code, octave)).filter((i) => i >= 0), low = Math.min(...seen), high = Math.max(...seen);
      const shown = new Set(strings.map((i) => { while (i < low) i += 7; while (i > high) i -= 7; return i; }));
      for (const k of keys) k.classList.toggle('next', shown.has(stringFor(k.dataset.code, octave)));
    },
    /** A string has sounded: its keys light up. */
    light(i) {
      for (const k of keys) if (stringFor(k.dataset.code, octave) === i) {
        k.classList.add('lit');
        clearTimeout(lit.get(k));
        lit.set(k, setTimeout(() => k.classList.remove('lit'), 260));
      }
    },
  };
}
