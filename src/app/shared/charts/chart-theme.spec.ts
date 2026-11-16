import { formatChartValue } from './chart-options';
import { withAlpha } from './chart-theme';

describe('formatChartValue', () => {
  it('formatea la cifra con el idioma de la gráfica', () => {
    expect(formatChartValue(12000, 'es')).toBe('12.000');
    expect(formatChartValue(1.25, 'es')).toBe('1,3');
  });
});

describe('withAlpha', () => {
  it('aplica transparencia a un color ya computado', () => {
    expect(withAlpha('rgb(97, 85, 229)', 0.18)).toBe('rgba(97, 85, 229, 0.18)');
  });

  it('deja intacto un color que no puede interpretar', () => {
    expect(withAlpha('rebeccapurple', 0.5)).toBe('rebeccapurple');
  });
});
