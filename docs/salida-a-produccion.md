# Salida a producción

Pasos para llevar la rama `estacion-espacial` a `main` y comprobar el despliegue en davidllona.com. Nada de esto se ha hecho todavía.

## Dónde está cada cosa

- Rama de trabajo: `estacion-espacial`, 136 commits por delante de `main`. `main` es antecesor directo, así que la fusión es un avance rápido, sin conflictos.
- `main` local y `origin/main` están iguales. `estacion-espacial` tiene 19 commits sin subir (los de la portada nueva y el cierre, entre otros).
- Vercel despliega `main` en producción y cada rama subida en una vista previa.

## 1. Antes de fusionar, en local

```sh
npm ci
npm run lint        # sin errores (quedan 3 avisos de fast refresh en Staged.jsx y OrbitSky.jsx)
npm run fechas      # temporadas: Navidad y Halloween, con los bordes de cada una
npm run build       # genera dist/
```

Pruebas de navegador (tardan; necesitan el servidor de desarrollo en el puerto 5199):

```sh
npx vite --port 5199 --strictPort    # en otra terminal
npm run e2e
```

`npm run e2e` encadena las pruebas y se para en la primera que falle. Dos fallan a veces en esta máquina sin que haya un error de verdad:

- Las del volumen del audio: el reloj de audio de Chrome sin ventana apenas avanza.
- La tarjeta de Woody en `camera.mjs`: Woody se va a olfatear antes de la medida.

Si una de estas falla, pásala sola otra vez.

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
- Sin las seis primeras, el marcador de triples funciona igual pero guarda solo en el navegador de cada visitante.
- Ajustes del proyecto:
  - Framework: Vite.
  - Build: `npm run build`.
  - Salida: `dist`.
  - Node: 20 (es la versión con la que se ha probado).
- Dominio: davidllona.com asignado a producción. og:image y twitter:image apuntan a `https://davidllona.com/og-image.png`, así que la vista previa al compartir solo sale bien desde ese dominio.
- Analytics y Speed Insights: el código ya los carga (`@vercel/analytics`, `@vercel/speed-insights`); hay que tenerlos activados en el panel del proyecto.

### En Firebase

- Firestore creado, con las colecciones `triples` (concurso de triples) y `huesos` («Huesos en órbita», en los recreativos del mundo 3). Las dos se crean solas con la primera puntuación.
- Publicar las reglas de `firestore.rules`, que ya incluyen `huesos`:
  - Comando: `firebase deploy --only firestore:rules`.
  - Qué permiten: leer, y crear puntuaciones con nombre de 3 a 12 caracteres y con la hora del servidor; de 0 a 30 puntos en `triples` y de 0 a 99 en `huesos`.
  - Qué prohíben: editar y borrar.
  - Mientras no se publiquen, «Huesos en órbita» guarda los récords en local, igual que el concurso.
- Los rankings ordenan por `score` y no necesitan índices compuestos.
- App Check (si usas la clave):
  1. Crea una clave de reCAPTCHA Enterprise para web con los dominios `davidllona.com`, `www.davidllona.com` y, si quieres que las vistas previas también guarden, `vercel.app`.
  2. Regístrala en Firebase → App Check para la app web.
  3. Mira unos días las métricas de App Check en Firestore y, cuando casi todas las peticiones lleguen verificadas, activa la aplicación obligatoria (Enforce) en Firestore.
  4. Con Enforce activado, las peticiones sin token se rechazan y el marcador vuelve a guardar en local.

## 5. Comprobar el despliegue

En escritorio y en el móvil:

- [ ] La portada carga y la consola escribe; «aterrizar» entra en The Living World.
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
  - `?temporada=` y `?nochevieja=`.
  - `?world=` y `?musica=`.
  - `?marcador=local`, `?radio=`, `?webgl=0`, `?backend=webgl` y `?dpr=`.
- Las pruebas (`tests/`) y las herramientas (`tools/`) no están en `dist/`. No hay panel de ajustes (GUI).

`?hora=` y `?mes=` sí funcionan en producción, a propósito: sirven para enseñar el mundo de noche o en otra estación.
