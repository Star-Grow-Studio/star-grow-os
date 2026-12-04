import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormRecord, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, firstValueFrom, map, take } from 'rxjs';

import { NotificationService } from '@core/notifications/services/notification.service';
import type { ThemeMode } from '@core/theme/models/theme.model';
import { normalizeTenantFeatures, type TenantFeatureKey } from '@core/tenant/models/tenant-features.model';
import type { BrandColors } from '@core/tenant/models/tenant-branding.model';
import { APP_URLS } from '@shared/constants/route-paths';
import { isAppError } from '@shared/models/app-error.model';
import { HEX_COLOR_PATTERN } from '@shared/utils/color.util';

import {
  TENANT_FEATURE_CATALOG,
  isFeatureIncludedInPlan,
} from '../models/tenant-feature-catalog.model';
import { DEFAULT_PLAN_ID, TENANT_PLANS, planById, type TenantPlanId } from '../models/tenant-plan.model';
import {
  PLATFORM_DOMAIN,
  isTenantSector,
  type AvailabilityCheck,
  type TenantDraft,
  type TenantSummary,
} from '../models/tenant-summary.model';
import {
  BRAND_PRESETS,
  DEFAULT_BRAND_COLORS,
  SLUG_PATTERN,
  TENANT_WIZARD_STEPS,
  tenantUrl,
  type BrandPreset,
} from '../models/tenant-wizard.model';
import { TenantsApi } from './tenants-api';

/** Modo del asistente. */
export type WizardMode = 'create' | 'edit';

const CHECK_DEBOUNCE_MS = 450;
const DEFAULT_BORDER_RADIUS = '0.75rem';
const MIN_NAME_LENGTH = 2;
const IDLE_CHECK: AvailabilityCheck = { status: 'idle' };

/** Un identificador en comprobación o ya ocupado impide avanzar. */
function isCheckBlocked(check: AvailabilityCheck): boolean {
  return check.status === 'taken' || check.status === 'checking';
}

/** Mensaje de error al guardar (los errores HTTP ya los notifica el interceptor). */
function describeSaveFailure(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }

  return 'No pudimos guardar la empresa. Inténtalo de nuevo.';
}

/** Serialización determinista del borrador para detectar cambios reales en edición. */
function serializeTenantDraft(draft: TenantDraft): string {
  const features = Object.fromEntries(
    TENANT_FEATURE_CATALOG.map((definition) => [definition.key, draft.features[definition.key] === true]),
  );

  return JSON.stringify({
    name: draft.name,
    legalName: draft.legalName,
    contactEmail: draft.contactEmail,
    sector: draft.sector,
    slug: draft.slug,
    plan: draft.plan,
    branding: {
      logoUrl: draft.branding.logoUrl ?? '',
      colors: {
        primary: draft.branding.colors.primary,
        secondary: draft.branding.colors.secondary,
        accent: draft.branding.colors.accent,
        success: draft.branding.colors.success,
        warning: draft.branding.colors.warning,
        danger: draft.branding.colors.danger,
      },
      borderRadius: draft.branding.borderRadius ?? DEFAULT_BORDER_RADIUS,
      themeMode: draft.branding.themeMode ?? 'system',
    },
    features,
    limits: {
      users: Number(draft.limits.users),
      projects: Number(draft.limits.projects),
      storageGb: Number(draft.limits.storageGb),
    },
    settings: {
      locale: draft.settings.locale,
      timezone: draft.settings.timezone,
      currency: draft.settings.currency,
      dateFormat: draft.settings.dateFormat,
    },
    domain: {
      subdomain: draft.domain.subdomain,
      customDomain: draft.domain.customDomain ?? '',
    },
  });
}

/** Crea el registro de interruptores de módulos a partir del catálogo. */
function createFeaturesRecord(): FormRecord<FormControl<boolean>> {
  const controls: Record<string, FormControl<boolean>> = {};

  for (const definition of TENANT_FEATURE_CATALOG) {
    controls[definition.key] = new FormControl(false, { nonNullable: true });
  }

  return new FormRecord(controls);
}

/**
 * Estado y reglas del asistente de alta/edición de empresas.
 *
 * Se provee a nivel de página: cada alta empieza con un borrador limpio y
 * desaparece al salir. Es la única fuente de verdad del asistente, de modo que
 * los pasos son componentes presentacionales que leen y escriben aquí.
 */
@Injectable()
export class TenantWizardService {
  private readonly api = inject(TenantsApi);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  // --- Modo y navegación entre pasos ----------------------------------------
  readonly mode = signal<WizardMode>('create');
  readonly stepIndex = signal(0);
  readonly steps = TENANT_WIZARD_STEPS;
  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly result = signal<TenantSummary | null>(null);

  readonly currentStep = computed(() => this.steps[this.stepIndex()] ?? this.steps[0]);
  readonly isFirstStep = computed(() => this.stepIndex() === 0);
  readonly isLastStep = computed(() => this.stepIndex() === this.steps.length - 1);
  readonly isEditMode = computed(() => this.mode() === 'edit');
  readonly submitLabel = computed(() => (this.isEditMode() ? 'Guardar cambios' : 'Crear empresa'));
  readonly progressPercentage = computed(() =>
    Math.round(((this.stepIndex() + 1) / this.steps.length) * 100),
  );

  // --- Selecciones (plan y paletas) -----------------------------------------
  readonly plans = TENANT_PLANS;
  readonly presets = BRAND_PRESETS;
  readonly plan = signal<TenantPlanId>(DEFAULT_PLAN_ID);
  readonly planDetails = computed(() => planById(this.plan()));

  // --- Disponibilidad de identificadores ------------------------------------
  readonly slugCheck = signal<AvailabilityCheck>({ status: 'idle' });
  readonly subdomainCheck = signal<AvailabilityCheck>({ status: 'idle' });
  private readonly originalSlug = signal<string | null>(null);
  private readonly originalSubdomain = signal<string | null>(null);
  private readonly initialSnapshot = signal<string | null>(null);
  private subdomainEdited = false;

  // --- Formularios ----------------------------------------------------------
  readonly informationForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    legalName: new FormControl('', { nonNullable: true }),
    contactEmail: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    sector: new FormControl('servicios', { nonNullable: true, validators: [Validators.required] }),
    slug: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  readonly identityForm = new FormGroup({
    logoUrl: new FormControl('', { nonNullable: true }),
    primary: new FormControl(DEFAULT_BRAND_COLORS.primary, {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(HEX_COLOR_PATTERN)],
    }),
    secondary: new FormControl(DEFAULT_BRAND_COLORS.secondary, {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(HEX_COLOR_PATTERN)],
    }),
    accent: new FormControl(DEFAULT_BRAND_COLORS.accent, {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(HEX_COLOR_PATTERN)],
    }),
    borderRadius: new FormControl(DEFAULT_BORDER_RADIUS, { nonNullable: true }),
    themeMode: new FormControl<ThemeMode>('system', { nonNullable: true }),
  });

  readonly featuresForm = createFeaturesRecord();

  readonly configurationForm = new FormGroup({
    users: new FormControl(planById(DEFAULT_PLAN_ID).limits.users, { nonNullable: true }),
    projects: new FormControl(planById(DEFAULT_PLAN_ID).limits.projects, { nonNullable: true }),
    storageGb: new FormControl(planById(DEFAULT_PLAN_ID).limits.storageGb, { nonNullable: true }),
    locale: new FormControl('es', { nonNullable: true }),
    timezone: new FormControl('UTC', { nonNullable: true }),
    currency: new FormControl('USD', { nonNullable: true }),
    dateFormat: new FormControl('yyyy-MM-dd', { nonNullable: true }),
  });

  readonly domainForm = new FormGroup({
    subdomain: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    customDomain: new FormControl('', { nonNullable: true }),
  });

  // --- Valores observables de cada formulario -------------------------------
  // Se derivan de `getRawValue()` para conservar el tipado completo del grupo
  // (el `value` de un FormGroup es `Partial<>` porque omite controles deshabilitados).
  private readonly informationValues = toSignal(
    this.informationForm.valueChanges.pipe(map(() => this.informationForm.getRawValue())),
    { initialValue: this.informationForm.getRawValue() },
  );
  private readonly identityValues = toSignal(
    this.identityForm.valueChanges.pipe(map(() => this.identityForm.getRawValue())),
    { initialValue: this.identityForm.getRawValue() },
  );
  private readonly featureValues = toSignal(
    this.featuresForm.valueChanges.pipe(map(() => this.featuresForm.getRawValue())),
    { initialValue: this.featuresForm.getRawValue() },
  );
  private readonly configurationValues = toSignal(
    this.configurationForm.valueChanges.pipe(map(() => this.configurationForm.getRawValue())),
    { initialValue: this.configurationForm.getRawValue() },
  );
  private readonly domainValues = toSignal(
    this.domainForm.valueChanges.pipe(map(() => this.domainForm.getRawValue())),
    { initialValue: this.domainForm.getRawValue() },
  );

  constructor() {
    this.initializeDefaults();
    this.watchSlug();
    this.watchSubdomain();
  }

  // --- Derivados para la vista ---------------------------------------------
  /** Colores de marca actuales: alimentan la vista previa en vivo. */
  readonly brandColors = computed<BrandColors>(() => {
    const values = this.identityValues();

    return {
      primary: values.primary,
      secondary: values.secondary,
      accent: values.accent,
      success: DEFAULT_BRAND_COLORS.success,
      warning: DEFAULT_BRAND_COLORS.warning,
      danger: DEFAULT_BRAND_COLORS.danger,
    };
  });

  readonly brandRadius = computed(() => this.identityValues().borderRadius);
  readonly brandThemeMode = computed(() => this.identityValues().themeMode);
  readonly brandLogoUrl = computed(() => this.identityValues().logoUrl.trim() || undefined);
  readonly displayName = computed(() => this.informationValues().name.trim() || 'Nueva empresa');
  readonly displayLegalName = computed(() => this.informationValues().legalName.trim());
  readonly accessUrl = computed(() =>
    tenantUrl(this.domainValues().subdomain.trim().toLowerCase() || 'empresa'),
  );
  readonly customDomain = computed(() => this.domainValues().customDomain.trim() || undefined);

  /** Paleta activa, derivada de los colores actuales (sin estado propio). */
  readonly selectedPresetId = computed<string | null>(() => {
    const colors = this.brandColors();
    const preset = this.presets.find(
      (candidate) =>
        candidate.colors.primary.toLowerCase() === colors.primary.toLowerCase() &&
        candidate.colors.secondary.toLowerCase() === colors.secondary.toLowerCase() &&
        candidate.colors.accent.toLowerCase() === colors.accent.toLowerCase(),
    );

    return preset?.id ?? null;
  });

  /** Módulos activos según los interruptores. */
  readonly enabledFeatures = computed<readonly TenantFeatureKey[]>(() => {
    const values = this.featureValues();

    return TENANT_FEATURE_CATALOG.filter((definition) => values[definition.key] === true).map(
      (definition) => definition.key,
    );
  });

  /** Módulos que el plan actual no incluye (se muestran como mejora). */
  readonly unavailableFeatures = computed<readonly TenantFeatureKey[]>(() =>
    TENANT_FEATURE_CATALOG.filter(
      (definition) => !isFeatureIncludedInPlan(definition.key, this.plan()),
    ).map((definition) => definition.key),
  );

  // --- Reglas de cada paso --------------------------------------------------
  readonly informationStepValid = computed(() => {
    const values = this.informationValues();

    return (
      values.name.trim().length >= MIN_NAME_LENGTH &&
      values.contactEmail.trim().length > 0 &&
      SLUG_PATTERN.test(values.slug.trim().toLowerCase()) &&
      !isCheckBlocked(this.slugCheck())
    );
  });

  readonly identityStepValid = computed(() => this.identityForm.valid);

  readonly featuresStepValid = computed(() => this.enabledFeatures().length > 0);

  readonly configurationStepValid = computed(() => this.configurationForm.valid);

  readonly domainStepValid = computed(() => {
    const subdomain = this.domainValues().subdomain.trim().toLowerCase();

    return SLUG_PATTERN.test(subdomain) && !isCheckBlocked(this.subdomainCheck());
  });

  readonly allStepsValid = computed(
    () =>
      this.informationStepValid() &&
      this.identityStepValid() &&
      this.featuresStepValid() &&
      this.configurationStepValid() &&
      this.domainStepValid(),
  );

  /** Validez de cada paso, en el orden del rail de progreso. */
  readonly stepValidity = computed<readonly boolean[]>(() => [
    this.informationStepValid(),
    this.identityStepValid(),
    true,
    this.featuresStepValid(),
    this.configurationStepValid(),
    this.domainStepValid(),
    this.allStepsValid(),
  ]);

  readonly currentStepValid = computed(() => this.stepValidity()[this.stepIndex()] ?? false);

  /** Borrador consolidado: única entrada del resumen y del envío. */
  readonly draft = computed<TenantDraft>(() =>
    this.composeDraft(
      this.informationValues(),
      this.identityValues(),
      this.configurationValues(),
      this.domainValues(),
      this.featureValues(),
    ),
  );

  /** True únicamente cuando el usuario ha realizado cambios reales respecto al estado cargado. */
  readonly hasChanges = computed<boolean>(() => {
    const baseline = this.initialSnapshot();

    if (!this.isEditMode() || baseline === null) {
      return false;
    }

    return serializeTenantDraft(this.draft()) !== baseline;
  });

  /** Habilitación del botón "Guardar cambios" en edición. */
  readonly canSaveChanges = computed<boolean>(
    () => this.isEditMode() && this.hasChanges() && this.allStepsValid() && !this.submitting(),
  );

  // --- Mensajes de identificadores -----------------------------------------
  readonly slugError = computed<string | undefined>(() => {
    if (this.isEditMode()) {
      return undefined;
    }

    const slug = this.informationValues().slug.trim();

    if (slug.length > 0 && !SLUG_PATTERN.test(slug.toLowerCase())) {
      return 'Usa minúsculas, números y guiones (entre 3 y 30 caracteres).';
    }

    if (this.slugCheck().status === 'taken') {
      return 'Ese identificador ya está en uso.';
    }

    return undefined;
  });

  readonly slugHint = computed<string | undefined>(() => {
    if (this.isEditMode()) {
      return 'El identificador interno no se puede modificar después de crear la empresa.';
    }

    const slug = this.informationValues().slug.trim().toLowerCase();

    if (SLUG_PATTERN.test(slug)) {
      if (this.slugCheck().status === 'checking') {
        return 'Comprobando disponibilidad…';
      }

      if (this.slugCheck().status === 'available') {
        return 'Identificador disponible.';
      }
    }

    return 'Identificador interno de la empresa. No lo usan tus colaboradores.';
  });

  readonly subdomainError = computed<string | undefined>(() => {
    if (this.isEditMode()) {
      return undefined;
    }

    const subdomain = this.domainValues().subdomain.trim();

    if (subdomain.length > 0 && !SLUG_PATTERN.test(subdomain.toLowerCase())) {
      return 'Usa minúsculas, números y guiones (entre 3 y 30 caracteres).';
    }

    if (this.subdomainCheck().status === 'taken') {
      return 'Esa dirección ya está ocupada.';
    }

    return undefined;
  });

  readonly subdomainHint = computed<string | undefined>(() => {
    if (this.isEditMode()) {
      return 'El subdominio de acceso es permanente y no puede cambiarse en edición.';
    }

    const subdomain = this.domainValues().subdomain.trim().toLowerCase();

    if (SLUG_PATTERN.test(subdomain)) {
      if (this.subdomainCheck().status === 'checking') {
        return 'Comprobando disponibilidad…';
      }

      if (this.subdomainCheck().status === 'available') {
        return 'Dirección disponible para tu empresa.';
      }
    }

    return `Tus usuarios entrarán desde ${PLATFORM_DOMAIN}.`;
  });

  readonly subdomainSuggestion = computed(() =>
    this.isEditMode() ? undefined : this.subdomainCheck().suggestion,
  );

  // --- Navegación entre pasos ----------------------------------------------
  /** Salta a un paso si la ruta previa ya es válida (o si retrocede). */
  goTo(index: number): void {
    if (index === this.stepIndex()) {
      return;
    }

    if (!this.isEditMode() && index > this.stepIndex() && !this.isPathValid(index)) {
      return;
    }

    this.stepIndex.set(index);
  }

  next(): void {
    if (!this.currentStepValid() || this.isLastStep()) {
      return;
    }

    this.stepIndex.update((index) => index + 1);
  }

  previous(): void {
    this.stepIndex.update((index) => Math.max(0, index - 1));
  }

  private isPathValid(target: number): boolean {
    return this.stepValidity()
      .slice(0, target)
      .every((valid) => valid);
  }

  // --- Plan y módulos ------------------------------------------------------
  selectPlan(id: TenantPlanId): void {
    if (id === this.plan()) {
      return;
    }

    this.plan.set(id);
    this.syncFeaturesWithPlan(id);
    this.applyPlanLimits(id);
  }

  /** Activa los módulos incluidos en el plan y desactiva el resto. */
  private syncFeaturesWithPlan(plan: TenantPlanId): void {
    for (const definition of TENANT_FEATURE_CATALOG) {
      const control = this.featuresForm.controls[definition.key];

      if (!control) {
        continue;
      }

      if (isFeatureIncludedInPlan(definition.key, plan)) {
        control.enable();
        control.setValue(true);
      } else {
        control.setValue(false);
        control.disable();
      }
    }
  }

  /** Los límites del plan son el techo de la configuración del tenant. */
  private applyPlanLimits(plan: TenantPlanId): void {
    const limits = planById(plan).limits;

    this.applyLimitValidator('users', limits.users);
    this.applyLimitValidator('projects', limits.projects);
    this.applyLimitValidator('storageGb', limits.storageGb);
  }

  private applyLimitValidator(field: 'users' | 'projects' | 'storageGb', max: number): void {
    const control = this.configurationForm.controls[field];

    control.setValidators([Validators.min(1), Validators.max(max)]);

    if (control.value > max) {
      control.setValue(max);
    }

    control.updateValueAndValidity();
  }

  // --- Identidad visual ----------------------------------------------------
  applyPreset(preset: BrandPreset): void {
    this.identityForm.patchValue({
      primary: preset.colors.primary,
      secondary: preset.colors.secondary,
      accent: preset.colors.accent,
    });
  }

  applySubdomainSuggestion(): void {
    if (this.isEditMode()) {
      return;
    }

    const suggestion = this.subdomainSuggestion();

    if (!suggestion) {
      return;
    }

    this.subdomainEdited = true;
    this.domainForm.controls.subdomain.setValue(suggestion);
  }

  // --- Comprobaciones de disponibilidad ------------------------------------
  /** El slug es la fuente por defecto de la dirección pública. */
  private syncSubdomain(slug: string): void {
    if (this.isEditMode() || this.subdomainEdited) {
      return;
    }

    this.domainForm.controls.subdomain.setValue(slug, { emitEvent: false });
    this.runSubdomainCheck(slug);
  }

  private watchSlug(): void {
    const slug$ = this.informationForm.controls.slug.valueChanges.pipe(
      map((value) => value.trim().toLowerCase()),
      distinctUntilChanged(),
    );

    slug$.pipe(takeUntilDestroyed()).subscribe((slug) => this.syncSubdomain(slug));

    slug$
      .pipe(debounceTime(CHECK_DEBOUNCE_MS), takeUntilDestroyed())
      .subscribe((slug) => this.runSlugCheck(slug));
  }

  private watchSubdomain(): void {
    const subdomain$ = this.domainForm.controls.subdomain.valueChanges.pipe(
      map((value) => value.trim().toLowerCase()),
      distinctUntilChanged(),
    );

    subdomain$.pipe(takeUntilDestroyed()).subscribe(() => {
      if (!this.isEditMode()) {
        this.subdomainEdited = true;
      }
    });

    subdomain$
      .pipe(debounceTime(CHECK_DEBOUNCE_MS), takeUntilDestroyed())
      .subscribe((subdomain) => this.runSubdomainCheck(subdomain));
  }

  /** Comprueba el identificador interno (paso Información). */
  private runSlugCheck(rawSlug: string): void {
    if (this.isEditMode()) {
      this.slugCheck.set({ status: 'available' });

      return;
    }

    const slug = rawSlug.trim().toLowerCase();

    if (!SLUG_PATTERN.test(slug)) {
      this.slugCheck.set(IDLE_CHECK);
      this.setMirroredSubdomainCheck(IDLE_CHECK);

      return;
    }

    if (slug === this.originalSlug()) {
      const own: AvailabilityCheck = { status: 'available' };

      this.slugCheck.set(own);
      this.setMirroredSubdomainCheck(own);

      return;
    }

    const checking: AvailabilityCheck = { status: 'checking' };

    this.slugCheck.set(checking);
    this.setMirroredSubdomainCheck(checking);

    this.api
      .checkSubdomainAvailability(slug)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (check) => {
          this.slugCheck.set(check);
          this.setMirroredSubdomainCheck(check);
        },
        error: () => {
          this.slugCheck.set(IDLE_CHECK);
          this.setMirroredSubdomainCheck(IDLE_CHECK);
        },
      });
  }

  /** Mantiene sincronizada la comprobación del subdominio mientras siga enlazado. */
  private setMirroredSubdomainCheck(check: AvailabilityCheck): void {
    if (!this.subdomainEdited) {
      this.subdomainCheck.set(check);
    }
  }

  /** Comprueba la dirección pública (paso Dominio). */
  private runSubdomainCheck(rawSubdomain: string): void {
    if (this.isEditMode()) {
      this.subdomainCheck.set({ status: 'available' });

      return;
    }

    const subdomain = rawSubdomain.trim().toLowerCase();

    if (!SLUG_PATTERN.test(subdomain)) {
      this.subdomainCheck.set(IDLE_CHECK);

      return;
    }

    if (subdomain === this.originalSubdomain() || subdomain === this.originalSlug()) {
      this.subdomainCheck.set({ status: 'available' });

      return;
    }

    this.subdomainCheck.set({ status: 'checking' });

    this.api
      .checkSubdomainAvailability(subdomain)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (check) => this.subdomainCheck.set(check),
        error: () => this.subdomainCheck.set(IDLE_CHECK),
      });
  }

  // --- Envío ---------------------------------------------------------------
  async submit(): Promise<void> {
    if (!this.allStepsValid() || this.submitting()) {
      return;
    }

    if (this.isEditMode() && !this.hasChanges()) {
      return;
    }

    this.submitting.set(true);

    const draft = this.draft();
    const editingSlug = this.originalSlug();

    try {
      const tenant =
        this.mode() === 'edit' && editingSlug
          ? await firstValueFrom(this.api.update(editingSlug, draft))
          : await firstValueFrom(this.api.create(draft));

      this.result.set(tenant);
      this.submitted.set(true);
    } catch (error) {
      // Los errores HTTP ya los notifica el interceptor; los del backend
      // simulado se comunican aquí para que el flujo sea equivalente.
      if (!isAppError(error)) {
        this.notifications.error(describeSaveFailure(error));
      }

      this.revalidateIdentifiers();
    } finally {
      this.submitting.set(false);
    }
  }

  /** Vuelve a comprobar los identificadores tras un intento fallido. */
  private revalidateIdentifiers(): void {
    this.runSlugCheck(this.informationValues().slug);
    this.runSubdomainCheck(this.domainValues().subdomain);
  }

  /** Empieza un alta nueva reutilizando la misma página. */
  startAnother(): void {
    this.reset();
  }

  /** Carga una empresa existente para editarla. */
  async load(slug: string): Promise<void> {
    this.mode.set('edit');
    this.loading.set(true);

    try {
      const tenant = await firstValueFrom(this.api.get(slug));

      if (!tenant) {
        this.notifications.error('No encontramos esa empresa.');
        this.goToTenants();

        return;
      }

      this.applyTenant(tenant);
    } catch {
      this.notifications.error('No pudimos cargar la empresa.');
    } finally {
      this.loading.set(false);
    }
  }

  goToTenants(): void {
    void this.router.navigateByUrl(APP_URLS.platform.tenants);
  }

  goToDetail(): void {
    const slug = this.result()?.slug ?? this.originalSlug();

    if (slug) {
      void this.router.navigate([APP_URLS.platform.tenants, slug]);
    }
  }

  // --- Inicialización, carga y reinicio ------------------------------------
  /** Estado inicial coherente: plan por defecto con sus módulos y límites. */
  private initializeDefaults(): void {
    this.syncFeaturesWithPlan(this.plan());
    this.applyPlanLimits(this.plan());
  }

  private applyTenant(tenant: TenantSummary): void {
    this.originalSlug.set(tenant.slug);
    this.originalSubdomain.set(tenant.domain.subdomain);
    this.subdomainEdited = tenant.domain.subdomain !== tenant.slug;
    this.plan.set(tenant.plan);

    this.informationForm.controls.slug.enable({ emitEvent: false });
    this.domainForm.controls.subdomain.enable({ emitEvent: false });

    this.informationForm.reset({
      name: tenant.name,
      legalName: tenant.legalName ?? '',
      contactEmail: tenant.contactEmail ?? '',
      sector: tenant.sector,
      slug: tenant.slug,
    });

    this.identityForm.reset({
      logoUrl: tenant.branding.logoUrl ?? '',
      primary: tenant.branding.colors.primary,
      secondary: tenant.branding.colors.secondary,
      accent: tenant.branding.colors.accent,
      borderRadius: tenant.branding.borderRadius ?? DEFAULT_BORDER_RADIUS,
      themeMode: tenant.branding.themeMode ?? 'system',
    });

    this.configurationForm.reset({
      users: tenant.limits.users,
      projects: tenant.limits.projects,
      storageGb: tenant.limits.storageGb,
      locale: tenant.settings.locale,
      timezone: tenant.settings.timezone,
      currency: tenant.settings.currency,
      dateFormat: tenant.settings.dateFormat,
    });

    this.domainForm.reset({
      subdomain: tenant.domain.subdomain,
      customDomain: tenant.domain.customDomain ?? '',
    });

    this.applyFeatures(tenant.features);
    this.applyPlanLimits(tenant.plan);

    // Campos críticos inmutables una vez creada la empresa.
    this.informationForm.controls.slug.disable({ emitEvent: false });
    this.domainForm.controls.subdomain.disable({ emitEvent: false });
    this.slugCheck.set({ status: 'available' });
    this.subdomainCheck.set({ status: 'available' });

    const baselineDraft = this.composeDraft(
      this.informationForm.getRawValue(),
      this.identityForm.getRawValue(),
      this.configurationForm.getRawValue(),
      this.domainForm.getRawValue(),
      this.featuresForm.getRawValue(),
    );
    this.initialSnapshot.set(serializeTenantDraft(baselineDraft));
  }

  /** Aplica los módulos guardados (respetando lo incluido en el plan). */
  private applyFeatures(features: TenantSummary['features']): void {
    for (const definition of TENANT_FEATURE_CATALOG) {
      const control = this.featuresForm.controls[definition.key];

      if (!control) {
        continue;
      }

      const included = isFeatureIncludedInPlan(definition.key, this.plan());

      control.enable();
      control.setValue(included && features[definition.key] === true);

      if (!included) {
        control.disable();
      }
    }
  }

  private reset(): void {
    const limits = planById(DEFAULT_PLAN_ID).limits;

    this.mode.set('create');
    this.originalSlug.set(null);
    this.originalSubdomain.set(null);
    this.initialSnapshot.set(null);
    this.subdomainEdited = false;
    this.stepIndex.set(0);
    this.submitted.set(false);
    this.submitting.set(false);
    this.result.set(null);
    this.plan.set(DEFAULT_PLAN_ID);

    this.informationForm.controls.slug.enable({ emitEvent: false });
    this.domainForm.controls.subdomain.enable({ emitEvent: false });

    this.informationForm.reset({
      name: '',
      legalName: '',
      contactEmail: '',
      sector: 'servicios',
      slug: '',
    });

    this.identityForm.reset({
      logoUrl: '',
      primary: DEFAULT_BRAND_COLORS.primary,
      secondary: DEFAULT_BRAND_COLORS.secondary,
      accent: DEFAULT_BRAND_COLORS.accent,
      borderRadius: DEFAULT_BORDER_RADIUS,
      themeMode: 'system',
    });

    this.domainForm.reset({ subdomain: '', customDomain: '' });

    this.configurationForm.reset({
      users: limits.users,
      projects: limits.projects,
      storageGb: limits.storageGb,
      locale: 'es',
      timezone: 'UTC',
      currency: 'USD',
      dateFormat: 'yyyy-MM-dd',
    });

    this.syncFeaturesWithPlan(DEFAULT_PLAN_ID);
    this.applyPlanLimits(DEFAULT_PLAN_ID);
    this.slugCheck.set(IDLE_CHECK);
    this.subdomainCheck.set(IDLE_CHECK);
  }

  /** Consolida formularios y selecciones en el contrato de la API. */
  private composeDraft(
    information: ReturnType<TenantWizardService['informationForm']['getRawValue']>,
    identity: ReturnType<TenantWizardService['identityForm']['getRawValue']>,
    configuration: ReturnType<TenantWizardService['configurationForm']['getRawValue']>,
    domain: ReturnType<TenantWizardService['domainForm']['getRawValue']>,
    features: Record<string, boolean>,
  ): TenantDraft {
    return {
      name: information.name.trim(),
      legalName: information.legalName.trim(),
      contactEmail: information.contactEmail.trim(),
      sector: isTenantSector(information.sector) ? information.sector : 'otro',
      slug: information.slug.trim().toLowerCase(),
      branding: {
        logoUrl: identity.logoUrl.trim() || undefined,
        colors: {
          primary: identity.primary.toUpperCase(),
          secondary: identity.secondary.toUpperCase(),
          accent: identity.accent.toUpperCase(),
          success: DEFAULT_BRAND_COLORS.success,
          warning: DEFAULT_BRAND_COLORS.warning,
          danger: DEFAULT_BRAND_COLORS.danger,
        },
        borderRadius: identity.borderRadius,
        themeMode: identity.themeMode,
      },
      plan: this.plan(),
      features: normalizeTenantFeatures(features),
      limits: {
        users: configuration.users,
        projects: configuration.projects,
        storageGb: configuration.storageGb,
      },
      settings: {
        locale: configuration.locale,
        timezone: configuration.timezone,
        currency: configuration.currency,
        dateFormat: configuration.dateFormat,
      },
      domain: {
        subdomain: domain.subdomain.trim().toLowerCase(),
        customDomain: domain.customDomain.trim() || undefined,
      },
    };
  }
}
