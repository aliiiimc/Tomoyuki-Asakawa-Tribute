import { ROWS, OCTAVES, stringFor } from '../player/harpist.js';
import { CHORDS, TUNINGS, chordName } from '../audio/harpVoice.js';

// What one sees of the harp when seated at it: the pedals, where the hands are,
// and which key is which string. C is red and F is blue, as on the strings.
const PRINTED = { BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' };
const AZERTY = { KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', KeyM: ',', Semicolon: 'M', Quote: 'ù', Comma: ';', Period: ':', Slash: '!', BracketLeft: '^', BracketRight: '$' };
const QWERTZ = { KeyY: 'Z', KeyZ: 'Y', Semicolon: 'Ö', Quote: 'Ä', BracketLeft: 'Ü', BracketRight: '+', Slash: '-' };
const plain = (code) => PRINTED[code] ?? code.replace(/^(Key|Digit)/, '');

export function createHarpPanel({ onTune, onShift, onStand, onKey, onChord }) {
  const el = document.createElement('section');
  el.id = 'harp-panel';
  el.setAttribute('aria-label', 'Harp');
  el.innerHTML = `
    <div class="harp-bar">
      <div class="harp-tunings" role="group" aria-label="Tuning">${TUNINGS.map((t) => `<button data-tuning="${t.id}">${t.name}</button>`).join('')}</div>
      <div class="harp-octave" role="group" aria-label="Octave"><button data-shift="-1" aria-label="Lower strings">−</button><span>Octave <b></b></span><button data-shift="1" aria-label="Higher strings">+</button></div>
      <button class="harp-stand"><kbd>Esc</kbd> Stand up</button>
    </div>
    <div class="harp-chords" role="group" aria-label="Chords">${Array.from({ length: CHORDS }, (_, n) => `<button data-chord="${n}"><kbd>${n + 1}</kbd><span></span></button>`).join('')}</div>
    <div class="harp-keys" aria-hidden="true">${ROWS.map((row, r) => `<div class="harp-row r${r}">${row.map((code) => `<button tabindex="-1" data-code="${code}"></button>`).join('')}</div>`).join('')}</div>
    <p class="harp-help"><kbd>1–8</kbd> chords <kbd>Space</kbd> glissando, hold for more <kbd>Shift</kbd> louder <kbd>⌫</kbd> still the strings <kbd>← →</kbd> tuning <kbd>↑ ↓</kbd> octave</p>`;
  document.getElementById('hud').before(el);
  const keys = [...el.querySelectorAll('[data-code]')], byCode = new Map(keys.map((k) => [k.dataset.code, k]));
  let octave = 1, lit = new Map();

  let names = /^fr/i.test(navigator.language) ? AZERTY : /^de/i.test(navigator.language) ? QWERTZ : {};
  const label = () => { for (const k of keys) k.textContent = (names[k.dataset.code] ?? plain(k.dataset.code)).toUpperCase(); };
  label();
  // The browser may know the real keyboard; if not, the first keys pressed tell.
  navigator.keyboard?.getLayoutMap?.().then((map) => { names = Object.fromEntries(ROWS.flat().filter((c) => map.get(c)).map((c) => [c, map.get(c)])); label(); }).catch(() => {});
  addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('at-harp') || !byCode.has(e.code) || e.key.length !== 1) return;
    if (e.key === 'a' && e.code === 'KeyQ' && names.KeyQ !== 'A' && names.KeyQ !== 'a') { names = { ...AZERTY }; label(); }
    else if (e.key === 'q' && e.code === 'KeyQ' && names.KeyQ === 'A') { names = {}; label(); }
  }, true);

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
    b.blur(); // the keyboard goes back to the strings
  });
  return {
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
