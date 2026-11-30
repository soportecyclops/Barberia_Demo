/* Sonido ambiente opcional, generado con Web Audio (sin archivos): el zumbido de una máquina
   de cortar que sube de tono con la velocidad del scroll, y un "clic" corto en los botones.
   Apagado por defecto: sólo suena si la persona lo activa. */
let ctx = null, maestro, osc, osc2, filtro, ruido, gRuido, activo = false;

function armar() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  maestro = ctx.createGain(); maestro.gain.value = 0; maestro.connect(ctx.destination);
  filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 520; filtro.Q.value = 2.2;
  filtro.connect(maestro);
  osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 62;
  osc2 = ctx.createOscillator(); osc2.type = 'square'; osc2.frequency.value = 124.7;
  const g1 = ctx.createGain(); g1.gain.value = 0.5; const g2 = ctx.createGain(); g2.gain.value = 0.18;
  osc.connect(g1).connect(filtro); osc2.connect(g2).connect(filtro);
  // ruido de fondo muy bajo (aire de la barbería)
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ruido = ctx.createBufferSource(); ruido.buffer = buf; ruido.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.6;
  gRuido = ctx.createGain(); gRuido.gain.value = 0.012;
  ruido.connect(bp).connect(gRuido).connect(maestro);
  osc.start(); osc2.start(); ruido.start();
  return true;
}

export function encender(on) {
  activo = on;
  if (on && !ctx && !armar()) { activo = false; return false; }
  if (!ctx) return activo;
  if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime;
  maestro.gain.cancelScheduledValues(t);
  maestro.gain.setTargetAtTime(on ? 0.05 : 0, t, on ? 0.6 : 0.25);
  return activo;
}
export const estaActivo = () => activo;

/** velocidad 0..1 → tono y brillo del zumbido */
export function modular(v) {
  if (!ctx || !activo) return;
  const t = ctx.currentTime;
  osc.frequency.setTargetAtTime(62 + v * 70, t, 0.12);
  osc2.frequency.setTargetAtTime(124.7 + v * 140, t, 0.12);
  filtro.frequency.setTargetAtTime(520 + v * 1400, t, 0.12);
  gRuido.gain.setTargetAtTime(0.012 + v * 0.03, t, 0.2);
}

export function clic() {
  if (!ctx || !activo) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.07);
  g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.1);
}
