/* Corte Urbano — orquestador.
   GSAP (ScrollTrigger, SplitText, DrawSVG, MorphSVG) + Lenis + three.js (escena cargada aparte).
   Sin JS la página se ve y se usa entera; con movimiento reducido no hay intro, scroll suave ni pin. */
import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import Lenis from 'lenis';
import { estadoLocal, proximoLibre, fmt } from './tiempo.js';
import { iniciarTurnero } from './turnero.js';
import { iniciarCorte } from './corte.js';
import { iniciarCursor } from './cursor.js';
import * as sonido from './sonido.js';

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);

const D = document, H = D.documentElement;
const $ = (s, c = D) => c.querySelector(s);
const $$ = (s, c = D) => Array.from(c.querySelectorAll(s));
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fino = matchMedia('(pointer: fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

let escena = null;          // se crea en cuanto el navegador está libre
let lenis = null;
let vel = 0;                // velocidad de scroll suavizada (px/frame aprox.)

/* ---------- Scroll suave ---------- */
if (!quieto) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.95, smoothWheel: true });
  lenis.on('scroll', (e) => { ScrollTrigger.update(); vel = e.velocity; });
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
const irA = (destino, inmediato = false) => {
  if (lenis) lenis.scrollTo(destino, { immediate: inmediato, duration: 1.7, easing: (t) => 1 - Math.pow(1 - t, 4), offset: 0 });
  else { const n = typeof destino === 'string' ? $(destino) : null; if (n) n.scrollIntoView({ behavior: 'smooth' }); else scrollTo(0, destino); }
};
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const h = a.getAttribute('href');
  if (h.length > 1 && $(h)) { e.preventDefault(); irA(h); cerrarMenu(); }
}));

/* ---------- Menú móvil ---------- */
const boton = $('#hamburguesa'), rutas = $('#rutas');
function cerrarMenu() {
  if (!rutas || !rutas.classList.contains('abierta')) return;
  rutas.classList.remove('abierta');
  boton.setAttribute('aria-expanded', 'false'); boton.setAttribute('aria-label', 'Abrir menú');
  H.classList.remove('trabado'); lenis && lenis.start();
}
if (boton && rutas) {
  boton.addEventListener('click', () => {
    const abierta = rutas.classList.toggle('abierta');
    boton.setAttribute('aria-expanded', String(abierta));
    boton.setAttribute('aria-label', abierta ? 'Cerrar menú' : 'Abrir menú');
    H.classList.toggle('trabado', abierta);
    if (lenis) abierta ? lenis.stop() : lenis.start();
    if (abierta && !quieto) gsap.fromTo($$('a', rutas), { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.06, ease: 'expo.out', delay: 0.15 });
  });
  D.addEventListener('keydown', (e) => { if (e.key === 'Escape' && rutas.classList.contains('abierta')) { cerrarMenu(); boton.focus(); } });
  addEventListener('resize', () => { if (innerWidth > 820) cerrarMenu(); });
}

/* ---------- Estado del local + próximo turno ---------- */
const estado = $('#estado'), libre = $('#libre');
function pintarEstado() {
  if (estado) { const e = estadoLocal(); estado.classList.toggle('abierto', e.on); $('span', estado).textContent = e.txt; }
  if (libre) {
    const p = proximoLibre();
    libre.hidden = !p;
    if (p) libre.innerHTML = 'Próximo turno libre <b>' + p.cuando + ' · ' + p.hora + '</b>' + (p.libresHoy ? ' <small>(quedan ' + p.libresHoy + ' hoy)</small>' : '');
  }
}
pintarEstado(); setInterval(pintarEstado, 60000);

/* ---------- Escena 3D: presets de cámara/luz y transiciones ---------- */
const PRE = {
  hero:  { camZ: 19, camY: 0, orbita: 0, lookY: 0, offX: -0.24, offY: 0, speed: 0.35, glow: 0.6, warm: 0, burst: 0, vapor: 0, sweepA: 0, blue: 0.65, red: 0.5, fondoAzul: 0.55, fondoRojo: 0.45, sacudida: 0, tilt: 0.16, bloom: 1 },
  t1:    { camZ: 20.5, camY: 0.2, orbita: -0.18, lookY: 0, offX: -0.25, offY: 0, speed: 0.22, glow: 0.5, warm: 0, burst: 0, vapor: 0, sweepA: 0, blue: 1.0, red: 0.25, fondoAzul: 0.9, fondoRojo: 0.15, sacudida: 0, tilt: 0.1, bloom: 0.9 },
  t2:    { camZ: 11.5, camY: 0.4, orbita: 0.3, lookY: 0.2, offX: -0.2, offY: 0, speed: 2.8, glow: 1.0, warm: 0, burst: 1, vapor: 0, sweepA: 0, blue: 0.4, red: 1.0, fondoAzul: 0.2, fondoRojo: 0.95, sacudida: 0.018, tilt: 0.2, bloom: 1.25 },
  t3:    { camZ: 8.8, camY: -0.7, orbita: -0.52, lookY: -0.3, offX: -0.22, offY: 0, speed: 0.04, glow: 0.45, warm: 0, burst: 0, vapor: 0, sweepA: 1, blue: 0.5, red: 0.2, fondoAzul: 0.35, fondoRojo: 0.12, sacudida: 0, tilt: 0.04, bloom: 1.1 },
  t4:    { camZ: 16.5, camY: 0.8, orbita: 0.12, lookY: 0.2, offX: -0.24, offY: 0, speed: 0.1, glow: 0.7, warm: 1, burst: 0, vapor: 1, sweepA: 0, blue: 0.1, red: 0.5, fondoAzul: 0.1, fondoRojo: 0.5, sacudida: 0, tilt: 0.12, bloom: 1 },
  fuera: { camZ: 23, camY: 0, orbita: 0.4, lookY: 0, offX: -0.3, offY: 0, speed: 0.12, glow: 0.4, warm: 0, burst: 0, vapor: 0, sweepA: 0, blue: 0.4, red: 0.3, fondoAzul: 0.3, fondoRojo: 0.25, sacudida: 0, tilt: 0.1, bloom: 0.7 },
};
let presetActual = '';
function ir(nombre, dur = 2.0) {
  if (!escena || nombre === presetActual) return;
  presetActual = nombre;
  const p = PRE[nombre];
  if (escena.frozen) { Object.assign(escena.S, p); escena.dibujar(0); return; }
  gsap.to(escena.S, { ...p, duration: dur, ease: 'expo.out', overwrite: 'auto' });
}

/* El barrido de la navaja: sube y baja por el tubo mientras dura el paso "Navaja" */
let barrido = null;
function navaja(on) {
  if (!escena || escena.frozen) return;
  if (barrido) { barrido.kill(); barrido = null; }
  if (!on) return;
  escena.S.sweep = -3;
  barrido = gsap.timeline({ repeat: -1, repeatDelay: 0.6, delay: 0.8 })
    .to(escena.S, { sweep: 3, duration: 1.3, ease: 'power2.inOut' })
    .to(escena.S, { sweep: -3, duration: 0.01 });
}

function encenderNeon() {
  if (!escena) return gsap.timeline();
  const S = escena.S;
  if (quieto) { S.ignite = 1; escena.dibujar(0); return gsap.timeline(); }
  return gsap.timeline()
    .to(S, { ignite: 0.7, duration: 0.05 }).to(S, { ignite: 0.08, duration: 0.07 })
    .to(S, { ignite: 0.9, duration: 0.05 }).to(S, { ignite: 0.2, duration: 0.11 })
    .to(S, { ignite: 1, duration: 0.06 }).to(S, { ignite: 0.45, duration: 0.07 })
    .to(S, { ignite: 1, duration: 0.7, ease: 'power2.out' });
}

async function cargarEscena() {
  const canvas = $('#gl');
  try {
    const t = D.createElement('canvas');
    if (!(t.getContext('webgl2') || t.getContext('webgl'))) throw new Error('sin WebGL');
    const { Escena } = await import('./scene.js');
    escena = new Escena(canvas, { reducido: quieto });
    Object.assign(escena.S, PRE.hero);
    escena.S.ignite = 0;
    if (!quieto) escena.S.camZ = 34; // arranca lejos: el dolly de entrada lo acerca
    presetActual = 'hero';
    gsap.ticker.add((_, dt) => {
      escena.vel = vel;
      escena.tick(dt / 1000);
      sonido.modular(clamp(Math.abs(vel) / 60));
    });
    addEventListener('pointermove', (e) => escena.mouse.set((e.clientX / innerWidth - 0.5) * 2, -(e.clientY / innerHeight - 0.5) * 2), { passive: true });
    if (location.search.includes('debug')) window.__cu = { escena, gsap, PRE };
    H.classList.add('gl');
    return true;
  } catch (err) {
    console.warn('[escena] sin 3D:', err.message);
    H.classList.add('no-gl');
    return false;
  }
}

/* ---------- Intro + entrada ---------- */
function entrarHero() {
  H.classList.remove('pre');
  const foto = $('.hero__foto'); if (foto) setTimeout(() => foto.classList.add('revelado'), 150);
  if (!escena) return;
  if (quieto) { escena.S.camZ = PRE.hero.camZ; encenderNeon(); return; }
  gsap.to(escena.S, { camZ: PRE.hero.camZ, duration: 3.2, ease: 'expo.out' });
  gsap.delayedCall(0.5, encenderNeon);
}

function construirIntro() {
  const el = D.createElement('div');
  el.className = 'intro';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Pantalla de entrada');
  el.innerHTML = `
    <div class="intro__caja">
      <svg class="intro__poste" viewBox="0 0 120 300" aria-hidden="true" focusable="false">
        <defs><clipPath id="intro-cap"><rect x="34" y="62" width="52" height="176" rx="26"/></clipPath></defs>
        <circle class="d" cx="60" cy="30" r="16"/>
        <path class="d" d="M46 50h28l4 12H42z"/>
        <rect class="d" x="34" y="62" width="52" height="176" rx="26"/>
        <g clip-path="url(#intro-cap)">
          <path class="d s r" d="M20 92L100 52"/><path class="d s b" d="M20 128L100 88"/><path class="d s r" d="M20 164L100 124"/>
          <path class="d s b" d="M20 200L100 160"/><path class="d s r" d="M20 236L100 196"/><path class="d s b" d="M20 272L100 232"/>
        </g>
        <path class="d" d="M42 238h36l4 12H38z"/>
        <path class="d" d="M50 250h20v34H50z"/>
      </svg>
      <p class="intro__marca">Corte Urbano<small>Barber Studio</small></p>
      <p class="intro__cuenta"><span id="intro-n">0</span>%</p>
      <button type="button" class="golpe intro__entrar" disabled>Entrar al estudio</button>
      <label class="intro__sonido"><input type="checkbox" id="intro-sonido"> Activar sonido ambiente</label>
    </div>`;
  D.body.appendChild(el);
  return el;
}

async function arrancar() {
  let visto = false;
  try { visto = sessionStorage.getItem('cu-intro') === '1'; } catch { /* sin storage */ }
  const escenaLista = cargarEscena();

  if (quieto) { await escenaLista; entrarHero(); montarScroll(); return; }
  if (visto) {
    await escenaLista; H.classList.remove('pre'); entrarHero(); lenis && lenis.start(); montarScroll(); return;
  }

  const intro = construirIntro();
  H.classList.add('trabado');
  const n = $('#intro-n', intro), btn = $('.intro__entrar', intro), chk = $('#intro-sonido', intro);
  const cuenta = { v: 0 };
  const tl = gsap.timeline();
  tl.from($$('.d', intro), { drawSVG: '0%', duration: 1.5, ease: 'power2.inOut', stagger: 0.07 }, 0.1)
    .from('.intro__marca', { opacity: 0, y: 14, duration: 0.9, ease: 'expo.out' }, 0.5)
    .to(cuenta, { v: 100, duration: 1.9, ease: 'power1.inOut', onUpdate: () => (n.textContent = String(Math.round(cuenta.v))) }, 0.1)
    .to($$('.s.r', intro), { stroke: '#EE6256', duration: 0.6 }, 1.5).to($$('.s.b', intro), { stroke: '#5C86F0', duration: 0.6 }, 1.5);

  await Promise.all([escenaLista, new Promise((r) => tl.eventCallback('onComplete', () => r()))]);
  btn.disabled = false; btn.focus({ preventScroll: true });
  gsap.fromTo(btn, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out' });
  gsap.to($('.intro__cuenta', intro), { opacity: 0, duration: 0.4 });

  let salio = false;
  const salir = () => {
    if (salio) return; salio = true;
    if (chk.checked) { sonido.encender(true); sonidoBtn && sonidoBtn.setAttribute('aria-pressed', 'true'); }
    try { sessionStorage.setItem('cu-intro', '1'); } catch { /* sin storage */ }
    gsap.timeline({ onComplete: () => { intro.remove(); H.classList.remove('trabado'); lenis && lenis.start(); montarScroll(); } })
      .to($('.intro__caja', intro), { opacity: 0, scale: 0.92, duration: 0.55, ease: 'power2.in' }, 0)
      .to(intro, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, 0.25)
      .add(entrarHero, 0.55);
  };
  btn.addEventListener('click', salir);
  D.addEventListener('keydown', function k(e) { if (e.key === 'Escape' || e.key === 'Enter') { D.removeEventListener('keydown', k); salir(); } });
  let auto = setTimeout(salir, 3400);                  // no frena a nadie: entra solo
  chk.addEventListener('change', () => { clearTimeout(auto); });  // si toca el sonido, espera el botón
}

/* ---------- Scroll: todo lo que depende de la posición ---------- */
let montado = false;
function montarScroll() {
  if (montado) return; montado = true;
  const vh = () => innerHeight;
  const barra = $('#barra'), hero = $('.hero');
  let ultimo = 0;

  // barra de avance, cabecera que se esconde, deriva de cámara en el hero
  const alScroll = () => {
    const y = scrollY, max = H.scrollHeight - vh();
    H.style.setProperty('--scroll', max > 0 ? (y / max).toFixed(4) : 0);
    if (barra) {
      barra.classList.toggle('solida', y > 40);
      const abierta = rutas && rutas.classList.contains('abierta');
      barra.classList.toggle('oculta', !abierta && y > vh() * 0.7 && y > ultimo + 4 && !quieto);
      if (y < ultimo - 4) barra.classList.remove('oculta');
    }
    ultimo = y;
    if (hero) hero.style.setProperty('--p', clamp(y / vh()).toFixed(3));
  };
  addEventListener('scroll', alScroll, { passive: true }); alScroll();

  // la escena se apaga cuando ya no se ve (ahorra GPU y batería)
  if (escena) {
    ScrollTrigger.create({
      trigger: '#oficio', start: 'top 85%',
      onEnter: () => { ir('fuera', 1.2); gsap.to('#gl', { opacity: 0, duration: 0.7, onComplete: () => { escena.visible = false; } }); },
      onLeaveBack: () => { escena.visible = true; gsap.to('#gl', { opacity: 1, duration: 0.7 }); ir('t4', 1.4); },
    });
  }

  // El corte en cuatro tiempos
  const tiempos = $('.tiempos');
  const pasosT = $$('.tiempo'), numT = $('#tiempo-actual');
  const hudFase = $('#hud-fase'), hudMin = $('#hud-min'), segs = $$('.hud__barra i');
  const FASES = [['Consulta', '05'], ['Máquina', '20'], ['Navaja', '10'], ['Toalla caliente', '10']];
  let idx = -1;
  function pasoT(i) {
    if (i === idx) return; idx = i;
    pasosT.forEach((el, j) => { el.classList.toggle('activo', j === i); el.classList.toggle('pasado', j < i); });
    if (numT) numT.textContent = '0' + (i + 1);
    segs.forEach((s, j) => { s.classList.toggle('on', j === i); s.classList.toggle('hecho', j < i); });
    if (hudFase) { hudFase.textContent = FASES[i][0]; hudMin.textContent = FASES[i][1] + ' min'; }
    ir('t' + (i + 1), i === 1 ? 1.3 : 2.1);
    navaja(i === 2);
    if (!quieto) sonido.clic();
  }
  if (tiempos) {
    if (quieto) {
      pasosT.forEach((el) => el.classList.add('activo'));
    } else {
      ScrollTrigger.create({
        trigger: tiempos, start: 'top 75%', end: 'top 74%',
        onEnter: () => ir('t1'), onLeaveBack: () => { ir('hero'); idx = -1; },
      });
      ScrollTrigger.create({
        trigger: tiempos, start: 'top top', end: 'bottom bottom',
        onUpdate: (self) => {
          tiempos.style.setProperty('--t', self.progress.toFixed(4));
          pasoT(Math.min(pasosT.length - 1, Math.floor(self.progress * pasosT.length)));
        },
        onEnter: () => pasoT(0),
      });
    }
  }

  // Titulares: línea por línea (sin máscara, para no recortar acentos ni comas)
  if (!quieto) {
    $$('main h2, .cierre h2').forEach((h) => {
      SplitText.create(h, {
        type: 'lines', autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, {
          yPercent: 45, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.1,
          scrollTrigger: { trigger: h, start: 'top 88%', once: true },
        }),
      });
    });

    // El oficio: fotos que se abren con un tajo y se desplazan a distinto ritmo
    $$('.oficio__foto').forEach((fig, i) => {
      const img = $('img', fig);
      gsap.fromTo(fig, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', ease: 'none',
        scrollTrigger: { trigger: fig, start: 'top 92%', end: 'top 45%', scrub: 0.6 } });
      gsap.fromTo(img, { yPercent: -8, scale: 1.25 }, { yPercent: 8, scale: 1.02, ease: 'none',
        scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
      if (i === 1) gsap.fromTo(fig, { y: 60 }, { y: -50, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: 0.8 } });
    });
    gsap.from('.oficio__cifra', { y: 40, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.12, scrollTrigger: { trigger: '.oficio__cifras', start: 'top 85%', once: true } });

    // El hero se apaga con el scroll
    gsap.to('.hero__texto', { opacity: 0, y: -70, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom 35%', scrub: true } });
  }

  // Marquesina: velocidad propia + la del scroll
  const filas = $$('.marquesina__fila');
  if (filas.length && !quieto) {
    const est = filas.map((f, i) => ({ f, x: 0, dir: i % 2 ? 1 : -1, w: 0 }));
    const medir = () => est.forEach((o) => { o.w = $('.marquesina__tira', o.f).scrollWidth / 2; });
    medir(); addEventListener('resize', medir);
    let sesgo = 0;
    gsap.ticker.add(() => {
      const v = clamp(vel, -90, 90);
      sesgo += (v * 0.12 - sesgo) * 0.1;
      est.forEach((o) => {
        o.x += o.dir * (0.55 + Math.abs(v) * 0.42);
        if (o.w) { if (o.x <= -o.w) o.x += o.w; if (o.x > 0) o.x -= o.w; }
        $('.marquesina__tira', o.f).style.transform = `translate3d(${o.x}px,0,0) skewX(${(-sesgo * o.dir).toFixed(2)}deg)`;
      });
    });
  }

  ScrollTrigger.refresh();
}

/* ---------- Entradas por scroll + conteo de precios ---------- */
(function revelados() {
  const piezas = $$('.entra, .ritual li');
  const contar = (b) => {
    const n = +b.getAttribute('data-n');
    if (!n || quieto) return;
    const o = { v: 0 };
    gsap.to(o, { v: n, duration: 1.3, ease: 'expo.out', onUpdate: () => (b.textContent = fmt(Math.round(o.v / 100) * 100)), onComplete: () => (b.textContent = fmt(n)) });
  };
  if (quieto || !('IntersectionObserver' in window)) { piezas.forEach((p) => p.classList.add('visible')); return; }
  const obs = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('visible');
    const b = $('b[data-n]', e.target); if (b) contar(b);
    obs.unobserve(e.target);
  }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  piezas.forEach((p) => obs.observe(p));
  // línea del ritual
  const ritual = $('.ritual');
  if (ritual) addEventListener('scroll', () => {
    const r = ritual.getBoundingClientRect();
    ritual.style.setProperty('--lin', clamp((innerHeight * 0.7 - r.top) / r.height).toFixed(3));
  }, { passive: true });
})();

/* ---------- Botón magnético, cursor, sonido ---------- */
if (fino && !quieto) {
  $$('.golpe').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${((e.clientX - (r.left + r.width / 2)) * 0.18).toFixed(1)}px,${((e.clientY - (r.top + r.height / 2)) * 0.28).toFixed(1)}px)`;
    });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
  const cv = $('#estela'), an = $('#anillo');
  if (cv && an) { H.classList.add('cursor-propio'); iniciarCursor(cv, an); }
}
const sonidoBtn = $('#sonido');
if (sonidoBtn) sonidoBtn.addEventListener('click', () => {
  const on = sonido.encender(!sonido.estaActivo());
  sonidoBtn.setAttribute('aria-pressed', String(on));
  sonidoBtn.setAttribute('aria-label', on ? 'Silenciar sonido ambiente' : 'Activar sonido ambiente');
});
D.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.golpe,.opcion,.chip')) sonido.clic(); });

/* ---------- Módulos de página ---------- */
iniciarTurnero();
iniciarCorte({ irA });
addEventListener('load', () => ScrollTrigger.refresh());
arrancar();
