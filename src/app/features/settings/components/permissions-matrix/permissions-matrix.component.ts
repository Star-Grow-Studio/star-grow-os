import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ButtonComponent } from '@shared/components/button/button.component';
import { CheckboxComponent } from '@shared/components/checkbox/checkbox.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

import type { PermissionMatrixData, PermissionModule, RoleGrant } from '../../models/settings.model';

type Level = 'full' | 'partial' | 'none';

const MODULE_ICONS: Record<string, IconName> = {
  analytics: 'dashboard',
  projects: 'folder',
  assignments: 'clipboard',
  employees: 'users',
  evidence: 'camera',
  reports: 'chart',
  requests: 'bell',
  settings: 'settings',
  users: 'users',
};

const LEVEL_NAMES: Record<Level, string> = { full: 'Completo', partial: 'Limitado', none: 'Sin acceso' };

/** Qué puede hacer cada rol en cada módulo; al tocar una celda se eligen sus permisos. */
@Component({
  selector: 'sg-permissions-matrix',
  imports: [ButtonComponent, CheckboxComponent, FormsModule, IconComponent],
  templateUrl: './permissions-matrix.component.html',
  styleUrl: './permissions-matrix.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionsMatrixComponent {
  readonly matrix = input.required<PermissionMatrixData>();
  readonly canEdit = input(false);
  /** `permissions` nulo restaura los de fábrica. */
  readonly save = output<{ role: string; permissions: readonly string[] | null }>();

  protected readonly levels = (Object.keys(LEVEL_NAMES) as Level[]).map((id) => ({ id, name: LEVEL_NAMES[id] }));
  /** Cambios sin guardar; se descartan cuando responde el servidor. */
  private readonly drafts = linkedSignal<PermissionMatrixData, Record<string, readonly string[]>>({
    source: this.matrix,
    computation: () => ({}),
  });
  readonly editing = signal<{ module: string; role: string } | null>(null);
  readonly changed = computed(() => this.matrix().roles.filter((r) => r.code in this.drafts()));

  protected readonly rows = computed(() =>
    this.matrix().modules.map((module) => ({
      ...module,
      icon: MODULE_ICONS[module.code] ?? ('box' as IconName),
      cells: this.matrix().roles.map((role) => {
        const granted = module.permissions.filter((p) => this.has(role, p.code));
        const level: Level = !granted.length ? 'none' : granted.length === module.permissions.length ? 'full' : 'partial';
        return {
          role,
          level,
          levelName: LEVEL_NAMES[level],
          detail: level === 'partial' ? granted.map((p) => p.name).join(', ') : '',
        };
      }),
    })),
  );

  has(role: RoleGrant, code: string): boolean {
    return (this.drafts()[role.code] ?? role.permissions).includes(code);
  }

  isEditing(module: PermissionModule, role: RoleGrant): boolean {
    const open = this.editing();
    return open?.module === module.code && open.role === role.code;
  }

  toggleCell(module: PermissionModule, role: RoleGrant): void {
    if (!this.canEdit() || !role.editable) return;
    this.editing.set(this.isEditing(module, role) ? null : { module: module.code, role: role.code });
  }

  set(role: RoleGrant, code: string, granted: boolean): void {
    if (this.has(role, code) === granted) return;
    const current = this.drafts()[role.code] ?? role.permissions;
    const next = granted ? [...current, code] : current.filter((c) => c !== code);
    this.drafts.update((drafts) => ({ ...drafts, [role.code]: next }));
  }

  submit(): void {
    for (const role of this.changed()) this.save.emit({ role: role.code, permissions: this.drafts()[role.code]! });
  }

  discard(): void {
    this.drafts.set({});
    this.editing.set(null);
  }
}
