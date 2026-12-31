// Keeps the sea moving. Watches the median frame time and trades resolution
// and grass for fluidity, one step at a time, whenever the machine cannot keep
// the pace it is asked for. It never steps back up: a machine sitting on the
// edge would pulse between two levels.
export function createGovernor({ enabled = true, onChange, levels = 4 } = {}) {
  const samples = [];
  let last = 0, level = 0, settle = 0, pace = 60;
  return {
    get level() { return level; },
    tick(now, rate = 60) {
      const dt = now - last;
      last = now;
      if (rate !== pace) { pace = rate; samples.length = 0; return; }
      // Ignore background tabs, shader compilation and the frames after a change.
      if (!enabled || dt <= 0 || dt > 400) return;
      if (settle < 50) { settle++; return; }
      samples.push(dt);
      if (samples.length < 60) return;
      const median = samples.sort((a, b) => a - b)[30];
      samples.length = 0;
      if (median < 1440 / rate || level >= levels - 1) return;
      level++;
      settle = 0;
      onChange(level);
    },
  };
}
