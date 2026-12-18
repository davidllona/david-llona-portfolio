# Firebase: el tablón del concurso de triples

El concurso de triples (pista de baloncesto de The Living World) guarda las puntuaciones en Cloud Firestore para que el top 10 sea el mismo para todos. Es lo único que usa Firebase en el porfolio.

## Qué hay montado

- **Proyecto**: `david-llona-portfolio`, plan Spark (gratuito).
- **Base de datos**: Cloud Firestore, base `(default)`, en `europe-southwest1` (Madrid).
- **Colección**: `triples`. Cada documento es una puntuación con tres campos:
  - `name`: de 3 a 12 caracteres (letras con tildes, ñ, números y espacios);
  - `score`: entero de 0 a 30;
  - `createdAt`: la hora del servidor.
- **Reglas**: `firestore.rules`, en la raíz. Cualquiera puede leer `triples` y crear una puntuación válida; nadie puede modificar ni borrar; el resto de la base está cerrado.
- **Código**:
  - `src/game/scores.js`: lee la configuración, valida el nombre, guarda y lee, y decide entre modo remoto y local;
  - `src/game/scoresRemote.js`: el único archivo que importa Firebase (`firebase/app`, `firebase/firestore/lite` y, si hay clave, `firebase/app-check`).
- **Carga bajo demanda**: Firebase no se descarga con la web. Se pide la primera vez que alguien abre el tablón o guarda una puntuación (`import()` en `scores.js`). Pesa 187,9 kB (44,8 kB con gzip). App Check va en otro trozo de 23,1 kB (5,9 kB con gzip) que solo se pide si hay clave.

## Cómo se leen las variables y qué pasa si faltan

`src/game/scores.js` lee seis variables de `import.meta.env`. Vite las incrusta **al compilar**: si cambias una en Vercel, hay que volver a desplegar.

| Variable | Para qué |
|---|---|
| `VITE_FIREBASE_API_KEY` | Identifica el proyecto ante Google |
| `VITE_FIREBASE_AUTH_DOMAIN` | Parte de la configuración estándar |
| `VITE_FIREBASE_PROJECT_ID` | A qué proyecto van las peticiones |
| `VITE_FIREBASE_STORAGE_BUCKET` | Parte de la configuración estándar |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Parte de la configuración estándar |
| `VITE_FIREBASE_APP_ID` | Identifica la app web |
| `VITE_FIREBASE_APPCHECK_KEY` | Opcional. Clave de sitio de reCAPTCHA Enterprise para App Check |

El modo se decide en `isRemote()`: hace falta que existan `API_KEY`, `PROJECT_ID` y `APP_ID`.

- **Remoto**: están las tres. Las puntuaciones van a Firestore y el tablón es compartido.
- **Local**: falta alguna, o Firestore no responde (sin red, bloqueado, más de 7 s al leer o 10 s al guardar). Las puntuaciones se guardan en `localStorage` y el cartel dice «Solo en este dispositivo». No se descarga nada de Firebase y no hay errores en consola.

En desarrollo, `?marcador=local` fuerza el modo local aunque haya variables.

Para trabajar en tu equipo: copia `.env.example` a `.env.local` y rellena los valores (están en Firebase → Configuración del proyecto → Tus apps → Configuración del SDK). `.env.local` no va a git.

### Por qué la API key puede ser pública

La clave acaba en el JavaScript que descarga cualquier visitante, y no pasa nada: no da permisos, solo dice a qué proyecto hablar. Lo que decide qué se puede leer y escribir son las reglas de Firestore. Los pasos de abajo (restringir la clave por dominio y App Check) añaden dos capas más para que nadie use tu proyecto desde otra web o desde un script.

## Pasos manuales que te tocan a ti

### 1. Comprobar que las reglas del repo son las publicadas

No puedo ver la consola, así que no he podido comparar. Hazlo una vez:

1. <https://console.firebase.google.com/> → `david-llona-portfolio` → **Firestore Database** → **Reglas**.
2. Compara el texto con `firestore.rules`. Si difieren, dime cuál manda.

A partir de ahí, se pueden desplegar con la CLI (hay un `firebase.json` mínimo para eso):

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,firestore:indexes --project david-llona-portfolio
```

Desde el bloque M, las reglas incluyen la colección `fantasmas` (las carreras grabadas del circuito). Sin publicarlas, cada navegador solo corre contra sus propias carreras y contra la del alien.

Yo no las he desplegado.

### 2. Restringir la API key por dominio

1. <https://console.cloud.google.com/> → proyecto `david-llona-portfolio` → **APIs y servicios** → **Credenciales**.
2. Abre la clave «Browser key (auto created by Firebase)».
3. En **Restricciones de aplicaciones** elige **Sitios web** y añade:
   - `https://davidllona.com/*`
   - `https://*.davidllona.com/*`
   - `https://*.vercel.app/*`
   - `http://localhost:5173/*`
   - `http://localhost:4173/*`
   - `http://localhost:5199/*`
4. Deja **Restricciones de API** como está.
5. Guarda. Tarda hasta cinco minutos en aplicarse.

Los tres de `localhost` son los puertos de `npm run dev`, `npm run preview` y las pruebas. `*.vercel.app` deja pasar cualquier web alojada en Vercel, no solo las tuyas: es el precio de que funcionen las previews. Lo cierra App Check.

Para comprobarlo: abre la web publicada, ve al tablón de la pista y mira que carga el top. Después prueba en la preview de la rama.

### 3. Activar App Check

El código ya está preparado: si existe `VITE_FIREBASE_APPCHECK_KEY`, `scoresRemote.js` carga `firebase/app-check` y arranca App Check con reCAPTCHA Enterprise antes de crear Firestore. Si no existe, no se carga nada y todo va como hasta ahora.

Hazlo en este orden, sin saltarte la espera del paso 5:

1. **Crea la clave de reCAPTCHA Enterprise.** Google Cloud Console → **Seguridad** → **reCAPTCHA** → **Crear clave**. Tipo: sitio web, basada en puntuación (sin desafío). Dominios: `davidllona.com` y `vercel.app`. Si pide habilitar la API de reCAPTCHA Enterprise, acepta. Copia el **ID de la clave** (la clave de sitio).
2. **Registra la app en App Check.** Consola de Firebase → **App Check** → pestaña **Apps** → tu app web → **reCAPTCHA Enterprise** → pega la clave de sitio → Guardar.
3. **Añade la variable en Vercel.** Proyecto → **Settings** → **Environment Variables** → `VITE_FIREBASE_APPCHECK_KEY` con la clave de sitio, marcada para **Production** y **Preview**.
4. **Vuelve a desplegar** (un push a la rama basta). Sin desplegar, la variable no entra en el build.
5. **Espera y mira las métricas.** App Check → pestaña **APIs** → **Cloud Firestore**. Tras un par de días con visitas, casi todas las peticiones deben salir como «verificadas». Si no, algo está mal: no sigas.
6. **Exige App Check.** En esa misma pantalla, **Aplicar** («Enforce»). Desde ese momento, Firestore rechaza lo que no venga de tu web.

Dos avisos:

- Con App Check exigido, tu equipo en local deja de poder leer el tablón real y cae al modo local, sin errores. Si quieres el tablón real en local, registra un token de depuración en App Check → Apps → menú de la app → **Administrar tokens de depuración**, y dímelo para añadir su activación en desarrollo.
- El código usa `ReCaptchaEnterpriseProvider`. Si prefieres reCAPTCHA v3 clásico, hay que cambiar una línea en `src/game/scoresRemote.js` (`ReCaptchaV3Provider`): la clave de un tipo no sirve para el otro.

### 4. Comprobar las variables en Vercel (Production)

1. <https://vercel.com/> → proyecto `david-llona-portfolio` → **Settings** → **Environment Variables**.
2. Las seis `VITE_FIREBASE_*` deben tener marcado **Production** además de **Preview**. Si alguna solo está en Preview, edítala y marca Production.
3. Si has cambiado algo, vuelve a desplegar producción.

Desde la terminal, con la sesión de Vercel iniciada:

```bash
npx vercel env ls production
```

Para comprobar que han entrado en el build: abre <https://davidllona.com>, ve al tablón de triples y mira que no dice «Solo en este dispositivo».

## Dónde se ven las puntuaciones

1. Consola de Firebase → proyecto `david-llona-portfolio`.
2. **Compilación** → **Firestore Database** → pestaña **Datos**.
3. Colección `triples`: un documento por puntuación.

Para verlas como en el juego: **Filtrar** → ordenar por `score`, descendente.

## Cómo borrar una puntuación ofensiva

Desde la web no se puede (las reglas lo impiden); desde la consola sí:

1. Firestore Database → **Datos** → colección `triples`.
2. Busca el documento (con **Filtrar**: `name` == el nombre).
3. Ábrelo → menú de los tres puntos → **Eliminar documento**.

Si el filtro de palabrotas debería haberlo parado, añade la palabra a `BLOCKED` en `src/game/scores.js`.

## Contra el abuso

En el cliente: un envío por partida, el botón se desactiva mientras guarda, un envío cada 30 s por navegador, y el nombre y la puntuación se validan igual que en las reglas. Todo eso se puede saltar desde la consola del navegador.

Lo que manda son las reglas: impiden campos de más, nombres raros y puntuaciones fuera de 0–30. No impiden que alguien se invente un 30 con un script. Eso es lo que corta App Check.

## Cómo se prueba

- `tests/e2e/triples.mjs`: el concurso entero en modo local.
- `tests/e2e/triples-remoto.mjs`: modo remoto con Firestore simulado (sustituye `scoresRemote.js` por uno en memoria). Necesita las `VITE_FIREBASE_*` en `.env.local`; sin ellas falla entera.
- Ninguna prueba llega a la base de datos real: el navegador de las pruebas tiene cortado `firestore.googleapis.com` (`tests/e2e/common.mjs`).
- `tests/e2e/firebase-lectura.mjs`: comprobación manual de que el tablón lee de la base real.
