# Bike Date inc. · versión online (solo Google Drive)

Misma app, pero **sin Strava**: lee tu historial desde la carpeta **Bike Date FIT** de tu Google Drive
(`activities.csv` + `activities/*.fit.gz`, y `nuevas/` para los FIT nuevos) y funciona en cualquier navegador.
No contiene ningún dato tuyo: tu historial se queda en tu Drive y en la memoria de tu navegador.

**Mapa de toda España (y el mundo) en línea**: no hay que subir archivos de OpenStreetMap. La app descarga las teselas del mapa
(OpenStreetMap, sin clave), las carreteras para el creador de rutas (Overpass) y la altitud (Terrarium) cuando hacen falta. Necesita internet.

## 1. Crear el acceso a Google Drive (una sola vez, ~10 min)

Hace falta para que *tu* página pueda leer *tu* Drive. Es gratis y no necesita tarjeta.

1. Entra en <https://console.cloud.google.com/> con tu cuenta de Google y crea un proyecto nuevo (por ejemplo «Bike Date»).
2. Menú **APIs y servicios → Biblioteca** → busca **Google Drive API** → **Habilitar**.
3. Menú **APIs y servicios → Pantalla de consentimiento de OAuth** (o «Google Auth Platform»):
   - Nombre de la app: `Bike Date`; correo de asistencia: el tuyo.
   - Tipo de usuario / público: **Externo**.
   - En **Usuarios de prueba** (Audience → Test users) añade **tu propio Gmail**. Deja la app en estado «Testing / En pruebas».
4. **Credenciales → Crear credenciales → ID de cliente de OAuth** → tipo **Aplicación web**:
   - En **Orígenes autorizados de JavaScript** añade tu dirección de GitHub Pages **sin ruta y sin barra final**:
     `https://TU-USUARIO.github.io`
   - Crear → copia el **ID de cliente** (termina en `.apps.googleusercontent.com`).

> Al conectar por primera vez Google avisará de que «la app no está verificada». Es normal (es tu propia app):
> pulsa **Configuración avanzada → Ir a Bike Date (no seguro)** y acepta.

## 2. Subir el código a GitHub y publicarlo

1. En <https://github.com/new> crea un repositorio, por ejemplo `bikedate` (con Pages gratuito debe ser **público**; el código no lleva datos tuyos).
2. Son pocos archivos: puedes arrastrarlos en la web («uploading an existing file») o usar Git:
   ```
   cd carpeta-descomprimida
   git init
   git add .
   git commit -m "Bike Date online"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/bikedate.git
   git push -u origin main
   ```
   (o GitHub Desktop: «Add local repository» → Publish.)
3. En el repositorio: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
4. En 1–2 minutos estará en `https://TU-USUARIO.github.io/bikedate/`.
   Si cambias el nombre del repositorio, el origen autorizado de Google (`https://TU-USUARIO.github.io`) sigue valiendo.

## 3. Primer uso

1. Abre la página. Arriba hay una barra oscura: pega tu **ID de cliente** en «ID de cliente» → **Guardar**
   (o escríbelo en `config.js` antes de subirlo y no tendrás que hacerlo en cada dispositivo).
2. Pulsa **Conectar Google Drive** y acepta los permisos.
3. En «Mis FIT» pulsa **Leer historial de Drive**. La primera vez tarda unos segundos; después se guarda en el navegador y abre al instante.
4. Para traer salidas nuevas: **Actualizar desde Drive**.

## Qué es distinto de la versión de Claude

- **Sin Strava**: ni lista de Strava, ni «Ambas». Todo sale de tus FIT de Drive.
- **Datos guardados en cada navegador** (objetivos, bicis por disciplina, salidas quitadas de la lista, mapas de Zwift subidos…).
  No se sincronizan entre el PC y el móvil: en cada dispositivo hay que dar el ID, conectar y leer el historial una vez.
- Permisos: la app pide acceso a tu Drive (`drive`) porque sube los FIT nuevos a `nuevas/`.
  Si prefieres solo lectura, en `config.js` descomenta la línea `scope: '…drive.readonly'` (entonces no podrá subir FIT).
- Geocodificación por IA y botón «Instalar en el PC»: solo existen dentro de Claude.
- Si Google pide volver a conectar (cada hora caduca el acceso), pulsa **Conectar Google Drive**.

## Archivos

- `index.html` · la app. `bikedate-runtime.js` · sustituye al entorno de Claude (Drive + almacenamiento local).
- `config.js` · tu ID de cliente (opcional). `basemap-online.js` · mapa en línea (teselas, carreteras, altitud). `manifest.webmanifest` e iconos: para «Añadir a pantalla de inicio».

## Mapa en línea: límites

- Fuentes: © OpenStreetMap contributors · Overpass API (carreteras) · Terrarium/AWS (altitud). Son servicios gratuitos de terceros; si uno falla o va lento,
  el mapa o el ajuste a carreteras puede tardar o no aparecer (el creador de rutas puede usar línea recta). En áreas muy grandes Overpass puede rechazar la consulta: acerca el zoom.
- Las teselas son las públicas de OpenStreetMap (uso personal y ligero, según su política). Si algún día quisieras uso intensivo, habría que cambiar a un proveedor con clave propia.
- **Salidas nuevas:** el botón «Buscar FIT nuevos en Drive» lee la carpeta `nuevas` (por ejemplo la que rellena FitnessSyncer), ignora las ya conocidas o duplicadas y añade el resto.

## Otra persona con sus propios entrenos

1. Añade su Gmail en Google Cloud → **Público → Usuarios de prueba**.
2. Esa persona crea en **su** Google Drive una carpeta llamada exactamente `Bike Date FIT` con una subcarpeta `nuevas`, y deja ahí sus FIT (a mano o con FitnessSyncer).
3. Abre la misma dirección web, pega el ID de cliente, pulsa **Conectar Google Drive** con su cuenta y luego **Leer historial de Drive** y **Buscar FIT nuevos en Drive**.
   Sin `activities.csv` el historial empieza vacío y se forma con los FIT de `nuevas`.
Sus datos (objetivos, bicis, salidas quitadas) quedan en su navegador, separados de los tuyos. No compartáis la carpeta si cada uno quiere sus propios datos.
