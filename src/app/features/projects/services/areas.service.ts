import { Injectable, computed, signal } from '@angular/core';
import type {
  AreaDependencyCheck,
  AreaEntity,
  AreaItem,
  AreaSummaryKPIs,
  CreateAreaDto,
  UpdateAreaDto,
} from '../models/area.model';

const DEFAULT_TENANT_ID = 'tenant-nuvoli-01';

/** Semilla inicial de áreas y subáreas para pruebas realistas en proyectos */
const MOCK_AREAS: readonly AreaEntity[] = [
  // Proyecto p-1: Conjunto Residencial Nuvolí 53
  {
    id: 'area-101',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    name: 'Torre Residencial A',
    description: 'Estructura principal de 12 niveles de vivienda unifamiliar y terraza.',
    parentId: null,
    createdAt: '2026-10-02T08:00:00Z',
    updatedAt: '2026-10-02T08:00:00Z',
  },
  {
    id: 'sub-101-1',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    name: 'Lobby y Recepción',
    description: 'Área de control de acceso, paquetería y esclusa de seguridad peatonal.',
    parentId: 'area-101',
    createdAt: '2026-10-03T09:30:00Z',
    updatedAt: '2026-10-03T09:30:00Z',
  },
  {
    id: 'sub-101-2',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    name: 'Piso 1 - Apartamentos 101 a 104',
    description: 'Nivel inferior de apartamentos y ductos de servicios hidrosanitarios.',
    parentId: 'area-101',
    createdAt: '2026-10-04T10:15:00Z',
    updatedAt: '2026-10-04T10:15:00Z',
  },
  {
    id: 'sub-101-3',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    name: 'Piso 2 - Apartamentos 201 a 204',
    description: 'Segundo nivel residencial en fase de vaciado de losa y mampostería.',
    parentId: 'area-101',
    createdAt: '2026-10-04T11:00:00Z',
    updatedAt: '2026-10-04T11:00:00Z',
  },
  {
    id: 'area-102',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    name: 'Zonas Comunes y Recreación',
    description: 'Instalaciones exteriores, parque infantil, casa club y zonas verdes.',
    parentId: null,
    createdAt: '2026-10-05T08:30:00Z',
    updatedAt: '2026-10-05T08:30:00Z',
  },
  {
    id: 'sub-102-1',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    name: 'Piscina y Asoleadero',
    description: 'Vaso de piscina de adultos y niños con cuarto de bombas.',
    parentId: 'area-102',
    createdAt: '2026-10-06T14:20:00Z',
    updatedAt: '2026-10-06T14:20:00Z',
  },
  {
    id: 'sub-102-2',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    name: 'Salón Social',
    description: 'Espacio cerrado con cocina auxiliar y baterías de baños comunitarios.',
    parentId: 'area-102',
    createdAt: '2026-10-06T15:00:00Z',
    updatedAt: '2026-10-06T15:00:00Z',
  },
  {
    id: 'area-103',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    name: 'Sótano y Parqueaderos',
    description: 'Subsuelo técnico para 48 estacionamientos, subestación eléctrica y RAPs.',
    parentId: null,
    createdAt: '2026-10-07T07:45:00Z',
    updatedAt: '2026-10-07T07:45:00Z',
  },
  // Proyecto p-3: Torre Empresarial
  {
    id: 'area-301',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-3',
    name: 'Planta Tipo Oficinas',
    description: 'Pisos del 3 al 10 acondicionados para plantas corporativas abiertas.',
    parentId: null,
    createdAt: '2026-07-05T09:00:00Z',
    updatedAt: '2026-07-05T09:00:00Z',
  },
  // Nota: Proyecto p-2 ("CC Portal Del Prado") inicia con 0 áreas para comprobar estados vacíos.
];

/** Mock de dependencias referenciales en asignaciones y tareas */
const MOCK_AREA_DEPENDENCIES: Record<string, { assignments: number; tasks: number }> = {
  'area-101': { assignments: 4, tasks: 2 },
  'sub-101-1': { assignments: 2, tasks: 1 },
  'sub-101-2': { assignments: 1, tasks: 1 },
  'sub-101-3': { assignments: 1, tasks: 0 },
  'area-102': { assignments: 2, tasks: 1 },
  'sub-102-1': { assignments: 1, tasks: 1 },
  'sub-102-2': { assignments: 0, tasks: 0 }, // Libre para probar eliminación
  'area-103': { assignments: 0, tasks: 0 }, // Libre para probar eliminación directa
};

@Injectable({
  providedIn: 'root',
})
export class AreasService {
  private readonly _areas = signal<readonly AreaEntity[]>(MOCK_AREAS);
  readonly allAreas = this._areas.asReadonly();

  /**
   * Obtiene la lista jerárquica de áreas y subáreas de un proyecto.
   */
  getHierarchyByProject(projectId: string): readonly AreaItem[] {
    const projectAreas = this._areas().filter((a) => a.projectId === projectId);
    const parentAreas = projectAreas.filter((a) => !a.parentId);

    return parentAreas.map((parent) => {
      const subareas = projectAreas
        .filter((child) => child.parentId === parent.id)
        .map((child) => this.mapToItem(child, []));

      return this.mapToItem(parent, subareas);
    });
  }

  /**
   * Obtiene un área específica por su ID.
   */
  getAreaById(id: string): AreaEntity | undefined {
    return this._areas().find((a) => a.id === id);
  }

  /**
   * Calcula los KPIs compactos para la vista de áreas de un proyecto.
   */
  getSummaryKPIs(projectId: string): AreaSummaryKPIs {
    const projectAreas = this._areas().filter((a) => a.projectId === projectId);
    const totalAreas = projectAreas.filter((a) => !a.parentId).length;
    const totalSubareas = projectAreas.filter((a) => !!a.parentId).length;

    return {
      totalAreas,
      totalSubareas,
      totalStructures: projectAreas.length,
    };
  }

  /**
   * Registra una nueva área o subárea con validaciones estrictas.
   */
  createArea(dto: CreateAreaDto): AreaEntity {
    const trimmedName = dto.name.trim();

    if (!trimmedName) {
      throw new Error('El nombre del área es obligatorio.');
    }
    if (trimmedName.length > 160) {
      throw new Error('El nombre no debe superar los 160 caracteres.');
    }

    if (dto.parentId) {
      const parent = this.getAreaById(dto.parentId);
      if (!parent) {
        throw new Error('El área principal especificada no existe.');
      }
      if (parent.projectId !== dto.projectId) {
        throw new Error('La subárea debe pertenecer al mismo proyecto que el área principal.');
      }
      if (parent.parentId) {
        throw new Error('No se admiten subáreas de más de dos niveles de profundidad.');
      }
    }

    const created: AreaEntity = {
      id: `area-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tenantId: DEFAULT_TENANT_ID,
      projectId: dto.projectId,
      name: trimmedName,
      description: dto.description?.trim() || null,
      parentId: dto.parentId || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this._areas.update((current) => [...current, created]);
    return created;
  }

  /**
   * Actualiza el nombre o descripción de un área o subárea existente.
   */
  updateArea(id: string, dto: UpdateAreaDto): AreaEntity {
    const trimmedName = dto.name.trim();

    if (!trimmedName) {
      throw new Error('El nombre del área es obligatorio.');
    }
    if (trimmedName.length > 160) {
      throw new Error('El nombre no debe superar los 160 caracteres.');
    }

    let updatedArea: AreaEntity | undefined;

    this._areas.update((current) =>
      current.map((area) => {
        if (area.id === id) {
          updatedArea = {
            ...area,
            name: trimmedName,
            description: dto.description?.trim() || null,
            updatedAt: new Date().toISOString(),
          };
          return updatedArea;
        }
        return area;
      }),
    );

    if (!updatedArea) {
      throw new Error(`Área con ID ${id} no encontrada.`);
    }

    return updatedArea;
  }

  /**
   * Verifica si un área o subárea puede eliminarse de forma segura.
   */
  checkDependencies(id: string): AreaDependencyCheck {
    const target = this.getAreaById(id);
    if (!target) {
      return {
        canDelete: false,
        subareasCount: 0,
        assignmentsCount: 0,
        tasksCount: 0,
        message: 'El área indicada no existe.',
      };
    }

    // 1. Verificar si tiene subáreas hijas
    const subareas = this._areas().filter((a) => a.parentId === id);
    const subareasCount = subareas.length;

    // 2. Verificar asignaciones y tareas vinculadas
    const deps = MOCK_AREA_DEPENDENCIES[id] || { assignments: 0, tasks: 0 };
    const assignmentsCount = deps.assignments;
    const tasksCount = deps.tasks;

    const hasDependencies = subareasCount > 0 || assignmentsCount > 0 || tasksCount > 0;

    if (hasDependencies) {
      const reasons: string[] = [];
      if (subareasCount > 0) reasons.push(`${subareasCount} subárea(s) vinculada(s)`);
      if (assignmentsCount > 0) reasons.push(`${assignmentsCount} asignación(es) activa(s)`);
      if (tasksCount > 0) reasons.push(`${tasksCount} tarea(s) asociada(s)`);

      return {
        canDelete: false,
        subareasCount,
        assignmentsCount,
        tasksCount,
        message: `No es posible eliminar el área porque contiene dependencias activas: ${reasons.join(', ')}.`,
      };
    }

    return {
      canDelete: true,
      subareasCount: 0,
      assignmentsCount: 0,
      tasksCount: 0,
    };
  }

  /**
   * Elimina un área o subárea garantizando integridad referencial.
   */
  deleteArea(id: string): { success: boolean; message?: string } {
    const check = this.checkDependencies(id);
    if (!check.canDelete) {
      return { success: false, message: check.message };
    }

    this._areas.update((current) => current.filter((a) => a.id !== id));
    return { success: true };
  }

  private mapToItem(entity: AreaEntity, subareas: readonly AreaItem[]): AreaItem {
    const deps = MOCK_AREA_DEPENDENCIES[entity.id] || { assignments: 0, tasks: 0 };

    return {
      ...entity,
      subareas,
      assignmentsCount: deps.assignments,
      tasksCount: deps.tasks,
    };
  }
}
