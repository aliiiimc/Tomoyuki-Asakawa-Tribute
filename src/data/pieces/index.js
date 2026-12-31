// The pieces one can learn, at the harp and at the piano. To add one, write a
// file beside this and name it here:
//
//   { id, title, composer, year, source,       // source: the edition it comes from
//     beats, tempo,                            // beats in a bar, beats a minute
//     pedals,                                  // the seven of the harp, C to B, for the key
//     sections: [{ name, bar }],               // where one can start again; bars from 1
//     notes: [[start, length, note, part]] }   // in beats; note as MIDI counts; part 'm' for
//                                              // the melody, 'r' and 'l' for the rest of each hand
//
// Only music that belongs to everyone.
export const PIECES = [];
