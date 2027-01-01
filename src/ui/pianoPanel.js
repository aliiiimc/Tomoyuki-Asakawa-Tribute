import { MANUAL, PLACES, SPAN, baseOf } from '../player/pianist.js';
import { CHARACTERS } from '../audio/pianoVoice.js';
import { createMidiView } from './midiView.js';
import { keyName, onKeyNames } from './keyNames.js';

const BLACK = new Set([1, 3, 6, 8, 10]);

// What one sees of the piano when seated at it: the keys under the hands, with
// the letter that plays each. They can be played with the mouse and the fingers.
export function createPianoPanel({ onPress, onRelease, onShift, onStand, onMidi, onPedal, onCharacter }) {
  const el = document.createElement('section');
  el.id = 'piano-panel';
  el.className = 'instrument';
  el.setAttribute('aria-label', 'Piano');
  el.innerHTML = `
    <div class="harp-bar">
      <div class="harp-tunings" role="group" aria-label="Character">${CHARACTERS.map((c) => `<button data-character="${c.id}">${c.name}</button>`).join('')}</div>
      <div class="harp-octave" role="group" aria-label="Octave"><button data-shift="-1" aria-label="Lower keys">−</button><span>Octave <b></b></span><button data-shift="1" aria-label="Higher keys">+</button></div>
      <button class="pedal" aria-pressed="false">Pedal</button>
      <span class="slot"></span>
      <button class="midi-button" aria-live="polite">MIDI</button>
      <button class="harp-stand"><kbd>Esc</kbd> Stand up</button>
    </div>
    <div class="piano-keys" aria-hidden="true"></div>
    <p class="midi-line" hidden></p>
    <p class="harp-help keys-help"><kbd>Shift</kbd> louder <kbd>Space</kbd> pedal, while held <kbd>↑ ↓</kbd> octave</p>`;
  document.getElementById('hud').before(el);
  const board = el.querySelector('.piano-keys'), pedalBtn = el.querySelector('.pedal');
  const midi = createMidiView(el, { usual: 'K1 volume · K2 brightness · K3 echo · K5 character · K6 octave · stick bends' });
  let base = -1, wanted = new Set();
  const byNote = new Map();

  function draw(from) {
    base = from;
    byNote.clear();
    board.textContent = '';
    const whites = [];
    for (let n = 0; n < SPAN; n++) if (!BLACK.has(n % 12)) whites.push(n);
    board.style.setProperty('--n', whites.length);
    let k = 0;
    for (let n = 0; n < SPAN; n++) {
      const black = BLACK.has(n % 12), key = document.createElement('i');
      key.className = black ? 'black' : 'white';
      key.style.setProperty('--k', black ? k : k++);
      key.dataset.note = base + n;
      const codes = Object.keys(MANUAL).filter((c) => MANUAL[c] === n);
      key.dataset.codes = codes.join(' ');
      key.append(document.createElement('b'));
      board.append(key);
      byNote.set(base + n, key);
    }
    label();
    mark(wanted);
  }
  function label() {
    for (const key of byNote.values()) {
      const codes = key.dataset.codes.split(' ').filter(Boolean);
      key.lastElementChild.textContent = codes.length ? keyName(codes.at(-1)) : '';
    }
  }
  onKeyNames(label);
  function mark(notes) {
    wanted = new Set(notes);
    // A note out of reach is shown in the nearest octave: it counts there too.
    const shown = new Set([...wanted].map((n) => { while (n < base) n += 12; while (n >= base + SPAN) n -= 12; return n; }));
    for (const [note, key] of byNote) key.classList.toggle('next', shown.has(note));
  }

  // Fingers slide from key to key, as on the real one.
  const fingers = new Map();
  const under = (e) => Number(document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.piano-keys [data-note]')?.dataset.note) || 0;
  board.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const note = under(e);
    if (!note) return;
    board.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, note);
    onPress(note, 0.62, `finger ${e.pointerId}`);
  });
  board.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    const note = under(e);
    if (!note || note === fingers.get(e.pointerId)) return;
    fingers.set(e.pointerId, note);
    onPress(note, 0.56, `finger ${e.pointerId}`);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) board.addEventListener(type, (e) => {
    if (fingers.delete(e.pointerId)) onRelease(`finger ${e.pointerId}`);
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest?.('button');
    if (!b) return;
    if (b.dataset.character) onCharacter(b.dataset.character);
    if (b.dataset.shift) onShift(Number(b.dataset.shift));
    if (b === pedalBtn) onPedal(b.getAttribute('aria-pressed') !== 'true');
    if (b === midi.button) onMidi();
    if (b.classList.contains('harp-stand')) onStand();
    b.blur(); // the keyboard goes back to the keys
  });
  draw(baseOf(2));
  return {
    el, midi, mark,
    get base() { return base; },
    show(on) { document.body.classList.toggle('at-piano', on); },
    set({ octave, base: from, pedal, character }) {
      for (const b of el.querySelectorAll('[data-character]')) b.setAttribute('aria-pressed', String(b.dataset.character === character.id));
      if (from !== base) draw(from);
      el.querySelector('.harp-octave b').textContent = octave + 1;
      el.querySelector('[data-shift="-1"]').disabled = octave === 0;
      el.querySelector('[data-shift="1"]').disabled = octave === PLACES - 1;
      pedalBtn.setAttribute('aria-pressed', String(!!pedal));
    },
    press(note, down) { byNote.get(note)?.classList.toggle('down', down); },
  };
}
