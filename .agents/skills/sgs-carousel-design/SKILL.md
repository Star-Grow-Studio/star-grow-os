---
name: sgs-carousel-design
description: >-
  Carousel design for Star Grow Studio Instagram. Use when planning, writing, laying out or producing
  multi-slide Instagram carousels (1080x1350 per slide) for Star Grow Studio, including narrative
  structure, slide-by-slide content, visual continuity and Canva assembly.
---

# Diseño de carruseles — Star Grow Studio

Referencias: [canva-playbook.md](../sgs-creative-director/references/canva-playbook.md) · [quality-checklist.md](../sgs-creative-director/references/quality-checklist.md)

## Estructura narrativa base (adaptable; nunca rellenar)
1. **Portada / hook:** promesa específica o tensión. ≤ 12 palabras.
2. **Problema u oportunidad:** que la audiencia se reconozca.
3. **Desarrollo:** el porqué o el marco de pensamiento.
4. **Valor:** pasos, señales, errores o comparativa (1 idea por diapositiva).
5. **Solución / propuesta:** cómo lo resuelve Star Grow (sin venta agresiva).
6. **Cierre + CTA:** guardar, compartir, escribir por DM o comentar una palabra clave.

Extensión: 5–8 diapositivas habitualmente. Una diapositiva que no aporte una idea nueva se elimina.

## Plan por diapositiva (entregable)
```markdown
| # | Rol | Titular | Texto de apoyo (≤ 40 palabras) | Visual / composición | Elemento de continuidad |
```

## Sistema visual del carrusel
- Retícula, márgenes, tipografía y paleta idénticos en todas las diapositivas.
- Posiciones fijas para numeración ("01/07"), marca y una señal de deslizar (solo en la portada y quizá en la 2).
- **Continuidad:** elegir un recurso: forma que cruza de una diapositiva a la siguiente, línea guía, fotografía panorámica fragmentada o progresión de color. Uno solo, con intención.
- Variar el ritmo: alternar diapositivas densas con diapositivas de respiro (frase grande).
- La portada debe funcionar sola en la cuadrícula del perfil.
- Evitar la fórmula de los carruseles anteriores ("N señales…", "N tips") salvo que esté justificada; buscar ángulos nuevos.

## Producción en Canva
1. Crear con `create-design` (`format: "Instagram Post (Portrait)"`), con un `brief` que incluya el plan completo, o con `generate-design` + brand kit si se pide diseño de marca.
2. Si faltan diapositivas o sobran, regenerar o combinar con `merge-designs` (la edición no añade ni reordena páginas).
3. Ajustar los textos exactos y el formato con una transacción de edición; revisar cada página con `get-design-thumbnail`.
4. Aprobación del usuario → commit → `get-export-formats` → `export-design` PNG (`width: 1080`, todas las páginas).

## Validación
Leer solo los titulares en orden: deben contar la historia completa. Si no lo hacen, reescribir.
