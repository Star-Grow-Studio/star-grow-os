import { describe, expect, it } from 'vitest';
import { AreasService } from './areas.service';

describe('AreasService', () => {
  it('obtiene la jerarquía de áreas y subáreas de un proyecto', () => {
    const service = new AreasService();
    const hierarchy = service.getHierarchyByProject('p-1');

    expect(hierarchy.length).toBeGreaterThan(0);
    // Cada elemento de primer nivel no debe tener parentId
    expect(hierarchy.every((area) => area.parentId === null)).toBe(true);

    // Debe contener Torre Residencial A con sus subáreas
    const torreA = hierarchy.find((a) => a.name === 'Torre Residencial A');
    expect(torreA).toBeDefined();
    expect(torreA!.subareas.length).toBe(3);
    expect(torreA!.subareas.every((sub) => sub.parentId === torreA!.id)).toBe(true);
  });

  it('calcula los KPIs correctamente', () => {
    const service = new AreasService();
    const kpis = service.getSummaryKPIs('p-1');

    expect(kpis.totalAreas).toBe(3); // Torre A, Zonas Comunes, Sótano
    expect(kpis.totalSubareas).toBe(5);
    expect(kpis.totalStructures).toBe(8);
  });

  it('un proyecto sin áreas retorna jerarquía vacía y KPIs en cero', () => {
    const service = new AreasService();
    const hierarchy = service.getHierarchyByProject('p-2');
    const kpis = service.getSummaryKPIs('p-2');

    expect(hierarchy.length).toBe(0);
    expect(kpis.totalAreas).toBe(0);
    expect(kpis.totalSubareas).toBe(0);
    expect(kpis.totalStructures).toBe(0);
  });

  it('crea un área principal correctamente', () => {
    const service = new AreasService();
    const created = service.createArea({
      projectId: 'p-2',
      name: 'Sector Comercial 1',
      description: 'Locales de primera línea',
    });

    expect(created.id).toBeDefined();
    expect(created.name).toBe('Sector Comercial 1');
    expect(created.parentId).toBeNull();

    const hierarchy = service.getHierarchyByProject('p-2');
    expect(hierarchy.length).toBe(1);
    expect(hierarchy[0].name).toBe('Sector Comercial 1');
  });

  it('crea una subárea asignando correctamente el parentId', () => {
    const service = new AreasService();
    const parent = service.createArea({
      projectId: 'p-2',
      name: 'Pabellón Central',
    });

    const subarea = service.createArea({
      projectId: 'p-2',
      name: 'Pasillo A',
      parentId: parent.id,
    });

    expect(subarea.parentId).toBe(parent.id);

    const hierarchy = service.getHierarchyByProject('p-2');
    expect(hierarchy.length).toBe(1);
    expect(hierarchy[0].subareas.length).toBe(1);
    expect(hierarchy[0].subareas[0].name).toBe('Pasillo A');
  });

  it('falla si el nombre está vacío o supera 160 caracteres', () => {
    const service = new AreasService();

    expect(() =>
      service.createArea({ projectId: 'p-1', name: '   ' }),
    ).toThrow('El nombre del área es obligatorio');

    expect(() =>
      service.createArea({ projectId: 'p-1', name: 'A'.repeat(161) }),
    ).toThrow('160 caracteres');
  });

  it('impide eliminar un área si contiene subáreas hijas', () => {
    const service = new AreasService();
    const check = service.checkDependencies('area-101'); // Torre A tiene 3 subáreas

    expect(check.canDelete).toBe(false);
    expect(check.subareasCount).toBe(3);
    expect(check.message).toContain('subárea(s) vinculada(s)');

    const deleteResult = service.deleteArea('area-101');
    expect(deleteResult.success).toBe(false);
  });

  it('permite eliminar un área o subárea sin dependencias activas', () => {
    const service = new AreasService();

    // sub-102-2 ("Salón Social") tiene 0 asignaciones y 0 tareas en el mock
    const check = service.checkDependencies('sub-102-2');
    expect(check.canDelete).toBe(true);

    const result = service.deleteArea('sub-102-2');
    expect(result.success).toBe(true);

    // Debe haber desaparecido de la lista
    const found = service.getAreaById('sub-102-2');
    expect(found).toBeUndefined();
  });
});
