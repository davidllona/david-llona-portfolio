# Salida a producción

Pasos para llevar la rama `estacion-espacial` a `main` y comprobar el despliegue en davidllona.com. Nada de esto se ha hecho todavía.

## Dónde está cada cosa

- Rama de trabajo: `estacion-espacial`, 223 commits por delante de `main` (22-12-2026). `main` es antecesor directo, así que la fusión es un avance rápido, sin conflictos.
- `main` local y `origin/main` están iguales. `estacion-espacial` está subida entera a GitHub (22-12-2026), con los bloques M a S y el orden del proyecto.
- La build tiene dos páginas: el planeta (`index.html`) y la versión rápida sin 3D (`cv/index.html`, servida en `/cv`). Además copia `public/antiguo/`, la web de mayo ya construida, que se sirve en `/antiguo`.
- Vercel despliega `main` en producción y cada rama subida en una vista previa.

## 1. Antes de fusionar, en local

```sh
npm ci
npm run lint        # sin errores (quedan 6 avisos de fast refresh)
npm run fechas      # temporadas: Navidad y Halloween, con los bordes de cada una
npm run escondites  # Halloween: las 13 calabazas se alcanzan andando
npm run marcha-atras  # circuito: la vuelta marcha atrás cuenta en los dos sentidos
npm run build       # genera dist/
```

Pruebas de navegador (tardan; necesitan el servidor de desarrollo en el puerto 5199):

```sh
npx vite --port 5199 --strictPort    # en otra terminal
npm run e2e
```

`npm run e2e` encadena las pruebas y se para en la primera que falle. Las del bloque M van aparte:

```sh
node tests/e2e/carrera-pausa-radio.mjs        # y con «movil»
node tests/e2e/version-rapida.mjs             # /cv en escritorio y móvil, con axe
node tests/e2e/modo-foto.mjs                  # y con «movil»
node tests/e2e/creditos.mjs                   # y con «movil»
```

Sin `.env.local` con las variables de Firebase fallan `triples-remoto.mjs` y `firebase-lectura.mjs`; `npm run e2e` se para en la primera. Las del volumen del audio fallan a veces porque el reloj de audio de Chrome sin ventana apenas avanza: pásalas solas otra vez.

## 2. Subir la rama y revisar la vista previa

```sh
git push origin estacion-espacial
```

Vercel crea una vista previa de la rama. En ella, comprueba lo de la lista del apartado 5. Las variables de Firebase tienen que estar también en el entorno Preview de Vercel; si no, el concurso de triples guarda solo en el navegador.

## 3. Fusionar y publicar

```sh
git switch main
git merge --ff-only estacion-espacial
git push origin main
```

Vercel publica `main` en producción. Si algo sale mal, en Vercel → Deployments se puede promocionar el despliegue anterior. En git, `git revert` del merge no hace falta porque es un avance rápido: basta con volver `main` al commit `3ed5041` y subirlo con `--force-with-lease`, sabiendo que eso reescribe `main`.

## 4. Lo que tienes que hacer tú

### En Vercel

Proyecto → Settings → Environment Variables, en Production y en Preview:

| Variable | Valor |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase → Configuración del proyecto → Tus apps → app web |
| `VITE_FIREBASE_AUTH_DOMAIN` | igual |
| `VITE_FIREBASE_PROJECT_ID` | igual |
| `VITE_FIREBASE_STORAGE_BUCKET` | igual |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | igual |
| `VITE_FIREBASE_APP_ID` | igual |
| `VITE_FIREBASE_APPCHECK_KEY` | clave de sitio de reCAPTCHA Enterprise (opcional; vacía, App Check no se carga) |

- Son variables `VITE_`: se meten en el código al compilar. Después de cambiarlas hay que volver a desplegar.
- Sin las seis primeras, el marcador de triples, los recreativos y el circuito funcionan igual pero guardan solo en el navegador de cada visitante («Solo en este dispositivo»). Eso es lo que pasaba en la vista previa: las variables no estaban en el entorno Preview.
- Ajustes del proyecto:
  - Framework: Vite.
  - Build: `npm run build`.
  - Salida: `dist`.
  - Node: 20 (es la versión con la que se ha probado).
- Dominio: davidllona.com asignado a producción. og:image y twitter:image apuntan a `https://davidllona.com/og-image.png`, así que la vista previa al compartir solo sale bien desde ese dominio.
- Analytics y Speed Insights: el código ya los carga (`@vercel/analytics`, `@vercel/speed-insights`); hay que tenerlos activados en el panel del proyecto.

### En Firebase

- Firestore creado, con tres colecciones que se crean solas con el primer dato:
  - `triples`: el concurso de triples.
  - `arcade`: los récords de los recreativos y del circuito, con el campo `juego` (`palo`, `invasores`, `comehuesos`, `huesos`, `circuito`, `carrera`).
  - `fantasmas`: las carreras grabadas del circuito, para correr contra ellas (nombre, tiempo y la carrera en base64, hasta 60 kB).
- Publicar las reglas y los índices del repo:
  - Comando: `npx firebase-tools deploy --only firestore:rules,firestore:indexes --project david-llona-portfolio`.
  - Qué permiten: leer, y crear con nombre de 3 a 12 caracteres y con la hora del servidor, dentro de los límites de cada juego.
  - Qué prohíben: editar y borrar.
  - Los índices son los de `arcade` (por `juego` y `score`, en los dos sentidos): sin ellos el tablón de los recreativos y del circuito no carga.
  - Mientras no se publiquen, los récords y las carreras grabadas se quedan en el navegador de cada visitante y el circuito dice «Solo en este dispositivo».
- App Check (si usas la clave):
  1. Crea una clave de reCAPTCHA Enterprise para web con los dominios `davidllona.com`, `www.davidllona.com` y, si quieres que las vistas previas también guarden, `vercel.app`.
  2. Regístrala en Firebase → App Check para la app web.
  3. Mira unos días las métricas de App Check en Firestore y, cuando casi todas las peticiones lleguen verificadas, activa la aplicación obligatoria (Enforce) en Firestore.
  4. Con Enforce activado, las peticiones sin token se rechazan y el marcador vuelve a guardar en local.

## 5. Comprobar el despliegue

En escritorio y en el móvil:

- [ ] La portada carga y la consola escribe; «aterrizar» entra en The Living World.
- [ ] «Versión rápida (sin 3D)», en la portada, abre `/cv` (también `/cv/`): archivos, fichas de proyecto, apps y recorrido, sin descargar three.js. `/cv?p=diplomas-3d` y `/cv?tab=apps` se abren directamente y «Ver los tres mundos en 3D» vuelve a la portada.
- [ ] `/robots.txt` responde, deja indexar todo y enlaza `/sitemap.xml`, que también responde.
- [ ] `/antiguo` y `/antiguo/` abren la web de mayo entera, sin 404 en la pestaña de red.
- [ ] Una dirección que no existe (`/no-existe`) enseña la página 404 propia, con sus dos enlaces.
- [ ] El modo foto (P o el menú de Woody) descarga una foto de 1920 × 1080 con davidllona.com en la esquina; en el móvil, «Compartir» abre el menú del sistema.
- [ ] Circuito: con Esc sale la pausa de la carrera, la Q cambia de emisora y los rivales grabados de otros navegadores aparecen con su nombre (eso confirma la colección `fantasmas`).
- [ ] Sin errores en la consola del navegador. Solo pueden faltar `/_vercel/insights` y `/_vercel/speed-insights` en local: en Vercel existen.
- [ ] Del 10 de diciembre al 6 de enero hay nieve, luces y Papá Noel al despegar; fuera de esas fechas, no.
- [ ] El cohete sube a la órbita y viaja a The Twisted Moon y a The Cosmic Lab y vuelve; los planetas de la órbita son las fotos de cada mundo.
- [ ] Concurso de triples: una puntuación aparece en el ranking desde otro navegador (eso confirma que Firestore y App Check están bien).
- [ ] Compartir el enlace (o pasarlo por el depurador de Facebook o el validador de LinkedIn) enseña la imagen de 1200 × 630 y la descripción nueva.
- [ ] En Vercel, Analytics recibe visitas.

## Lo que no llega a producción

Todo esto solo funciona con `npm run dev`; en la build no existe:

- `window.__world` y `src/dev/probe.js`.
- Los parámetros de URL:
  - `?debug=colisiones` (y su componente, que ya no se genera).
  - `?musica=`.
  - `?marcador=local`, `?radio=`, `?webgl=0`, `?backend=webgl` y `?dpr=`.
- Las pruebas (`tests/`) y las herramientas (`tools/`) no están en `dist/`. No hay panel de ajustes (GUI).

## El panel de eventos

`https://davidllona.com/?debug=eventos` abre un panel para ver cualquier evento, estación, hora o mundo sin esperar a su fecha. No hay ningún enlace a él y sin ese parámetro ni se descarga. Los parámetros que usa solo valen con él puesto (o en desarrollo):

- `temporada`: `navidad`, `estreno`, `halloween` o `ninguna`.
- `nochevieja`: `1` o `0`. Con `1`, el reloj se queda en las 23:59:30 del 31 de diciembre hasta que se aterriza.
- `estacion`: `primavera`, `verano`, `otono` o `invierno`.
- `hora`: `amanecer`, `mediodia`, `atardecer`, `noche`, `medianoche` (las 23:59:30) o una hora (`21:30`).
- `mes`: del 1 al 12, con decimales.
- `world`: `living`, `twisted` o `cosmic`.

Con el panel no se consiguen los logros de temporada ni se guarda nada en Firestore.
