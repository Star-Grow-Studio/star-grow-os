import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

import type { RoleModulePermission } from '../../models/settings.model';

type Level = 'full' | 'partial' | 'none';

const MODULE_ICONS: Record<string, IconName> = {
  dashboard: 'dashboard',
  projects: 'folder',
  assignments: 'clipboard',
  evidence: 'camera',
  reports: 'chart',
  requests: 'bell',
  settings: 'settings',
};

const LEVEL_NAMES: Record<Level, string> = { full: 'Completo', partial: 'Limitado', none: 'Sin acceso' };

/** Qué puede hacer cada rol en cada módulo; el nivel se lee por la forma, no solo por el color. */
@Component({
  selector: 'sg-permissions-matrix',
  imports: [IconComponent],
  templateUrl: './permissions-matrix.component.html',
  styleUrl: './permissions-matrix.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionsMatrixComponent {
  readonly modules = input.required<readonly RoleModulePermission[]>();

  protected readonly levels = (Object.keys(LEVEL_NAMES) as Level[]).map((id) => ({ id, name: LEVEL_NAMES[id] }));
  protected readonly roles = ['Administrador', 'Líder de equipo', 'Colaborador'];

  protected readonly rows = computed(() =>
    this.modules().map((m) => {
      const access = (role: string, level: Level, detail: string) => ({
        role,
        level,
        levelName: LEVEL_NAMES[level],
        detail: level === 'none' ? '' : detail,
      });
      return {
        id: m.moduleId,
        name: m.moduleName,
        description: m.actionsDescription,
        icon: MODULE_ICONS[m.moduleId] ?? 'box',
        cells: [
          access(this.roles[0], m.adminGranted ? 'full' : 'none', m.adminAccess),
          access(this.roles[1], m.coordinatorGranted ? 'partial' : 'none', m.coordinatorAccess),
          access(this.roles[2], m.collaboratorGranted ? 'partial' : 'none', m.collaboratorAccess),
        ],
      };
    }),
  );
}
