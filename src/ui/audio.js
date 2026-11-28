// Every sound is synthesized with Web Audio, so there are no audio files to load.
let ctx = null;
let muted = false;
let pack = 'chaching';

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
  if (!c || muted) return;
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
  if (!c || muted) return;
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
};

export const sfx = new Proxy({}, { get: (_, name) => (...args) => { try { PACKS[pack]?.[name]?.(...args); } catch { /* audio unavailable */ } } });
