import { PIECES } from '../data/pieces/index.js';
import { nameOf } from '../player/midi.js';

// The lesson as a player sees it: a button that opens the list, then a line that
// shows where one is, what comes next, and the way out. It sits in the panel of
// whichever instrument is being played.
const BLACK = new Set([1, 3, 6, 8, 10]);

export function createLessonView(panel, { pieces = PIECES, strip = false, onStart, onStop, onLevel, onSection, onListen }) {
  const button = document.createElement('button'), box = document.createElement('div');
  button.className = 'learn-button';
  button.textContent = 'Learn a piece';
  button.hidden = !pieces.length;
  box.className = 'lesson';
  box.hidden = true;
  panel.querySelector('.slot').replaceWith(button);
  panel.querySelector('.harp-bar').after(box);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let open = false, lesson = null;

  function list() {
    box.innerHTML = `<div class="lesson-list">${pieces.map((p) => `<button data-piece="${esc(p.id)}"><b>${esc(p.title)}</b><small>${esc(p.composer)}, ${esc(p.year)}</small></button>`).join('')}</div>`;
  }
  function frame() {
    const { piece, level } = lesson;
    box.innerHTML = `
      <div class="lesson-head"><b>${esc(piece.title)}</b>
        <span class="pair"><button data-level="melody" aria-pressed="${level === 'melody'}">Melody</button><button data-level="both" aria-pressed="${level === 'both'}">Both hands</button></span>
        <span class="pair">${piece.sections.map((s, i) => `<button data-section="${i}">${esc(s.name)}</button>`).join('')}</span>
        <button class="listen" aria-pressed="false">Listen</button><button class="leave" aria-label="Leave the lesson">Leave</button></div>
      <ol class="lesson-steps" aria-live="polite"></ol>
      ${strip ? `<div class="mini" aria-hidden="true">${Array.from({ length: 25 }, (_, n) => `<i class="${BLACK.has(n % 12) ? 'black' : 'white'}" data-n="${n}"></i>`).join('')}</div>` : ''}
      <div class="lesson-bar"><i></i></div>`;
  }
  const view = {
    /** Follows a lesson; null closes it. */
    set(next) {
      lesson = next;
      open = false;
      box.hidden = !lesson;
      button.setAttribute('aria-pressed', String(!!lesson));
      panel.classList.toggle('learning', !!lesson);
      if (lesson) { frame(); view.update(); }
    },
    update() {
      if (!lesson) return;
      const { waiting } = lesson;
      box.querySelector('.lesson-steps').innerHTML = lesson.done
        ? '<li class="end">That was the whole piece.</li>'
        : lesson.ahead(9).map((s, i) => `<li class="${i ? '' : 'now'}" style="--rows:${Math.min(4, s.notes.length)}">${[...s.notes].reverse().map(({ note, part, string }) => `<span class="${part}${i || waiting.includes(note) ? '' : ' played'}">${nameOf(note, lesson.piece, string)}<sub>${Math.floor(note / 12) - 1}</sub></span>`).join('')}</li>`).join('');
      box.querySelector('.lesson-bar i').style.width = `${100 * lesson.progress}%`;
      box.querySelectorAll('[data-section]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.section) === lesson.section)));
      // Two octaves are enough: a note counts wherever it is played.
      for (const key of box.querySelectorAll('.mini i')) key.classList.toggle('next', waiting.some((n) => n % 12 === Number(key.dataset.n) % 12));
    },
    listening(on) { box.querySelector('.listen')?.setAttribute('aria-pressed', String(on)); },
  };
  button.addEventListener('click', () => {
    if (lesson) return onStop();
    open = !open;
    box.hidden = !open;
    if (open) list();
  });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.piece) onStart(pieces.find((p) => p.id === b.dataset.piece));
    if (b.dataset.level) onLevel(b.dataset.level);
    if (b.dataset.section) onSection(Number(b.dataset.section));
    if (b.classList.contains('listen')) onListen();
    if (b.classList.contains('leave')) onStop();
  });
  return view;
}
