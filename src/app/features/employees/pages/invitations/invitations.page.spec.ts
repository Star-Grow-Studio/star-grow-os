import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiService } from '@core/http/api.service';
import { PermissionService } from '@core/permissions/services/permission.service';

import { invitationFunnel, invitationSteps, type TrackedInvitation } from '../../models/invitation.model';
import { InvitationsPage } from './invitations.page';

const invitation = (overrides: Partial<TrackedInvitation>): TrackedInvitation => ({
  id: 'i-1',
  email: 'ana@acme.co',
  status: 'sent',
  groupNames: 'Colaboradores',
  invitedBy: 'Admin Demo',
  acceptedBy: null,
  createdAt: '2026-12-20T10:00:00Z',
  lastSentAt: '2026-12-20T10:00:00Z',
  expiresAt: '2026-12-27T10:00:00Z',
  openedAt: null,
  visitedAt: null,
  acceptedAt: null,
  revokedAt: null,
  sends: 1,
  projects: [{ id: 'p-1', name: 'Torre Norte', position: 'Topógrafo' }],
  ...overrides,
});
const accepted = invitation({
  id: 'i-2',
  email: 'luis@acme.co',
  status: 'accepted',
  acceptedAt: '2026-12-21T10:00:00Z',
  projects: [],
});

describe('seguimiento de invitaciones', () => {
  it('quien aceptó pasó por todos los pasos aunque no se detectara la apertura', () => {
    const steps = invitationSteps(accepted);
    expect(steps.every((s) => s.done)).toBe(true);
    expect(steps.find((s) => s.id === 'opened')?.at).toBeNull();
  });

  it('el recorrido se mide sobre las enviadas', () => {
    const failed = invitation({ id: 'i-3', status: 'failed', sends: 0 });
    expect(invitationFunnel([invitation({}), accepted, failed]).map((s) => [s.count, s.percent])).toEqual([
      [2, 100],
      [1, 50],
      [1, 50],
      [1, 50],
    ]);
    expect(invitationFunnel([])[0]).toMatchObject({ count: 0, percent: 0 });
  });
});

describe('InvitationsPage', () => {
  let fixture: ComponentFixture<InvitationsPage>;
  let root: HTMLElement;
  const api = { get: vi.fn(), post: vi.fn(), delete: vi.fn() };

  const button = (text: string) => [...root.querySelectorAll('button')].filter((b) => b.textContent?.includes(text));
  const create = async () => {
    fixture = TestBed.createComponent(InvitationsPage);
    root = fixture.nativeElement;
    await fixture.whenStable();
  };

  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockReturnValue(of({ items: [invitation({}), accepted], total: 2, emailAvailable: true }));
    api.post.mockReturnValue(of({ emailSent: true }));
    api.delete.mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        { provide: PermissionService, useValue: { hasBackendPermission: () => true } },
      ],
    });
  });

  it('muestra cada invitación con su proyecto y busca por él', async () => {
    await create();
    expect(root.querySelectorAll('.invitation')).toHaveLength(2);

    const field = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    field.value = 'torre';
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(root.querySelectorAll('.invitation')).toHaveLength(1);
    expect(root.querySelector('.invitation')?.textContent).toContain('Topógrafo');
  });

  it('solo reenvía o anula las pendientes, y anular pide confirmación', async () => {
    await create();
    expect(button('Reenviar')).toHaveLength(1);
    button('Reenviar')[0].click();
    expect(api.post).toHaveBeenCalledWith('/users/invitations/i-1/resend', {}, expect.anything());

    await fixture.whenStable();
    button('Anular')[0].click();
    await fixture.whenStable();
    expect(api.delete).not.toHaveBeenCalled();
    button('Anular invitación')[0].click();
    expect(api.delete).toHaveBeenCalledWith('/users/invitations/i-1', expect.anything());
  });

  it('si ya entró al enlace, confirma antes de cambiárselo', async () => {
    api.get.mockReturnValue(of({ items: [invitation({ status: 'visited', visitedAt: '2026-12-21T10:00:00Z' })], total: 1, emailAvailable: true }));
    await create();
    button('Reenviar')[0].click();
    await fixture.whenStable();
    expect(api.post).not.toHaveBeenCalled();
    button('Reenviar invitación')[0].click();
    expect(api.post).toHaveBeenCalled();
  });

  it('a una anulada se la invita de nuevo, salvo que ya tenga otra posterior', async () => {
    const revoked = invitation({ status: 'revoked', revokedAt: '2026-12-21T10:00:00Z' });
    api.get.mockReturnValue(of({ items: [revoked, { ...revoked, id: 'i-0' }], total: 2 }));
    await create();
    expect(button('Invitar de nuevo')).toHaveLength(1);
    button('Invitar de nuevo')[0].click();
    expect(api.post).toHaveBeenCalledWith('/users/invitations/i-1/again', {}, expect.anything());
  });

  it('sin correo ofrece copiar el enlace en vez de reenviar, y confirma antes de cambiar uno', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const waiting = invitation({ status: 'failed', sends: 0, canCopyLink: true });
    const linked = { ...waiting, id: 'i-9', status: 'link' as const, linkAt: '2026-12-21T10:00:00Z' };
    api.get.mockReturnValue(of({ items: [waiting, linked], total: 2, emailAvailable: false }));
    api.post.mockReturnValue(of({ path: '/accept-invitation#token=abc' }));
    await create();
    expect(root.textContent).toContain('El correo todavía no está configurado');
    expect(button('Reenviar')).toHaveLength(0);

    button('Copiar enlace')[0].click();
    await fixture.whenStable();
    const link = `${location.origin}/accept-invitation#token=abc`;
    expect(writeText).toHaveBeenCalledWith(link);
    expect(root.querySelector<HTMLInputElement>('.invitation__link input')?.value).toBe(link);
    button('Copiar enlace')[0].click();
    expect(api.post).toHaveBeenCalledTimes(1);

    button('Copiar enlace')[1].click();
    await fixture.whenStable();
    expect(api.post).toHaveBeenCalledTimes(1);
    button('Crear y copiar enlace')[0].click();
    expect(api.post).toHaveBeenLastCalledWith('/users/invitations/i-9/link', {}, expect.anything());
  });

  it('si falla la carga ofrece reintentar', async () => {
    api.get.mockReturnValue(throwError(() => ({ userMessage: 'x' })));
    await create();
    expect(button('Reintentar')).toHaveLength(1);
  });
});
