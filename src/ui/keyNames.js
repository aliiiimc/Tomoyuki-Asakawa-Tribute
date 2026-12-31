// What is printed on a key, for instruments that are played by where it is.
const PRINTED = { BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Minus: '-', Equal: '=' };
const AZERTY = { KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', KeyM: ',', Semicolon: 'M', Quote: 'ù', Comma: ';', Period: ':', Slash: '!', BracketLeft: '^', BracketRight: '$' };
const QWERTZ = { KeyY: 'Z', KeyZ: 'Y', Semicolon: 'Ö', Quote: 'Ä', BracketLeft: 'Ü', BracketRight: '+', Slash: '-' };
const language = typeof navigator === 'undefined' ? '' : navigator.language;
let names = /^fr/i.test(language) ? AZERTY : /^de/i.test(language) ? QWERTZ : {};
const listeners = [];
const change = (next) => { names = next; for (const f of listeners) f(); };

export const keyName = (code) => (names[code] ?? PRINTED[code] ?? code.replace(/^(Key|Digit)/, '')).toUpperCase();
/** Called each time the labels must be written again. */
export const onKeyNames = (f) => { listeners.push(f); f(); };

if (typeof window !== 'undefined') {
  // The browser may know the real keyboard; if not, the first keys pressed tell.
  navigator.keyboard?.getLayoutMap?.().then((map) => {
    const known = {};
    for (const [code, name] of map) if (/^(Key|Bracket|Semicolon|Quote|Comma|Period|Slash)/.test(code)) known[code] = name;
    if (known.KeyQ) change(known);
  }).catch(() => {});
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyQ' || !/at-(harp|piano)/.test(document.body.className)) return;
    if (e.key === 'a' && keyName('KeyQ') !== 'A') change({ ...AZERTY });
    else if (e.key === 'q' && keyName('KeyQ') === 'A') change({});
  }, true);
}
