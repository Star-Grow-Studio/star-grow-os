import type { NavItem } from '@shared/models/navigation.model';

import { findNavItem, flattenNavItems, isNavItemActive, normalizeUrl } from './navigation.util';

const DASHBOARD: NavItem = {
  id: 'dashboard',
  label: 'Panel',
  route: '/app/dashboard',
  icon: 'dashboard',
  exact: true,
};

const PROJECTS: NavItem = {
  id: 'projects',
  label: 'Proyectos',
  route: '/app/projects',
  icon: 'folder',
};

const SETTINGS: NavItem = {
  id: 'settings',
  label: 'Configuración',
  route: '/app/settings',
  icon: 'settings',
  children: [
    { id: 'brand', label: 'Marca', route: '/app/settings/brand', icon: 'palette' },
    { id: 'team', label: 'Equipo', route: '/app/settings/team', icon: 'users' },
  ],
};

const ITEMS: readonly NavItem[] = [DASHBOARD, PROJECTS, SETTINGS];

describe('normalizeUrl', () => {
  it('descarta query, fragmento y barra final', () => {
    expect(normalizeUrl('/app/projects?page=2#lista')).toBe('/app/projects');
    expect(normalizeUrl('/app/projects/')).toBe('/app/projects');
  });

  it('mantiene la raíz', () => {
    expect(normalizeUrl('/')).toBe('/');
  });
});

describe('isNavItemActive', () => {
  it('con `exact` sólo coincide la ruta literal', () => {
    expect(isNavItemActive(DASHBOARD, '/app/dashboard')).toBe(true);
    expect(isNavItemActive(DASHBOARD, '/app/dashboard/detalle')).toBe(false);
  });

  it('sin `exact` incluye las vistas hijas de la sección', () => {
    expect(isNavItemActive(PROJECTS, '/app/projects')).toBe(true);
    expect(isNavItemActive(PROJECTS, '/app/projects/123')).toBe(true);
    expect(isNavItemActive(PROJECTS, '/app/employees')).toBe(false);
  });

  it('un ítem contenedor se activa con cualquiera de sus hijos', () => {
    expect(isNavItemActive(SETTINGS, '/app/settings/brand')).toBe(true);
    expect(isNavItemActive(SETTINGS, '/app/settings')).toBe(true);
    expect(isNavItemActive(SETTINGS, '/app/reports')).toBe(false);
  });

  it('soporta activación con queryParams específicos', () => {
    const ADD_AREA: NavItem = {
      id: 'projects-add-area',
      label: 'Agregar área',
      route: '/app/projects/p-1/areas',
      queryParams: { action: 'new-area' },
      icon: 'plus',
    };
    const AREAS: NavItem = {
      id: 'projects-areas',
      label: 'Áreas y subáreas',
      route: '/app/projects/p-1/areas',
      icon: 'layers',
    };

    expect(isNavItemActive(ADD_AREA, '/app/projects/p-1/areas?action=new-area')).toBe(true);
    expect(isNavItemActive(ADD_AREA, '/app/projects/p-1/areas')).toBe(false);
    expect(isNavItemActive(AREAS, '/app/projects/p-1/areas')).toBe(true);
    expect(isNavItemActive(AREAS, '/app/projects/p-1/areas?action=new-area')).toBe(false);
  });

  it('separa correctamente Asignaciones de Cartera de Tareas Recurrentes', () => {
    const PORTFOLIO: NavItem = {
      id: 'assignments-portfolio',
      label: 'Asignaciones de Cartera',
      route: '/app/assignments',
      icon: 'clipboard',
      exact: true,
    };
    const RECURRENT: NavItem = {
      id: 'assignments-recurrent',
      label: 'Tareas Recurrentes',
      route: '/app/assignments/recurrent',
      icon: 'repeat',
      exact: true,
    };

    expect(isNavItemActive(PORTFOLIO, '/app/assignments')).toBe(true);
    expect(isNavItemActive(PORTFOLIO, '/app/assignments/asg-204')).toBe(true);
    expect(isNavItemActive(PORTFOLIO, '/app/assignments/recurrent')).toBe(false);
    expect(isNavItemActive(RECURRENT, '/app/assignments/recurrent')).toBe(true);
    expect(isNavItemActive(RECURRENT, '/app/assignments')).toBe(false);
  });
});

describe('flattenNavItems', () => {
  it('aplana el árbol en profundidad, el padre antes que los hijos', () => {
    expect(flattenNavItems(ITEMS).map((item) => item.id)).toEqual([
      'dashboard',
      'projects',
      'settings',
      'brand',
      'team',
    ]);
  });
});

describe('findNavItem', () => {
  it('encuentra un ítem anidado', () => {
    expect(findNavItem(ITEMS, 'team')?.route).toBe('/app/settings/team');
  });

  it('devuelve `null` si no existe', () => {
    expect(findNavItem(ITEMS, 'reports')).toBeNull();
  });
});
