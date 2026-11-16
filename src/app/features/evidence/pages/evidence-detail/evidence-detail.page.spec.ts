import '@angular/compiler';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Router, ActivatedRoute } from '@angular/router';

import { EvidenceDetailPage } from './evidence-detail.page';
import { EvidenceService } from '../../services/evidence.service';
import type { EvidenceItem } from '../../models/evidence.model';

class MockStorageService {
  private data: Record<string, unknown> = {};
  read<T>(key: string): T | null {
    return (this.data[key] as T) ?? null;
  }
  write<T>(key: string, value: T): void {
    this.data[key] = value;
  }
}

class MockNotificationService {
  success(): void {}
  error(): void {}
  warning(): void {}
}

describe('EvidenceDetailPage', () => {
  let service: EvidenceService;
  let mockRouter: Router;
  let mockRoute: ActivatedRoute;
  let page: EvidenceDetailPage;
  let testEvidence: EvidenceItem;

  beforeEach(() => {
    service = new EvidenceService(
      new MockStorageService() as any,
      new MockNotificationService() as any,
    );
    testEvidence = service.evidences()[0];

    mockRouter = {
      navigate: vi.fn(),
    } as unknown as Router;

    mockRoute = {
      snapshot: {
        paramMap: {
          get: (param: string) => (param === 'id' ? testEvidence.id : null),
        },
      },
    } as unknown as ActivatedRoute;

    page = new EvidenceDetailPage(service, mockRouter, mockRoute);
  });

  it('debe cargar la evidencia activa a partir del parámetro de ruta', () => {
    expect(page.evidence()).toBeDefined();
    expect(page.evidence()?.id).toBe(testEvidence.id);
  });

  it('debe permitir hacer zoom in, zoom out y resetear zoom', () => {
    expect(page.zoomLevel()).toBe(100);
    page.zoomIn();
    expect(page.zoomLevel()).toBe(125);
    page.zoomOut();
    expect(page.zoomLevel()).toBe(100);
    page.zoomIn();
    page.zoomIn();
    expect(page.zoomLevel()).toBe(150);
    page.resetZoom();
    expect(page.zoomLevel()).toBe(100);
  });

  it('debe aprobar la evidencia correctamente', () => {
    expect(page.evidence()?.status).not.toBe('approved');
    page.handleApprove();
    expect(page.evidence()?.status).toBe('approved');
  });

  it('debe abrir y cerrar el modal de correcciones y registrar los cambios solicitados', () => {
    expect(page.isCorrectionsOpen()).toBe(false);
    page.openCorrectionsModal();
    expect(page.isCorrectionsOpen()).toBe(true);

    page.handleSubmitCorrections({
      evidenceId: testEvidence.id,
      reason: 'Falta encuadre de la zapata',
      deadline: '24 horas',
      reviewerName: 'Ing. Supervisor',
    });

    expect(page.isCorrectionsOpen()).toBe(false);
    expect(page.evidence()?.status).toBe('rejected');
    expect(page.evidence()?.review?.requestedChanges).toBe('Falta encuadre de la zapata');
  });

  it('debe agregar un comentario técnico', () => {
    const initialCommentsCount = page.evidence()?.comments.length ?? 0;
    page.newCommentText.set('Se revisó la toma fotográfica y se verifica avance del 40%.');
    page.handleAddComment();

    expect(page.newCommentText()).toBe('');
    expect(page.evidence()?.comments.length).toBe(initialCommentsCount + 1);
  });

  it('debe volver a la lista de evidencias al llamar goBack()', () => {
    page.goBack();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/app/evidence']);
  });

  it('debe navegar por el carrusel de fotografías (next, prev, setPhoto)', () => {
    expect(page.photos().length).toBeGreaterThan(1);
    expect(page.currentPhotoIndex()).toBe(0);
    expect(page.currentPhoto()).toBe(page.photos()[0]);

    page.nextPhoto();
    expect(page.currentPhotoIndex()).toBe(1);
    expect(page.currentPhoto()).toBe(page.photos()[1]);

    page.prevPhoto();
    expect(page.currentPhotoIndex()).toBe(0);

    page.prevPhoto(); // Wrap around
    expect(page.currentPhotoIndex()).toBe(page.photos().length - 1);

    page.setPhoto(2);
    expect(page.currentPhotoIndex()).toBe(2);
  });
});
