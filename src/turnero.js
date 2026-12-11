/* Turnero por pasos: servicio → barbero → día y hora → datos → confirmar (WhatsApp + .ics).
   Con `preparar()` otros módulos (el configurador de corte) lo dejan listo con servicio y nota. */
import { gsap } from 'gsap';
import { DIAS, MES, SERV, BARBEROS, servPorId, barberoPorId, pad, hh, precio, listarDias, listarHoras, proximoDe } from './tiempo.js';

const D = document;
const WA = '5491122334455';
const PASOS = ['Servicio', 'Barbero', 'Fecha y hora', 'Tus datos', 'Confirmar'];
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const est = { paso: 0, serv: null, barbero: 'cualquiera', asig: null, sug: null, dia: null, hora: null, nombre: '', nota: '' };
let cuerpo, pasada;

function el(tag, attrs, kids) {
  const n = D.createElement(tag);
  if (attrs) for (const k in attrs) {
    if (k === 'text') n.textContent = attrs[k];
    else if (k === 'on') for (const ev in attrs.on) n.addEventListener(ev, attrs.on[ev]);
    else n.setAttribute(k, attrs[k]);
  }
  (kids || []).forEach((c) => { if (c) n.appendChild(typeof c === 'string' ? D.createTextNode(c) : c); });
  return n;
}

function cabecera() {
  return el('ol', { class: 'pasos', 'aria-label': 'Pasos de la reserva' }, PASOS.map((t, i) => {
    const li = el('li', { class: i < est.paso ? 'hecho' : i === est.paso ? 'actual' : '' }, [el('span', { text: t })]);
    if (i === est.paso) li.setAttribute('aria-current', 'step');
    li.insertBefore(D.createTextNode((i + 1) + ' '), li.firstChild);
    return li;
  }));
}
function opcion(grupo, id, valor, titulo, detalle, marcado, deshabilitado, onChange) {
  const inp = el('input', { type: 'radio', name: grupo, id, value: valor });
  if (marcado) inp.checked = true;
  if (deshabilitado) inp.disabled = true;
  inp.addEventListener('change', onChange);
  return el('div', { class: 'opcion' }, [inp, el('label', { for: id }, [titulo ? el('b', { text: titulo }) : null, el('span', { text: detalle })])]);
}
const volver = () => el('button', { type: 'button', class: 'golpe golpe--fantasma', text: 'Volver', on: { click: () => ir(est.paso - 1) } });

function paso0() {
  const fs = el('fieldset', { class: 'opciones' }, [el('legend', { class: 'sr-solo', text: 'Servicio' })]);
  if (!est.serv && SERV.length) est.serv = SERV[0].id;
  const sig = el('button', { type: 'button', class: 'golpe', text: 'Elegir barbero', on: { click: () => { if (est.serv) ir(1); } } });
  if (!est.serv) sig.disabled = true;
  SERV.forEach((s) => fs.appendChild(opcion('serv', 'serv-' + s.id, s.id, s.n, precio(s) + ' · ' + s.d, est.serv === s.id, false, () => {
    est.serv = s.id; est.dia = null; est.hora = null; est.asig = null; sig.disabled = false;
  })));
  return el('div', { class: 'paso' }, [
    el('h3', { text: 'Elegí el servicio', tabindex: '-1', id: 'paso-titulo' }),
    est.nota && est.nota.indexOf('Corte armado') === 0 ? el('p', { class: 'paso__ayuda paso__ayuda--vivo', text: '✓ Tu corte armado viaja con el turno: ' + est.nota.replace('Corte armado: ', '') }) : el('p', { class: 'paso__ayuda', text: 'Ves el precio y cuánto dura antes de elegir horario.' }),
    fs, el('div', { class: 'acciones' }, [sig]),
  ]);
}
const iniciales = (n) => n.split(' ').map((x) => x[0]).join('');
function avatar(b) {
  return el('span', { class: 'avatar', style: '--tono:' + (b ? b.tono : '#EFE9DC'), 'aria-hidden': 'true', text: b ? iniciales(b.n) : '+' });
}
function paso1() {
  const s = servPorId(est.serv);
  const fs = el('fieldset', { class: 'opciones opciones--barberos' }, [el('legend', { class: 'sr-solo', text: 'Barbero' })]);
  const sig = el('button', { type: 'button', class: 'golpe', text: 'Elegir fecha y hora', on: { click: () => ir(2) } });
  const cambiar = (id) => () => { est.barbero = id; est.dia = null; est.hora = null; est.asig = null; };
  const una = (id, b, detalle, prox) => {
    const inp = el('input', { type: 'radio', name: 'barbero', id: 'barb-' + id, value: id });
    if (est.barbero === id) inp.checked = true;
    inp.addEventListener('change', cambiar(id));
    const sugerido = est.sug === id;
    return el('div', { class: 'opcion opcion--barbero' }, [inp, el('label', { for: 'barb-' + id }, [
      avatar(b),
      el('span', { class: 'barbero__txt' }, [
        el('b', { text: b ? b.n : 'Sin preferencia' }),
        el('span', { text: detalle }),
        prox ? el('em', { text: 'Próximo turno: ' + prox.cuando + ' ' + prox.hora }) : el('em', { text: 'Sin lugar en estos días' }),
      ]),
      sugerido ? el('i', { class: 'barbero__marca', text: 'Recomendado para tu corte' }) : null,
    ])]);
  };
  fs.appendChild(una('cualquiera', null, 'El turno más próximo, con quien esté libre.', proximoDe('cualquiera', s)));
  BARBEROS.forEach((b) => fs.appendChild(una(b.id, b, b.rol, proximoDe(b.id, s))));
  return el('div', { class: 'paso' }, [
    el('h3', { text: 'Elegí con quién', tabindex: '-1', id: 'paso-titulo' }),
    el('p', { class: 'paso__ayuda', text: s.n + ' · ' + precio(s) + ' · ' + s.d + '. Si no tenés preferencia, te damos el primer lugar libre.' }),
    fs, el('div', { class: 'acciones' }, [volver(), sig]),
  ]);
}
function paso2() {
  const s = servPorId(est.serv), dias = listarDias(s, 8, est.barbero), bq = barberoPorId(est.barbero);
  const horasBox = el('div', { class: 'horas', role: 'radiogroup', 'aria-label': 'Horarios disponibles' });
  const sig = el('button', { type: 'button', class: 'golpe', text: 'Seguir', on: { click: () => { if (est.dia && est.hora != null) ir(3); } } });
  if (est.hora == null) sig.disabled = true;
  const pintarHoras = () => {
    horasBox.innerHTML = '';
    const d = dias.find((x) => x.iso === est.dia);
    if (!d) { horasBox.appendChild(el('p', { class: 'paso__ayuda', text: 'Elegí un día para ver los horarios.' })); return; }
    listarHoras(d, s, est.barbero).forEach((h) => horasBox.appendChild(opcion('hora', 'hora-' + h.min, String(h.min), '', hh(h.min), est.hora === h.min, h.ocupado, () => { est.hora = h.min; est.asig = est.barbero === 'cualquiera' ? h.barbero : est.barbero; sig.disabled = false; })));
    if (!quieto) gsap.from(horasBox.children, { opacity: 0, y: 10, duration: .45, stagger: .02, ease: 'power3.out' });
  };
  const diasBox = el('div', { class: 'dias' });
  dias.forEach((d) => diasBox.appendChild(opcion('dia', 'dia-' + d.iso, d.iso, DIAS[d.dow].slice(0, 3), d.d + ' ' + MES[d.m - 1], est.dia === d.iso, false, () => {
    est.dia = d.iso; est.hora = null; sig.disabled = true; pintarHoras();
  })));
  pintarHoras();
  return el('div', { class: 'paso' }, [
    el('h3', { text: 'Día y horario', tabindex: '-1', id: 'paso-titulo' }),
    el('p', { class: 'paso__ayuda', text: s.n + ' · ' + precio(s) + ' · ' + s.d + ' · ' + (bq ? 'con ' + bq.corto : 'sin preferencia de barbero') }),
    el('fieldset', null, [el('legend', { class: 'paso__ayuda', text: 'Día' }), diasBox]),
    el('fieldset', null, [el('legend', { class: 'paso__ayuda', text: 'Horario' }), horasBox]),
    el('div', { class: 'acciones' }, [volver(), sig]),
    el('p', { class: 'nota', text: 'Disponibilidad de ejemplo: en tu web real se conecta con tu agenda.' }),
  ]);
}
function paso3() {
  const inN = el('input', { type: 'text', id: 'f-nombre', name: 'nombre', autocomplete: 'name', required: '', 'aria-describedby': 'f-nombre-err', value: est.nombre });
  const err = el('p', { class: 'error', id: 'f-nombre-err', role: 'alert' });
  const inT = el('textarea', { id: 'f-nota', name: 'nota', rows: '3', maxlength: '240' });
  inT.value = est.nota;
  if (est.serv === 'color') inT.setAttribute('placeholder', 'Largo actual y color de partida, si lo sabés');
  const form = el('form', { novalidate: '', on: { submit: (e) => {
    e.preventDefault();
    const v = inN.value.replace(/\s+/g, ' ').trim();
    if (v.length < 2) { inN.setAttribute('aria-invalid', 'true'); err.textContent = 'Escribí tu nombre para que sepamos a quién esperar.'; inN.focus(); return; }
    est.nombre = v; est.nota = inT.value.trim(); ir(4);
  } } }, [
    el('div', { class: 'campo' }, [el('label', { for: 'f-nombre', text: 'Tu nombre' }), inN, err]),
    el('div', { class: 'campo' }, [el('label', { for: 'f-nota', text: 'Algo que debamos saber (opcional)' }), inT]),
    el('div', { class: 'acciones' }, [volver(), el('button', { type: 'submit', class: 'golpe', text: 'Revisar y confirmar' })]),
  ]);
  inN.addEventListener('input', () => { inN.removeAttribute('aria-invalid'); err.textContent = ''; });
  return el('div', { class: 'paso' }, [el('h3', { text: 'Tus datos', tabindex: '-1', id: 'paso-titulo' }), el('p', { class: 'paso__ayuda', text: 'Sólo lo necesario para el turno. No guardamos nada en esta demo.' }), form]);
}
function fechaLarga() {
  const p = est.dia.split('-'), f = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  return DIAS[f.getUTCDay()] + ' ' + (+p[2]) + ' de ' + MES[+p[1] - 1];
}
const asignado = () => barberoPorId(est.asig);
const quien = () => { const b = asignado(); return b ? b.n + (est.barbero === 'cualquiera' ? ' (sin preferencia)' : '') : 'Sin preferencia'; };
const mensajeWA = () => 'Hola, soy ' + est.nombre + '. Quiero reservar ' + servPorId(est.serv).n + (asignado() ? ' con ' + asignado().corto : '') + ' el ' + fechaLarga() + ' a las ' + hh(est.hora) + '.' + (est.nota ? ' ' + est.nota : '');
function bajarICS() {
  const s = servPorId(est.serv), p = est.dia.split('-').map(Number);
  const z = (min) => { const f = new Date(Date.UTC(p[0], p[1] - 1, p[2], 0, min + 180)); // Buenos Aires = UTC-3
    return f.getUTCFullYear() + pad(f.getUTCMonth() + 1) + pad(f.getUTCDate()) + 'T' + pad(f.getUTCHours()) + pad(f.getUTCMinutes()) + '00Z'; };
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Corte Urbano//Demo//ES', 'BEGIN:VEVENT',
    'UID:' + est.dia + '-' + est.hora + '@corteurbano.demo', 'DTSTAMP:' + z(0).slice(0, 8) + 'T000000Z',
    'DTSTART:' + z(est.hora), 'DTEND:' + z(est.hora + s.m), 'SUMMARY:' + s.n + (asignado() ? ' con ' + asignado().corto : '') + ' en Corte Urbano',
    'LOCATION:Costa Rica 4500\\, Palermo Soho\\, CABA', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = el('a', { href: url, download: 'turno-corte-urbano.ics' });
  D.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function paso4() {
  const s = servPorId(est.serv);
  const dl = el('dl', { class: 'resumen' }, [
    ['Servicio', s.n], ['Barbero', quien()], ['Cuándo', fechaLarga() + ', ' + hh(est.hora)], ['Duración', s.d], ['Precio', precio(s)], ['A nombre de', est.nombre],
  ].concat(est.nota ? [['Nota', est.nota]] : []).map(([t, v]) => el('div', null, [el('dt', { text: t }), el('dd', { text: v })])));
  const wa = el('a', { class: 'golpe', href: 'https://wa.me/' + WA + '?text=' + encodeURIComponent(mensajeWA()), target: '_blank', rel: 'noopener', text: 'Confirmar por WhatsApp' });
  const ics = el('button', { type: 'button', class: 'golpe golpe--fantasma', text: 'Agregar al calendario', on: { click: bajarICS } });
  return el('div', { class: 'paso' }, [
    el('h3', { text: 'Último paso', tabindex: '-1', id: 'paso-titulo' }),
    el('p', { class: 'paso__ayuda', text: 'Revisá y mandá el turno. El negocio lo confirma por WhatsApp.' }),
    dl, el('div', { class: 'acciones' }, [volver(), wa, ics]),
    el('p', { class: 'nota', text: s.id === 'color' ? 'Los trabajos de color llevan seña al agendar y se cotizan en la consulta.' : 'Demo: el turno no queda registrado hasta que lo confirme el negocio.' }),
  ]);
}
function render() {
  cuerpo.innerHTML = '';
  cuerpo.appendChild(cabecera());
  cuerpo.appendChild([paso0, paso1, paso2, paso3, paso4][est.paso]());
}
function enfocar() { const t = cuerpo.querySelector('#paso-titulo'); if (t) t.focus({ preventScroll: true }); }
function ir(n, sinFoco) {
  n = Math.max(0, Math.min(4, n));
  if (n > 0 && !est.serv) n = 0;
  const cambio = () => { est.paso = n; render(); if (!sinFoco) enfocar(); };
  if (quieto) { cambio(); return; }
  pasada.classList.remove('corre'); void pasada.offsetWidth; pasada.classList.add('corre');
  setTimeout(cambio, 240);
}

/** Deja el turnero en el paso de barbero con servicio (y nota) ya elegidos; `sugerido` marca un barbero recomendado. */
export function preparar(servId, nota, sugerido) {
  if (!servPorId(servId)) return;
  if (est.serv !== servId) { est.serv = servId; est.dia = null; est.hora = null; est.asig = null; }
  if (nota != null) est.nota = nota;
  est.sug = sugerido || null;
  est.paso = 1; render();
}
/** Desde la sección del equipo: deja elegido al barbero; si ya hay servicio, sigue con la fecha. */
export function elegirBarbero(id) {
  if (!barberoPorId(id)) return;
  est.barbero = id; est.dia = null; est.hora = null; est.asig = null;
  est.paso = est.serv ? 2 : 0; render();
}

export function iniciarTurnero() {
  const app = D.getElementById('turnero-app');
  if (!app) return;
  const cont = el('div', { class: 'turnero__ui' });
  pasada = el('div', { class: 'pasada', 'aria-hidden': 'true' });
  cuerpo = el('div', { class: 'turnero__cuerpo' });
  cont.appendChild(cuerpo); cont.appendChild(pasada);
  app.innerHTML = ''; app.appendChild(cont);
  render();
  // Los botones del equipo dejan elegido al barbero
  D.querySelectorAll('[data-barbero]').forEach((a) => a.addEventListener('click', () => elegirBarbero(a.getAttribute('data-barbero'))));
  // Los "Reservar este" de la pizarra llegan con el servicio ya elegido
  D.querySelectorAll('[data-servicio]').forEach((a) => a.addEventListener('click', () => preparar(a.getAttribute('data-servicio'))));
}
