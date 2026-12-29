import { describe, expect, it } from 'vitest';

import { toggleModule, togglePermission, type GroupModule } from './group.model';

const module = (locked: readonly string[] = []): GroupModule => ({
  code: 'projects',
  name: 'Proyectos',
  description: '',
  inPlan: true,
  permissions: ['projects:read', 'projects:create', 'projects:update'].map((code) => ({
    code,
    name: code,
    grantable: !locked.includes(code),
  })),
});

describe('permisos de un grupo', () => {
  it('hacer algo en una pantalla exige verla', () => {
    expect(togglePermission(module(), ['reports:read'], 'projects:create')).toEqual([
      'reports:read',
      'projects:read',
      'projects:create',
    ]);
  });

  it('dejar de ver una pantalla quita sus acciones, y solo las suyas', () => {
    const selected = ['reports:read', 'projects:read', 'projects:create'];
    expect(togglePermission(module(), selected, 'projects:read')).toEqual(['reports:read']);
    expect(togglePermission(module(), selected, 'projects:create')).toEqual(['reports:read', 'projects:read']);
  });

  it('no mueve lo que quien configura no puede conceder', () => {
    const locked = module(['projects:update']);
    expect(togglePermission(locked, [], 'projects:update')).toEqual([]);
    expect(togglePermission(locked, ['projects:read', 'projects:update'], 'projects:read')).toEqual([
      'projects:update',
    ]);
    expect(toggleModule(locked, [])).toEqual(['projects:read', 'projects:create']);
  });

  it('marca y desmarca la pantalla completa', () => {
    const all = toggleModule(module(), ['reports:read', 'projects:read']);
    expect(all).toHaveLength(4);
    expect(toggleModule(module(), all)).toEqual(['reports:read']);
  });
});
