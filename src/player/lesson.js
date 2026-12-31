// A piece that waits. It is cut into steps, one for each moment something is
// struck; a step is passed when all its notes have been played, in any order
// and in any octave, and nothing is ever late. No sound, no picture: both the
// harp and the piano are taught by it.

export function stepsOf(piece, level = 'both') {
  const at = new Map();
  for (const [start, length, note, part] of piece.notes) {
    if (level === 'melody' && part !== 'm') continue;
    const key = Math.round(start * 480);
    if (!at.has(key)) at.set(key, { start, notes: [] });
    at.get(key).notes.push({ note, length, part });
  }
  return [...at.values()].sort((a, b) => a.start - b.start).map((s) => ({ ...s, bar: Math.floor(s.start / piece.beats + 1e-6) + 1, notes: s.notes.sort((a, b) => a.note - b.note) }));
}

export function createLesson(piece, level = 'both', bar = 1) {
  const steps = stepsOf(piece, level);
  let index = 0, waiting = [];
  function go(i) {
    index = Math.max(0, Math.min(steps.length, i));
    waiting = index < steps.length ? steps[index].notes.map((n) => n.note) : [];
  }
  const lesson = {
    piece, level, steps, go,
    get index() { return index; },
    get done() { return index >= steps.length; },
    get step() { return steps[index]; },
    /** What is still to be struck now. */
    get waiting() { return waiting; },
    get progress() { return steps.length ? index / steps.length : 0; },
    /** The section one is in, by its place in the list. */
    get section() { return Math.max(0, piece.sections.findLastIndex((s) => s.bar <= (steps[Math.min(index, steps.length - 1)]?.bar ?? 1))); },
    /** From the first note of a bar. */
    from(b) { go(Math.max(0, steps.findIndex((s) => s.bar >= b))); },
    /** A note is played. Returns what it sounds, as written, or null if the step was not waiting for it. */
    hear(note) {
      const heard = waiting.filter((n) => n % 12 === ((note % 12) + 12) % 12);
      if (!heard.length) return null;
      waiting = waiting.filter((n) => !heard.includes(n));
      if (!waiting.length) go(index + 1);
      return heard;
    },
    ahead: (n) => steps.slice(index, index + n),
  };
  lesson.from(bar);
  return lesson;
}

/** The example: calls play(note, strength, delay, seconds) a little ahead of time, only while it is asked to. */
export function createExample(lesson, play, onStep) {
  const beat = 60 / lesson.piece.tempo;
  let i = lesson.index, clock = lesson.done ? 0 : lesson.steps[i].start * beat - 0.15, shown = -1;
  const AHEAD = 0.14;
  return {
    /** False once the piece is over. */
    update(dt) {
      clock += dt;
      while (i < lesson.steps.length && lesson.steps[i].start * beat < clock + AHEAD) {
        const s = lesson.steps[i];
        for (const { note, length, part } of s.notes) play(note, part === 'm' ? 0.62 : part === 'r' ? 0.40 : 0.46, Math.max(0, s.start * beat - clock), length * beat);
        i++;
      }
      let at = i;
      while (at > 0 && lesson.steps[at - 1].start * beat > clock) at--;
      if (at !== shown) onStep?.(shown = at);
      const end = lesson.steps.at(-1);
      return !!end && clock < end.start * beat + Math.max(...end.notes.map((n) => n.length)) * beat;
    },
  };
}
