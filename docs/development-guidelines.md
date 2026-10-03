# Guías de desarrollo

## Comandos

```bash
npm run start                                  # desarrollo con backend simulado
npm run build                                  # build de producción
npx ng build --configuration staging           # build de staging
npm run test                                   # tests (Vitest, ejecución única)
npm run test:watch                             # tests en watch
npm run icons:sync                             # regenera el registro de iconos (Tabler Icons)
```

Antes de dar por cerrado un cambio: `npm run build` y `npm run test` deben pasar.

## Estructura de una feature

```text
features/<dominio>/
├── pages/          # vistas enrutadas (una carpeta por página)
├── components/     # piezas internas del dominio
├── services/       # acceso a datos del dominio (HttpClient + apiUrlFor)
├── models/         # tipos del dominio
├── routes.ts       # exporta <DOMINIO>_ROUTES
└── index.ts        # barrel mínimo
```

Reglas:

- Una feature es autónoma: no importa de otras features.
- Si dos features necesitan lo mismo, la pieza sube a `shared` (si es agnóstica) o se
  comparte vía `core` (si es infraestructura). Nunca se importa "featura a feature".
- Una feature no crea `src/app/components`, `src/app/services`, etc.

## Convenciones de código

### Componentes

- Standalone (por defecto), `ChangeDetectionStrategy.OnPush`.
- Selector con prefijo `sg-`; nombre de clase con sufijo `Component` (o `Page` para
  páginas enrutadas).
- Entradas/salidas con `input()` / `output()`; nada de `@Input`/`@Output`.
- Plantilla y estilos:
  - inline para piezas presentacionales pequeñas (< ~40 líneas);
  - archivos separados (`.html`, `.scss`) para el resto.
- Sin lógica de negocio en la plantilla: se resuelve en `computed` del componente.

### Servicios

- `providedIn: 'root'` salvo que necesiten ciclo de vida por componente (los servicios de
  layout se proveen en el componente).
- Estado con `signal`; derivados con `computed`; `asReadonly()` para exponer.
- Una responsabilidad por servicio: estado, puerto externo u orquestación, no las tres.
- Contratos externos como clase abstracta (se usa como token de DI) o interfaz.

### Tipado

- Prohibido `any`. Si algo es desconocido, `unknown` + validación.
- Preferir uniones literales y enums a strings sueltos.
- Evitar `as` (casts); si es imprescindible, justificar en un comentario.
- `strict`, `strictTemplates` y `noPropertyAccessFromIndexSignature` están activos.

### Errores y logging

- Todo error se normaliza con `toAppError()`; el consumidor recibe `AppError`.
- El mensaje de usuario nunca expone detalles técnicos.
- Logging con `LoggerService` (respeta el nivel del entorno). Nada de `console.*` fuera de
  `main.ts` (arranque) y del propio logger.
- Marcar las peticiones que no deben notificar con `createHttpContext({ silentError: true })`.

### HTTP

- Nunca escribir URLs literales: usar `API_ROUTES` + `AppConfigService.apiUrlFor()`.
- Declarar el contexto de cada petición (`skipAuth`, `skipTenant`, `silentError`,
  `skipLoading`) en lugar de inspeccionar URLs en los interceptores.

### Estilos

- Consumir tokens: `var(--color-*)`, `var(--space-*)`, `var(--radius-*)`, `var(--shadow-*)`.
- Nada de valores arbitrarios repetidos; si falta un token, se añade (ver docs/theming.md).
- Mobile first: estilos base para móvil y `@include bp.up('md')` para ampliar.
- Breakpoints y mixins de `src/styles` vía `@use 'breakpoints' as bp;`.
- **Una variable inexistente no falla al compilar**: `var(--token)` sin declarar se
  resuelve como valor inválido y, dentro de un shorthand (`animation`, `transition`,
  `background`…), anula la declaración **completa**. Toda variable que se consuma sin
  valor de reserva tiene que estar declarada en `src/styles/_theme.scss` o la escribe
  ThemeService (`core/theme/models/theme.model.ts`). Lo verifica
  `src/styles/theme-variables.spec.ts`, que recorre los SCSS del proyecto.

### Iconos

- Fuente única: **Tabler Icons** (`@tabler/icons`, MIT), instalada como dependencia de
  desarrollo. No se dibuja ni se copia geometría a mano.
- Se usan siempre con `<sg-icon [name]="…" />`; `name` está tipado (`IconName`), así que un
  icono inexistente es un error de compilación.
- El registro (`shared/components/icon/icon-registry.ts`) es un **fichero generado**: los
  alias se declaran en `tools/sync-tabler-icons.mjs` y se aplican con `npm run icons:sync`.
- Sólo se registran iconos en uso; el script avisa de los alias que nadie referencia.
- Ninguna feature importa `@tabler/icons` directamente: siempre pasa por `sg-icon`.

### Movimiento y animaciones

- La entrada de un bloque se resuelve con la directiva `sgReveal`
  (`shared/directives/reveal.directive.ts`): añade `sg-reveal` y, cuando el bloque
  entra por primera vez en el viewport, `sg-reveal--in`, que dispara la animación
  **una sola vez**. El estado final es siempre el visible: sin
  `IntersectionObserver` o con `prefers-reduced-motion` el contenido se muestra
  igual.
- El escalonado entre bloques hermanos se controla desde el contenedor con
  `--sg-reveal-delay`; las animaciones concretas (trazo de una gráfica, barras,
  filas de una lista) viven en los estilos del componente.
- Los estilos de las clases de entrada están en `src/styles/_motion.scss` y son
  globales (la directiva no puede encapsularlos).
- **Ninguna animación puede ser la única razón por la que algo se ve.** El estado final
  (`opacity: 1`, `transform: none`) se declara explícitamente y el estado oculto se
  limita a `:not(.sg-reveal--in)`, de modo que deja de aplicarse en cuanto el bloque se
  revela. El peor fallo posible es «sin animación», nunca «contenido invisible»: una
  animación que no llegue a ejecutarse (por ejemplo, por un token sin resolver) deja el
  bloque visible.
- Ayudas flotantes: `sgTooltip` monta el panel en `document.body` para no
  recortarse ni crear scroll en contenedores con desbordamiento. Su nombre
  accesible lo aporta el `aria-label` del control, no el tooltip.

### Barrels

- `index.ts` por carpeta de dominio cuando simplifica imports.
- No crear barrels gigantes que reexporten todo el proyecto (riesgo de ciclos): `shared`
  expone barrels de subcarpeta y `shared.ts`.

### Imports y alias

```ts
import { TenantService } from '@core/tenant/services/tenant.service';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { PROJECTS_ROUTES } from '@features/projects/routes';
import { environment } from '@env/environment';
```

Alias disponibles: `@core/*`, `@shared/*`, `@features/*`, `@layouts/*`, `@env/*`.

## Tests

- Ubicación: junto al archivo probado (`*.spec.ts`).
- Se prioriza infraestructura crítica (tenant, tema, guards, permisos) y lógica pura.
- Stubs manuales antes que librerías de mocking: clases falsas junto al test.
- No crear tests artificiales para cubrir líneas.

### Ejecución

```bash
npm run test          # una pasada
npm run test:watch    # watch
```

- Runner: `@angular/build:unit-test` con Vitest + jsdom.
- `vitest.config.ts` (registrado con `runnerConfig` en `angular.json`) fija
  `maxWorkers: 1`: Vitest usa un timeout fijo de 5 s para arrancar workers y con la
  caché fría se supera con facilidad.
- `vitest` se mantiene en la versión que declara Angular (`4.0.8`), de modo que el setup
  de TestBed y el runner sean siempre la misma pareja.
- Error conocido: si aparece
  `Vitest failed to find the runner` en `angular:test-bed-init`, procede de la
  integración `@angular/build` ↔ Vitest y ocurre **antes** de ejecutar los tests del
  proyecto. Se resuelve alineando ambas versiones; las specs se siguen compilando y
  validando en el paso de *bundle* de `ng test` y en `npm run build`.


## Checklist antes de un commit

- [ ] `npm run build` sin errores ni avisos nuevos.
- [ ] `npm run test` en verde.
- [ ] Sin `any`, sin `console.*`, sin casts injustificados.
- [ ] Sin TODOs ni código muerto.
- [ ] Sin importaciones de `features` desde `core`/`shared`.
- [ ] Sin referencias a tenants concretos ni validaciones por nombre de empresa.
- [ ] Rutas y textos centralizados donde corresponde.
- [ ] Si se añaden o cambian iconos: `npm run icons:sync` (sin alias sin uso).
- [ ] Documentación actualizada si cambia la arquitectura.
