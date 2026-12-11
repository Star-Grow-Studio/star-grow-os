import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

import { IconComponent } from '@shared/components/icon/icon.component';

import type { AreaItem } from '../../models/area.model';
import type { ProjectPhoto } from '../../models/project.model';

/** Bloque de la galería. `id: ''` = fotos sin área. */
export interface PhotoGroup {
  readonly id: string;
  readonly name: string;
  /** Fotos asignadas directamente a esta ubicación. */
  readonly photos: readonly ProjectPhoto[];
  /** Incluye las de sus subáreas. */
  readonly total: number;
  readonly subgroups: readonly PhotoGroup[];
}

export interface PhotoUploadRequest {
  readonly areaId: string | null;
  /** Archivos arrastrados sobre una ubicación. */
  readonly files: readonly File[];
}

/** Agrupa las fotos según la jerarquía; las de un área inexistente quedan como generales. */
export function groupPhotos(
  areas: readonly AreaItem[],
  photos: readonly ProjectPhoto[],
): readonly PhotoGroup[] {
  const known = new Set(areas.flatMap((a) => [a.id, ...a.subareas.map((s) => s.id)]));
  const of = (id: string) => photos.filter((p) => p.areaId === id);

  const groups: PhotoGroup[] = areas.map((area) => {
    const subgroups = area.subareas.map((sub) => {
      const own = of(sub.id);
      return { id: sub.id, name: sub.name, photos: own, total: own.length, subgroups: [] };
    });
    const own = of(area.id);
    const total = subgroups.reduce((sum, g) => sum + g.total, own.length);
    return { id: area.id, name: area.name, photos: own, total, subgroups };
  });

  const rest = photos.filter((p) => !p.areaId || !known.has(p.areaId));
  if (rest.length) {
    groups.push({ id: '', name: 'Fotos generales', photos: rest, total: rest.length, subgroups: [] });
  }
  return groups;
}

/** Galería de fotos por área y subárea, con selección para mover y arrastre para subir. */
@Component({
  selector: 'sg-project-photo-gallery',
  standalone: true,
  imports: [IconComponent, NgTemplateOutlet],
  templateUrl: './project-photo-gallery.component.html',
  styleUrl: './project-photo-gallery.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectPhotoGalleryComponent {
  readonly groups = input.required<readonly PhotoGroup[]>();
  /** Sin áreas creadas se muestra una sola cuadrícula, sin encabezados ni selección. */
  readonly hasAreas = input(false);
  /** Solo consulta: sin subir, mover ni eliminar. */
  readonly readonly = input(false);
  /** Ubicación a la que llevar al usuario al entrar. */
  readonly focusAreaId = input<string | null>(null);

  readonly upload = output<PhotoUploadRequest>();
  readonly open = output<ProjectPhoto>();
  readonly remove = output<ProjectPhoto>();
  readonly move = output<readonly ProjectPhoto[]>();

  protected readonly collapsed = signal<ReadonlySet<string>>(new Set());
  protected readonly dropTarget = signal<string | null>(null);
  private readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  private focused = false;

  private readonly allGroups = computed(() => this.groups().flatMap((g) => [g, ...g.subgroups]));
  protected readonly selected = computed(() =>
    this.allGroups()
      .flatMap((g) => g.photos)
      .filter((p) => this.selectedIds().has(p.id)),
  );
  protected readonly allCollapsed = computed(() =>
    this.groups().every((g) => this.collapsed().has(g.id)),
  );

  constructor() {
    effect(() => {
      const id = this.focusAreaId();
      if (!id || this.focused || !this.allGroups().some((g) => g.id === id)) return;
      this.focused = true;
      setTimeout(() => document.getElementById(`photos-${id}`)?.scrollIntoView?.({ block: 'center' }));
    });
  }

  clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  protected isSelected(photo: ProjectPhoto): boolean {
    return this.selectedIds().has(photo.id);
  }

  protected toggleSelected(photo: ProjectPhoto): void {
    this.selectedIds.update((ids) => toggled(ids, photo.id));
  }

  protected isGroupSelected(group: PhotoGroup): boolean {
    return group.photos.every((p) => this.selectedIds().has(p.id));
  }

  protected toggleGroupSelection(group: PhotoGroup): void {
    const select = !this.isGroupSelected(group);
    this.selectedIds.update((ids) => {
      const next = new Set(ids);
      for (const photo of group.photos) {
        if (select) next.add(photo.id);
        else next.delete(photo.id);
      }
      return next;
    });
  }

  protected toggleCollapsed(id: string): void {
    this.collapsed.update((ids) => toggled(ids, id));
  }

  protected toggleAll(): void {
    this.collapsed.set(this.allCollapsed() ? new Set() : new Set(this.groups().map((g) => g.id)));
  }

  protected countLabel(total: number): string {
    if (total === 0) return 'Sin fotos';
    return total === 1 ? '1 foto' : `${total} fotos`;
  }

  protected onDragOver(event: DragEvent, id: string): void {
    if (this.readonly() || !event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.stopPropagation();
    this.dropTarget.set(id);
  }

  protected onDragLeave(event: DragEvent): void {
    const zone = event.currentTarget as HTMLElement;
    if (!zone.contains(event.relatedTarget as Node | null)) this.dropTarget.set(null);
  }

  protected onDrop(event: DragEvent, id: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.dropTarget.set(null);
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length && !this.readonly()) this.upload.emit({ areaId: id || null, files });
  }

  protected requestUpload(id: string): void {
    this.upload.emit({ areaId: id || null, files: [] });
  }
}

function toggled(set: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
}
