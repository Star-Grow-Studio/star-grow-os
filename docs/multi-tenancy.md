# Multi-tenancy

## Concepto

Star Grow OS es un SaaS donde cada **tenant** es una empresa cliente con su propia
configuración visual, sus módulos contratados y sus preferencias regionales. `OPERA` (o
cualquier otro cliente) es un tenant más: **no existe ningún tenant hardcodeado** en el
frontend.

```text
Star Grow OS
├── Platform   (equipo Star Grow Studio: /platform)
└── Tenants    (empresa-a, empresa-b, empresa-c…: /app)
```

## Flujo de resolución

```text
1. hostname                empresa-a.stargrowos.com
2. TenantResolver          extrae el slug → 'empresa-a'
3. TenantGateway           carga la configuración (API real o simulada)
4. TenantService           guarda el estado (única fuente de verdad)
5. ThemeService            aplica el branding como CSS variables
6. Navegación y módulos    se filtran por TenantFeatures
```

### 1. Resolución (`core/tenant/services`)

- `TenantResolver` es la abstracción; `HostnameTenantResolver` la implementación actual.
- Es el **único** punto de la aplicación que lee `window.location`.
- Reglas de resolución, en orden:
  1. `?tenant=<slug>` — sólo si `useMockBackend` está activo (herramienta de desarrollo).
  2. Primer subdominio si el host tiene ≥ 3 etiquetas y no está en `reservedSubdomains`
     (`www`, `app`, `api`, `admin`, `staging`, `localhost`).
  3. `defaultSlug` de la configuración (`demo`), para `localhost` o dominios raíz.
- `resolve()` es asíncrona a propósito: mañana podría resolverse desde la API o desde un
  claim del token sin cambiar consumidores.

### 2. Carga de la configuración (`TenantGateway`)

- `HttpTenantGateway` → `GET {apiUrl}/tenants/{slug}/config` (backend NestJS).
- `MockTenantGateway` → genera una configuración determinista a partir del slug (sólo
  desarrollo). Deriva el color de marca con un hash del slug para poder comprobar el
  theming dinámico sin backend.
- La elección se hace exclusivamente en `core.providers.ts` según
  `AppConfig.features.useMockBackend`.

### 3. Estado (`TenantService`)

`TenantService` es la única fuente de verdad del tenant:

```ts
readonly tenant      = computed(() => this.state().tenant);
readonly tenantId    = computed(() => this.state().tenant?.id ?? null);
readonly tenantSlug  = computed(() => this.state().tenant?.slug ?? null);
readonly branding    = computed(() => this.state().branding);
readonly features    = computed(() => this.state().features);
readonly settings    = computed(() => this.state().settings);
readonly isLoaded    = computed(...);
readonly isLoading   = computed(...);
readonly error       = computed(...);

isFeatureEnabled(feature: TenantFeatureKey): boolean;
loadTenant(options?: { force?: boolean }): Promise<Tenant>;
setTenant(tenant: Tenant | null): void;
setConfig(config: TenantConfig): void;
clearTenant(): void;
```

- Si el tenant ya está cargado, `loadTenant()` no vuelve a pedir datos.
- Las llamadas concurrentes comparten la misma promesa (sin cargas duplicadas).
- Un fallo se normaliza como `AppError` con `kind: 'tenant-unavailable'`.

### 4. Modelo de configuración

```ts
interface TenantConfig {
  tenant: Tenant;            // identidad y estado
  branding: TenantBranding;  // colores, logo, radio, modo de tema
  features: TenantFeatures;  // módulos contratados
  settings: TenantSettings;  // locale, timezone, formato de fecha, moneda
}
```

- `TenantFeatures` declara los módulos (projects, assignments, employees, evidence,
  reports, feedback, analytics). Un módulo ausente = deshabilitado (fail-safe).
- `TenantSettings` tiene valores neutros por defecto; la API los sobrescribe.

### 5. Guards y rutas

- `tenantGuard` (área `/app`): carga el tenant si hace falta y redirige a
  `/tenant-no-disponible` si falla.
- `tenantResolver` (área `/auth`): intento **opcional** de cargar la marca para el login;
  si falla, no bloquea el acceso.

### 6. Consumo en la UI

- Navegación: `TenantNavigationService` cruza el rol del usuario con los módulos del
  tenant (ver `layouts/tenant/navigation`).
- Branding: sólo `ThemeService` traduce el branding a CSS variables.
- Título del documento: `BrandedTitleStrategy` compone
  `«<Página> · <Tenant> · Star Grow OS»`.

## Añadir un tenant nuevo (proceso con backend real)

1. Crear el tenant en la base de datos (tabla `tenants`) con `slug` único y estado
   `active`.
2. Cargar su configuración: branding, módulos contratados y preferencias regionales.
3. Asignar el subdominio: `empresa-x.stargrowos.com` (o el dominio propio del cliente).
4. Entregar usuarios y roles (ver `permissions`).
5. **Sin cambios en el frontend.** Si el slug es nuevo y el DNS apunta a la app, la
   configuración se carga sola.

Si el cliente necesita un color nuevo, un logo o módulos distintos, se cambia su
configuración en la API, no el código.

## Seguridad (importante)

- El frontend **no** es la capa de seguridad: la cabecera de tenant
  (`X-Tenant-Slug`) y los guards sólo gobiernan la interfaz.
- El aislamiento real (row-level security, validación de pertenencia del usuario al
  tenant y autorización por permiso) debe implementarse y probarse en el backend.
- El parámetro `?tenant=` sólo se evalúa con backend simulado para no permitir
  suplantación en producción.

## Referencias de código

| Necesidad | Archivo |
| --- | --- |
| Contratos de tenant | `core/tenant/models/*` |
| Resolución (hostname) | `core/tenant/services/hostname-tenant-resolver.ts` |
| Puerto de carga | `core/tenant/services/tenant-gateway.ts` |
| Estado y orquestación | `core/tenant/services/tenant.service.ts` |
| Guard / resolver | `core/tenant/guards/tenant.guard.ts`, `core/tenant/resolvers/tenant.resolver.ts` |
| Datos simulados | `core/tenant/mocks/mock-tenant-gateway.ts` |
| Navegación por rol/módulo | `layouts/tenant/navigation/*` |
