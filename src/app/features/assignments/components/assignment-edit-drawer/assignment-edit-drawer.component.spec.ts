import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import {
  AssignmentsApiService,
  type Assignment,
  type Assignee,
} from '../../services/assignments-api.service';
import { AssignmentEditDrawerComponent } from './assignment-edit-drawer.component';

const ASSIGNMENT = {
  id: 'a-1',
  code: 'A-101',
  title: 'Revisar torre',
  description: 'Inspección de fachada',
  priority: 'Media',
  status: 'pending',
  overdue: false,
  hasNonCompliance: false,
  reopenedAt: null,
  progress: 0,
  startDate: '2026-12-20',
  dueDate: '2026-12-30',
  estimatedMinutes: 90,
  projectId: 'p-1',
  projectName: 'Conjunto Nuvolí',
  projectCode: 'P-1042',
  createdAt: '2026-12-18T10:00:00Z',
  createdByName: 'Admin Demo',
  startedAt: null,
  completedAt: null,
  areaId: null,
  areaName: 'Torre A',
  subareaId: null,
  subareaName: null,
  assigneeId: 'u-1',
  assigneeName: 'Ana Pérez',
  evidencesCount: 0,
  latitude: null,
  longitude: null,
  radiusMeters: 50,
  tasks: [],
} as unknown as Assignment;

const ASSIGNEES: readonly Assignee[] = [
  { userId: 'u-1', name: 'Ana Pérez', email: 'ana@demo.local' },
  { userId: 'u-2', name: 'Luis Rojas', email: 'luis@demo.local' },
];

describe('AssignmentEditDrawerComponent', () => {
  const render = async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: AssignmentsApiService, useValue: { assignees: () => of(ASSIGNEES) } }],
    });
    const fixture = TestBed.createComponent(AssignmentEditDrawerComponent);
    fixture.componentRef.setInput('assignment', ASSIGNMENT);
    fixture.componentRef.setInput('isOpen', true);
    // La primera CD ejecuta el efecto de relleno; `ngModel` escribe en el DOM en un
    // microtask, así que se espera la estabilidad y se vuelve a pintar.
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const saveButton = () =>
      Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find((button) =>
        button.textContent?.includes('Guardar cambios'),
      )!;
    return { fixture, root, saveButton };
  };

  it('rellena el formulario con los datos de la asignación al abrir', async () => {
    const { fixture, root } = await render();

    expect(root.querySelector<HTMLInputElement>('#edit-assignment-title')!.value).toBe(
      'Revisar torre',
    );
    expect(fixture.componentInstance.assigneeId()).toBe('u-1');
    expect(fixture.componentInstance.dueDate()).toBe('2026-12-30');
    expect(fixture.componentInstance.estimatedMinutes()).toBe(90);
    expect(fixture.componentInstance.assignees()).toHaveLength(2);
  });

  it('no guarda sin título y muestra el motivo', async () => {
    const { fixture, root, saveButton } = await render();
    let emitted = false;
    fixture.componentInstance.saveChanges.subscribe(() => (emitted = true));

    fixture.componentInstance.title.set('');
    saveButton().click();
    fixture.detectChanges();

    expect(emitted).toBe(false);
    expect(root.querySelector('.edit-form-group__error')?.textContent).toContain(
      'El título debe tener al menos 2 caracteres',
    );
  });

  it('emite el payload al guardar, con el colaborador elegido (reasignación)', async () => {
    const { fixture, saveButton } = await render();
    let payload: { assigneeId: string; title: string; dueDate: string } | null = null;
    fixture.componentInstance.saveChanges.subscribe((value) => (payload = value));

    fixture.componentInstance.assigneeId.set('u-2');
    saveButton().click();

    expect(payload).not.toBeNull();
    expect(payload!.assigneeId).toBe('u-2');
    expect(payload!.title).toBe('Revisar torre');
    expect(payload!.dueDate).toBe('2026-12-30');
  });
});
