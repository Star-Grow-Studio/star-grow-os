# PWA

## Qué está configurado

| Pieza | Archivo | Notas |
| --- | --- | --- |
| Manifest | `public/manifest.webmanifest` | Nombre, colores, iconos 72→512, `display: standalone`, `lang: es` |
| Service worker config | `ngsw-config.json` | Precachea el shell (`app`) y cachea assets bajo demanda |
| Registro del SW | `src/app/app.config.ts` | `provideServiceWorker('ngsw-worker.js', …)` |
| Meta de interfaz | `src/index.html` | `theme-color`, `apple-touch-icon`, `manifest` |
| Build | `angular.json` | `serviceWorker: ngsw-config.json` en `production` y `staging` |

## Activación por entorno

El registro se controla desde `AppConfig.pwa` (`src/environments/*`):

| Entorno | `pwa.enabled` | Motivo |
| --- | --- | --- |
| development | `false` | Evitar que el SW sirva versiones cacheadas durante el desarrollo |
| staging | `true` | Validar instalación, precache y actualización |
| production | `true` | Comportamiento real del producto |

```ts
provideServiceWorker('ngsw-worker.js', {
  enabled: environment.pwa.enabled,
  registrationStrategy: environment.pwa.registrationStrategy,
});
```

## Probar la PWA

```bash
npm run build                       # build de producción (incluye ngsw-worker.js)
npx http-server dist/star-grow-os/browser -p 8080 -S -C cert.pem -K key.pem
```

Requisitos:

- La PWA necesita **HTTPS** (o `localhost`) para registrarse.
- Verificar en DevTools → *Application*: manifest, iconos, service worker activo y
  "Installability".
- El `manifest.webmanifest` y los iconos se copian desde `public/` al bundle.

En esta etapa el SW cachea el shell y los assets. **No hay** estrategia de datos offline
todavía, así que una ruta que requiera API mostrará el error normalizado
(`AppError` de tipo `network`).

## Caché configurada

```json
{
  "assetGroups": [
    { "name": "app",    "installMode": "prefetch", "resources": { "files": ["/favicon.ico", "/index.html", "/manifest.webmanifest", "/*.css", "/*.js"] } },
    { "name": "assets", "installMode": "lazy",  "updateMode": "prefetch", "resources": { "files": ["/**/*.(svg|png|webp|woff2|…)" ] } }
  ]
}
```

Cuando existan datos de API se añadirá un `dataGroups` específico (por ejemplo
`freshness` para catálogos y `performance` para datos de referencia), junto con
`navigationUrls` si hiciera falta.

## Roadmap (deliberadamente pendiente)

1. **Actualización controlada**: inyectar `SwUpdate` y ofrecer un aviso
   "Hay una nueva versión" (o `registrationStrategy` ajustada por entorno).
2. **Offline de lectura**: `dataGroups` con estrategia `freshness` para endpoints
   cacheables.
3. **Offline de escritura**: IndexedDB + cola de mutaciones (candidato: módulo de
   evidencias, que sube archivos en campo).
4. **Background Sync**: reintento de envíos al recuperar conexión.
5. **Push notifications**: requiere claves VAPID y endpoint en el backend.
6. **Iconos definitivos**: reemplazar los iconos por defecto por el logotipo de Star Grow
   OS (y, si aplica, variantes *maskable* propias).

## Cómo añadir un asset a la precarga

Editar `ngsw-config.json` y volver a construir. Los assets grandes o poco frecuentes deben
quedar en el grupo `assets` (`installMode: lazy`) para no inflar la primera carga.
