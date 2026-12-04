import '@angular/compiler';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationService } from '@core/notifications/services/notification.service';

import { BYTES_PER_GB, type AssignableModule, type PlatformPlan } from '../../models/platform-plan.model';
import { PlansApi } from '../../services/plans-api';
import { PlanFormModalComponent } from './components/plan-form-modal/plan-form-modal.component';
import { PlansPage } from './plans.page';

function makePlan(overrides: Partial<PlatformPlan> = {}): PlatformPlan {
  return {
    id: 'plan-1',
    code: 'basic',
    name: 'Básico',
    maxUsers: 25,
    maxProjects: 50,
    storageLimitBytes: 20 * BYTES_PER_GB,
    isActive: true,
    modules: [{ code: 'sales', name: 'Ventas', configuration: {} }],
    tenantsCount: 0,
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-01-10T10:00:00.000Z',
    ...overrides,
  };
}

const MODULES: readonly AssignableModule[] = [
  { code: 'sales', name: 'Ventas', description: 'Facturación' },
  { code: 'inventory', name: 'Inventario', description: 'Control de stock' },
];

class ExposedPlansPage extends PlansPage {
  get vmPlans() {
    return this.plans();
  }
  get vmConfirmDeactivate() {
    return this.confirmDeactivatePlan();
  }
  triggerOpenDeactivate(plan: PlatformPlan) {
    this.openDeactivateModal(plan);
  }
  triggerConfirmDeactivate() {
    return this.confirmDeactivate();
  }
  triggerActivate(plan: PlatformPlan) {
    return this.activatePlan(plan);
  }
}

class ExposedPlanFormModal extends PlanFormModalComponent {
  readonly openSig = signal(true);
  readonly planSig = signal<PlatformPlan | null>(null);
  readonly modulesSig = signal<readonly AssignableModule[]>(MODULES);

  override readonly isOpen = this.openSig as unknown as PlanFormModalComponent['isOpen'];
  override readonly plan = this.planSig as unknown as PlanFormModalComponent['plan'];
  override readonly availableModules = this.modulesSig as unknown as PlanFormModalComponent['availableModules'];

  get vmForm() {
    return this.form;
  }
  get vmHasChanges() {
    return this.hasChanges();
  }
  get vmCanSubmit() {
    return this.canSubmit();
  }
  get vmNeedsRemovalConfirm() {
    return this.needsRemovalConfirm();
  }
  get vmConfirmRemovalControl() {
    return this.confirmRemovalControl;
  }
  triggerToggleModule(code: string, enabled: boolean) {
    this.toggleModule(code, enabled);
  }
  triggerSubmit() {
    return this.submit();
  }
}

describe('PlansPage & PlanFormModalComponent', () => {
  let listSpy: ReturnType<typeof vi.fn>;
  let modulesSpy: ReturnType<typeof vi.fn>;
  let createSpy: ReturnType<typeof vi.fn>;
  let updateSpy: ReturnType<typeof vi.fn>;
  let setModulesSpy: ReturnType<typeof vi.fn>;
  let deactivateSpy: ReturnType<typeof vi.fn>;
  let activateSpy: ReturnType<typeof vi.fn>;
  let notificationsSpy: {
    success: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    listSpy = vi.fn(() => of([makePlan()]));
    modulesSpy = vi.fn(() => of(MODULES));
    createSpy = vi.fn((input) => of(makePlan({ id: 'plan-new', ...input })));
    updateSpy = vi.fn((id, input) => of(makePlan({ id, ...input })));
    setModulesSpy = vi.fn((id, modules) =>
      of(
        makePlan({
          id,
          modules: modules.map((m: { code: string }) => ({ code: m.code, name: m.code, configuration: {} })),
        }),
      ),
    );
    deactivateSpy = vi.fn((id) => of(makePlan({ id, isActive: false })));
    activateSpy = vi.fn((id) => of(makePlan({ id, isActive: true })));
    notificationsSpy = {
      success: vi.fn(),
      warning: vi.fn(),
      error: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        {
          provide: PlansApi,
          useValue: {
            list: listSpy,
            listAssignableModules: modulesSpy,
            create: createSpy,
            update: updateSpy,
            setModules: setModulesSpy,
            deactivate: deactivateSpy,
            activate: activateSpy,
          },
        },
        {
          provide: NotificationService,
          useValue: notificationsSpy,
        },
      ],
    });
  });

  it('requires confirmation modal to deactivate a plan and blocks if tenantsCount > 0', async () => {
    const unusedPlan = makePlan({ id: 'plan-unused', tenantsCount: 0 });
    const busyPlan = makePlan({ id: 'plan-busy', tenantsCount: 2 });
    listSpy.mockReturnValue(of([unusedPlan, busyPlan]));

    const page = TestBed.runInInjectionContext(() => new ExposedPlansPage());
    await vi.waitFor(() => expect(page.vmPlans.length).toBe(2));

    page.triggerOpenDeactivate(busyPlan);
    expect(page.vmConfirmDeactivate?.id).toBe('plan-busy');
    await page.triggerConfirmDeactivate();
    expect(deactivateSpy).not.toHaveBeenCalled();

    page.triggerOpenDeactivate(unusedPlan);
    await page.triggerConfirmDeactivate();
    expect(deactivateSpy).toHaveBeenCalledWith('plan-unused');
    expect(page.vmConfirmDeactivate).toBeNull();
    expect(notificationsSpy.success).toHaveBeenCalledWith('Plan desactivado.');
  });

  it('locks plan code in edit mode, tracks real changes, and updates only changed parts', async () => {
    const existing = makePlan({
      id: 'plan-pro',
      code: 'professional',
      name: 'Profesional',
      tenantsCount: 1,
    });

    const modal = TestBed.runInInjectionContext(() => new ExposedPlanFormModal());
    modal.planSig.set(existing);
    TestBed.flushEffects();

    expect(modal.vmForm.controls.code.disabled).toBe(true);
    expect(modal.vmHasChanges).toBe(false);
    expect(modal.vmCanSubmit).toBe(false);

    // Cambiar sólo nombre habilita Guardar y únicamente llama PATCH update
    modal.vmForm.controls.name.setValue('Profesional Plus');
    expect(modal.vmHasChanges).toBe(true);
    expect(modal.vmCanSubmit).toBe(true);

    await modal.triggerSubmit();
    expect(updateSpy).toHaveBeenCalledWith('plan-pro', {
      name: 'Profesional Plus',
      maxUsers: 25,
      maxProjects: 50,
      storageLimitBytes: 20 * BYTES_PER_GB,
    });
    expect(setModulesSpy).not.toHaveBeenCalled();

    // Quitar un módulo en plan con empresas activas requiere confirmación explícita
    updateSpy.mockClear();
    modal.vmForm.controls.name.setValue('Profesional');
    modal.triggerToggleModule('sales', false);
    expect(modal.vmNeedsRemovalConfirm).toBe(true);
    expect(modal.vmCanSubmit).toBe(false);

    modal.vmConfirmRemovalControl.setValue(true);
    expect(modal.vmCanSubmit).toBe(true);

    await modal.triggerSubmit();
    expect(updateSpy).not.toHaveBeenCalled();
    expect(setModulesSpy).toHaveBeenCalledWith('plan-pro', [], true);
  });
});
