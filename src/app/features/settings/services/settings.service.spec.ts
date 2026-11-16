import '@angular/compiler';
import { describe, it, expect, beforeEach } from 'vitest';
import { SettingsService } from './settings.service';
import { DEFAULT_ORGANIZATION_LOGO } from '../models/settings.model';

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
    return 'notif-1';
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

describe('SettingsService', () => {
  let service: SettingsService;
  let notif: MockNotificationService;
  let tenant: MockTenantService;

  beforeEach(() => {
    notif = new MockNotificationService();
    tenant = new MockTenantService();
    service = new SettingsService(
      new MockStorageService() as any,
      notif as any,
      tenant as any,
    );
  });

  it('debe iniciar con la pestaña de perfil activa y datos predeterminados', () => {
    expect(service.activeTab()).toBe('perfil');
    expect(service.profile().firstName).toBe('Carlos');
    expect(service.organization().name).toContain('Opera');
    expect(service.roles().length).toBe(3);
    expect(service.permissionsMatrix().length).toBe(7);
  });

  it('debe cambiar de pestaña', () => {
    service.setActiveTab('seguridad');
    expect(service.activeTab()).toBe('seguridad');
    service.setActiveTab('roles');
    expect(service.activeTab()).toBe('roles');
  });

  it('debe actualizar los datos de perfil correctamente', () => {
    service.updateProfile({ firstName: 'Juan Carlos', specialty: 'Acabados de lujo' });
    expect(service.profile().firstName).toBe('Juan Carlos');
    expect(service.profile().specialty).toBe('Acabados de lujo');
    expect(notif.pushes.length).toBeGreaterThan(0);
  });

  it('debe validar y actualizar contraseña', () => {
    // Vacía
    const emptyResult = service.updatePassword('', '', '');
    expect(emptyResult.success).toBe(false);

    // Menor a 8 caracteres
    const shortResult = service.updatePassword('actual123', 'short', 'short');
    expect(shortResult.success).toBe(false);

    // No coinciden
    const mismatch = service.updatePassword('actual123', 'nueva12345', 'otra12345');
    expect(mismatch.success).toBe(false);

    // Válida
    const valid = service.updatePassword('actual123', 'nuevaClave123!', 'nuevaClave123!');
    expect(valid.success).toBe(true);
  });

  it('debe alternar la autenticación de 2 factores', () => {
    const initial2FA = service.security().twoFactorEnabled;
    service.toggle2FA();
    expect(service.security().twoFactorEnabled).toBe(!initial2FA);
  });

  it('debe cerrar sesiones de dispositivos remotos pero no la actual', () => {
    const currentSessions = service.security().activeSessions;
    const remote = currentSessions.find((s) => !s.isCurrent);
    expect(remote).toBeDefined();

    if (remote) {
      service.terminateSession(remote.id);
      expect(service.security().activeSessions.some((s) => s.id === remote.id)).toBe(false);
    }

    service.terminateOtherSessions();
    expect(service.security().activeSessions.length).toBe(1);
    expect(service.security().activeSessions[0].isCurrent).toBe(true);
  });

  it('debe alternar canales de notificación y guardar', () => {
    const firstChannel = service.notificationChannels()[0];
    const initialEmail = firstChannel.email;
    service.toggleNotificationChannel(firstChannel.id, 'email');
    expect(service.notificationChannels()[0].email).toBe(!initialEmail);

    service.saveAllPreferences();
    expect(notif.pushes.length).toBeGreaterThan(0);
  });

  it('debe gestionar miembros de la organización', () => {
    const initialCount = service.organization().members.length;
    service.inviteMember('Pedro Perez', 'pedro@opera.co', 'Colaborador técnico');
    expect(service.organization().members.length).toBe(initialCount + 1);

    const added = service.organization().members.find((m) => m.email === 'pedro@opera.co');
    expect(added).toBeDefined();

    service.removeMember(added!.id);
    expect(service.organization().members.length).toBe(initialCount);
  });

  it('debe reasignar el rol a un colaborador del tenant y sincronizar el conteo de roles', () => {
    const target = service.organization().members.find((m) => m.role === 'Colaborador técnico');
    expect(target).toBeDefined();

    const initialAdminCard = service.roles().find((r) => r.id === 'admin')!;
    const initialCollabCard = service.roles().find((r) => r.id === 'collaborator')!;
    const prevAdminCount = initialAdminCard.memberCount;
    const prevCollabCount = initialCollabCard.memberCount;

    // Cambiar a Administrador general
    const success = service.updateMemberRole(target!.id, 'Administrador general');
    expect(success).toBe(true);

    const updatedMember = service.organization().members.find((m) => m.id === target!.id);
    expect(updatedMember?.role).toBe('Administrador general');

    const newAdminCard = service.roles().find((r) => r.id === 'admin')!;
    const newCollabCard = service.roles().find((r) => r.id === 'collaborator')!;
    expect(newAdminCard.memberCount).toBe(prevAdminCount + 1);
    expect(newCollabCard.memberCount).toBe(prevCollabCount - 1);
    expect(notif.pushes.length).toBeGreaterThan(0);
  });

  it('debe cargar el logotipo por defecto y sincronizar identidad con TenantService', () => {
    service.loadDefaultLogo();
    expect(service.organization().logoUrl).toBe(DEFAULT_ORGANIZATION_LOGO);
    expect(tenant.logoUrl).toBe(DEFAULT_ORGANIZATION_LOGO);
    expect(tenant.tenantName).toBe(service.organization().name);
  });
});
