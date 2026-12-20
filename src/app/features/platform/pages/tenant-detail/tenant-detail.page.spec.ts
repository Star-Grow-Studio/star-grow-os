import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationService } from '@core/notifications/services/notification.service';

import type { TenantSummary } from '../../models/tenant-summary.model';
import { TenantsApi } from '../../services/tenants-api';
import { TenantDetailPage } from './tenant-detail.page';

function makeTenant(status: TenantSummary['status'] = 'active'): TenantSummary {
  return {
    id: 'ten-1',
    slug: 'holnex',
    name: 'Holnex',
    legalName: 'Holnex SAS',
    contactEmail: 'admin@holnex.com',
    sector: 'servicios',
    status,
    plan: 'professional',
    domain: { subdomain: 'holnex' },
    branding: {
      colors: {
        primary: '#6155E5',
        secondary: '#332C7C',
        accent: '#12B8CC',
        success: '#12A150',
        warning: '#D98218',
        danger: '#E23D3D',
      },
      borderRadius: 'md',
      themeMode: 'light',
    },
    features: {
      projects: true,
      assignments: true,
      evidence: true,
      reports: true,
      feedback: true,
      analytics: false,
      employees: true,
      requests: true,
    },
    limits: { users: 50, projects: 25, storageGb: 50 },
    settings: {
      locale: 'es-CO',
      timezone: 'America/Bogota',
      currency: 'COP',
      dateFormat: 'dd/MM/yyyy',
    },
    usage: { users: 3, projects: 1, storageGb: 0 },
    createdAt: '2026-01-15T12:00:00.000Z',
  };
}

class ExposedTenantDetailPage extends TenantDetailPage {
  get vmStatus() {
    return this.tenant()?.status;
  }
  get vmConfirmAction() {
    return this.confirmAction();
  }
  get vmCanArchive() {
    return this.canArchive();
  }
  get vmCanSuspend() {
    return this.canSuspend();
  }
  get vmCanUnarchive() {
    return this.canUnarchive();
  }
  get vmCanEdit() {
    return this.canEdit();
  }
  setReason(reason: string): void {
    this.statusReasonControl.setValue(reason);
  }
  get vmQuickComments() {
    return this.quickComments();
  }
  get vmCommentsDirty() {
    return this.commentsDirty();
  }
  addComment(text: string): void {
    this.newCommentControl.setValue(text);
    this.addQuickComment();
  }
  removeComment(text: string): void {
    this.removeQuickComment(text);
  }
  saveComments(): Promise<void> {
    return this.saveQuickComments();
  }
  triggerOpenConfirm(action: 'suspend' | 'cancel'): void {
    this.openConfirmModal(action);
  }
  triggerCloseConfirm(): void {
    this.closeConfirmModal();
  }
  triggerConfirm(): Promise<void> {
    return this.confirmCriticalAction();
  }
  triggerUnarchive(): Promise<void> {
    return this.runStatusAction('unarchive');
  }
}

describe('TenantDetailPage lifecycle', () => {
  let getSpy: ReturnType<typeof vi.fn>;
  let changeStatusSpy: ReturnType<typeof vi.fn>;
  let getQuickCommentsSpy: ReturnType<typeof vi.fn>;
  let updateQuickCommentsSpy: ReturnType<typeof vi.fn>;
  let notificationsSpy: {
    success: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    getSpy = vi.fn(() => of(makeTenant('active')));
    changeStatusSpy = vi.fn((_slug: string, action: string) =>
      of(makeTenant(action === 'cancel' ? 'archived' : action === 'suspend' ? 'suspended' : 'active')),
    );
    getQuickCommentsSpy = vi.fn(() => of(['Trabajo sin novedades']));
    updateQuickCommentsSpy = vi.fn((_slug: string, comments: readonly string[]) => of(comments));
    notificationsSpy = {
      success: vi.fn(),
      warning: vi.fn(),
      error: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ slug: 'holnex' }) } },
        },
        {
          provide: TenantsApi,
          useValue: {
            get: getSpy,
            changeStatus: changeStatusSpy,
            getQuickComments: getQuickCommentsSpy,
            updateQuickComments: updateQuickCommentsSpy,
          },
        },
        {
          provide: NotificationService,
          useValue: notificationsSpy,
        },
      ],
    });
  });

  it('requires modal confirmation before suspending and sends optional reason', async () => {
    const page = TestBed.runInInjectionContext(() => new ExposedTenantDetailPage());
    await vi.waitFor(() => expect(page.vmStatus).toBe('active'));

    expect(page.vmCanSuspend).toBe(true);
    page.triggerOpenConfirm('suspend');
    expect(page.vmConfirmAction).toBe('suspend');
    expect(changeStatusSpy).not.toHaveBeenCalled();

    page.setReason('Mora en facturación');
    await page.triggerConfirm();

    expect(changeStatusSpy).toHaveBeenCalledWith('holnex', 'suspend', 'Mora en facturación');
    expect(page.vmConfirmAction).toBeNull();
    expect(page.vmStatus).toBe('suspended');
    expect(notificationsSpy.success).toHaveBeenCalledWith('Empresa suspendida.');
  });

  it('requires modal confirmation before archiving and sends optional reason', async () => {
    const page = TestBed.runInInjectionContext(() => new ExposedTenantDetailPage());
    await vi.waitFor(() => expect(page.vmStatus).toBe('active'));

    expect(page.vmCanArchive).toBe(true);
    expect(page.vmCanUnarchive).toBe(false);
    expect(page.vmConfirmAction).toBeNull();

    page.triggerOpenConfirm('cancel');
    expect(page.vmConfirmAction).toBe('cancel');
    expect(changeStatusSpy).not.toHaveBeenCalled();

    page.setReason('Contrato pausado por cliente');
    await page.triggerConfirm();

    expect(changeStatusSpy).toHaveBeenCalledWith('holnex', 'cancel', 'Contrato pausado por cliente');
    expect(page.vmConfirmAction).toBeNull();
    expect(page.vmStatus).toBe('archived');
    expect(page.vmCanUnarchive).toBe(true);
    expect(page.vmCanArchive).toBe(false);
    expect(page.vmCanEdit).toBe(false);
    expect(notificationsSpy.success).toHaveBeenCalledWith('Empresa archivada.');
  });

  it('closes confirmation modal without mutating status on cancel', async () => {
    const page = TestBed.runInInjectionContext(() => new ExposedTenantDetailPage());
    await vi.waitFor(() => expect(page.vmStatus).toBe('active'));

    page.triggerOpenConfirm('suspend');
    expect(page.vmConfirmAction).toBe('suspend');

    page.triggerCloseConfirm();
    expect(page.vmConfirmAction).toBeNull();
    expect(changeStatusSpy).not.toHaveBeenCalled();
  });

  it('allows unarchiving an archived tenant back to active', async () => {
    getSpy.mockReturnValue(of(makeTenant('archived')));
    const page = TestBed.runInInjectionContext(() => new ExposedTenantDetailPage());
    await vi.waitFor(() => expect(page.vmStatus).toBe('archived'));

    expect(page.vmCanUnarchive).toBe(true);
    expect(page.vmCanEdit).toBe(false);

    await page.triggerUnarchive();

    expect(changeStatusSpy).toHaveBeenCalledWith('holnex', 'unarchive', undefined);
    expect(page.vmStatus).toBe('active');
    expect(page.vmCanUnarchive).toBe(false);
    expect(page.vmCanEdit).toBe(true);
    expect(notificationsSpy.success).toHaveBeenCalledWith('Empresa desarchivada.');
  });

  it('edits and saves the quick completion comments', async () => {
    const page = TestBed.runInInjectionContext(() => new ExposedTenantDetailPage());
    await vi.waitFor(() => expect(page.vmStatus).toBe('active'));
    await vi.waitFor(() => expect(getQuickCommentsSpy).toHaveBeenCalledWith('holnex'));
    expect(page.vmQuickComments).toEqual(['Trabajo sin novedades']);
    expect(page.vmCommentsDirty).toBe(false);

    page.addComment('Trabajo sin novedades');
    expect(page.vmCommentsDirty).toBe(false); // duplicado descartado

    page.addComment('Fachada revisada sin novedades');
    expect(page.vmQuickComments).toEqual(['Trabajo sin novedades', 'Fachada revisada sin novedades']);
    expect(page.vmCommentsDirty).toBe(true);

    page.removeComment('Trabajo sin novedades');
    expect(page.vmQuickComments).toEqual(['Fachada revisada sin novedades']);

    await page.saveComments();

    expect(updateQuickCommentsSpy).toHaveBeenCalledWith('holnex', ['Fachada revisada sin novedades']);
    expect(page.vmCommentsDirty).toBe(false);
    expect(notificationsSpy.success).toHaveBeenCalledWith('Comentarios rápidos guardados.');
  });
});
