/* Escena 3D: el poste de barbero de neón.
   - Tubo de vidrio con shader propio: franjas helicoidales, brillo, reflejo de softbox,
     barrido de navaja y tinte cálido.
   - Remates de latón con reflejos (RoomEnvironment), globo luminoso y anillos de neón.
   - Recortes de pelo (puntos-trazo), vapor y polvo, todo en la GPU.
   - Bloom sólo en escritorio. Un solo bucle, el de gsap.ticker (lo maneja main.js). */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const LARGO = 5.2, RADIO = 0.9;

const TUBO_VERT = /* glsl */`
  varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY;
  void main(){
    vUv = uv; vY = position.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

const TUBO_FRAG = /* glsl */`
  precision highp float;
  varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY;
  uniform float uPhase, uGlow, uWarm, uSweep, uSweepA, uIgnite, uBack, uBlue, uRed;
  uniform vec3 uLuz;
  const float LARGO = ${LARGO.toFixed(2)};
  vec3 franja(float s){
    vec3 rojo = vec3(0.9, 0.04, 0.03) * (0.5 + uRed * 0.9);
    vec3 azul = vec3(0.04, 0.12, 0.85) * (0.5 + uBlue * 1.0);
    vec3 blanco = vec3(0.86, 0.82, 0.74);
    float a = smoothstep(0.0, 0.025, s) - smoothstep(0.22, 0.245, s);
    float b = smoothstep(0.50, 0.525, s) - smoothstep(0.72, 0.745, s);
    return mix(mix(blanco, rojo, a), azul, b);
  }
  void main(){
    float h = vY / LARGO + 0.5;
    float s = fract(vUv.x - h * 2.15 + uPhase);
    vec3 base = franja(s);

    vec3 N = normalize(vN); if (uBack > 0.5) N = -N;
    vec3 V = normalize(vV);
    float dif = max(dot(N, normalize(uLuz)), 0.0);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    // vidrio: franja de softbox a la izquierda y un reflejo fino a la derecha
    float caja = smoothstep(0.07, 0.0, abs(N.x + 0.52)) * 0.5 * smoothstep(1.0, 0.55, abs(h - 0.5) * 2.0);
    float fino = smoothstep(0.03, 0.0, abs(N.x - 0.62)) * 0.22;
    vec3 col = base * (0.38 + 0.62 * dif) * (0.62 + uGlow * 0.8);
    col += rim * mix(vec3(0.35, 0.5, 0.9), vec3(0.9, 0.55, 0.3), uWarm) * (0.25 + uGlow * 0.4);
    col += (caja + fino) * vec3(1.0, 0.97, 0.92) * (uBack > 0.5 ? 0.15 : 1.0);
    // barrido de navaja
    float bar = smoothstep(0.16, 0.0, abs(vY - uSweep)) * uSweepA;
    col += bar * vec3(2.6, 2.5, 2.4);
    // tinte cálido (toalla caliente)
    col = mix(col, col * vec3(1.3, 0.93, 0.62) + vec3(0.1, 0.035, 0.0), uWarm);
    col *= uIgnite;
    float alfa = uBack > 0.5 ? 0.55 : 0.9;
    gl_FragColor = vec4(col * (uBack > 0.5 ? 0.5 : 1.0), alfa * (0.15 + 0.85 * uIgnite));
  }`;

const FLECA_VERT = /* glsl */`
  attribute vec4 aSemilla; // x: ángulo, y: velocidad, z: tamaño, w: fase
  uniform float uT, uBurst, uPx, uAlto;
  varying float vA; varying float vAng;
  void main(){
    vec3 p = position;
    float caida = uT * (0.18 + aSemilla.y * 0.34);
    p.y = mod(p.y - caida + uAlto, uAlto * 2.0) - uAlto;
    p.x += sin(uT * 0.5 + aSemilla.w * 6.28) * 0.35;
    p.z += cos(uT * 0.4 + aSemilla.w * 6.28) * 0.25;
    // ráfaga: salen despedidas desde el poste
    vec3 d = normalize(vec3(p.x, p.y * 0.25, p.z) + 0.0001);
    p += d * uBurst * (1.2 + aSemilla.y * 3.2) * (0.6 + 0.4 * sin(uT * 7.0 + aSemilla.w * 20.0));
    p.y -= uBurst * aSemilla.y * 1.4;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSemilla.z * uPx * (30.0 / -mv.z);
    vAng = aSemilla.x + uT * (0.3 + aSemilla.y) * 0.8 + uBurst * 3.0;
    vA = smoothstep(uAlto, uAlto * 0.55, abs(p.y)) * (0.35 + 0.65 * aSemilla.y);
  }`;
const FLECA_FRAG = /* glsl */`
  precision highp float;
  varying float vA; varying float vAng;
  void main(){
    vec2 q = gl_PointCoord - 0.5;
    float c = cos(vAng), s = sin(vAng);
    q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    q.y += 0.025 * sin(q.x * 9.0); // trazo apenas curvo, como un pelo cortado
    float a = smoothstep(0.5, 0.28, abs(q.x)) * smoothstep(0.06, 0.012, abs(q.y));
    if (a < 0.01) discard;
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.82) * 1.1, a * vA * 0.75);
  }`;

const VAPOR_VERT = /* glsl */`
  attribute vec4 aSemilla;
  uniform float uT, uPx, uVapor;
  varying float vA;
  void main(){
    vec3 p = position;
    float k = fract(aSemilla.w + uT * (0.05 + aSemilla.y * 0.06));
    p.y = -3.2 + k * 7.0;
    p.x += sin(uT * 0.6 + aSemilla.x * 6.28 + k * 5.0) * (0.5 + k);
    p.z += cos(uT * 0.5 + aSemilla.x * 6.28 + k * 4.0) * (0.4 + k * 0.6);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (40.0 + k * 150.0) * aSemilla.z * uPx * (10.0 / -mv.z);
    vA = uVapor * sin(k * 3.14159) * 0.16;
  }`;
const VAPOR_FRAG = /* glsl */`
  precision highp float;
  varying float vA;
  void main(){
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, d); a *= a;
    gl_FragColor = vec4(vec3(1.0, 0.82, 0.62), a * vA);
  }`;

const POLVO_VERT = /* glsl */`
  attribute vec4 aSemilla;
  uniform float uT, uPx;
  varying float vA;
  void main(){
    vec3 p = position;
    p.x += sin(uT * 0.08 + aSemilla.w * 40.0) * 0.8;
    p.y += mod(uT * 0.03 * aSemilla.y + aSemilla.w * 10.0, 14.0) - 7.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSemilla.z * uPx * (14.0 / -mv.z);
    vA = 0.25 + 0.75 * (0.5 + 0.5 * sin(uT * (0.4 + aSemilla.y) + aSemilla.w * 30.0));
  }`;
const POLVO_FRAG = /* glsl */`
  precision highp float; varying float vA;
  void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d);
    gl_FragColor = vec4(vec3(0.85, 0.9, 1.0), a * vA * 0.5); }`;

function textoBrillo(rgb) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.35, `rgba(${rgb},.4)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const rnd = (() => { let s = 1337; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

function puntos(n, caja, fn) {
  const pos = new Float32Array(n * 3), sem = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    pos.set([(rnd() - 0.5) * caja[0], (rnd() - 0.5) * caja[1], (rnd() - 0.5) * caja[2]], i * 3);
    sem.set([rnd() * 6.283, rnd(), fn(i), rnd()], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSemilla', new THREE.BufferAttribute(sem, 4));
  return g;
}

export class Escena {
  /** Estado animable desde afuera (GSAP): una sola fuente de verdad para cámara, luz y efectos. */
  S = {
    ignite: 0, glow: 0.55, warm: 0, speed: 0.35, burst: 0, vapor: 0, sweepA: 0, sweep: -3,
    blue: 0.6, red: 0.5, bloom: 1, camZ: 19, camY: 0, orbita: 0, lookY: 0, offX: -0.24, offY: 0,
    tilt: 0.16, fondoAzul: 0.55, fondoRojo: 0.45, sacudida: 0, alza: 0,
  };
  mouse = new THREE.Vector2();
  /** velocidad de scroll (px/frame): el poste gira más rápido cuanto más rápido se baja */
  vel = 0;
  running = true;
  frozen = false;
  visible = true;
  #fase = 0;
  #t = 0;
  #sm = new THREE.Vector2();
  #ema = 0.016;
  #lento = 0;
  #nivel = 0;
  /** calidad adaptativa: si el equipo no da, baja resolución y después apaga el bloom (?calidad=alta lo desactiva) */
  auto = !location.search.includes('calidad=alta');

  constructor(canvas, { reducido = false } = {}) {
    this.canvas = canvas;
    this.movil = matchMedia('(max-width: 820px)').matches || 'ontouchstart' in window;
    this.frozen = reducido;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(devicePixelRatio || 1, this.movil ? 1.5 : 2));
    r.setClearColor(0x070a12, 1);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
    this.camera.position.set(0, 0, 14);

    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pm.dispose();

    this.#construir();
    this.#post();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  #construir() {
    const s = this.scene;
    const polo = (this.polo = new THREE.Group());
    s.add(polo);

    // Tubo: dos pasadas (atrás y adelante) para que el vidrio deje ver las franjas del fondo cruzándose
    const comun = () => ({
      uPhase: { value: 0 }, uGlow: { value: 0.55 }, uWarm: { value: 0 }, uSweep: { value: -3 }, uSweepA: { value: 0 },
      uIgnite: { value: 0 }, uBack: { value: 0 }, uBlue: { value: 0.6 }, uRed: { value: 0.5 }, uLuz: { value: new THREE.Vector3(-0.5, 0.6, 0.8) },
    });
    const geo = new THREE.CylinderGeometry(RADIO, RADIO, LARGO, 128, 1, true);
    const mk = (back) => {
      const m = new THREE.ShaderMaterial({
        vertexShader: TUBO_VERT, fragmentShader: TUBO_FRAG, uniforms: comun(),
        transparent: true, depthWrite: false, side: back ? THREE.BackSide : THREE.FrontSide,
      });
      m.uniforms.uBack.value = back ? 1 : 0;
      const mesh = new THREE.Mesh(geo, m);
      mesh.renderOrder = back ? 1 : 2;
      polo.add(mesh);
      return m;
    };
    this.tubos = [mk(true), mk(false)];

    // Remates de latón
    const latón = new THREE.MeshStandardMaterial({ color: 0xcaa25a, metalness: 1, roughness: 0.26, envMapIntensity: 1.35 });
    const perfil = [[0.0, 0.0], [1.08, 0.0], [1.08, 0.1], [0.98, 0.16], [0.98, 0.34], [1.06, 0.4], [1.06, 0.52], [0.78, 0.62], [0.62, 0.7], [0.0, 0.7]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const tapaGeo = new THREE.LatheGeometry(perfil, 72);
    const arriba = new THREE.Mesh(tapaGeo, latón); arriba.position.y = LARGO / 2 - 0.02; polo.add(arriba);
    const abajo = new THREE.Mesh(tapaGeo, latón); abajo.rotation.x = Math.PI; abajo.position.y = -LARGO / 2 + 0.02; polo.add(abajo);

    // Globo luminoso arriba
    this.globoMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) });
    const globo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 48, 32), this.globoMat);
    globo.position.y = LARGO / 2 + 0.95; polo.add(globo);
    const cuello = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.24, 32), latón);
    cuello.position.y = LARGO / 2 + 0.62; polo.add(cuello);

    // Anillos de neón
    this.anillos = [];
    [LARGO / 2 + 0.01, -LARGO / 2 - 0.01].forEach((y, i) => {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) });
      const t = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.022, 12, 128), m);
      t.rotation.x = Math.PI / 2; t.position.y = y + (i ? -0.1 : 0.1); polo.add(t);
      this.anillos.push(m);
    });

    // Resplandores de fondo (azul a la izquierda, rojo a la derecha)
    const mkG = (rgb, x, y, z, esc) => {
      const m = new THREE.SpriteMaterial({ map: textoBrillo(rgb), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 });
      const sp = new THREE.Sprite(m); sp.position.set(x, y, z); sp.scale.setScalar(esc); s.add(sp); return m;
    };
    this.brilloAzul = mkG('40,90,255', -6.5, 1.5, -4, 12);
    this.brilloRojo = mkG('255,50,40', 6, -2, -4, 10);
    this.brilloCalido = mkG('255,170,80', 0, -2.5, -3, 12); this.brilloCalido.opacity = 0;

    // Recortes de pelo
    const nF = this.movil ? 260 : 620;
    this.flecas = new THREE.Points(puntos(nF, [16, 12, 9], () => 3.4 + rnd() * 4.2), new THREE.ShaderMaterial({
      vertexShader: FLECA_VERT, fragmentShader: FLECA_FRAG, transparent: true, depthWrite: false,
      uniforms: { uT: { value: 0 }, uBurst: { value: 0 }, uPx: { value: this.renderer.getPixelRatio() }, uAlto: { value: 6 } },
    }));
    this.flecas.frustumCulled = false; s.add(this.flecas);

    // Vapor (toalla caliente)
    this.vapor = new THREE.Points(puntos(this.movil ? 40 : 90, [3.2, 0.4, 2.4], () => 0.5 + rnd() * 0.9), new THREE.ShaderMaterial({
      vertexShader: VAPOR_VERT, fragmentShader: VAPOR_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uPx: { value: this.renderer.getPixelRatio() }, uVapor: { value: 0 } },
    }));
    this.vapor.frustumCulled = false; s.add(this.vapor);

    // Polvo de fondo
    this.polvo = new THREE.Points(puntos(this.movil ? 160 : 380, [26, 14, 14], () => 1.2 + rnd() * 2.2), new THREE.ShaderMaterial({
      vertexShader: POLVO_VERT, fragmentShader: POLVO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uPx: { value: this.renderer.getPixelRatio() } },
    }));
    this.polvo.position.z = -3; this.polvo.frustumCulled = false; s.add(this.polvo);
  }

  #post() {
    const r = this.renderer;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.movil ? 0 : 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (!this.movil) {
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.5, 1.0);
      this.composer.addPass(this.bloomPass);
    }
    this.composer.addPass(new OutputPass());
  }

  resize() {
    const c = this.canvas, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.angosto = w / h < 0.9;
    this.camera.updateProjectionMatrix();
    if (this.frozen) this.dibujar(0);
  }

  /** Sobre pantallas angostas el poste va arriba y más chico, detrás del texto. */
  #encuadre() {
    const S = this.S, ang = this.angosto;
    let z = S.camZ, ox = S.offX, oy = S.offY;
    if (ang) {
      // celular: de lejos el poste queda arriba, sobre el titular; de cerca (máquina/navaja) queda detrás del texto
      const k = Math.min(1, Math.max(0, (S.camZ - 9) / 10));
      z = (S.camZ * 1.55 + 8) * (1 - k) + S.camZ * 2.05 * k;
      ox = S.offX * 0.35;
      oy = S.offY + 0.22 * k;
    }
    const w = this.w, h = this.h;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; this.camera.setViewOffset(w, h, ox * Math.min(w, 90 * rem), oy * h, w, h);
    return z;
  }

  dibujar(dt) {
    const S = this.S, u = this.#t += dt;
    // la fase del helicoide se acumula con la velocidad, así acelerar/frenar es continuo
    this.#fase += dt * (S.speed + Math.min(9, Math.abs(this.vel)) * 0.35) * 0.16;
    this.#sm.lerp(this.mouse, 1 - Math.pow(0.001, dt || 0.016));

    for (const m of this.tubos) {
      const k = m.uniforms;
      k.uPhase.value = this.#fase; k.uGlow.value = S.glow; k.uWarm.value = S.warm;
      k.uSweep.value = S.sweep; k.uSweepA.value = S.sweepA; k.uIgnite.value = S.ignite; k.uBlue.value = S.blue; k.uRed.value = S.red;
      k.uLuz.value.set(-0.5 + this.#sm.x * 0.5, 0.6 + this.#sm.y * 0.3, 0.8);
    }
    const ig = S.ignite;
    const gb = this.bloomPass && this.bloomPass.enabled ? 1 : 0.5;
    this.globoMat.color.setRGB(2.6 * ig * gb, 2.35 * ig * gb * (1 - S.warm * 0.2), (1.9 - S.warm * 0.9) * ig * gb);
    this.anillos[0].color.setRGB(3.4 * ig * (0.5 + S.red), 0.25 * ig, 0.2 * ig);
    this.anillos[1].color.setRGB(0.25 * ig, 0.7 * ig, 3.6 * ig * (0.5 + S.blue));
    this.brilloAzul.opacity = S.fondoAzul * ig * 0.5;
    this.brilloRojo.opacity = S.fondoRojo * ig * 0.5;
    this.brilloCalido.opacity = S.warm * ig * 0.55;

    const f = this.flecas.material.uniforms; f.uT.value = u; f.uBurst.value = S.burst;
    this.vapor.material.uniforms.uT.value = u; this.vapor.material.uniforms.uVapor.value = S.vapor;
    this.polvo.material.uniforms.uT.value = u;

    // poste: inclinación base + seguimiento suave del puntero + leve flotación
    const p = this.polo;
    p.rotation.z = S.tilt + this.#sm.x * 0.04;
    p.rotation.x = -this.#sm.y * 0.05;
    p.position.y = Math.sin(u * 0.7) * 0.05 + S.alza;
    this.polvo.rotation.y = Math.sin(u * 0.05) * 0.2;

    // cámara: órbita + parallax + sacudida (máquina encendida)
    const z = this.#encuadre();
    const ang = S.orbita + this.#sm.x * 0.16;
    const sh = S.sacudida;
    this.camera.position.set(
      Math.sin(ang) * z + (sh ? Math.sin(u * 63) * sh : 0),
      S.camY + this.#sm.y * 0.35 + (sh ? Math.sin(u * 51) * sh : 0),
      Math.cos(ang) * z);
    this.camera.lookAt(0, S.lookY, 0);

    if (this.bloomPass) { this.bloomPass.strength = 0.65 * S.bloom * (0.4 + 0.6 * ig); this.bloomPass.radius = 0.5; this.bloomPass.threshold = 1.0; }
    this.composer.render(dt);
  }

  tick(dt) {
    if (this.frozen || !this.running || !this.visible) return;
    if (this.auto && dt > 0) {
      this.#ema = this.#ema * 0.92 + dt * 0.08;
      this.#lento = this.#ema > 0.036 ? this.#lento + 1 : Math.max(0, this.#lento - 2);
      if (this.#lento > 100 && this.#nivel < 2) { this.#nivel++; this.#lento = 0; this.#ema = 0.016; this.#bajar(this.#nivel); }
    }
    this.dibujar(Math.min(dt, 0.05));
  }

  #bajar(nivel) {
    if (nivel === 1) {
      this.renderer.setPixelRatio(1);
      for (const o of [this.flecas, this.vapor, this.polvo]) o.material.uniforms.uPx.value = 1;
      this.resize();
    } else if (this.bloomPass) {
      this.bloomPass.enabled = false;
    }
  }

  destruir() {
    this.renderer.dispose();
  }
}
