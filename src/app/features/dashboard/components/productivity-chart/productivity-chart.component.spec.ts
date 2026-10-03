import { TestBed, type ComponentFixture } from '@angular/core/testing';

import { REVEAL_VISIBLE_CLASS } from '@shared/directives/reveal.directive';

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
function render(
  productivity: DashboardProductivity,
): ComponentFixture<ProductivityChartComponent> {
  TestBed.configureTestingModule({ imports: [ProductivityChartComponent] });

  const fixture = TestBed.createComponent(ProductivityChartComponent);

  fixture.componentRef.setInput('productivity', productivity);
  fixture.detectChanges();

  return fixture;
}

/** Texto de los elementos que coinciden con el selector. */
function texts(element: HTMLElement, selector: string): readonly string[] {
  return [...element.querySelectorAll(selector)].map((node) => node.textContent?.trim() ?? '');
}

describe('ProductivityChartComponent', () => {
  it('dibuja un punto y una leyenda por día, con la retícula del eje', () => {
    const { nativeElement } = render(PRODUCTIVITY);
    const element = nativeElement as HTMLElement;

    expect(element.querySelectorAll('.chart__point')).toHaveLength(6);
    expect(element.querySelectorAll('.chart__legend-item')).toHaveLength(6);
    // Techo de 12000 en cuatro tramos: 0, 3000, 6000, 9000 y 12000.
    expect(texts(element, '.chart__grid-value')).toEqual([
      '0',
      '3000',
      '6000',
      '9000',
      '12000',
    ]);
  });

  it('dibuja la retícula, la serie y las etiquetas dentro del área reservada', () => {
    const element = render(PRODUCTIVITY).nativeElement as HTMLElement;
    const frame = element.querySelector('.chart__plot > .chart__frame');

    // El área de dibujo deja un margen superior dentro del recuadro: las
    // etiquetas se pintan por encima de su punto, así que si algo se dibujase
    // fuera del marco acabaría sobre el título de la tarjeta.
    expect(frame).not.toBeNull();

    const decorations = [
      '.chart__grid',
      '.chart__grid-value',
      '.chart__canvas',
      '.chart__point',
      '.chart__value',
    ];

    for (const selector of decorations) {
      const nodes = [...element.querySelectorAll(selector)];

      expect(nodes.length).toBeGreaterThan(0);
      expect(nodes.every((node) => frame?.contains(node))).toBe(true);
    }
  });

  it('traza la serie con curvas y la cierra contra la base', () => {
    const { nativeElement } = render(PRODUCTIVITY);
    const line = nativeElement.querySelector('.chart__line')?.getAttribute('d') ?? '';
    const area = nativeElement.querySelector('.chart__area')?.getAttribute('d') ?? '';

    expect(line.startsWith('M 0 0')).toBe(true);
    expect(line).toContain(' C ');
    expect(area.endsWith('Z')).toBe(true);
  });

  it('sólo etiqueta los valores con peso', () => {
    const { nativeElement } = render(PRODUCTIVITY);

    expect(texts(nativeElement as HTMLElement, '.chart__value')).toEqual([
      '12000',
      '8900',
      '7500',
      '6200',
      '4850',
    ]);
  });

  it('expone la lectura de la serie como imagen accesible', () => {
    const { nativeElement } = render(PRODUCTIVITY);
    const plot = nativeElement.querySelector('.chart__plot');

    expect(plot?.getAttribute('role')).toBe('img');
    expect(plot?.getAttribute('aria-label')).toContain('Lun 12000');
  });

  it('sin serie muestra el estado vacío en lugar de una gráfica rota', () => {
    const { nativeElement } = render({ points: [] });

    expect(nativeElement.textContent).toContain('Todavía no hay');
    expect(nativeElement.querySelector('.chart__canvas')).toBeNull();
  });

  it('marca la tarjeta como visible sin IntersectionObserver (respaldo de la directiva)', () => {
    const { nativeElement } = render(PRODUCTIVITY);

    expect(nativeElement.classList.contains(REVEAL_VISIBLE_CLASS)).toBe(true);
  });
});
