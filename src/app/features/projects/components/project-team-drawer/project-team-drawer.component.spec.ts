import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PermissionService } from '@core/permissions/services/permission.service';
import { UnsavedChangesService } from '@shared/utils/unsaved-changes';

import type { ProjectItem } from '../../models/project.model';
import { ProjectTeamDirectoryService } from '../../services/project-team-directory.service';
import { ProjectWorkApi } from '../../services/project-work-api';
import { ProjectWorkService } from '../../services/project-work.service';
import { FakeWorkApi, makeProject } from '../../services/testing/projects-testing';
import { ProjectTeamDrawerComponent } from './project-team-drawer.component';

describe('ProjectTeamDrawerComponent', () => {
  let fixture: ComponentFixture<ProjectTeamDrawerComponent>;
  let root: HTMLElement;
  let api: FakeWorkApi;
  const saved = vi.fn();
  const closed = vi.fn();

  const button = (text: string) =>
    [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(text)) as HTMLButtonElement;
  const press = async (text: string) => {
    button(text).click();
    await settle();
  };
  const settle = async () => {
    const work = TestBed.inject(ProjectWorkService).workOf('p-1');
    if (work) fixture.componentRef.setInput('project', { ...project, ...work });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const type = async (selector: string, value: string) => {
    const field = root.querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  };
  const project: ProjectItem = makeProject({ id: 'p-1', team: [] });

  beforeEach(async () => {
    vi.clearAllMocks();
    api = new FakeWorkApi();
    api.roleList = [
      { id: 'r-1', name: 'Colaborador de campo', active: true, people: 0 },
      { id: 'r-2', name: 'Residente', active: false, people: 0 },
    ];
    TestBed.configureTestingModule({
      providers: [
        { provide: ProjectWorkApi, useValue: api },
        { provide: PermissionService, useValue: { hasBackendPermission: () => true } },
        { provide: ProjectTeamDirectoryService, useValue: { list: () => of([{ id: 'u-1', name: 'Ana Ruiz', role: 'Colaborador' }]) } },
      ],
    });
    fixture = TestBed.createComponent(ProjectTeamDrawerComponent);
    fixture.componentRef.setInput('project', project);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentInstance.teamSaved.subscribe(saved);
    fixture.componentInstance.closeDrawer.subscribe(closed);
    root = fixture.nativeElement;
    await settle();
  });

  it('la persona invitada queda pendiente y no se guarda como integrante', async () => {
    await press('Invitar usuario nuevo');
    await type('input[type="email"]', 'nueva@acme.co');
    await press('Enviar invitación');

    expect(api.work.invitations[0]).toMatchObject({ email: 'nueva@acme.co', role: 'Colaborador de campo' });
    expect(root.querySelector('.roster-card--invited')?.textContent).toContain('Pendiente de aceptar');

    await press('Guardar equipo');
    expect(saved).toHaveBeenCalledWith([]);
  });

  it('invitar abre un panel encima; Escape cierra solo ese panel', async () => {
    await press('Invitar usuario nuevo');
    expect(root.querySelector('.modal-backdrop--panel')).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    expect(root.querySelector('.modal-backdrop--panel')).toBeNull();
    expect(closed).not.toHaveBeenCalled();
  });

  it('asigna a quien ya tiene cuenta y avisa antes de cerrar sin guardar', async () => {
    root.querySelector<HTMLElement>('[role="checkbox"]')!.click();
    await settle();
    await press('Cancelar');
    expect(closed).not.toHaveBeenCalled();

    const changes = TestBed.inject(UnsavedChangesService);
    expect(changes.asking()).toBe(true);
    changes.answer(false);
    await press('Guardar equipo');
    expect(saved).toHaveBeenCalledWith([expect.objectContaining({ userId: 'u-1', role: 'Colaborador de campo' })]);
  });
});
