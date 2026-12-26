import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Outbox, type OutboxItem } from '@core/offline/outbox.service';
import { DateFormatService } from '@core/preferences/date-format.service';

import { PendingAssignmentsComponent } from './pending-assignments.component';

const item = (id: string, more: Partial<OutboxItem> = {}): OutboxItem => ({
  scope: `new:${id}`, kind: 'create', label: 'Crear una asignación', method: 'POST', path: '/assignments',
  body: { title: `Labor ${id}`, dueDate: '2026-12-30' }, note: { project: 'Nuvoli', assignee: 'Ana' }, refresh: [],
  owner: 'x', id, at: 0, attempts: 0, ...more,
});

describe('PendingAssignmentsComponent', () => {
  const items = signal<OutboxItem[]>([]);
  const sending = signal(false);
  const outbox = { items, sending, retry: vi.fn(), discard: vi.fn() };

  const render = () => {
    const fixture = TestBed.createComponent(PendingAssignmentsComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const click = (label: string) => {
      [...root.querySelectorAll('button')].filter((b) => b.textContent?.includes(label)).at(-1)!.click();
      fixture.detectChanges();
    };
    return { fixture, root, click };
  };

  beforeEach(() => {
    vi.resetAllMocks();
    items.set([]);
    sending.set(false);
    TestBed.configureTestingModule({
      providers: [
        { provide: Outbox, useValue: outbox },
        { provide: DateFormatService, useValue: { date: () => '26/12/2026', time: () => '15:00' } },
      ],
    });
  });

  it('muestra solo las creadas aquí que el servidor aún no tiene', () => {
    items.set([item('1'), item('2', { sent: true }), item('3', { kind: 'start' })]);
    const { root } = render();
    expect(root.querySelectorAll('li')).toHaveLength(1);
    expect(root.textContent).toContain('Labor 1');
    expect(root.textContent).toContain('Nuvoli · Ana · Vence 2026-12-30');
    expect(root.textContent).toContain('Por enviar');
  });

  it('una rechazada dice por qué y se puede reintentar', () => {
    items.set([item('1', { error: 'El proyecto no existe' })]);
    const { root, click } = render();
    expect(root.querySelector('[role=alert]')?.textContent).toContain('El proyecto no existe');
    click('Reintentar');
    expect(outbox.retry).toHaveBeenCalledWith(items()[0]);
  });

  it('descartar pide confirmación y no se ofrece mientras se envía', () => {
    items.set([item('1')]);
    const { fixture, root, click } = render();
    click('Descartar');
    expect(outbox.discard).not.toHaveBeenCalled();
    click('Descartar');
    expect(outbox.discard).toHaveBeenCalledWith(items()[0]);
    sending.set(true);
    fixture.detectChanges();
    expect(root.textContent).not.toContain('Descartar');
  });
});
