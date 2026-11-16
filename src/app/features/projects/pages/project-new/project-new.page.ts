import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

import { IconComponent } from '@shared/components/icon/icon.component';
import {
  DateRangePickerComponent,
  type DateRangeValue,
} from '@shared/components/date-range-picker/date-range-picker.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { ProjectsService } from '../../services/projects.service';
import type { ProjectPhoto, ProjectStatus } from '../../models/project.model';

interface UploadedProjectPhotoItem {
  id: string;
  file?: File;
  previewUrl: string;
  name: string;
  sizeLabel: string;
  code: string;
  area: string;
}

@Component({
  selector: 'sg-project-new-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    IconComponent,
    DateRangePickerComponent,
    SelectComponent,
  ],
  templateUrl: './project-new.page.html',
  styleUrl: './project-new.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectNewPage {
  private readonly router = inject(Router);
  private readonly projectsService = inject(ProjectsService);

  // Form signals
  protected readonly name = signal('');
  protected readonly code = signal(`P-${1050 + this.projectsService.projects().length + 1}`);
  protected readonly client = signal('');
  protected readonly owner = signal('Carlos Pérez');
  protected readonly startDate = signal('01 Noviembre, 2026');
  protected readonly endDate = signal('30 Diciembre, 2026');
  protected readonly status = signal<ProjectStatus>('in_progress');
  protected readonly description = signal('');

  // Photos state
  protected readonly photos = signal<readonly UploadedProjectPhotoItem[]>([]);
  protected readonly isDragging = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly isSubmitting = signal(false);

  // Available options
  protected readonly ownerOptions = ['Carlos Pérez', 'Laura Gómez', 'Andrés Ruiz'];
  protected readonly statusOptions: readonly SelectOption[] = [
    { value: 'in_progress', label: 'En curso' },
    { value: 'not_started', label: 'Sin iniciar' },
  ];
  protected readonly photoAreaOptions: readonly SelectOption[] = [
    { value: 'Acceso principal', label: 'Acceso principal' },
    { value: 'Nivel 1', label: 'Nivel 1' },
    { value: 'Nivel 2', label: 'Nivel 2' },
    { value: 'Fachada', label: 'Fachada' },
    { value: 'Estructura', label: 'Estructura' },
    { value: 'Área general', label: 'Área general' },
  ];
  protected readonly clientSuggestions = [
    'Grupo Nuvolí',
    'Portal Del Prado S.A.S',
    'Inversiones Metropolitanas',
    'Secretaría de Cultura',
    'Red Hospitalaria Distrital',
    'Constructora Bolívar S.A.',
  ];

  // Drag & drop handlers
  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.processFiles(Array.from(files));
    }
  }

  protected onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.processFiles(Array.from(input.files));
      input.value = '';
    }
  }

  private processFiles(files: File[]): void {
    const validImageFiles = files.filter((f) => f.type.startsWith('image/'));

    validImageFiles.forEach((file, index) => {
      const reader = new FileReader();
      const currentCount = this.photos().length + index + 1;
      const code = `FOT-${String(currentCount + 20).padStart(3, '0')}`;

      reader.onload = (e) => {
        const previewUrl = (e.target?.result as string) || '';
        const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
        const sizeLabel = file.size > 1024 * 1024 ? `${sizeMb} MB` : `${Math.round(file.size / 1024)} KB`;

        const newPhoto: UploadedProjectPhotoItem = {
          id: `photo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          file,
          previewUrl,
          name: file.name,
          sizeLabel,
          code,
          area: 'Área general',
        };

        this.photos.update((curr) => [...curr, newPhoto]);
      };

      reader.readAsDataURL(file);
    });
  }

  protected updatePhotoArea(photoId: string, newArea: string): void {
    this.photos.update((curr) =>
      curr.map((p) => (p.id === photoId ? { ...p, area: newArea } : p)),
    );
  }

  protected removePhoto(photoId: string): void {
    this.photos.update((curr) => curr.filter((p) => p.id !== photoId));
  }

  protected onProjectDatesChanged(range: DateRangeValue): void {
    this.startDate.set(range.startFormatted);
    this.endDate.set(range.endFormatted);
  }

  protected onStatusChanged(val: string): void {
    this.status.set(val as ProjectStatus);
  }

  protected submit(): void {
    const nameVal = this.name().trim();
    const clientVal = this.client().trim();

    if (!nameVal) {
      this.formError.set('Por favor ingresa el nombre del proyecto.');
      return;
    }

    if (!clientVal) {
      this.formError.set('Por favor especifica el cliente o contratante.');
      return;
    }

    this.isSubmitting.set(true);
    this.formError.set(null);

    // Convert uploaded photos to ProjectPhoto format
    const projectPhotos: ProjectPhoto[] = this.photos().map((p) => ({
      id: p.id,
      code: p.code,
      area: p.area,
      date: 'Hoy · Recién subida',
      imageUrl: p.previewUrl,
    }));

    const created = this.projectsService.addProject({
      name: nameVal,
      code: this.code().trim() || 'P-1055',
      client: clientVal,
      owner: this.owner(),
      status: this.status(),
      progress: 0,
      startDate: this.startDate() || '01 Nov',
      endDate: this.endDate() || '30 Dic',
      description: this.description().trim() || 'Proyecto nuevo creado en la plataforma.',
      tasksTotal: 0,
      tasksCompleted: 0,
      tasksInProgress: 0,
      tasksPending: 0,
      photos: projectPhotos,
    });

    this.router.navigate(['/app/projects', created.id]);
  }
}
