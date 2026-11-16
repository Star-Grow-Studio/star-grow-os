import { TestBed, type ComponentFixture } from '@angular/core/testing';

import { REVEAL_VISIBLE_CLASS } from '@shared/directives/reveal.directive';
import { formatChartValue } from '@shared/charts';

import type { DashboardProductivity } from '../../models/dashboard.model';
import { ProductivityChartComponent } from './productivity-chart.component';

/** Serie de una semana de trabajo, con la caída del final. */
const PRODUCTIVITY: DashboardProductivity = {
  points: [
    { label: 'Lun', value: 12000 },
    { label: 'Mar', value: 8900 },
    { label: 'Mié', value: 7500 },
    { label: 'Jue', value: 6200 },
    { label: 'Vie', value: 4850 },
    { label: 'Sáb', value: 980 },
  ],
};

/** Monta la gráfica con los datos indicados. */
function render(productivity: DashboardProductivity): ComponentFixture<ProductivityChartComponent> {
  TestBed.configureTestingModule({ imports: [ProductivityChartComponent] });

  const fixture = TestBed.createComponent(ProductivityChartComponent);

  fixture.componentRef.setInput('productivity', productivity);
  fixture.detectChanges();

  return fixture;
}

describe('ProductivityChartComponent', () => {
  it('entrega la serie real a la gráfica estándar', () => {
    const element = render(PRODUCTIVITY).nativeElement as HTMLElement;
    const canvas = element.querySelector('canvas');

    expect(canvas?.getAttribute('aria-label')).toContain('Lun 12000');
    expect(element.textContent).toContain(formatChartValue(12000, 'es'));
    expect(element.textContent).toContain('Sáb');
  });

  it('sin serie muestra el estado vacío en lugar de una gráfica rota', () => {
    const element = render({ points: [] }).nativeElement as HTMLElement;

    expect(element.textContent).toContain('Todavía no hay');
    expect(element.querySelector('canvas')).toBeNull();
  });

  it('marca la tarjeta como visible sin IntersectionObserver (respaldo de la directiva)', () => {
    const { nativeElement } = render(PRODUCTIVITY);

    expect(nativeElement.classList.contains(REVEAL_VISIBLE_CLASS)).toBe(true);
  });
});
