import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

import { provideSettingsFakes } from '@features/settings/testing/settings-fakes';
import { ProfilePage } from './profile.page';

describe('ProfilePage', () => {
  async function create() {
    const fakes = provideSettingsFakes([]);
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    await fixture.whenStable();
    return { ...fakes, fixture, page: fixture.componentInstance };
  }

  it('muestra los datos reales de la cuenta', async () => {
    const { page } = await create();
    expect(page.profileForm.firstName).toBe('Ana');
    expect(page.fullName()).toBe('Ana Ruiz');
    expect(page.tenantName()).toBe('Empresa Demo');
  });

  it('guarda los cambios en el servidor', async () => {
    const { page, api } = await create();
    page.profileForm.phone = '300';
    page.saveProfile();
    expect(api.patch).toHaveBeenCalledWith('/me', expect.objectContaining({ phone: '300' }), expect.anything());
  });

  it('vacía el formulario de contraseña solo si se cambió', async () => {
    const { page, auth } = await create();
    page.passwordForm = { current: 'actual', newPass: 'una-clave-larga', confirm: 'una-clave-larga' };
    page.updatePassword();
    expect(auth.changePassword).toHaveBeenCalled();
    expect(page.passwordForm.current).toBe('');
  });
});
