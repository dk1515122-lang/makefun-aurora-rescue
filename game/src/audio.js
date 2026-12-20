// Procedural sound: engine hum, wind rush and mission chimes via WebAudio.
// No audio files, no network — oscillators and filtered noise only.
let ctx = null, engine = null, wind = null, master = null;
export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination);
    engine = ctx.createOscillator(); engine.type = "sawtooth"; engine.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter(); engineFilter.type = "lowpass"; engineFilter.frequency.value = 420;
    const engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engine.connect(engineFilter).connect(engineGain).connect(master); engine.start();
    engine.gainNode = engineGain;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    wind = ctx.createBufferSource(); wind.buffer = buffer; wind.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = "bandpass"; windFilter.frequency.value = 700;
    const windGain = ctx.createGain(); windGain.gain.value = 0.0;
    wind.connect(windFilter).connect(windGain).connect(master); wind.start();
    wind.gainNode = windGain; wind.filterNode = windFilter;
  } catch { ctx = null; }
}
export function updateAudio(flight) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(48 + flight.throttle * 95 + flight.speed * 0.22, t, 0.08);
  engine.gainNode.gain.setTargetAtTime(0.05 + flight.throttle * 0.30, t, 0.1);
  wind.gainNode.gain.setTargetAtTime(Math.min(0.5, flight.speed / 260), t, 0.15);
  wind.filterNode.frequency.setTargetAtTime(480 + flight.speed * 7, t, 0.15);
}
export function chime(kind) {
  if (!ctx) return;
  const notes = kind === "ring" ? [880, 1318] : kind === "win" ? [659, 880, 1108, 1318] : [392, 330];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "sine"; osc.frequency.value = freq;
    const t = ctx.currentTime + i * 0.13;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(gain).connect(master); osc.start(t); osc.stop(t + 0.6);
  });
}
