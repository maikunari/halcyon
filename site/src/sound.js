// The sound kit: every clack, tick, bell and zip is synthesised with Web Audio.
// Extracted verbatim from the prototype (reference/typewriter-original.html lines 171-192);
// the only change is that all nodes now connect to a master GainNode instead of
// ac.destination, so setVolume() can trim the whole kit at once.
//
// This module owns the AudioContext and knows nothing about the DOM or the UI.
// main.js reads isAwake()/isSoundOn() to paint the "Sound: on|off" label.

let ac = null;
let noise = null;
let master = null;
let soundOn = true;
let woke = false;
let justWoke = false;
let volume = 1; // 1 = the prototype's loudness; M8 wires the settings slider to setVolume()

/** Create (or resume) the AudioContext. Safe to call on every gesture. */
export function wake() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      master = ac.createGain();
      master.gain.value = volume;
      master.connect(ac.destination);
    } catch (e) {
      return;
    }
  }
  if (ac.state === 'suspended') ac.resume();
  if (!woke) {
    woke = true;
    justWoke = true;
    setTimeout(() => { justWoke = false; }, 400);
  }
}

/** True once the AudioContext exists and has been unlocked by a gesture. */
export function isAwake() { return woke; }

/** True when the sound setting is on (independent of whether audio is awake yet). */
export function isSoundOn() { return soundOn; }

/** Set the sound setting. Returns the resulting state. */
export function setSoundOn(v) { soundOn = !!v; return soundOn; }

/**
 * Flip the sound setting — unless we only just woke the context, in which case the
 * gesture that woke it must not also mute it. Returns the resulting state.
 */
export function toggleSound() {
  if (!justWoke) soundOn = !soundOn;
  return soundOn;
}

/** Master volume, 0-1. Returns the clamped value. */
export function setVolume(v) {
  volume = Math.max(0, Math.min(1, Number(v) || 0));
  if (master) master.gain.value = volume;
  return volume;
}

const live = () => ac && soundOn && ac.state === 'running';

function burst(t, { f = 2500, q = .9, dur = .05, gain = .5, type = 'bandpass' }) {
  const s = ac.createBufferSource(); s.buffer = noise; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .002); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(fl).connect(g).connect(master); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}

function thock(t, f = 150, gain = .35, dur = .07) {
  const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .45, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02);
}

export const S = {
  clack(h = 1) { if (!live()) return; const t = ac.currentTime; burst(t, { f: 1800 + Math.random() * 1800, q: 1.1, dur: .035 + Math.random() * .02, gain: .55 * h }); burst(t + .004, { f: 5200, type: 'highpass', dur: .012, gain: .25 * h }); thock(t, 120 + Math.random() * 50, .4 * h); burst(t + .03, { f: 900, dur: .03, gain: .08 }) },
  space() { if (!live()) return; const t = ac.currentTime; thock(t, 90, .35, .08); burst(t, { f: 700, dur: .05, gain: .2 }) },
  tick() { if (!live()) return; const t = ac.currentTime; burst(t, { f: 3200, dur: .02, gain: .25 }) },
  bell() { if (!live()) return; const t = ac.currentTime; [[2093, .22], [5230, .08], [3310, .06]].forEach(([f, g]) => { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.value = f; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0005, t + 1.9); o.connect(v).connect(master); o.start(t); o.stop(t + 2) }) },
  ret(n = 10) { if (!live()) return; const t = ac.currentTime; burst(t, { f: 600, type: 'lowpass', dur: .45, gain: .18 }); for (let i = 0; i < n; i++) burst(t + .02 + i * .03, { f: 2600, dur: .012, gain: .2 }); thock(t + .46, 80, .5, .1); burst(t + .46, { f: 1500, dur: .05, gain: .3 }) },
  zip() { if (!live()) return; const t = ac.currentTime; for (let i = 0; i < 34; i++) burst(t + i * .028, { f: 2400 + i * 30, dur: .012, gain: .18 }); burst(t, { f: 1200, dur: 1, gain: .12 }) }
};
