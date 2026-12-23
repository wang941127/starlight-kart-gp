// audio.js — tiny synthesized sound: engine hum, pickup chime, boost
// whoosh, spin whistle and a finish fanfare. No audio files needed.

let ctx = null, engine = null, engineGain = null;

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator();
    engine.type = "sawtooth";
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 620;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { ctx = null; }
}

export function engineSound(speedRatio, boosting) {
  if (!ctx || !engine) return;
  engine.frequency.value = 62 + Math.abs(speedRatio) * 175 + (boosting ? 42 : 0);
  engineGain.gain.value = 0.028 + Math.abs(speedRatio) * 0.03;
}

function tone(freq, dur, type = "sine", vol = 0.14, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  count: () => tone(440, 0.16, "square", 0.1),
  go: () => tone(880, 0.42, "square", 0.13),
  pickup: () => { tone(784, 0.1, "triangle", 0.15); tone(1175, 0.16, "triangle", 0.15, null, 0.08); },
  boost: () => tone(320, 0.5, "sawtooth", 0.1, 980),
  spin: () => tone(920, 0.55, "sine", 0.14, 190),
  blocked: () => tone(520, 0.2, "triangle", 0.14, 760),
  lap: () => { tone(659, 0.12, "triangle", 0.14); tone(988, 0.2, "triangle", 0.14, null, 0.1); },
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, "triangle", 0.16, null, i * 0.14)),
};
