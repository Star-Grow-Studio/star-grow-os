---
name: sgs-commercial-photography
description: >-
  Commercial photography and image direction for Star Grow Studio. Use when choosing, briefing,
  generating (Canva generate-image or image-generator subagent), editing or art-directing photos
  and visuals for Star Grow Studio content, or when planning a photo shoot.
---

# Fotografía comercial — Star Grow Studio

## Jerarquía de fuentes de imagen
1. **Fotografía propia** del estudio, del equipo o de proyectos reales (la mejor opción: es auténtica).
2. **Mockups de trabajos reales** (UI, branding aplicado).
3. **Imagen generada** (`generate-image` de Canva o el subagente `image-generator`), solo cuando el concepto lo permita y sin simular clientes, personas reales ni resultados.
4. Stock: último recurso, y solo si es editorial y específico.

## Brief fotográfico / prompt (entregable)
```markdown
- Sujeto y acción:
- Contexto / ambientación:
- Luz: (natural lateral suave | contraluz cálido | estudio con caja de luz | luz dura editorial)
- Plano y óptica: (detalle 85 mm | medio 50 mm | general 35 mm), ángulo:
- Composición: espacio negativo reservado para el texto en <zona>
- Paleta / gradación: neutros cálidos con un acento violeta #5656B5 (en un objeto o una luz, no en un filtro global)
- Textura / estilo: editorial, natural, grano fino, sin look plástico
- Evitar: manos deformes, texto falso, sonrisas forzadas, pantallas con interfaces falsas genéricas
- Formato: PORTRAIT_4_5 | SQUARE_1_1 | PORTRAIT_9_16
```

## Herramientas
- Canva `generate-image`: el `prompt` debe ser **literal del usuario**. Si el prompt lo elabora el agente, pedir aprobación al usuario antes, o usar el subagente `image-generator` para exploración.
- `remove-background` y `separate-image-layers` para recortes y composición.
- `upload-asset-from-url`: solo admite URLs públicas.

## Criterios de calidad
Nitidez a 1080 px · iluminación coherente entre piezas · sin artefactos de IA · relación directa con el mensaje · tratamiento de color consistente en la serie.

## Dirección de sesiones (cuando el usuario produzca fotos)
Entregar un shot list (planos, props, vestuario en neutros y luz) con prioridades y una referencia de mood descrita en palabras.
