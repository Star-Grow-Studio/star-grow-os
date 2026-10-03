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
