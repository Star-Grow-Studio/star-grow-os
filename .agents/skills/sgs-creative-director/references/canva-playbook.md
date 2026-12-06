# Canva Playbook — Star Grow Studio

Capacidades verificadas el 2026-11-16 en el servidor MCP `canva_canva` (herramientas lazy → usar `call_mcp_tool`).
Todas las llamadas requieren `user_intent` (≤255 caracteres).

## Reglas de seguridad (obligatorias)
1. **Nunca editar diseños originales.** Para reutilizar uno existente: `copy-design` → editar la copia.
2. **Nunca llamar `commit-editing-transaction` sin aprobación explícita** del usuario tras mostrar la vista previa (`get-design-thumbnail`).
3. Si se abandona una edición: `cancel-editing-transaction`.
4. No modificar Brand Kits ni publicar Brand Templates (`publish-brand-template`, `create-brand-template-draft`) sin autorización.
5. No publicar en Instagram (la integración tampoco lo permite).
6. Solo afirmar "creado / guardado / exportado" cuando la respuesta de la herramienta lo confirme (ID de diseño, `edit_url` o URL de descarga).
7. Antes de `generate-design` con `brand_kit_id`, confirmar con el usuario que quiere el diseño con su marca (lo exige la herramienta).

## Mapa de herramientas

| Necesidad | Herramienta(s) | Notas |
|---|---|---|
| Buscar diseños | `search-designs` | `query` + `sort_by: relevance`; `ownership: any/owned/shared`; filtro de tipo solo `presentation` |
| Leer textos de un diseño | `get-design-content` | `content_types: ["richtexts"]` (único tipo soportado) |
| Metadatos / páginas | `get-design`, `get-design-pages` | |
| Carpetas | `search-folders`, `list-folder-items`, `create-folder` (`parent_folder_id: "root"`), `move-item-to-folder` | Crear carpetas = escritura → confirmar antes |
| Brand Kits | `list-brand-kits` | Solo devuelve el ID (`kAHEbnOkQtQ`), sin colores ni fuentes |
| Brand Templates | `search-brand-templates`, `get-brand-template-dataset`, `create-design-from-brand-template`, `autofill-design` | Hoy no hay plantillas de marca |
| Crear diseño (libre) | `create-design` → `get-create-design-async-job` | No aplica el Brand Kit. Pasa `format` (p. ej. "Instagram Post (Portrait)") y un `brief` detallado |
| Crear diseño de marca | `generate-design` (`design_type: instagram_post` / `your_story`, `brand_kit_id`) → `get-design-candidates` → `create-design-from-candidate` | Herramienta legacy, se usa solo para diseños de marca |
| Imagen generada | `generate-image` → `get-generate-image-job` | `aspectRatio`: `PORTRAIT_4_5`, `SQUARE_1_1`, `PORTRAIT_9_16`. `prompt` = palabras exactas del usuario |
| Subir recurso | `upload-asset-from-url` | Necesita una URL HTTPS pública |
| Quitar fondo / capas | `remove-background`, `separate-image-layers` | |
| Redimensionar | `resize-design` | Personalizado: `{width:1080,height:1350}` → crea una copia redimensionada |
| Editar | `start-editing-transaction` → `perform-editing-operations` → `get-design-thumbnail` (vista previa) → aprobación → `commit-editing-transaction` | Texto, formato, imágenes, posición/tamaño, borrar elementos, título. **No** reordena ni añade páginas |
| Detalles de imágenes en un diseño | `get-assets` | Requiere asset_ids obtenidos en la transacción |
| Unir piezas | `merge-designs` | Útil para montar carruseles a partir de diapositivas sueltas |
| Exportar | `get-export-formats` → `export-design` | `format: {type:"png", width:1080}`; también admite selección de páginas. Devuelve una URL de descarga |
| Comentarios | `list-comments`, `comment-on-design`, `reply-to-comment` | Para ciclos de revisión |

## Flujo estándar de producción
1. `list-brand-kits` + revisión de `brand-identity.md`.
2. `search-designs` para encontrar piezas anteriores (evitar repetir composición).
3. Crear: con marca (`generate-design` + brand kit) o libre (`create-design`), según convenga.
4. Ajustar formato con `resize-design` si el resultado no es 1080×1350 / 1080×1080 / 1080×1920.
5. Editar con transacción; revisar la vista previa con `creative-qa`; pedir aprobación; hacer commit.
6. Organizar: carpeta `Star Grow Studio / Instagram / <Campaña>` (crearla solo con permiso).
7. Exportar a PNG con `width: 1080` tras comprobar el formato con `get-export-formats`.

## Limitaciones conocidas
- No se pueden leer los colores ni las fuentes del Brand Kit desde la API.
- `get-design-content` solo devuelve texto. Para ver el diseño hace falta una transacción y `get-design-thumbnail`.
- `perform-editing-operations` no cambia la estructura de páginas (no permite añadir ni reordenar diapositivas).
- El control fino de la retícula es limitado: la generación decide el layout base y la edición ajusta elementos existentes.
- La subida de recursos requiere URLs públicas (no hay subida directa de archivos locales).
- `create-design` no sirve para vídeos/Reels; los Reels se entregan como guion + dirección visual.
