import { TestBed } from '@angular/core/testing';

import { makeProject } from '../../services/testing/projects-testing';
import { ProjectEditDrawerComponent, type ProjectEditPayload } from './project-edit-drawer.component';

describe('ProjectEditDrawerComponent: avance', () => {
  async function open(project: Parameters<typeof makeProject>[0]) {
    const fixture = TestBed.createComponent(ProjectEditDrawerComponent);
    fixture.componentRef.setInput('project', makeProject(project));
    fixture.componentRef.setInput('isOpen', true);
    const saved: ProjectEditPayload[] = [];
    fixture.componentInstance.saveChanges.subscribe((payload) => saved.push(payload));
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const press = async (label: string) => {
      [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(label))!.click();
      await fixture.whenStable();
    };
    return { root, press, saved };
  }

  it('en automático explica de dónde sale y no envía un número', async () => {
    const { root, press, saved } = await open({ progress: 25, progressAuto: 25, workDone: 1, workTotal: 4 });
    expect(root.textContent?.replace(/\s+/g, ' ')).toContain('1 de 4 trabajos completados');
    expect(root.querySelector('sg-number-field')).toBeNull();
    await press('Guardar');
    expect(saved[0]).toMatchObject({ progressManual: false });
    expect(saved[0]).not.toHaveProperty('progress');
  });

  it('se puede fijar a mano y volver al automático', async () => {
    const manual = await open({ progress: 25, progressAuto: 25 });
    await manual.press('Escribirlo a mano');
    await manual.press('Guardar');
    expect(manual.saved[0]).toMatchObject({ progressManual: true, progress: 25 });

    const back = await open({ progress: 80, progressManual: true, progressAuto: 25 });
    expect(back.root.textContent).toContain('Con el trabajo hecho sería 25%');
    await back.press('Automático');
    await back.press('Guardar');
    expect(back.saved[0]).toMatchObject({ progressManual: false });
  });
});
