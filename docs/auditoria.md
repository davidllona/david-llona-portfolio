# Auditoría del porfolio 3D

2 de diciembre de 2026 · rama `estacion-espacial` · commit `cf73d31`.

Solo lectura: no se ha tocado código. Todo lo de la tabla está comprobado en el código (archivo y línea) y, lo visual, en Chrome sin ventana a **1366 × 650** (ratón) y **390 × 844** (táctil, vertical) con el servidor de desarrollo. Las capturas están en `capturas/37-auditoria/` (carpeta local, fuera de git): `desk-*` y `movil-*`.

Cómo leer la columna «Estado»:

- **Confirmado**: lo he visto en captura o lo demuestra el código.
- **Matizado**: existe, pero no exactamente como venía descrito en el encargo.
- **No reproducido**: no lo he conseguido ver; digo qué he probado.

## Antes de la tabla: cuatro cosas del encargo que no cuadran con el repo

1. **El código ya no tiene comentarios.** Se quitaron todos el 1-12-2026 (commit `e8f42ff`). En `src/`, `tests/`, `index.html` y la configuración quedan cero comentarios, cero emojis y cero separadores; solo directivas (`/* global */`, `eslint-disable`). No hay archivos «con comentarios de estilo IA» que listar. La norma nueva (pocos comentarios, en español, solo el porqué) se aplicará a lo que se escriba a partir de ahora.
2. **No hay lil-gui ni `?gui=1`.** No está en `package.json` ni en el código. Lo que existe son parámetros de URL solo en desarrollo (`?dpr=`, `?backend=webgl`, `?world=`, `?hora=`, `?musica=`, `?marcador=local`). Si se quiere un panel, hay que añadirlo (bloque F).
3. **No hay Tailwind.** El proyecto usa CSS normal (`src/styles/*.css`). La guía del bloque G no debe explicarlo.
4. **WebGPU y TSL no son un despiste del empaquetado**: el proyecto renderiza con `WebGPURenderer` y materiales de nodos a propósito (`src/experience/Experience.jsx:7` y `:100`). Lo que sobra en el paquete es otra cosa (fila 20).

## Impacto alto

| # | Problema | Dónde | Estado | Propuesta |
|---|---|---|---|---|
| 1 | **No hay navegación visible a Proyectos, Sobre mí, CV y Contacto.** La lista `SECTIONS` y su lógica (`go`) siguen en el código, pero el menú solo pinta contadores y «Logros». Se quitó a propósito en el objetivo 29, punto 5. Un reclutador con prisa no tiene un camino evidente. | `src/content/sections.js:1-6`, `src/ui/QuickMenu.jsx:33-39` (lógica viva) y `:52-78` (lo que se pinta) | Confirmado | Menú visible con las cuatro secciones, que reutilice `go()`. Es decisión tuya revertir el punto 5 del objetivo 29. |
| 2 | **El único atajo es el botón «Woody» y no incluye el CV.** `MENU` no tiene entrada para `cv`, aunque el mundo 1 sí lo ofrece como lugar. En el mundo 3 faltan Epidos, Chuchómetro y la app de viajes. | `src/content/woody.js:24-39`, `src/worlds/living/layout.js:957`, `src/worlds/cosmic/layout.js:273` | Confirmado (`desk-04`) | Añadir las entradas que faltan o, mejor, resolverlo con el menú de la fila 1. |
| 3 | **En móvil vertical no se puede viajar desde la órbita.** Los otros planetas están a ±21–23° del centro y en vertical el campo horizontal es de ±9,5°: quedan fuera de pantalla, con sus etiquetas. Solo se ve «Aterrizar». | `src/worlds/orbit/OrbitSky.jsx:23-27` (posiciones fijas en grados), `src/experience/Player.jsx:25` (fov 40) | Confirmado (`movil-12`) | Colocar los destinos según el aspecto de la pantalla (en vertical, arriba y abajo) o añadir botones DOM de destino. |
| 4 | **Los avisos de interacción solo existen dentro del canvas.** «Aterrizar», «Subir a la nave», «Ver el CV»… se dibujan en una textura. Con ratón no hay botón ni texto en el DOM: no se llega con Tab ni los anuncia un lector de pantalla. En táctil sí hay botón DOM. | `src/experience/ui3d/WorldUi.jsx:112-115`, `src/experience/Interactions.jsx:32-46`, `src/ui/TouchControls.jsx:17-25` | Confirmado | Un botón DOM con el texto del aviso y `aria-live`, también con ratón (el de táctil ya sirve de base). |
| 5 | **Aterrizar depende del momento.** El aviso solo existe en la fase `orbit` y con `voyage.phase === "idle"`; durante el ascenso (7,4 s), la llegada de un viaje o la salida, la E no hace nada y no se explica por qué. | `src/experience/Ship.jsx:253-255` | Confirmado | Botón fijo «Aterrizar» mientras dura la órbita, desactivado con motivo cuando no se puede. |
| 6 | **Woody sale de pantalla al guiar y no hay indicador.** Va hasta 6,5 m por delante. Medido: a 1366 × 650, 6,5 m hacia cámara cae en y = 841 (fuera); a 390 × 844, 6,5 m a los lados cae en x = −32 y 421 (fuera). | `src/characters/WoodyBrain.js:8` (`GUIDE_LEAD`) y `:152-154` | Confirmado (medido) | Flecha en el borde apuntando a Woody cuando no está en cuadro; y acortar la distancia según el tamaño de pantalla. |
| 7 | **«Engranajes 0/4» con el logro «Cuatro engranajes» conseguido.** El contador lee la misión, que se guarda en `sessionStorage` (se borra al cerrar la pestaña); el logro, en `localStorage` (se queda). Lo mismo pasa con «Energía 0/5» del mundo 3. | `src/game/moonQuest.js:11` y `:21`, `src/game/labQuest.js:10` y `:20`, `src/achievements/store.js:10` | Confirmado | Guardar las dos misiones en `localStorage`, igual que los logros. |
| 8 | **10 de 24 logros dicen «Próximamente».** No tienen `ready`: Mano caliente, Contra todo pronóstico, Compañeros de aventura, Explorador galáctico, Entre libros, Melómano, Amante del arte, Medianoche mágica, Energía cósmica y Mitólogo. El contador «0/24» promete algo que no se puede completar. | `src/achievements/list.js:7-8`, `:14`, `:16-19`, `:21-23`; `src/ui/Achievements.jsx:67-68` | Confirmado | Quitar de la lista los que no existen o implementarlos; contar solo los alcanzables. Cuatro son fáciles (los de viajes y el de la barrera ya tienen su evento). |
| 9 | **El proyecto «Portfolio Espacial» enlaza al propio porfolio** y lo describe como era antes («scroll», «laboratorio, archivo de transmisión»). | `src/content/projects.js:28-36` | Confirmado (`desk-13`) | Quitarlo de la aldea o sustituirlo por otro proyecto. El texto nuevo, si se queda, lo tienes que dar tú. |
| 10 | **Texto de Epidos de relleno**: «App de gimnasio, comida, etc.», sin lema. | `src/content/cosmic.js:8-12` | Confirmado | Falta el texto real: apuntado en pendientes. No lo invento. |
| 11 | **El email publicado es `hello@davidllona.com`** y no hay teléfono. | `src/content/contact.js:1` | Confirmado | Bloque B. |
| 12 | **`.env.example` está en git con los valores reales** de Firebase. Son públicos por diseño, pero el encargo lo pide sin valores. | `.env.example:6-11` | Confirmado | Bloque B. |

## Impacto medio

| # | Problema | Dónde | Estado | Propuesta |
|---|---|---|---|---|
| 13 | **El panel de logros no sigue el estilo de las cartas**: hoja oscura con hexágonos grises frente a los carteles de madera y crema. | `src/ui/Achievements.jsx:40-41` (clases `sheet`), `src/styles/ui.css` (`.sheet__card`, `.achievement`) | Confirmado (`desk-03`) | Rehacerlo como una variante de `cartel` (`src/ui/cards/Objects.jsx`). |
| 14 | **«En órbita» flota sobre el planeta** durante 2,8 s. No es un bocadillo de Woody sino un aviso (`toast`) anclado encima de la nave. | `src/experience/Ship.jsx:292` | Matizado (`desk-12`) | Quitarlo: el nombre del mundo y los destinos ya lo dicen. |
| 15 | **La carta del CV es pobre**: título, una fecha y un botón. | `src/content/cv.js:15-23` | Confirmado (`desk-08`) | Resumen de tres o cuatro líneas y vista previa de la primera página. El resumen tiene que salir del PDF real. |
| 16 | **Las cartas de proyecto no tienen ← → ni «Mi papel».** La carta dice «Proyecto 3 / 4» pero no deja pasar al siguiente. El campo `role` ya se pinta si existe, pero los cuatro están a `null`. | `src/content/cards.js:2-5` y `:13`, `src/ui/cards/Objects.jsx:112-114` | Confirmado (`desk-13`) | Flechas y teclas ← → en la carta. Los cuatro textos de «Mi papel» faltan: apuntados en pendientes. |
| 17 | **Halo gris alrededor de la plataforma del cohete** (mundo 1). El terreno pinta como piedra 0,6 m más allá del disco y el borde se funde con la hierba en una mancha sucia. | `src/worlds/living/layout.js:328` y `:475` | Confirmado (`desk-04`, `desk-06`) | Recortar la piedra al radio del disco y rematar con un bordillo o con los adoquines que ya hay. |
| 18 | **Woody se mete en las farolas.** El poste tiene 0,14 m de colisión y Woody 0,36 m de radio para un cuerpo de cerca de 1 m: cabeza y cola atraviesan el poste al pararse al lado. | `src/worlds/living/layout.js:800`, `src/characters/WoodyBrain.js:3` | Matizado (`desk-04`: sentado contra el poste; no lo he visto cruzarlo andando) | Subir el radio de los postes para Woody o comprobar el largo del cuerpo al elegir dónde se sienta. |
| 19 | **Órbita: miniaturas que no se parecen.** The Living World sale como un globo azul con una mancha blanca enorme; The Twisted Moon, una espiral lila; The Cosmic Lab, una bola a rayas. Ninguno recuerda al planeta real que se ve en el centro. | `src/worlds/orbit/OrbitSky.jsx:17` (`MODELS`), `src/worlds/orbit/worldModels.js`, `src/experience/intro/skyModels.js` | Confirmado (`desk-12`, `desk-w2-09`, `desk-w3-09`) | Hornear una miniatura de cada mundo real (render a textura al cerrar el planeta) o modelarlas con su silueta y paleta. |
| 20 | **El trozo de three pesa 1.433 kB (388 kB con gzip) y lleva dos renderizadores.** Además del de WebGPU, que es el que se usa, entra el `WebGLRenderer` clásico entero (aparece 35 veces, con `WebGLShadowMap` y `WebGLPrograms`), arrastrado por `@react-three/fiber` 8 y los 104 imports desde `"three"`. | `dist/assets/three-*.js`, `vite.config.js:17-18`, `src/experience/Experience.jsx:7` | Matizado (el código de WebGPU y TSL es necesario; lo que sobra es el clásico) | Bloque F: importar todo desde `three/webgpu` y medir. Con fiber 9 se puede dejar fuera el renderizador clásico. |
| 21 | **`woody.glb` (1,56 MB) y `astronauta.glb` (1,55 MB) van sin comprimir**: sin extensiones, 43 y 70 animaciones, más de 2.300 accesores cada uno. | `public/models/characters/` | Confirmado | Meshopt y cuantización con `@gltf-transform` (ya está instalado) y quitar los clips que no se usan. Con cuidado: son los modelos con rig. |
| 22 | **La música se descarga con el sonido silenciado.** `loadExtra` pide `musica-1.mp3` (1,7 MB en el mundo 3 y 1,1 MB en el 2) sin mirar `settings.muted`. | `src/worlds/cosmic/CosmicSounds.jsx:21-24`, `src/worlds/twisted/TwistedSounds.jsx`, `src/audio/engine.js:397-412` | Confirmado | No pedir la música si está silenciado; pedirla al activar el sonido. |
| 23 | **Órbita: etiquetas ilegibles.** «VIAJAR · TECLA V» mide unos 8 px de alto a 1366 × 650. | `src/worlds/orbit/OrbitSky.jsx:57` y `:144-145` | Confirmado (`desk-12`) | Tamaño mínimo en píxeles de pantalla, como ya hacen los avisos (`WorldUi.jsx:110`). |
| 24 | **Órbita: teclas V y B.** No significan nada y cambian de planeta según desde dónde se mire (V es The Twisted Moon desde el mundo 1 y The Living World desde los otros). | `src/worlds/orbit/OrbitSky.jsx:102`, `:113` y `:131` | Confirmado | 1, 2 y 3 fijos por mundo, o ← → con Enter. |
| 25 | **Órbita: fondo negro plano**, con 900 puntos blancos, frente al azul con nebulosa de la pantalla de entrada. | `src/worlds/orbit/OrbitSky.jsx:72-100` | Confirmado (`desk-01` frente a `desk-12`) | Reutilizar el cielo de la bienvenida (`src/experience/Welcome.jsx`) en la órbita. |
| 26 | **Mundo 2: cohete sobreexpuesto.** El casco crema se quema a blanco: el material suma un emisivo proporcional a `uGlow`, que de noche vale 1, y encima va el bloom a 0,95. | `src/experience/Ship.jsx:69`, `src/worlds/twisted/layout.js:574-575` | Confirmado (`desk-w2-02`) | Bajar el emisivo del casco de noche o limitarlo por mundo. |
| 27 | **Mundo 2: Woody casi no se ve.** El farolillo del cuello **ya existe**, pero el pelaje oscuro se pierde contra el suelo. | `src/worlds/twisted/CollarLantern.jsx:26-27`, `src/characters/looks.js:10-12` | Matizado (`desk-w2-02`) | Luz de contorno fría en el material de Woody de noche y algo más de alcance al farolillo. |
| 28 | **Mundo 2: mar turquesa muy saturado.** La espuma es `AQUA × 1,5` (0,45 · 1,5 · 1,47) y de noche manda sobre el resto de la escena. | `src/worlds/twisted/Terrain.jsx:16` y `:99` | Confirmado (`desk-w2-09`, `desk-20-*`) | Bajar la espuma hacia un azul más apagado y quitarle el ×1,5. |
| 29 | **Mundo 2 descentrado al llegar.** El planeta sale centrado, pero la torre del reloj se corta por arriba. | `src/experience/state.js:53` (`ORBIT_VIEW`), `src/worlds/twisted/Space.jsx` | Matizado (`desk-20-1`) | Bajar el foco de la órbita en este mundo o alejar la cámara lo que mide la torre. |
| 30 | **Mundo 3 a plena luz** cuando la historia dice que el laboratorio está apagado. El tema es único y diurno (sol a 2,3), y no cambia al encender máquinas. | `src/worlds/cosmic/layout.js:195-211` y `:217`, `src/content/cosmic.js:39` | Confirmado (`desk-w3-02`) | Bloque E: tema «apagado» que suba hacia el actual con cada máquina. |
| 31 | **Mundo 3: suelo magenta sin jerarquía.** Cuatro magentas casi iguales de valor en todo el suelo; caminos, plataformas y decorado compiten. | `src/worlds/cosmic/Terrain.jsx:12-14` | Confirmado (`desk-w3-03`) | Oscurecer y desaturar el suelo base y reservar el color vivo para lo que se usa. |
| 32 | **Mundo 3: Woody no se lee negro.** Su pelaje es gris violáceo (`#3a3943`), no negro, y aquí recibe luz de rebote magenta y sol cálido. El pecho blanco existe. | `src/characters/looks.js:10-12`, `src/worlds/cosmic/layout.js:197` | Matizado (`desk-w3-02`: se ve gris oliva más que marrón) | Pelaje más oscuro y neutro, y menos rebote del suelo sobre los personajes. |
| 33 | **Mundo 3: las rocas flotantes tapan al astronauta.** Su material es el único del decorado sin el agujero de visibilidad. | `src/worlds/cosmic/materials.js:31-37` frente a `:11` | Confirmado en código | Envolver `floating()` con `withSeeThrough`. |
| 34 | **Mundo 3: la cápsula junto al cohete parece interactiva y no lo es.** Es la máquina «Experimentos 3D», sin terminar: se pinta como aparato con cristal, sin aviso ni carta. | `src/worlds/cosmic/LabScene.jsx:266-271`, `src/content/cosmic.js:23-26`, `src/worlds/cosmic/layout.js:30` | Confirmado (`desk-w3-02`) | Quitarla hasta que exista o taparla con una lona y un cartel de «en obras». |
| 35 | **Móvil: el menú de Woody tapa el botón de logros.** | `src/styles/ui.css:500` y `:635` | Confirmado (`movil-04`) | Recolocar la fila de arriba en vertical. |
| 36 | **Móvil: el joystick y «Saltar» siguen en pantalla en la órbita**, donde no hacen nada. | `src/App.jsx:108` | Confirmado (`movil-12`) | Ocultarlos mientras se vuela. |
| 37 | **Meta description anticuada**: «Un pequeño planeta en 3D…», también en `og:description`. | `index.html:7-8` y `:14-15` | Confirmado | Texto que hable de tres mundos (bloque F). |
| 38 | **`og:image` apunta a un PNG de 1,5 MB** y falta `twitter:card`, `canonical` y `robots.txt`. | `index.html:18`, `public/` | Confirmado | Imagen de 1200 × 630 en JPEG y las etiquetas que faltan. |
| 39 | **Favicon genérico**: PNG de 192 px sin versión SVG ni `apple-touch-icon`. | `index.html:10`, `public/images/favicon.png` | Confirmado | Icono propio en SVG (el casco o la huella) y sus tamaños. |

## Impacto bajo

| # | Problema | Dónde | Estado | Propuesta |
|---|---|---|---|---|
| 40 | **La etiqueta de The Cosmic Lab se corta en pantallas bajas.** A 1366 × 650 cabe entera (acaba en y = 585). El campo vertical es fijo, así que la altura no la corta; lo que sí la saca es una pantalla estrecha (fila 3). | `src/worlds/orbit/OrbitSky.jsx:26` | No reproducido | Se arregla con la fila 3. Si lo viste en otro tamaño, dime cuál. |
| 41 | **Mundo 3: la punta del cohete tapa la vista** al andar hacia el núcleo, justo al norte de la plataforma. | `src/experience/Ship.jsx:65-70` (el casco sí tiene agujero, pero no llega) | Confirmado (`desk-w3-03`) | Subir un poco la cámara cerca de la plataforma o ampliar el agujero para el cohete. |
| 42 | **El logro «Primeros pasos» tapa el cohete** nada más llegar: sale centrado, encima de lo primero que hay que mirar. | `src/experience/ui3d/WorldUi.jsx:154` | Confirmado (`desk-06`, `desk-w3-02`) | Llevarlo a una esquina como aviso DOM. |
| 43 | **`Japan.mp3` está dos veces en git** (5,4 MB en la raíz y en `public/sounds/japan.mp3`), y es el archivo de audio más pesado. | raíz del repo, `src/audio/Sounds.jsx:8` | Confirmado | Borrar el de la raíz y recomprimir el otro. |
| 44 | **Sobran archivos en la raíz**: `astronauta.glb`, `woody.glb` (ignorados), `Curriculum.pdf` modificado y `CV_David_Llona_ES.pdf` borrado sin confirmar. | `git status` | Confirmado | Decidir cuál es el CV bueno y limpiar. No lo toco sin que lo digas. |
| 45 | **La foto de Woody nunca se detecta**: se busca `public/img/woody.jpg` y está en `public/images/woody.jpg`. | `vite.config.js:9`, `src/worlds/twisted/StopsScene.jsx:17` | Confirmado | Corregir la ruta. |
| 46 | **Resolución baja en móvil**: 1,25 de densidad como mucho y baja a 1 si caen los fps; en una pantalla de densidad 3 se ve pixelado. | `src/experience/Experience.jsx:30` y `:366` | Confirmado (`movil-*`) | Probar 1,5–2 en móviles recientes midiendo fps en un teléfono real. |
| 47 | **`README.md` describe la web anterior** y lleva emojis. | `README.md:5` y `:108` | Confirmado | Reescribirlo en el bloque F. |
| 48 | **Quedan cinco `console.error`/`console.warn`** en producción. Son de fallos reales (precompilar, viajar, sonido que no carga, escena rota), no de depuración. | `src/experience/Experience.jsx:270`, `src/ui/Fallback.jsx:36`, `src/worlds/travel.js:15`, `src/audio/engine.js:108` y `:409` | Confirmado | Dejarlos: avisan de errores de verdad. No hay `console.log` ni TODO. |

## Dependencias

`npm outdated` a 2 de diciembre de 2026. `firebase` (13.4.0), `@vercel/analytics`, `@gltf-transform/*`, `meshoptimizer` y `puppeteer-core` están al día.

| Paquete | Instalada | Última estable | Salto |
|---|---|---|---|
| react, react-dom | 18.3.1 | 19.3.1 | mayor |
| @react-three/fiber | 8.18.0 | 9.8.2 | mayor (pide React 19) |
| @react-three/drei | 9.122.0 | 10.7.9 | mayor (pide fiber 9) |
| three | 0.183.2 | 0.187.0 | cuatro versiones; revisar cambios de TSL y WebGPU |
| vite | 5.4.21 | 8.4.1 | tres mayores |
| @vitejs/plugin-react | 4.7.0 | 6.3.1 | mayor |
| eslint, @eslint/js | 9.39.4 | 10.16.0 / 10.0.1 | mayor |
| eslint-plugin-react-hooks | 5.2.0 | 7.1.1 | mayor |
| eslint-plugin-react-refresh | 0.4.26 | 0.5.8 | menor |
| globals | 15.15.0 | 17.15.0 | mayor |
| @vercel/speed-insights | 2.0.0 | 2.1.1 | menor |

El orden para el bloque F: React 19 con fiber 9 y drei 10 (van juntos), luego three, luego Vite y su plugin, y al final ESLint. Batería completa y los tres mundos después de cada paso.

## Pesos medidos

`npm run build` de hoy:

| Archivo | Tamaño | Con gzip |
|---|---|---|
| `three-*.js` | 1.433,6 kB | 388,4 kB |
| `index-*.js` | 351,4 kB | 125,6 kB |
| `react-*.js` | 277,6 kB | 89,7 kB |
| `scoresRemote-*.js` (Firebase, bajo demanda) | 184,8 kB | 43,9 kB |
| Escenas de los mundos (bajo demanda) | 148,3 · 140,4 · 39,1 kB | 53,8 · 51,8 · 14,5 kB |
| `index-*.css` | 52,3 kB | 11,8 kB |

Lo que está bien y no hay que tocar: cada mundo va en su trozo y se pide al viajar, Firebase se pide al abrir el tablón, y three y React van en trozos propios para la caché.

## Textos que faltan (los tienes que dar tú)

- «Mi papel» de los cuatro proyectos (`src/content/cards.js:2-5`).
- Descripción y lema de Epidos (`src/content/cosmic.js:8-12`).
- Qué hacer con «Portfolio Espacial»: quitarlo o texto nuevo (`src/content/projects.js:28-36`).
- Resumen para la carta del CV, y cuál de los dos PDF de la raíz es el bueno.
- Meta description nueva (puedo proponerla en el bloque F para que la apruebes).

## Lo que no he podido comprobar

- Nada en un teléfono real: el móvil es Chrome emulado a 390 × 844.
- Lector de pantalla real: lo de accesibilidad sale de leer el DOM, no de pasar VoiceOver.
- El tablón contra la base de datos real: el `.env.local` de este Mac no tiene las claves `VITE_FIREBASE_*`.
- Woody cruzando una farola andando: solo lo he visto sentado contra el poste.
