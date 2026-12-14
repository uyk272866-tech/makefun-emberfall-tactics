// Tiny WebAudio sound effects, synthesized on the fly — no audio files.
// A soft two-note motif loops under the battle; strikes, heals and
// level-ups each get a short voice. Everything degrades silently if the
// browser refuses an AudioContext (autoplay policy, headless renders).

let ctx = null;
let master = null;
let musicTimer = null;
let musicStep = 0;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, start, dur, type, volume, slideTo) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function noiseBurst(start, dur, volume, filterFreq) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(master);
  src.start(start);
}

export const sfx = {
  unlock() {
    const c = ensureContext();
    if (c && c.state === 'suspended') c.resume();
  },
  select() {
    if (!ensureContext()) return;
    tone(660, ctx.currentTime, 0.08, 'sine', 0.12);
  },
  move() {
    if (!ensureContext()) return;
    noiseBurst(ctx.currentTime, 0.12, 0.05, 900);
  },
  hit() {
    if (!ensureContext()) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.16, 0.22, 2400);
    tone(160, t, 0.14, 'triangle', 0.18, 80);
  },
  crit() {
    if (!ensureContext()) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.22, 0.28, 3200);
    tone(880, t, 0.18, 'square', 0.08, 220);
    tone(1320, t + 0.05, 0.2, 'sine', 0.12);
  },
  counter() {
    if (!ensureContext()) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.14, 0.16, 1800);
    tone(220, t, 0.12, 'triangle', 0.14, 110);
  },
  heal() {
    if (!ensureContext()) return;
    const t = ctx.currentTime;
    tone(523, t, 0.25, 'sine', 0.12);
    tone(784, t + 0.12, 0.3, 'sine', 0.12);
    tone(1046, t + 0.24, 0.35, 'sine', 0.1);
  },
  death() {
    if (!ensureContext()) return;
    const t = ctx.currentTime;
    tone(392, t, 0.4, 'triangle', 0.16, 98);
    noiseBurst(t, 0.3, 0.1, 600);
  },
  levelup() {
    if (!ensureContext()) return;
    const t = ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.09, 0.22, 'sine', 0.13));
  },
  turn() {
    if (!ensureContext()) return;
    const t = ctx.currentTime;
    tone(440, t, 0.15, 'sine', 0.1);
    tone(587, t + 0.13, 0.2, 'sine', 0.1);
  },
  victory() {
    if (!ensureContext()) return;
    const t = ctx.currentTime;
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      tone(f, t + i * 0.16, 0.32, 'triangle', 0.14),
    );
  },
  defeat() {
    if (!ensureContext()) return;
    const t = ctx.currentTime;
    [392, 370, 349, 311].forEach((f, i) => tone(f, t + i * 0.22, 0.4, 'triangle', 0.14));
  },
};

// A quiet plucked motif in D minor, one note every half second.
const MOTIF = [293.66, 0, 349.23, 440, 0, 349.23, 293.66, 0, 261.63, 0, 293.66, 349.23, 0, 0, 220, 0];

export function startMusic() {
  if (!ensureContext() || musicTimer) return;
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const freq = MOTIF[musicStep % MOTIF.length];
    musicStep += 1;
    if (freq > 0) tone(freq, ctx.currentTime, 0.45, 'triangle', 0.045);
  }, 500);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
