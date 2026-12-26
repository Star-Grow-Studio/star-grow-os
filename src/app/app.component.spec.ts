import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SessionService } from '@core/auth/services/session.service';

import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([]), { provide: SessionService, useValue: { backendTenant: () => null } }],
    }).compileComponents();
  });

  it('se crea correctamente', () => {
    const fixture = TestBed.createComponent(AppComponent);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('compone el outlet de rutas y la infraestructura global', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('router-outlet')).toBeTruthy();
    expect(element.querySelector('sg-splash-screen')).toBeTruthy();
    expect(element.querySelector('sg-notification-host')).toBeTruthy();
  });
});
