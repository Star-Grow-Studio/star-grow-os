import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { AreaFormDrawerComponent, type AreaFormPayload } from './area-form-drawer.component';

describe('AreaFormDrawerComponent', () => {
  let fixture: ComponentFixture<AreaFormDrawerComponent>;
  let sent: AreaFormPayload[];

  const el = () => fixture.nativeElement as HTMLElement;
  const nameInput = () => el().querySelector<HTMLInputElement>('#area-name')!;
  const button = (text: string) =>
    [...el().querySelectorAll('button')].find((b) => b.textContent?.includes(text));
  const set = async (inputs: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    await fixture.whenStable();
  };
  const submit = () => el().querySelector('form')!.dispatchEvent(new Event('submit'));

  beforeEach(() => {
    fixture = TestBed.createComponent(AreaFormDrawerComponent);
    sent = [];
    fixture.componentInstance.submitForm.subscribe((payload) => sent.push(payload));
  });

  it('abre vacío en cada alta, sin lo escrito en la anterior', async () => {
    await set({ isOpen: true });
    nameInput().value = 'Torre 1';
    nameInput().dispatchEvent(new Event('input'));
    await fixture.whenStable();

    await set({ isOpen: false });
    await set({ isOpen: true, mode: 'create_subarea', parentAreaName: 'Torre 1' });
    expect(nameInput().value).toBe('');
    expect(el().querySelector('label[for=area-name]')?.textContent).toContain('Nombre de la subárea');
  });

  it('la imagen es opcional y solo se envía si cambió', async () => {
    await set({ isOpen: true, mode: 'edit_area', initialData: { name: 'Torre 1', imageUrl: 'http://x/a' } });
    expect(el().querySelector('label[for=area-name]')?.textContent).toContain('Nombre del área');
    submit();
    expect(sent.at(-1)?.image).toBeUndefined();

    button('Quitar')!.click();
    await fixture.whenStable();
    expect(el().querySelector('img')).toBeNull();
    submit();
    expect(sent.at(-1)?.image).toBeNull();
  });
});
