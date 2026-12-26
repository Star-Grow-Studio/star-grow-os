import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ThemeService } from '@core/theme/services/theme.service';

import type { Appearance } from '../../models/settings.model';
import { fakeThemeService } from '../../testing/settings-fakes';
import { AppearanceSettingsComponent, PLATFORM_PRIMARY } from './appearance-settings.component';

function setup(appearance: Appearance = { primaryColor: null, themeMode: 'system' }) {
  TestBed.configureTestingModule({ providers: [{ provide: ThemeService, useValue: fakeThemeService() }] });
  const fixture = TestBed.createComponent(AppearanceSettingsComponent);
  fixture.componentRef.setInput('appearance', appearance);
  fixture.componentRef.setInput('canEdit', true);
  fixture.detectChanges();
  return fixture.componentInstance;
}

describe('AppearanceSettingsComponent', () => {
  it('sin color propio muestra el de la plataforma y no hay cambios', () => {
    const component = setup();
    expect(component.color()).toBe(PLATFORM_PRIMARY);
    expect(component.dirty()).toBe(false);
  });

  it('guarda el color y el tema elegidos', () => {
    const component = setup();
    const saved: Appearance[] = [];
    component.save.subscribe((value) => saved.push(value));

    component.setColor('#0f766e');
    component.setTheme('dark');
    expect(component.dirty()).toBe(true);
    component.submit();

    expect(saved).toEqual([{ primaryColor: '#0F766E', themeMode: 'dark' }]);
  });

  it('volver al color de la plataforma se guarda como «sin color propio»', () => {
    const component = setup({ primaryColor: '#DC2626', themeMode: 'light' });
    component.setColor(PLATFORM_PRIMARY);
    expect(component.draft().primaryColor).toBeNull();
  });

  it('avisa cuando el color se distingue poco sobre fondo claro', () => {
    const component = setup();
    component.setColor('#FDE68A');
    expect(component.lowContrast()).toBe(true);
    component.setColor('#0F766E');
    expect(component.lowContrast()).toBe(false);
  });
});
