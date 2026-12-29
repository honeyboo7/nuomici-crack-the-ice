// Tiny synthesized sound: stone rumble, the granite clack, ice fracturing.
// No audio files, everything is oscillators and filtered noise.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function noiseBurst(dur, freq, gain, type = 'bandpass') {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start();
}

function tone(freq, dur, gain, slideTo) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start();
  osc.stop(t + dur);
}

export const sfx = {
  release() { noiseBurst(0.5, 420, 0.10, 'lowpass'); },
  hit(impulse) { noiseBurst(0.09, 2400, Math.min(0.3, impulse / 1600)); tone(190, 0.08, 0.08, 90); },
  crack() { noiseBurst(0.34, 3600, 0.26, 'highpass'); tone(1250, 0.3, 0.05, 420); },
  deflect() { tone(660, 0.16, 0.05, 990); },
  score() { tone(523, 0.16, 0.09); setTimeout(() => tone(784, 0.22, 0.09), 130); },
  sweep() { noiseBurst(0.16, 900, 0.05); },
};
