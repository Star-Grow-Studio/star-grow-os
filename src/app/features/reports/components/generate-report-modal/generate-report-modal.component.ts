import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  effect,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';

import type {
  GenerateReportDto,
  ReportFormat,
  ReportType,
} from '../../models/report.model';
import { REPORT_TYPE_MAP } from '../../models/report.model';
import { DateFieldComponent, toIsoDate } from '@shared/components/date-field/date-field.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { trackChanges } from '@shared/utils/unsaved-changes';

function daysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return toIsoDate(date);
}

@Component({
  selector: 'sg-generate-report-modal',
  standalone: true,
  imports: [ButtonComponent, DateFieldComponent, CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './generate-report-modal.component.html',
  styleUrl: './generate-report-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GenerateReportModalComponent {
  readonly isOpen = input<boolean>(false);

  readonly close = output<void>();
  readonly generate = output<GenerateReportDto>();

  readonly title = signal('');
  readonly selectedType = signal<ReportType>('weekly_progress');
  readonly selectedProjectId = signal('null');
  readonly periodStart = signal(daysAgo(6));
  readonly periodEnd = signal(daysAgo(0));
  readonly format = signal<ReportFormat>('PDF');
  readonly errorMessage = signal('');

  readonly typeOptions: readonly SelectOption[] = [
    { value: 'weekly_progress', label: 'Avance Semanal del Proyecto' },
    { value: 'monthly_executive', label: 'Ejecutivo Mensual' },
    { value: 'quality_audit', label: 'Auditoría y No Conformidades' },
    { value: 'evidence_summary', label: 'Dossier de Evidencias' },
  ];

  readonly projects = input<readonly SelectOption[]>([]);
  readonly projectOptions = computed<readonly SelectOption[]>(() => [
    { value: 'null', label: 'Consolidado Multi-Proyecto' },
    ...this.projects(),
  ]);

  private readonly changes = trackChanges(() => [
    this.title(),
    this.selectedType(),
    this.selectedProjectId(),
    this.periodStart(),
    this.periodEnd(),
    this.format(),
  ], () => this.isOpen());

  constructor() {
    effect(() => {
      if (!this.isOpen()) return;
      this.title.set('');
      this.errorMessage.set('');
      this.changes.start();
    });
  }

  getTypeDescription(type: ReportType): string {
    return REPORT_TYPE_MAP[type]?.description ?? '';
  }

  applyPreset(preset: 'week' | 'month' | 'prev_month'): void {
    const now = new Date();
    if (preset === 'week') {
      this.periodStart.set(daysAgo(6));
      this.periodEnd.set(daysAgo(0));
    } else if (preset === 'month') {
      this.periodStart.set(toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)));
      this.periodEnd.set(daysAgo(0));
    } else {
      this.periodStart.set(toIsoDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
      this.periodEnd.set(toIsoDate(new Date(now.getFullYear(), now.getMonth(), 0)));
    }
  }

  onSubmit(): void {
    if (!this.periodStart() || !this.periodEnd()) {
      this.errorMessage.set('Por favor define la fecha de inicio y fin del periodo a reportar.');
      return;
    }

    if (this.periodStart() > this.periodEnd()) {
      this.errorMessage.set('La fecha de inicio no puede ser posterior a la fecha de fin.');
      return;
    }

    this.errorMessage.set('');

    const pid = this.selectedProjectId() === 'null' ? null : this.selectedProjectId();
    this.generate.emit({
      title: this.title().trim(),
      type: this.selectedType(),
      projectId: pid,
      periodStart: this.periodStart(),
      periodEnd: this.periodEnd(),
      format: this.format(),
    });
  }

  onClose(): void {
    this.changes.leave(() => this.close.emit());
  }
}
