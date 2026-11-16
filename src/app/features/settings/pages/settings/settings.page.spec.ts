import '@angular/compiler';
import { describe, it, expect, beforeEach } from 'vitest';
import { SettingsPage } from './settings.page';
import { SettingsService } from '../../services/settings.service';
import { DEFAULT_ORGANIZATION_LOGO } from '../../models/settings.model';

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

class MockTenantService {
  tenantName = '';
  logoUrl = '';

  updateTenantIdentity(name: string, logoUrl?: string): void {
    this.tenantName = name;
    if (logoUrl !== undefined) {
      this.logoUrl = logoUrl;
    }
  }

  updateTenantName(name: string): void {
    this.tenantName = name;
  }

  updateBrandingLogo(logoUrl: string): void {
    this.logoUrl = logoUrl;
  }
}

describe('SettingsPage', () => {
  let service: SettingsService;
  let tenant: MockTenantService;
  let page: SettingsPage;

  beforeEach(() => {
    tenant = new MockTenantService();
    service = new SettingsService(
      new MockStorageService() as any,
      new MockNotificationService() as any,
      tenant as any,
    );
    page = new SettingsPage(service, tenant as any);
  });

  it('debe inicializarse con 5 pestañas y valores iniciales de formulario', () => {
    expect(page.tabs.length).toBe(5);
    expect(page.settingsService.activeTab()).toBe('perfil');
    expect(page.profileForm.firstName).toBe('Carlos');
    expect(page.orgForm.name).toContain('Opera');
    expect(page.preferencesForm.locale).toBe('es-CO');
  });

  it('debe permitir cambiar de pestaña', () => {
    page.onSelectTab('seguridad');
    expect(page.settingsService.activeTab()).toBe('seguridad');

    page.onSelectTab('preferencias');
    expect(page.settingsService.activeTab()).toBe('preferencias');

    page.onSelectTab('organizacion');
    expect(page.settingsService.activeTab()).toBe('organizacion');

    page.onSelectTab('roles');
    expect(page.settingsService.activeTab()).toBe('roles');
  });

  it('debe guardar cambios del perfil y reflejarlos en el servicio', () => {
    page.profileForm.firstName = 'Andrés';
    page.profileForm.lastName = 'Gutiérrez';
    page.profileForm.roleTitle = 'Director de Proyectos';
    page.saveProfile();

    expect(page.settingsService.profile().firstName).toBe('Andrés');
    expect(page.settingsService.profile().roleTitle).toBe('Director de Proyectos');
  });

  it('debe cancelar cambios del perfil restaurando valores previos', () => {
    page.profileForm.firstName = 'NombreModificado';
    page.cancelProfile();
    expect(page.profileForm.firstName).toBe('Carlos');
  });

  it('debe inicializar el formulario de contraseñas vacío', () => {
    expect(page.passwordForm.current).toBe('');
    expect(page.passwordForm.newPass).toBe('');
    expect(page.passwordForm.confirm).toBe('');
  });

  it('debe actualizar contraseña con validación exitosa', () => {
    page.passwordForm.current = 'actual123';
    page.passwordForm.newPass = 'nuevaClaveSegura123!';
    page.passwordForm.confirm = 'nuevaClaveSegura123!';
    page.updatePassword();

    expect(page.passwordForm.current).toBe('');
    expect(page.passwordForm.newPass).toBe('');
  });

  it('debe alternar 2FA y cerrar sesiones remotas', () => {
    const initial2FA = page.settingsService.security().twoFactorEnabled;
    page.toggle2FA();
    expect(page.settingsService.security().twoFactorEnabled).toBe(!initial2FA);

    const remote = page.settingsService.security().activeSessions.find((s) => !s.isCurrent);
    if (remote) {
      page.terminateSession(remote.id);
      expect(page.settingsService.security().activeSessions.some((s) => s.id === remote.id)).toBe(false);
    }
  });

  it('debe alternar canales de notificación y guardar preferencias', () => {
    const channel = page.settingsService.notificationChannels()[0];
    const initialEmail = channel.email;
    page.toggleChannel(channel.id, 'email');
    expect(page.settingsService.notificationChannels()[0].email).toBe(!initialEmail);

    page.saveAllPreferences();
  });

  it('debe guardar datos de la organización y actualizar el nombre en el sidebar', () => {
    page.orgForm.name = 'Constructora Ópera Internacional S.A.S.';
    page.saveOrganization();
    expect(page.settingsService.organization().name).toBe('Constructora Ópera Internacional S.A.S.');
    expect(tenant.tenantName).toBe('Constructora Ópera Internacional S.A.S.');
  });

  it('debe cargar el logotipo por defecto y actualizar sidebar y razón social', () => {
    page.orgForm.name = 'Constructora Opera S.A.S.';
    page.loadDefaultLogo();

    expect(page.settingsService.organization().logoUrl).toBe(DEFAULT_ORGANIZATION_LOGO);
    expect(tenant.logoUrl).toBe(DEFAULT_ORGANIZATION_LOGO);
    expect(tenant.tenantName).toBe('Constructora Opera S.A.S.');
  });

  it('debe permitir cambiar el rol de un colaborador del tenant', () => {
    const member = page.settingsService.organization().members[0];
    const initialRole = member.role;
    const newRole = initialRole === 'Administrador general' ? 'Coordinador de Proyectos' : 'Administrador general';

    page.onMemberRoleChange(member.id, newRole);

    const updated = page.settingsService.organization().members.find((m) => m.id === member.id);
    expect(updated?.role).toBe(newRole);
  });

  it('debe gestionar modal de invitación y agregar miembro', () => {
    expect(page.isInviteModalOpen()).toBe(false);
    page.openInviteModal();
    expect(page.isInviteModalOpen()).toBe(true);

    page.inviteForm.name = 'Mateo Gómez';
    page.inviteForm.email = 'mateo@opera.co';
    page.inviteForm.role = 'Colaborador técnico';
    page.sendInvite();

    expect(page.isInviteModalOpen()).toBe(false);
    expect(page.settingsService.organization().members.some((m) => m.email === 'mateo@opera.co')).toBe(true);
  });

  it('debe gestionar modal de miembro, cambiar su rol y retirarlo', () => {
    const member = page.settingsService.organization().members[0];
    page.manageMember(member);
    expect(page.selectedMember()?.id).toBe(member.id);

    page.updateSelectedMemberRole('Coordinador de Proyectos');
    expect(page.selectedMember()?.role).toBe('Coordinador de Proyectos');

    page.removeMember(member.id);
    expect(page.selectedMember()).toBeNull();
    expect(page.settingsService.organization().members.some((m) => m.id === member.id)).toBe(false);
  });
});
