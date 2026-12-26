import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { SplashScreenComponent, type SplashCompany } from './splash-screen.component';

const render = (company: SplashCompany | null) => {
  const fixture = TestBed.createComponent(SplashScreenComponent);
  fixture.componentRef.setInput('company', company);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
};

describe('SplashScreenComponent', () => {
  it('muestra el logo y el nombre de la empresa', () => {
    const root = render({ name: 'Nuvoli', logoUrl: 'data:image/png;base64,A' });
    expect(root.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,A');
    expect(root.textContent).toContain('Nuvoli');
  });

  it('sin logo muestra solo el nombre, y sin empresa solo la carga', () => {
    const named = render({ name: 'Nuvoli', logoUrl: null });
    expect(named.querySelector('img')).toBeNull();
    expect(named.textContent).toContain('Nuvoli');
    expect(render(null).querySelector('.splash-screen__name')).toBeNull();
  });

  it('si el logo no carga, lo oculta', () => {
    const image = render({ name: 'Nuvoli', logoUrl: 'https://x.test/logo.png' }).querySelector('img')!;
    image.dispatchEvent(new Event('error'));
    expect(image.hidden).toBe(true);
  });
});
