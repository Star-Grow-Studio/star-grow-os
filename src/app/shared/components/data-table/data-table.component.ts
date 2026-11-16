import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ContentChild, Input, TemplateRef } from '@angular/core';

export interface DataColumn<T = any> {
  readonly key: string;
  readonly header: string;
  readonly width?: string;
  readonly align?: 'left' | 'center' | 'right';
}

/**
 * Reusable, scalable data table component matching Figma design system specifications.
 * Supports custom cell templates, header styling, responsive behavior without unwanted scrollbars,
 * flush card integration, and full light and dark mode support.
 */
@Component({
  selector: 'sg-data-table',
  imports: [NgTemplateOutlet],
  template: `
    <div
      class="sg-table-container"
      [class.sg-table-container--flush]="flush"
      [class.sg-table-container--fill]="fillHeight"
    >
      <div
        class="sg-table-scroll"
        [class.sg-table-scroll--no-scroll]="!scrollable"
        [class.sg-table-scroll--fill]="fillHeight"
      >
        <table class="sg-table" [class.sg-table--fill]="fillHeight">
          <thead class="sg-table__head">
            <tr>
              @for (col of columns; track col.key) {
                <th
                  scope="col"
                  class="sg-table__th"
                  [style.width]="col.width"
                  [style.text-align]="col.align || 'left'"
                >
                  {{ col.header }}
                </th>
              }
            </tr>
          </thead>

          <tbody class="sg-table__body" [class.sg-table__body--fill]="fillHeight">
            @for (row of data; track trackBy ? trackBy(row) : $index) {
              <tr class="sg-table__tr" [class.sg-table__tr--fill]="fillHeight">
                <ng-container
                  [ngTemplateOutlet]="rowTemplate"
                  [ngTemplateOutletContext]="{ $implicit: row }"
                />
              </tr>
            } @empty {
              <tr>
                <td [attr.colspan]="columns.length" class="sg-table__empty-cell">
                  {{ emptyMessage }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      width: 100%;
      min-width: 0;

      &.sg-data-table--fill {
        height: 100%;
        flex: 1;
      }
    }

    .sg-table-container {
      width: 100%;
      background-color: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 16px;
      overflow: hidden;
      box-sizing: border-box;

      &--flush {
        border: none;
        border-radius: 0;
        background-color: transparent;
      }

      &--fill {
        height: 100%;
        flex: 1;
        display: flex;
        flex-direction: column;
      }
    }

    .sg-table-scroll {
      width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;

      &--no-scroll {
        overflow-x: hidden;
        overflow-y: hidden;
      }

      &--fill {
        height: 100%;
        flex: 1;
        display: flex;
        flex-direction: column;
      }
    }

    .sg-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      table-layout: fixed;

      &--fill {
        height: 100%;
        flex: 1;
      }

      &__head {
        background-color: var(--color-surface-sunken);
        border-bottom: 1px solid var(--color-border);
      }

      &__th {
        padding: 12px 14px;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: -0.24px;
        color: var(--color-text-muted);
        white-space: nowrap;
        user-select: none;
        box-sizing: border-box;
      }

      &__body {
        background-color: var(--color-surface);

        &--fill {
          height: 100%;
        }
      }

      &__tr {
        border-bottom: 1px solid var(--color-border-soft);
        transition: background-color 0.15s ease;

        &:last-child {
          border-bottom: none;
        }

        &:hover {
          background-color: var(--color-surface-muted);
        }

        &--fill {
          height: 100%;
        }
      }

      &__empty-cell {
        padding: 32px 20px;
        text-align: center;
        font-size: 14px;
        color: var(--color-text-subtle);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTableComponent<T = any> {
  @Input({ required: true }) columns: readonly DataColumn<T>[] = [];
  @Input({ required: true }) data: readonly T[] = [];
  @Input() emptyMessage = 'No hay registros para mostrar.';
  @Input() trackBy?: (item: T) => any;
  @Input() flush = false;
  @Input() scrollable = true;
  @Input() fillHeight = false;

  @ContentChild(TemplateRef) rowTemplate!: TemplateRef<{ $implicit: T }>;
}
