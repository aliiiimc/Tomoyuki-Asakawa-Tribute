import { ROWS, OCTAVES, stringFor } from '../player/harpist.js';
import { CHORDS, TUNINGS, chordName } from '../audio/harpVoice.js';

// What one sees of the harp when seated at it: the pedals, where the hands are,
// and which key is which string. C is red and F is blue, as on the strings.
const PRINTED = { BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' };
const AZERTY = { KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', KeyM: ',', Semicolon: 'M', Quote: 'ù', Comma: ';', Period: ':', Slash: '!', BracketLeft: '^', BracketRight: '$' };
const QWERTZ = { KeyY: 'Z', KeyZ: 'Y', Semicolon: 'Ö', Quote: 'Ä', BracketLeft: 'Ü', BracketRight: '+', Slash: '-' };
const plain = (code) => PRINTED[code] ?? code.replace(/^(Key|Digit)/, '');

export function createHarpPanel({ onTune, onShift, onStand, onKey, onChord, onMidi, onLearn, onStyle }) {
  const el = document.createElement('section');
  el.id = 'harp-panel';
  el.setAttribute('aria-label', 'Harp');
  el.innerHTML = `
    <div class="harp-bar">
      <div class="harp-tunings" role="group" aria-label="Tuning">${TUNINGS.map((t) => `<button data-tuning="${t.id}">${t.name}</button>`).join('')}</div>
      <div class="harp-octave" role="group" aria-label="Octave"><button data-shift="-1" aria-label="Lower strings">−</button><span>Octave <b></b></span><button data-shift="1" aria-label="Higher strings">+</button></div>
      <button class="harp-midi" aria-live="polite">MIDI</button>
      <button class="harp-stand"><kbd>Esc</kbd> Stand up</button>
    </div>
    <div class="harp-chords" role="group" aria-label="Chords">${Array.from({ length: CHORDS }, (_, n) => `<button data-chord="${n}"><kbd>${n + 1}</kbd><span></span></button>`).join('')}</div>
    <div class="harp-keys" aria-hidden="true">${ROWS.map((row, r) => `<div class="harp-row r${r}">${row.map((code) => `<button tabindex="-1" data-code="${code}"></button>`).join('')}</div>`).join('')}</div>
    <p class="harp-midi-help" hidden></p>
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

  // A MIDI keyboard: what it is, what it does, and what went wrong.
  const midiBtn = el.querySelector('.harp-midi'), midiHelp = el.querySelector('.harp-midi-help');
  const WORDS = {
    asking: 'The browser asks whether this page may listen to your keyboard.',
    waiting: 'No keyboard found. Plug it in: it will be recognised.',
    blocked: 'MIDI is not allowed inside this page. Open the site on its own, in Chrome, Edge or Firefox.',
    absent: 'This browser cannot hear MIDI. Chrome, Edge and Firefox can.',
    denied: 'The browser refused MIDI. Allow it in the settings of this site, then try again.',
  };
  let inStyle = false, told = 0;
  function midi({ state, name, learning }) {
    midiBtn.classList.toggle('on', state === 'on');
    midiBtn.textContent = state === 'on' ? name : 'MIDI';
    midiHelp.hidden = state === 'off';
    el.querySelector('.harp-help').hidden = state === 'on'; // the strings need the room
    if (state !== 'on') { midiHelp.textContent = WORDS[state] || ''; return; }
    midiHelp.innerHTML = `<button data-style="false" aria-pressed="${!inStyle}">True notes</button><button data-style="true" aria-pressed="${inStyle}">In the style</button>
      <span class="said">${learning ? 'Hit pad 1…' : 'Pads: chords · K1 volume · K2 brightness · K3 echo · K4 resonance · K5 style · K6 octave'}</span>
      <button class="learn" aria-pressed="${learning}">Set pads</button>`;
  }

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
    if (b === midiBtn) onMidi();
    if (b.classList.contains('learn')) onLearn();
    if (b.dataset.style) {
      inStyle = b.dataset.style === 'true';
      for (const o of midiHelp.querySelectorAll('[data-style]')) o.setAttribute('aria-pressed', String(o === b));
      onStyle(inStyle);
    }
    b.blur(); // the keyboard goes back to the strings
  });
  return {
    midi,
    /** What a knob has just done, in place of the reminder. */
    say(text) {
      const said = midiHelp.querySelector('.said');
      if (!said) return;
      const usual = said.dataset.usual ??= said.textContent;
      said.textContent = text;
      clearTimeout(told);
      told = setTimeout(() => (said.textContent = usual), 1600);
    },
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
