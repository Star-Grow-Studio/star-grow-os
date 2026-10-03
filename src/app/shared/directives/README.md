# shared/directives

Directivas de presentación reutilizables y **agnósticas del negocio**.

Implementadas:

- `sgReveal` (`RevealDirective`): entrada progresiva de un bloque la primera vez
  que entra en el viewport. Los estilos viven en `src/styles/_motion.scss`; el
  escalonado entre hermanos se controla con `--sg-reveal-delay`.
- `sgTooltip` (`TooltipDirective`): ayuda flotante para controles sin texto
  visible. El panel se monta en `document.body` (estilos en
  `src/styles/_tooltip.scss`) para no recortarse ni generar scroll en
  contenedores con desbordamiento, como el rail del sidebar.

Previstas (no implementadas todavía porque aún no se necesitan):

- `sgAutofocus`: enfocar el primer control de un formulario al abrirlo.
- `sgHasPermission`: mostrar/ocultar contenido según permisos (alternativa
  declarativa a los `@if` en plantillas).

Reglas:

1. Una directiva de `shared` nunca importa de `features/`, `layouts/` ni `core/`.
2. Si una directiva conoce conceptos de negocio (proyectos, evidencias…), su
   lugar es la feature correspondiente, no `shared`.
3. No crear directivas hipotéticas "por si acaso": la carpeta existe para
   documentar dónde ubicarlas cuando surjan.
