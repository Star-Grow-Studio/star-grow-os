import { TestBed, type ComponentFixture } from '@angular/core/testing';

import type { DashboardProjectStatusCounts } from '../../models/dashboard.model';
import { ProjectStatusChartComponent } from './project-status-chart.component';

/** Reparto del portafolio de la referencia: 3 cerrados, 1 en curso y 2 sin empezar. */
const COUNTS: DashboardProjectStatusCounts = {
  completed: 3,
  inProgress: 1,
  notStarted: 0,
  cancelled: 0,
};

/** Monta la gráfica con los recuentos indicados. */
function render(
  counts: DashboardProjectStatusCounts,
): ComponentFixture<ProjectStatusChartComponent> {
  TestBed.configureTestingModule({ imports: [ProjectStatusChartComponent] });

  const fixture = TestBed.createComponent(ProjectStatusChartComponent);

  fixture.componentRef.setInput('status', counts);
  fixture.detectChanges();

  return fixture;
}

/** Texto de los elementos que coinciden con el selector. */
function texts(element: HTMLElement, selector: string): readonly string[] {
  return [...element.querySelectorAll(selector)].map((node) => node.textContent?.trim() ?? '');
}

describe('ProjectStatusChartComponent', () => {
  it('dibuja una barra, una categoría y una leyenda por estado', () => {
    const element = render(COUNTS).nativeElement as HTMLElement;

    expect(element.querySelectorAll('.chart__bar')).toHaveLength(4);
    expect(texts(element, '.chart__axis-label')).toEqual([
      'Completados',
      'En curso',
      'Sin iniciar',
      'Cancelados',
    ]);
    expect(texts(element, '.chart__legend-item')).toHaveLength(4);
  });

  it('dibuja las barras y las etiquetas dentro del área reservada', () => {
    const element = render(COUNTS).nativeElement as HTMLElement;
    const frame = element.querySelector('.chart__plot > .chart__frame');

    // El área de dibujo deja un margen superior dentro del recuadro: las
    // etiquetas se pintan por encima de su barra, así que si algo se dibujase
    // fuera del marco acabaría sobre el título de la tarjeta.
    expect(frame).not.toBeNull();

    const decorations = [
      '.chart__grid',
      '.chart__grid-value',
      '.chart__bars',
      '.chart__bar',
      '.chart__value',
    ];

    for (const selector of decorations) {
      const nodes = [...element.querySelectorAll(selector)];

      expect(nodes.length).toBeGreaterThan(0);
      expect(nodes.every((node) => frame?.contains(node))).toBe(true);
    }
  });

  it('escala las barras contra el mayor recuento', () => {
    const element = render(COUNTS).nativeElement as HTMLElement;
    const bars = [...element.querySelectorAll<HTMLElement>('.chart__bar')];

    expect(bars[0]?.style.height).toBe('100%');
    expect(Number.parseFloat(bars[1]?.style.height ?? '0')).toBeCloseTo(100 / 3);
    expect(bars[2]?.style.height).toBe('0%');
  });

  it('no etiqueta las categorías vacías y usa un eje entero', () => {
    const element = render(COUNTS).nativeElement as HTMLElement;

    expect(texts(element, '.chart__value')).toEqual(['3', '1']);
    expect(texts(element, '.chart__grid-value')).toEqual(['0', '1', '2', '3']);
  });

  it('limita las divisiones del eje cuando los recuentos son altos', () => {
    const element = render({
      completed: 12,
      inProgress: 5,
      notStarted: 3,
      cancelled: 1,
    }).nativeElement as HTMLElement;

    expect(texts(element, '.chart__grid-value')).toEqual(['0', '3', '6', '9', '12']);
  });

  it('expone la lectura del reparto como imagen accesible', () => {
    const plot = render(COUNTS).nativeElement.querySelector('.chart__plot');

    expect(plot?.getAttribute('aria-label')).toContain('Completados 3');
  });

  it('con el portafolio vacío mantiene el eje y la leyenda', () => {
    const element = render({
      completed: 0,
      inProgress: 0,
      notStarted: 0,
      cancelled: 0,
    }).nativeElement as HTMLElement;

    expect(texts(element, '.chart__legend-item')).toHaveLength(4);
    expect(element.querySelectorAll('.chart__bar')).toHaveLength(4);
    expect(texts(element, '.chart__value')).toEqual([]);
  });
});
