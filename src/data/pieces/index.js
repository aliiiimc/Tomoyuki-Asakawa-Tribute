import { CLAIR_DE_LUNE } from './clairDeLune.js';
import { GYMNOPEDIE } from './gymnopedie.js';

// The pieces one can learn, at the harp and at the piano. To add one, write a
// file beside this and name it here:
//
//   { id, title, composer, year, source,       // source: the edition it comes from
//     beats, bars, tempo: [[bar, 70]],         // beats in a bar, how many bars, beats a minute from a bar on
//     pedals,                                  // the seven of the harp, C to B, for the key
//     sections: [{ name, bar }],               // where one can start again; bars from 1
//     notes: [[start, length, note, part, string]] }
//                                              // in beats; note as MIDI counts; part 'm' for the
//                                              // melody, 'r' and 'l' for the rest of each hand; the
//                                              // string of the harp, when the key alone does not tell
//
// Only music that belongs to everyone.
export const PIECES = [GYMNOPEDIE, CLAIR_DE_LUNE];
