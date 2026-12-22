# Créditos técnicos

## folio-2025 — Bruno Simon

Varias técnicas de este proyecto están adaptadas del código fuente del portfolio 2025 de Bruno Simon
(<https://github.com/brunosimon/folio-2025>), publicado bajo licencia MIT. No se usa ninguno de sus modelos,
texturas, sonidos, fuentes ni escenarios: solo ideas de ingeniería, reescritas para este proyecto.

Revisado el 18-12-2026 contra la copia local de `folio-2025-main/` (fuera de git): ninguna línea de código de `src/`
coincide con las de `sources/` (solo `position: new THREE.Vector3(),`, que no es suya) y ningún archivo de `public/`
coincide con los de `static/`. Lo que se tomó son técnicas, no código ni recursos. Los créditos del autocine
solo nombran a David, a Woody y al alien (lo pidió David el 21-12-2026): el reconocimiento está en este archivo. El aviso de la licencia MIT se conserva aquí por cortesía.

| Técnica | Referencia (`sources/Game/`) | Dónde está aquí |
|---|---|---|
| Campo de viento compartido: dos capas de ruido que se desplazan, reloj integrado | `Wind.js`, `Noises.js` | `src/experience/environment/wind.js` |
| Césped en una sola malla que sigue a la cámara, controlado por una textura de terreno | `World/Grass.js`, `Terrain.js` | `src/worlds/living/flora/Grass.jsx`, `src/worlds/living/terrainData.js` |
| Rastro del jugador que afecta a la hierba | `Tracks.js` | `src/experience/environment/trail.js` |
| Bandas de espuma que siguen la profundidad | `World/WaterSurface.js` | `src/worlds/living/water/Water.jsx` |
| Agua como color liso más una máscara de detalles (ondas, orilla) rota con ruido de textura, en lugar de un patrón de celdas | `World/WaterSurface.js` | `src/worlds/living/water/Water.jsx`, `Waterfall.jsx` |
| Partículas cuyo movimiento se calcula en la GPU a partir de datos por instancia (hojas que caen y derivan con el viento) | `World/Leaves.js` | `src/worlds/living/life/Leaves.jsx`, `src/experience/effects/Bursts.jsx` |

Aviso de la licencia original:

```
MIT License

Copyright (c) 2025 Bruno Simon

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Modelos y sonidos de Envato

Descargados por David Llona con su licencia de Envato. Los archivos originales están en `assets-externos/`
(carpeta ignorada en git: no se suben al repositorio). Al repo solo van las versiones optimizadas que usa la web.

### En uso

| Archivo del repo | Original | Autor | Qué se le ha hecho |
|---|---|---|---|
| `public/models/living/flora/frutal.glb` | «Low poly fruit tree asset» | slabdsgn | 27.048 → 2.900 triángulos, una malla, cuantizado + meshopt (`tools/assets/trees.mjs`); color de la paleta del planeta |
| `public/models/living/flora/frondoso.glb` | «Low poly green tree asset» | slabdsgn | 25.056 → 2.720 triángulos; ídem. Es también la base del árbol de la bienvenida (con raíces, masas de copa, lianas y farolillos añadidos por código) |
| `public/models/living/flora/redondo.glb` | «Low poly green tree object» | slabdsgn | 2.306 triángulos (sin reducir); ídem |
| `public/models/living/flora/acacia.glb` | «Low poly umbrella thorn tree» | slabdsgn | 6.870 → 2.975 triángulos; ídem |
| `public/models/living/flora/mata.glb` | «Low poly bush cluster» | slabdsgn | 400 triángulos (sin reducir); ídem |
| `public/models/living/fauna/pajaro.glb` | «Animated Bluebird with Feathery Wings» (Envato; el paquete no trae el nombre del autor) | — | 7.190 → 720 triángulos, sin esqueleto ni texturas: color plano por cara sacado de su textura y cinco posturas (cuatro del vuelo, una posado) como shape keys (`tools/assets/bird.py`) |
| `public/models/living/court/canasta.glb` | «Basketball 3D Icons» (Envato; el paquete no trae el nombre del autor) | — | Sin el balón ni la peana; 107.000 → 2.200 triángulos, dos mallas (canasta y red), color de material pasado a color de vértice (`tools/assets/hoop.py`) |
| `public/models/living/buildings/casa-campo.glb` | «Small country house with green roof and fireplace» | stdgaris | Sin la peana ni los árboles del diorama; → 5.200 triángulos, una malla, color de material pasado a color de vértice (`tools/assets/buildings.py`) |
| `public/models/living/buildings/casa-bosque.glb` | «Small house with blue roof» | stdgaris | Ídem; → 5.200 triángulos |
| `public/models/living/buildings/casa-roja.glb` | «Small house with red roof and chimney» | stdgaris | Ídem; → 5.200 triángulos |
| `public/models/living/buildings/casa-balcones.glb` | «Compact residence with dual contemporary balconies» | stdgaris | Ídem; → 5.200 triángulos |
| `public/models/living/buildings/casa-te.glb` | «Island cabin with outdoor seating» | stdgaris | Ídem; → 5.200 triángulos |
| `public/models/living/buildings/casa-rosa.glb` | «Elegante cabina con techo rojo» (`pink house.blend`) | stdgaris | Ídem; biseles en un segmento y tejas simplificadas antes de repetirse; → 5.200 triángulos |
| `public/models/living/buildings/casa-naranja.glb` | «Residencia en miniatura con techo rojo y marrón» (`orange house.blend`) | stdgaris | Ídem; biseles en un segmento; → 5.200 triángulos |
| `public/models/living/buildings/pozo.glb` | «Cartoon village water well structure» | slabdsgn | Sin la peana verde; biseles en un segmento; 8.924 → 4.800 triángulos |
| `public/models/living/sea/faro.glb` | «Stylized cartoon lighthouse on sandy isle» | slabdsgn | Con su islote, sin el agua; 3.218 triángulos |
| `public/models/living/sea/velero.glb` | «Cartoon toy boat with rafts» | slabdsgn | 2.588 triángulos |
| `public/models/living/sea/cofre.glb`, `cofre-tapa.glb` | «Antique jewel small opulent chest with gold coins» | slabdsgn | Caja y tapa por separado; las monedas, cambiadas por un montón facetado; 2.850 + 950 triángulos; herrajes y oro repintados |
| `public/models/living/sea/estrella-1.glb`, `estrella-2.glb` | «Pink and orange starfish pair» | slabdsgn | Sin el fondo; una pieza por estrella, 900 triángulos cada una |
| `public/models/living/sea/concha-1.glb`, `concha-2.glb` | «Cartoon shells duo» | slabdsgn | Sin el fondo; una pieza por concha, 332 triángulos cada una |
| `public/models/living/buildings/casa-arbol.glb` | «Cartoon treehouse with ladder access» (Envato; el paquete no trae el nombre del autor) | — | Sin el plano de suelo; 229.138 → 7.000 triángulos; ídem |
| `public/models/living/buildings/observatorio.glb` | «Small observatory with telescope dome» (Envato; ídem) | — | 32.208 → 5.999 triángulos; ídem |
| `public/models/living/buildings/trofeo.glb` | «World Cup Trophy Football» (Envato; ídem) | — | 228.848 → 4.498 triángulos; vértices soldados antes de reducir; dorado y verde puestos a mano |
| `public/loader/mundo.webp` (imagen) | «Low poly green tree asset», «Low poly green tree object», «Low poly bush cluster» | slabdsgn | Aparecen renderizados en el planeta de la pantalla de carga (`tools/blender/loader.py`); no se distribuye el modelo, solo la imagen |

### Sonidos (en uso desde el objetivo 16, bloque 0)

Convertidos con `tools/assets/sounds.py` a MP3 recortados en `public/sounds/`. El ZIP de Envato no trae el
nombre del autor salvo donde se indica; la licencia es la de la cuenta de Envato de David Llona.

| Archivo del repo | Original (título en Envato) | Autor | Qué se le ha hecho |
|---|---|---|---|
| `cascada.mp3` | «Small waterfall loop» | no figura en el ZIP | Tramo de 11 s en bucle sin corte, mono |
| `arroyo.mp3` | «Stream water gentle flowing loop» | no figura en el ZIP | Tramo de 13 s en bucle, mono |
| `mar.mp3` | «Calm sea waves loop» | no figura en el ZIP | Tramo de 34 s en bucle, mono |
| `pajaros.mp3` | «Forest spring birds ambience loop» | no figura en el ZIP | Tramo de 36 s en bucle, estéreo |
| `grillos.mp3` | «Crickets at night loop» | OhmLab | Tramo de 15 s en bucle, mono |
| `chapuzon.mp3` | «Small water splash» | no figura en el ZIP | Mono, normalizado |
| `cohete-rugido.mp3` | «Huge rocket launch ignition rumble» (AudioJungle) | no figura en el ZIP | Primeros 13 s con entrada y salida suaves, mono |
| `cohete-silbido.mp3` | «Rocket launch whoosh» | no figura en el ZIP | 4,2 s, mono |
| `pasos-hierba.mp3` | «Footsteps grass» (12 pasos sueltos y 4 pistas continuas) | no figura en el ZIP | Las 16 muestras en un solo archivo; de cada pista continua se recorta un paso |
| `poste.mp3` | «Soccer ball hits goal post» | no figura en el ZIP | 1,2 s, mono |
| `red-1.mp3`, `red-2.mp3`, `red-3.mp3` | «Football ball hit net» | no figura en el ZIP | Mono, normalizados |
| `pop.mp3` | «Puzzle game UI pop 04» | no figura en el ZIP | 0,4 s, mono |

### Descargados, todavía sin usar en la web

El estado de cada uno, al día, está en `docs/RECURSOS.md`.

| Original | Autor | Para qué |
|---|---|---|
| «Basketball 3D Icons» (`05_Basketball`) | twinstd | Canasta de la pista |
| «Court Net» (el archivo se llama `Pickleball Net`) | spacepixelcreative | **No se usa**: es una red de pickleball, no una valla. La valla de la pista se hace a mano |
| «Small Country House with Green Roof and Fireplace», «Small House with Red Roof and Chimney», «Small House with Blue Roof», «Compact Residence with Dual Contemporary Balconies», «Island Cabin with Outdoor Seating» | stdgaris | Casas de los proyectos y casa de té del jardín |
| «Torii Gate» | mrfauzi | Entrada del jardín japonés |
| «World Cup Trophy Football» | adimaskur48 | Trofeo del templete del campo de fútbol |
| «Cartoon treehouse with ladder access» | permadicreative | Casa del árbol (Sobre mí) |
| «Small observatory with telescope dome» | kerismaker | Base del observatorio |
| «Orange and White Koi» | TurboSquid (licencia de TurboSquid) | Kois del jardín: solo la forma, simplificada y con colores planos |
| «Stylized Arched Road Bridge with Railings» | TurboSquid (licencia de TurboSquid) | Puente rojo del jardín |
| «Japan Lamp» | nixxdsgn | Faroles del jardín |

### Mundo 2 · The Twisted Moon (objetivo 21)

Descargados de Envato con la cuenta de David (15-11-2026); ningún ZIP trae archivo de licencia. Originales en `assets-externos/mundo2/` (fuera de git). El estado de cada uno, en `docs/RECURSOS.md`.

| Original | Autor | Para qué | Estado |
|---|---|---|---|
| «Big ben landmark clock tower» | slabdsgn | Torre del reloj, en la cima | **Retirada** en el objetivo 22: la torre es ahora propia, hecha a mano (`src/worlds/twisted/tower.js`) |
| «Stylized Treehouse Cottage» | TurboSquid (licencia de TurboSquid) | Casa sobre tronco («Sobre mí») | En uso: `casa-tronco.glb`, solo la forma, con colores planos; no se distribuye ninguna textura |
| «Whimsical Toon Cottage with Stone Roof» | TurboSquid (licencia de TurboSquid) | Casita de cuento | En uso: `casita.glb`, solo la forma, pintada a mano; no se distribuye ninguna textura |
| «Greenhouse» | spacepixelcreative | Invernadero | No se usa (el del juego es hecho a mano) |
| «Stylized Fern Plant» | TurboSquid (licencia de TurboSquid) | Helechos | En uso: `helecho.glb`, solo la forma; no se distribuye ninguna textura |
| «Mysterious Fairy Tale Waltz» | ereymusic | Música del mundo 2 (opción 1) y gramola | En uso (C3): `public/musica/vals-de-cuento.mp3`, que también suena en la gramola (C6) |
| «Curious Mystery Box» | SCOREWIZARDS | Música (opción 2) y gramola | En uso (C3): `public/musica/caja-misteriosa.mp3`, que también suena en la gramola (C6) |
| «Quirky Music Box» | AudioAgent | Música (opción 3) y gramola | En uso (C3): `public/musica/caja-de-musica.mp3`, que también suena en la gramola (C6) |
| «Crickets Night Ambience Loop» | OhmLab | Grillos de fondo | En uso (C3): `public/sounds/twisted/` |
| «Classic Clock Tower Chime» | HollywoodEdge | Campanadas de la torre | En uso (C3): `public/sounds/twisted/` |
| «Magic Sparkle Twinkle Shimmer» | AetherFX | Destello mágico | En uso (C3): `public/sounds/twisted/` |
| «Wooden Bridge Footsteps» | FxProSound | Pasos de madera | En uso (C3): `public/sounds/twisted/` |
| «Owl Hoot 1» | HollywoodEdge | Búho lejano | En uso (C3): `public/sounds/twisted/` |

Del mundo 1 se reutilizan en este, tal cual: «Small observatory with telescope dome» (kerismaker) y «Cartoon treehouse with ladder access» (permadicreative).

### Mundo 3 · The Cosmic Lab (objetivo 26)

Descargados de Envato con la cuenta de David (20-11-2026); ningún ZIP trae archivo de licencia. Originales en `assets-externos/mundo3/` (fuera de git). De los modelos solo se usa la forma, reducida y repintada a la paleta del mundo: no se distribuye ninguna textura. El estado de cada uno, en `docs/RECURSOS.md`.

| Original | Autor | Para qué |
|---|---|---|
| «Futuristic research laboratory equipment collection» | TurboSquid (licencia de TurboSquid) | Las máquinas del laboratorio: el escáner (Dosia), las dos consolas (Epidos y Chuchómetro) y la cápsula (app de viajes), sin la figura de dentro |
| «Cartoon satellite dish with waves» | monstersvisual | La antena del final (sin las ondas) |
| «Purple crystal cluster» | Creasheeps | Racimos de cristales, con instancias, teñidos por copia |
| «Coral reef» | spacepixelcreative | Corales como planta alienígena (sin las piedras de su peana), con instancias, teñidos por copia |
| «Solar Energy Pixels» («Pixels of Solar Energy») | PremiumBeat | Música del mundo 3 (opción 1, por defecto); desde el bloque M, emisora «Píxel Solar 101.2» de la radio del deportivo |
| «Chill Ambient Space» (el archivo: «Maxvic - Atmospheric Calm Rhytm») | trickytwoaudio | Música (opción 2); radio del deportivo, «Órbita Lenta FM» |
| «Space Ambient» | alexshulgin | Música (opción 3); radio del deportivo, «Órbita Lenta FM» |
| «Cartoon Sci-Fi Power Up» | autor: no figura en el ZIP | Arranque de una máquina |
| «Futuristic Sci-Fi Energy Beams» | autor: no figura en el ZIP | El rayo de energía |
| «Futuristic Sci-Fi Machine Hum» | autor: no figura en el ZIP | Zumbido de máquina encendida |
| «Sci-Fi Lava Planet Background Ambience Loop 1» | autor: no figura en el ZIP | Ambiente del planeta, muy bajo |
| «Cartoon Jump Boing» | autor: no figura en el ZIP | El salto, muy bajo |
| «Telemetry Radio Transmission Type Beeps» | autor: no figura en el ZIP | La antena |

Letras de las cartas (Google Fonts, licencia SIL Open Font): Titan One, Nunito, Mystery Quest, Caveat, Fredoka y JetBrains Mono. Se piden a fonts.googleapis.com al entrar en el juego (no con la portada).

### Mundo 3 · «Lo que me apasiona» (bloque G)

Descargados de Envato con la cuenta de David; ningún ZIP trae archivo de licencia. Originales en `assets-externos/modelos/`, `sonidos/` y `musica/` (fuera de git). De los modelos solo se usa la forma, reducida y con colores por vértice. El estado de cada uno, en `docs/RECURSOS.md`.

| Original | Autor | Para qué |
|---|---|---|
| «Colorful retro arcade cabinet» | slabdsgn | Las máquinas de los recreativos |
| «Cartoon popcorn bucket» | slabdsgn | El cubo de palomitas del autocine |
| «Vintage film projector camera» | slabdsgn | El proyector del autocine |
| «Doghouse with bone sign» | Krafted | La máquina de Chuchómetro |
| «Blacksmith Anvil with Forging Hammer» | spacepixelcreative | La máquina de Epidos |
| «Stage spotlight with barn doors» | Krafted | Los focos de la noche de estreno |
| «Film Projector Running» | autor: no figura en el ZIP | El proyector en marcha |
| «Arcade Ambience» | autor: no figura en el ZIP | Ambiente de los recreativos |
| «Arcade Win» y «Arcade Lose» | autor: no figura en el ZIP | Ganar y perder en los minijuegos |
| «Crowd Cheering and Applauding» | autor: no figura en el ZIP | Aplausos de la alfombra roja |
| «Night Drive Synthwave» | autor: no figura en el ZIP | Música del mundo 3 (opción 1, por defecto) y radio del deportivo, «Neón 88.4» |
| «Galactic Night Drive» (el archivo: «Space People») | autor: no figura en el ZIP | Música del mundo 3 (opción 2) y radio del deportivo, «Neón 88.4» |

### Mundo 3 · Pulido (bloque I)

Igual que los del bloque G: descargados de Envato con la cuenta de David, sin archivo de licencia en el ZIP, originales en `assets-externos/` (fuera de git). Detalle de la conversión en `docs/RECURSOS.md`.

| Original | Autor | Para qué |
|---|---|---|
| «Cartoon box office ticket booth» | Krafted | La caseta del proyector del autocine, repintada con la paleta del mundo y sin el rótulo en inglés |
| «Red carpet rope barrier» | Krafted | El cordón de la cola de la caseta |
| «Rain and Rolling Thunders Loop» | autor: no figura en el ZIP | La tormenta del túnel y los truenos lejanos de Halloween |
| «Old TV Switch On and Off with Hum and Buzz» | autor: no figura en el ZIP | La tele del sofá: al encenderse y su zumbido |
| «Rustling leaves mimic walking through wheat» | autor: no figura en el ZIP | Cruzar el campo de trigo y, en otoño, los remolinos de The Twisted Moon |

### Mundo 3 · Segunda vuelta (bloque J)

Igual que los anteriores: descargados de Envato con la cuenta de David, sin archivo de licencia en el ZIP, originales en `assets-externos/` (fuera de git). Detalle en `docs/RECURSOS.md`.

| Original | Autor | Para qué |
|---|---|---|
| «Cute Cartoon Alien Talking Gibberish 2» | autor: no figura en el ZIP | La voz del alien que te recibe y, con el tono cambiado, el locutor de la radio del deportivo |
| «Silent Movie Piano» | autor: no figura en el ZIP | La música de los cortos del autocine |
| «8-bit Retro Video Game Sound Effects Pack» | Mountain Audio (según el nombre de los archivos) | Los sonidos de las cuatro recreativas |

### Mundo 3 · Circuito (bloque K)

Igual que los anteriores: descargados de Envato con la cuenta de David, sin archivo de licencia en el ZIP, originales en `assets-externos/` (fuera de git). Detalle en `docs/RECURSOS.md`.

| Original | Autor | Para qué |
|---|---|---|
| «Red racecar with white stripes» | Unerispace | El coche del circuito |
| «Car Engine Loop» | TibaSFX | El motor del coche |
| «Tires Screeching» | Mountain Audio | El chirrido de las ruedas y los frenazos |
| «Car Crash and Spin with Tire Screech» | Sound-Ideas | Los choques |

### Navidad · The Living World (bloque N)

Descargados de Envato con la cuenta de David; ningún ZIP trae archivo de licencia. Originales en `assets-externos/navidad/` (fuera de git). Solo se usa la forma de los modelos, reducida y pintada con colores por vértice. El estado de cada uno, en `docs/RECURSOS.md`.

| Original | Autor | Para qué |
|---|---|---|
| «Cartoon Christmas Tree with Ornaments» | Krafted | El árbol de Navidad |
| «Winter Sled with Snow» | slabdsgn | El trineo de la pista |
| «Friendly Santa in Sleigh» | RakataStudio | Papá Noel al despegar |
| «Cold Wind Winter Ambience Loop» | autor: no figura en el ZIP | Viento de fondo en Navidad, en invierno y en Halloween |
| «Distant Sleigh Bells» | autor: no figura en el ZIP | Cascabeles lejanos |
| «Crunchy Snow Slide 1» | autor: no figura en el ZIP | El trineo sobre la nieve |
| «Snow Footsteps Loop» | autor: no figura en el ZIP | Pasos en la nieve |
| «Christmas» (el archivo: «Full Track») | AudioCopper (audiocopper.com; según el «Read Me.pdf», que solo da las gracias por la compra) | Música del pueblo en Navidad: `public/musica/navidad.mp3` |

### Halloween y estaciones (bloque S)

Descargados de Envato con la cuenta de David (22-12-2026); ningún ZIP trae archivo de licencia y la licencia es la de su cuenta de Envato. Originales en `originales/envato/` (fuera de git). Convertidos con `tools/assets/envato_sonidos.mjs` (ffmpeg): MP3, sonoridad igualada con los demás, silencios recortados y bucles con fundido cruzado; efectos en mono y música en estéreo.

| Original | Autor | Para qué |
|---|---|---|
| «Halloween Waltz» (pista entera) | PremiumBeat | Música de Halloween en la gramola: `public/musica/halloween.mp3` |
| «Field Cicadas» | autor: no figura en el ZIP | Cigarras de día en verano, The Living World: `public/sounds/living/cigarras.mp3` |
| «Footsteps Walking Over Dry Leaves» | autor: no figura en el ZIP | Pisar la hojarasca en otoño, The Living World: `public/sounds/living/hojas-secas.mp3` |
| «Bats Flying Flapping Wings Squeak» | autor: no figura en el ZIP | Los murciélagos que cruzan la luna: `public/sounds/twisted/murcielagos.mp3` |
| «Old Wooden Door Creaking» | autor: no figura en el ZIP | Las puertas que se abren solas: `public/sounds/twisted/puerta-cruje.mp3` |
| «Spooky Cartoon Ghost» | autor: no figura en el ZIP | El susto de los fantasmas: `public/sounds/twisted/fantasma.mp3` |
