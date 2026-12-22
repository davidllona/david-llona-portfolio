# davidllona.com — Portfolio 3D

Mi portfolio personal: en vez de una web tradicional, tres pequeños mundos que se recorren con un astronauta y con Woody detrás.

🌍 **Live**: https://davidllona.com · versión sin 3D en https://davidllona.com/cv

---

## Qué hay

- **Tres mundos**, cada uno con su planeta y su órbita: **The Living World**, **The Twisted Moon** y **The Cosmic Lab**. Se sube al cohete, se sale a la órbita y desde ahí se viaja de uno a otro.
- **Proyectos, apps, recorrido y contacto** repartidos por los mundos, en cartas que se abren al acercarse.
- **Cosas con las que jugar**: baloncesto, fútbol, recreativos, una carrera con coche y rivales grabados, logros, secretos y modo foto.
- **Día y noche, estaciones y fechas** (Navidad, Nochevieja, Halloween), según la hora y el día de quien visita.
- **Ordenador:** `WASD` o flechas para moverse, `Espacio` saltar, `Shift` correr, `E` usar lo que tengas cerca, `L` logros, `Esc` pausa. Los menús se llevan con el teclado.
- **Móvil:** joystick, botones de salto y de usar, y toques sobre los objetos.

---

## Stack

- **React 18 + Vite 5**
- **Three.js** (WebGPU con nodos TSL) con **react-three-fiber** y **drei**
- **Rapier** para la física del coche
- **Firebase** (Firestore) para los marcadores compartidos
- **CSS normal**, sin frameworks de estilos
- **Vercel**: hosting, Analytics y Speed Insights

Los modelos, la música y los sonidos están hechos para el proyecto (Blender en modo consola y scripts de `tools/`). Las licencias de lo de fuera están en `docs/CREDITOS.md`.

---

## Estructura

```
src/
├── main.jsx, App.jsx   → arranque: lienzo 3D e interfaz
├── experience/         → lo común a los mundos: lienzo, cámara, jugador, luz, día y noche, materiales, efectos y estado
├── worlds/             → un mundo por carpeta: living, twisted y cosmic; halloween y orbit, que se montan en los tres
├── characters/         → el astronauta y Woody: modelos, animaciones y el cerebro de Woody
├── kit/                → piezas de modelado (cajas, cilindros, tubos), colores y cuentas que usan todos
├── game/               → reglas: reloj, temporadas, marcadores, recreativos y misiones
├── achievements/       → logros
├── audio/              → motor de sonido, ambiente y efectos
├── content/            → todos los textos y datos: proyectos, cartas, contacto, CV
├── ui/                 → la interfaz HTML: menús, marcadores, cartas, controles táctiles
├── cv/                 → la versión rápida sin 3D (/cv), montada en el HTML al compilar
├── styles/             → CSS
└── dev/                → ayudas de depuración que solo se cargan en desarrollo
public/                 → modelos, imágenes, música, sonidos y el CV en PDF
tests/                  → pruebas sin navegador (física del coche, fechas…)
├── e2e/                → pruebas en el navegador, que dicen OK o MAL
├── capturas/           → scripts que solo sacan capturas y vídeos para revisar a ojo
└── perf/               → medidas de carga y fps
tools/                  → scripts que generan modelos, sonidos e imágenes
originales/             → los archivos de partida que aporto yo (no se sirven en la web)
docs/                   → estado del proyecto, recursos, créditos y encargos anteriores
```

---

## Cómo correrlo en local

```bash
npm install
npm run dev        # http://localhost:5173
npm run lint       # revisar el código
npm run build      # versión de producción
```

Pruebas:

```bash
npm run coche          # física del coche, sin navegador
npm run pista-cerrada  # el coche contra las barreras en toda la vuelta
npm run fechas         # temporadas y fechas especiales
npx vite --port 5199   # y en otra terminal:
npm run e2e            # pruebas en el navegador (Chrome)
```

---

## Créditos

- **[Bruno Simon](https://bruno-simon.com/)**: su portfolio y su curso Three.js Journey son la inspiración directa
- **Three.js** y toda su comunidad

---

## Autor

**David Llona**, frontend developer

🌐 [davidllona.com](https://davidllona.com)
