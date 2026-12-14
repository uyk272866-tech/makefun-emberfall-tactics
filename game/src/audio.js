let audioContext = null;

function context() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioContext) audioContext = new AudioContextClass();
    if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
    return audioContext;
  } catch {
    return null;
  }
}

function beep({
  frequency = 440,
  endFrequency = frequency,
  duration = 0.12,
  type = "sine",
  volume = 0.045,
  delay = 0,
} = {}) {
  try {
    const ctx = context();
    if (!ctx) return;

    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(1, frequency), start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.015);
    oscillator.onended = () => {
      try {
        oscillator.disconnect();
        gain.disconnect();
      } catch {
        // Audio cleanup is best effort.
      }
    };
  } catch {
    // Audio is optional; unavailable or blocked audio never interrupts play.
  }
}

export const sfx = {
  select() {
    beep({ frequency: 560, endFrequency: 700, duration: 0.07, volume: 0.025 });
  },
  move() {
    beep({ frequency: 300, endFrequency: 470, duration: 0.1, type: "triangle" });
  },
  hit() {
    beep({ frequency: 170, endFrequency: 90, duration: 0.12, type: "square", volume: 0.035 });
  },
  miss() {
    beep({ frequency: 520, endFrequency: 350, duration: 0.1, type: "triangle", volume: 0.03 });
  },
  crit() {
    beep({ frequency: 260, endFrequency: 900, duration: 0.2, type: "sawtooth", volume: 0.045 });
    beep({ frequency: 520, endFrequency: 1040, duration: 0.18, delay: 0.06, volume: 0.035 });
  },
  death() {
    beep({ frequency: 220, endFrequency: 55, duration: 0.34, type: "triangle", volume: 0.04 });
  },
  heal() {
    beep({ frequency: 480, endFrequency: 760, duration: 0.2, type: "sine", volume: 0.035 });
    beep({ frequency: 720, endFrequency: 960, duration: 0.16, delay: 0.1, volume: 0.025 });
  },
  turn() {
    beep({ frequency: 330, endFrequency: 440, duration: 0.12, type: "triangle" });
    beep({ frequency: 440, endFrequency: 660, duration: 0.14, delay: 0.12, type: "triangle" });
  },
  win() {
    beep({ frequency: 392, endFrequency: 523, duration: 0.18, delay: 0, volume: 0.04 });
    beep({ frequency: 523, endFrequency: 659, duration: 0.18, delay: 0.16, volume: 0.04 });
    beep({ frequency: 659, endFrequency: 784, duration: 0.32, delay: 0.32, volume: 0.045 });
  },
  lose() {
    beep({ frequency: 392, endFrequency: 294, duration: 0.2, delay: 0, volume: 0.04 });
    beep({ frequency: 294, endFrequency: 196, duration: 0.3, delay: 0.18, volume: 0.04 });
  },
};
