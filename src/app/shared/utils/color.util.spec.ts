import {
  contrastRatio,
  hslToHex,
  parseHexColor,
  perceivedContrast,
  readableForeground,
  toHexColor,
} from '@shared/utils/color.util';

describe('color.util', () => {
  it('interpreta hexadecimales de tres y seis dígitos', () => {
    expect(parseHexColor('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHexColor('123456')).toEqual({ r: 18, g: 52, b: 86 });
  });

  it('rechaza valores que no son hexadecimales', () => {
    expect(parseHexColor('rgb(18, 52, 86)')).toBeNull();
    expect(parseHexColor('')).toBeNull();
  });

  it('convierte de vuelta a hexadecimal', () => {
    expect(toHexColor({ r: 18, g: 52, b: 86 })).toBe('#123456');
  });

  it('convierte de HSL a hexadecimal', () => {
    expect(hslToHex(0, 100, 50)).toBe('#FF0000');
    expect(hslToHex(240, 100, 50)).toBe('#0000FF');
  });

  it('elige el color de texto con mayor contraste', () => {
    expect(readableForeground('#123456')).toBe('#FFFFFF');
    expect(readableForeground('#F8F8F8')).toBe('#000000');
  });

  it.each([
    '#6155E5', '#2563EB', '#0284C7', '#0F766E', '#16A34A',
    '#EA580C', '#DC2626', '#DB2777', '#7C3AED', '#334155',
  ])('usa texto blanco sobre el color sugerido %s', (color) => {
    expect(readableForeground(color)).toBe('#FFFFFF');
  });

  it.each(['#FDE68A', '#FACC15', '#A3E635', '#67E8F9', '#F9A8D4'])(
    'usa texto negro sobre el color claro %s',
    (color) => {
      expect(readableForeground(color)).toBe('#000000');
    },
  );

  it('coincide con los valores de referencia de APCA', () => {
    const gray = { r: 136, g: 136, b: 136 };
    const white = { r: 255, g: 255, b: 255 };

    expect(perceivedContrast(gray, white)).toBeCloseTo(63.06, 1);
    expect(perceivedContrast(white, gray)).toBeCloseTo(68.54, 1);
  });

  it('devuelve null cuando el color no se puede interpretar', () => {
    expect(readableForeground('color-inexistente')).toBeNull();
  });

  it('calcula la relación de contraste extremo', () => {
    expect(contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 })).toBeCloseTo(21, 5);
  });
});
