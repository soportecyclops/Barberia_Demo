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

/* Disponibilidad de ejemplo, estable entre visitas (en la web real viene de la agenda). */
export function ocupado(iso, min) {
  let h = 7; const c = iso + min;
  for (let i = 0; i < c.length; i++) h = (h * 31 + c.charCodeAt(i)) >>> 0;
  return h % 4 === 0;
}
export function listarHoras(d, s) {
  const a = ahoraBA(), hoy = d.y === a.y && d.m === a.m && d.d === a.d, out = [];
  for (let t = ABRE; t + s.m <= CIERRA; t += 30) {
    if (hoy && t < a.h * 60 + a.mi + 60) continue;
    out.push({ min: t, ocupado: ocupado(d.iso, t) });
  }
  return out;
}
export function listarDias(s, cuantos = 8) {
  const a = ahoraBA(), out = []; let k = 0;
  while (out.length < cuantos && k < 30) {
    const f = new Date(Date.UTC(a.y, a.m - 1, a.d + k));
    const d = { y: f.getUTCFullYear(), m: f.getUTCMonth() + 1, d: f.getUTCDate(), dow: f.getUTCDay() };
    d.iso = d.y + '-' + pad(d.m) + '-' + pad(d.d);
    if (abierto(d.dow) && listarHoras(d, s).length) out.push(d);
    k++;
  }
  return out;
}

/* Primer horario libre y cuántos quedan hoy, para el hero. */
export function proximoLibre(s = SERV[0]) {
  const a = ahoraBA();
  const dias = listarDias(s, 3);
  for (const d of dias) {
    const libres = listarHoras(d, s).filter((h) => !h.ocupado);
    if (!libres.length) continue;
    const hoy = d.y === a.y && d.m === a.m && d.d === a.d;
    const cuando = hoy ? 'hoy' : (d.dow === new Date(Date.UTC(a.y, a.m - 1, a.d + 1)).getUTCDay() ? 'mañana' : DIAS[d.dow]);
    return { cuando, hora: hh(libres[0].min), libresHoy: hoy ? libres.length : 0 };
  }
  return null;
}

export function estadoLocal() {
  const a = ahoraBA(), dia = dow(a.y, a.m, a.d), min = a.h * 60 + a.mi;
  if (abierto(dia) && min >= ABRE && min < CIERRA) return { on: true, txt: 'Abierto ahora · cerramos a las ' + hh(CIERRA) };
  if (abierto(dia) && min < ABRE) return { on: false, txt: 'Cerrado · abrimos hoy a las ' + hh(ABRE) };
  let k = 1; while (!abierto((dia + k) % 7)) k++;
  return { on: false, txt: 'Cerrado · abrimos ' + (k === 1 ? 'mañana' : DIAS[(dia + k) % 7]) + ' a las ' + hh(ABRE) };
}
