import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { AreaItem } from '../../models/area.model';
import type { ProjectPhoto } from '../../models/project.model';
import { PhotoMoveModalComponent } from '../photo-move-modal/photo-move-modal.component';
import { groupPhotos, ProjectPhotoGalleryComponent } from './project-photo-gallery.component';

const area = (id: string, subareas: AreaItem[] = []) => ({ id, name: id, subareas }) as unknown as AreaItem;
const AREAS = [area('torre', [area('piso1'), area('piso2')]), area('vacia')];
const photo = (id: string, areaId?: string): ProjectPhoto => ({
  id,
  areaId,
  code: id,
  area: '',
  date: '',
  imageUrl: '',
});
const PHOTOS = [photo('a', 'torre'), photo('b', 'piso1'), photo('c', 'piso1'), photo('d'), photo('e', 'borrada')];

describe('groupPhotos', () => {
  it('respeta la jerarquía, suma las subáreas y deja las huérfanas sin área', () => {
    const groups = groupPhotos(AREAS, PHOTOS);

    expect(groups.map((g) => [g.name, g.total])).toEqual([
      ['torre', 3],
      ['vacia', 0],
      ['Fotos generales', 2],
    ]);
    expect(groups[0].subgroups.map((g) => g.total)).toEqual([2, 0]);
  });
});

describe('ProjectPhotoGalleryComponent', () => {
  const render = () => {
    const fixture = TestBed.createComponent(ProjectPhotoGalleryComponent);
    fixture.componentRef.setInput('groups', groupPhotos(AREAS, PHOTOS));
    fixture.componentRef.setInput('hasAreas', true);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  };

  it('mueve varias fotos de una vez desde la selección', () => {
    const { fixture, root } = render();
    let moved: readonly ProjectPhoto[] = [];
    fixture.componentInstance.move.subscribe((p) => (moved = p));

    for (const code of ['b', 'd']) {
      root.querySelector<HTMLInputElement>(`input[aria-label="Seleccionar ${code}"]`)!.click();
    }
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('.selection-bar__primary')!.click();

    expect(moved.map((p) => p.id)).toEqual(['b', 'd']);
  });

  it('subir desde una subárea la deja como destino', () => {
    const { fixture, root } = render();
    let areaId: string | null = null;
    fixture.componentInstance.upload.subscribe((r) => (areaId = r.areaId));

    root.querySelector<HTMLButtonElement>('button[aria-label="Subir fotos a piso2"]')!.click();

    expect(areaId).toBe('piso2');
  });
});

describe('PhotoMoveModalComponent', () => {
  it('no ofrece la ubicación actual y permite dejar sin área', () => {
    const fixture = TestBed.createComponent(PhotoMoveModalComponent);
    fixture.componentRef.setInput('photos', [photo('b', 'piso1')]);
    fixture.componentRef.setInput('areas', AREAS);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    let chosen: string | null | undefined;
    fixture.componentInstance.confirmMove.subscribe((id) => (chosen = id));

    expect(root.querySelector<HTMLInputElement>('input[value="piso1"]')!.disabled).toBe(true);
    root.querySelector<HTMLInputElement>('input[value=""]')!.click();
    fixture.detectChanges();
    expect(root.querySelector('.move__summary')!.textContent).toContain('Fotos generales');
    root.querySelector<HTMLButtonElement>('.move__btn--primary')!.click();

    expect(chosen).toBeNull();
  });
});
