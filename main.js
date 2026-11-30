/* Corte Urbano — sin JS la página se ve y se usa entera.
   Con JS: intro, revelado del hero, recorrido fijado al scroll, estado
   "abierto ahora", conteo de precios y turnero por pasos. Sin librerías. */
(function () {
  'use strict';

  var D = document, H = D.documentElement;
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fino = matchMedia('(pointer: fine)').matches;
  function $(s, c) { return (c || D).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || D).querySelectorAll(s)); }

  /* ---------- Menú móvil ---------- */
  var boton = $('#hamburguesa'), rutas = $('#rutas');
  function cerrarMenu() {
    if (!rutas) return;
    rutas.classList.remove('abierta');
    if (boton) { boton.setAttribute('aria-expanded', 'false'); boton.setAttribute('aria-label', 'Abrir menú'); }
    H.classList.remove('trabado');
  }
  if (boton && rutas) {
    boton.addEventListener('click', function () {
      var abierta = rutas.classList.toggle('abierta');
      boton.setAttribute('aria-expanded', String(abierta));
      boton.setAttribute('aria-label', abierta ? 'Cerrar menú' : 'Abrir menú');
      H.classList.toggle('trabado', abierta);
    });
    rutas.addEventListener('click', function (e) { if (e.target.tagName === 'A') cerrarMenu(); });
    D.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && rutas.classList.contains('abierta')) { cerrarMenu(); boton.focus(); }
    });
    addEventListener('resize', function () { if (innerWidth > 820) cerrarMenu(); });
  }

  /* ---------- Entrada: intro corta (una vez por sesión) + revelado ---------- */
  var foto = $('.hero__foto');
  function entrar() {
    H.classList.remove('pre');
    if (foto) setTimeout(function () { foto.classList.add('revelado'); }, 150);
  }
  function intro() {
    var visto = false;
    try { visto = sessionStorage.getItem('cu-intro') === '1'; } catch (e) {}
    if (quieto) { entrar(); return; }
    if (visto) { requestAnimationFrame(function () { requestAnimationFrame(entrar); }); return; }

    var el = D.createElement('div');
    el.className = 'intro';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="intro__caja"><p class="intro__marca">Corte Urbano<small>Barber Studio</small></p>' +
      '<div class="intro__poste"><i></i></div><p class="intro__cuenta"><span>0</span>%</p></div>';
    D.body.appendChild(el);
    H.classList.add('trabado');
    var num = $('.intro__cuenta span', el), barra = $('.intro__poste i', el);
    var t0 = performance.now(), dur = 1500, fin = false;

    function salir() {
      if (fin) return;
      fin = true;
      el.classList.add('sale');
      try { sessionStorage.setItem('cu-intro', '1'); } catch (e) {}
      setTimeout(entrar, 380);
      setTimeout(function () { el.remove(); H.classList.remove('trabado'); }, 1100);
    }
    function paso(t) {
      if (fin) return;
      var k = Math.min(1, (t - t0) / dur);
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      num.textContent = Math.round(e * 100);
      barra.style.transform = 'scaleX(' + e + ')';
      if (k < 1) requestAnimationFrame(paso); else salir();
    }
    el.addEventListener('click', salir);
    D.addEventListener('keydown', function k(e) {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { salir(); D.removeEventListener('keydown', k); }
    });
    setTimeout(salir, 3500); // por si la pestaña estaba en segundo plano
    requestAnimationFrame(paso);
  }
  intro();

  /* ---------- Estado "abierto ahora" (hora de Buenos Aires) ---------- */
  var TZ = 'America/Argentina/Buenos_Aires';
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var ABRE = 660, CIERRA = 1260; // 11:00 a 21:00, martes a sábado
  function ahoraBA() {
    var o = {};
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
        .formatToParts(new Date()).forEach(function (x) { o[x.type] = x.value; });
      return { y: +o.year, m: +o.month, d: +o.day, h: (+o.hour) % 24, mi: +o.minute };
    } catch (e) {
      var n = new Date(); return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate(), h: n.getHours(), mi: n.getMinutes() };
    }
  }
  function dow(y, m, d) { return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
  function abierto(dia) { return dia >= 2 && dia <= 6; }
  function hh(min) { return ('0' + Math.floor(min / 60)).slice(-2) + ':' + ('0' + (min % 60)).slice(-2); }

  var estado = $('#estado');
  function pintarEstado() {
    if (!estado) return;
    var a = ahoraBA(), dia = dow(a.y, a.m, a.d), min = a.h * 60 + a.mi, txt, on = false;
    if (abierto(dia) && min >= ABRE && min < CIERRA) { on = true; txt = 'Abierto ahora · cerramos a las ' + hh(CIERRA); }
    else if (abierto(dia) && min < ABRE) { txt = 'Cerrado · abrimos hoy a las ' + hh(ABRE); }
    else {
      var k = 1; while (!abierto((dia + k) % 7)) k++;
      var nom = k === 1 ? 'mañana' : DIAS[(dia + k) % 7];
      txt = 'Cerrado · abrimos ' + nom + ' a las ' + hh(ABRE);
    }
    estado.classList.toggle('abierto', on);
    $('span', estado).textContent = txt;
  }
  pintarEstado();
  setInterval(pintarEstado, 60000);

  /* ---------- Entradas por scroll + conteo de precios ---------- */
  var piezas = $$('.entra, .ritual li');
  function fmt(n) { return '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function contar(b) {
    var n = +b.getAttribute('data-n');
    if (!n || quieto) return;
    var t0 = performance.now(), dur = 1100;
    (function paso(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      b.textContent = fmt(Math.round(n * e / 100) * 100);
      if (k < 1) requestAnimationFrame(paso); else b.textContent = fmt(n);
    })(t0);
  }
  if (quieto || !('IntersectionObserver' in window)) {
    piezas.forEach(function (p) { p.classList.add('visible'); });
  } else {
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('visible');
        var b = $('b[data-n]', e.target); if (b) contar(b);
        obs.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    piezas.forEach(function (p) { obs.observe(p); });
  }

  /* ---------- Bucle de scroll: una sola lectura por frame ---------- */
  var hero = $('.hero'), barraTop = $('#barra'), tiempos = $('.tiempos'), pasosT = $$('.tiempo'), numT = $('#tiempo-actual'), ritual = $('.ritual');
  var ultimo = 0, pendiente = false, idxT = -1;
  function actualizar() {
    pendiente = false;
    var y = scrollY, vh = innerHeight;
    var max = H.scrollHeight - vh;
    H.style.setProperty('--scroll', max > 0 ? (y / max).toFixed(4) : 0);

    if (barraTop) {
      barraTop.classList.toggle('solida', y > 40);
      var abierta = rutas && rutas.classList.contains('abierta');
      barraTop.classList.toggle('oculta', !abierta && y > vh * 0.7 && y > ultimo + 4 && !quieto);
      if (y < ultimo - 4) barraTop.classList.remove('oculta');
    }
    ultimo = y;

    if (hero && !quieto && y < vh * 1.2) hero.style.setProperty('--p', Math.min(1, y / vh).toFixed(3));

    if (tiempos && !quieto) {
      var r = tiempos.getBoundingClientRect(), total = tiempos.offsetHeight - vh;
      var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      tiempos.style.setProperty('--t', p.toFixed(4));
      var i = Math.min(pasosT.length - 1, Math.floor(p * pasosT.length));
      if (i !== idxT) {
        idxT = i;
        pasosT.forEach(function (el, j) {
          el.classList.toggle('activo', j === i);
          el.classList.toggle('pasado', j < i);
        });
        if (numT) numT.textContent = '0' + (i + 1);
      }
    }

    if (ritual && !quieto) {
      var rr = ritual.getBoundingClientRect();
      var q = Math.min(1, Math.max(0, (vh * 0.7 - rr.top) / rr.height));
      ritual.style.setProperty('--lin', q.toFixed(3));
    }
  }
  function alScroll() { if (!pendiente) { pendiente = true; requestAnimationFrame(actualizar); } }
  addEventListener('scroll', alScroll, { passive: true });
  addEventListener('resize', alScroll);
  actualizar();

  /* ---------- Botón magnético (sólo puntero fino) ---------- */
  if (fino && !quieto) {
    $$('.golpe').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        var x = (e.clientX - (r.left + r.width / 2)) * 0.18, y = (e.clientY - (r.top + r.height / 2)) * 0.28;
        b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  /* ---------- Turnero por pasos ---------- */
  var app = $('#turnero-app');
  if (!app) return;

  var SERV = [
    { id: 'corte-fade', n: 'Corte & Fade', p: 14000, m: 45, d: '45 min' },
    { id: 'barba', n: 'Barba Premium', p: 11000, m: 30, d: '30 min' },
    { id: 'corte-barba', n: 'Corte + Barba', p: 22000, m: 75, d: '1 h 15' },
    { id: 'color', n: 'Platinados & Color', p: null, m: 180, d: '2 a 4 h' }
  ];
  var WA = '5491122334455';
  var est = { paso: 0, serv: null, dia: null, hora: null, nombre: '', nota: '' };
  var PASOS = ['Servicio', 'Fecha y hora', 'Tus datos', 'Confirmar'];

  function el(tag, attrs, kids) {
    var n = D.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'on') for (var ev in attrs.on) n.addEventListener(ev, attrs.on[ev]);
      else n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? D.createTextNode(c) : c); });
    return n;
  }
  function servPorId(id) { for (var i = 0; i < SERV.length; i++) if (SERV[i].id === id) return SERV[i]; return null; }
  function precio(s) { return s.p ? fmt(s.p) : 'a cotizar'; }
  function pad(n) { return ('0' + n).slice(-2); }
  function etiquetaDia(d) { return DIAS[d.dow] + ' ' + d.d + ' ' + MES[d.m - 1]; }

  // Días con atención (hoy sólo si quedan horarios)
  function listarDias(s) {
    var a = ahoraBA(), out = [], k = 0;
    while (out.length < 8 && k < 30) {
      var f = new Date(Date.UTC(a.y, a.m - 1, a.d + k));
      var d = { y: f.getUTCFullYear(), m: f.getUTCMonth() + 1, d: f.getUTCDate(), dow: f.getUTCDay() };
      d.iso = d.y + '-' + pad(d.m) + '-' + pad(d.d);
      if (abierto(d.dow) && listarHoras(d, s).length) out.push(d);
      k++;
    }
    return out;
  }
  function ocupado(iso, min) { // disponibilidad de ejemplo, estable entre visitas
    var h = 7, c = iso + min;
    for (var i = 0; i < c.length; i++) h = (h * 31 + c.charCodeAt(i)) >>> 0;
    return h % 4 === 0;
  }
  function listarHoras(d, s) {
    var a = ahoraBA(), hoy = (d.y === a.y && d.m === a.m && d.d === a.d), out = [];
    for (var t = ABRE; t + s.m <= CIERRA; t += 30) {
      if (hoy && t < a.h * 60 + a.mi + 60) continue;
      out.push({ min: t, ocupado: ocupado(d.iso, t) });
    }
    return out;
  }

  var cont = el('div', { 'class': 'turnero__ui' });
  var pasada = el('div', { 'class': 'pasada', 'aria-hidden': 'true' });
  var cuerpo = el('div', { 'class': 'turnero__cuerpo' });

  function cabecera() {
    return el('ol', { 'class': 'pasos', 'aria-label': 'Pasos de la reserva' }, PASOS.map(function (t, i) {
      var li = el('li', { 'class': i < est.paso ? 'hecho' : i === est.paso ? 'actual' : '' }, [el('span', { text: t })]);
      if (i === est.paso) li.setAttribute('aria-current', 'step');
      if (!li.firstChild.textContent) return li;
      li.insertBefore(D.createTextNode((i + 1) + ' '), li.firstChild);
      return li;
    }));
  }

  function opcion(grupo, id, valor, titulo, detalle, marcado, deshabilitado, onChange) {
    var inp = el('input', { type: 'radio', name: grupo, id: id, value: valor });
    if (marcado) inp.checked = true;
    if (deshabilitado) inp.disabled = true;
    inp.addEventListener('change', onChange);
    var lab = el('label', { 'for': id }, [titulo ? el('b', { text: titulo }) : null, el('span', { text: detalle })]);
    return el('div', { 'class': 'opcion' }, [inp, lab]);
  }

  function volver() { return el('button', { type: 'button', 'class': 'golpe golpe--fantasma', text: 'Volver', on: { click: function () { ir(est.paso - 1); } } }); }

  function paso0() {
    var fs = el('fieldset', { 'class': 'opciones' }, [el('legend', { 'class': 'sr-solo', style: 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)', text: 'Servicio' })]);
    var sig = el('button', { type: 'button', 'class': 'golpe', text: 'Elegir fecha y hora', on: { click: function () { if (est.serv) ir(1); } } });
    if (!est.serv) sig.disabled = true;
    SERV.forEach(function (s) {
      fs.appendChild(opcion('serv', 'serv-' + s.id, s.id, s.n, precio(s) + ' · ' + s.d, est.serv === s.id, false, function () {
        est.serv = s.id; est.dia = null; est.hora = null; sig.disabled = false;
      }));
    });
    return el('div', { 'class': 'paso' }, [
      el('h3', { text: 'Elegí el servicio', tabindex: '-1', id: 'paso-titulo' }),
      el('p', { 'class': 'paso__ayuda', text: 'Ves el precio y cuánto dura antes de elegir horario.' }),
      fs, el('div', { 'class': 'acciones' }, [sig])
    ]);
  }

  function paso1() {
    var s = servPorId(est.serv), dias = listarDias(s);
    var horasBox = el('div', { 'class': 'horas', role: 'radiogroup', 'aria-label': 'Horarios disponibles' });
    var sig = el('button', { type: 'button', 'class': 'golpe', text: 'Seguir', on: { click: function () { if (est.dia && est.hora != null) ir(2); } } });
    if (est.hora == null) sig.disabled = true;

    function pintarHoras() {
      horasBox.innerHTML = '';
      var d = dias.filter(function (x) { return x.iso === est.dia; })[0];
      if (!d) { horasBox.appendChild(el('p', { 'class': 'paso__ayuda', text: 'Elegí un día para ver los horarios.' })); return; }
      listarHoras(d, s).forEach(function (h) {
        horasBox.appendChild(opcion('hora', 'hora-' + h.min, String(h.min), '', hh(h.min), est.hora === h.min, h.ocupado, function () { est.hora = h.min; sig.disabled = false; }));
      });
    }
    var diasBox = el('div', { 'class': 'dias' });
    dias.forEach(function (d) {
      diasBox.appendChild(opcion('dia', 'dia-' + d.iso, d.iso, DIAS[d.dow].slice(0, 3), d.d + ' ' + MES[d.m - 1], est.dia === d.iso, false, function () {
        est.dia = d.iso; est.hora = null; sig.disabled = true; pintarHoras();
      }));
    });
    pintarHoras();
    return el('div', { 'class': 'paso' }, [
      el('h3', { text: 'Día y horario', tabindex: '-1', id: 'paso-titulo' }),
      el('p', { 'class': 'paso__ayuda', text: s.n + ' · ' + precio(s) + ' · ' + s.d }),
      el('fieldset', null, [el('legend', { 'class': 'paso__ayuda', text: 'Día' }), diasBox]),
      el('fieldset', null, [el('legend', { 'class': 'paso__ayuda', text: 'Horario' }), horasBox]),
      el('div', { 'class': 'acciones' }, [volver(), sig]),
      el('p', { 'class': 'nota', text: 'Disponibilidad de ejemplo: en tu web real se conecta con tu agenda.' })
    ]);
  }

  function paso2() {
    var inN = el('input', { type: 'text', id: 'f-nombre', name: 'nombre', autocomplete: 'name', required: '', 'aria-describedby': 'f-nombre-err', value: est.nombre });
    var err = el('p', { 'class': 'error', id: 'f-nombre-err', role: 'alert' });
    var inT = el('textarea', { id: 'f-nota', name: 'nota', rows: '3', maxlength: '240' });
    inT.value = est.nota;
    var s = servPorId(est.serv);
    if (s.id === 'color') inT.setAttribute('placeholder', 'Largo actual y color de partida, si lo sabés');
    var form = el('form', { novalidate: '', on: { submit: function (e) {
      e.preventDefault();
      var v = inN.value.replace(/\s+/g, ' ').trim();
      if (v.length < 2) { inN.setAttribute('aria-invalid', 'true'); err.textContent = 'Escribí tu nombre para que sepamos a quién esperar.'; inN.focus(); return; }
      est.nombre = v; est.nota = inT.value.trim(); ir(3);
    } } }, [
      el('div', { 'class': 'campo' }, [el('label', { 'for': 'f-nombre', text: 'Tu nombre' }), inN, err]),
      el('div', { 'class': 'campo' }, [el('label', { 'for': 'f-nota', text: 'Algo que debamos saber (opcional)' }), inT]),
      el('div', { 'class': 'acciones' }, [volver(), el('button', { type: 'submit', 'class': 'golpe', text: 'Revisar y confirmar' })])
    ]);
    inN.addEventListener('input', function () { inN.removeAttribute('aria-invalid'); err.textContent = ''; });
    return el('div', { 'class': 'paso' }, [el('h3', { text: 'Tus datos', tabindex: '-1', id: 'paso-titulo' }), el('p', { 'class': 'paso__ayuda', text: 'Sólo lo necesario para el turno. No guardamos nada en esta demo.' }), form]);
  }

  function fechaLarga() {
    var p = est.dia.split('-'), f = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return DIAS[f.getUTCDay()] + ' ' + (+p[2]) + ' de ' + MES[+p[1] - 1];
  }
  function mensajeWA() {
    var s = servPorId(est.serv);
    return 'Hola, soy ' + est.nombre + '. Quiero reservar ' + s.n + ' el ' + fechaLarga() + ' a las ' + hh(est.hora) + '.' + (est.nota ? ' ' + est.nota : '');
  }
  function bajarICS() {
    var s = servPorId(est.serv), p = est.dia.split('-').map(Number);
    function z(min) { var f = new Date(Date.UTC(p[0], p[1] - 1, p[2], 0, min + 180)); // Buenos Aires = UTC-3
      return f.getUTCFullYear() + pad(f.getUTCMonth() + 1) + pad(f.getUTCDate()) + 'T' + pad(f.getUTCHours()) + pad(f.getUTCMinutes()) + '00Z'; }
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Corte Urbano//Demo//ES', 'BEGIN:VEVENT',
      'UID:' + est.dia + '-' + est.hora + '@corteurbano.demo', 'DTSTAMP:' + z(0).slice(0, 8) + 'T000000Z',
      'DTSTART:' + z(est.hora), 'DTEND:' + z(est.hora + s.m), 'SUMMARY:' + s.n + ' en Corte Urbano',
      'LOCATION:Costa Rica 4500\\, Palermo Soho\\, CABA', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    var a = el('a', { href: url, download: 'turno-corte-urbano.ics' });
    D.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function paso3() {
    var s = servPorId(est.serv);
    var dl = el('dl', { 'class': 'resumen' }, [
      el('div', null, [el('dt', { text: 'Servicio' }), el('dd', { text: s.n })]),
      el('div', null, [el('dt', { text: 'Cuándo' }), el('dd', { text: fechaLarga() + ', ' + hh(est.hora) })]),
      el('div', null, [el('dt', { text: 'Duración' }), el('dd', { text: s.d })]),
      el('div', null, [el('dt', { text: 'Precio' }), el('dd', { text: precio(s) })]),
      el('div', null, [el('dt', { text: 'A nombre de' }), el('dd', { text: est.nombre })])
    ]);
    var wa = el('a', { 'class': 'golpe', href: 'https://wa.me/' + WA + '?text=' + encodeURIComponent(mensajeWA()), target: '_blank', rel: 'noopener', text: 'Confirmar por WhatsApp' });
    var ics = el('button', { type: 'button', 'class': 'golpe golpe--fantasma', text: 'Agregar al calendario', on: { click: bajarICS } });
    return el('div', { 'class': 'paso' }, [
      el('h3', { text: 'Último paso', tabindex: '-1', id: 'paso-titulo' }),
      el('p', { 'class': 'paso__ayuda', text: 'Revisá y mandá el turno. El negocio lo confirma por WhatsApp.' }),
      dl, el('div', { 'class': 'acciones' }, [volver(), wa, ics]),
      el('p', { 'class': 'nota', text: s.id === 'color' ? 'Los trabajos de color llevan seña al agendar y se cotizan en la consulta.' : 'Demo: el turno no queda registrado hasta que lo confirme el negocio.' })
    ]);
  }

  function render() {
    cuerpo.innerHTML = '';
    cuerpo.appendChild(cabecera());
    cuerpo.appendChild([paso0, paso1, paso2, paso3][est.paso]());
  }
  function enfocar() { var t = $('#paso-titulo', cuerpo); if (t) t.focus({ preventScroll: true }); }
  function ir(n, sinFoco) {
    n = Math.max(0, Math.min(3, n));
    if (n > 0 && !est.serv) n = 0;
    var cambio = function () { est.paso = n; render(); if (!sinFoco) enfocar(); };
    if (quieto) { cambio(); return; }
    pasada.classList.remove('corre'); void pasada.offsetWidth; pasada.classList.add('corre');
    setTimeout(cambio, 240);
  }

  cont.appendChild(cuerpo); cont.appendChild(pasada);
  app.innerHTML = ''; app.appendChild(cont);
  render();

  // Los "Reservar este" de la pizarra llegan con el servicio ya elegido
  $$('[data-servicio]').forEach(function (a) {
    a.addEventListener('click', function () {
      var s = servPorId(a.getAttribute('data-servicio'));
      if (!s) return;
      if (est.serv !== s.id) { est.serv = s.id; est.dia = null; est.hora = null; }
      est.paso = 1; render();
    });
  });
})();
