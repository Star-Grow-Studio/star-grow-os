# Star Grow OS

Plataforma **SaaS multi-tenant** desarrollada por **Star Grow Studio** para gestionar
proyectos, asignaciones, evidencias, colaboradores, informes y retroalimentación de las
empresas cliente (tenants).

> Estado: **base arquitectónica + panel inicial**. Ya existen el shell de navegación
> (sidebar, navbar, notificaciones, menú de cuenta) y el panel del tenant; el resto de
> módulos de negocio (proyectos, asignaciones, empleados, evidencias, informes,
> retroalimentación) tienen su carpeta, su ruta y su entrada de navegación listas para
> implementarse.

---

## Stack

| Área | Tecnología |
| --- | --- |
| Framework | Angular 21 (standalone components, **zoneless**) |
| Lenguaje | TypeScript en modo `strict` (sin `any`) |
| Estilos | SCSS con design tokens y CSS variables |
| Estado | Signals + servicios (sin NgRx) |
| Formularios | Reactive Forms tipados |
| Routing | Router con lazy loading y guards funcionales |
| HTTP | `HttpClient` con interceptores funcionales |
| PWA | `@angular/service-worker` (manifest + service worker) |
| Testing | Vitest + jsdom (`ng test`) |
| Gráficas | Chart.js (`sg-chart` en `src/app/shared/charts`) |
| Backend | Pendiente de conectar **NestJS + PostgreSQL** |

Sin SSR (decisión de esta etapa). Los componentes de interfaz se construyen sobre
los design tokens del proyecto. Las gráficas usan **Chart.js** a través de
`sg-chart`: es el estándar para cualquier visualización nueva.

---

## Instalación

```bash
npm install
```

Requisitos: Node.js 20+ y npm 10+.

## Desarrollo local

```bash
npm run start          # ng serve → http://localhost:4200
```

En desarrollo el backend está **simulado** (`useMockBackend: true` en
`environment.development.ts`). La pantalla de login muestra las cuentas disponibles;
todas usan la contraseña `demo1234`:

| Cuenta | Rol | Acceso |
| --- | --- | --- |
| `platform@demo.dev` | PLATFORM_ADMIN | `/platform` (operación del SaaS) |
| `admin@demo.dev` | TENANT_ADMIN | `/app` con navegación completa |
| `owner@demo.dev` | OWNER | `/app` con visión global |
| `employee@demo.dev` | EMPLOYEE | `/app` con módulos operativos |

En desarrollo puedes forzar el tenant resuelto con `?tenant=empresa-a`.

## Build

```bash
npm run build                                # producción (environment.production.ts)
npx ng build --configuration staging         # staging (environment.staging.ts)
npx ng build --configuration development     # desarrollo (environment.development.ts)
```

Los entornos se resuelven con `fileReplacements` (ver `angular.json`).

## Testing

```bash
npm run test          # ejecución única
npm run test:watch    # modo watch
```

Cubren infraestructura crítica y lógica pura: `TenantService`, `ThemeService`, `authGuard`,
`tenantGuard`, `PermissionService`, el destino post-login por rol, la navegación del tenant
(rol + módulos), el acceso del panel (módulos + permisos), el feed de notificaciones, el
servicio del panel, las gráficas del panel (Chart.js), el componente raíz y las
utilidades de color, navegación y fechas.

Notas del entorno de pruebas:

- El runner es Vitest con jsdom (`@angular/build:unit-test`). `vitest.config.ts` limita
  la ejecución a un solo worker: Vitest usa un timeout fijo de 5 s para arrancar
  workers y, con la caché fría, se supera en máquinas lentas o contenedores.
- La versión de `vitest` instalada (`4.0.8`) coincide con la que declara Angular, para
  evitar desajustes entre el setup de TestBed y el runner.
- Error conocido del entorno: `ng test` puede terminar con
  `[vitest-pool]: Timeout starting threads runner` **antes** de ejecutar ningún test.
  Es un problema de la integración `@angular/build` ↔ Vitest con el arranque de
  workers en Windows, no de las specs: el paso de *bundle* de `ng test` compila y
  valida todos los `*.spec.ts`, y los tests son de lógica pura, por lo que pueden
  ejecutarse igualmente con `npx vitest run` sobre el proyecto si el runner de Angular
  no arranca.

---

## Estructura del proyecto

```text
src/
├── environments/                 # Configuración por entorno (dev, staging, prod)
├── styles/                       # Design tokens, tema, tipografía y utilidades SCSS
├── app/
│   ├── core/                     # Infraestructura global (sin UI de negocio)
│   │   ├── auth/                 # Sesión, login/logout y guards
│   │   ├── tenant/               # Contexto y configuración del tenant
│   │   ├── permissions/          # Roles, permisos y guards
│   │   ├── theme/                # Theming dinámico por tenant
│   │   ├── http/                 # Interceptores, rutas de API y errores HTTP
│   │   ├── config/               # Configuración central de la aplicación
│   │   ├── notifications/        # Avisos efímeros de interfaz
│   │   ├── loading/              # Indicador global de carga
│   │   ├── storage/              # Acceso tipado a localStorage/sessionStorage
│   │   ├── error-handler/        # Estrategia centralizada de errores y logging
│   │   └── core.providers.ts     # Composición de la infraestructura
│   ├── shared/                   # Reutilizable y agnóstico del negocio
│   ├── layouts/                  # auth · platform · tenant (sidebar, header, outlet)
│   ├── features/                 # Módulos por dominio (lazy loading)
│   ├── app.component.ts
│   ├── app.config.ts             # Composition root
│   └── app.routes.ts
└── docs/                         # Documentación de arquitectura
```

Reglas de dependencia (no negociables):

```text
features → core, shared
layouts  → core, shared
core     → shared (sólo tipos y utilidades)
shared   → nada de la aplicación (es autocontenido)
```

---

## Estrategia multi-tenant

El tenant es una **configuración dinámica**, nunca un `if` sobre el nombre de la empresa:

```text
hostname (empresa-a.stargrowos.com)
      ↓
TenantResolver       (core/tenant/services)
      ↓
TenantGateway        (HTTP real o implementación simulada)
      ↓
TenantService        (única fuente de verdad)
      ↓
TenantConfig { tenant, branding, features, settings }
      ↓
ThemeService → CSS variables → UI
```

- Resolución por subdominio con `HostnameTenantResolver`: el único punto de la
  aplicación que lee `window.location`.
- `TenantService` expone `tenant()`, `tenantId()`, `isLoaded()`, `loadTenant()`,
  `setTenant()` y `clearTenant()`.
- Los módulos contratados (`TenantFeatures`) filtran la navegación por rol.
- La marca (`TenantBranding`) alimenta `ThemeService`: colores, radio, favicon y
  `theme-color`.
- El backend (NestJS) es la autoridad final sobre aislamiento de datos y permisos; el
  frontend sólo gobierna la interfaz.

Detalle completo en [docs/multi-tenancy.md](docs/multi-tenancy.md).

---

## Convenciones

- Standalone components; sin `NgModule` salvo necesidad técnica.
- `ChangeDetectionStrategy.OnPush` y estado con `signal` / `computed`.
- `input()` / `output()` en lugar de decoradores.
- Nunca `any`; contratos explícitos y uniones literales en lugar de strings sueltos.
- Rutas y URLs centralizadas en `shared/constants/route-paths.ts`.
- Errores normalizados a `AppError` (mensaje de usuario ≠ detalle técnico).
- `LoggerService` para logging; nada de `console.*` disperso.
- Selectores de componente con prefijo `sg-` y componentes en
  `shared/components/<nombre>`.
- Iconos: **Tabler Icons** (MIT) como fuente única; se consumen con `<sg-icon>` y el
  registro se regenera con `npm run icons:sync`.

Guía completa en [docs/development-guidelines.md](docs/development-guidelines.md).

---

## Documentación

| Documento | Contenido |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | Capas, carpetas, arranque y decisiones técnicas |
| [docs/multi-tenancy.md](docs/multi-tenancy.md) | Resolución de tenant, configuración y alta de clientes |
| [docs/theming.md](docs/theming.md) | Design tokens, CSS variables y branding dinámico |
| [docs/routing.md](docs/routing.md) | Áreas, guards, lazy loading y alta de módulos |
| [docs/pwa.md](docs/pwa.md) | Manifest, service worker, entornos y roadmap offline |
| [docs/development-guidelines.md](docs/development-guidelines.md) | Convenciones de código y flujo de trabajo |

---

## Alcance de esta etapa

**Incluido**

- Arquitectura de carpetas y reglas de dependencia.
- Core completo: configuración, tenant, auth, permisos, navegación, tema, HTTP, errores,
  loading, notificaciones y storage.
- Shared con componentes agnósticos (shell, navegación, menús, badge, estados vacíos,
  toasts, esqueletos, páginas de estado…).
- Layouts `auth`, `platform` y `tenant`, con navegación dependiente de rol y de módulos.
- Shell de navegación global: sidebar colapsable con rail de iconos y tooltips, drawer en
  móvil, navbar sticky con buscador, centro de notificaciones y menú de cuenta con
  preferencia de tema (claro, oscuro o sistema).
- Panel inicial del tenant: indicadores y, debajo, la sección analítica (productividad del
  equipo, estado del portafolio, proyectos y asignaciones recientes y avisos), con los
  accesos directos al final. Todo filtrado por módulos contratados y permisos.
- Transiciones entre vistas (View Transitions API con respaldo CSS) y carga con esqueletos.
- Routing con lazy loading por feature y guards (`authGuard`, `guestGuard`, `homeGuard`,
  `tenantGuard`, `roleGuard`, `permissionGuard`).
- Theming dinámico por tenant y modo claro/oscuro.
- PWA: manifest, iconos y service worker configurado por entorno.
- Documentación, README y tests de infraestructura y lógica pura.

**Fuera de alcance (deliberadamente)**

- Vistas de negocio de proyectos, asignaciones, empleados, evidencias, informes y
  retroalimentación (hoy son marcadores con su ruta y su navegación listas).
- CRUDs y formularios de negocio (los módulos siguen siendo marcadores).
- Mi perfil y la gestión de cuenta (aparecen en el menú de usuario como pendientes).
- Integración real con API, PostgreSQL, S3 y notificaciones push.
- Offline completo, IndexedDB y background sync.

Cada módulo ya tiene su carpeta, su `routes.ts`, su entrada de navegación con icono y su
indicador en el panel cuando corresponde: sólo falta implementar las páginas.
