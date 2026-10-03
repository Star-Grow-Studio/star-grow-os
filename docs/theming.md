# Theming dinámico

## Principio

La interfaz **nunca** decide colores por nombre de empresa. El tema es el resultado de
traducir el branding del tenant a tokens:

```text
TenantConfig.branding
        ↓
ThemeService.applyBranding()
        ↓
CSS variables en <html>
        ↓
Componentes (que sólo usan var(--token))
```

Prohibido:

```scss
.opera-button { background: #123456; }      // ❌ marca hardcodeada
```

```ts
if (tenant === 'opera') { ... }             // ❌ lógica por nombre de cliente
```

## Tres capas de tokens

| Capa | Archivo | Uso |
| --- | --- | --- |
| Primitivos | `src/styles/_tokens.scss` | Paleta, radios, sombras, z-index, transiciones, medidas de layout |
| Escalas | `_spacing.scss`, `_typography.scss`, `_breakpoints.scss` | Espaciado, tamaño de texto, media queries |
| Semánticos (runtime) | `_theme.scss` | CSS variables que consume la UI y que ThemeService sobrescribe |

Los componentes consumen **siempre** la capa semántica (`var(--color-primary)`), nunca los
primitivos.

## Contrato entre SCSS y TypeScript

`src/app/core/theme/models/theme.model.ts` define las variables que ThemeService puede
sobrescribir:

```ts
export const THEME_CSS_VARIABLES = {
  primary: '--color-primary',
  secondary: '--color-secondary',
  accent: '--color-accent',
  success: '--color-success',
  warning: '--color-warning',
  danger: '--color-danger',
  onPrimary: '--color-on-primary',
  radiusBase: '--radius-base',
} as const;
```

Estas variables deben existir con un valor por defecto en `src/styles/_theme.scss`. Si
añades una variable nueva, actualiza **ambos** archivos.

## Qué hace ThemeService

1. Escribe los 6 colores de marca del tenant como variables CSS.
2. Calcula `--color-on-primary` (texto legible sobre el color primario) con
   `shared/utils/color.util.ts`.
3. Aplica `--radius-base` si el tenant define un radio propio.
4. Actualiza el favicon (`link[rel="icon"]`) y el `theme-color` (PWA).
5. Resuelve y aplica el modo de tema (`light` · `dark` · `system`).
6. `reset()` elimina las variables en línea, de modo que vuelven a aplicarse los valores
   por defecto definidos en SCSS (única fuente de verdad de los defaults).

Se aplica desde `TenantService.setConfig()` — nunca desde componentes.

## Derivados automáticos

Los tonos suaves y las superficies se calculan en CSS a partir del color base, así que un
cambio de marca se propaga solo:

```scss
--color-primary-soft: color-mix(in srgb, var(--color-primary) 12%, transparent);
--color-success-soft: color-mix(in srgb, var(--color-success) 14%, transparent);
```

## Modo claro / oscuro

- `[data-theme='dark']` en `_theme.scss` redefine superficies, bordes y texto.
- ThemeService aplica el atributo a partir del modo efectivo:
  - El branding del tenant **propone** un modo (`TenantBranding.themeMode`); con
    `system` se delega en la preferencia del sistema operativo.
  - En cuanto el usuario elige el suyo (menú de cuenta → «Tema»), su elección
    **prevalece** sobre la del branding y se conserva entre sesiones.
- Con `system` se escucha `prefers-color-scheme` y se reacciona al cambio.
- La preferencia del usuario (`ThemeService.setThemeMode`) se persiste en
  `theme.mode` (ver `core/storage/storage-keys.ts`), con el prefijo `sgo.`.

El control de tema vive en el menú de cuenta (`layouts/tenant/components/user-menu`)
y sólo traduce la interacción: quien aplica y guarda el modo es `ThemeService`.
No existe un componente por tema: toda la interfaz responde a `var(--color-*)`.

## Gráficas

Las gráficas del panel (`features/dashboard/components/*-chart`) **no usan
librerías**: son HTML/CSS más un `<svg>` mínimo para la línea y el área, con las
coordenadas calculadas en `features/dashboard/models/chart.util.ts` (lógica pura,
probada en `chart.util.spec.ts`).

- El área de dibujo es el marco (`chart__frame`), dentro del recuadro
  (`chart__plot`): alto fijo y coordenadas en `%`, así que la gráfica se adapta
  al ancho sin JavaScript. El recuadro reserva además un margen superior para las
  etiquetas que se pintan por encima de su ancla: el valor más alto de la escala
  nunca invade el encabezado de la tarjeta, donde va el título.
- La retícula, los ejes, los puntos, las etiquetas y la leyenda son HTML: el
  texto mantiene el tamaño real de la escala tipográfica.
- Los colores salen de tokens: `--color-chart-grid`, `--color-chart-axis`,
  `--color-chart-value`, `--color-chart-neutral`, `--color-chart-area` y los
  colores semánticos de cada serie (`--color-success`, `--color-info`…). Al ser
  tokens, el modo oscuro y el branding se aplican sin tocar las gráficas.
- La estructura común se comparte con `@include chart.chart-layout`
  (`src/styles/_charts.scss`).

## Responsive y mobile first

- Los breakpoints viven en `_breakpoints.scss`; se usan con `@include bp.up('md')`.
- No se escriben media queries con valores literales en los componentes.
- El shell de aplicación (sidebar + header + contenido) es columna en móvil y fila desde
  `lg`, mediante el mixin compartido `_shell.scss` (`app-shell-layout`).

## Mixins disponibles

| Mixin | Uso |
| --- | --- |
| `m.focus-ring` | Anillo de foco accesible |
| `m.surface($elevation)` | Tarjeta/panel con borde, radio y sombra |
| `m.elevation('sm' \| 'md' \| 'lg')` | Sombra basada en tokens |
| `m.truncate`, `m.visually-hidden`, `m.interactive`, `m.scrollable-y` | Utilidades |
| `m.content-area` | Área de contenido del shell con padding responsive |
| `m.menu-item` | Acción de un menú desplegable (`role="menuitem"`) |
| `m.menu-divider` | Separador interno de un menú |
| `m.card-link` | Enlace de acción del encabezado de una card («Ver todos») |
| `chart.chart-layout` | Estructura base de una gráfica (`chart__*`) |
| `shell.app-shell-layout` | Estructura completa del shell |
| `bp.up('lg')`, `bp.down('sm')`, `bp.between('sm','lg')` | Media queries |

Los componentes reciben `src/styles` como ruta de carga
(`stylePreprocessorOptions.includePaths` en `angular.json`), por lo que basta con:

```scss
@use 'breakpoints' as bp;
@use 'mixins' as m;
```

## Añadir un token nuevo

1. Definir el valor por defecto en `src/styles/_theme.scss` (y su variante oscura si
   aplica).
2. Si el tenant debe poder personalizarlo, añadirlo a `TenantBranding` y a
   `THEME_CSS_VARIABLES`, y aplicarlo en `ThemeService.applyBranding()`.
3. Consumirlo en los componentes con `var(--nuevo-token)`.
4. Documentarlo en esta página.
