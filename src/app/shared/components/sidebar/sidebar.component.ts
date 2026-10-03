import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';

import { AvatarComponent } from '@shared/components/avatar/avatar.component';
import { BrandLogoComponent } from '@shared/components/brand-logo/brand-logo.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { NavMenuComponent } from '@shared/components/nav-menu/nav-menu.component';
import type { NavItem } from '@shared/models/navigation.model';

const NO_SCROLL_CLASS = 'sg-no-scroll';

/**
 * Barra lateral de navegación del shell de aplicación.
 *
 * Tiene dos comportamientos según el ancho:
 * - Móvil/tablet: drawer superpuesto con fondo oscurecido que se cierra al
 *   navegar, al pulsar fuera o con `Escape`. Mientras está abierto se bloquea el
 *   scroll del fondo.
 * - Escritorio: columna fija que puede reducirse a un rail de iconos
 *   (`collapsed`), con transición de ancho y tooltips en la navegación.
 *
 * El estado (abierto, colapsado) lo controla el layout: el sidebar sólo lo
 * refleja y comunica las intenciones del usuario.
 */
@Component({
  selector: 'sg-sidebar',
  imports: [AvatarComponent, BrandLogoComponent, IconComponent, NavMenuComponent],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  host: { '(keydown.escape)': 'handleEscape()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
  private readonly document = inject(DOCUMENT);

  /** Drawer visible (móvil). */
  readonly open = input(false);
  /** Preferencia de rail (escritorio). */
  readonly collapsed = input(false);
  readonly collapsible = input(true);

  readonly brandName = input.required<string>();
  readonly logoUrl = input<string | undefined>();
  /** Color de marca del tenant para el monograma. */
  readonly brandColor = input<string | undefined>();
  readonly items = input.required<readonly NavItem[]>();
  readonly ariaLabel = input<string | undefined>();

  readonly userName = input.required<string>();
  /** Segunda línea del pie (rol, contexto). */
  readonly userMeta = input<string | undefined>();
  readonly userAvatarUrl = input<string | undefined>();

  /** Se emite al cerrar el drawer (backdrop, navegación o `Escape`). */
  readonly closed = output<void>();
  readonly collapsedChange = output<boolean>();

  /**
   * El rail sólo aplica en escritorio y con el drawer cerrado: en móvil el
   * sidebar siempre se muestra expandido para que la navegación sea legible.
   */
  protected readonly rail = computed(
    () => this.collapsible() && this.collapsed() && !this.open(),
  );

  constructor() {
    const destroyRef = inject(DestroyRef);

    // Con el drawer abierto el contenido de fondo no debe desplazarse.
    effect(() => {
      this.document.body.classList.toggle(NO_SCROLL_CLASS, this.open());
    });
    destroyRef.onDestroy(() => this.document.body.classList.remove(NO_SCROLL_CLASS));
  }

  protected handleEscape(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }

  protected toggleCollapsed(): void {
    this.collapsedChange.emit(!this.collapsed());
  }
}
