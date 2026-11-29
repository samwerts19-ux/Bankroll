// Every sound is synthesized with Web Audio, so there are no audio files to load.
let ctx = null;
let muted = false;
let pack = 'chaching';
let forced = false; // a shop preview plays even when sound is off, because the player asked for it

export function setMuted(m) { muted = m; }
export function setPack(p) { pack = p; }

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ freq, type = 'sine', at = 0, dur = 0.12, gain = 0.18, slide = 0 }) {
  const c = ac();
  if (!c || (muted && !forced)) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise({ at = 0, dur = 0.05, gain = 0.15, freq = 3000 }) {
  const c = ac();
  if (!c || (muted && !forced)) return;
  const t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

// A struck metal or bell: a few inharmonic partials with a long decay.
function strike(freq, { at = 0, dur = 0.5, gain = 0.1, partials = [1, 2.76, 5.4] } = {}) {
  partials.forEach((p, i) => tone({ freq: freq * p, at, dur: dur / (1 + i * 0.6), gain: gain / (1 + i * 1.5) }));
}

const PACKS = {
  chaching: {
    bank: (n) => tone({ freq: 520 * 2 ** (Math.min(n, 14) / 14), type: 'triangle', dur: 0.14 }),
    miss: () => tone({ freq: 150, type: 'sawtooth', dur: 0.18, gain: 0.08, slide: 0.7 }),
    cash: () => {
      noise({ dur: 0.06, gain: 0.25, freq: 2500 });
      tone({ freq: 1568, at: 0.06, dur: 0.35, gain: 0.12 });
      tone({ freq: 2093, at: 0.12, dur: 0.5, gain: 0.1 });
    },
    tick: () => tone({ freq: 880, type: 'square', dur: 0.03, gain: 0.04 }),
    total: () => [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', at: i * 0.09, dur: 0.3, gain: 0.12 })),
  },
  typewriter: {
    bank: () => { noise({ dur: 0.03, gain: 0.35, freq: 4000 }); noise({ at: 0.02, dur: 0.02, gain: 0.2, freq: 1500 }); },
    miss: () => tone({ freq: 180, type: 'square', dur: 0.12, gain: 0.06 }),
    cash: () => { noise({ dur: 0.04, gain: 0.3, freq: 3000 }); tone({ freq: 2637, at: 0.05, dur: 0.6, gain: 0.1 }); },
    tick: () => noise({ dur: 0.015, gain: 0.15, freq: 5000 }),
    total: () => { for (let i = 0; i < 6; i++) noise({ at: i * 0.06, dur: 0.03, gain: 0.3, freq: 3500 }); tone({ freq: 2637, at: 0.4, dur: 0.6, gain: 0.1 }); },
  },
  arcade: {
    bank: (n) => tone({ freq: 440 * 2 ** (Math.min(n, 12) / 12), type: 'square', dur: 0.1, gain: 0.07, slide: 1.5 }),
    miss: () => tone({ freq: 300, type: 'square', dur: 0.25, gain: 0.07, slide: 0.4 }),
    cash: () => [988, 1319].forEach((f, i) => tone({ freq: f, type: 'square', at: i * 0.08, dur: 0.16, gain: 0.07 })),
    tick: () => tone({ freq: 1200, type: 'square', dur: 0.02, gain: 0.03 }),
    total: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, type: 'square', at: i * 0.07, dur: 0.12, gain: 0.07 })),
  },
  coins: {
    bank: (n) => strike(2200 + Math.min(n, 12) * 60, { dur: 0.22, gain: 0.09, partials: [1, 1.48, 2.3] }),
    miss: () => tone({ freq: 110, dur: 0.16, gain: 0.14, slide: 0.8 }),
    cash: () => [0, 0.07, 0.12, 0.2, 0.26].forEach((at, i) => strike(2000 + (i % 3) * 330, { at, dur: 0.25, gain: 0.08, partials: [1, 1.48, 2.3] })),
    tick: () => strike(3200, { dur: 0.04, gain: 0.03, partials: [1] }),
    total: () => { for (let i = 0; i < 10; i++) strike(1800 + ((i * 7) % 5) * 220, { at: i * 0.05 + Math.random() * 0.02, dur: 0.3, gain: 0.07, partials: [1, 1.48, 2.3] }); },
  },
  ticker: {
    bank: (n) => { noise({ dur: 0.012, gain: 0.25, freq: 6000 }); tone({ freq: 1320 + Math.min(n, 12) * 40, type: 'triangle', at: 0.02, dur: 0.07, gain: 0.08 }); },
    miss: () => [0, 0.08].forEach((at) => tone({ freq: 330, type: 'triangle', at, dur: 0.07, gain: 0.08 })),
    cash: () => {
      for (let i = 0; i < 7; i++) noise({ at: i * 0.035, dur: 0.012, gain: 0.22, freq: 5500 });
      tone({ freq: 1320, type: 'triangle', at: 0.26, dur: 0.12, gain: 0.08 });
      tone({ freq: 1760, type: 'triangle', at: 0.34, dur: 0.2, gain: 0.08 });
    },
    tick: () => noise({ dur: 0.01, gain: 0.12, freq: 6500 }),
    total: () => {
      for (let i = 0; i < 16; i++) noise({ at: i * 0.03, dur: 0.012, gain: 0.2, freq: 5500 });
      [1320, 1760, 2217].forEach((f, i) => tone({ freq: f, type: 'triangle', at: 0.5 + i * 0.09, dur: 0.22, gain: 0.08 }));
    },
  },
  bell: {
    bank: (n) => strike(880 * 2 ** (Math.min(n, 12) / 24), { dur: 0.7, gain: 0.08 }),
    miss: () => tone({ freq: 196, type: 'triangle', dur: 0.2, gain: 0.1, slide: 0.85 }),
    cash: () => { strike(523, { dur: 1.4, gain: 0.12 }); strike(784, { at: 0.03, dur: 1.1, gain: 0.06 }); },
    tick: () => tone({ freq: 1600, type: 'triangle', dur: 0.03, gain: 0.04 }),
    total: () => [0, 0.32, 0.64].forEach((at) => strike(440, { at, dur: 1.6, gain: 0.12 })),
  },
};

/** Play a short sample of a pack: two banked tiles, then a cash-in. */
export function previewPack(id) {
  const p = PACKS[id];
  if (!p) return;
  const play = (fn) => { forced = true; try { fn(); } catch { /* audio unavailable */ } finally { forced = false; } };
  play(() => p.bank(2));
  setTimeout(() => play(() => p.bank(5)), 200);
  setTimeout(() => play(() => p.cash()), 480);
}

export const sfx = new Proxy({}, { get: (_, name) => (...args) => { try { PACKS[pack]?.[name]?.(...args); } catch { /* audio unavailable */ } } });
