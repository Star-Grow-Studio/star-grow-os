import { Component } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { CompleteModalComponent } from './complete-modal.component';

@Component({
  imports: [CompleteModalComponent],
  template: `
    <sg-complete-modal
      [quickComments]="quickComments"
      (closeModal)="closed = closed + 1"
      (confirmed)="lastComment = $event"
    />
  `,
})
class HostComponent {
  readonly quickComments: readonly string[] = ['Trabajo sin novedades', 'Fachada revisada'];
  closed = 0;
  lastComment: string | null = null;
}

describe('CompleteModalComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let root: HTMLElement;

  const submit = () => {
    root.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };
  const textarea = () => root.querySelector<HTMLTextAreaElement>('textarea')!;
  const typeComment = (value: string) => {
    textarea().value = value;
    textarea().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const chip = (text: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('.quick-comments__chip')].find((c) =>
      c.textContent?.includes(text),
    )!;
  const button = (label: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes(label),
    )!;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [HostComponent] });
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    root = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('muestra los comentarios rápidos como atajos del comentario', () => {
    expect(root.textContent).toContain('Comentarios rápidos');
    expect(root.textContent).toContain('Trabajo sin novedades');
    expect(root.textContent).toContain('Fachada revisada');
    expect(root.querySelector('[role="dialog"]')?.getAttribute('aria-modal')).toBe('true');
  });

  it('no confirma sin observación y avisa que es obligatoria', () => {
    submit();

    expect(host.lastComment).toBeNull();
    expect(root.textContent).toContain('La observación es obligatoria para finalizar.');
  });

  it('un atajo rellena la observación y se puede enviar tal cual', () => {
    chip('Trabajo sin novedades').click();
    fixture.detectChanges();

    expect(textarea().value).toBe('Trabajo sin novedades');
    submit();

    expect(host.lastComment).toBe('Trabajo sin novedades');
  });

  it('acepta texto propio, recortado, y limpia el error previo', () => {
    submit();
    expect(root.textContent).toContain('La observación es obligatoria para finalizar.');

    typeComment('   Fachada terminada sin novedades   ');
    submit();

    expect(host.lastComment).toBe('Fachada terminada sin novedades');
    expect(root.textContent).not.toContain('La observación es obligatoria para finalizar.');
  });

  it('el botón Volver cierra sin confirmar', () => {
    button('Volver').click();

    expect(host.closed).toBe(1);
    expect(host.lastComment).toBeNull();
  });
});
