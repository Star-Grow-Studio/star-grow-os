import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SelectComponent, SelectOption } from './select.component';

describe('SelectComponent (UI Directorio)', () => {
  let component: SelectComponent;
  let fixture: ComponentFixture<SelectComponent>;

  const smallOptions: SelectOption[] = [
    { value: '1', label: 'Opción 1' },
    { value: '2', label: 'Opción 2' },
    { value: '3', label: 'Opción 3' },
  ];

  const sixteenOptions: SelectOption[] = Array.from({ length: 16 }, (_, i) => ({
    value: `opt-${i + 1}`,
    label: `Elemento ${i + 1} Catálogo`,
  }));

  const fifteenOptions: SelectOption[] = Array.from({ length: 15 }, (_, i) => ({
    value: `opt-${i + 1}`,
    label: `Elemento ${i + 1}`,
  }));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectComponent);
    component = fixture.componentInstance;
  });

  describe('1. Normalización de opciones', () => {
    it('normaliza strings planos a objetos SelectOption', () => {
      fixture.componentRef.setInput('options', ['Opción A', 'Opción B']);
      fixture.detectChanges();

      const normalized = component['normalizedOptions']();
      expect(normalized).toEqual([
        { value: 'Opción A', label: 'Opción A' },
        { value: 'Opción B', label: 'Opción B' },
      ]);
    });

    it('mantiene objetos SelectOption existentes sin alterarlos', () => {
      fixture.componentRef.setInput('options', smallOptions);
      fixture.detectChanges();

      const normalized = component['normalizedOptions']();
      expect(normalized).toEqual(smallOptions);
    });
  });

  describe('2. Regla de visualización del buscador dinámico (Sección 3.1)', () => {
    it('NO activa el buscador cuando hay 15 opciones o menos', () => {
      fixture.componentRef.setInput('options', fifteenOptions);
      fixture.detectChanges();

      expect(component['hasSearch']()).toBe(false);

      component['toggleOpen']();
      fixture.detectChanges();

      const searchInput = fixture.nativeElement.querySelector('.sg-select-dropdown__search-input');
      expect(searchInput).toBeNull();
    });

    it('DEBE activar automáticamente el buscador cuando hay 16 opciones o más', () => {
      fixture.componentRef.setInput('options', sixteenOptions);
      fixture.detectChanges();

      expect(component['hasSearch']()).toBe(true);

      component['toggleOpen']();
      fixture.detectChanges();

      const searchInput = fixture.nativeElement.querySelector('.sg-select-dropdown__search-input');
      expect(searchInput).not.toBeNull();
    });
  });

  describe('3. Búsqueda insensible a mayúsculas, minúsculas y tildes', () => {
    const accentedOptions: SelectOption[] = Array.from({ length: 18 }, (_, i) => {
      if (i === 0) return { value: 'c1', label: 'Construcción y Obras Civiles' };
      if (i === 1) return { value: 'c2', label: 'Bogotá Distrito Capital' };
      if (i === 2) return { value: 'c3', label: 'Área de Mantenimiento y Operación' };
      return { value: `id-${i}`, label: `Elemento ${i}` };
    });

    beforeEach(() => {
      fixture.componentRef.setInput('options', accentedOptions);
      fixture.detectChanges();
      component['toggleOpen']();
      fixture.detectChanges();
    });

    it('filtra insensible a tildes (ej: "construccion" coincide con "Construcción")', () => {
      component['searchTerm'].set('construccion');
      fixture.detectChanges();

      const filtered = component['filteredOptions']();
      expect(filtered.length).toBe(1);
      expect(filtered[0].label).toBe('Construcción y Obras Civiles');
    });

    it('filtra insensible a mayúsculas (ej: "BOGOTA" coincide con "Bogotá")', () => {
      component['searchTerm'].set('BOGOTA');
      fixture.detectChanges();

      const filtered = component['filteredOptions']();
      expect(filtered.length).toBe(1);
      expect(filtered[0].label).toBe('Bogotá Distrito Capital');
    });

    it('filtra coincidencias parciales con caracteres con tilde en el inicio (ej: "area" coincide con "Área")', () => {
      component['searchTerm'].set('area');
      fixture.detectChanges();

      const filtered = component['filteredOptions']();
      expect(filtered.length).toBe(1);
      expect(filtered[0].label).toBe('Área de Mantenimiento y Operación');
    });

    it('retorna arreglo vacío cuando ningún elemento coincide', () => {
      component['searchTerm'].set('termino_inexistente_xyz');
      fixture.detectChanges();

      const filtered = component['filteredOptions']();
      expect(filtered.length).toBe(0);

      const emptyEl = fixture.nativeElement.querySelector('.sg-select-dropdown__empty');
      expect(emptyEl).not.toBeNull();
      expect(emptyEl.textContent).toContain('No se encontraron resultados');
    });

    it('permite limpiar la búsqueda restaurando todas las opciones', () => {
      component['searchTerm'].set('construccion');
      fixture.detectChanges();
      expect(component['filteredOptions']().length).toBe(1);

      const fakeEvent = {
        stopPropagation: vi.fn(),
        preventDefault: vi.fn(),
      } as unknown as MouseEvent;

      component['clearSearch'](fakeEvent);
      fixture.detectChanges();

      expect(component['searchTerm']()).toBe('');
      expect(component['filteredOptions']().length).toBe(accentedOptions.length);
    });
  });

  describe('4. Integración funcional y ControlValueAccessor', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('options', smallOptions);
      fixture.detectChanges();
    });

    it('establece el valor inicial vía writeValue', () => {
      component.writeValue('2');
      fixture.detectChanges();

      expect(component.value()).toBe('2');
      expect(component['displayedLabel']()).toBe('Opción 2');
    });

    it('emite valueChange, selectionChange y llama a onChange de CVA al seleccionar', () => {
      const onChangeSpy = vi.fn();
      const onTouchedSpy = vi.fn();
      component.registerOnChange(onChangeSpy);
      component.registerOnTouched(onTouchedSpy);

      let emittedValue = '';
      component.valueChange.subscribe((v) => (emittedValue = v));

      let emittedOption: SelectOption | undefined;
      component.selectionChange.subscribe((o) => (emittedOption = o));

      component['selectOption'](smallOptions[0]);
      fixture.detectChanges();

      expect(component.value()).toBe('1');
      expect(emittedValue).toBe('1');
      expect(emittedOption).toEqual(smallOptions[0]);
      expect(onChangeSpy).toHaveBeenCalledWith('1');
      expect(onTouchedSpy).toHaveBeenCalled();
      expect(component['isOpen']()).toBe(false);
    });

    it('respeta el estado disabled e impide seleccionar', () => {
      component.setDisabledState(true);
      fixture.detectChanges();
      expect(component['effectiveDisabled']()).toBe(true);

      const onChangeSpy = vi.fn();
      component.registerOnChange(onChangeSpy);

      component['selectOption'](smallOptions[0]);
      expect(onChangeSpy).not.toHaveBeenCalled();
    });
  });

  describe('5. Navegación con teclado', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('options', smallOptions);
      fixture.detectChanges();
    });

    it('abre el menú con Enter o flecha abajo si está cerrado', () => {
      const arrowEvent = new KeyboardEvent('keydown', { key: 'ArrowDown' });
      vi.spyOn(arrowEvent, 'preventDefault');

      component['handleKeyDown'](arrowEvent);
      expect(component['isOpen']()).toBe(true);
    });

    it('cierra el menú con la tecla Escape', () => {
      component['toggleOpen']();
      expect(component['isOpen']()).toBe(true);

      const escEvent = new KeyboardEvent('keydown', { key: 'Escape' });
      vi.spyOn(escEvent, 'preventDefault');

      component['handleKeyDown'](escEvent);
      expect(component['isOpen']()).toBe(false);
    });

    it('navega opciones con flechas y selecciona con Enter', () => {
      component['toggleOpen']();
      component['highlightedIndex'].set(0);

      // Flecha abajo
      const downEvent = new KeyboardEvent('keydown', { key: 'ArrowDown' });
      vi.spyOn(downEvent, 'preventDefault');
      component['handleKeyDown'](downEvent);
      expect(component['highlightedIndex']()).toBe(1);

      // Enter
      const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' });
      vi.spyOn(enterEvent, 'preventDefault');
      component['handleKeyDown'](enterEvent);

      expect(component.value()).toBe('2');
      expect(component['isOpen']()).toBe(false);
    });
  });
});
