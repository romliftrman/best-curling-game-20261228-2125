// Synthesised rink sound: stone rumble, granite clack, broom swish, crowd.
let ctx = null, master = null, rumble = null, muted = false;
export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch (e) { ctx = null; }
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }
function noiseBuffer(sec) {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
export function startRumble() {
  if (!ctx || rumble) return;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(2); src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240;
  const g = ctx.createGain(); g.gain.value = 0;
  src.connect(f); f.connect(g); g.connect(master); src.start();
  rumble = { src, g, f };
}
export function setRumble(level, sweeping) {
  if (!rumble) return;
  const t = ctx.currentTime;
  rumble.g.gain.setTargetAtTime(Math.min(0.34, level * 0.16), t, 0.08);
  rumble.f.frequency.setTargetAtTime(sweeping ? 900 : 240, t, 0.08);
}
export function stopRumble() {
  if (!rumble) return;
  const r = rumble; rumble = null;
  r.g.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  setTimeout(() => { try { r.src.stop(); } catch (e) {} }, 400);
}
export function clack(force) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = 'triangle';
  o.frequency.setValueAtTime(1900 + Math.random() * 500, t);
  o.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  const g = ctx.createGain();
  g.gain.setValueAtTime(Math.min(0.5, 0.12 + force * 0.22), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.14);
}
export function cheer(big) {
  if (!ctx) return;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(1.6);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.6;
  const g = ctx.createGain(); const t = ctx.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(big ? 0.30 : 0.14, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
  src.connect(f); f.connect(g); g.connect(master); src.start();
}
export function uiClick() {
  if (!ctx) return;
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 660;
  const g = ctx.createGain(); const t = ctx.currentTime;
  g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.09);
}
