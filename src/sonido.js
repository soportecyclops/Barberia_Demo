/* Música opcional: "Moonlight Bay" por el American Quartet (1911), un cuarteto de barbería
   de la era del ragtime. Grabación de dominio público (Library of Congress, National Jukebox /
   Proyecto Gutenberg). Apagada por defecto: sólo suena si la persona la activa, y el archivo
   (1,5 MB) recién se pide en ese momento. El "clic" de los botones es un sonido sintético corto. */
const ARCHIVO = './moonlight-bay.mp3';
const VOL = 0.5;
let ctx = null, audio = null, maestro = null, activo = false, fade = 0;

function armar() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    ctx = new AC();
    audio = new Audio(ARCHIVO);
    audio.loop = true; audio.preload = 'auto'; audio.crossOrigin = 'anonymous';
    const fuente = ctx.createMediaElementSource(audio);
    const calido = ctx.createBiquadFilter(); calido.type = 'lowpass'; calido.frequency.value = 7000;   // suaviza el siseo del disco
    maestro = ctx.createGain(); maestro.gain.value = 0;
    fuente.connect(calido).connect(maestro).connect(ctx.destination);
    return true;
  } catch (e) { ctx = null; audio = null; return false; }
}

export function encender(on) {
  activo = on;
  if (on && !ctx && !armar()) { activo = false; return false; }
  if (!ctx) return activo;
  const t = ctx.currentTime;
  maestro.gain.cancelScheduledValues(t);
  clearTimeout(fade);
  if (on) {
    ctx.resume();
    audio.play().catch(() => { activo = false; });
    maestro.gain.setValueAtTime(maestro.gain.value, t);
    maestro.gain.linearRampToValueAtTime(VOL, t + 2.2);
  } else {
    maestro.gain.setValueAtTime(maestro.gain.value, t);
    maestro.gain.linearRampToValueAtTime(0, t + 0.9);
    fade = setTimeout(() => { if (!activo && audio) audio.pause(); }, 1000);
  }
  return activo;
}
export const estaActivo = () => activo;

/** velocidad 0..1: la música sube apenas con el scroll (sutil) */
export function modular(v) {
  if (!ctx || !activo) return;
  maestro.gain.setTargetAtTime(VOL * (0.82 + 0.18 * v), ctx.currentTime, 0.4);
}

export function clic() {
  if (!ctx || !activo) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.07);
  g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.1);
}
