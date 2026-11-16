import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';

import { DataTableComponent, type DataColumn } from '@shared/components';
import { IconComponent } from '@shared/components/icon/icon.component';
import { formatShortDate, formatTime } from '@shared/utils/date.util';

import type { DashboardAssignment } from '../../models/dashboard.model';
import { assignmentStatusPresentation } from '../../models/dashboard.presentation';

export interface AssignmentTableRow {
  readonly assignment: DashboardAssignment;
  readonly presentation: { label: string; tone: string };
  readonly scheduledLabel: string;
  readonly progress: number;
}

/**
 * Recent assignments component built with responsive duality:
 * - Desktop: Clean, balanced, 100% height `DataTableComponent` displaying organized columns without scrollbars.
 * - Mobile: Stacked card deck effect ("efecto de barajas") where users can tap to cycle
 *   through assignments with rich cards matching node 79:120222 from Figma.
 */
@Component({
  selector: 'sg-recent-assignments',
  standalone: true,
  imports: [CommonModule, DataTableComponent, IconComponent, RouterLink],
  templateUrl: './recent-assignments.component.html',
  styleUrl: './recent-assignments.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentAssignmentsComponent {
  readonly assignments = input.required<readonly DashboardAssignment[]>();
  readonly viewAllRoute = input<string | undefined>();
  readonly locale = input('es');
  readonly timezone = input<string | undefined>();

  protected readonly currentCardIndex = signal(0);

  protected readonly tableColumns: readonly DataColumn<AssignmentTableRow>[] = [
    { key: 'activity', header: 'Asignación', width: '38%' },
    { key: 'employee', header: 'Responsable', width: '28%' },
    { key: 'progress', header: 'Avance', width: '18%' },
    { key: 'status', header: 'Estado', width: '16%' },
  ];

  protected readonly rows = computed<readonly AssignmentTableRow[]>(() => {
    const context = { locale: this.locale(), timezone: this.timezone() };

    return this.assignments().map((assignment, index) => {
      const defaultProgress = assignment.status === 'completed' ? 100 : index === 0 ? 68 : 42;

      return {
        assignment,
        presentation: assignmentStatusPresentation(assignment.status),
        scheduledLabel: `${formatShortDate(assignment.scheduledAt, context)} · ${formatTime(assignment.scheduledAt, context)}`,
        progress: assignment.progress ?? defaultProgress,
      };
    });
  });

  protected nextCard(): void {
    const total = this.rows().length;
    if (total <= 1) return;
    this.currentCardIndex.update((curr) => (curr + 1) % total);
  }

  protected prevCard(): void {
    const total = this.rows().length;
    if (total <= 1) return;
    this.currentCardIndex.update((curr) => (curr - 1 + total) % total);
  }

  protected getCardOffset(index: number): number {
    const total = this.rows().length;
    const current = this.currentCardIndex();
    return (index - current + total) % total;
  }

  protected trackByRow(row: AssignmentTableRow): string {
    return row.assignment.id;
  }
}
