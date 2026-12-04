import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationService } from '@core/notifications/services/notification.service';

import type { PlatformModuleCatalogItem } from '../../models/platform-module.model';
import { BYTES_PER_GB, type PlatformPlan } from '../../models/platform-plan.model';
import { ModulesApi } from '../../services/modules-api';
import { PlansApi } from '../../services/plans-api';
import { FeaturesPage } from './features.page';

const PLANS: readonly PlatformPlan[] = [
  {
    id: 'plan-basic',
    code: 'basic',
    name: 'Básico',
    maxUsers: 25,
    maxProjects: 50,
    storageLimitBytes: 20 * BYTES_PER_GB,
    isActive: true,
    modules: [],
    tenantsCount: 1,
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-01-10T10:00:00.000Z',
  },
  {
    id: 'plan-pro',
    code: 'professional',
    name: 'Profesional',
    maxUsers: 100,
    maxProjects: 500,
    storageLimitBytes: 100 * BYTES_PER_GB,
    isActive: true,
    modules: [],
    tenantsCount: 0,
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-01-10T10:00:00.000Z',
  },
];

const MODULES: readonly PlatformModuleCatalogItem[] = [
  {
    code: 'projects',
    name: 'Proyectos',
    description: 'Planifica proyectos.',
    scope: 'tenant',
    assignable: true,
    plans: [{ id: 'plan-basic', code: 'basic', name: 'Básico', isActive: true }],
    permissions: [{ code: 'projects:access', name: 'Acceder', type: 'module_access' }],
  },
  {
    code: 'users',
    name: 'Usuarios',
    description: 'Núcleo de usuarios.',
    scope: 'tenant',
    assignable: false,
    plans: [],
    permissions: [{ code: 'users:read', name: 'Ver usuarios', type: 'action' }],
  },
];

class ExposedFeaturesPage extends FeaturesPage {
  get vmCatalog() {
    return this.catalog();
  }
  get vmHasPlanChanges() {
    return this.hasPlanChanges();
  }
  get vmCanSavePlans() {
    return this.canSavePlans();
  }
  get vmNeedsRemovalConfirm() {
    return this.needsRemovalConfirm();
  }
  get vmEditingModule() {
    return this.editingModule();
  }
  get vmConfirmRemovalControl() {
    return this.confirmRemovalControl;
  }
  triggerOpenPlans(item: PlatformModuleCatalogItem) {
    this.openPlansModal(item);
  }
  triggerTogglePlan(planId: string, enabled: boolean) {
    this.togglePlan(planId, enabled);
  }
  triggerSavePlans() {
    return this.saveModulePlans();
  }
}

describe('FeaturesPage (Módulos)', () => {
  let catalogSpy: ReturnType<typeof vi.fn>;
  let setPlansSpy: ReturnType<typeof vi.fn>;
  let plansSpy: ReturnType<typeof vi.fn>;
  let notificationsSpy: {
    success: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    catalogSpy = vi.fn(() => of(MODULES));
    setPlansSpy = vi.fn((code, planIds) =>
      of({
        ...MODULES[0],
        code,
        plans: PLANS.filter((p) => planIds.includes(p.id)).map((p) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          isActive: p.isActive,
        })),
      }),
    );
    plansSpy = vi.fn(() => of(PLANS));
    notificationsSpy = {
      success: vi.fn(),
      warning: vi.fn(),
      error: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        {
          provide: ModulesApi,
          useValue: { listCatalog: catalogSpy, setModulePlans: setPlansSpy },
        },
        {
          provide: PlansApi,
          useValue: { list: plansSpy },
        },
        {
          provide: NotificationService,
          useValue: notificationsSpy,
        },
      ],
    });
  });

  it('ignores non-assignable core modules and tracks real plan changes with removal confirmation', async () => {
    const page = TestBed.runInInjectionContext(() => new ExposedFeaturesPage());
    await vi.waitFor(() => expect(page.vmCatalog.length).toBe(2));

    // Módulo núcleo no abre configuración de planes
    page.triggerOpenPlans(MODULES[1]);
    expect(page.vmEditingModule).toBeNull();

    // Módulo contratable abre modal sin cambios iniciales
    page.triggerOpenPlans(MODULES[0]);
    expect(page.vmEditingModule?.code).toBe('projects');
    expect(page.vmHasPlanChanges).toBe(false);
    expect(page.vmCanSavePlans).toBe(false);

    // Agregar plan Profesional habilita guardar sin confirmación de retiro
    page.triggerTogglePlan('plan-pro', true);
    expect(page.vmHasPlanChanges).toBe(true);
    expect(page.vmNeedsRemovalConfirm).toBe(false);
    expect(page.vmCanSavePlans).toBe(true);

    // Retirar plan Básico (1 empresa) exige confirmación explícita
    page.triggerTogglePlan('plan-basic', false);
    expect(page.vmNeedsRemovalConfirm).toBe(true);
    expect(page.vmCanSavePlans).toBe(false);

    page.vmConfirmRemovalControl.setValue(true);
    expect(page.vmCanSavePlans).toBe(true);

    await page.triggerSavePlans();
    expect(setPlansSpy).toHaveBeenCalledWith('projects', ['plan-pro'], true);
    expect(page.vmEditingModule).toBeNull();
    expect(notificationsSpy.success).toHaveBeenCalledWith('Disponibilidad del módulo actualizada.');
  });
});
