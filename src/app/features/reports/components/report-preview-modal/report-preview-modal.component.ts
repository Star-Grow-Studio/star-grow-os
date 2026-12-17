import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { SgDatePipe } from '@shared/pipes/sg-date.pipe';
import { CommonModule } from '@angular/common';
import { IconComponent } from '@shared/components/icon/icon.component';

import type { ReportFormat, ReportItem } from '../../models/report.model';
import { REPORT_TYPE_MAP } from '../../models/report.model';
import { ButtonComponent } from '@shared/components/button/button.component';

@Component({
  selector: 'sg-report-preview-modal',
  standalone: true,
  imports: [SgDatePipe, ButtonComponent, CommonModule, IconComponent],
  templateUrl: './report-preview-modal.component.html',
  styleUrl: './report-preview-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportPreviewModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly report = input<ReportItem | null>(null);

  readonly close = output<void>();
  readonly download = output<{ id: string; format: ReportFormat }>();

  getTypeMeta(type: string) {
    return REPORT_TYPE_MAP[type as keyof typeof REPORT_TYPE_MAP];
  }

  onClose(): void {
    this.close.emit();
  }

  onDownload(format: ReportFormat): void {
    const rep = this.report();
    if (rep) {
      this.download.emit({ id: rep.id, format });
    }
  }
}
