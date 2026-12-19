import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { NumberFieldComponent } from './number-field.component';

describe('NumberFieldComponent', () => {
  function create(value: number | null) {
    const fixture = TestBed.createComponent(NumberFieldComponent);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('min', 15);
    fixture.componentRef.setInput('max', 60);
    fixture.componentRef.setInput('step', 15);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const [less, more] = root.querySelectorAll('button');
    const input = root.querySelector('input')!;
    const write = (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    return { component: fixture.componentInstance, fixture, input, less, more, write };
  }

  it('suma y resta por pasos sin salirse de los límites', () => {
    const { component, fixture, less, more } = create(45);
    more.click();
    fixture.detectChanges();
    expect(component.value()).toBe(60);
    expect(more.disabled).toBe(true);
    less.click();
    expect(component.value()).toBe(45);
  });

  it('corrige el rango al salir del campo, no mientras se escribe', () => {
    const { component, input, write } = create(30);
    write('2');
    expect(component.value()).toBe(2);
    input.dispatchEvent(new Event('blur'));
    expect(component.value()).toBe(15);
    expect(input.value).toBe('15');
  });

  it('conserva el valor si se borra el campo', () => {
    const { component, input, write } = create(30);
    write('');
    input.dispatchEvent(new Event('blur'));
    expect(component.value()).toBe(30);
    expect(input.value).toBe('30');
  });
});
