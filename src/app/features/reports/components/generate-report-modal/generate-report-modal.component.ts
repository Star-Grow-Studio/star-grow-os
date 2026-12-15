import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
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
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { ButtonComponent } from '@shared/components/button/button.component';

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
  readonly selectedProjectId = signal<string | null>('p-1');
  readonly periodStart = signal('2026-11-01');
  readonly periodEnd = signal('2026-11-14');
  readonly format = signal<ReportFormat>('PDF');
  readonly errorMessage = signal('');

  readonly typeOptions: readonly SelectOption[] = [
    { value: 'weekly_progress', label: 'Avance Semanal del Proyecto' },
    { value: 'monthly_executive', label: 'Ejecutivo Mensual' },
    { value: 'quality_audit', label: 'Auditoría y No Conformidades' },
    { value: 'evidence_summary', label: 'Dossier de Evidencias' },
  ];

  readonly projectOptions: readonly SelectOption[] = [
    { value: 'p-1', label: 'Conjunto Residencial Nuvolí 53' },
    { value: 'p-2', label: 'Centro Empresarial Connecta' },
    { value: 'p-3', label: 'Torre Médica Sanitas' },
    { value: 'null', label: 'Consolidado Multi-Proyecto' },
  ];

  getTypeDescription(type: ReportType): string {
    return REPORT_TYPE_MAP[type]?.description ?? '';
  }

  applyPreset(preset: 'week' | 'month' | 'prev_month'): void {
    if (preset === 'week') {
      this.periodStart.set('2026-11-08');
      this.periodEnd.set('2026-11-14');
    } else if (preset === 'month') {
      this.periodStart.set('2026-11-01');
      this.periodEnd.set('2026-11-14');
    } else if (preset === 'prev_month') {
      this.periodStart.set('2026-10-01');
      this.periodEnd.set('2026-10-31');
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
    this.close.emit();
  }
}
