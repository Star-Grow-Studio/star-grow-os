import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { DateFieldComponent } from './date-field.component';

describe('DateFieldComponent', () => {
  function create(value: string, min = '') {
    const fixture = TestBed.createComponent(DateFieldComponent);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('min', min);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const click = (element: HTMLElement) => {
      element.click();
      fixture.detectChanges();
    };
    const day = (n: number) =>
      [...root.querySelectorAll<HTMLButtonElement>('.date-field__day:not(.date-field__day--muted)')][n - 1];
    return { fixture, root, click, day, trigger: root.querySelector<HTMLButtonElement>('.date-field__trigger')! };
  }

  it('muestra la fecha sin desfase de zona horaria', () => {
    expect(create('2026-12-01').trigger.textContent).toContain('1 dic 2026');
  });

  it('elige un día y cierra el calendario', () => {
    const { fixture, root, click, day, trigger } = create('2026-12-10');
    click(trigger);
    click(day(24));
    expect(fixture.componentInstance.value()).toBe('2026-12-24');
    expect(root.querySelector('.date-field__day')).toBeNull();
  });

  it('no permite elegir antes del mínimo', () => {
    const { click, day, trigger } = create('2026-12-20', '2026-12-15');
    click(trigger);
    expect(day(14).disabled).toBe(true);
    expect(day(15).disabled).toBe(false);
  });
});
