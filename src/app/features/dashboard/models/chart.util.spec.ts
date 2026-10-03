import { areaPath, axisTicks, labelledIndexes, plotPoints, smoothPath } from './chart.util';

/** Serie de la referencia: una semana de trabajo en caída. */
const SERIES = [12000, 8900, 7500, 6200, 4850, 980, 200];

describe('axisTicks', () => {
  it('redondea el techo a pasos legibles (12000 en cuatro tramos de 3000)', () => {
    const ticks = axisTicks(12000);

    expect(ticks.map((tick) => tick.label)).toEqual(['0', '3000', '6000', '9000', '12000']);
    expect(ticks.map((tick) => tick.percent)).toEqual([0, 25, 50, 75, 100]);
  });

  it('mantiene enteros cuando el eje se divide por el máximo de las barras', () => {
    expect(axisTicks(3, 3).map((tick) => tick.label)).toEqual(['0', '1', '2', '3']);
  });

  it('sin datos devuelve un eje de una unidad en lugar de dividir entre cero', () => {
    const ticks = axisTicks(0, 3);

    expect(ticks.map((tick) => tick.label)).toEqual(['0', '1', '2', '3']);
    expect(ticks.every((tick) => Number.isFinite(tick.percent))).toBe(true);
  });
});

describe('plotPoints', () => {
  it('reparte la serie de borde a borde y mide la altura desde la base', () => {
    const points = plotPoints(SERIES, 12000);
    const first = points[0];
    // Con siete valores, el punto central cae justo en la mitad del ancho.
    const middle = points[3];
    const last = points[points.length - 1];

    expect(first?.x).toBe(0);
    expect(first?.percent).toBe(100);
    expect(first?.y).toBe(0);
    expect(middle?.x).toBeCloseTo(50);
    expect(last?.x).toBe(100);
    expect(last?.percent).toBeCloseTo((200 / 12000) * 100);
    expect(last?.y).toBeCloseTo(100 - (200 / 12000) * 100);
  });

  it('etiqueta los puntos con peso y deja el resto para el tooltip', () => {
    const points = plotPoints(SERIES, 12000);

    expect(points.map((point) => point.labelled)).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
      false,
    ]);
  });

  it('con un único punto lo centra', () => {
    expect(plotPoints([10], 10)[0]?.x).toBe(50);
  });
});

describe('labelledIndexes', () => {
  it('sin serie o sin valores positivos no hay etiquetas', () => {
    expect(labelledIndexes([])).toEqual([]);
    expect(labelledIndexes([0, 0, 0])).toEqual([]);
  });

  it('limita el número de etiquetas cuando toda la serie pesa igual', () => {
    const labels = labelledIndexes([5, 5, 5, 5, 5, 5, 5]);

    expect(labels.length).toBeLessThanOrEqual(5);
    expect(labels[0]).toBe(0);
  });
});

describe('smoothPath', () => {
  it('sin puntos no hay trazo', () => {
    expect(smoothPath([])).toBe('');
  });

  it('con un punto devuelve un movimiento', () => {
    expect(smoothPath(plotPoints([10], 10))).toBe('M 50 0');
  });

  it('encadena una curva por cada tramo', () => {
    const path = smoothPath(plotPoints(SERIES, 12000));

    expect(path.startsWith('M 0 0')).toBe(true);
    expect(path.split(' C ')).toHaveLength(SERIES.length);
  });

  it('no sobrepasa el dato: la curva se mantiene dentro de la serie', () => {
    const points = plotPoints(SERIES, 12000);
    const values = controlValues(smoothPath(points));
    const minimum = Math.min(...points.map((point) => point.y));
    const maximum = Math.max(...points.map((point) => point.y));

    expect(values.length).toBeGreaterThan(0);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(minimum);
    expect(Math.max(...values)).toBeLessThanOrEqual(maximum);
  });
});

describe('areaPath', () => {
  it('cierra el trazo contra la base', () => {
    const path = areaPath(plotPoints(SERIES, 12000));

    expect(path.endsWith('L 0 100 Z')).toBe(true);
  });

  it('sin puntos no hay área', () => {
    expect(areaPath([])).toBe('');
  });
});

/** Componentes verticales de los puntos de control de cada curva del trazo. */
function controlValues(path: string): readonly number[] {
  return path
    .split(' C ')
    .slice(1)
    .flatMap((segment) => {
      const [, firstControlY, , secondControlY] = segment.split(' ');

      return [Number(firstControlY), Number(secondControlY)];
    });
}
