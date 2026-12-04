# Louie's Gallery — microsite de fotos de Skinny Louie

Galería de fotos de evento: carpetas por día, vista en cuadrícula o lista, favoritos y descarga (una a una o todas las favoritas en un zip). Los de Skinny suben las fotos desde una página privada (`/upload`) y la galería se actualiza sola.

Todo funciona dentro del plan gratuito de Cloudflare:

- **Cloudflare Pages** aloja la web, con ancho de banda ilimitado.
- **Cloudflare R2** guarda las fotos: 10 GB gratis al mes y sin coste por descargas.
- **Pages Functions** leen, suben y borran las fotos.

## Qué hay en la carpeta

```
public/                 → la web
  index.html            → galería
  upload/index.html     → página privada de subida
  css/styles.css        → estilos (retícula y medidas del diseño)
  css/upload.css
  js/config.js          → ajustes (dominio de las fotos, nombre del zip…)
  js/app.js             → galería
  js/upload.js          → subida
  js/zip.js             → crea el zip de favoritas en el navegador
  fonts/                → Liberator (la añades tú) y Roboto Mono
functions/              → el "servidor" (Cloudflare lo ejecuta solo)
  api/gallery.js        → lista días y fotos
  api/upload.js         → sube una foto (con contraseña)
  api/delete.js         → borra una foto (con contraseña)
  api/email.js          → descarga el CSV de emails
  api/request-zip.js    → guarda el email y envía el correo con el enlace
  download/[id].js      → el enlace del correo: genera el zip al vuelo
  api/email-preview.js  → vista previa del email (solo en local, con EMAIL_PREVIEW=1)
  api/auth.js           → comprueba la contraseña
  media/[[path]].js     → sirve las fotos desde R2
lib/helpers.js
lib/zip.js              → construye el zip juntando las fotos de R2
lib/email.js            → diseño del email de descarga
wrangler.toml           → conecta la web con el bucket R2
```

## Puesta en marcha (una sola vez, todo desde el navegador)

### 1. Cuenta de Cloudflare
Créala en cloudflare.com (plan Free). Es mejor que sea una cuenta de la agencia o de Skinny, no personal.

### 2. Crear el almacén de fotos (R2)
En el panel de Cloudflare: **R2 Object Storage → Create bucket**.
- Nombre: `louies-gallery` (exactamente este; está en `wrangler.toml`).
- Ubicación: Automatic.

R2 puede pedir una tarjeta para activarse aunque no cobre nada dentro del plan gratuito.

### 3. Subir el proyecto a GitHub
Crea un repositorio privado en github.com (por ejemplo `louies-gallery`). Usa **Add file → Upload files** y arrastra el contenido de esta carpeta (`public`, `functions`, `lib`, `wrangler.toml`, `README.md`). Después pulsa **Commit changes**.

### 4. Crear la web en Cloudflare Pages
1. **Workers & Pages → Create → Pages → Connect to Git**.
2. Elige el repositorio.
3. En los ajustes de build:
   - Framework preset: **None**
   - Build command: *(vacío)*
   - Build output directory: `public`
4. **Save and Deploy**.

Cloudflare lee `wrangler.toml` y conecta el bucket solo, con el nombre `BUCKET`. Al terminar te da una dirección tipo `louies-gallery.pages.dev`.

### 5. Usuario y contraseña de la página de subida
La página de subida no está enlazada desde la galería: solo se entra escribiendo la dirección (`tudominio/upload`) y pide usuario y contraseña.

En el proyecto de Pages: **Settings → Variables and Secrets → Add**, dos veces:

| Type | Name | Value |
|---|---|---|
| Secret | `UPLOAD_USER` | el usuario, por ejemplo `skinny` |
| Secret | `UPLOAD_PASSWORD` | una contraseña larga |

Después ve a **Deployments** y, en el último despliegue, elige **⋯ → Retry deployment** para que los coja.

- El usuario no distingue mayúsculas; la contraseña sí.
- Como son "Secret", nadie puede verlos después en el panel, ni tú. Si se olvidan, se edita el valor y se vuelve a desplegar.
- Para cambiarlos (por ejemplo, después del evento): edita el valor y repite el **Retry deployment**. Las sesiones abiertas se cierran solas.

Comprobación: entra en `https://louies-gallery.pages.dev/upload`, pon usuario y contraseña, y sube una foto de prueba.

### 6. Dominio (recomendado)
**Custom domains → Set up a custom domain** → por ejemplo `gallery.skinnylouie.com`. Cloudflare indica el registro DNS que hay que añadir.

### 7. Antes del evento: fotos servidas directamente desde R2 (recomendado)
Por defecto, cada foto pasa por `/media/...`. Eso funciona, pero cada imagen cuenta como una petición del plan gratuito de Workers (100.000 al día). Con mucho tráfico se puede llegar al límite. Para evitarlo:

1. En el bucket: **Settings → Custom Domains → Add** → por ejemplo `fotos.skinnylouie.com`. El dominio tiene que estar gestionado en Cloudflare.
2. En el bucket: **Settings → CORS Policy → Add** y pega esto, cambiando el dominio:
   ```json
   [
     {
       "AllowedOrigins": ["https://gallery.skinnylouie.com"],
       "AllowedMethods": ["GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
3. En `public/js/config.js` cambia `mediaBase: ""` por `mediaBase: "https://fotos.skinnylouie.com"` y súbelo a GitHub. Cloudflare redespliega solo.

Con esto, las fotos se sirven desde la caché de Cloudflare, sin límite de peticiones y sin coste por descarga.

### 8. Correo con el enlace de descarga
Cuando alguien pulsa **Download all** y deja su email, recibe un correo con un enlace a un zip de sus favoritas. El zip no se guarda: Cloudflare lo genera al abrir el enlace juntando las fotos de R2, así que no ocupa espacio.

**Opción A: Gmail / Google Workspace (la que usamos, desde marketing@skinnylouieburgers.com)**
1. En la cuenta marketing@: activar la **verificación en 2 pasos** (myaccount.google.com → Seguridad).
2. Crear una **contraseña de aplicación** en myaccount.google.com/apppasswords, con el nombre "Louie's Gallery". Son 16 letras y Google solo las enseña una vez.
3. En el proyecto de Pages: **Settings → Variables and Secrets**, añadir como *Secret*:
   - `SMTP_USER` → `marketing@skinnylouieburgers.com`
   - `SMTP_PASSWORD` → la contraseña de aplicación (con o sin espacios)
   - (opcional) `MAIL_FROM` → `Louie's Gallery <marketing@skinnylouieburgers.com>`. Es lo que sale por defecto.
4. **Deployments → ⋯ → Retry deployment**.

Límite: unos 2.000 correos al día. Cada correo enviado queda en la carpeta "Enviados" de marketing@. Si alguien cambia la contraseña normal de esa cuenta, Google anula la contraseña de aplicación y hay que crear otra (paso 2 y 3).

**Opción B: Resend**
Hay que verificar el dominio en resend.com (registros DNS) y añadir los secretos `RESEND_API_KEY` y `MAIL_FROM`. Si están las dos opciones configuradas, se usa la A.

Cómo se comporta:
- **Si falla el envío** (límite superado, contraseña anulada…), la descarga del zip empieza directamente en el navegador, así que nadie se queda sin sus fotos.
- **Mientras no configures el correo:** pasa lo mismo, la descarga empieza al momento. Así funciona también en local.
- **Enlaces:** caducan a los 30 días.
- **Tamaño del zip:** como máximo 150 fotos por zip.
- **Fotos antiguas:** solo entran en el zip del servidor las fotos subidas con esta versión, porque al subirlas se calcula su "huella" (CRC). Si alguien elige fotos subidas antes, el zip se genera en su navegador como antes. Antes del evento, borra las fotos de prueba y súbelas de nuevo.

## Tipografía
Solo hay dos: **Liberator** para títulos y botones, y **Roboto Mono** para textos e inputs. Copia `Liberator-Medium.woff2` (y/o `.woff`) en `public/fonts/` con ese nombre exacto. Si por lo que sea Liberator no carga, los títulos salen en Roboto Mono bold. Los tamaños están al principio de `css/styles.css` (`--fs-logo`, `--fs-title`, `--fs-row`…).

## Cosas a saber
- **Carpetas:** cada día es una carpeta con formato `2026-11-02`, y en la web aparece como `NOV. 02 [2026]`. Se crean solas al subir fotos a esa fecha.
- **Nombres de archivo:** se respeta el nombre original de cada foto. Si se repite, se añade `-2`, `-3`…
- **Miniaturas:** al subir cada foto, el navegador genera una versión ligera (900 px) para la cuadrícula. La original, intacta, es la que se descarga.
- **Favoritos:** se guardan en el navegador de cada persona, así que no hace falta registro.
- **Download all:** pide el email, lo guarda (el CSV se descarga desde `/upload`) y envía un correo con el enlace al zip (ver paso 8). Si Skinny quiere usar esos emails para comunicaciones, conviene añadir una línea de consentimiento en el pop-up.
- **iPhone:** al descargar una foto se abre el menú de compartir, con la opción "Guardar imagen" para ir directa a Fotos. El zip va a la app Archivos.
- **Actualización:** la galería comprueba si hay fotos nuevas cada 90 segundos y al volver a la pestaña.

## Costes
- 0 € al mes mientras las fotos ocupen menos de 10 GB, unas 1.500–2.000 fotos de cámara.
- A partir de ahí, 0,015 $ por GB al mes: 30 GB más son unos 0,45 $ al mes.
- Las descargas no se pagan nunca en R2.

## Probar en local (opcional, con terminal)
```
npm i -g wrangler
printf "UPLOAD_USER=skinny\nUPLOAD_PASSWORD=prueba\n" > .dev.vars
wrangler pages dev
```
Abre http://localhost:8788 (galería) y http://localhost:8788/upload (subida).

Para ver el email de descarga en el navegador, añade `EMAIL_PREVIEW=1` a `.dev.vars`, reinicia y abre http://localhost:8788/api/email-preview (opciones: `?n=10` fotos, `?day=2026-11-02`, `?text=1` para la versión de texto). En Cloudflare no se pone esa variable, así que esa página no existe online.