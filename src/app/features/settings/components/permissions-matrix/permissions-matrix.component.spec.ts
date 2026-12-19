import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { PermissionsMatrixComponent } from './permissions-matrix.component';

const MATRIX = {
  modules: [{ code: 'reports', name: 'Informes', description: '', permissions: [{ code: 'reports:read', name: 'Ver' }] }],
  roles: [
    { code: 'tenant_admin', name: 'Administrador', editable: false, custom: false, permissions: ['reports:read'] },
    { code: 'employee', name: 'Colaborador', editable: true, custom: false, permissions: [] },
  ],
};

describe('PermissionsMatrixComponent', () => {
  it('deja editar los roles, no al administrador, y emite lo cambiado', async () => {
    const fixture = TestBed.createComponent(PermissionsMatrixComponent);
    fixture.componentRef.setInput('matrix', MATRIX);
    fixture.componentRef.setInput('canEdit', true);
    await fixture.whenStable();
    const component = fixture.componentInstance;
    const save = vi.fn();
    component.save.subscribe(save);

    component.toggleCell(MATRIX.modules[0]!, MATRIX.roles[0]!);
    expect(component.editing()).toBeNull();

    component.set(MATRIX.roles[1]!, 'reports:read', true);
    component.submit();
    expect(save).toHaveBeenCalledWith({ role: 'employee', permissions: ['reports:read'] });
  });
});
