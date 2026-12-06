---
name: sgs-instagram-design
description: >-
  Instagram format specialist for Star Grow Studio. Use when designing or specifying single posts,
  stories or reels (formats, safe zones, structure, scripts, interactive stickers) and when producing
  them in Canva for Star Grow Studio.
---

# Diseño para Instagram — Star Grow Studio

Producción en Canva: [canva-playbook.md](../sgs-creative-director/references/canva-playbook.md). Carruseles: usar `sgs-carousel-design`.

## Formatos y zonas seguras
| Formato | Tamaño | Zona segura |
|---|---|---|
| Post vertical (por defecto) | 1080×1350 | Márgenes ≥ 80 px; contenido clave dentro del recorte 1080×1440 (3:4) de la cuadrícula del perfil → evitar ~45 px arriba y abajo |
| Post cuadrado | 1080×1080 | Márgenes ≥ 80 px |
| Historia | 1080×1920 | Dejar libres 250 px arriba (barra de perfil) y 340 px abajo (respuesta/CTA) |
| Reel (portada) | 1080×1920 | Texto dentro del área central 1080×1350 (vista en cuadrícula) |

Canva: `create-design` con `format: "Instagram Post (Portrait)"` o `generate-design` con `design_type: instagram_post` / `your_story`. Si el tamaño no coincide, aplicar `resize-design` con medidas personalizadas.

## Post individual
- Una idea, un titular, un CTA. Lectura en ≤ 3 s.
- Estructuras posibles (rotar): titular dominante · foto + titular · cita/manifiesto · dato verificado + interpretación · antes/después · mockup de producto.

## Historias
Tipos: comercial · educativa · promocional · interactiva.
- Secuencia típica de 3–5 pantallas: gancho → contexto → valor → interacción (encuesta, pregunta, quiz o deslizador) → CTA (DM / enlace).
- Texto ≤ 20 palabras por pantalla; tipografía ≥ 40 px.
- Reservar espacio para los stickers nativos (se añaden en Instagram, no en Canva).

## Reels (entregable = guion + dirección; Canva no produce vídeo aquí)
```markdown
### Reel: <título>
- Objetivo / KPI:
- Duración: 15–30 s
- Hook (0–2 s), visual + texto en pantalla:
- Desarrollo (escenas con tiempo, plano, acción y texto en pantalla):
- Cierre + CTA:
- Audio (tipo / tendencia, sin copiar):
- Dirección visual (luz, paleta, ritmo de corte, tipografía de subtítulos):
- Portada (1080×1920 con el área segura central):
- Caption + hashtags:
```

## Caption y publicación
- Caption con `sgs-commercial-copywriting`. Hashtags: 5–10 de nicho, relevantes y en español.
- Nunca publicar: se entrega el PNG exportado y el texto listo para que el usuario lo publique.
