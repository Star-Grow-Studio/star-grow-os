import { TestBed } from '@angular/core/testing';

import { SgChartComponent } from './sg-chart.component';

describe('SgChartComponent', () => {
  function render(inputs: {
    empty?: boolean;
    loading?: boolean;
    labels?: readonly string[];
    data?: readonly number[];
  }): HTMLElement {
    TestBed.configureTestingModule({ imports: [SgChartComponent] });

    const fixture = TestBed.createComponent(SgChartComponent);

    fixture.componentRef.setInput('type', 'line');
    fixture.componentRef.setInput('labels', inputs.labels ?? ['Lun', 'Mar']);
    fixture.componentRef.setInput('datasets', [
      { label: 'Productividad', data: inputs.data ?? [10, 20], color: 'var(--color-primary)' },
    ]);
    fixture.componentRef.setInput('ariaLabel', 'Productividad por día: Lun 10, Mar 20');
    fixture.componentRef.setInput('empty', inputs.empty ?? false);
    fixture.componentRef.setInput('loading', inputs.loading ?? false);
    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  }

  it('pinta el lienzo y la lectura accesible cuando hay datos', () => {
    const element = render({});
    const canvas = element.querySelector('canvas');

    expect(canvas?.getAttribute('role')).toBe('img');
    expect(canvas?.getAttribute('aria-label')).toContain('Lun 10');
    expect(element.textContent).toContain('Lun');
    expect(element.textContent).toContain('Mar');
  });

  it('muestra el estado vacío sin lienzo', () => {
    const element = render({ empty: true, labels: [], data: [] });

    expect(element.textContent).toContain('No hay datos');
    expect(element.querySelector('canvas')).toBeNull();
  });

  it('anuncia la carga sin pintar la serie', () => {
    const element = render({ loading: true });

    expect(element.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(element.textContent).toContain('Cargando gráfica');
    expect(element.querySelector('canvas')).toBeNull();
  });
});
