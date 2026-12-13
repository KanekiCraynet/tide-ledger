// audio.js — tiny WebAudio synth: plips, splashes, reel clicks, coin chimes.
// No assets, everything is oscillators and filtered noise, made on first input.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain || 0.12, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, gain, filterFreq) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = filterFreq || 900;
  const amp = ctx.createGain();
  amp.gain.value = gain || 0.15;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  cast() { noiseBurst(0.18, 0.06, 2400); tone(520, 0.16, "sine", 0.05, 240); },
  plip() { tone(740, 0.12, "sine", 0.1, 320); },
  nibble() { tone(980, 0.07, "triangle", 0.07, 700); },
  bite() { tone(1180, 0.14, "square", 0.06, 1560); noiseBurst(0.12, 0.1, 1400); },
  hook() { tone(440, 0.2, "triangle", 0.14, 880); noiseBurst(0.25, 0.16, 1100); },
  splash() { noiseBurst(0.4, 0.2, 800); },
  reelClick() { tone(1900, 0.03, "square", 0.025); },
  snap() { noiseBurst(0.1, 0.22, 3200); tone(160, 0.3, "sawtooth", 0.08, 60); },
  caught() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, "triangle", 0.12), i * 95)); },
  coin() { tone(1568, 0.12, "square", 0.05); setTimeout(() => tone(2093, 0.2, "square", 0.05), 70); },
  buy() { [784, 988, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.16, "triangle", 0.1), i * 80)); },
  denied() { tone(196, 0.22, "sawtooth", 0.07, 147); },
  dayEnd() { [392, 523, 659, 523].forEach((f, i) => setTimeout(() => tone(f, 0.4, "sine", 0.1), i * 220)); },
};
