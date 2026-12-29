import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationService } from '@core/notifications/services/notification.service';
import { Permission } from '@core/permissions/models/permission.model';
import { PermissionService } from '@core/permissions/services/permission.service';

import { RecurrentTasksApiService, type RecurrentTaskRow } from '../../services/recurrent-tasks-api.service';
import { RecurrentTasksPage } from './recurrent-tasks.page';

const task = (id: string, changes: Partial<RecurrentTaskRow> = {}): RecurrentTaskRow => ({
  id,
  tenantId: '',
  projectId: 'p1',
  projectName: 'Obra',
  areaId: '',
  areaName: '',
  defaultEmployee: 'u1',
  defaultEmployeeName: 'Laura',
  title: `Tarea ${id}`,
  description: '',
  estimatedMinutes: 30,
  isActive: true,
  periodicity: { frequency: 'daily', label: 'Diaria', daysOfWeek: [1] },
  configured: true,
  todayAssignment: null,
  ...changes,
});

const TASKS = [
  task('1', { title: 'Revisión de bombas hidráulicas', todayAssignment: { id: 'a1', code: 'A-001' } }),
  task('2', { isActive: false }),
  task('3', { configured: false }),
];

describe('RecurrentTasksPage', () => {
  const api = {
    list: vi.fn(() => of(TASKS)),
    setActive: vi.fn(() => of(null)),
    duplicate: vi.fn(() => of(null)),
    remove: vi.fn(() => of(null)),
    generate: vi.fn(() => of({ id: 'a9' })),
  };
  const navigate = vi.fn();

  function createPage(...granted: Permission[]): RecurrentTasksPage {
    TestBed.configureTestingModule({
      providers: [
        { provide: RecurrentTasksApiService, useValue: api },
        { provide: Router, useValue: { navigate } },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn() } },
        {
          provide: PermissionService,
          useValue: {
            hasAllPermissions: (required: readonly Permission[]) => required.every((p) => granted.includes(p)),
          },
        },
      ],
    });
    return TestBed.runInInjectionContext(() => new RecurrentTasksPage());
  }

  beforeEach(() => vi.clearAllMocks());

  it('solo carga las tareas para quien puede crear asignaciones', () => {
    expect(createPage(Permission.ASSIGNMENT_VIEW).canManage()).toBe(false);
    expect(api.list).not.toHaveBeenCalled();
  });

  it('resume estados y las ejecutadas hoy, y busca sin tildes', () => {
    const page = createPage(Permission.ASSIGNMENT_MANAGE);
    expect(page.summary()).toEqual({ total: 3, active: 1, inactive: 1, pendingConfig: 1, generatedToday: 1 });
    page.searchTerm.set('hidraulicas');
    expect(page.filteredTasks().map((t) => t.id)).toEqual(['1']);
  });

  it('pausa, duplica, elimina y genera contra la API', () => {
    const page = createPage(Permission.ASSIGNMENT_MANAGE);
    page.onToggleTaskStatus(TASKS[0]);
    expect(api.setActive).toHaveBeenCalledWith('1', false);
    page.onDuplicateTask(TASKS[0]);
    expect(api.duplicate).toHaveBeenCalledWith('1');
    page.requestDelete(TASKS[1]);
    page.confirmDelete();
    expect(api.remove).toHaveBeenCalledWith('2');
    page.onGenerateExecution(TASKS[0]);
    expect(navigate).toHaveBeenCalledWith(['/app/assignments', 'a9']);
  });
});
