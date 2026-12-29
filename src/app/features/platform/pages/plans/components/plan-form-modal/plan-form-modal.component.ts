import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom, map } from 'rxjs';

import { NotificationService } from '@core/notifications/services/notification.service';
import { ButtonComponent } from '@shared/components/button/button.component';
import { CheckboxComponent } from '@shared/components/checkbox/checkbox.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SwitchComponent } from '@shared/components/switch/switch.component';
import { TextFieldComponent } from '@shared/components/text-field/text-field.component';
import { isAppError } from '@shared/models/app-error.model';

import {
  PLAN_CODE_PATTERN,
  bytesToGb,
  gbToBytes,
  type AssignableModule,
  type PlatformPlan,
} from '../../../../models/platform-plan.model';
import { PlansApi } from '../../../../services/plans-api';
import { trackChanges } from '@shared/utils/unsaved-changes';

const DEFAULT_MAX_USERS = 25;
const DEFAULT_MAX_PROJECTS = 50;
const DEFAULT_STORAGE_GB = 20;
const MAX_LIMIT_COUNT = 1_000_000;
const MAX_STORAGE_GB = 100_000;

interface PlanEditableFields {
  readonly name: string;
  readonly maxUsers: number;
  readonly maxProjects: number;
  readonly storageLimitBytes: number;
}

function parseNonNegativeInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function sortedCodes(codes: readonly string[]): readonly string[] {
  return [...codes].sort((a, b) => a.localeCompare(b));
}

/**
 * Modal reutilizable para crear o editar un plan comercial y sus módulos.
 */
@Component({
  selector: 'sg-plan-form-modal',
  imports: [
    ButtonComponent,
    CheckboxComponent,
    FormsModule,
    IconComponent,
    ReactiveFormsModule,
    SwitchComponent,
    TextFieldComponent,
  ],
  templateUrl: './plan-form-modal.component.html',
  styleUrl: './plan-form-modal.component.scss',
  host: {
    '(document:keydown.escape)': 'close()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanFormModalComponent {
  private readonly api = inject(PlansApi);
  private readonly notifications = inject(NotificationService);

  readonly isOpen = input.required<boolean>();
  readonly plan = input<PlatformPlan | null>(null);
  readonly availableModules = input<readonly AssignableModule[]>([]);

  readonly closed = output<void>();
  readonly saved = output<PlatformPlan>();

  protected readonly saving = signal(false);
  protected readonly selectedModuleCodes = signal<readonly string[]>([]);
  protected readonly confirmRemovalControl = new FormControl(false, { nonNullable: true });

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(120)],
    }),
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PLAN_CODE_PATTERN)],
    }),
    maxUsers: new FormControl(String(DEFAULT_MAX_USERS), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    maxProjects: new FormControl(String(DEFAULT_MAX_PROJECTS), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    storageGb: new FormControl(String(DEFAULT_STORAGE_GB), {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  private readonly formValues = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );
  private readonly confirmRemoval = toSignal(this.confirmRemovalControl.valueChanges, {
    initialValue: this.confirmRemovalControl.value,
  });

  protected readonly isEditMode = computed(() => this.plan() !== null);
  protected readonly title = computed(() => (this.isEditMode() ? 'Editar plan' : 'Nuevo plan'));
  protected readonly submitLabel = computed(() =>
    this.isEditMode() ? 'Guardar cambios' : 'Crear plan',
  );

  protected readonly codeHint = computed(() =>
    this.isEditMode()
      ? 'El código interno identifica al plan y no se puede modificar.'
      : 'Solo minúsculas, números, guion y guion bajo (2-50 caracteres).',
  );

  protected readonly nameError = computed(() => {
    const control = this.form.controls.name;
    if (!control.touched || control.valid) {
      return undefined;
    }

    return 'Indica un nombre válido (entre 2 y 120 caracteres).';
  });

  protected readonly codeError = computed(() => {
    if (this.isEditMode()) {
      return undefined;
    }

    const control = this.form.controls.code;
    if (!control.touched || control.valid) {
      return undefined;
    }

    return 'Usa minúsculas, números, "-" o "_" (mínimo 2 caracteres).';
  });

  protected readonly maxUsersError = computed(() => {
    const val = parseNonNegativeInt(this.formValues().maxUsers);
    if (!this.form.controls.maxUsers.touched) {
      return undefined;
    }
    return val === null || val < 1 || val > MAX_LIMIT_COUNT
      ? 'Ingresa un entero entre 1 y 1.000.000.'
      : undefined;
  });

  protected readonly maxProjectsError = computed(() => {
    const val = parseNonNegativeInt(this.formValues().maxProjects);
    if (!this.form.controls.maxProjects.touched) {
      return undefined;
    }
    return val === null || val < 0 || val > MAX_LIMIT_COUNT
      ? 'Ingresa un entero entre 0 y 1.000.000.'
      : undefined;
  });

  protected readonly storageGbError = computed(() => {
    const val = parseNonNegativeInt(this.formValues().storageGb);
    if (!this.form.controls.storageGb.touched) {
      return undefined;
    }
    return val === null || val < 0 || val > MAX_STORAGE_GB
      ? 'Ingresa un entero entre 0 y 100.000 GB.'
      : undefined;
  });

  private readonly parsedFields = computed<PlanEditableFields | null>(() => {
    const raw = this.formValues();
    const name = raw.name.trim();
    const maxUsers = parseNonNegativeInt(raw.maxUsers);
    const maxProjects = parseNonNegativeInt(raw.maxProjects);
    const storageGb = parseNonNegativeInt(raw.storageGb);

    if (
      name.length < 2 ||
      name.length > 120 ||
      maxUsers === null ||
      maxUsers < 1 ||
      maxUsers > MAX_LIMIT_COUNT ||
      maxProjects === null ||
      maxProjects < 0 ||
      maxProjects > MAX_LIMIT_COUNT ||
      storageGb === null ||
      storageGb < 0 ||
      storageGb > MAX_STORAGE_GB
    ) {
      return null;
    }

    return {
      name,
      maxUsers,
      maxProjects,
      storageLimitBytes: gbToBytes(storageGb),
    };
  });

  protected readonly formValid = computed(() => {
    const raw = this.formValues();
    const codeValid = this.isEditMode() || PLAN_CODE_PATTERN.test(raw.code.trim().toLowerCase());

    return codeValid && this.parsedFields() !== null;
  });

  protected readonly fieldsChanged = computed(() => {
    const existing = this.plan();
    const parsed = this.parsedFields();
    if (!existing || !parsed) {
      return false;
    }

    return (
      parsed.name !== existing.name ||
      parsed.maxUsers !== existing.maxUsers ||
      parsed.maxProjects !== existing.maxProjects ||
      parsed.storageLimitBytes !== existing.storageLimitBytes
    );
  });

  protected readonly modulesChanged = computed(() => {
    const existing = this.plan();
    if (!existing) {
      return false;
    }

    const before = sortedCodes(existing.modules.map((mod) => mod.code));
    const after = sortedCodes(this.selectedModuleCodes());

    if (before.length !== after.length) {
      return true;
    }

    return before.some((code, index) => code !== after[index]);
  });

  protected readonly removedModules = computed<readonly AssignableModule[]>(() => {
    const existing = this.plan();
    if (!existing) {
      return [];
    }

    const selected = new Set(this.selectedModuleCodes());
    return existing.modules
      .filter((mod) => !selected.has(mod.code))
      .map((mod) => ({ code: mod.code, name: mod.name, description: null }));
  });

  protected readonly needsRemovalConfirm = computed(() => {
    const existing = this.plan();
    return Boolean(existing && existing.tenantsCount > 0 && this.removedModules().length > 0);
  });

  /** En edición sólo habilita Guardar si hay cambios reales en datos o módulos. */
  protected readonly hasChanges = computed(() =>
    !this.isEditMode() || this.fieldsChanged() || this.modulesChanged(),
  );

  protected readonly canSubmit = computed(
    () =>
      this.formValid() &&
      !this.saving() &&
      this.hasChanges() &&
      (!this.needsRemovalConfirm() || this.confirmRemoval()),
  );

  private readonly changes = trackChanges(() => [this.form.getRawValue(), this.selectedModuleCodes()], () => this.isOpen());

  constructor() {
    effect(() => {
      if (!this.isOpen()) {
        return;
      }

      const existing = this.plan();
      this.confirmRemovalControl.setValue(false);
      this.form.controls.code.enable({ emitEvent: false });

      if (existing) {
        this.form.reset({
          name: existing.name,
          code: existing.code,
          maxUsers: String(existing.maxUsers),
          maxProjects: String(existing.maxProjects),
          storageGb: String(bytesToGb(existing.storageLimitBytes)),
        });
        this.form.controls.code.disable({ emitEvent: false });
        this.selectedModuleCodes.set(sortedCodes(existing.modules.map((mod) => mod.code)));
      } else {
        this.form.reset({
          name: '',
          code: '',
          maxUsers: String(DEFAULT_MAX_USERS),
          maxProjects: String(DEFAULT_MAX_PROJECTS),
          storageGb: String(DEFAULT_STORAGE_GB),
        });
        this.selectedModuleCodes.set([]);
      }
      this.changes.start();
    });
  }

  protected isModuleSelected(code: string): boolean {
    return this.selectedModuleCodes().includes(code);
  }

  protected toggleModule(code: string, enabled: boolean): void {
    this.selectedModuleCodes.update((current) => {
      const next = enabled
        ? [...new Set([...current, code])]
        : current.filter((item) => item !== code);

      return sortedCodes(next);
    });

    if (!this.needsRemovalConfirm()) {
      this.confirmRemovalControl.setValue(false);
    }
  }

  protected close(): void {
    if (this.saving() || !this.isOpen()) {
      return;
    }

    this.changes.leave(() => this.closed.emit());
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();

    if (!this.canSubmit()) {
      return;
    }

    const parsed = this.parsedFields();
    if (!parsed) {
      return;
    }

    this.saving.set(true);
    const modules = this.selectedModuleCodes().map((code) => ({ code }));

    try {
      const existing = this.plan();

      if (!existing) {
        const created = await firstValueFrom(
          this.api.create({
            code: this.form.controls.code.value.trim().toLowerCase(),
            name: parsed.name,
            maxUsers: parsed.maxUsers,
            maxProjects: parsed.maxProjects,
            storageLimitBytes: parsed.storageLimitBytes,
            modules,
          }),
        );
        this.notifications.success('Plan creado.');
        this.saved.emit(created);
        return;
      }

      let updated: PlatformPlan = existing;

      if (this.fieldsChanged()) {
        updated = await firstValueFrom(
          this.api.update(existing.id, {
            name: parsed.name,
            maxUsers: parsed.maxUsers,
            maxProjects: parsed.maxProjects,
            storageLimitBytes: parsed.storageLimitBytes,
          }),
        );
      }

      if (this.modulesChanged()) {
        updated = await firstValueFrom(
          this.api.setModules(
            existing.id,
            modules,
            this.needsRemovalConfirm() ? this.confirmRemoval() : undefined,
          ),
        );
      }

      this.notifications.success('Cambios del plan guardados.');
      this.saved.emit(updated);
    } catch (error) {
      if (!isAppError(error)) {
        const message =
          error instanceof Error && error.message.length > 0
            ? error.message
            : 'No pudimos guardar el plan.';
        this.notifications.error(message);
      }
    } finally {
      this.saving.set(false);
    }
  }
}
