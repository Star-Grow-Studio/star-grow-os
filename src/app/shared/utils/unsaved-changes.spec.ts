import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UnsavedChangesService, trackChanges, type ChangeTracker } from './unsaved-changes';

describe('trackChanges', () => {
  const name = signal('');
  let changes: ChangeTracker;
  let service: UnsavedChangesService;
  const close = vi.fn();

  beforeEach(() => {
    close.mockClear();
    name.set('Torre 1');
    changes = TestBed.runInInjectionContext(() => trackChanges(() => name()));
    service = TestBed.inject(UnsavedChangesService);
    changes.start();
  });

  it('sin cambios cierra sin preguntar, también si se deshacen', () => {
    name.set('Otra');
    name.set('Torre 1');
    changes.leave(close);

    expect(service.asking()).toBe(false);
    expect(close).toHaveBeenCalledOnce();
  });

  it('con cambios pregunta y solo cierra si la persona decide salir', async () => {
    name.set('Otra');
    changes.leave(close);
    expect(service.asking()).toBe(true);
    service.answer(false);
    await new Promise((resolve) => setTimeout(resolve));
    expect(close).not.toHaveBeenCalled();

    changes.leave(close);
    service.answer(true);
    await new Promise((resolve) => setTimeout(resolve));
    expect(close).toHaveBeenCalledOnce();
  });

  it('el Escape que cierra la pregunta no la vuelve a abrir', () => {
    name.set('Otra');
    changes.leave(close);
    service.answer(false);
    changes.leave(close);

    expect(service.asking()).toBe(false);
  });

  describe('al salir de la página', () => {
    it('pregunta una vez por todos los formularios y no insiste tras aceptar', async () => {
      const other = signal('');
      const second = TestBed.runInInjectionContext(() => trackChanges(() => other()));
      second.start();
      name.set('Otra');
      other.set('algo');

      const leaving = service.canLeave();
      service.answer(true);
      expect(await leaving).toBe(true);
      expect(service.canLeave()).toBe(true);
    });

    it('si se queda, sigue protegido', async () => {
      name.set('Otra');
      const leaving = service.canLeave();
      service.answer(false);
      expect(await leaving).toBe(false);
      expect(service.dirty()).toBe(true);
    });

    it('ignora los formularios cerrados', () => {
      const isOpen = signal(true);
      const other = signal('');
      const modal = TestBed.runInInjectionContext(() => trackChanges(() => other(), isOpen));
      modal.start();
      other.set('algo');
      expect(service.dirty()).toBe(true);
      isOpen.set(false);
      expect(service.dirty()).toBe(false);
    });

    it('una segunda salida toma el relevo: la respuesta vale para la última', async () => {
      name.set('Otra');
      const first = service.canLeave();
      const last = service.canLeave();
      service.answer(true);
      expect(await first).toBe(false);
      expect(await last).toBe(true);
    });
  });
});
