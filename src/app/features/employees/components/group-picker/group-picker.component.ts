import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { PermissionGroup } from '../../models/group.model';

/** Lista de grupos con casillas: una persona puede estar en varios. */
@Component({
  selector: 'sg-group-picker',
  template: `
    @for (group of groups(); track group.id) {
      <label class="option" [class.option--off]="isLocked(group)">
        <input
          type="checkbox"
          [checked]="selected().includes(group.id)"
          [disabled]="isLocked(group)"
          (change)="toggle(group.id)"
        />
        <span class="option__text">
          <strong>{{ group.name }}</strong>
          @if (group.description) {
            <small>{{ group.description }}</small>
          }
        </span>
      </label>
    } @empty {
      <p class="none">No hay grupos a los que puedas sumar personas.</p>
    }
  `,
  styles: `
    /* Dos columnas donde caben: con varios grupos la ventana no necesita desplazarse. */
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
      gap: var(--space-2);
    }

    .option {
      display: flex;
      align-items: flex-start;
      gap: var(--space-3);
      min-height: 44px;
      padding: 0.65rem 0.85rem;
      box-sizing: border-box;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-base);
      cursor: pointer;

      &:has(input:checked) {
        border-color: var(--color-primary);
        background: var(--color-primary-softer);
      }

      &:has(input:focus-visible) {
        box-shadow: 0 0 0 3px var(--color-focus-ring);
      }
    }

    .option--off {
      opacity: 0.6;
      cursor: default;
    }

    input {
      flex-shrink: 0;
      width: 18px;
      height: 18px;
      margin: 1px 0 0;
      accent-color: var(--color-primary);
    }

    .option__text {
      display: flex;
      flex-direction: column;
      min-width: 0;
      font-size: 13.5px;
      color: var(--color-text-strong);
      overflow-wrap: anywhere;
    }

    small,
    .none {
      margin: 0;
      font-size: 12px;
      line-height: 1.4;
      color: var(--color-text-muted);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupPickerComponent {
  readonly groups = input.required<readonly PermissionGroup[]>();
  readonly selected = input.required<readonly string[]>();
  readonly disabled = input(false);
  /** Deja elegir también los grupos a los que uno mismo no puede sumar personas. */
  readonly anyGroup = input(false);
  readonly selectedChange = output<readonly string[]>();

  protected isLocked(group: PermissionGroup): boolean {
    return this.disabled() || (!this.anyGroup() && !group.assignable);
  }

  protected toggle(id: string): void {
    const current = this.selected();
    this.selectedChange.emit(current.includes(id) ? current.filter((g) => g !== id) : [...current, id]);
  }
}
