import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { ICON_PATHS, type IconName } from '@shared/components/icon/icon-registry';

const DEFAULT_SIZE = 20;
/** Trazo de Tabler Icons: sus formas están dibujadas para 24×24 con grosor 2. */
const DEFAULT_STROKE = 2;

/**
 * Icono del sistema de Star Grow OS.
 *
 * Renderiza la geometría de Tabler Icons (24×24, trazo 2, extremos redondeados y
 * color heredado de `currentColor`). Si recibe `label` se expone como imagen con
 * nombre accesible; si no, se oculta a lectores de pantalla porque acompaña a
 * texto visible.
 */
@Component({
  selector: 'sg-icon',
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      [attr.stroke-width]="strokeWidth()"
      stroke-linecap="round"
      stroke-linejoin="round"
      [attr.role]="label() ? 'img' : null"
      [attr.aria-label]="label() ?? null"
      [attr.aria-hidden]="label() ? null : 'true'"
      focusable="false"
    >
      @for (path of paths(); track $index) {
        <path [attr.d]="path" />
      }
    </svg>
  `,
  host: { class: 'sg-icon' },
  styles: `
    :host {
      display: inline-flex;
      flex: 0 0 auto;
      align-items: center;
      justify-content: center;
      color: inherit;
    }

    svg {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input<number>(DEFAULT_SIZE);
  readonly strokeWidth = input<number>(DEFAULT_STROKE);
  /** Si se indica, el icono comunica información y necesita nombre accesible. */
  readonly label = input<string | undefined>();

  protected readonly paths = computed<readonly string[]>(() => ICON_PATHS[this.name()]);
}
