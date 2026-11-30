// Emberwood — every sound is synthesized with WebAudio, so the game ships no
// audio files and stays fully offline. Nothing here runs until the first user
// gesture creates the context; in screenshot mode there is no context at all.
export function createAudio() {
  let ctx = null;
  let master = null;
  let crackle = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* sound is decoration, never a crash */ }
  }

  function noise(dur, vol, filterFreq) {
    if (!ensure()) return;
    try {
      const t = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t);
    } catch { /* sound is decoration, never a crash */ }
  }

  return {
    unlock() { ensure(); },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'sine', 0.35, 70); },
    pickup() { tone(520, 0.09, 'sine', 0.3, 780); },
    craft() { tone(220, 0.07, 'square', 0.18, 180); setTimeout(() => tone(180, 0.08, 'square', 0.18, 140), 90); },
    denied() { tone(160, 0.12, 'square', 0.15, 110); },
    hurt() { tone(320, 0.18, 'sawtooth', 0.3, 120); noise(0.12, 0.25, 600); },
    growl() { tone(90, 0.5, 'sawtooth', 0.22, 60); },
    eat() { tone(300, 0.06, 'sine', 0.25, 380); setTimeout(() => tone(340, 0.06, 'sine', 0.22, 420), 110); },
    wolfDown() { tone(200, 0.25, 'sawtooth', 0.25, 50); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.28), i * 130)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.25), i * 160)); },
    click() { tone(600, 0.05, 'sine', 0.2, 500); },
    startCrackle() {
      if (!ensure() || crackle) return;
      try {
        const len = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1200;
        filter.Q.value = 0.6;
        const gain = ctx.createGain();
        gain.gain.value = 0.035;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        src.start();
        crackle = { src, gain };
      } catch { /* sound is decoration, never a crash */ }
    },
    setCrackle(level) {
      if (crackle) crackle.gain.gain.value = 0.035 * level;
    },
  };
}
