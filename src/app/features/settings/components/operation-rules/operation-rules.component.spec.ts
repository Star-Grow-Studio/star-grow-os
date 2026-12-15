import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { RULES } from '../../testing/settings-fakes';
import { OperationRulesComponent } from './operation-rules.component';

describe('OperationRulesComponent', () => {
  async function create(canEdit = true) {
    const fixture = TestBed.createComponent(OperationRulesComponent);
    fixture.componentRef.setInput('rules', RULES);
    fixture.componentRef.setInput('canEdit', canEdit);
    const saved: unknown[] = [];
    fixture.componentInstance.save.subscribe((rules) => saved.push(rules));
    await fixture.whenStable();
    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
    return { fixture, component: fixture.componentInstance, saved, text };
  }

  it('describe en palabras lo que se está cambiando', async () => {
    const { component, fixture, text } = await create();
    expect(text()).toContain('Todo está guardado');
    component.set('requireLocationToStart', true);
    component.set('autoResolveRequest', false);
    await fixture.whenStable();
    expect(text()).toContain('Tienes cambios sin guardar');
    expect(text()).toContain('Sigue abierta hasta cerrarla a mano.');
  });

  it('solo guarda cambios válidos y de quien puede editar', async () => {
    const { component, saved, fixture, text } = await create();
    component.submit();
    component.set('minEvidences', 6);
    component.submit();
    await fixture.whenStable();
    expect(text()).toContain('El mínimo no puede superar al máximo');
    expect(saved).toEqual([]);
    component.set('minEvidences', 3);
    component.submit();
    expect(saved).toEqual([{ ...RULES, minEvidences: 3 }]);
  });

  it('permite descartar y no deja guardar sin permiso', async () => {
    const { component, saved } = await create(false);
    component.set('maxGpsErrorM', 100);
    component.submit();
    expect(saved).toEqual([]);
    component.reset();
    expect(component.dirty()).toBe(false);
  });
});
