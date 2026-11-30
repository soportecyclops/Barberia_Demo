/* "Armá tu corte": perfil dibujado en SVG que cambia al elegir degradado, largo y barba.
   - El largo y la barba se transforman con MorphSVG (GSAP).
   - El degradado mueve el gradiente que apaga el pelo hacia la piel.
   - Al final, el corte armado viaja al turnero como servicio + nota. */
import { gsap } from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
import { servPorId, precio } from './tiempo.js';
import { preparar } from './turnero.js';

gsap.registerPlugin(MorphSVGPlugin);

const FADES = {
  skin:  { n: 'Skin fade',  a: 0.03, b: 0.17, y: 212, peine: '0 a 2', txt: 'Rapado a piel desde arriba de la oreja. El más marcado y el que más mantenimiento pide.' },
  alto:  { n: 'Fade alto',  a: 0.17, b: 0.37, y: 238, peine: '1 a 3', txt: 'Arranca a la altura de la sien. Prolijo, con contraste fuerte arriba.' },
  medio: { n: 'Fade medio', a: 0.33, b: 0.58, y: 270, peine: '1 a 4', txt: 'Arranca sobre la oreja. El más pedido: le queda bien a casi todos.' },
  bajo:  { n: 'Fade bajo',  a: 0.53, b: 0.78, y: 318, peine: '2 a 4', txt: 'Sólo afina la nuca y las patillas. Discreto, ideal para el día a día.' },
  taper: { n: 'Taper',      a: 0.60, b: 0.74, y: 340, peine: '2 a 3', txt: 'Bajada clásica y progresiva en patillas y nuca, sin llegar a la piel.' },
};
const LARGOS = {
  ras:    { n: 'Al ras',  op: 0.55, txt: 'Menos de 3 mm. Sin peinar, sin producto.',
    d: 'M92 236C91 152 146 91 226 89C292 88 325 132 330 178C314 156 296 144 268 143C238 143 212 160 202 204C170 200 142 218 132 252C120 262 100 254 92 236Z' },
  corto:  { n: 'Corto',   op: 1, txt: 'Hasta 2 cm arriba. Se peina con un poco de pasta.',
    d: 'M90 236C88 148 144 84 226 82C298 80 332 128 336 178C318 152 296 138 268 137C236 137 208 156 198 202C168 198 140 216 130 252C118 264 100 254 90 236Z' },
  medio:  { n: 'Medio',   op: 1, txt: 'Hasta 5 cm arriba, con flequillo suelto o hacia atrás.',
    d: 'M84 238C74 130 140 62 228 58C312 56 352 118 352 180C330 150 300 130 266 130C234 130 208 152 198 202C166 196 138 216 128 252C116 266 98 256 84 238Z' },
  largo:  { n: 'Largo',   op: 1, txt: 'Más de 8 cm arriba: volumen y movimiento. Se corta para que caiga bien.',
    d: 'M76 252C52 118 138 36 238 32C340 30 378 112 370 192C344 148 306 122 266 124C232 126 206 150 196 202C164 194 134 216 124 254C110 270 90 268 76 252Z' },
  mullet: { n: 'Mullet',  op: 1, txt: 'Corto arriba y a los costados, largo en la nuca. Con carácter.',
    d: 'M88 238C84 150 142 82 226 80C298 78 334 128 338 178C320 150 296 136 268 136C236 136 208 156 198 202C168 198 140 216 130 252C118 264 98 254 88 238Z' },
};
const BARBAS = {
  ninguna: { n: 'Sin barba', op: 0, txt: 'Cara limpia.',
    d: 'M340 256C330 262 318 264 304 266C308 274 312 278 314 286C316 296 318 306 324 316C334 312 340 300 338 288C336 278 342 270 340 256Z' },
  candado: { n: 'Candado', op: 1, txt: 'Bigote y mentón, bien definidos.',
    d: 'M340 256C330 262 318 264 304 266C308 274 312 278 314 286C316 296 318 306 324 316C334 312 340 300 338 288C336 278 342 270 340 256Z' },
  corta:   { n: 'Barba corta', op: 0.62, txt: 'Recortada a un nivel parejo, con contorno a navaja.',
    d: 'M340 258C330 264 316 268 298 268C270 270 244 290 232 330C226 352 238 372 252 376C270 364 284 358 302 344C318 330 322 316 328 303C336 296 340 284 337 274C343 268 343 262 340 258Z' },
  llena:   { n: 'Barba llena', op: 1, txt: 'Con volumen y largo; se perfila el cuello y las mejillas.',
    d: 'M342 256C330 262 312 264 292 264C258 262 224 272 204 296C198 326 212 360 246 382C278 388 308 372 324 346C338 324 346 298 340 280C348 270 346 262 342 256Z' },
};

const SVG = `
<svg class="perfil" viewBox="0 0 440 520" role="img" aria-labelledby="perfil-t perfil-d" focusable="false">
  <title id="perfil-t">Vista previa del corte</title>
  <desc id="perfil-d">Perfil de una cabeza con el degradado, el largo y la barba elegidos.</desc>
  <defs>
    <linearGradient id="g-fade" gradientUnits="userSpaceOnUse" x1="0" y1="190" x2="0" y2="392">
      <stop id="fs0" offset="0" stop-color="#10141d"/>
      <stop id="fs1" offset=".33" stop-color="#10141d"/>
      <stop id="fs2" offset=".58" stop-color="#10141d" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="g-piel" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#b57d5e"/><stop offset=".6" stop-color="#d7a483"/><stop offset="1" stop-color="#e2b494"/>
    </linearGradient>
    <clipPath id="cp-cabeza"><path id="silueta" d="M148 520L156 410C158 392 150 376 138 356C104 330 88 284 90 232C92 150 146 92 226 90C292 88 324 132 330 178C332 192 338 204 350 222C356 232 352 238 342 241C337 243 337 250 341 256C346 264 340 270 337 274C341 284 337 296 328 303C324 316 318 330 302 344C282 360 264 366 252 376L258 520Z"/></clipPath>
  </defs>

  <!-- regla de degradado -->
  <g class="regla-f" aria-hidden="true">
    <line x1="34" y1="190" x2="34" y2="392"/>
    ${Object.entries(FADES).map(([k, f]) => `<g data-k="${k}"><line x1="28" x2="40" y1="${f.y}" y2="${f.y}"/><text x="52" y="${f.y + 4}">${f.n.replace(' fade', '').replace('Fade ', '').toUpperCase()}</text></g>`).join('')}
    <line id="mira" class="mira" x1="34" x2="196" y1="270" y2="270"/>
  </g>

  <g class="cuerpo">
    <path class="piel" d="M148 520L156 410C158 392 150 376 138 356C104 330 88 284 90 232C92 150 146 92 226 90C292 88 324 132 330 178C332 192 338 204 350 222C356 232 352 238 342 241C337 243 337 250 341 256C346 264 340 270 337 274C341 284 337 296 328 303C324 316 318 330 302 344C282 360 264 366 252 376L258 520Z" fill="url(#g-piel)"/>
    <path id="nuca" class="pelo" d="M92 300C74 342 78 396 110 424C130 434 148 424 152 402L142 352Z" opacity="0"/>
    <path id="lado" class="pelo" fill="url(#g-fade)" stroke="none" d="M90 232C88 288 106 332 138 356C152 366 158 380 158 392L176 392C182 340 186 312 190 286C193 262 192 226 200 204C164 200 136 214 126 250Z"/>
    <path id="barba" class="pelo" d="${BARBAS.candado.d}"/>
    <path id="arriba" class="pelo" d="${LARGOS.corto.d}"/>
    <ellipse cx="197" cy="246" rx="14" ry="25" class="oreja"/>
    <path class="rasgo" d="M296 177C308 170 320 171 328 176"/>
    <path class="rasgo ojo" d="M303 192C310 196 318 196 324 191"/>
    <path class="rasgo" d="M338 277C331 281 323 282 316 279"/>
  </g>
</svg>`;

export function iniciarCorte({ irA } = {}) {
  const raiz = document.getElementById('armar');
  if (!raiz) return;
  const escena = raiz.querySelector('.corte__escena');
  escena.insertAdjacentHTML('afterbegin', SVG);
  const $ = (s) => raiz.querySelector(s);
  const arriba = $('#arriba'), barba = $('#barba'), nuca = $('#nuca');
  const s1 = $('#fs1'), s2 = $('#fs2'), mira = $('#mira'), cuerpo = $('.cuerpo');
  const lectura = $('#corte-lectura'), precioEl = $('#corte-precio'), reservar = $('#corte-reservar');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dur = quieto ? 0 : 0.95;
  const sel = { fade: 'medio', largo: 'corto', barba: 'ninguna' };

  function pintar(inicial) {
    const f = FADES[sel.fade], l = LARGOS[sel.largo], b = BARBAS[sel.barba];
    const d = inicial ? 0 : dur;
    gsap.to(s1, { attr: { offset: f.a }, duration: d, ease: 'power3.inOut', overwrite: true });
    gsap.to(s2, { attr: { offset: f.b }, duration: d, ease: 'power3.inOut', overwrite: true });
    gsap.to(mira, { attr: { y1: f.y, y2: f.y }, duration: d, ease: 'power3.inOut', overwrite: true });
    raiz.querySelectorAll('.regla-f g[data-k]').forEach((g) => g.classList.toggle('on', g.dataset.k === sel.fade));
    gsap.to(arriba, { morphSVG: { shape: l.d, shapeIndex: 'auto' }, opacity: l.op, duration: d, ease: 'power3.inOut', overwrite: 'auto' });
    gsap.to(nuca, { opacity: sel.largo === 'mullet' ? 1 : 0, duration: d * 0.8, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(barba, { morphSVG: { shape: b.d, shapeIndex: 'auto' }, opacity: b.op, duration: d, ease: 'power3.inOut', overwrite: 'auto' });
    if (!inicial && !quieto) gsap.fromTo(cuerpo, { y: 5 }, { y: 0, duration: 0.7, ease: 'elastic.out(1,.55)', overwrite: 'auto' });

    const servId = sel.barba !== 'ninguna' ? 'corte-barba' : 'corte-fade';
    const s = servPorId(servId);
    lectura.innerHTML =
      '<li><b>' + f.n + '</b><span>' + f.txt + ' <em>Peine ' + f.peine + '.</em></span></li>' +
      '<li><b>' + l.n + '</b><span>' + l.txt + '</span></li>' +
      '<li><b>' + b.n + '</b><span>' + b.txt + '</span></li>';
    precioEl.textContent = s.n + ' · ' + precio(s) + ' · ' + s.d;
    reservar.dataset.servicio = servId;
    reservar.dataset.nota = 'Corte armado: ' + f.n + ' · pelo ' + l.n.toLowerCase() + ' · ' + b.n.toLowerCase();
  }

  raiz.querySelectorAll('input[type=radio]').forEach((inp) => inp.addEventListener('change', () => {
    sel[inp.name] = inp.value; pintar(false);
  }));
  reservar.addEventListener('click', () => {
    preparar(reservar.dataset.servicio, reservar.dataset.nota);
    if (irA) irA('#turnero');
  });

  // Estado inicial sin animar
  gsap.set(arriba, { morphSVG: { shape: LARGOS.corto.d } });
  gsap.set(barba, { morphSVG: { shape: BARBAS.ninguna.d }, opacity: 0 });
  pintar(true);

  // Respiración muy leve cuando nadie toca nada
  if (!quieto) gsap.to('.perfil .cuerpo', { rotation: 0.6, svgOrigin: '200 400', duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
}
