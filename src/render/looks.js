// How much of the machine the island may use. A laptop without a fan can draw
// everything sixty times a second and still suffer from it: nothing stutters,
// it only gets hot. So the picture has a budget, and rests whenever the eye does.
export const LOOKS = [
  // pixels: the most that are drawn; walk and rest: frames a second, moving or not
  { id: 'light', label: 'Light', pixels: 1.1e6, walk: 30, rest: 30, grass: 0.6 },
  { id: 'balanced', label: 'Balanced', pixels: 1.9e6, walk: 60, rest: 30, grass: 1 },
  { id: 'finest', label: 'Finest', pixels: Infinity, walk: 60, rest: 60, grass: 1 },
];
const STORE = 'endless-tide-look-v1', USUAL = LOOKS[1];
export const lookOf = (id) => LOOKS.find((l) => l.id === id) || USUAL;

// Merely naming localStorage throws in a sandboxed frame: keep it inside the try.
export function loadLook(storage) {
  try { return lookOf((storage || localStorage).getItem(STORE)); } catch { return USUAL; }
}
export function saveLook(look, storage) {
  try { (storage || localStorage).setItem(STORE, look.id); } catch { /* storage unavailable */ }
}

/** Pixels drawn for each point of the window, within the budget of a look. */
export const densityFor = (look, width, height, most) => Math.min(most, Math.sqrt(look.pixels / Math.max(1, width * height)));

/** Tells which refreshes of the screen deserve a new picture. */
export function createPacer() {
  let drawn = -Infinity;
  return {
    due(now, rate) {
      // A little early is on time: screens do not refresh to the millisecond.
      if (now >= drawn && now - drawn < 1000 / rate - 4) return false;
      drawn = now;
      return true;
    },
  };
}
