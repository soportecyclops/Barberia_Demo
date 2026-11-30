# Corte Urbano · Barber Studio (demo)

Página de barbería con escena 3D, recorrido por scroll y turnero. Es el ejemplo de barberías de Soporte Cyclops.

## Stack
Vite · three.js (poste de neón con shader propio, bloom en escritorio) · GSAP (ScrollTrigger, SplitText, DrawSVG, MorphSVG) · Lenis · Web Audio (sin archivos de sonido).

## Qué tiene
- **Intro** con un poste que se dibuja a trazo y entra solo a los 3 s (o con clic / Enter). El poste 3D se enciende con parpadeo de neón.
- **Hero 3D**: poste de vidrio con franjas helicoidales, remates de latón, globo luminoso, recortes de pelo y polvo en GPU. Sigue al puntero y gira más rápido con la velocidad de scroll.
- **El corte en cuatro tiempos** (recorrido fijado): la cámara cambia en cada paso. Consulta (azul, calma) · Máquina (acelera, sacudida, ráfaga de pelo) · Navaja (barrido de luz sobre el vidrio) · Toalla caliente (tinte cálido y vapor).
- **Armá tu corte**: perfil en SVG que cambia con degradado, largo y barba (MorphSVG). El corte armado viaja al turnero como servicio + nota.
- **Turnero** de cuatro pasos (servicio → día y hora → datos → confirmar por WhatsApp + `.ics`). Disponibilidad de ejemplo, estable entre visitas.
- Hero con **próximo turno libre** y estado abierto/cerrado en hora de Buenos Aires.
- Cursor de navaja con estela, marquesina que se acelera con el scroll, botón magnético y sonido ambiente **opcional** (apagado por defecto).

## Degradación elegante
- Sin JavaScript: la página se ve y se usa (hero con foto, precios, dudas, WhatsApp).
- Sin WebGL: foto en el hero y poste en CSS en el recorrido.
- `prefers-reduced-motion`: sin intro, sin scroll suave, sin elementos fijados; el poste queda quieto.
- Calidad adaptativa: si el equipo no da los cuadros, baja la resolución y luego apaga el bloom. `?calidad=alta` lo desactiva; `?debug` expone `window.__cu`.

## Uso
```
npm install
npm run dev      # desarrollo
npm run build    # genera dist/ (rutas relativas: sirve en cualquier subcarpeta)
```
Se publica el contenido de `dist/`.

## Estructura
- `index.html` contenido y SEO (JSON-LD incluido).
- `src/main.js` orquestador (scroll, intro, presets de cámara) · `src/scene.js` escena 3D · `src/corte.js` configurador · `src/turnero.js` · `src/tiempo.js` horarios y disponibilidad · `src/cursor.js` · `src/sonido.js`.
- `public/` fuentes (woff2), imágenes, `og.jpg`, `demobar.css`, `transicion.css`.

Fotografías de demostración: Unsplash (Unsplash License).


## Novedades (reservas, configurador, música, mapa)

- **Elegí tu barbero**: la reserva ahora es servicio → barbero → fecha y hora → datos → confirmar. Opción "Sin preferencia" (primer lugar libre del equipo) o un barbero concreto, con su próximo turno. La sección "El equipo" reserva directo con cada uno y el configurador recomienda al barbero según el corte armado. El equipo y su disponibilidad están en `src/tiempo.js` (`BARBEROS`).
- **Armá tu corte** con más opciones: 8 degradados, 9 largos, 7 barbas y 3 extras (línea a navaja, contorno, cejas).
- **Música**: "Moonlight Bay", American Quartet (1911), grabación de dominio público (Library of Congress / Proyecto Gutenberg). Archivo en `public/moonlight-bay.mp3`; sólo se descarga si la persona activa la música.
- **Mapa**: Google Maps embebido (sin API key) en el pie, más el botón "Cómo llegar".
