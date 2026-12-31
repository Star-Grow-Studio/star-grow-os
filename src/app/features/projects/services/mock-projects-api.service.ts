import { Injectable, inject } from '@angular/core';
import { of, throwError, type Observable } from 'rxjs';

import { StorageService, STORAGE_KEYS } from '@core/storage';
import { createAppError } from '@shared/models/app-error.model';

import {
  type ArchivedProject,
  type CreateProjectInput,
  type ProjectFacets,
  type ProjectItem,
  type ProjectListQuery,
  type ProjectPage,
  type ProjectStatus,
  type ProjectsSummary,
  type UpdateProjectInput,
} from '../models/project.model';
import { PROJECT_EMAIL_PATTERN } from '../models/project.rules';
import { isoToDate } from '../utils/project-dates.util';
import { ProjectsApi } from './projects-api';
import { PROJECTS_SEED } from './projects-seed.data';

/**
 * Implementación en memoria del puerto de proyectos (`useMockProjects`).
 * Reproduce las reglas del backend (filtros, orden, paginación, código único,
 * rango de fechas) para que la interfaz se comporte igual con o sin API.
 * El portafolio se conserva en el almacenamiento local entre recargas.
 */
@Injectable()
export class MockProjectsApi extends ProjectsApi {
  private readonly storage = inject(StorageService, { optional: true });
  private projects: ProjectItem[] = this.load();

  override list(query: ProjectListQuery): Observable<ProjectPage> {
    const matching = sortProjects(this.projects.filter(matches(query)), query);
    const items = matching.slice(query.offset, query.offset + query.limit);
    return of({ items, total: matching.length, limit: query.limit, offset: query.offset });
  }

  override get(id: string): Observable<ProjectItem> {
    const project = this.projects.find((p) => p.id === id);
    return project ? of(project) : throwError(() => notFound());
  }

  override create(input: CreateProjectInput): Observable<ProjectItem> {
    const invalid = validateRange(input.startDate, input.endDate) ?? validateEmail(input.ownerEmail);
    if (invalid) return throwError(() => invalid);
    if (this.codeTaken(input.code)) return throwError(() => duplicateCode());

    const created: ProjectItem = {
      id: `p-${Date.now().toString(36)}`,
      code: input.code,
      name: input.name,
      client: input.client,
      owner: input.owner,
      ownerEmail: cleanEmail(input.ownerEmail) ?? undefined,
      status: input.status ?? 'in_progress',
      progress: input.progress ?? 0,
      startDate: input.startDate,
      endDate: input.endDate,
      description: input.description,
    };
    this.projects = [created, ...this.projects];
    this.persist();
    return of(created);
  }

  override update(id: string, input: UpdateProjectInput): Observable<ProjectItem> {
    const current = this.projects.find((p) => p.id === id);
    if (!current) return throwError(() => notFound());

    const { description, ownerEmail, ...rest } = input;
    const next: ProjectItem = {
      ...current,
      ...definedOnly(rest),
      ...(rest.progressManual === false ? { progress: current.progressAuto ?? 0 } : {}),
      ...(description === undefined ? {} : { description: description ?? undefined }),
      ...(ownerEmail === undefined ? {} : { ownerEmail: cleanEmail(ownerEmail) ?? undefined }),
    };
    const invalid = validateRange(next.startDate, next.endDate) ?? validateEmail(ownerEmail);
    if (invalid) return throwError(() => invalid);
    if (this.codeTaken(next.code, id)) return throwError(() => duplicateCode());

    this.projects = this.projects.map((p) => (p.id === id ? next : p));
    this.persist();
    return of(next);
  }

  override archive(id: string): Observable<ArchivedProject> {
    if (!this.projects.some((p) => p.id === id)) return throwError(() => notFound());
    this.projects = this.projects.filter((p) => p.id !== id);
    this.persist();
    return of({ id, archivedAt: new Date().toISOString() });
  }

  override summary(): Observable<ProjectsSummary> {
    const byStatus: Record<ProjectStatus, number> = {
      in_progress: 0,
      completed: 0,
      not_started: 0,
      cancelled: 0,
    };
    for (const project of this.projects) byStatus[project.status] += 1;

    const total = this.projects.length;
    return of({
      total,
      completed: byStatus.completed,
      completedPercentage: total ? Math.round((byStatus.completed / total) * 100) : 0,
      attention: this.projects.filter(hasOverdueWork).length,
      byStatus,
    });
  }

  override facets(): Observable<ProjectFacets> {
    const distinct = (pick: (p: ProjectItem) => string) =>
      [...new Set(this.projects.map(pick))].sort((a, b) => a.localeCompare(b, 'es'));
    return of({ clients: distinct((p) => p.client), owners: distinct((p) => p.owner) });
  }

  private codeTaken(code: string, exceptId?: string): boolean {
    const wanted = code.toLowerCase();
    return this.projects.some((p) => p.id !== exceptId && p.code.toLowerCase() === wanted);
  }

  private load(): ProjectItem[] {
    const stored = this.storage?.read<readonly ProjectItem[]>(STORAGE_KEYS.projects);
    const isValid =
      Array.isArray(stored) &&
      stored.length > 0 &&
      // Descarta datos del formato anterior (fechas como "02 Octubre, 2026").
      stored.every((p) => typeof p?.id === 'string' && isoToDate(p.startDate) !== null);
    return [...(isValid ? stored : PROJECTS_SEED)];
  }

  private persist(): void {
    this.storage?.write(STORAGE_KEYS.projects, this.projects);
  }
}

function hasOverdueWork({ status, tasks }: ProjectItem): boolean {
  const today = new Date().toLocaleDateString('en-CA');
  return (
    (status === 'in_progress' || status === 'not_started') &&
    !!tasks?.some((task) => task.status !== 'completed' && task.dueDate < today)
  );
}

function matches(query: ProjectListQuery): (project: ProjectItem) => boolean {
  const search = query.search?.trim().toLowerCase();
  const client = query.client?.trim().toLowerCase();
  const owner = query.owner?.trim().toLowerCase();
  return (p) =>
    (!query.status || p.status === query.status) &&
    (!client || p.client.toLowerCase() === client) &&
    (!owner || p.owner.toLowerCase() === owner) &&
    (!search ||
      p.code.toLowerCase().includes(search) ||
      p.name.toLowerCase().includes(search) ||
      p.client.toLowerCase().includes(search));
}

/** Sin `sortBy` se conserva el orden de inserción (lo más reciente primero). */
function sortProjects(items: ProjectItem[], query: ProjectListQuery): ProjectItem[] {
  const field = query.sortBy;
  if (!field || field === 'createdAt') {
    return query.sortDir === 'asc' ? [...items].reverse() : items;
  }
  const direction = query.sortDir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const left = a[field];
    const right = b[field];
    const order =
      typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'es');
    return order * direction;
  });
}

function definedOnly<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** Igual que el backend: sin espacios y en minúsculas; vacío = sin correo. */
function cleanEmail(email: string | null | undefined): string | null {
  const cleaned = email?.trim().toLowerCase();
  return cleaned ? cleaned : null;
}

function validateEmail(email: string | null | undefined) {
  const cleaned = cleanEmail(email);
  return cleaned && !PROJECT_EMAIL_PATTERN.test(cleaned)
    ? createAppError({ kind: 'validation', userMessage: 'ownerEmail must be an email' })
    : null;
}

function validateRange(startDate: string, endDate: string) {
  if (!isoToDate(startDate) || !isoToDate(endDate)) {
    return createAppError({
      kind: 'validation',
      userMessage: 'Las fechas deben tener formato YYYY-MM-DD y ser válidas',
    });
  }
  return endDate < startDate
    ? createAppError({
        kind: 'validation',
        userMessage: 'La fecha de fin no puede ser anterior a la fecha de inicio',
      })
    : null;
}

const notFound = () =>
  createAppError({ kind: 'not-found', userMessage: 'Proyecto no encontrado', status: 404 });

const duplicateCode = () =>
  createAppError({
    kind: 'conflict',
    userMessage: 'Ya existe un proyecto con ese código en este tenant',
    status: 409,
  });
