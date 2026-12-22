import { TestBed } from '@angular/core/testing';

import type { DashboardCompliance } from '../../models/dashboard.model';
import { ComplianceChartComponent } from './compliance-chart.component';

function render(compliance: DashboardCompliance): HTMLElement {
  TestBed.configureTestingModule({ imports: [ComplianceChartComponent] });
  const fixture = TestBed.createComponent(ComplianceChartComponent);
  fixture.componentRef.setInput('compliance', compliance);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('ComplianceChartComponent', () => {
  it('encabeza con el porcentaje a tiempo y reparte cada resultado', () => {
    const element = render({ onTime: 6, late: 1, overdue: 1, onTrack: 4, total: 12, rate: 75 });

    expect(element.querySelector('.compliance__rate')?.textContent).toContain('75%');
    expect(element.textContent).toContain('a tiempo de 8 que debían cerrarse');
    expect(element.querySelector('canvas')?.getAttribute('aria-label')).toContain('Vencidas 1');
  });

  it('sin vencimientos en el periodo muestra el estado vacío', () => {
    const element = render({ onTime: 0, late: 0, overdue: 0, onTrack: 0, total: 0, rate: null });

    expect(element.textContent).toContain('Nada vencía en este periodo');
    expect(element.querySelector('canvas')).toBeNull();
  });
});
