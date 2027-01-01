// Generated soundscape:
// - Swelling ocean waves (filtered brown noise)
// - Wind in gusts and steady rain, following the mood on screen
// - A concert harp and a piano, string by string (harpVoice.js, pianoVoice.js), which only
//   ever sound under somebody's hands
// - Smooth underwater low-pass absorption & surface plunge
// - The white shore: small waves that arrive one by one, a little wind, nothing else
// - Subtle procedural footsteps tailored to sand, grass, wood, rock, and water wading

import { gainOf } from './mix.js';
import { createGardenSound } from './gardenSound.js';
import { CHARACTERS, ROOTS, damped, hertz, renderHall, renderKey, renderOpenStrings, rootOf } from './pianoVoice.js';
import { STRINGS, TUNINGS, natural, renderAir, renderString, renderSympathy } from './harpVoice.js';

const HARP = 0.21, ANSWER = 0.055, ECHO = 0.30, PIANO = 0.27;

export function createAudio(mix) {
  let ctx = null;
  let master, worldBus, underFilter, seaGain, seaShelter, seaFilter, shoreGain, airBuffer, harpBus, answer, far, reverb, stepBus, wind, rain, garden;
  const faders = {}; // one gain per slider
  let noiseBuf = null;
  let seaOn = false;
  let lastAir = 0;
  let swellTimer = null;
  let isUnder = false, drowsy = 0, calm = 0, lapping = null;

  function ensure() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.9;
    // Everything turned up at once must still not crackle.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.22;
    master.connect(limiter).connect(ctx.destination);

    // Master underwater absorption filter
    underFilter = ctx.createBiquadFilter();
    underFilter.type = 'lowpass';
    underFilter.frequency.value = 18000;
    underFilter.Q.value = 0.7;
    underFilter.connect(master);

    worldBus = ctx.createGain();
    worldBus.gain.value = 1.0;
    worldBus.connect(underFilter);

    // Long dreamy convolution reverb
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 4.5;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    reverb.connect(wet).connect(worldBus);

    harpBus = ctx.createGain();
    harpBus.gain.value = HARP;
    for (const id of ['harp', 'sea', 'wind', 'rain', 'garden', 'steps']) {
      faders[id] = ctx.createGain();
      faders[id].gain.value = gainOf(mix[id]);
      faders[id].connect(worldBus);
    }
    // The harp has its own room: the string itself, the others that answer it,
    // and the air over the water.
    harpBus.connect(faders.harp);
    answer = ctx.createGain();
    const air = ctx.createConvolver();
    far = ctx.createGain();
    answer.gain.value = ANSWER * shape.answer * 2;
    answer.connect(faders.harp);
    air.normalize = false;
    const space = renderAir(ctx.sampleRate), airIr = ctx.createBuffer(2, space[0].length, ctx.sampleRate);
    space.forEach((ch, n) => airIr.copyToChannel(ch, n));
    air.buffer = airIr;
    far.gain.value = ECHO * shape.echo * 2;
    harpBus.connect(air).connect(far).connect(faders.harp);
    answer.connect(air);
    faders.sea.connect(reverb);

    stepBus = ctx.createGain();
    stepBus.gain.value = 0.16;
    stepBus.connect(faders.steps);

    // Short white noise buffer for footsteps & water splash
    const slen = Math.floor(ctx.sampleRate * 0.6);
    noiseBuf = ctx.createBuffer(1, slen, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < slen; i++) nd[i] = Math.random() * 2 - 1;

    // Ocean: brown noise -> lowpass, swelling
    const nlen = ctx.sampleRate * 6;
    const nb = ctx.createBuffer(2, nlen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = nb.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < nlen; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.2;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = nb;
    src.loop = true;
    shoreGain = ctx.createGain();
    shoreGain.gain.value = 0;
    shoreGain.connect(faders.sea);
    seaFilter = ctx.createBiquadFilter();
    seaFilter.type = 'lowpass';
    seaFilter.frequency.value = 400;
    seaFilter.Q.value = 0.4;
    seaGain = ctx.createGain();
    seaGain.gain.value = 0;
    seaShelter = ctx.createGain();
    src.connect(seaFilter).connect(seaGain).connect(seaShelter).connect(faders.sea);
    src.start();
    makeAir();
    garden = createGardenSound(ctx, { out: faders.garden, close: faders.steps, reverb, noise: noiseBuf });
    return ctx;
  }

  function band(source, type, frequency, Q, level, out) {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = Q;
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(out);
    return { filter, gain };
  }

  // Wind: a low breath, and above it a hollow note that climbs with each gust.
  // Rain: a wide hiss, and the darker patter of drops on leaves and roof.
  function makeAir() {
    const len = ctx.sampleRate * 7;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let a = 0, b = 0, c = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        a = 0.997 * a + 0.0297 * w;
        b = 0.963 * b + 0.0741 * w;
        c = 0.57 * c + 0.2527 * w;
        d[i] = (a + b + c + 0.18 * w) * 0.5;
      }
      // The end melts into the beginning, so the loop is never heard.
      const fade = Math.floor(ctx.sampleRate * 0.25);
      for (let i = 0; i < fade; i++) {
        const t = i / fade;
        d[len - fade + i] = d[len - fade + i] * Math.cos(t * Math.PI / 2) + d[i] * Math.sin(t * Math.PI / 2);
      }
      d.copyWithin(0, fade);
    }
    airBuffer = buf;
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = true;
    source.loopEnd = 7 - 0.25;
    const windOut = ctx.createGain(), rainOut = ctx.createGain();
    windOut.gain.value = rainOut.gain.value = 0;
    windOut.connect(faders.wind);
    rainOut.connect(faders.rain);
    wind = {
      out: windOut,
      breath: band(source, 'lowpass', 260, 0.3, 0.75, windOut),
      note: band(source, 'bandpass', 480, 2.4, 0.5, windOut),
      leaves: band(source, 'bandpass', 2600, 0.6, 0.1, windOut),
    };
    rain = {
      out: rainOut,
      hiss: band(source, 'highpass', 2400, 0.4, 0.9, rainOut),
      patter: band(source, 'bandpass', 900, 0.7, 0.35, rainOut),
    };
    source.start();
  }

  /** Once per frame: how hard it blows and rains, from 0 to 1. */
  function setAir({ blow, gust, fall, indoors, shelter = 0, falls = 0, bird = 0, cricket = 0 }) {
    if (!ctx || ctx.currentTime - lastAir < 0.12) return;
    lastAir = ctx.currentTime;
    const to = (param, value, time = 0.5) => param.setTargetAtTime(value, lastAir, time);
    // On the white shore the wind is only a breath, whatever the album is doing.
    const here = 1 - calm, on = Math.max(seaOn ? 1 : 0, calm);
    const force = on * ((0.07 + 0.65 * blow) * (0.35 + 0.95 * gust) * here + 0.115 * (0.45 + 0.75 * gust) * calm);
    to(wind.out.gain, force * (indoors ? 0.4 : 1), 0.7);
    to(wind.note.filter.frequency, 330 + 420 * gust * (0.4 + blow), 0.9);
    to(wind.note.gain.gain, (0.22 + 0.5 * gust * blow) * (1 - 0.8 * calm), 0.8);
    to(wind.leaves.gain.gain, indoors ? 0 : 0.05 + 0.2 * gust, 0.6);
    to(rain.out.gain, seaOn ? 0.34 * fall * here : 0, 0.9);
    to(rain.hiss.gain.gain, indoors ? 0.18 : 0.9);
    to(rain.patter.gain.gain, indoors ? 0.7 : 0.35);
    // Behind the bar the swell is only a rumour.
    to(seaShelter.gain, (1 - 0.82 * shelter) * (1 - 0.86 * calm), 1.2);
    garden.update({ falls: falls * here, bird: bird * here, cricket: cricket * here, on: seaOn });
  }

  function swell() {
    if (!ctx || !seaOn) return;
    const now = ctx.currentTime;
    const dur = 5 + Math.random() * 5;
    const peak = 0.35 + Math.random() * 0.35;
    seaGain.gain.cancelScheduledValues(now);
    seaGain.gain.setTargetAtTime(peak, now, dur * 0.25);
    seaGain.gain.setTargetAtTime(0.08, now + dur * 0.55, dur * 0.25);
    seaFilter.frequency.cancelScheduledValues(now);
    seaFilter.frequency.setTargetAtTime(900 + Math.random() * 900, now, dur * 0.2);
    seaFilter.frequency.setTargetAtTime(260, now + dur * 0.5, dur * 0.3);
    swellTimer = setTimeout(swell, dur * 1000);
  }

  // One small wave: it gathers, folds, runs up the sand and drains back through
  // it. Two or three of them overlap, from slightly different places.
  function lap() {
    lapping = null;
    if (!ctx || calm < 0.03) return;
    const now = ctx.currentTime + 0.05, size = 0.55 + 0.45 * Math.random(), rise = 1.5 + 0.9 * Math.random(), fall = 3.4 + 2.2 * Math.random();
    const src = ctx.createBufferSource(), body = ctx.createBiquadFilter(), hiss = ctx.createBiquadFilter(), low = ctx.createGain(), high = ctx.createGain(), pan = ctx.createStereoPanner?.();
    src.buffer = airBuffer;
    src.loop = true;
    src.playbackRate.value = 0.9 + 0.2 * Math.random();
    body.type = 'lowpass'; body.Q.value = 0.3;
    body.frequency.setValueAtTime(240, now);
    body.frequency.exponentialRampToValueAtTime(900 + 500 * size, now + rise);
    body.frequency.exponentialRampToValueAtTime(300, now + rise + fall);
    low.gain.setValueAtTime(0.0001, now);
    low.gain.exponentialRampToValueAtTime(0.62 * size, now + rise);
    low.gain.exponentialRampToValueAtTime(0.0001, now + rise + fall * 0.8);
    // The sound of the foam comes after the fold, and thins as the sand drinks it.
    hiss.type = 'bandpass'; hiss.Q.value = 0.45;
    hiss.frequency.setValueAtTime(2300, now + rise * 0.7);
    hiss.frequency.exponentialRampToValueAtTime(5200, now + rise + fall);
    high.gain.setValueAtTime(0.0001, now + rise * 0.62);
    high.gain.exponentialRampToValueAtTime(0.42 * size, now + rise * 1.12);
    high.gain.exponentialRampToValueAtTime(0.10 * size, now + rise + fall * 0.45);
    high.gain.exponentialRampToValueAtTime(0.0001, now + rise + fall);
    src.connect(body).connect(low);
    src.connect(hiss).connect(high);
    if (pan) { pan.pan.value = 0.9 * (Math.random() - 0.5); low.connect(pan); high.connect(pan); pan.connect(shoreGain); }
    else { low.connect(shoreGain); high.connect(shoreGain); }
    src.start(now, Math.random() * 6);
    src.stop(now + rise + fall + 0.1);
    lapping = setTimeout(lap, 1000 * (2.3 + 1.9 * Math.random()));
  }

  /** 0 anywhere else, 1 on the white shore: only the waves are left, and a little wind. */
  function setShore(k) {
    if (!ctx || (Math.abs(k - calm) < 0.004 && (k > 0 || calm === 0))) return;
    calm = k;
    const now = ctx.currentTime;
    shoreGain.gain.setTargetAtTime(0.62 * k, now, 0.4);
    harpBus.gain.setTargetAtTime(HARP * (1 - k) ** 2, now, 0.4);
    stepBus.gain.setTargetAtTime(0.16 * (1 - k), now, 0.4);
    if (k > 0.03 && !lapping) lap();
  }

  // The sea train: water along the skirt, and a low roll that never keeps a
  // beat. It goes by the white shore without a sound.
  let rail = null, heard = 0;
  function setTrain(level, pace) {
    if (!ctx) return;
    const k = level * (1 - calm);
    if (!rail && k < 0.003) return;
    if (!rail) {
      const voice = (type, frequency, Q, share) => {
        const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        src.buffer = airBuffer;
        src.loop = true;
        src.playbackRate.value = 0.7 + 0.2 * Math.random();
        f.type = type;
        f.frequency.value = frequency;
        f.Q.value = Q;
        g.gain.value = share;
        src.connect(f).connect(g).connect(rail.out);
        src.start(0, Math.random());
        return f;
      };
      rail = { out: ctx.createGain() };
      rail.out.gain.value = 0;
      rail.out.connect(faders.sea);
      rail.roll = voice('lowpass', 95, 0.7, 1.5);
      rail.water = voice('bandpass', 720, 0.5, 0.20);
    }
    if (Math.abs(k - heard) < 0.002) return;
    heard = k;
    rail.out.gain.setTargetAtTime(k, ctx.currentTime, 0.35);
    rail.roll.frequency.setTargetAtTime(60 + 55 * pace, ctx.currentTime, 0.4);
    rail.water.frequency.setTargetAtTime(420 + 520 * pace, ctx.currentTime, 0.4);
  }

  function setSea(on) {
    ensure();
    if (on === seaOn) return;
    seaOn = on;
    clearTimeout(swellTimer);
    if (on) swell();
    else seaGain.gain.setTargetAtTime(0, ctx.currentTime, 1.2);
  }

  // The strings of the harp, worked out once each (harpVoice.js) and kept.
  const strings = new Map(), sounding = new Map();
  function stringBuffer(i) {
    if (strings.has(i)) return strings.get(i);
    const [left, right] = renderString(i, ctx.sampleRate), buf = ctx.createBuffer(2, left.length, ctx.sampleRate);
    buf.copyToChannel(left, 0);
    buf.copyToChannel(right, 1);
    strings.set(i, buf);
    return buf;
  }
  // How the player likes the harp, from 0 to 1; the middle is how it was built.
  const shape = { brightness: 0.5, echo: 0.5, answer: 0.5 };
  let bent = 0; // cents, for every string at once
  function shapeHarp(name, value) {
    shape[name] = value;
    if (!ctx) return;
    if (name === 'echo') {
      far.gain.setTargetAtTime(ECHO * value * 2, ctx.currentTime, 0.05);
      for (const { wet, c } of houses.values()) wet.gain.setTargetAtTime(c.wet * value * 2, ctx.currentTime, 0.05);
    }
    if (name === 'answer') answer.gain.setTargetAtTime(ANSWER * value * 2, ctx.currentTime, 0.05);
  }
  function bendStrings(cents) {
    bent = cents;
    for (const { src } of [...sounding.values(), ...pressed.values()]) src.detune?.setTargetAtTime(cents, ctx.currentTime, 0.012);
  }
  /** One string under a finger. `freq` is what its pedal makes of it; two
   * voices share a string only when `name` tells them apart. */
  function string(i, freq = natural(i), velocity = 0.6, pan = 0, level = 1, delay = 0, name = i) {
    ensure();
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime, v = Math.max(0.05, Math.min(1, velocity));
    damp(name, 0.035, delay); // a finger that comes back stills the string first
    const src = ctx.createBufferSource(), g = ctx.createGain(), soft = ctx.createBiquadFilter();
    src.buffer = stringBuffer(i);
    src.playbackRate.value = freq / natural(i);
    if (bent && src.detune) src.detune.value = bent;
    // Played gently a string is not only quieter: it is rounder.
    soft.type = 'lowpass';
    soft.Q.value = 0.3;
    soft.frequency.value = Math.min(18000, (freq * (2.2 + 15 * v * v) + 500 + 3200 * v) * 2 ** ((shape.brightness - 0.5) * 3));
    g.gain.value = 1.05 * v ** 1.35 * level;
    src.connect(soft).connect(g);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      g.connect(p).connect(harpBus);
    } else g.connect(harpBus);
    src.start(now + delay);
    const voice = { src, g };
    sounding.set(name, voice);
    src.onended = () => { if (sounding.get(name) === voice) sounding.delete(name); };
  }
  function damp(i, seconds, delay = 0) {
    const voice = sounding.get(i);
    if (!voice) return;
    const now = ctx.currentTime + delay;
    voice.g.gain.cancelScheduledValues(now);
    voice.g.gain.setTargetAtTime(0, now, seconds / 3);
    voice.src.stop(now + seconds * 2.5);
    sounding.delete(i);
  }
  /** A hand laid flat on the strings: on all of them, or on some. */
  function dampStrings(which = [...sounding.keys()], seconds = 0.24) {
    for (const i of which) damp(i, seconds);
  }
  /** The other strings only answer what they are in tune with. */
  // One room for each tuning, kept. Changing the pedals is silent: what is
  // ringing keeps its pitch and dies in the room where it was played.
  const rooms = new Map();
  let tunedTo = null;
  function roomOf(tuning) {
    if (rooms.has(tuning)) return rooms.get(tuning);
    const door = ctx.createGain(), room = ctx.createConvolver(), ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 3.4), ctx.sampleRate);
    renderSympathy(tuning, ctx.sampleRate).forEach((ch, n) => ir.copyToChannel(ch, n));
    door.gain.value = 0;
    room.normalize = false;
    room.buffer = ir;
    harpBus.connect(door).connect(room).connect(answer);
    rooms.set(tuning, door);
    return door;
  }
  function tuneStrings(tuning) {
    if (!ctx || tunedTo === tuning) return;
    tunedTo = tuning;
    const chosen = roomOf(tuning);
    for (const door of rooms.values()) door.gain.setTargetAtTime(door === chosen ? 1 : 0, ctx.currentTime, 0.02);
  }

  /** Works out the strings before they are touched, one at a time, from the middle outwards. */
  let warming = false;
  function warmStrings() {
    if (!ctx || warming) return;
    warming = true;
    const order = Array.from({ length: STRINGS }, (_, i) => i).sort((a, b) => Math.abs(a - 24) - Math.abs(b - 24)).filter((i) => !strings.has(i));
    const next = () => {
      // Then the other tunings, so that choosing one never holds up a finger.
      const room = order.length ? null : TUNINGS.find((t) => !rooms.has(t));
      if (!order.length && !room) { warming = false; return; }
      room ? roomOf(room) : stringBuffer(order.shift());
      setTimeout(next, 16);
    };
    next();
  }

  // ---- the piano of the house
  const keys = new Map(), pressed = new Map(), held = new Set(); // recordings, voices, keys that only the pedal holds
  const houses = new Map(); // for each character, the place where it is heard
  let pedal = false, character = CHARACTERS[0];
  const impulse = (chs) => {
    const ir = ctx.createBuffer(2, chs[0].length, ctx.sampleRate), c = ctx.createConvolver();
    chs.forEach((ch, n) => ir.copyToChannel(ch, n));
    c.normalize = false;
    c.buffer = ir;
    return c;
  };
  function houseOf(c) {
    if (houses.has(c)) return houses.get(c);
    const level = (value) => { const g = ctx.createGain(); g.gain.value = value; return g; };
    const bus = level(PIANO * c.level), dry = level(c.dry), wet = level(c.wet * shape.echo * 2), open = level(0);
    let from = bus;
    if (c.veil) for (const [type, hz] of [['highpass', c.veil[0]], ['lowpass', c.veil[1]]]) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = 0.4;
      from = from.connect(f);
    }
    if (c.wow) {
      // A tape that turns a little slower, then a little faster.
      const tape = ctx.createDelay(0.05), slow = ctx.createOscillator(), depth = level(c.wow[1]);
      tape.delayTime.value = 0.012;
      slow.frequency.value = c.wow[0];
      slow.connect(depth).connect(tape.delayTime);
      slow.start();
      from = from.connect(tape);
    }
    from.connect(dry).connect(faders.harp);
    from.connect(impulse(renderHall(c.hall, ctx.sampleRate))).connect(wet).connect(faders.harp);
    strings88 ??= renderOpenStrings(ctx.sampleRate);
    from.connect(open).connect(impulse(strings88)).connect(wet);
    const house = { bus, wet, open, c };
    houses.set(c, house);
    return house;
  }
  let strings88 = null;
  function keyBuffer(root) {
    if (keys.has(root)) return keys.get(root);
    const [left, right] = renderKey(root, ctx.sampleRate, character), buf = ctx.createBuffer(2, left.length, ctx.sampleRate);
    buf.copyToChannel(left, 0);
    buf.copyToChannel(right, 1);
    keys.set(root, buf);
    return buf;
  }
  /** Another character. Silent: what still rings goes on ringing where it was played. */
  function setCharacter(id) {
    const next = CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
    if (next === character) return;
    character = next;
    keys.clear(); // one at a time in memory
    warmPiano();
  }
  /** The hammer leaves, the string is stilled: in this room nothing stops, it fades. */
  function quiet(note, seconds, delay = 0) {
    const voice = pressed.get(note);
    if (!voice) return;
    pressed.delete(note);
    held.delete(note);
    const now = ctx.currentTime + delay;
    voice.g.gain.cancelScheduledValues(now);
    voice.g.gain.setTargetAtTime(0, now, seconds);
    voice.src.stop(now + seconds * 7);
  }
  /** A key goes down; for an example, a little later and for a known time. */
  function strike(note, velocity = 0.6, delay = 0, hold = 0) {
    ensure();
    if (ctx.state === 'suspended') ctx.resume();
    quiet(note, 0.05, delay);
    const v = Math.max(0.04, Math.min(1, velocity)), root = rootOf(note), f = hertz(note), [a, b, low, more] = character.colour;
    const src = ctx.createBufferSource(), g = ctx.createGain(), soft = ctx.createBiquadFilter();
    src.buffer = keyBuffer(root);
    src.playbackRate.value = 2 ** ((note - root) / 12);
    if (bent && src.detune) src.detune.value = bent;
    // A harder blow is brighter before it is louder.
    soft.type = 'lowpass';
    soft.Q.value = 0.2;
    soft.frequency.value = Math.min(18000, (f * (a + b * v * v) + low + more * v * v) * 2 ** ((shape.brightness - 0.5) * 3));
    g.gain.value = 1.05 * v ** 1.15;
    src.connect(soft).connect(g);
    const { bus } = houseOf(character);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = (note - 64.5) / 87 * 0.8;
      g.connect(p).connect(bus);
    } else g.connect(bus);
    const at = ctx.currentTime + delay;
    src.start(at);
    if (hold && damped(note)) {
      g.gain.setTargetAtTime(0, at + hold, character.release);
      src.stop(at + hold + character.release * 7);
    }
    const voice = { src, g };
    pressed.set(note, voice);
    src.onended = () => { if (pressed.get(note) === voice) { pressed.delete(note); held.delete(note); } };
  }
  /** A key comes back up, and its damper falls, unless the pedal holds it. */
  function lift(note) {
    if (!pressed.has(note) || !damped(note)) return;
    if (pedal) held.add(note);
    else quiet(note, character.release * (note < 45 ? 1.25 : 1));
  }
  function setPedal(down) {
    pedal = down;
    if (ctx) for (const { open } of houses.values()) open.gain.setTargetAtTime(down ? 0.16 : 0, ctx.currentTime, down ? 0.06 : 0.25);
    if (!down) for (const note of [...held]) lift(note);
  }
  function liftAll() {
    setPedal(false);
    for (const note of [...pressed.keys()]) quiet(note, character.release);
  }
  let warmingKeys = null;
  function warmPiano() {
    if (!ctx || warmingKeys === character) return;
    const mine = warmingKeys = character;
    const order = ROOTS.filter((n) => !keys.has(n)).sort((a, b) => Math.abs(a - 62) - Math.abs(b - 62));
    setTimeout(() => houseOf(mine), 0);
    const next = () => {
      if (warmingKeys !== mine) return; // somebody chose another meanwhile
      if (!order.length) { warmingKeys = null; return; }
      keyBuffer(order.shift());
      setTimeout(next, 20);
    };
    setTimeout(next, 20);
  }

  function playStep(surface = 'sand', strength = 0.6) {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();

    if (surface === 'wood') {
      // Warm resonant cedar floorboard thump
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110 + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.08);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.001, now);
      og.gain.linearRampToValueAtTime(0.28 * strength, now + 0.01);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(og).connect(stepBus);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    if (surface === 'water') {
      flt.type = 'bandpass';
      flt.frequency.value = 650 + Math.random() * 280;
      flt.Q.value = 1.2;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32 * strength, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    } else if (surface === 'grass') {
      flt.type = 'highpass';
      flt.frequency.value = 1800 + Math.random() * 500;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16 * strength, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    } else if (surface === 'rock' || surface === 'path') {
      flt.type = 'bandpass';
      flt.frequency.value = 900 + Math.random() * 350;
      flt.Q.value = 1.8;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22 * strength, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else {
      // Soft coastal sand crunch
      flt.type = 'bandpass';
      flt.frequency.value = 1250 + Math.random() * 400;
      flt.Q.value = 0.9;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24 * strength, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    }
    src.connect(flt).connect(g).connect(stepBus);
    src.start(now);
    src.stop(now + 0.3);
  }

  function playSplash() {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(1600, now);
    flt.frequency.exponentialRampToValueAtTime(220, now + 0.55);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    src.connect(flt).connect(g).connect(worldBus);
    src.start(now);
    src.stop(now + 0.6);
  }

  function setUnderwater(under) {
    if (!ctx || under === isUnder) return;
    isUnder = under;
    const now = ctx.currentTime;
    underFilter.frequency.cancelScheduledValues(now);
    underFilter.frequency.setTargetAtTime(under ? 340 : 18000, now, 0.25);
  }

  /** Half asleep, one hears from further away. */
  function setDrowse(k) {
    if (!ctx || Math.abs(k - drowsy) < 0.01) return;
    drowsy = k;
    if (!isUnder) underFilter.frequency.setTargetAtTime(18000 * Math.pow(0.05, k), ctx.currentTime, 0.4);
  }

  return {
    unlock() {
      ensure();
      if (ctx.state === 'suspended') ctx.resume();
    },
    setSea,
    setAir,
    setShore,
    setTrain,
    setLevel(id, value) {
      mix[id] = value;
      if (faders[id]) faders[id].gain.setTargetAtTime(gainOf(value), ctx.currentTime, 0.06);
    },
    get seaOn() {
      return seaOn;
    },
    string,
    warmStrings,
    tuneStrings,
    dampStrings,
    shapeHarp,
    shapeOf: (name) => shape[name],
    strike,
    lift,
    liftAll,
    setPedal,
    warmPiano,
    setCharacter,
    bendStrings,
    purr: (seconds) => ctx && garden.purr(seconds),
    playStep,
    playSplash,
    setUnderwater,
    setDrowse,
    setMuted(m) {
      ensure();
      master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.3);
    },
  };
}
