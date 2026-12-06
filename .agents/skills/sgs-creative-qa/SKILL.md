---
name: sgs-creative-qa
description: >-
  Creative quality control for Star Grow Studio deliverables. Use before presenting, committing or
  exporting any Star Grow Studio post, carousel, story, reel script or copy, to audit spelling,
  hierarchy, legibility, brand consistency, imagery, contrast, layout, slide coherence, commercial
  message and export correctness.
---

# Control de calidad creativo — Star Grow Studio

Checklist completo: [quality-checklist.md](../sgs-creative-director/references/quality-checklist.md)

## Procedimiento
1. **Copy:** revisar el texto final (de `get-design-content` con `richtexts` o de la transacción) en cuanto a ortografía, tono y afirmaciones no verificables.
2. **Visual:** obtener la vista previa de cada página con `get-design-thumbnail` (dentro de la transacción) y evaluar los puntos 2–8 y 11 del checklist.
3. **Corregir** dentro de la transacción con `perform-editing-operations`; volver a revisar.
4. **Informe de QA** al usuario:
```markdown
### Control de calidad
| Criterio | Estado | Nota |
|---|---|---|
| Ortografía | ✅ / ⚠ / ❌ | |
| ... (11 criterios) | | |
Riesgos o pendientes: …
```
5. Solo con todos los criterios en ✅/⚠ se solicita la aprobación para hacer commit y exportar.
6. **Tras exportar:** confirmar que la herramienta devolvió la URL de descarga y que las dimensiones son correctas.

## Bloqueantes automáticos (❌)
- Cifras, testimonios, clientes o resultados no aportados por el usuario.
- Errores ortográficos en titulares.
- Contraste insuficiente en el texto principal.
- Pieza que modifica un diseño original o un recurso de marca sin autorización.
- Afirmar una exportación o un guardado sin confirmación de la herramienta.
