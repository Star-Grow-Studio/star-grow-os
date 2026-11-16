import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';

import { IconComponent } from '@shared/components/icon/icon.component';
import { TooltipDirective } from '@shared/directives/tooltip.directive';
import type { NavItem } from '@shared/models/navigation.model';
import { isNavItemActive } from '@shared/utils/navigation.util';
import { ProjectNavigationCoordinator } from '@features/projects/services/project-navigation-coordinator.service';

/**
 * Lista de navegación reutilizable (sidebar de tenant y de plataforma).
 *
 * Es puramente presentacional: recibe los ítems ya filtrados por quien la usa
 * (rol, permisos y módulos se resuelven fuera).
 *
 * El estado activo se deriva siempre de la URL del router —nunca de un estado
 * propio de la interfaz— y un ítem contenedor se resalta cuando lo está
 * cualquiera de sus hijos. En modo `collapsed` sólo se ven los iconos, con el
 * nombre como tooltip; activar un contenedor pide expandir el sidebar para
 * poder mostrar sus subsecciones.
 */
@Component({
  selector: 'sg-nav-menu',
  imports: [IconComponent, RouterLink, TooltipDirective],
  templateUrl: './nav-menu.component.html',
  styleUrl: './nav-menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavMenuComponent {
  private readonly router = inject(Router);
  private readonly projectCoordinator = inject(ProjectNavigationCoordinator, { optional: true });

  readonly items = input.required<readonly NavItem[]>();
  readonly ariaLabel = input<string | undefined>();
  /** Modo rail: sólo iconos y tooltip. Lo decide el sidebar (sólo en escritorio). */
  readonly collapsed = input(false);

  /** Se emite al activar un destino (permite cerrar el drawer en móvil). */
  readonly navigated = output<NavItem>();
  /** Se emite cuando el ítem activado necesita el sidebar expandido. */
  readonly expandRequested = output<void>();

  /** URL activa. Es la fuente de verdad del estado activo. */
  private readonly activeUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Ramas desplegadas explícitamente por el usuario. */
  private readonly expandedIds = signal<readonly string[]>([]);

  constructor() {
    // Al entrar en una sección, su rama queda desplegada sin intervención del
    // usuario: la URL manda también aquí.
    effect(() => {
      const url = this.activeUrl();
      const activeBranches = this.items()
        .filter((item) => hasChildren(item) && isNavItemActive(item, url))
        .map((item) => item.id);

      if (activeBranches.length > 0) {
        this.expandedIds.update((ids) => [...new Set([...ids, ...activeBranches])]);
      }
    });
  }

  protected isActive(item: NavItem): boolean {
    return isNavItemActive(item, this.activeUrl());
  }

  protected hasChildren(item: NavItem): boolean {
    return hasChildren(item);
  }

  protected isBranchOpen(item: NavItem): boolean {
    return this.expandedIds().includes(item.id);
  }

  protected activateParent(item: NavItem): void {
    if (this.collapsed()) {
      // En rail la etiqueta no cabe: se expande el sidebar y se abre la rama.
      this.expandRequested.emit();
      this.expandBranch(item.id);

      return;
    }

    this.expandedIds.update((ids) =>
      ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id],
    );
  }

  protected notifyNavigation(item: NavItem): void {
    this.navigated.emit(item);
  }

  protected handleActionClick(item: NavItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.notifyNavigation(item);

    if (item.action === 'projects-areas') {
      this.projectCoordinator?.handleAreasNavigation('view-areas');
    } else if (item.action === 'projects-add-area') {
      this.projectCoordinator?.handleAreasNavigation('create-area');
    }
  }

  private expandBranch(id: string): void {
    this.expandedIds.update((ids) => (ids.includes(id) ? ids : [...ids, id]));
  }
}

/** `true` si el ítem contiene subsecciones. */
function hasChildren(item: NavItem): boolean {
  return (item.children?.length ?? 0) > 0;
}
