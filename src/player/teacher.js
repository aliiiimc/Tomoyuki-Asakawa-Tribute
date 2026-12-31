import { createExample, createLesson } from './lesson.js';

/** Sits beside one player. `instrument` sounds and shows the notes; it is never played without being asked to. */
export function createTeacher({ instrument, view }) {
  let lesson = null, example = null;
  const show = () => {
    instrument.showNext(lesson && !example ? lesson.waiting : [], lesson?.step);
    view().update();
  };
  function quiet() {
    if (!example) return;
    example = null;
    instrument.hush();
    view().listening(false);
  }
  const api = {
    get lesson() { return lesson; },
    get listening() { return !!example; },
    start(piece, level = 'both', bar = 1) {
      quiet();
      lesson = createLesson(piece, level, bar);
      instrument.begin(piece);
      view().set(lesson);
      show();
    },
    stop() {
      if (!lesson) return;
      quiet();
      lesson = null;
      instrument.end();
      view().set(null);
      instrument.showNext([]);
    },
    level(name) { if (lesson && name !== lesson.level) api.start(lesson.piece, name, lesson.done ? 1 : lesson.step.bar); },
    section(i) {
      if (!lesson) return;
      quiet();
      lesson.from(lesson.piece.sections[i].bar);
      show();
    },
    /** The example, from where one is; asked again, it stops. */
    listen() {
      if (!lesson) return;
      if (example) { quiet(); return show(); }
      if (lesson.done) lesson.go(0);
      example = createExample(lesson, instrument.sound, (at) => {
        const step = lesson.steps[Math.max(0, at - 1)];
        instrument.showNext(step?.notes.map((n) => n.note) ?? [], step);
      });
      view().listening(true);
      instrument.showNext([]);
    },
    /** What a played note becomes: the notes to sound as they are written, or null to let it be. */
    hear(note) {
      if (!lesson) return null;
      if (example) { quiet(); show(); }
      const { step } = lesson, heard = lesson.hear(note);
      if (heard) instrument.spelled?.(step);
      if (heard) show();
      return heard;
    },
    update(dt) {
      if (example && !example.update(dt)) { quiet(); show(); }
    },
  };
  return api;
}
