// Synthesized Web Audio for Starlight Salvage: every sound is an oscillator
// or filtered noise built at run time. No audio files, no human voice. The
// context is created on the first user gesture (unlock) and stays muted until
// then, so a cold load is silent. A quiet bass pulse keeps the beat in play.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicStep = 0;
  let nextBeat = 0;
  const BASS = [55, 0, 65.41, 0, 49, 0, 58.27, 0, 55, 0, 65.41, 0, 73.42, 0, 65.41, 0];

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, cutoff) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() {
      return muted;
    },
    click() { tone(660, 0.07, 'triangle', 0.25, 880); },
    shoot() { tone(880, 0.09, 'square', 0.1, 320); },
    explode(big) {
      noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1400);
      tone(big ? 160 : 220, big ? 0.4 : 0.22, 'sawtooth', 0.22, 40);
    },
    hit() {
      noise(0.3, 0.4, 700);
      tone(140, 0.3, 'sawtooth', 0.3, 50);
    },
    pickup(combo) {
      const base = 520 + Math.min(combo, 12) * 36;
      tone(base, 0.1, 'sine', 0.22, base * 1.5);
    },
    powerup() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'triangle', 0.22, null, i * 0.06));
    },
    buy() {
      tone(784, 0.1, 'triangle', 0.25, 988);
      tone(988, 0.14, 'triangle', 0.2, null, 0.08);
    },
    deny() { tone(180, 0.16, 'square', 0.18, 120); },
    wave() {
      [392, 523, 659].forEach((f, i) => tone(f, 0.22, 'triangle', 0.22, null, i * 0.09));
    },
    bossWarn() {
      tone(110, 0.5, 'sawtooth', 0.3, 55);
      tone(116, 0.5, 'sawtooth', 0.3, 58, 0.15);
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.25, null, i * 0.18));
    },
    // A soft bass pulse, one step per call while playing; main.js calls it
    // from the frame loop so the beat follows the game, not a timer.
    tickMusic(dt, playing) {
      if (!ctx || muted || !playing) return;
      nextBeat -= dt;
      if (nextBeat > 0) return;
      nextBeat = 0.24;
      const freq = BASS[musicStep % BASS.length];
      musicStep += 1;
      if (freq > 0) tone(freq, 0.2, 'triangle', 0.1);
    },
  };
}
