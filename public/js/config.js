/*
  Louie's Gallery — configuración
  ------------------------------------------------------------------
  mediaBase
    ""  → las fotos se sirven a través de la propia web (/media/...).
          Funciona sin configurar nada más. Es lo ideal para probar.
    "https://fotos.tudominio.com" → las fotos se sirven directamente
          desde el bucket R2 con dominio propio. Recomendado para el
          día del evento: no consume peticiones del plan gratuito de
          Workers y la caché de Cloudflare va más rápida.
          (Ver README, paso 6.)
*/
window.GALLERY_CONFIG = {
  mediaBase: "",

  // Nombre del zip de "Download all"
  zipName: "louies-gallery-favs.zip",

  // Cada cuántos segundos la galería mira si hay fotos nuevas
  refreshSeconds: 90
};
