import { Injectable } from '@angular/core';

export interface CreateAssignmentBridgeDto {
  readonly projectId: string;
  readonly areaId?: string | null;
  readonly collaboratorId: string;
  readonly title: string;
  readonly description?: string;
  readonly priority?: 'low' | 'medium' | 'high' | 'urgent';
  readonly estimatedMinutes?: number;
}

export interface CreatedAssignmentResult {
  readonly id: string;
  readonly code: string;
}

/**
 * Puerto de abstracción para la creación de asignaciones operativas desde otros módulos
 * sin violar los límites de acoplamiento entre features.
 */
@Injectable({ providedIn: 'root' })
export abstract class AssignmentBridgeService {
  abstract createFromBridge(dto: CreateAssignmentBridgeDto): CreatedAssignmentResult;
}
