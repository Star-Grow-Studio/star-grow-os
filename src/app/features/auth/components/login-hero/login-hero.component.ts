import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Hero showcase component displayed on the right-hand side of the login screen.
 * Follows Single Responsibility Principle (SRP) by encapsulating promotional graphics
 * and responsive presentation.
 */
@Component({
  selector: 'sg-login-hero',
  templateUrl: './login-hero.component.html',
  styleUrl: './login-hero.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginHeroComponent {}
