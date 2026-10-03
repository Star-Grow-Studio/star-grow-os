import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { THEME_CSS_VARIABLES } from '@core/theme/models/theme.model';

/**
 * Guarda del contrato de variables CSS.
 *
 * Un `var(--token)` que no existe no rompe la compilación: se resuelve como un
 * valor inválido. Y dentro de un shorthand (`animation`, `transition`,
 * `background`…) un valor inválido anula la declaración **completa**. Ese es el
 * fallo que dejó la interfaz en blanco: `--easing-emphasized` se consumía en
 * siete animaciones sin estar declarado, así que la animación de entrada nunca
 * llegaba a existir y los bloques conservaban el `opacity: 0` de su estado
 * previo.
 *
 * Esta prueba recorre los SCSS de `src/` y exige que toda variable consumida
 * —sin valor de reserva— esté declarada en algún SCSS o la escriba ThemeService
 * en tiempo de ejecución (`THEME_CSS_VARIABLES`).
 */
describe('Contrato de variables CSS', () => {
  it('declara todas las variables que consumen los estilos', () => {
    const { usages, isDefined } = inspectStyles();
    const missing = usages.filter((usage) => !isDefined(usage.name));

    expect(missing.map(format)).toEqual([]);
  });
});

/** Uso de una variable CSS dentro de una hoja de estilos. */
interface VariableUsage {
  file: string;
  line: number;
  name: string;
}

/** Resultado del análisis de las hojas de estilos. */
interface StyleInspection {
  usages: VariableUsage[];
  declared: Set<string>;
  isDefined: (name: string) => boolean;
}

/** Raíz desde la que se recorren las hojas de estilos. */
const SOURCES = join(process.cwd(), 'src');

/** Hojas de estilos parciales de la aplicación. */
const STYLE_EXTENSION = '.scss';

/** `var(--token)` o `var(--token, reserva)`: sólo interesa el primero. */
const USAGE_PATTERN = /var\(\s*([^,)]+)\s*(,?)/g;

/** Nombre literal: las variables construidas con interpolación se aceptan. */
const STATIC_NAME_PATTERN = /^--[a-z0-9-]+$/;

/** `--token:` en la declaración (admite interpolación de SCSS en el nombre). */
const DECLARATION_PATTERN = /(--[a-z0-9-]*(?:#\{[^}]*\})?)\s*:/g;

function inspectStyles(): StyleInspection {
  const usages: VariableUsage[] = [];
  const declared = new Set<string>(Object.values(THEME_CSS_VARIABLES));
  const prefixed: string[] = [];

  for (const file of styleSheets(SOURCES)) {
    const lines = withoutComments(readFileSync(file, 'utf8')).split(/\r?\n/);

    lines.forEach((content, index) => {
      for (const match of content.matchAll(DECLARATION_PATTERN)) {
        const name = match[1];
        const interpolation = name.indexOf('#{');

        // Los nombres generados (`--font-size-#{$name}`) se aceptan por prefijo.
        if (interpolation === -1) {
          declared.add(name);
        } else {
          prefixed.push(name.slice(0, interpolation));
        }
      }

      for (const match of content.matchAll(USAGE_PATTERN)) {
        const name = match[1].trim();

        // Con valor de reserva el estilo nunca se queda sin resolver, y un nombre
        // interpolado (`var(--shadow-#{$level})`) sólo se conoce al usarlo.
        if (match[2] !== ',' && STATIC_NAME_PATTERN.test(name)) {
          usages.push({ file, line: index + 1, name });
        }
      }
    });
  }

  return {
    usages,
    declared,
    isDefined: (name) => declared.has(name) || prefixed.some((prefix) => name.startsWith(prefix)),
  };
}

function styleSheets(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      return styleSheets(path);
    }

    return entry.name.endsWith(STYLE_EXTENSION) ? [path] : [];
  });
}

/**
 * Los comentarios pueden citar variables a modo de ejemplo: se descartan para
 * que la prueba sólo mire lo que el navegador interpreta.
 */
function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

function format(usage: VariableUsage): string {
  return `${relative(process.cwd(), usage.file)}:${usage.line} → var(${usage.name})`;
}
