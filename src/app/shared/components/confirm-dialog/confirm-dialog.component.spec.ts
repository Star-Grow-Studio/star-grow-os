import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { ConfirmDialogComponent } from './confirm-dialog.component';

@Component({
  imports: [ConfirmDialogComponent],
  template: `
    <sg-confirm-dialog
      [isOpen]="open()"
      title="¿Eliminar esto?"
      subject="«Elemento»"
      message="no se podrá recuperar."
      confirmLabel="Eliminar"
      busyLabel="Eliminando…"
      [busy]="busy()"
      (cancelled)="cancelled = cancelled + 1"
      (confirmed)="confirmed = confirmed + 1"
    />
  `,
})
class HostComponent {
  readonly open = signal(true);
  readonly busy = signal(false);
  cancelled = 0;
  confirmed = 0;
}

describe('ConfirmDialogComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let root: HTMLElement;

  const button = (label: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(label))!;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [HostComponent] });
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    root = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('explica qué se afecta y cuál es la consecuencia, como diálogo de alerta accesible', () => {
    const dialog = root.querySelector('[role="alertdialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('¿Eliminar esto?');
    expect(dialog.textContent).toContain('«Elemento»');
    expect(dialog.textContent).toContain('no se podrá recuperar.');
  });

  it('el foco inicia en "Cancelar" para que Enter no destruya nada por accidente', () => {
    expect(document.activeElement).toBe(button('Cancelar'));
  });

  it('cancelar y confirmar emiten cada uno su evento', () => {
    button('Cancelar').click();
    expect(host.cancelled).toBe(1);
    expect(host.confirmed).toBe(0);

    button('Eliminar').click();
    expect(host.confirmed).toBe(1);
  });

  it('Esc y el fondo cancelan', () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    root.querySelector<HTMLElement>('.confirm-overlay')!.click();
    expect(host.cancelled).toBe(2);
    expect(host.confirmed).toBe(0);
  });

  it('mientras está ocupado muestra el progreso y no permite confirmar de nuevo ni cancelar', () => {
    host.busy.set(true);
    fixture.detectChanges();

    expect(button('Eliminando…').disabled).toBe(true);
    expect(button('Cancelar').disabled).toBe(true);
    button('Eliminando…').click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    root.querySelector<HTMLElement>('.confirm-overlay')!.click();
    expect(host.confirmed).toBe(0);
    expect(host.cancelled).toBe(0);
  });

  it('cerrado no pinta nada ni reacciona a Esc', () => {
    host.open.set(false);
    fixture.detectChanges();

    expect(root.querySelector('[role="alertdialog"]')).toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(host.cancelled).toBe(0);
  });
});
