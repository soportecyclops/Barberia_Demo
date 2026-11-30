/* Hora de Buenos Aires, horarios del local y disponibilidad de ejemplo.
   Lo usan el hero ("próximo turno libre"), el estado abierto/cerrado y el turnero. */
export const TZ = 'America/Argentina/Buenos_Aires';
export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const ABRE = 660, CIERRA = 1260; // 11:00 a 21:00, martes a sábado

export const SERV = [
  { id: 'corte-fade', n: 'Corte & Fade', p: 14000, m: 45, d: '45 min' },
  { id: 'barba', n: 'Barba Premium', p: 11000, m: 30, d: '30 min' },
  { id: 'corte-barba', n: 'Corte + Barba', p: 22000, m: 75, d: '1 h 15' },
  { id: 'color', n: 'Platinados & Color', p: null, m: 180, d: '2 a 4 h' },
];
export const servPorId = (id) => SERV.find((s) => s.id === id) || null;

export const pad = (n) => ('0' + n).slice(-2);
export const hh = (min) => pad(Math.floor(min / 60)) + ':' + pad(min % 60);
export const fmt = (n) => '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const precio = (s) => (s.p ? fmt(s.p) : 'a cotizar');

export function ahoraBA() {
  const o = {};
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date()).forEach((x) => { o[x.type] = x.value; });
    return { y: +o.year, m: +o.month, d: +o.day, h: (+o.hour) % 24, mi: +o.minute };
  } catch {
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate(), h: n.getHours(), mi: n.getMinutes() };
  }
}
export const dow = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
export const abierto = (dia) => dia >= 2 && dia <= 6;

/* Equipo de ejemplo. `libres` = días de la semana (0 dom … 6 sáb) en que NO trabaja; `desde` = minuto en que arranca. */
export const BARBEROS = [
  { id: 'nico',  n: 'Nico Ferrer',  corto: 'Nico',  rol: 'Degradados y fades', esp: 'Skin, burst y drop fade. Líneas limpias, cero escalones.', libres: [2], desde: 660, tono: '#E04B3F' },
  { id: 'lucas', n: 'Lucas Ibarra', corto: 'Lucas', rol: 'Navaja y barba',     esp: 'Perfilados, afeitado clásico y barbas largas con toalla caliente.', libres: [3], desde: 660, tono: '#3F7BE0' },
  { id: 'mati',  n: 'Mati Quiroga', corto: 'Mati',  rol: 'Pelo largo, rizos y color', esp: 'Cortes con tijera, rizos, mullet y platinados.', libres: [6], desde: 840, tono: '#D9A441' },
];
export const barberoPorId = (id) => BARBEROS.find((b) => b.id === id) || null;
export const trabaja = (b, dia) => !b.libres.includes(dia);

/* Disponibilidad de ejemplo, estable entre visitas (en la web real viene de la agenda). */
export function ocupado(iso, min, quien = '') {
  let h = 7; const c = iso + min + quien;
  for (let i = 0; i < c.length; i++) h = (h * 31 + c.charCodeAt(i)) >>> 0;
  return h % 4 === 0;
}
const libreEn = (b, d, t) => trabaja(b, d.dow) && t >= b.desde && !ocupado(d.iso, t, b.id);
/** Horarios del día. Con un barbero concreto, los suyos; con "cualquiera", el que primero tenga lugar (queda en `barbero`). */
export function listarHoras(d, s, quien = 'cualquiera') {
  const a = ahoraBA(), hoy = d.y === a.y && d.m === a.m && d.d === a.d, out = [];
  const equipo = quien === 'cualquiera' ? BARBEROS : [barberoPorId(quien)];
  for (let t = ABRE; t + s.m <= CIERRA; t += 30) {
    if (hoy && t < a.h * 60 + a.mi + 60) continue;
    if (!equipo.some((b) => trabaja(b, d.dow) && t >= b.desde)) continue;
    const libre = equipo.find((b) => libreEn(b, d, t));
    out.push({ min: t, ocupado: !libre, barbero: libre ? libre.id : null });
  }
  return out;
}
export function listarDias(s, cuantos = 8, quien = 'cualquiera') {
  const a = ahoraBA(), out = []; let k = 0;
  while (out.length < cuantos && k < 40) {
    const f = new Date(Date.UTC(a.y, a.m - 1, a.d + k));
    const d = { y: f.getUTCFullYear(), m: f.getUTCMonth() + 1, d: f.getUTCDate(), dow: f.getUTCDay() };
    d.iso = d.y + '-' + pad(d.m) + '-' + pad(d.d);
    if (abierto(d.dow) && listarHoras(d, s, quien).some((h) => !h.ocupado)) out.push(d);
    k++;
  }
  return out;
}
/** Próximo turno libre de un barbero (o del equipo): { cuando, hora, dia, min } */
export function proximoDe(quien = 'cualquiera', s = SERV[0]) {
  const a = ahoraBA();
  for (const d of listarDias(s, 6, quien)) {
    const libre = listarHoras(d, s, quien).find((h) => !h.ocupado);
    if (!libre) continue;
    const hoy = d.y === a.y && d.m === a.m && d.d === a.d;
    const cuando = hoy ? 'hoy' : (d.dow === new Date(Date.UTC(a.y, a.m - 1, a.d + 1)).getUTCDay() ? 'mañana' : DIAS[d.dow]);
    return { cuando, hora: hh(libre.min), min: libre.min, barbero: libre.barbero, hoy };
  }
  return null;
}

/* Primer horario libre y cuántos quedan hoy, para el hero. */
export function proximoLibre(s = SERV[0]) {
  const a = ahoraBA(), p = proximoDe('cualquiera', s);
  if (!p) return null;
  let libresHoy = 0;
  if (p.hoy) { const d = listarDias(s, 1)[0]; libresHoy = d ? listarHoras(d, s).filter((h) => !h.ocupado).length : 0; }
  return { cuando: p.cuando, hora: p.hora, libresHoy };
}

export function estadoLocal() {
  const a = ahoraBA(), dia = dow(a.y, a.m, a.d), min = a.h * 60 + a.mi;
  if (abierto(dia) && min >= ABRE && min < CIERRA) return { on: true, txt: 'Abierto ahora · cerramos a las ' + hh(CIERRA) };
  if (abierto(dia) && min < ABRE) return { on: false, txt: 'Cerrado · abrimos hoy a las ' + hh(ABRE) };
  let k = 1; while (!abierto((dia + k) % 7)) k++;
  return { on: false, txt: 'Cerrado · abrimos ' + (k === 1 ? 'mañana' : DIAS[(dia + k) % 7]) + ' a las ' + hh(ABRE) };
}
