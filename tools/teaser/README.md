# Rodaje del teaser

Graba los planos del teaser con la web de verdad, sin ventana y sin sonido. Solo funciona en desarrollo: nada de esto entra en la build.

```sh
node tools/teaser/rodar.mjs                       # todos los planos, vertical y horizontal
node tools/teaser/rodar.mjs --solo 03,08          # solo esos planos
node tools/teaser/rodar.mjs --formato vertical    # solo un formato
node tools/teaser/rodar.mjs --prueba /tmp/prueba  # tres fotogramas por toma en vez del vídeo, para ajustar encuadres
```

Deja en `teaser/` (fuera de git) un MP4 por plano y formato (H.264, 60 fps, CRF 14) y una hoja de contactos por formato. Necesita Chrome y ffmpeg.

## Cómo funciona

- `rodar.mjs` levanta su propio servidor de desarrollo en el puerto 5197, abre cada plano en una página nueva y lo cierra todo al acabar.
- `reloj.js` se inyecta antes que la web. Al empezar la toma el reloj de la página se para y solo avanza 1/60 s por fotograma, así el movimiento sale igual tarde lo que tarde en pintarse. El plano a cámara lenta avanza 0,4/60 s por fotograma.
- Cada fotograma se pinta al doble de resolución (2160 × 3840 o 3840 × 2160), con sombras de 4096, y ffmpeg lo reduce.
- `planos.mjs` tiene los planos: dónde se coloca cada uno, qué hacen los personajes y por dónde va la cámara en cada formato.
- La escena lee la cámara de `window.__world.film` (solo en desarrollo). Con ella puesta no se pintan los carteles del mundo ni se abren huecos hacia el astronauta. La interfaz de la página no sale porque se copia el lienzo, no la pantalla.
- El look es fijo: sin temporada y en primavera, con la hora de cada plano en su dirección.
