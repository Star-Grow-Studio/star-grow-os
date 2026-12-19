import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { ALL_PERMISSIONS, provideSettingsFakes, RULES } from '../testing/settings-fakes';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  function create(permissions: readonly string[] = ALL_PERMISSIONS) {
    const fakes = provideSettingsFakes(permissions);
    return { ...fakes, service: TestBed.inject(SettingsService) };
  }

  it('traduce los miembros y cuenta cuántos hay por rol', async () => {
    const { service } = create();
    await firstValueFrom(service.loadMembers());
    expect(service.organization().members[0]).toMatchObject({ name: 'Luis Paz', roleCode: 'employee' });
    expect(service.organization().pendingInvitations).toBe(1);
    expect(service.roles().map((r) => [r.id, r.memberCount])).toEqual([
      ['employee', 1],
      ['team_lead', 0],
    ]);
  });

  it('no pide lo que el rol no puede ver', async () => {
    const { service, api } = create([]);
    await firstValueFrom(service.loadOrganization());
    await firstValueFrom(service.loadRules());
    await firstValueFrom(service.loadMembers());
    expect(api.get).not.toHaveBeenCalled();
  });

  it('guarda el perfil sin reenviar la foto y refresca la sesión', async () => {
    const { service, api, auth } = create();
    await firstValueFrom(service.loadProfile());
    await firstValueFrom(service.updateProfile({ firstName: 'Ana María' }));
    const body = api.patch.mock.calls[0][1];
    expect(body).toMatchObject({ firstName: 'Ana María', jobTitle: 'Residente' });
    expect(body).not.toHaveProperty('avatarUrl');
    expect(auth.loadSessionContext).toHaveBeenCalled();
  });

  it('lleva el nombre y el logotipo guardados al menú', async () => {
    const { service, tenant } = create();
    await firstValueFrom(service.updateOrganization({ name: 'Nueva', logoUrl: 'data:image/png;base64,A' }));
    expect(tenant.updateTenantIdentity).toHaveBeenCalledWith('Nueva', 'data:image/png;base64,A');
  });

  it('guarda las reglas de operación', async () => {
    const { service, api } = create();
    await firstValueFrom(service.updateRules({ ...RULES, minEvidences: 3 }));
    expect(api.put).toHaveBeenCalledWith('/settings/operations', { ...RULES, minEvidences: 3 }, expect.anything());
    expect(service.rules()?.minEvidences).toBe(3);
  });

  it('rechaza una contraseña corta sin llamar al servidor', async () => {
    const { service, auth } = create();
    expect(await firstValueFrom(service.updatePassword('actual', 'corta', 'corta'))).toBe(false);
    expect(auth.changePassword).not.toHaveBeenCalled();
    expect(await firstValueFrom(service.updatePassword('actual', 'una-clave-larga', 'una-clave-larga'))).toBe(true);
  });

  it('revoca cada invitación pendiente', async () => {
    const { service, api } = create();
    await firstValueFrom(service.loadMembers());
    await firstValueFrom(service.revokePendingInvitations());
    expect(api.delete).toHaveBeenCalledWith('/users/invitations/inv-1', expect.anything());
  });
});
