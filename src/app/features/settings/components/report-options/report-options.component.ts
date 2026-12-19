import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { NotificationService } from '@core/notifications/services/notification.service';
import { PushNotificationsService } from '@features/assignments/services/push-notifications.service';
import { ButtonComponent } from '@shared/components/button/button.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { NumberFieldComponent } from '@shared/components/number-field/number-field.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { SwitchComponent } from '@shared/components/switch/switch.component';

import type { ReportOptions, ReportSchedule, ReportTypeKey } from '../../models/settings.model';

const SECTION_LABELS: Record<string, string> = {
  summary: 'Indicadores',
  projects: 'Avance por proyecto',
  areas: 'Avance por frente',
  assignments: 'Asignaciones',
  nonCompliances: 'No conformidades',
  requests: 'Novedades',
  corrections: 'Correcciones',
  evidences: 'Fotografías',
};

/** Secciones que admite cada informe, en el orden en que salen. */
const TYPES: readonly { key: ReportTypeKey; label: string; sections: readonly string[] }[] = [
  {
    key: 'weekly_progress',
    label: 'Avance Semanal del Proyecto',
    sections: ['summary', 'areas', 'assignments', 'nonCompliances', 'evidences'],
  },
  {
    key: 'monthly_executive',
    label: 'Ejecutivo Mensual',
    sections: ['summary', 'projects', 'areas', 'nonCompliances', 'requests'],
  },
  {
    key: 'quality_audit',
    label: 'Auditoría y No Conformidades',
    sections: ['summary', 'nonCompliances', 'requests', 'corrections'],
  },
  { key: 'evidence_summary', label: 'Dossier de Evidencias', sections: ['summary', 'evidences'] },
];

const MAX_SIGNATURES = 4;

const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const FREQUENCIES: readonly SelectOption[] = [
  { value: 'off', label: 'No programar' },
  { value: 'weekly', label: 'Cada semana' },
  { value: 'biweekly', label: 'Cada quincena' },
  { value: 'monthly', label: 'Cada mes' },
];
const WEEKDAY_OPTIONS: readonly SelectOption[] = WEEKDAYS.map((day, i) => ({ value: String(i + 1), label: `Los ${day}` }));
const MONTH_OPTIONS: readonly SelectOption[] = Array.from({ length: 28 }, (_, i) => ({
  value: String(i + 1),
  label: `El día ${i + 1}`,
}));
const FORMATS: readonly SelectOption[] = [
  { value: 'PDF', label: 'PDF' },
  { value: 'EXCEL', label: 'Excel' },
];
const SCOPES: readonly SelectOption[] = [
  { value: 'all', label: 'Un consolidado' },
  { value: 'each', label: 'Uno por proyecto' },
];

/** Qué llevan los informes: encabezado, firmas, fotos y secciones de cada tipo. */
@Component({
  selector: 'sg-report-options',
  imports: [ButtonComponent, FormsModule, IconComponent, NumberFieldComponent, SelectComponent, SwitchComponent],
  templateUrl: './report-options.component.html',
  styleUrls: ['../operation-rules/operation-rules.component.scss', './report-options.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportOptionsComponent {
  readonly options = input.required<ReportOptions>();
  readonly companyName = input('');
  readonly canEdit = input(false);
  readonly save = output<ReportOptions>();

  protected readonly types = TYPES;
  protected readonly labels = SECTION_LABELS;
  protected readonly frequencies = FREQUENCIES;
  protected readonly weekdays = WEEKDAY_OPTIONS;
  protected readonly monthDays = MONTH_OPTIONS;
  protected readonly formats = FORMATS;
  protected readonly scopes = SCOPES;
  protected readonly push = inject(PushNotificationsService);
  private readonly notifications = inject(NotificationService);

  /** Copia editable; vuelve a lo guardado cuando el servidor responde. */
  readonly draft = linkedSignal<ReportOptions>(() => structuredClone(this.options()));
  readonly dirty = computed(() => JSON.stringify(this.draft()) !== JSON.stringify(this.options()));
  readonly canAddSignature = computed(() => this.draft().signatures.length < MAX_SIGNATURES);

  set<K extends keyof ReportOptions>(key: K, value: ReportOptions[K]): void {
    this.draft.update((draft) => ({ ...draft, [key]: value }));
  }

  has(type: ReportTypeKey, section: string): boolean {
    return this.draft().sections[type].includes(section);
  }

  /** Un informe no puede quedarse sin ninguna sección. */
  toggle(type: (typeof TYPES)[number], section: string): void {
    const chosen = this.draft().sections[type.key];
    const next = type.sections.filter((s) => (s === section ? !chosen.includes(s) : chosen.includes(s)));
    if (next.length) this.set('sections', { ...this.draft().sections, [type.key]: next });
  }

  setSignature(index: number, value: string): void {
    this.set('signatures', this.draft().signatures.map((s, i) => (i === index ? value : s)));
  }

  addSignature(): void {
    if (this.canAddSignature()) this.set('signatures', [...this.draft().signatures, '']);
  }

  removeSignature(index: number): void {
    this.set('signatures', this.draft().signatures.filter((_, i) => i !== index));
  }

  schedule(type: ReportTypeKey, change: Partial<ReportSchedule>): void {
    const next = { ...this.draft().schedules[type], ...change };
    // Al pasar de mensual a semanal, un día como el 15 deja de existir.
    if (next.frequency === 'weekly' && next.day > 7) Object.assign(next, { day: 1 });
    this.set('schedules', { ...this.draft().schedules, [type]: next });
  }

  /** Qué periodo cubrirá cada generación. */
  covers({ frequency, day }: ReportSchedule): string {
    switch (frequency) {
      case 'weekly':
        return `Cada ${WEEKDAYS[day - 1]}, con los 7 días anteriores.`;
      case 'biweekly':
        return 'El 16 y el 1, con la quincena que cierra.';
      case 'monthly':
        return `El día ${day}, con el mes anterior.`;
      default:
        return 'Solo cuando alguien lo genere.';
    }
  }

  enablePush(): void {
    this.push.enable().catch(() => this.notifications.error('No se pudieron activar las notificaciones'));
  }

  reset(): void {
    this.draft.set(structuredClone(this.options()));
  }

  submit(): void {
    if (this.canEdit() && this.dirty()) this.save.emit(this.draft());
  }
}
