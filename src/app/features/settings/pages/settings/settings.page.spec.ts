import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it } from 'vitest';

import { ALL_PERMISSIONS, provideSettingsFakes } from '../../testing/settings-fakes';
import { SettingsPage } from './settings.page';

describe('SettingsPage', () => {
  async function create(permissions: readonly string[] = ALL_PERMISSIONS) {
    const fakes = provideSettingsFakes(permissions);
    const fixture = TestBed.createComponent(SettingsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    return { ...fakes, fixture, page: fixture.componentInstance };
  }

  it('llena los formularios con lo que responde el servidor', async () => {
    const { page } = await create();
    expect(page.profileForm.firstName).toBe('Ana');
    expect(page.orgForm.name).toBe('Empresa Demo');
    expect(page.tabs().length).toBe(8);
  });

  it('abre la pestaña que pide ?tab= y la refleja en la URL al cambiar', async () => {
    const { page, fixture } = await create();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/?tab=seguridad');
    await fixture.whenStable();
    expect(page.settingsService.activeTab()).toBe('seguridad');

    await router.navigateByUrl('/?tab=profile');
    await fixture.whenStable();
    expect(page.settingsService.activeTab()).toBe('perfil');

    page.onSelectTab('preferencias');
    await fixture.whenStable();
    expect(router.url).toBe('/?tab=preferencias');

    page.onSelectTab('perfil');
    await fixture.whenStable();
    expect(router.url).toBe('/?tab=profile');
  });

  it('ignora una pestaña desconocida en la URL', async () => {
    const { page, fixture } = await create();
    page.onSelectTab('seguridad');
    await TestBed.inject(Router).navigateByUrl('/?tab=no-existe');
    await fixture.whenStable();
    expect(page.settingsService.activeTab()).toBe('seguridad');
  });

  it('sin permisos solo deja la cuenta propia', async () => {
    const { page } = await create([]);
    expect(page.tabs().map((t) => t.id)).toEqual(['perfil', 'seguridad', 'preferencias']);
  });

  it('pinta cada pestaña', async () => {
    const { page, fixture } = await create();
    const text = async (tab: string) => {
      page.onSelectTab(tab);
      await fixture.whenStable();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    expect(await text('organizacion')).toContain('2 de 10 licencias activas');
    expect(await text('apariencia')).toContain('Color principal');
    expect(await text('operacion')).toContain('Así trabajará tu equipo');
    expect(await text('roles')).toContain('luis@demo.local');
    expect(await text('seguridad')).toContain('Sesiones activas');
  });

  it('invita con correo y rol, y cierra el modal', async () => {
    const { page, api } = await create();
    page.openInviteModal();
    page.inviteForm.email = 'nuevo@demo.local';
    page.sendInvite();
    expect(api.post).toHaveBeenCalledWith(
      '/users/invitations',
      { email: 'nuevo@demo.local', roleCode: 'employee' },
      expect.anything(),
    );
    expect(page.isInviteModalOpen()).toBe(false);
  });

  it('retira a un miembro', async () => {
    const { page, api } = await create();
    page.manageMember(page.settingsService.organization().members[0]);
    page.removeMember('u2');
    expect(api.post).toHaveBeenCalledWith('/users/u2/deactivate', {}, expect.anything());
    expect(page.selectedMember()).toBeNull();
  });
});
