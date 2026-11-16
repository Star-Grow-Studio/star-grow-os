import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
} from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { FilterGroup, FilterState } from './filter-drawer.model';

/**
 * Highly reusable generic filter drawer component.
 * Configured completely through inputs:
 * - `isOpen`: Signal or boolean indicating if drawer is visible.
 * - `title`: Custom title for the drawer.
 * - `disclaimer`: Explanatory footer text.
 * - `groups`: Array of filter categories, options, and dropdown behavior.
 * - `initialState`: Pre-selected filters.
 * Emits `filterApplied` with clean key-value dictionary and `closed`.
 */
@Component({
  selector: 'sg-filter-drawer',
  imports: [IconComponent],
  templateUrl: './filter-drawer.component.html',
  styleUrl: './filter-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterDrawerComponent {
  readonly isOpen = input<boolean>(false);
  readonly title = input<string>('Aplicar filtros');
  readonly disclaimer = input<string>(
    'Los filtros seleccionados se aplicarán a los elementos visibles en la vista.',
  );
  readonly groups = input<readonly FilterGroup[]>([]);
  readonly initialState = input<FilterState>({});

  readonly closed = output<void>();
  readonly filterApplied = output<FilterState>();

  protected readonly openSections = signal<Record<string, boolean>>({});
  protected readonly selectedState = signal<FilterState>({});

  constructor() {
    effect(() => {
      const initial = this.initialState();
      this.selectedState.set(initial);
    });
  }

  protected isSectionOpen(groupId: string): boolean {
    return Boolean(this.openSections()[groupId]);
  }

  protected toggleSection(groupId: string): void {
    this.openSections.update((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  }

  protected isOptionSelected(groupId: string, optionId: string): boolean {
    const list = this.selectedState()[groupId] || [];
    return list.includes(optionId);
  }

  protected toggleOption(groupId: string, optionId: string): void {
    this.selectedState.update((prev) => {
      const currentList = prev[groupId] || [];
      const updatedList = currentList.includes(optionId)
        ? currentList.filter((id) => id !== optionId)
        : [...currentList, optionId];

      return {
        ...prev,
        [groupId]: updatedList,
      };
    });
  }

  protected close(): void {
    this.closed.emit();
  }

  protected clearFilters(): void {
    this.selectedState.set({});
  }

  protected applyFilters(): void {
    this.filterApplied.emit(this.selectedState());
    this.close();
  }
}
