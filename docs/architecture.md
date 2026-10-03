# Arquitectura de Star Grow OS

## Visión general

Star Grow OS es un SaaS multi-tenant. La aplicación se organiza en cuatro capas con
reglas de dependencia estrictas:

```text
┌──────────────────────────────────────────────────────────────┐
│ features/   Módulos de negocio, autónomos y con lazy loading │
├──────────────────────────────────────────────────────────────┤
│ layouts/    Shells visuales (auth, platform, tenant)         │
├──────────────────────────────────────────────────────────────┤
│ core/       Infraestructura global (auth, tenant, theme…)    │
├──────────────────────────────────────────────────────────────┤
│ shared/     Reutilizable y agnóstico del negocio             │
└──────────────────────────────────────────────────────────────┘
```

Dependencias permitidas:

| Capa | Puede importar de | Nunca importa de |
| --- | --- | --- |
| `features` | `core`, `shared` | otras `features` |
| `layouts` | `core`, `shared` | `features` |
| `core` | `shared` | `features`, `layouts` |
| `shared` | — | `core`, `features`, `layouts` |

## Estructura de carpetas

```text
src/
├── environments/          # Configuración por entorno
├── styles/                # Tokens, tema, tipografía, utilidades SCSS
├── app/
│   ├── core/
│   │   ├── auth/          # models · services · guards
│   │   ├── tenant/        # models · services · resolvers · guards · mocks
│   │   ├── permissions/   # models · constants · services · guards
│   │   ├── theme/         # models · services
│   │   ├── http/          # interceptors · handlers · models
│   │   ├── config/        # models · services
│   │   ├── notifications/ # models · services
│   │   ├── loading/       # services
│   │   ├── storage/       # models · services
│   │   ├── error-handler/ # services
│   │   └── core.providers.ts
│   ├── shared/
│   │   ├── components/    # UI agnóstica (sg-*)
│   │   ├── models/        # Tipos compartidos (AppError, NavItem…)
│   │   ├── constants/     # Rutas y parámetros
│   │   ├── utils/         # Funciones puras (color, fábricas de rutas)
│   │   ├── types/         # Tipos auxiliares
│   │   ├── directives/    # (documentado, aún vacío)
│   │   ├── pipes/         # (documentado, aún vacío)
│   │   └── shared.ts
│   ├── layouts/{auth,platform,tenant}
│   ├── features/{auth,dashboard,platform,projects,assignments,employees,
│   │             evidence,reports,feedback,notifications,settings}
│   ├── app.component.ts
│   ├── app.config.ts
│   └── app.routes.ts
```

## Arranque de la aplicación

1. `src/main.ts` → `bootstrapApplication(AppComponent, appConfig)`.
2. `app.config.ts` (composition root) registra:
   - `provideCore(environment)`: configuración, `ErrorHandler`, `TitleStrategy`,
     restauración de sesión y puertos externos (auth/tenant).
   - `provideRouter` con `withComponentInputBinding()` y restauración de scroll.
   - `provideHttpClient` con la cadena de interceptores.
   - `provideServiceWorker` según el entorno.
3. `AppComponent` monta el indicador global de carga, el host de notificaciones y el
   `router-outlet`; los layouts hacen el resto.

`core.providers.ts` es el **único** lugar donde se decide qué implementación se usa para
cada puerto (`TenantGateway`, `AuthApi`, `TenantResolver`). Ninguna feature elige
implementaciones.

## Estado

- Signals en servicios, sin NgRx.
- Fuentes de verdad únicas:
  - `SessionService` → usuario, tokens, roles y permisos.
  - `TenantService` → tenant, branding, módulos y preferencias.
  - `LoadingService` → operaciones en curso.
  - `NotificationService` → avisos de interfaz.
- El resto de servicios derivan con `computed` (por ejemplo `PermissionService`).

## Errores y logging

```text
Error (HTTP o runtime)
      ↓
toAppError()                 # core/http/handlers/error-normalizer
      ↓
AppErrorHandlerService       # registra + notifica al usuario
      ↓
LoggerService / NotificationService
```

- `AppError` separa siempre `userMessage` (seguro para mostrar) de
  `technicalMessage` (sólo logging).
- El `ErrorHandler` global captura lo no controlado.
- Los interceptores marcan peticiones silenciosas con `SILENT_ERROR`.

## Decisiones técnicas

| Decisión | Motivo |
| --- | --- |
| Sin SSR | No es necesario en esta etapa; reduce superficie y complejidad. |
| Zoneless (Angular 21 por defecto) | Menos magia, mejor rendimiento y encaja con signals. |
| Sin NgModules | Standalone + lazy loading cubre el 100 % de los casos actuales. |
| Sin librería de UI | Se evita acoplar el branding por tenant; los tokens son propios. |
| Sin NgRx | Signals + servicios bastan; se valorará un store sólo si aparece necesidad real. |
| Interfaces/abstractas para puertos externos | Permiten sustituir API real por simulada y testear sin HTTP. |
| Path aliases (`@core/*`, `@shared/*`…) | Imports legibles y sin `../../../`. |
| Vitest + jsdom | Runner por defecto del CLI en esta versión. |
| Sin ESLint todavía | Se valoró añadirlo; `strict` + `strictTemplates` cubren el grueso. Añadirlo es un `ng add angular-eslint`. |

## Pendiente de decidir con el backend

- Transporte del token: hoy `localStorage`/`sessionStorage`; se evaluará cookie
  `httpOnly` cuando exista la API.
- Refresh automático de token (hoy existe `AuthService.refreshSession()` manual).
- Estrategia de i18n y formato regional a partir de `TenantSettings`.
