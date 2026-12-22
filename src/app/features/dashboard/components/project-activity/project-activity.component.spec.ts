import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { DashboardProjectActivity } from '../../models/dashboard.model';
import { ProjectActivityComponent } from './project-activity.component';

function render(projects: readonly DashboardProjectActivity[]): HTMLElement {
  TestBed.configureTestingModule({ imports: [ProjectActivityComponent], providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(ProjectActivityComponent);
  fixture.componentRef.setInput('projects', projects);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('ProjectActivityComponent', () => {
  it('muestra avance, fotos y vencidas de cada proyecto', () => {
    const element = render([
      { id: 'p-1', name: 'Nuvoli 53', code: 'P-001', due: 4, done: 3, overdue: 1, evidences: 6, progress: 75 },
      { id: 'p-2', name: 'Torre', code: 'P-002', due: 0, done: 0, overdue: 0, evidences: 1, progress: null },
    ]);

    expect(element.textContent).toContain('Nuvoli 53');
    expect(element.textContent).toContain('3/4');
    expect(element.textContent).toContain('6 fotos');
    expect(element.textContent).toContain('1 vencida');
    expect(element.textContent).toContain('Sin vencimientos en el periodo');
    expect(element.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('75');
  });

  it('sin movimiento muestra el estado vacío', () => {
    expect(render([]).textContent).toContain('Ningún proyecto tuvo movimiento');
  });
});
