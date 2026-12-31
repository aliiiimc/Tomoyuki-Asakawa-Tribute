// A MIDI keyboard as an instrument shows it: a button that connects it and then
// bears its name, and a line that says what it does, or what went wrong.
const WORDS = {
  asking: 'The browser asks whether this page may listen to your keyboard.',
  waiting: 'No keyboard found. Plug it in: it will be recognised.',
  blocked: 'MIDI is not allowed inside this page. Open the site on its own, in Chrome, Edge or Firefox.',
  absent: 'This browser cannot hear MIDI. Chrome, Edge and Firefox can.',
  denied: 'The browser refused MIDI. Allow it in the settings of this site, then try again.',
};

/** `usual` is the reminder shown once connected, `before` and `after` what stands around it. */
export function createMidiView(panel, { usual, before = () => '', after = () => '' }) {
  const button = panel.querySelector('.midi-button'), line = panel.querySelector('.midi-line'), help = panel.querySelector('.keys-help');
  let told = 0;
  return {
    button, line,
    set({ state, name, learning }) {
      button.classList.toggle('on', state === 'on');
      panel.classList.toggle('with-midi', state === 'on');
      button.textContent = state === 'on' ? name : 'MIDI';
      line.hidden = state === 'off';
      help.hidden = state === 'on'; // the instrument needs the room
      if (state !== 'on') { line.textContent = WORDS[state] || ''; return; }
      line.innerHTML = `${before()}<span class="said">${learning ? 'Hit pad 1…' : usual}</span>${after(learning)}`;
    },
    /** What a knob has just done, in place of the reminder. */
    say(text) {
      const said = line.querySelector('.said');
      if (!said) return;
      const reminder = said.dataset.usual ??= said.textContent;
      said.textContent = text;
      clearTimeout(told);
      told = setTimeout(() => (said.textContent = reminder), 1600);
    },
  };
}
