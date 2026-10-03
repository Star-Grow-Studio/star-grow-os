# Routing

## Áreas

| Área | Ruta base | Audiencia | Layout | Guards |
| --- | --- | --- | --- | --- |
| Autenticación | `/auth` | público | `AuthLayoutComponent` | `guestGuard` |
| Plataforma | `/platform` | equipo Star Grow Studio | `PlatformLayoutComponent` | `authGuard` + `roleGuard([PLATFORM_ADMIN])` |
| Tenant | `/app` | usuarios de la empresa | `TenantLayoutComponent` | `authGuard` + `tenantGuard` |

## Tabla de rutas

```text
/auth/login

/platform
/platform/tenants
/platform/plans
/platform/features

/app
/app/dashboard
/app/projects
/app/assignments
/app/employees
/app/evidence
/app/reports
/app/feedback
/app/notifications
/app/settings

/no-autorizado            403
/tenant-no-disponible     tenant inválido o inexistente
/**                       404
```

- `/` la resuelve `homeGuard`: cada usuario va al inicio de su rol y una visita sin sesión
  pasa por el login. No es un `redirectTo` fijo porque el destino depende de la sesión (y el
  router no admite guards junto a `redirectTo`).
- Los segmentos viven en `shared/constants/route-paths.ts` (`ROUTE_PATHS`, `APP_URLS`):
  ninguna ruta se escribe a mano en otro lugar.

## Lazy loading

Todo lo que no sea infraestructura se carga bajo demanda:

```ts
{
  path: ROUTE_PATHS.projects,
  loadChildren: () => import('@features/projects/routes').then((m) => m.PROJECTS_ROUTES),
}
```

Convención:

- El **padre** declara el segmento (`projects`).
- El `routes.ts` de la feature declara `path: ''`, de modo que la URL final es
  `/app/projects` y la feature no duplica el segmento.
- Los módulos aún no desarrollados usan `createPlaceholderRoutes()` / `createPlaceholderRoute()`
  (`shared/utils/placeholder-routes.util.ts`), que apuntan a `sg-page-placeholder`.

## Guards

| Guard | Responsabilidad | Resultado al fallar |
| --- | --- | --- |
| `authGuard` | Hay sesión vigente | `/auth/login?redirect=<url>` |
| `guestGuard` | No hay sesión (vistas públicas) | inicio del rol (`landingUrlForRoles`) |
| `homeGuard` | Resuelve la raíz `/` según la sesión | inicio del rol, o `/auth/login` |
| `tenantGuard` | Tenant cargado (lo carga si falta) | `/tenant-no-disponible` |
| `roleGuard([...roles])` | El usuario tiene alguno de los roles | `/no-autorizado` |
| `permissionGuard([...permisos])` | El usuario tiene todos los permisos | `/no-autorizado` |

Notas:

- El inicio de cada rol se declara **una sola vez** en
  `core/permissions/constants/role-landing.ts` y lo consumen el post-login, `guestGuard`,
  `homeGuard` y el propio login, de modo que nadie aterriza en un área que no le toca.

- Los guards son funcionales y devuelven `true` o un `UrlTree` (nunca navegan ellos
  mismos, así la redirección ocurre dentro del ciclo del router).
- `roleGuard` y `permissionGuard` asumen que `authGuard` ya validó la sesión y se declaran
  después en el mismo array.
- La restricción real de datos es responsabilidad de la API: los guards sólo gobiernan la
  interfaz.

## Resolución de datos de ruta

- `withComponentInputBinding()` está activo: los componentes reciben `data`, `params` y
  `queryParams` como `input()` (por ejemplo `sg-page-placeholder` con `title` y
  `description`).
- `tenantResolver` se usa en `/auth` para intentar mostrar la marca del tenant sin
  bloquear el login.
- Para el área privada la garantía la da `tenantGuard`, que además informa si falla.

## Títulos del documento

`BrandedTitleStrategy` (`core/tenant/services`) compone el título como
`«<título de ruta> · <nombre del tenant> · Star Grow OS»`. Cada ruta declara su `title`.

## Sistema de navegación

El sidebar y el navbar son **globales**: cada feature sólo aporta su página.

```text
TenantLayout
├── Sidebar   → marca del tenant + navegación + pie de cuenta
├── Navbar    → título de la ruta activa, buscador, notificaciones, menú de cuenta
└── Contenido → <router-outlet>
```

- Los ítems se declaran en `layouts/<área>/navigation/` con el contrato `NavItem`
  (`id`, `label`, `route`, `icon`, `exact?`, `badge?`, `description?`, `children?`). El
  `icon` es obligatorio: es lo único visible cuando el sidebar está reducido.
- Ningún componente escribe enlaces de navegación: la plantilla recorre la configuración y
  `TenantNavigationService` filtra por rol, permisos y módulos contratados.
- El estado activo sale de la URL (`isNavItemActive`, `shared/utils/navigation.util.ts`),
  nunca de un estado propio de la interfaz; un ítem contenedor se resalta cuando lo está
  cualquiera de sus hijos.
- Estados del sidebar: `open` (drawer en móvil, con fondo bloqueado, cierre al navegar,
  al pulsar fuera, con `Escape` o desde el backdrop) y `collapsed` (rail de iconos con
  tooltip, sólo escritorio, recordado en `layout.sidebarCollapsed`).
- El título del navbar lo aporta `RouteContextService` a partir del `title` de la ruta
  activa, así que no se repite en cada feature.
- La campana usa `NotificationFeedService` (hechos) y no `NotificationService` (avisos
  efímeros de interfaz).

### Añadir una entrada de navegación

1. Declarar la ruta y su `title` (ver la sección anterior).
2. Añadir la entrada en `base.navigation.ts` o en la navegación del rol, con su `icon`.
3. Si el módulo es opcional, declarar su clave en `feature` y los permisos en
   `permissions`: la entrada se oculta sola cuando no corresponde.

## Transiciones entre vistas

- `provideRouter(..., withViewTransitions())` usa la **View Transitions API** cuando el
  navegador la soporta; `src/styles/_route-transitions.scss` define los tiempos (≈150-200 ms
  con opacidad y un desplazamiento mínimo).
- En el resto de navegadores entra el **respaldo CSS**: la vista enrutada reproduce la misma
  entrada al insertarse en `.app-shell__content`. La aplicación nunca depende de la API.
- Con `prefers-reduced-motion: reduce` la transición se omite (no sólo se acorta).
- Los esqueletos (`sg-skeleton`) reproducen la estructura real mientras llegan los datos,
  de modo que el contenido no salta al aparecer.

## Añadir un módulo nuevo

Ejemplo: "Órdenes de compra" (`purchase-orders`).

1. **Ruta**: añadir el segmento a `ROUTE_PATHS` y la URL a `APP_URLS.app` en
   `shared/constants/route-paths.ts`.
2. **Navegación**: añadir la entrada (`id`, `label`, `route`, `feature`, `permissions`) en
   `layouts/tenant/navigation/base.navigation.ts` o en la navegación del rol que
   corresponda (`admin/`, `owner/`, `employee/`).
3. **Feature**: crear la carpeta con la estructura estándar:

   ```text
   features/purchase-orders/
   ├── pages/            # páginas enrutadas
   ├── components/       # piezas internas del módulo
   ├── services/         # acceso a datos del módulo (usa apiUrlFor + API_ROUTES)
   ├── models/           # tipos del dominio
   ├── routes.ts         # PURCHASE_ORDERS_ROUTES
   └── index.ts
   ```

4. **Rutas de la app**: registrar el lazy load en `app.routes.ts` como hijo de `/app`
   (o en `features/platform/routes.ts` si es una herramienta de plataforma).
5. **Módulo del tenant** (si es opcional): añadir la clave en `TenantFeatures`,
   `TENANT_FEATURE_KEYS` y `normalizeTenantFeatures`.
6. **Endpoints**: declarar las rutas de API en `core/http/api-routes.ts`.
7. **Permisos**: añadir los permisos necesarios en `Permission` y en la matriz
   `ROLE_PERMISSIONS`.

El orden importa poco, pero los pasos 1-3 hacen que el módulo aparezca vacío y navegable
desde el primer commit.
