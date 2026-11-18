import '@angular/compiler';
import { beforeEach, describe, expect, it } from 'vitest';

import { SettingsService } from '@features/settings/services/settings.service';
import { ProfilePage } from './profile.page';

class MockStorageService {
  private data: Record<string, unknown> = {};
  read<T>(key: string): T | null {
    return (this.data[key] as T) ?? null;
  }
  write<T>(key: string, value: T): void {
    this.data[key] = value;
  }
}

class MockNotificationService {
  readonly pushes: unknown[] = [];
  push(input: unknown): string {
    this.pushes.push(input);
    return 'notif-id';
  }
}

class MockSessionService {
  private currentUser: any = {
    id: 'usr-1',
    firstName: 'Carlos',
    lastName: 'Mendoza Ramos',
    email: 'carlos@opera.co',
    roles: ['TENANT_ADMIN'],
    permissions: [],
  };

  user() {
    return this.currentUser;
  }

  patchUser(user: any) {
    this.currentUser = { ...this.currentUser, ...user };
  }
}

describe('ProfilePage', () => {
  let settingsService: SettingsService;
  let sessionService: MockSessionService;
  let notifService: MockNotificationService;
  let page: ProfilePage;

  beforeEach(() => {
    sessionService = new MockSessionService();
    notifService = new MockNotificationService();
    settingsService = new SettingsService(
      new MockStorageService() as any,
      notifService as any,
      undefined,
    );

    page = new ProfilePage(
      settingsService,
      sessionService as any,
      notifService as any,
      undefined,
    );
  });

  it('debe crearse e inicializar formulario de perfil con datos del servicio', () => {
    expect(page).toBeTruthy();
    expect(page.profileForm.firstName).toBe('Carlos');
    expect(page.profileForm.lastName).toBe('Mendoza Ramos');
    expect(page.activeTab()).toBe('general');
  });

  it('debe cambiar de pestaña de navegación', () => {
    page.onSelectTab('security');
    expect(page.activeTab()).toBe('security');
  });

  it('debe guardar cambios de perfil y sincronizar con SessionService', () => {
    page.profileForm.firstName = 'Andrés';
    page.profileForm.lastName = 'Gómez';
    page.saveProfile();

    expect(settingsService.profile().firstName).toBe('Andrés');
    expect(settingsService.profile().lastName).toBe('Gómez');
    expect(sessionService.user().firstName).toBe('Andrés');
    expect(notifService.pushes.length).toBeGreaterThan(0);
  });

  it('debe restaurar valores al cancelar edición', () => {
    page.profileForm.firstName = 'Nombre temporal';
    page.cancelProfile();
    expect(page.profileForm.firstName).toBe('Carlos');
  });

  it('debe alternar estado de 2FA', () => {
    const initialState = settingsService.security().twoFactorEnabled;
    page.toggle2FA();
    expect(settingsService.security().twoFactorEnabled).toBe(!initialState);
  });

  it('debe validar y actualizar contraseña', () => {
    page.passwordForm.current = 'pass123';
    page.passwordForm.newPass = 'nuevaPass123';
    page.passwordForm.confirm = 'nuevaPass123';

    page.updatePassword();
    expect(page.passwordForm.current).toBe('');
    expect(page.passwordForm.newPass).toBe('');
  });
});
