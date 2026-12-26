/**
 * Star Grow OS · Registro de iconos desde Tabler Icons.
 * -----------------------------------------------------------------------------
 * El sistema de iconos NO dibuja geometría propia: la fuente única es
 * `@tabler/icons` (MIT), que se instala desde npm. Este script lee los SVG de la
 * librería y genera `src/app/shared/components/icon/icon-registry.ts`, un fichero
 * GENERADO que no se edita a mano.
 *
 * Añadir o cambiar un icono:
 *   1. Se añade el alias y su nombre Tabler en ICON_GROUPS.
 *   2. `npm run icons:sync`
 *
 * El script valida que cada nombre exista en la versión instalada (falla con un
 * mensaje claro si Tabler lo renombra), avisa de los alias sin uso y resume el
 * resultado.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const TABLER_DIR = join(ROOT, 'node_modules', '@tabler', 'icons');
const SOURCE_DIR = join(TABLER_DIR, 'icons', 'outline');
const TARGET = join(ROOT, 'src', 'app', 'shared', 'components', 'icon', 'icon-registry.ts');
const SRC_DIR = join(ROOT, 'src', 'app');
const PRINT_WIDTH = 100;
/** Fondo transparente de 24×24 que acompaña a cada icono: no se dibuja. */
const TRAILING_PATH = 'M0 0h24v24H0z';

/** Alias del sistema → nombre del icono en Tabler Icons. */
const ICON_GROUPS = [
  {
    title: 'Navegación y estructura',
    icons: {
      dashboard: 'layout-dashboard',
      menu: 'menu-2',
      'wifi-off': 'wifi-off',
      building: 'building',
      layers: 'stack-2',
      settings: 'settings',
      shield: 'shield-check',
      'layout-grid': 'layout-grid',
      'corner-down-right': 'corner-down-right',
    },
  },
  {
    title: 'Módulos del catálogo',
    icons: {
      folder: 'folder',
      folders: 'folders',
      clipboard: 'clipboard-list',
      'list-check': 'list-check',
      users: 'users',
      image: 'photo',
      chart: 'chart-bar',
      'trend-up': 'trending-up',
      'trend-down': 'trending-down',
      message: 'message',
      bell: 'bell',
    },
  },
  {
    title: 'Acciones',
    icons: {
      plus: 'plus',
      minus: 'minus',
      search: 'search',
      filter: 'filter',
      calendar: 'calendar',
      check: 'check',
      'check-circle': 'circle-check',
      'chevron-right': 'chevron-right',
      'chevron-left': 'chevron-left',
      'chevron-down': 'chevron-down',
      'arrow-right': 'arrow-right',
      x: 'x',
      'log-out': 'logout',
      copy: 'copy',
      'dots': 'dots',
      'dots-vertical': 'dots-vertical',
      'external-link': 'external-link',
      pencil: 'pencil',
      trash: 'trash',
      'chevron-up': 'chevron-up',
      'arrow-left': 'arrow-left',
      camera: 'camera',
      upload: 'upload',
      download: 'download',
      'photo-plus': 'photo-plus',
      refresh: 'refresh',
      'player-play': 'player-play',
      'player-pause': 'player-pause',
      repeat: 'repeat',
      history: 'history',
      send: 'send',
      paperclip: 'paperclip',
    },
  },
  {
    title: 'Ajustes de interfaz',
    icons: {
      sun: 'sun',
      moon: 'moon',
      'device-desktop': 'device-desktop',
    },
  },
  {
    title: 'Datos y contexto',
    icons: {
      'credit-card': 'credit-card',
      sparkles: 'sparkles',
      star: 'star',
      globe: 'globe',
      database: 'database',
      palette: 'palette',
      user: 'user',
      mail: 'mail',
      phone: 'phone',
      clock: 'clock',
      lock: 'lock',
      eye: 'eye',
      'eye-off': 'eye-off',
      alert: 'alert-triangle',
      'alert-circle': 'alert-circle',
      'map-pin': 'map-pin',
      'current-location': 'current-location',
      'info-circle': 'info-circle',
      tag: 'tag',
      monitor: 'device-desktop',
      smartphone: 'device-mobile',
      tablet: 'device-tablet',
      box: 'box',
      'message-circle': 'message-circle',
    },
  },
];

/** Trazos (`d`) de un icono de Tabler, ya normalizados a lista de `path`. */
function iconPaths(name) {
  const file = join(SOURCE_DIR, `${name}.svg`);

  if (!existsSync(file)) {
    throw new Error(
      `El icono «${name}» no existe en @tabler/icons: revisa ICON_GROUPS, ` +
        `puede haberse renombrado en la librería.`,
    );
  }

  const markup = readFileSync(file, 'utf8');
  const elements = [
    ...markup.matchAll(/<(path|circle|rect|line|polyline|polygon|ellipse)\b[^>]*>/g),
  ];
  const paths = [];

  for (const [element] of elements) {
    const tag = element.match(/^<(\w+)/)[1];

    if (tag !== 'path') {
      throw new Error(
        `El icono «${name}» usa <${tag}> y el registro sólo admite trazos: ` +
          `elige otro icono en ICON_GROUPS o amplía el generador.`,
      );
    }

    const d = element.match(/\sd="([^"]+)"/)?.[1];

    if (!d || d === TRAILING_PATH || paths.includes(d)) {
      continue;
    }

    paths.push(d);
  }

  if (paths.length === 0) {
    throw new Error(`El icono «${name}» no tiene trazos dibujables.`);
  }

  return paths;
}

/** Entrada del registro, en una línea si cabe dentro del ancho de impresión. */
function renderEntry(alias, paths) {
  const key = /^[A-Za-z_$][\w$]*$/.test(alias) ? alias : `'${alias}'`;
  const inline = `  ${key}: [${paths.map((path) => `'${path}'`).join(', ')}],`;

  if (inline.length <= PRINT_WIDTH) {
    return inline;
  }

  return [`  ${key}: [`, ...paths.map((path) => `    '${path}',`), '  ],'].join('\n');
}

/** Ficheros de la aplicación donde se pueden usar los iconos. */
function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);

    if (entry.isDirectory()) {
      return sourceFiles(full);
    }

    const isSource = extname(entry.name) === '.ts' || extname(entry.name) === '.html';

    return isSource && full !== TARGET ? [full] : [];
  });
}

/** Alias que ningún fichero de `src/app` menciona (heurística: literal). */
function unusedAliases(aliases, files) {
  const contents = files.map((file) => readFileSync(file, 'utf8'));
  const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  return aliases.filter((alias) => {
    const pattern = new RegExp(`['"\`]${escape(alias)}['"\`]`);

    return !contents.some((content) => pattern.test(content));
  });
}

const version = JSON.parse(readFileSync(join(TABLER_DIR, 'package.json'), 'utf8')).version;
const groups = ICON_GROUPS.map(({ title, icons }) => ({
  title,
  entries: Object.entries(icons).map(([alias, tablerName]) => ({
    alias,
    paths: iconPaths(tablerName),
  })),
}));
const aliases = groups.flatMap((group) => group.entries.map((entry) => entry.alias));
const targetPath = relative(ROOT, TARGET).replace(/\\/g, '/');

const header = `// =============================================================================
// Star Grow OS · Registro de iconos
// -----------------------------------------------------------------------------
// FICHERO GENERADO — no se edita a mano.
//
// Fuente única de la geometría: Tabler Icons ${version} (MIT). Rejilla 24×24,
// trazo redondeado y color heredado de \`currentColor\`. Para añadir o cambiar un
// icono: \`tools/sync-tabler-icons.mjs\` + \`npm run icons:sync\`.
//
// Regla: sólo se registran iconos que están en uso (lo comprueba el script).
// =============================================================================
`;

const body = groups
  .map(
    ({ title, entries }) =>
      `  /* ${title} */\n${entries
        .map((entry) => renderEntry(entry.alias, entry.paths))
        .join('\n')}`,
  )
  .join('\n\n');

const output = `${header}
export const ICON_PATHS = {
${body}
} as const satisfies Record<string, readonly string[]>;

/** Nombres de icono disponibles. */
export type IconName = keyof typeof ICON_PATHS;
`;

const lineEnding =
  existsSync(TARGET) && readFileSync(TARGET, 'utf8').includes('\r\n') ? '\r\n' : '\n';

writeFileSync(TARGET, output.replace(/\n/g, lineEnding), 'utf8');

const unused = unusedAliases(aliases, sourceFiles(SRC_DIR));
const strokes = groups.reduce(
  (total, group) => total + group.entries.reduce((sum, entry) => sum + entry.paths.length, 0),
  0,
);

console.log(`Tabler Icons ${version} → ${targetPath}`);
console.log(`Iconos: ${aliases.length} · trazos: ${strokes}`);
console.log(`Sin uso en src/app: ${unused.length === 0 ? 'ninguno' : unused.join(', ')}`);
