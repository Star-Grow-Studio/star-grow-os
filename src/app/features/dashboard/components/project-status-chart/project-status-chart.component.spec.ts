import { TestBed } from '@angular/core/testing';

import { formatChartValue } from '@shared/charts';

import type { DashboardProjectStatusCounts } from '../../models/dashboard.model';
import { ProjectStatusChartComponent } from './project-status-chart.component';

/** Reparto del portafolio de la referencia: 3 cerrados y 1 en curso. */
const COUNTS: DashboardProjectStatusCounts = {
  completed: 3,
  inProgress: 1,
  notStarted: 0,
  cancelled: 0,
};

/** Monta la gráfica con los recuentos indicados. */
function render(counts: DashboardProjectStatusCounts): HTMLElement {
  TestBed.configureTestingModule({ imports: [ProjectStatusChartComponent] });

  const fixture = TestBed.createComponent(ProjectStatusChartComponent);

  fixture.componentRef.setInput('status', counts);
  fixture.detectChanges();

  return fixture.nativeElement as HTMLElement;
}

describe('ProjectStatusChartComponent', () => {
  it('expone cada estado del portafolio', () => {
    const element = render(COUNTS);
    const canvas = element.querySelector('canvas');

    expect(canvas?.getAttribute('aria-label')).toContain('Completados 3');
    expect(element.textContent).toContain('En curso');
    expect(element.textContent).toContain(formatChartValue(3, 'es'));
    expect(element.textContent).toContain('Cancelados');
  });

  it('con el portafolio vacío muestra el estado vacío', () => {
    const element = render({
      completed: 0,
      inProgress: 0,
      notStarted: 0,
      cancelled: 0,
    });

    expect(element.textContent).toContain('Todavía no hay proyectos');
    expect(element.querySelector('canvas')).toBeNull();
  });
});
