import '@angular/compiler';
import type { Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProjectNavigationCoordinator } from './project-navigation-coordinator.service';

describe('ProjectNavigationCoordinator', () => {
  let coordinator: ProjectNavigationCoordinator;
  let routerMock: { url: string; navigate: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    routerMock = {
      url: '/app/dashboard',
      navigate: vi.fn(),
    };

    coordinator = new ProjectNavigationCoordinator();
    coordinator.setRouter(routerMock as unknown as Router);
  });

  describe('getActiveProjectId', () => {
    it('detecta proyecto en ruta de detalle /app/projects/:id', () => {
      routerMock.url = '/app/projects/p-1042';
      expect(coordinator.getActiveProjectId()).toBe('p-1042');
    });

    it('detecta proyecto en ruta de áreas /app/projects/:id/areas', () => {
      routerMock.url = '/app/projects/p-2/areas?action=new-area';
      expect(coordinator.getActiveProjectId()).toBe('p-2');
    });

    it('devuelve null cuando la ruta es /app/projects/new', () => {
      routerMock.url = '/app/projects/new';
      expect(coordinator.getActiveProjectId()).toBeNull();
    });

    it('devuelve null cuando no hay proyecto abierto (dashboard, listado, etc.)', () => {
      routerMock.url = '/app/projects';
      expect(coordinator.getActiveProjectId()).toBeNull();

      routerMock.url = '/app/dashboard';
      expect(coordinator.getActiveProjectId()).toBeNull();
    });
  });

  describe('handleAreasNavigation', () => {
    it('si hay un proyecto abierto navega directo a sus áreas', () => {
      routerMock.url = '/app/projects/p-5';
      coordinator.handleAreasNavigation('view-areas');

      expect(routerMock.navigate).toHaveBeenCalledWith(['/app/projects', 'p-5', 'areas']);
      expect(coordinator.isPickerOpen()).toBe(false);
    });

    it('si hay un proyecto abierto y es create-area navega con action=new-area', () => {
      routerMock.url = '/app/projects/p-5';
      coordinator.handleAreasNavigation('create-area');

      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/app/projects', 'p-5', 'areas'],
        { queryParams: { action: 'new-area' } },
      );
      expect(coordinator.isPickerOpen()).toBe(false);
    });

    it('si no hay ningún proyecto abierto abre la modal de selección', () => {
      routerMock.url = '/app/dashboard';
      coordinator.handleAreasNavigation('view-areas');

      expect(routerMock.navigate).not.toHaveBeenCalled();
      expect(coordinator.isPickerOpen()).toBe(true);
      expect(coordinator.pickerTargetAction()).toBe('view-areas');
    });
  });

  describe('selectProject', () => {
    it('cierra modal y navega hacia el proyecto seleccionado para view-areas', () => {
      coordinator.openPicker('view-areas');
      coordinator.selectProject('p-3');

      expect(coordinator.isPickerOpen()).toBe(false);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/app/projects', 'p-3', 'areas']);
    });

    it('cierra modal y navega hacia el proyecto seleccionado para create-area', () => {
      coordinator.openPicker('create-area');
      coordinator.selectProject('p-3');

      expect(coordinator.isPickerOpen()).toBe(false);
      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/app/projects', 'p-3', 'areas'],
        { queryParams: { action: 'new-area' } },
      );
    });
  });
});
