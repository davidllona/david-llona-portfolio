# Recursos descargados (Envato y TurboSquid)

Actualizado: 13 de noviembre de 2026 (objetivo 16, bloque 0).

Los originales están en `assets-externos/` (fuera de git). Al repositorio solo van las versiones optimizadas.
Autor y licencia de cada uno: `docs/CREDITOS.md`. Todos los modelos se han abierto en Blender 5.0.1 para
confirmar que se leen; los triángulos son los que cuenta Blender con los modificadores aplicados (no siempre
coinciden con los «polígonos» de la ficha de la tienda).

## Sonidos — los 12 integrados en este bloque

Se convierten con `tools/assets/sounds.py` (Blender, porque en el Mac no hay ffmpeg) a MP3 en `public/sounds/`
(1,47 MB entre los 14 archivos). Se descargan **después** de entrar al planeta, uno tras otro.

| Recurso | Archivo origen (`assets-externos/sonidos/`) | Optimizado en el repo | Dónde se usa | Estado |
|---|---|---|---|---|
| Cascada | `small-waterfall-loop/26352 Small waterfall loop-full.wav` (101 s, 17,8 MB) | `public/sounds/cascada.mp3` (bucle de 11 s, mono, 118 kB) | Al pie de la cascada; se atenúa con la distancia (mitad a 6,5 m, nada a 34 m) y se oye del lado en que queda | **usado** |
| Arroyo | `stream-water-gentle-flowing-loop/25611 stream water gentle flowing loop-full.wav` (26 s) | `public/sounds/arroyo.mp3` (bucle de 13 s, mono, 138 kB) | El tramo más cercano del río o del arroyo de la meseta (mitad a 3,2 m, nada a 15 m) | **usado** |
| Mar en calma | `calm-sea-waves-loop/26121 Calm sea waves loop-full.wav` (179 s) | `public/sounds/mar.mp3` (bucle de 34 s, mono, 279 kB) | Toda la orilla de la isla (mitad a 5,5 m de la orilla, nada a 24 m) | **usado** |
| Pájaros de bosque | `forest-spring-birds-ambience-loop/30713 Forest spring birds ambience loop-full.wav` (180 s) | `public/sounds/pajaros.mp3` (bucle de 36 s, estéreo, 442 kB) | Ambiente de día en todo el planeta; se funde con los grillos al cambiar | **usado** |
| Grillos | `crickets-at-night-loop/…/OhmLab_Crickets-at-Night-Loop.wav` (258 s) | `public/sounds/grillos.mp3` (bucle de 15 s, mono, 126 kB) | Ambiente de noche | **usado** |
| Chapuzón | `small-water-splash/SplashWater SME02_75.1.wav` | `public/sounds/chapuzon.mp3` (9 kB) | Al entrar en el agua (astronauta y, más flojo, Woody) y al caer en ella de un salto | **usado** |
| Rugido de cohete | `huge-rocket-launch-ignition-rumble/…/AERORckt_Rocket Launch Heavy Rumble Distant.wav` (44 s) | `public/sounds/cohete-rugido.mp3` (13 s, 131 kB) | Despegue, desde el encendido; su final, en el aterrizaje | **usado** |
| Silbido de cohete | `rocket-launch-whoosh/Rocket Launch Whoosh.wav` | `public/sounds/cohete-silbido.mp3` (4,2 s, 43 kB) | Despegue, cuando la nave se levanta (1,6 s tras el encendido) | **usado** |
| Pasos sobre hierba (16) | `footsteps-grass/Footsteps Grass 1…12.wav` y `Footsteps Grass Loop 1…4.wav` | `public/sounds/pasos-hierba.mp3` (las 16 en un archivo, una por casilla de 0,7 s; 135 kB) | Cada pisada sobre hierba, andando y corriendo, sin repetir muestra dos veces seguidas. De las 4 pistas continuas («Loop») se recorta un paso de cada una | **usado** |
| Balón al poste | `soccer-ball-hits-goal-post/Soccer_DIGIH06-39-01.wav` | `public/sounds/poste.mp3` (13 kB) | Fútbol: poste y, más grave, larguero | **usado** |
| Balón a la red | `football-ball-hit-net/Football Ball Hit Net 01…03.wav` | `public/sounds/red-1.mp3`, `red-2.mp3`, `red-3.mp3` (10 kB cada uno) | Fútbol: el balón entra en la red (una de las tres al azar) | **usado** |
| «Pop» de interfaz | `puzzle-game-ui-pop-04/Puzzle_Game_UI_Pop_04.wav` | `public/sounds/pop.mp3` (5 kB) | Cualquier botón o enlace de la interfaz; abrir y cerrar fichas (más agudo y más grave); cambio de día/noche | **usado** |

## Música — toda junta en `public/musica/`

Cada pista está una sola vez y la usan desde ahí el mundo que toque y la gramola de la casa del árbol. La gramola pone todas las que haya en la carpeta (la de Navidad, solo dentro de las fechas): basta con dejar un MP3 nuevo y volver a arrancar Vite. Las convierten `tools/assets/twisted_sounds.py`, `cosmic_sounds.py` y `navidad_sonidos.py`; la del jardín japonés no sale de ningún script.

| Archivo | Original | Dónde suena |
|---|---|---|
| `jardin-japones.mp3` | El `Japan.mp3` que estaba en la raíz del repositorio (era idéntico y se ha quitado de allí) | Jardín japonés de The Living World |
| `navidad.mp3` | «Christmas» (AudioCopper) | The Living World, del 10 de diciembre al 6 de enero |
| `vals-de-cuento.mp3` | «Mysterious Fairy Tale Waltz» (ereymusic) | The Twisted Moon, `?musica=1` (por defecto) |
| `caja-misteriosa.mp3` | «Curious Mystery Box» (SCOREWIZARDS) | The Twisted Moon, `?musica=2` |
| `caja-de-musica.mp3` | «Quirky Music Box» (AudioAgent) | The Twisted Moon, `?musica=3`, y el tocadiscos del taller |
| `energia-solar.mp3` | «Solar Energy Pixels» (PremiumBeat) | Gramola de la casa del árbol (fue la `?musica=1` del mundo 3 hasta el bloque G) |
| `espacio-tranquilo.mp3` | «Chill Ambient Space» (trickytwoaudio) | Gramola (fue la `?musica=2` del mundo 3) |
| `ambiente-espacial.mp3` | «Space Ambient» (alexshulgin) | Gramola (fue la del mundo 3 por defecto) |
| `conduccion-nocturna.mp3` | «Night Drive Synthwave» | The Cosmic Lab, `?musica=1` (por defecto) |
| `noche-galactica.mp3` | «Galactic Night Drive» | The Cosmic Lab, `?musica=2` |

## Modelos

| Recurso | Archivo origen (`assets-externos/modelos/`) | Triángulos | Optimizado en el repo | Dónde se usa | Estado |
|---|---|---|---|---|---|
| «Small Country House with Green Roof and Fireplace» (stdgaris) | `small-country-house-…/cottage house.blend` | 142.176 | `public/models/living/buildings/casa-campo.glb` (≈5.200 triángulos, 91 kB) | Casa del proyecto 1 | **en uso** (objetivo 18) |
| «Small House with Red Roof and Chimney» (stdgaris) | `small-house-with-red-roof-…/red house.blend` | 92.186 | `public/models/living/buildings/casa-roja.glb` (≈5.200, 85 kB) | Casa del proyecto 3 | **en uso** (objetivo 18) |
| «Small House with Blue Roof» (stdgaris) | `small-house-with-blue-roof/forest house.blend` | 142.378 | `public/models/living/buildings/casa-bosque.glb` (≈5.200, 85 kB) | Casa del proyecto 2 | **en uso** (objetivo 18) |
| «Compact Residence with Dual Contemporary Balconies» (stdgaris) | `compact-residence-…/red and blue house.blend` | 96.652 | `public/models/living/buildings/casa-balcones.glb` (≈5.200, 85 kB) | Casa del proyecto 4 | **en uso** (objetivo 18) |
| «Island Cabin with Outdoor Seating» (stdgaris) | `island-cabin-…/japanese house.blend` | 543.738 | `public/models/living/buildings/casa-te.glb` (≈5.200, 94 kB) | Casa de té del jardín japonés | **en uso** (objetivo 18) |
| «Elegante cabina con techo rojo» (stdgaris) | `elegant-cabin-with-red-roof/pink house.blend` | 13.9K pol. | `public/models/living/buildings/casa-rosa.glb` (5.200 triángulos, 92 kB) | Casa del proyecto 5 | **en uso** (C3; reconvertida en C5) |
| «Residencia en miniatura con techo rojo y marrón» (stdgaris) | `miniature-residence-with-red-and-brown-roof/orange house.blend` | 46.8K pol. | `public/models/living/buildings/casa-naranja.glb` (5.200 triángulos, 85 kB) | Casa del proyecto 6 | **en uso** (C3; reconvertida en C5) |
| «Cartoon village water well structure» (slabdsgn) | `cartoon-village-water-well-structure/9. Well.blend` | 14.036 con modificadores | `public/models/living/buildings/pozo.glb` (4.800, 79 kB) | Pozo de la plaza | **en uso** (C5, 3-12-2026) |
| «Stylized cartoon lighthouse on sandy isle» (slabdsgn) | `stylized-cartoon-lighthouse-on-sandy-isle/6.blend` | 203.520 con subdivisión | `public/models/living/sea/faro.glb` (3.218, 56 kB) | Faro de la costa norte | **en uso** (C5) |
| «Cartoon toy boat with rafts» (slabdsgn) | `cartoon-toy-boat-with-rafts/18. Boat.blend` | 122.872 con subdivisión | `public/models/living/sea/velero.glb` (2.588, 46 kB) | Velero del horizonte | **en uso** (C5) |
| «Antique jewel small opulent chest with gold coins» (slabdsgn) | `antique-jewel-small-opulent-chest-with-gold-coins/chest 4.blend` | 872.380 con modificadores | `public/models/living/sea/cofre.glb` y `cofre-tapa.glb` (3.800, 62 kB) | Cofre del secreto «Paseo por la orilla» | **en uso** (C5) |
| «Pink and orange starfish pair» (slabdsgn) | `pink-and-orange-starfish-pair/9. Starfish.blend` | 105.346 con subdivisión | `public/models/living/sea/estrella-1.glb` y `estrella-2.glb` (900 cada una, 16 kB) | Estrellas de la orilla y el rastro | **en uso** (C5) |
| «Cartoon shells duo» (slabdsgn) | `cartoon-shells-duo/13. Sea Shell.blend` | 77.826 con subdivisión | `public/models/living/sea/concha-1.glb` y `concha-2.glb` (332 cada una, 6 kB) | Conchas de la orilla | **en uso** (C5) |
| «Torii Gate» (mrfauzi) | `torii-gate/Torii Gate.blend` (+ fbx, obj) | 24.286 | `public/models/living/buildings/torii.glb` (≈1.200, 22 kB) | Entrada del jardín japonés | **en uso** (objetivo 18) |
| «Basketball 3D Icons» (twinstd) | `basketball-3d-icons/05_Basketball.glb` (+ blend, obj) | 108.332 | `public/models/living/court/canasta.glb` (2.200, 72 kB) | Canasta de la pista, con la red aparte | **en uso** (objetivo 18) |
| «Court Net» (spacepixelcreative) | `court-net/Pickleball Net.glb` | — | — | Ninguno | **no se usa**: es una red de pickleball; la valla de la pista se hace a mano |
| «World Cup Trophy Football» (adimaskur48) | `world-cup-trophy-football/World Cup Trophy.glb` (+ blend, fbx, obj) | 228.848 | `public/models/living/buildings/trofeo.glb` (4.498, 60 kB) | Trofeo del templete del campo de fútbol | **en uso** (objetivo 18) |
| «Cartoon treehouse with ladder access» (permadicreative) | `cartoon-treehouse-…/Treehouse.glb` (+ fbx, obj) | 229.138 | `public/models/living/buildings/casa-arbol.glb` (7.000, 231 kB) | Casa del árbol de Sobre mí | **en uso** (objetivo 18) |
| «Small observatory with telescope dome» (kerismaker) | `small-observatory-…/OBSERVATORY.glb` (+ blend) | 32.208 | `public/models/living/buildings/observatorio.glb` (5.999, 150 kB) | Edificio del observatorio | **en uso** (objetivo 18) |
| «Orange and White Koi» (TurboSquid) | `orange-and-white-koi/[BLEND] koi_fish/koi_fish.blend` (+ fbx, obj) | 8.224 | `public/models/living/buildings/koi.glb` (≈420, 7 kB) | Kois del estanque del jardín, solo la forma | **en uso** (objetivo 18) |
| «Stylized Arched Road Bridge with Railings» (TurboSquid) | `stylized-arched-road-bridge-…/[BLEND] road_bridge/road_bridge.blend` (+ fbx, obj) | 160.272 | — | Ninguno | **no se usa** (objetivo 19): es un puente de carretera con bolardos y sin barandillas; el puente del jardín va hecho a mano |
| «Japan Lamp» (nixxdsgn) | `japan-lamp/Lamp.glb` (+ obj) | 148.248 | `public/models/living/buildings/farol-japones.glb` (≈900, 12 kB) | Faroles del jardín | **en uso** (objetivo 18) |

Añadido el 14-11-2026 (objetivo 18): «Animated Bluebird with Feathery Wings», `animated-bluebird-with-feathery-wings/` (ZIP de 123 MB: `.blend`, FBX por animación, OBJ y texturas de 4K). 3.642 caras, esqueleto de 354 huesos, 11 animaciones. **En uso**: los pájaros del planeta (`public/models/living/fauna/pajaro.glb`, 720 triángulos, 74 kB; `tools/assets/bird.py`).

En uso desde el objetivo 18, apartado 5: «Basketball 3D Icons» (`basketball-3d-icons/05_Basketball.glb`) es la canasta de la pista (`public/models/living/court/canasta.glb`, 2.200 triángulos; `tools/assets/hoop.py`). Sonidos de baloncesto: no hay recurso; siguen sintetizados.

En uso desde el objetivo 18, apartado 7 (`public/models/living/buildings/`, `tools/assets/buildings.py`): las cuatro casas de stdgaris de los proyectos, «Cartoon treehouse with ladder access», «Small observatory with telescope dome» y «World Cup Trophy Football». Triángulos finales, en `docs/ESTADO.md` (apartado 7).

Ya en uso desde antes (no están en la lista de este objetivo): los cinco árboles y arbustos de slabdsgn
(`public/models/living/flora/*.glb`).

## Avisos del inventario

- Varios modelos pesan bastante más de lo que dice su ficha: «Japan Lamp» tiene 148.000 triángulos (no 10.000),
  el observatorio 32.000 (no 15.900), el puente 160.000 (no 40.100) y la cabaña de la isla 544.000. Todos se
  abren y se pueden simplificar; solo cambia cuánto hay que reducir.
- Las cinco casas, el torii, la canasta, el trofeo, la casa del árbol, el observatorio y el farol vienen con
  materiales de color liso, sin texturas: se pueden pasar a la paleta del mundo sin perder nada. El koi y el
  puente traen texturas realistas, que no se usarán (color plano, como se pidió).
- No hay sonido de **bote de balón de baloncesto, aro ni red de canasta** entre los recursos: para el bloque 6
  hará falta descargarlos (hoy esos tres son sintetizados).
- Solo hay pasos grabados sobre **hierba**. Sobre camino, piedra, madera, arena y agua los pasos siguen
  siendo los sintetizados.

## Mundo 2 · The Twisted Moon (objetivo 21)

Originales en `assets-externos/mundo2/` (fuera de git). Conversión de modelos: `tools/assets/twisted.py`.

| Recurso | Archivo origen | Triángulos | Optimizado en el repo | Dónde se usa | Estado |
|---|---|---|---|---|---|
| «Big ben landmark clock tower» (slabdsgn) | `big-ben-landmark-clock-tower/1.gltf` (+ blend) | 116.080 (114.424 sin las agujas) | `public/models/twisted/torre.glb` (7.600, 127 kB) | Torre del reloj, en la cima | **retirado** (objetivo 22): la torre es ahora propia, de piedra, hecha a mano (`tower.js`); `torre.glb` ya no está en `public/` |
| «Stylized Treehouse Cottage» (TurboSquid) | `stylized-treehouse-cottage/[FBX] House FBX/House FBX.FBX` (+ obj, texturas) | 6.001 (5.245 sin la peana) | `public/models/twisted/casa-tronco.glb` (3.600, 100 kB) | Casa sobre tronco: «Sobre mí» | **en uso** (C1), sin pulir: colores leídos de su textura, cara a cara |
| «Whimsical Toon Cottage with Stone Roof» (TurboSquid) | `whimsical-toon-cottage-…/[BLEND] cartoon_house_v2/cartoon_house_v2.blend` (el FBX viene en texto y Blender no lo lee) | 13.760 (54.320 con sus modificadores) | `public/models/twisted/casita.glb` (5.000, 103 kB) | Casita de abajo | **en uso** (C2): pintada a mano en la conversión (pizarra morada, piedra clara, carpintería oscura, ventanas encendidas), sin su textura |
| «Greenhouse» (spacepixelcreative) | `greenhouse/Green House.glb` (+ blend, obj, png) | 102.396 en 44 piezas | — | — | **no se usa** (C2): probado a 5.000 triángulos, es una caja de cristal opaco sin plantas y en una sola malla de colores planos su cristal no puede ser translúcido. El invernadero del juego es el hecho a mano |
| «Stylized Fern Plant» (TurboSquid) | `stylized-fern-plant/[BLEND] carton_fern/carton_fern.blend` | 6.336 | `public/models/twisted/helecho.glb` (1.400, 41 kB) | Helechos (90, con instancias, teñidos por copia) | **en uso** (C2): las hojitas son geometría, no tarjetas; sirve con colores planos |
| «Mysterious Fairy Tale Waltz» (ereymusic) | `mysterious-fairy-tale-waltz/*.wav` (97 s) | — | `public/musica/vals-de-cuento.mp3` (bucle de 95 s, estéreo, 1.143 kB) | Música del mundo 2, por defecto (`?musica=1`) | **en uso** (C3) |
| «Curious Mystery Box» (SCOREWIZARDS) | `curious-mystery-box/*_loop.wav` (162 s; la versión en bucle, con melodía) | — | `caja-misteriosa.mp3` (bucle de 159 s, 1.913 kB) | `?musica=2` | **en uso** (C3) |
| «Quirky Music Box» (AudioAgent) | `quirky-music-box/…/Quirky Music Box.wav` (210 s; no trae bucle con melodía: la entera) | — | `caja-de-musica.mp3` (bucle de 208 s, 2.493 kB) | `?musica=3` | **en uso** (C3) | Además, el disco del tocadiscos del taller (C4).
| «Crickets Night Ambience Loop» (OhmLab) | `crickets-night-ambience-loop/…/*.wav` (337 s) | — | `grillos-noche.mp3` (bucle de 22 s, mono, 182 kB) | Grillos de fondo del mundo 2 | **en uso** (C3) |
| «Classic Clock Tower Chime» (HollywoodEdge) | `classic-clock-tower-chime/*.wav` (62 s) | — | `campanada.mp3` (la primera, con 4,2 s de resonancia; 43 kB) | Campanadas de la torre | **en uso** (C3) |
| «Magic Sparkle Twinkle Shimmer» (AetherFX) | `magic-sparkle-twinkle-shimmer/…/*.wav` (cuatro) | — | `destello-1…4.mp3` (2 s, 21 kB cada uno) | Destello al usar algo y junto a setas y luciérnagas | **en uso** (C3) |
| «Wooden Bridge Footsteps» (FxProSound) | `wooden-bridge-footsteps/03447 wooden stairs climbing.wav` (12 s, 20 golpes regulares) | — | `pasos-madera.mp3` (diez pasos, uno por casilla de 0,6 s; 61 kB) | Pasos en puentes y pasarelas | **en uso** (C3); **pendiente del oído de David** |
| «Owl Hoot 1» (HollywoodEdge) | `owl-hoot-1/*.wav` (7 s) | — | `buho.mp3` (3,75 s, 31 kB) | Búho lejano, cada 25–60 s | **en uso** (C3) |

## Mundo 3 · The Cosmic Lab (objetivo 26)

Originales en `assets-externos/mundo3/` (fuera de git; movidos de Descargas el 21-11-2026, cada ZIP con su carpeta). Conversión de modelos: `tools/assets/cosmic.py`; de sonido: `tools/assets/cosmic_sounds.py` (las dos con Blender 5.0; no hay ffmpeg). Vista previa de los modelos: `tools/assets/preview.py`.

| Original | Archivo de partida | Triángulos | Sale | Uso | Estado |
|---|---|---|---|---|---|
| «Futuristic research laboratory equipment collection» (TurboSquid) | `[BLEND] sci_fi_medical_scanner` | 16.456 (65.824 con modificadores) | `public/models/cosmic/escaner.glb` (3.600, 67 kB) | Máquina de Dosia | **en uso** |
| ídem | `[BLEND] sci_fi_control_panel` | 24.697 (88.127) | `consola.glb` (2.434, 62 kB) | Máquina de Epidos | **en uso** |
| ídem | `[BLEND] sci_fi_control_panel_v2` | 16.554 (55.944) | `consola-doble.glb` (2.393, 65 kB) | Máquina de Chuchómetro | **en uso** |
| ídem | `[BLEND] sci_fi_speciman_container_full` | 8.948 (34.232), sin la figura ni el cristal | `capsula.glb` (3.000, 74 kB) | Máquina de la app de viajes | **en uso** |
| ídem | `[BLEND] sci_fi_alien` (la figura suelta) | — | — | — | no se usa |
| «Cartoon satellite dish with waves» (monstersvisual) | `[8] Satellite Dish Icon.obj` | 286.848 (sin las ondas, 284.928) | `antena.glb` (5.599, 95 kB) | La antena | **en uso** |
| «Purple crystal cluster» (Creasheeps) | `Diamond.obj` | 4.300 | `cristal.glb` (900, 22 kB) | Cristales: 12 en el llano y 70 lejos, con instancias | **en uso** |
| «Coral reef» (spacepixelcreative) | `Coral Reef.glb` | 23.792 (13.424 sin las piedras) | `coral.glb` (1.900, 51 kB) | Corales: 11 en el llano y 46 lejos, con instancias | **en uso** |
| «25 Alien» (aportado por David, en la raíz del repositorio) | `25 Alien.glb` (14 piezas, 36.376 vértices, 1.413 kB; sin esqueleto ni animaciones) | — | `alien.glb` (13.322 triángulos, 104 kB; `tools/assets/alien.mjs`) | El alien del llano: saluda y levanta al astronauta con un rayo | **en uso** |
| «Solar Energy Pixels» (PremiumBeat) | `pixels-of-solar-energy_main-full.wav` (148 s; trae además bucles, cortes y pistas sueltas) | — | `public/musica/energia-solar.mp3` (bucle de 146 s, 1.749 kB) | Música, `?musica=1` | **en uso** |
| «Chill Ambient Space» (trickytwoaudio) | `Maxvic - Atmospheric Calm Rhytm.wav` (135 s) | — | `espacio-tranquilo.mp3` (1.588 kB) | `?musica=2` | **en uso** |
| «Space Ambient» (alexshulgin) | `alexshulgin_space-ambient_main.wav` (114 s; había una copia en la raíz del repositorio, quitada al juntar la música) | — | `ambiente-espacial.mp3` (1.335 kB) | Música, por defecto (`?musica=3`) | **en uso** |
| «Cartoon Sci-Fi Power Up» | `Cartoon Sci-Fi Power Up.wav` (1,5 s) | — | `encendido.mp3` (15 kB) | Arranque de una máquina | **en uso** |
| «Futuristic Sci-Fi Energy Beams» | `EnergyDistort GFX021601.wav` (8,7 s) | — | `rayo.mp3` (los primeros 2,6 s; 27 kB) | El rayo | **en uso** |
| «Futuristic Sci-Fi Machine Hum» | `el_reactor_hum_09_hpx.wav` (20 s) | — | `zumbido.mp3` (bucle de 9 s, 79 kB) | Zumbido con alguna máquina encendida | **en uso** |
| «Sci-Fi Lava Planet Background Ambience Loop 1» | `…Loop 1.wav` (6,9 s) | — | `ambiente.mp3` (bucle de 4,3 s, 41 kB) | Ambiente, muy bajo | **en uso** |
| «Cartoon Jump Boing» | `Jump Sound.wav` (0,7 s) | — | `salto.mp3` (6 kB) | El salto, muy bajo | **en uso** |
| «Telemetry Radio Transmission Type Beeps» | `…OCP-1447-032.wav` (65 s) | — | `antena.mp3` (los primeros 3,2 s; 26 kB) | Al usar la antena | **en uso** |

Peso: modelos, 446 kB (siete GLB); sonido, 4.865 kB con las tres músicas (de ellas solo se descarga la elegida: con la 3, la de por defecto, unos 1,53 MB).

## Mundo 3 · «Lo que me apasiona» (bloque G)

Originales en `assets-externos/modelos/`, `assets-externos/sonidos/` y `assets-externos/musica/` (fuera de git; copiados de Descargas el 15-12-2026, cada ZIP con su carpeta). Mismo canal que el resto del mundo 3: modelos con `tools/assets/cosmic.py` (una sola malla con colores por vértice, sin texturas) y sonido con `tools/assets/cosmic_sounds.py`.

| Original | Archivo de partida | Triángulos | Sale | Uso | Estado |
|---|---|---|---|---|---|
| «Colorful retro arcade cabinet» (slabdsgn) | `17 Arcade.gltf` | 42.076 | `public/models/cosmic/recreativa.glb` (2.400, 40 kB) | Las cuatro máquinas de los recreativos, con instancias | **en uso** |
| «Cartoon popcorn bucket» (slabdsgn) | `18. Popcorn .gltf` (70 piezas, 20 MB) | 849.216 | `palomitas.glb` (1.600, 28 kB) | El cubo de palomitas del autocine | **en uso** |
| «Vintage film projector camera» (slabdsgn) | `15. Movie Camera.glb` | 2.040 | `proyector.glb` (1.800, 31 kB) | El proyector de la caseta del autocine | **en uso** |
| «Doghouse with bone sign» (Krafted) | `17.Kennel.glb` | 9.672 | `caseta.glb` (2.200, 36 kB) | La máquina de Chuchómetro | **en uso** |
| «Blacksmith Anvil with Forging Hammer» (spacepixelcreative) | `Anvil.glb` (trae también FBX, OBJ y una textura de 9 MB que no se usa) | 44.064 | `yunque.glb` (1.600, 26 kB) | La máquina de Epidos | **en uso** |
| «Stage spotlight with barn doors» (Krafted) | `14.Spotlights.glb` | 53.934 | `foco.glb` (1.600, 26 kB) | Los dos focos de la noche de estreno | **en uso** (solo en la temporada) |
| «Film Projector Running» | `Old Retro Movie Projector 2.wav` (56 s) | — | `public/sounds/cosmic/proyector.mp3` (bucle de 10 s, mono, 87 kB) | Junto a la caseta del autocine, con atenuación por distancia | **en uso** |
| «Arcade Ambience» | `Arcade Game Room Ambience.wav` (70 s) | — | `recreativos.mp3` (bucle de 18 s, mono, 151 kB) | Dentro de la cúpula de los recreativos | **en uso** |
| «Arcade Win» | `Arcade Win.wav` (2 s) | — | `ganar.mp3` (25 kB) | Récord nuevo al acabar una partida en los recreativos | **en uso** |
| «Arcade Lose» | `Arcade Lose.wav` (2,8 s) | — | — | Ya no se usa: el final de partida suena con el pack de 8 bits (bloque J) | sin uso |
| «Crowd Cheering and Applauding» | `Crowd Cheering and Applauding.wav` (43 s) | — | `aplausos.mp3` (7 s, 71 kB) | Final de la alfombra roja (noche de estreno) | **en uso** (solo en la temporada) |
| «Night Drive Synthwave» | `night-drive-synthwave_main-full.wav` (168 s; trae además bucles, cortes y pistas sueltas) | — | `public/musica/conduccion-nocturna.mp3` (bucle de 138 s, 1.653 kB) | Música del mundo 3, `?musica=1` (por defecto) | **en uso** |
| «Galactic Night Drive» | `Space People.wav` (235 s) | — | `public/musica/noche-galactica.mp3` (los primeros 140 s, en bucle; 1.653 kB) | Música del mundo 3, `?musica=2` | **en uso** |

Peso: modelos, 187 kB (seis GLB); sonido, 393 kB; música, 3.306 kB (solo se descarga la elegida, 1,65 MB). Las tres músicas de antes del mundo 3 se quedan en `public/musica/` para la gramola de la casa del árbol.

Los guiños (G10 y bloque H) no añaden archivos: el despacho, el sofá, la tele, el trigo, la arena, el teseracto, el póster, el vaso y la luna donut se hacen con código; el alien del despacho y del sofá es el del mundo 3, y Woody y el astronauta usan clips que ya estaban en sus GLB. Sus siete sonidos (público, trueno, lluvia, tele, propulsor, libro y naranja) se sintetizan en `src/audio/engine.js`. Lo único que se descarga aparte es el teseracto, 7,1 kB de JavaScript (3,3 kB comprimido), y solo al entrar en él.

## Mundo 3 · Pulido (bloque I)

Originales en `assets-externos/modelos/` y `assets-externos/sonidos/` (fuera de git; copiados de Descargas el 16-12-2026, cada ZIP con su carpeta). Mismo canal que el bloque G.

El conversor de modelos (`tools/assets/cosmic.py`) cambia en este bloque:

- Antes etiquetaba cada material creando uno nuevo y vacío, así que todo modelo sin pintor propio salía del gris por defecto de Blender. Ahora etiqueta una copia y conserva el color.
- La reducción de triángulos ya no se hace sobre la malla unida, sino pieza a pieza y por material, con el presupuesto repartido según la superficie de cada pieza. Así una caja grande queda entera y las rayas del cubo de palomitas no se funden con el rojo.
- Se han vuelto a convertir los seis GLB del bloque G. `npm run colores` comprueba que cada GLB de `public/models/cosmic/` (menos el alien, que va con textura) tiene más de un tono.
- `tools/assets/preview.py` pinta ahora con Workbench, porque en Blender 5 el material de vista previa salía gris.

| Original | Archivo de partida | Triángulos | Sale | Uso | Estado |
|---|---|---|---|---|---|
| «Cartoon box office ticket booth» (Krafted) | `10.Box Office.glb` | 86.338 (65.958 sin el cristal ni las letras) | `public/models/cosmic/taquilla.glb` (2.598, 43 kB) | La caseta del proyector del autocine. Sin el cristal (un plano muy subdividido que se rompía al reducirlo) ni el rótulo «BOX OFFICE»; repintada: cuerpo violeta, base y marcos violeta oscuro, adornos lima y mostrador turquesa | **en uso** |
| «Red carpet rope barrier» (Krafted) | `13.Cinema Barrier.glb` | 39.476 | `cordon.glb` (936, 16 kB) | El cordón de la cola de la caseta | **en uso** |
| «Rain and Rolling Thunders Loop» | `21843 rain and rolling thunders loop-full.wav` (69 s) | — | `public/sounds/cosmic/tormenta.mp3` (el tramo de los truenos, de 14 a 34 s, en bucle de 20 s, mono, 167 kB); `public/audio/halloween/trueno-1.mp3` y `trueno-2.mp3` (dos truenos sin la lluvia, 45 y 68 kB, con `tools/assets/halloween_sonidos.py`) | La tormenta del túnel; truenos lejanos en Halloween | **en uso** |
| «Old TV Switch On and Off with Hum and Buzz» | `TELEVISION-SWITCH-ON_6EXT8-11296.wav` (20,8 s) | — | `tele-encender.mp3` (los primeros 2,6 s, 27 kB) y `tele-zumbido.mp3` (bucle de 8 s desde el segundo 6, 70 kB) | La tele del sofá | **en uso** |
| «Rustling leaves mimic walking through wheat» | `Veg Bush Artificial Plant Shaking With Hand Rustling.wav` (5,5 s) | — | `trigo.mp3` (bucle de 2,6 s, 27 kB) | Cruzar el campo de trigo | **en uso** |

Peso: modelos, 59 kB (dos GLB); sonido, 291 kB.

## Mundo 3 · Segunda vuelta (bloque J)

Originales en `assets-externos/sonidos/` y `assets-externos/musica/` (fuera de git; copiados de Descargas el 16-12-2026, cada ZIP con su carpeta). Mismo canal que los bloques G e I: `tools/assets/cosmic_sounds.py` con Blender. La taquilla y el cordón de Krafted ya entraron en el bloque I y se reutilizan tal cual (el cordón pasa a ser también el de la alfombra roja).

| Original | Archivo de partida | Sale | Uso | Estado |
|---|---|---|---|---|
| «Cute Cartoon Alien Talking Gibberish 2» | `Cartoon Cute Alien Conversation.wav` (8,8 s, estéreo) | `public/sounds/cosmic/alien-voz.mp3` (mono, 89 kB) y la lista de sus frases (de 0,35 a 1,3 s, cortadas por los valles de volumen) en `soundData.json` | La voz del alien al recibirte: frases sueltas al azar, cada una con otro tono | **en uso** |
| «Silent Movie Piano» | `Silent Movie Piano [vintage].wav` (146 s; el ZIP trae también la versión limpia y los MP3) | `public/musica/piano-cine-mudo.mp3` (entera, mono, 64 kbps, 1.168 kB) | La música de los cortos del autocine; solo se descarga al acercarse a la pantalla | **en uso** |
| «8-bit Retro Video Game Sound Effects Pack» (34 clips) | `Mountain Audio - 8-bit RVG Sfx (1…34).wav` | 15 clips en `public/sounds/arcade/` (mono, de 1,5 a 17 kB; 93 kB en total) | Los cuatro juegos de las recreativas; se descargan al abrir uno | **en uso** (15 de 34) |

Los clips de 8 bits solo vienen numerados. Se han elegido midiendo su forma (duración, si el tono sube o baja, si es ruido o tono), no escuchándolos:

| Clip | Forma | Archivo | Para qué |
|---|---|---|---|
| 2 | 0,21 s, barrido que sube | `salto.mp3` | Saltar |
| 3 | 0,27 s, sube a saltos | `captura.mp3` | Woody se come un gato asustado |
| 4 | 0,24 s, ruido | `patada.mp3` | Patada que entra; invasor destruido |
| 5 | 0,14 s, ruido | `golpe.mp3` | Puñetazo que entra |
| 6 | 0,06 s, dos notas que bajan | `come.mp3` | Woody se come un hueso pequeño |
| 7 | 0,21 s, baja una octava y otra | `disparo.mp3` | Disparo del cohete |
| 8 | 0,09 s, tono grave seco | `bloqueo.mp3` | Golpe parado con el bloqueo |
| 9 | 0,19 s, notas sueltas | `escudo.mp3` | Un trozo de escudo que se rompe |
| 11 | 0,25 s, tono agudo fijo | `moneda.mp3` | Empezar partida |
| 21 | 1,1 s, ruido largo | `explosion.mp3` | El cohete alcanzado |
| 22 | 0,9 s, barrido largo que sube | `especial.mp3` | Golpe especial |
| 25 | 0,9 s, sube hasta muy agudo | `mejora.mp3` | Hueso grande |
| 27 | 1,1 s, baja desde muy agudo | `fin.mp3` | Fin de partida |
| 29 | 1 s, escalón que sube | `asalto.mp3` | Asalto ganado; oleada superada |
| 32 | 1,5 s, dos notas que bajan | `vida.mp3` | Perder una vida |

Peso: sonido, 182 kB; música, 1.168 kB.

## Mundo 3 · Circuito (bloque K)

Originales en `assets-externos/modelos/` y `assets-externos/sonidos/` (fuera de git; copiados de Descargas el 16-12-2026, cada ZIP con su carpeta).
- El cono va por el canal de siempre, `tools/assets/cosmic.py`.
- El coche tiene su propio script, `tools/assets/deportivo.py`. Las cuatro ruedas tienen que salir sueltas y con el pivote en el eje, y en el original cada eje es una sola pieza con las dos ruedas, así que el script la corta por la mitad. Además:
  - quita el suelo de la escena y dos tiras de luz que el original estira 355 m por error;
  - aclara un poco el negro puro y el cristal, que salían como agujeros;
  - reparte los triángulos por superficie.
- Sale un GLB con cinco nodos: `carroceria` y `rueda-di`, `rueda-dd`, `rueda-ti` y `rueda-td` (delantera o trasera, izquierda o derecha). Mira a +z, con las ruedas apoyadas en y = 0.
- Los sonidos van por `tools/assets/cosmic_sounds.py`.
- `npm run colores` da 8 tonos en el coche y 2 en el cono.

| Original | Archivo de partida | Triángulos | Sale | Uso | Estado |
|---|---|---|---|---|---|
| «Red racecar with white stripes» (Unerispace) | `Racing Car.glb` (también OBJ y FBX) | 443.776 | `public/models/cosmic/deportivo.glb` (13.616: carrocería 11.136 y cada rueda 620; 217 kB; 2,04 m de largo, radio de rueda 0,13 m) | El coche del circuito | **en uso** |
| «Orange traffic cone with black stripes» (slabdsgn) | `12.gltf` (trae dos conos, uno de pie y otro volcado, y unas bolitas) | 74.540 el de pie | `cono.glb` (897, 15 kB) | Los conos de la chicane | **en uso** |
| «Car Engine Loop» (TibaSFX) | `car engine loop.wav` (5 s, estéreo) | — | `public/sounds/cosmic/motor.mp3` (bucle de 4 s, mono, 38 kB) | El motor; el tono y el volumen siguen a las revoluciones | **en uso** |
| «Tires Screeching» (Mountain Audio, 3 clips) | `Tires Screeching - Sound (1…3).wav` (de 1,9 a 2,3 s) | — | `chirrido.mp3` (el clip 3 en bucle de 1,4 s, 18 kB), `frenazo-1.mp3` y `frenazo-2.mp3` (16 kB cada uno) | El chirrido sigue al deslizamiento; los frenazos, a las frenadas fuertes | **en uso** |
| «Car Crash and Spin with Tire Screech» (Sound-Ideas) | `AutoCrash CRB01_09_2.wav` (1,7 s) | — | `choque.mp3` (mono, 18 kB) | Los choques, con el volumen según el golpe | **en uso** |

Peso: modelos, 232 kB (dos GLB); sonido, 107 kB.

## Navidad · The Living World (bloque N)

Originales en `assets-externos/navidad/` (fuera de git; descomprimidos desde Descargas el 14-12-2026, cada ZIP en su carpeta). Conversión de modelos: `tools/assets/navidad.py`; de sonido: `tools/assets/navidad_sonidos.py` (las dos con Blender 5.0; el importador de FBX de Blender 5 falla con las luces del archivo y el script lo sortea). Solo se descargan del 10 de diciembre al 6 de enero.

| Original | Archivo de partida | Triángulos | Sale | Uso | Estado |
|---|---|---|---|---|---|
| «Cartoon Christmas Tree with Ornaments» (Krafted) | `1 Christmas Tree.blend` | 234.964 | `public/models/living/navidad/arbol.glb` (3.973, 92 kB; cuerpo y luces por separado, sin peana) | El árbol junto a la plataforma del cohete | **en uso** |
| «Winter Sled with Snow» (slabdsgn) | `15. SLED.blend` | 228.828 | `trineo.glb` (1.012, 17 kB; sin las bolas de nieve sueltas; enderezado, porque en el .blend venía girado 40° y ladeado para la foto) | El trineo de la colina del noroeste | **en uso** |
| «Friendly Santa in Sleigh» (RakataStudio) | `2 naik sledge sambil dadah.fbx` (con esqueleto) | 10,2 millones de polígonos, según la ficha | `papa-noel.glb` (14.600, 242 kB; el cuerpo y el antebrazo que saluda por separado, sin esqueleto) | Papá Noel al despegar | **en uso** |
| «Cold Wind Winter Ambience Loop» | `Cold Wind Winter Ambience Loop.wav` (120 s) | — | `public/audio/navidad/viento.mp3` (bucle de 18 s, 132 kB) | Viento de fondo, bajo | **en uso** |
| «Distant Sleigh Bells» | `Distant Sleigh Bells.wav` (31 s) | — | `campanas.mp3` (7 s, 71 kB) | Cascabeles de Papá Noel | **en uso** |
| «Crunchy Snow Slide 1» | `Crunchy Snow Slide 1.wav` (0,8 s) | — | `deslizamiento.mp3` (7 kB) | El trineo sobre la nieve y los choques con los caballones | **en uso** |
| «Snow Footsteps Loop» | `Snow Footsteps Loop.wav` (4,9 s) | — | `pasos-nieve.mp3` (cuatro pisadas de 0,2 s cortadas desde su golpe; las dos dobles de la grabación se descartan; 10 kB) | Pasos sobre la nieve | **en uso** |
| «Christmas» (AudioCopper) | `christmas-audiocopper/Full Track.wav` (67 s; el ZIP trae también un MP3 y un «Read Me.pdf» de agradecimiento, sin licencia escrita) | — | `public/musica/navidad.mp3` (bucle de 65 s, estéreo, 778 kB) | Música de fondo del pueblo en Navidad; se va junto al jardín japonés y calla con la gramola o una narración | **en uso** |

Peso: modelos, 352 kB (tres GLB); sonido, 233 kB. Con el trozo de código, unos 610 kB en total.
