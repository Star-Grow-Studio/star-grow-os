import { Injectable, inject, signal } from '@angular/core';
import { map, tap, type Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';
import { ApiService } from '@core/http/api.service';

import type {
  AreaDependencyCheck,
  AreaItem,
  AreaRecord,
  AreaSummaryKPIs,
  CreateAreaDto,
  UpdateAreaDto,
} from '../models/area.model';

export interface AreaOption {
  readonly value: string;
  readonly label: string;
}

/** Los errores de escritura los explica quien llama. */
const SILENT = { silentError: true } as const;

type AreaResponse = Omit<AreaRecord, 'tenantId' | 'assignmentsCount' | 'tasksCount'>;

/** Áreas y subáreas: llamadas a `api-stos` y estado de las ya cargadas. */
@Injectable({ providedIn: 'root' })
export class AreasService {
  private readonly api = inject(ApiService);
  private readonly config = inject(AppConfigService);
  private readonly _areas = signal<readonly AreaRecord[]>([]);

  load(projectId: string): Observable<readonly AreaRecord[]> {
    return this.api.get<AreaResponse[]>(API_ROUTES.projects.areas(projectId)).pipe(
      map((areas) => areas.map((area) => this.toRecord(area))),
      tap((areas) =>
        this._areas.update((all) => [...all.filter((a) => a.projectId !== projectId), ...areas]),
      ),
    );
  }

  createArea({ projectId, ...body }: CreateAreaDto): Observable<AreaRecord> {
    return this.api
      .post<AreaResponse>(API_ROUTES.projects.areas(projectId), body, SILENT)
      .pipe(
        map((area) => this.toRecord(area)),
        tap((area) => this._areas.update((all) => [...all, area])),
      );
  }

  updateArea(projectId: string, id: string, dto: UpdateAreaDto): Observable<AreaRecord> {
    return this.api
      .patch<AreaResponse>(API_ROUTES.projects.area(projectId, id), dto, SILENT)
      .pipe(
        map((area) => this.toRecord(area)),
        tap((area) => this.replace(area)),
      );
  }

  /** Pone la imagen del área o reemplaza la que tenía. */
  setImage(projectId: string, id: string, image: Blob): Observable<AreaRecord> {
    const body = new FormData();
    body.append('file', image, 'area.webp');
    return this.api.put<AreaResponse>(API_ROUTES.projects.areaImage(projectId, id), body, SILENT).pipe(
      map((area) => this.toRecord(area)),
      tap((area) => this.replace(area)),
    );
  }

  removeImage(projectId: string, id: string): Observable<AreaRecord> {
    return this.api.delete<AreaResponse>(API_ROUTES.projects.areaImage(projectId, id), SILENT).pipe(
      map((area) => this.toRecord(area)),
      tap((area) => this.replace(area)),
    );
  }

  deleteArea(projectId: string, id: string): Observable<void> {
    return this.api
      .delete(API_ROUTES.projects.area(projectId, id), SILENT)
      .pipe(tap(() => this._areas.update((all) => all.filter((a) => a.id !== id))));
  }

  getHierarchyByProject(projectId: string): readonly AreaItem[] {
    const areas = this.ofProject(projectId);
    return areas
      .filter((a) => !a.parentId)
      .map((parent) => ({
        ...parent,
        subareas: areas.filter((c) => c.parentId === parent.id).map((c) => ({ ...c, subareas: [] })),
      }));
  }

  /** Áreas y subáreas en orden jerárquico, para selectores. */
  optionsOf(projectId: string): readonly AreaOption[] {
    return this.getHierarchyByProject(projectId).flatMap((area) => [
      { value: area.id, label: area.name },
      ...area.subareas.map((sub) => ({ value: sub.id, label: `${area.name} › ${sub.name}` })),
    ]);
  }

  getAreaById(id: string): AreaRecord | undefined {
    return this._areas().find((a) => a.id === id);
  }

  getSummaryKPIs(projectId: string): AreaSummaryKPIs {
    const areas = this.ofProject(projectId);
    const totalAreas = areas.filter((a) => !a.parentId).length;
    return { totalAreas, totalSubareas: areas.length - totalAreas, totalStructures: areas.length };
  }

  /** Las fotos no impiden borrar: pasan a ser fotos generales del proyecto. */
  checkDependencies(id: string): AreaDependencyCheck {
    const target = this.getAreaById(id);
    const subareasCount = this._areas().filter((a) => a.parentId === id).length;
    const assignmentsCount = target?.assignmentsCount ?? 0;
    const tasksCount = target?.tasksCount ?? 0;

    const reasons: string[] = [];
    if (subareasCount > 0) reasons.push(`${subareasCount} subárea(s) vinculada(s)`);
    if (assignmentsCount > 0) reasons.push(`${assignmentsCount} asignación(es) activa(s)`);
    if (tasksCount > 0) reasons.push(`${tasksCount} tarea(s) asociada(s)`);

    let message: string | undefined;
    if (!target) message = 'El área indicada no existe.';
    else if (reasons.length) {
      message = `No es posible eliminar el área porque contiene dependencias activas: ${reasons.join(', ')}.`;
    }

    return { canDelete: !message, subareasCount, assignmentsCount, tasksCount, message };
  }

  private ofProject(projectId: string): readonly AreaRecord[] {
    return this._areas().filter((a) => a.projectId === projectId);
  }

  private replace(area: AreaRecord): void {
    this._areas.update((all) => all.map((a) => (a.id === area.id ? area : a)));
  }

  /** La API aún no tiene asignaciones ni tareas: esos conteos llegan en cero. */
  private toRecord(area: AreaResponse): AreaRecord {
    return {
      ...area,
      tenantId: '',
      assignmentsCount: 0,
      tasksCount: 0,
      // Llega relativa a la raíz de la API.
      imageUrl: area.imageUrl ? this.config.apiUrlFor(area.imageUrl) : null,
    };
  }
}
