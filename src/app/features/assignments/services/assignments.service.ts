import { Injectable, computed, inject, signal } from '@angular/core';
import { AssignmentBridgeService, type CreateAssignmentBridgeDto, type CreatedAssignmentResult } from '@core/assignments-bridge/assignment-bridge.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
import { PermissionService } from '@core/permissions/services/permission.service';
import {
  MAX_EVIDENCES_PER_ASSIGNMENT,
  type AddEvidenceDto,
  type AddFeedbackDto,
  type AddFeedbackReplyDto,
  type AddTaskDto,
  type AssignmentEvidence,
  type AssignmentFeedback,
  type AssignmentFeedbackReply,
  type AssignmentFilters,
  type AssignmentItem,
  type AssignmentKPIs,
  type AssignmentStatus,
  type AssignmentStatusHistoryItem,
  type AssignmentTask,
  type CreateAssignmentDto,
  type CreateNonComplianceDto,
  type CreateRecurrentTaskDto,
  type NonCompliance,
  type NonComplianceHistoryItem,
  type RecurrentFrequency,
  type RecurrentTask,
  type RecurrentTaskStatus,
  type ReopenAssignmentDto,
  type UpdateAssignmentDto,
  type UpdateRecurrentTaskDto,
} from '../models/assignment.model';

const DEFAULT_TENANT_ID = 'tenant-nuvoli-01';

/** Tareas recurrentes configuradas (tabla `tasks`) */
const INITIAL_RECURRENT_TASKS: readonly RecurrentTask[] = [
  {
    id: 'rec-1',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    projectName: 'Conjunto Residencial Nuvolí 53',
    areaId: 'area-101',
    areaName: 'Torre Residencial A',
    defaultEmployee: 'collab-2',
    defaultEmployeeName: 'Laura Gómez',
    title: 'Inspección diaria de seguridad y EPP',
    description: 'Verificación de elementos de protección personal y líneas de vida en pisos altos.',
    estimatedMinutes: 60,
    isActive: true,
    isTemplate: true,
    periodicity: {
      frequency: 'daily',
      label: 'Diaria (Lunes a Sábado)',
      daysOfWeek: [1, 2, 3, 4, 5, 6],
    },
    icon: 'shield-check',
    lastGeneratedAt: '2026-10-30T07:00:00Z',
  },
  {
    id: 'rec-2',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    projectName: 'Conjunto Residencial Nuvolí 53',
    areaId: 'area-101',
    areaName: 'Torre Residencial A',
    defaultEmployee: 'collab-1',
    defaultEmployeeName: 'Carlos Pérez',
    title: 'Barrer y despejar lobby principal',
    description: 'Limpieza profunda de polvo, recolección de escombros ligeros y despeje de pasillos.',
    estimatedMinutes: 45,
    isActive: true,
    isTemplate: true,
    periodicity: {
      frequency: 'daily',
      label: 'Diaria (Todos los días)',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    },
    icon: 'check',
    lastGeneratedAt: '2026-10-30T06:30:00Z',
  },
  {
    id: 'rec-3',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    projectName: 'Conjunto Residencial Nuvolí 53',
    areaId: 'area-102',
    areaName: 'Zonas Comunes y Recreación',
    defaultEmployee: 'collab-3',
    defaultEmployeeName: 'Andrés Ruiz',
    title: 'Regar jardines y áreas verdes perimetrales',
    description: 'Riego matutino con manguera de presión controlada e inspección de drenajes.',
    estimatedMinutes: 30,
    isActive: true,
    isTemplate: true,
    periodicity: {
      frequency: 'daily',
      label: 'Diaria',
      daysOfWeek: [1, 2, 3, 4, 5],
    },
    icon: 'clipboard-list',
    lastGeneratedAt: '2026-10-29T07:00:00Z',
  },
  {
    id: 'rec-4',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-2',
    projectName: 'CC Portal Del Prado',
    areaId: 'area-201',
    areaName: 'Plaza Central',
    defaultEmployee: 'collab-2',
    defaultEmployeeName: 'Laura Gómez',
    title: 'Control semanal de extintores y botiquines',
    description: 'Revisión de manómetros, vigencia de recarga y reposición de insumos básicos de primeros auxilios.',
    estimatedMinutes: 30,
    isActive: false,
    isTemplate: true,
    periodicity: {
      frequency: 'weekly',
      label: 'Semanal (Jue)',
      daysOfWeek: [4],
    },
    icon: 'repeat',
  },
  {
    id: 'rec-5',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    projectName: 'Conjunto Residencial Nuvolí 53',
    areaId: '',
    areaName: '',
    defaultEmployee: '',
    defaultEmployeeName: '',
    title: 'Mantenimiento preventivo de bombas hidráulicas',
    description: 'Purga de sistema, medición de presión de trabajo y registro fotográfico de tableros.',
    estimatedMinutes: 90,
    isActive: false,
    isTemplate: true,
    periodicity: {
      frequency: 'monthly',
      label: 'Mensual (Día 15)',
      dayOfMonth: 15,
    },
    icon: 'repeat',
  },
];

/** Semilla inicial de asignaciones reales basada en el diseño de Figma y esquema relacional */
const INITIAL_ASSIGNMENTS: readonly AssignmentItem[] = [
  {
    id: 'asg-204',
    code: 'A-204',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    projectName: 'Conjunto Residencial Nuvolí 53',
    projectCode: 'P-1042',
    areaId: 'area-101',
    areaName: 'Torre Residencial A',
    subareaName: 'Piso 2 - Apartamentos 201 a 204',
    collaboratorId: 'collab-2',
    collaboratorName: 'Laura Gómez',
    collaboratorRole: 'Coordinación técnica',
    createdBy: 'Carlos Pérez',
    title: 'Validar planos de instalaciones',
    description:
      'Revisión técnica de planos de instalaciones hidrosanitarias y eléctricas para verificar compatibilidad estructural antes del colado.',
    status: 'in_progress',
    priority: 'Alta',
    progress: 60,
    dueDate: '30 oct 2026',
    dueDateIso: '2026-10-30',
    startDateIso: '2026-10-15',
    scheduledAt: '2026-10-15T08:00:00Z',
    startedAt: '2026-10-15T08:30:00Z',
    estimatedMinutes: 240,
    tasks: [
      {
        id: 'tsk-204-1',
        assignmentId: 'asg-204',
        title: 'Validar cotas en ductos hidrosanitarios',
        description: 'Verificar alineación con plano estructural B-04',
        completed: true,
        estimatedMinutes: 60,
        completedAt: '2026-10-22T10:30:00Z',
      },
      {
        id: 'tsk-204-2',
        assignmentId: 'asg-204',
        title: 'Revisar trazado eléctrico en planos B-02',
        description: 'Comprobar diámetros de tubería conduit y tableros',
        completed: true,
        estimatedMinutes: 90,
        completedAt: '2026-10-24T15:00:00Z',
      },
      {
        id: 'tsk-204-3',
        assignmentId: 'asg-204',
        title: 'Firmar visto bueno con interventoría',
        description: 'Acta de conformidad suscrita por el ingeniero residente',
        completed: false,
        estimatedMinutes: 60,
      },
    ],
    evidences: [
      {
        id: 'evid-204-1',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-204',
        uploadedBy: 'Laura Gómez',
        storageKey: 'evidences/nuvoli53/A-204/ducto-sanitario.jpg',
        fileName: 'FOT-024-Ducto-Piso2.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 2411724, // ~2.3 MB
        latitude: 10.9685412,
        longitude: -74.7813205,
        capturedAt: '2026-10-22T10:45:00Z',
        createdAt: '2026-10-22T10:46:12Z',
        url: '/assets/images/auth/login-hero-preview.png',
      },
      {
        id: 'evid-204-2',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-204',
        uploadedBy: 'Laura Gómez',
        storageKey: 'evidences/nuvoli53/A-204/trazo-electrico.jpg',
        fileName: 'FOT-025-Tablero-B02.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 1845120, // ~1.8 MB
        latitude: 10.9685390,
        longitude: -74.7813290,
        capturedAt: '2026-10-24T15:20:00Z',
        createdAt: '2026-10-24T15:21:05Z',
        url: '/assets/images/auth/login-hero-preview.png',
      },
    ],
    statusHistory: [
      {
        id: 'hist-204-1',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-204',
        changedBy: 'user-carlos',
        changedByName: 'Carlos Pérez (Admin)',
        previousStatus: null,
        newStatus: 'pending',
        note: 'Asignación creada y programada',
        createdAt: '2026-10-15T08:00:00Z',
      },
      {
        id: 'hist-204-2',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-204',
        changedBy: 'collab-2',
        changedByName: 'Laura Gómez (Colaborador)',
        previousStatus: 'pending',
        newStatus: 'in_progress',
        note: 'Inicio de verificación técnica en obra',
        createdAt: '2026-10-15T08:30:00Z',
      },
    ],
    feedbacks: [
      {
        id: 'fb-204-1',
        tenantId: DEFAULT_TENANT_ID,
        projectId: 'p-1',
        assignmentId: 'asg-204',
        createdBy: 'collab-2',
        authorName: 'Laura Gómez',
        authorRole: 'Coordinación técnica',
        comment: 'Se detectó desfase de 3cm en ducto sanitario norte. Ya se coordinó corrección con el contratista.',
        category: 'novedad',
        attachments: [
          {
            id: 'att-204-1',
            fileName: 'plano-modificacion-ducto.pdf',
            fileSizeBytes: 2450000,
          },
        ],
        replies: [
          {
            id: 'rep-204-1',
            authorName: 'Carlos Pérez',
            authorRole: 'Responsable de obra',
            comment: 'Enterado Laura. Mañana a primera hora revisamos el empate en campo con la cuadrilla.',
            createdAt: '2026-10-22T14:20:00Z',
          },
        ],
        createdAt: '2026-10-22T11:00:00Z',
      },
      {
        id: 'fb-204-2',
        tenantId: DEFAULT_TENANT_ID,
        projectId: 'p-1',
        assignmentId: 'asg-204',
        createdBy: 'user-carlos',
        authorName: 'Carlos Pérez',
        authorRole: 'Responsable de obra',
        comment: 'Aprobada la corrección. Esperamos visto bueno de interventoría.',
        category: 'comentario',
        createdAt: '2026-10-23T09:15:00Z',
      },
    ],
    createdAt: '2026-10-15T08:00:00Z',
    updatedAt: '2026-10-24T15:30:00Z',
  },
  {
    id: 'asg-205',
    code: 'A-205',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-1',
    projectName: 'Conjunto Residencial Nuvolí 53',
    projectCode: 'P-1042',
    areaId: 'area-101',
    areaName: 'Torre Residencial A',
    subareaName: 'Cimentaciones y Sótanos',
    collaboratorId: 'collab-1',
    collaboratorName: 'Carlos Pérez',
    collaboratorRole: 'Responsable del proyecto',
    createdBy: 'Jesid Clavijo (Admin)',
    title: 'Revisar evidencias de cimentación',
    description:
      'Control de calidad y resistencia del concreto premezclado en zapatas Z-01 a Z-08 según ensayos de laboratorio.',
    status: 'pending',
    priority: 'Alta',
    progress: 0,
    dueDate: '22 oct 2026',
    dueDateIso: '2026-10-22',
    startDateIso: '2026-10-18',
    scheduledAt: '2026-10-18T07:00:00Z',
    estimatedMinutes: 180,
    tasks: [
      {
        id: 'tsk-205-1',
        assignmentId: 'asg-205',
        title: 'Verificar certificados de laboratorio a 7 y 14 días',
        description: 'Comprobar resistencia mínima a compresión de 3000 PSI',
        completed: false,
        estimatedMinutes: 60,
      },
      {
        id: 'tsk-205-2',
        assignmentId: 'asg-205',
        title: 'Inspeccionar asentamiento con cono de Abrams',
        description: 'Registrar revenimiento y fotografías de cono',
        completed: false,
        estimatedMinutes: 60,
      },
    ],
    evidences: [],
    statusHistory: [
      {
        id: 'hist-205-1',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-205',
        changedBy: 'user-admin',
        changedByName: 'Jesid Clavijo (Admin)',
        previousStatus: null,
        newStatus: 'pending',
        note: 'Programada para revisión de zapatas',
        createdAt: '2026-10-18T07:00:00Z',
      },
    ],
    feedbacks: [],
    createdAt: '2026-10-18T07:00:00Z',
    updatedAt: '2026-10-18T07:00:00Z',
  },
  {
    id: 'asg-219',
    code: 'A-219',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-2',
    projectName: 'CC Portal Del Prado',
    projectCode: 'P-1045',
    areaId: 'area-201',
    areaName: 'Plaza Central',
    subareaName: 'Locales Nivel 1',
    collaboratorId: 'collab-3',
    collaboratorName: 'Andrés Ruiz',
    collaboratorRole: 'Supervisión de obra',
    createdBy: 'Carlos Pérez',
    title: 'Consolidar informe semanal de obra',
    description:
      'Recopilación de avances por cuadrilla, horas hombre laboradas, maquinaria activa y proyección para el comité de obra.',
    status: 'in_progress',
    priority: 'Media',
    progress: 35,
    dueDate: '23 oct 2026',
    dueDateIso: '2026-10-23',
    startDateIso: '2026-10-19',
    scheduledAt: '2026-10-19T08:00:00Z',
    startedAt: '2026-10-19T09:00:00Z',
    estimatedMinutes: 120,
    tasks: [
      {
        id: 'tsk-219-1',
        assignmentId: 'asg-219',
        title: 'Recopilar bitácoras de cuadrillas eléctricas',
        completed: true,
        estimatedMinutes: 40,
        completedAt: '2026-10-21T16:00:00Z',
      },
      {
        id: 'tsk-219-2',
        assignmentId: 'asg-219',
        title: 'Actualizar curva S en hoja de cálculo general',
        completed: false,
        estimatedMinutes: 80,
      },
    ],
    evidences: [],
    statusHistory: [
      {
        id: 'hist-219-1',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-219',
        changedBy: 'user-carlos',
        changedByName: 'Carlos Pérez (Admin)',
        previousStatus: null,
        newStatus: 'pending',
        note: 'Creación de informe semanal',
        createdAt: '2026-10-19T08:00:00Z',
      },
      {
        id: 'hist-219-2',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-219',
        changedBy: 'collab-3',
        changedByName: 'Andrés Ruiz (Colaborador)',
        previousStatus: 'pending',
        newStatus: 'in_progress',
        note: 'Iniciada consolidación de datos',
        createdAt: '2026-10-19T09:00:00Z',
      },
    ],
    feedbacks: [],
    createdAt: '2026-10-19T08:00:00Z',
    updatedAt: '2026-10-21T16:00:00Z',
  },
  {
    id: 'asg-223',
    code: 'A-223',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-3',
    projectName: 'Torre Empresarial',
    projectCode: 'P-1038',
    areaId: 'area-301',
    areaName: 'Pisos Corporativos',
    subareaName: 'Piso 8 - Salón de Eventos',
    collaboratorId: 'collab-3',
    collaboratorName: 'Andrés Ruiz',
    collaboratorRole: 'Supervisión de obra',
    createdBy: 'Carlos Pérez',
    title: 'Aprobar cronograma de obra e hitos',
    description:
      'Validación formal del diagrama de Gantt de acabados y entrega de áreas comunes con interventoría externa.',
    status: 'overdue',
    priority: 'Alta',
    progress: 40,
    dueDate: '16 oct 2026',
    dueDateIso: '2026-10-16',
    startDateIso: '2026-10-10',
    scheduledAt: '2026-10-10T08:00:00Z',
    startedAt: '2026-10-10T09:30:00Z',
    estimatedMinutes: 180,
    hasNonCompliance: true,
    nonCompliances: [
      {
        id: 'nc-223-1',
        tenantId: DEFAULT_TENANT_ID,
        projectId: 'p-3',
        assignmentId: 'asg-223',
        responsibleUserId: 'collab-3',
        responsibleUserName: 'Andrés Ruiz',
        reportedBy: 'user-carlos',
        reportedByName: 'Carlos Pérez (Director)',
        title: 'Vencimiento de plazo para aprobación de hitos',
        description: 'La entrega del cronograma consolidado superó la fecha límite estipulada sin firma de interventoría.',
        type: 'plazo',
        severity: 'alta',
        status: 'detectado',
        detectedAt: '2026-10-17T09:00:00Z',
        dueDate: '2026-10-25T18:00:00Z',
        correctiveAction: 'Citar a comité extraordinario con interventoría para firma inmediata.',
        createdAt: '2026-10-17T09:00:00Z',
        updatedAt: '2026-10-17T09:00:00Z',
      },
    ],
    tasks: [
      {
        id: 'tsk-223-1',
        assignmentId: 'asg-223',
        title: 'Revisión preliminar de ruta crítica',
        completed: true,
        estimatedMinutes: 60,
        completedAt: '2026-10-12T11:00:00Z',
      },
      {
        id: 'tsk-223-2',
        assignmentId: 'asg-223',
        title: 'Reunión de concertación con contratistas',
        completed: false,
        estimatedMinutes: 60,
      },
      {
        id: 'tsk-223-3',
        assignmentId: 'asg-223',
        title: 'Firma de acta de aprobación de cronograma',
        completed: false,
        estimatedMinutes: 60,
      },
    ],
    evidences: [
      {
        id: 'evid-223-1',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-223',
        uploadedBy: 'Andrés Ruiz',
        storageKey: 'evidences/nuvoli53/A-223/gantt.jpg',
        fileName: 'FOT-031-Gantt-Revision.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 2150000,
        latitude: 10.968538,
        longitude: -74.781315,
        capturedAt: '2026-10-12T11:15:00Z',
        createdAt: '2026-10-12T11:16:00Z',
        url: '/assets/images/auth/login-hero-preview.png',
      },
    ],
    statusHistory: [
      {
        id: 'hist-223-1',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-223',
        changedBy: 'user-carlos',
        changedByName: 'Carlos Pérez (Admin)',
        previousStatus: null,
        newStatus: 'pending',
        note: 'Asignación creada',
        createdAt: '2026-10-10T08:00:00Z',
      },
      {
        id: 'hist-223-2',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-223',
        changedBy: 'collab-3',
        changedByName: 'Andrés Ruiz (Colaborador)',
        previousStatus: 'pending',
        newStatus: 'in_progress',
        note: 'Inicio de revisión técnica',
        createdAt: '2026-10-10T09:30:00Z',
      },
      {
        id: 'hist-223-3',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-223',
        changedBy: 'system',
        changedByName: 'Sistema (Detección automática)',
        previousStatus: 'in_progress',
        newStatus: 'overdue',
        note: 'Plazo superado sin cumplimiento de tareas requeridas',
        createdAt: '2026-10-17T00:00:00Z',
      },
    ],
    feedbacks: [
      {
        id: 'fb-223-1',
        tenantId: DEFAULT_TENANT_ID,
        projectId: 'p-3',
        assignmentId: 'asg-223',
        createdBy: 'collab-3',
        authorName: 'Andrés Ruiz',
        authorRole: 'Supervisión de obra',
        comment: 'La interventoría solicitó reprogramar la reunión de concertación por viaje del titular.',
        category: 'novedad',
        attachments: [
          {
            id: 'att-223-1',
            fileName: 'solicitud-reprogramacion-interventoria.pdf',
            fileSizeBytes: 1840000,
          },
        ],
        createdAt: '2026-10-16T17:30:00Z',
      },
    ],
    createdAt: '2026-10-10T08:00:00Z',
    updatedAt: '2026-10-17T09:00:00Z',
  },
  {
    id: 'asg-208',
    code: 'A-208',
    tenantId: DEFAULT_TENANT_ID,
    projectId: 'p-5',
    projectName: 'Hospital Barranquilla',
    projectCode: 'P-1052',
    areaId: 'area-501',
    areaName: 'Urgencias y Pabellón A',
    subareaName: 'Quirófanos',
    collaboratorId: 'collab-2',
    collaboratorName: 'Laura Gómez',
    collaboratorRole: 'Coordinación técnica',
    createdBy: 'Carlos Pérez',
    title: 'Instalación de gases medicinales',
    description:
      'Montaje y pruebas hidrostáticas de líneas de oxígeno, óxido nitroso y aire medicinal en quirófanos 1 a 4.',
    status: 'completed',
    priority: 'Alta',
    progress: 100,
    dueDate: '25 oct 2026',
    dueDateIso: '2026-10-25',
    startDateIso: '2026-10-19',
    scheduledAt: '2026-10-19T07:30:00Z',
    startedAt: '2026-10-19T08:00:00Z',
    completedAt: '2026-10-23T16:00:00Z',
    estimatedMinutes: 300,
    tasks: [
      {
        id: 'tsk-208-1',
        assignmentId: 'asg-208',
        title: 'Tendido de tubería de cobre tipo K',
        completed: true,
        estimatedMinutes: 120,
        completedAt: '2026-10-21T14:00:00Z',
      },
      {
        id: 'tsk-208-2',
        assignmentId: 'asg-208',
        title: 'Prueba de presión con nitrógeno a 150 PSI por 24 horas',
        completed: true,
        estimatedMinutes: 120,
        completedAt: '2026-10-22T17:00:00Z',
      },
      {
        id: 'tsk-208-3',
        assignmentId: 'asg-208',
        title: 'Certificación de pureza con gasoducto hospitalario',
        completed: true,
        estimatedMinutes: 60,
        completedAt: '2026-10-23T15:30:00Z',
      },
    ],
    evidences: [
      {
        id: 'evid-208-1',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-208',
        uploadedBy: 'Laura Gómez',
        storageKey: 'evidences/nuvoli53/A-208/acta.jpg',
        fileName: 'FOT-040-Prueba-Presion.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 1420500,
        latitude: 10.96854,
        longitude: -74.78132,
        capturedAt: '2026-10-23T16:00:00Z',
        createdAt: '2026-10-23T16:01:00Z',
        url: '/assets/images/auth/login-hero-preview.png',
      },
    ],
    statusHistory: [
      {
        id: 'hist-208-1',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-208',
        changedBy: 'user-carlos',
        changedByName: 'Carlos Pérez (Admin)',
        previousStatus: null,
        newStatus: 'pending',
        note: 'Asignación creada',
        createdAt: '2026-10-19T07:30:00Z',
      },
      {
        id: 'hist-208-2',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-208',
        changedBy: 'collab-2',
        changedByName: 'Laura Gómez (Colaborador)',
        previousStatus: 'pending',
        newStatus: 'in_progress',
        note: 'Inicio de instalación y pruebas',
        createdAt: '2026-10-19T08:00:00Z',
      },
      {
        id: 'hist-208-3',
        tenantId: DEFAULT_TENANT_ID,
        assignmentId: 'asg-208',
        changedBy: 'collab-2',
        changedByName: 'Laura Gómez (Colaborador)',
        previousStatus: 'in_progress',
        newStatus: 'completed',
        note: 'Pruebas satisfactorias y acta suscrita',
        createdAt: '2026-10-23T16:00:00Z',
      },
    ],
    feedbacks: [],
    createdAt: '2026-10-19T07:30:00Z',
    updatedAt: '2026-10-23T18:00:00Z',
  },
];

const INITIAL_FILTERS: AssignmentFilters = {
  search: '',
  projectId: 'all',
  areaId: 'all',
  subareaId: 'all',
  collaboratorId: 'all',
  status: 'all',
  period: 'all',
  onlyNonCompliant: false,
};

@Injectable({
  providedIn: 'root',
})
export class AssignmentsService extends AssignmentBridgeService {
  override createFromBridge(dto: CreateAssignmentBridgeDto): CreatedAssignmentResult {
    const priorityMap: Record<string, 'Alta' | 'Media' | 'Baja'> = {
      low: 'Baja',
      medium: 'Media',
      high: 'Alta',
      urgent: 'Alta',
    };
    const created = this.createAssignment({
      projectId: dto.projectId,
      areaId: dto.areaId || undefined,
      collaboratorId: dto.collaboratorId,
      title: dto.title,
      description: dto.description,
      priority: (dto.priority && priorityMap[dto.priority]) || 'Media',
      dueDateIso: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      estimatedMinutes: dto.estimatedMinutes || 60,
    });
    return { id: created.id, code: created.code };
  }
  private readonly notificationService?: NotificationService;
  private readonly permissionService?: PermissionService;

  private readonly assignmentsSignal = signal<readonly AssignmentItem[]>(INITIAL_ASSIGNMENTS);
  private readonly recurrentTasksSignal = signal<readonly RecurrentTask[]>(INITIAL_RECURRENT_TASKS);
  private readonly filtersSignal = signal<AssignmentFilters>(INITIAL_FILTERS);
  private readonly selectedIdSignal = signal<string | null>(null);

  /** Listado completo de asignaciones */
  readonly assignments = this.assignmentsSignal.asReadonly();

  /** Tareas recurrentes configuradas (plantillas) */
  readonly recurrentTasks = this.recurrentTasksSignal.asReadonly();

  /** Filtros aplicados */
  readonly filters = this.filtersSignal.asReadonly();

  /** Asignación seleccionada para modal/drawer de detalle */
  readonly selectedAssignment = computed<AssignmentItem | null>(() => {
    const id = this.selectedIdSignal();
    if (!id) return null;
    return this.getAssignmentById(id) ?? null;
  });

  /** Listado filtrado reactivo según búsqueda y selects */
  readonly filteredAssignments = computed<readonly AssignmentItem[]>(() => {
    const all = this.assignmentsSignal();
    const f = this.filtersSignal();

    const searchTerm = f.search.trim().toLowerCase();

    return all.filter((item) => {
      // 0. Filtro exclusivo de incumplimientos
      if (f.onlyNonCompliant && !item.hasNonCompliance && item.status !== 'overdue') {
        return false;
      }

      // 1. Búsqueda por texto (título, código, proyecto, responsable)
      if (searchTerm) {
        const matchesTitle = item.title.toLowerCase().includes(searchTerm);
        const matchesCode = item.code.toLowerCase().includes(searchTerm);
        const matchesProject =
          item.projectName.toLowerCase().includes(searchTerm) ||
          item.projectCode.toLowerCase().includes(searchTerm);
        const matchesPerson = item.collaboratorName.toLowerCase().includes(searchTerm);
        if (!matchesTitle && !matchesCode && !matchesProject && !matchesPerson) {
          return false;
        }
      }

      // 2. Filtro por Proyecto
      if (f.projectId !== 'all' && item.projectId !== f.projectId && item.projectCode !== f.projectId) {
        return false;
      }

      // 3. Filtro por Área
      if (f.areaId !== 'all' && item.areaId !== f.areaId && item.areaName !== f.areaId) {
        return false;
      }

      // 4. Filtro por Subárea
      if (f.subareaId !== 'all' && item.subareaName !== f.subareaId) {
        return false;
      }

      // 5. Filtro por Colaborador
      if (
        f.collaboratorId !== 'all' &&
        item.collaboratorId !== f.collaboratorId &&
        item.collaboratorName !== f.collaboratorId
      ) {
        return false;
      }

      // 6. Filtro por Estado
      if (f.status !== 'all') {
        const normalizedFilter = f.status.toLowerCase();
        const matchesStatus =
          item.status === normalizedFilter ||
          (normalizedFilter === 'in_progress' && item.status === 'in_progress') ||
          (normalizedFilter === 'en curso' && item.status === 'in_progress') ||
          (normalizedFilter === 'completed' && item.status === 'completed') ||
          (normalizedFilter === 'completada' && item.status === 'completed') ||
          (normalizedFilter === 'pending' && item.status === 'pending') ||
          (normalizedFilter === 'pendiente' && item.status === 'pending') ||
          (normalizedFilter === 'overdue' && item.status === 'overdue') ||
          (normalizedFilter === 'vencida' && item.status === 'overdue');
        if (!matchesStatus) {
          return false;
        }
      }

      return true;
    });
  });

  /** KPIs calculados reactivamente para las métricas de cabecera */
  readonly kpis = computed<AssignmentKPIs>(() => {
    const all = this.assignmentsSignal();
    const total = all.length;
    const inProgress = all.filter((a) => a.status === 'in_progress').length;
    const completed = all.filter((a) => a.status === 'completed').length;
    const pending = all.filter((a) => a.status === 'pending').length;
    const overdue = all.filter((a) => a.status === 'overdue').length;
    const withNonCompliance = all.filter((a) => a.hasNonCompliance || a.status === 'overdue').length;

    const inProgressPercentage = total > 0 ? Math.round((inProgress / total) * 100) : 0;
    const completedPercentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    const uniqueProjects = new Set(all.map((a) => a.projectId));

    return {
      total,
      inProgress,
      inProgressPercentage,
      completed,
      completedPercentage,
      pending,
      overdue,
      projectsCount: uniqueProjects.size,
      requiringAttentionCount: overdue + (pending > 0 ? 1 : 0),
      withNonCompliance,
    };
  });

  constructor(notificationService?: NotificationService, permissionService?: PermissionService) {
    super();
    if (notificationService) {
      this.notificationService = notificationService;
    } else {
      try {
        this.notificationService = inject(NotificationService, { optional: true }) ?? undefined;
      } catch {
        this.notificationService = undefined;
      }
    }

    if (permissionService) {
      this.permissionService = permissionService;
    } else {
      try {
        this.permissionService = inject(PermissionService, { optional: true }) ?? undefined;
      } catch {
        this.permissionService = undefined;
      }
    }
  }

  /**
   * Valida si el usuario actual posee privilegios de Asignador (`TENANT_ADMIN` + `assignment:manage`)
   * para administrar tareas recurrentes y plantillas.
   */
  canManageRecurrentTasks(): boolean {
    if (!this.permissionService) {
      return true;
    }

    return (
      this.permissionService.hasAnyRole([UserRole.TENANT_ADMIN]) &&
      this.permissionService.hasAllPermissions([Permission.ASSIGNMENT_MANAGE])
    );
  }

  /**
   * Calcula el estado operativo real de una tarea recurrente según su configuración e interruptor.
   */
  getRecurrentTaskState(task: RecurrentTask): RecurrentTaskStatus {
    const hasRequiredConfig =
      Boolean(task.projectId?.trim()) &&
      Boolean(task.areaId?.trim()) &&
      Boolean(task.defaultEmployee?.trim()) &&
      Boolean(task.periodicity?.frequency) &&
      (task.estimatedMinutes ?? 0) > 0;

    if (!hasRequiredConfig) {
      return 'pending_config';
    }

    return task.isActive === false ? 'inactive' : 'active';
  }

  /**
   * Devuelve la asignación generada hoy para una tarea recurrente (si existe).
   */
  getTodayAssignmentForTask(taskId: string): AssignmentItem | undefined {
    const todayIso = new Date().toISOString().split('T')[0];
    return this.assignmentsSignal().find((a) => a.taskId === taskId && a.dueDateIso === todayIso);
  }

  /** Obtiene una asignación por ID o por Código (ej. A-204) */
  getAssignmentById(idOrCode: string): AssignmentItem | undefined {
    return this.assignmentsSignal().find((item) => item.id === idOrCode || item.code === idOrCode);
  }

  /** Actualiza el término de búsqueda */
  setSearch(search: string): void {
    this.filtersSignal.update((f) => ({ ...f, search }));
  }

  /** Modifica un filtro individual con propagación en cascada */
  setFilter(key: keyof AssignmentFilters, value: string | boolean): void {
    this.filtersSignal.update((current) => {
      const next = { ...current, [key]: value };

      if (key === 'projectId' && value !== current.projectId) {
        return { ...next, areaId: 'all', subareaId: 'all' };
      }

      if (key === 'areaId' && value !== current.areaId) {
        return { ...next, subareaId: 'all' };
      }

      return next;
    });
  }

  /** Alterna el filtro rápido de incumplimientos */
  toggleOnlyNonCompliant(): void {
    this.filtersSignal.update((f) => ({
      ...f,
      onlyNonCompliant: !f.onlyNonCompliant,
    }));
  }

  /** Restablece todos los filtros a sus valores predeterminados */
  resetFilters(): void {
    this.filtersSignal.set(INITIAL_FILTERS);
  }

  /** Selecciona una asignación para ver su detalle */
  selectAssignment(idOrCode: string | null): void {
    this.selectedIdSignal.set(idOrCode);
  }

  /**
   * Inicia la ejecución de una asignación por parte del colaborador en campo.
   * Transiciona estado de 'pending' a 'in_progress', fija startedAt y registra historial.
   */
  startAssignment(id: string): AssignmentItem | null {
    let updatedTarget: AssignmentItem | null = null;
    const now = new Date().toISOString();

    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== id && item.code !== id) return item;

        const newHistoryItem: AssignmentStatusHistoryItem = {
          id: `hist-${Date.now()}`,
          tenantId: DEFAULT_TENANT_ID,
          assignmentId: item.id,
          changedBy: item.collaboratorId,
          changedByName: `${item.collaboratorName} (Colaborador)`,
          previousStatus: item.status,
          newStatus: 'in_progress',
          note: 'Inicio de ejecución registrado por el colaborador en campo.',
          createdAt: now,
        };

        const updated: AssignmentItem = {
          ...item,
          status: 'in_progress',
          startedAt: item.startedAt || now,
          statusHistory: [newHistoryItem, ...(item.statusHistory || [])],
          updatedAt: now,
        };

        updatedTarget = updated;
        return updated;
      })
    );

    if (updatedTarget) {
      this.notificationService?.push({
        severity: 'info',
        title: 'Ejecución iniciada',
        message: `La asignación "${(updatedTarget as AssignmentItem).title}" está en curso.`,
      });
    }

    return updatedTarget;
  }

  /**
   * Finaliza la ejecución de una asignación.
   * Transiciona estado a 'completed', fija completedAt y registra historial.
   */
  completeAssignment(id: string): AssignmentItem | null {
    let updatedTarget: AssignmentItem | null = null;
    const now = new Date().toISOString();

    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== id && item.code !== id) return item;

        // Marcamos tareas restantes como completadas
        const completedTasks = item.tasks.map((t) => ({
          ...t,
          completed: true,
          completedAt: t.completedAt || now,
        }));

        const newHistoryItem: AssignmentStatusHistoryItem = {
          id: `hist-${Date.now()}`,
          tenantId: DEFAULT_TENANT_ID,
          assignmentId: item.id,
          changedBy: item.collaboratorId,
          changedByName: `${item.collaboratorName} (Colaborador)`,
          previousStatus: item.status,
          newStatus: 'completed',
          note: 'Asignación marcada como completada con todas sus tareas requeridas.',
          createdAt: now,
        };

        const updated: AssignmentItem = {
          ...item,
          status: 'completed',
          progress: 100,
          completedAt: now,
          tasks: completedTasks,
          statusHistory: [newHistoryItem, ...(item.statusHistory || [])],
          updatedAt: now,
        };

        updatedTarget = updated;
        return updated;
      })
    );

    if (updatedTarget) {
      this.notificationService?.push({
        severity: 'success',
        title: 'Asignación completada',
        message: `"${(updatedTarget as AssignmentItem).title}" completada al 100%.`,
      });
    }

    return updatedTarget;
  }

  /**
   * Registra formalmente un incumplimiento en la asignación (tablas `non_compliances` y `non_compliance_history`).
   * Notifica a asignador y colaborador.
   */
  markNonCompliance(dto: CreateNonComplianceDto): NonCompliance | null {
    const target = this.getAssignmentById(dto.assignmentId);
    if (!target) return null;

    const now = new Date().toISOString();
    const ncId = `nc-${Date.now()}`;

    const newNonCompliance: NonCompliance = {
      id: ncId,
      tenantId: DEFAULT_TENANT_ID,
      projectId: target.projectId,
      assignmentId: target.id,
      responsibleUserId: target.collaboratorId,
      responsibleUserName: target.collaboratorName,
      reportedBy: 'user-admin',
      reportedByName: 'Administrador / Asignador',
      title: dto.title.trim(),
      description: dto.description.trim(),
      type: dto.type,
      severity: dto.severity,
      status: 'detectado',
      detectedAt: now,
      dueDate: dto.dueDate || null,
      correctiveAction: dto.correctiveAction?.trim() || null,
      createdAt: now,
      updatedAt: now,
    };

    const statusHistoryNote: AssignmentStatusHistoryItem = {
      id: `hist-${Date.now()}`,
      tenantId: DEFAULT_TENANT_ID,
      assignmentId: target.id,
      changedBy: 'user-admin',
      changedByName: 'Administrador / Asignador',
      previousStatus: target.status,
      newStatus: target.status === 'completed' ? 'overdue' : target.status,
      note: `Incumplimiento formal registrado: ${dto.title}. Severidad: ${dto.severity.toUpperCase()}.`,
      createdAt: now,
    };

    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== target.id) return item;

        const currentNcs = item.nonCompliances || [];
        return {
          ...item,
          hasNonCompliance: true,
          nonCompliances: [newNonCompliance, ...currentNcs],
          statusHistory: [statusHistoryNote, ...(item.statusHistory || [])],
          updatedAt: now,
        };
      })
    );

    // Alerta al colaborador y al asignador
    this.notificationService?.push({
      severity: 'error',
      title: `Incumplimiento detectado · ${dto.severity.toUpperCase()}`,
      message: `Asignación "${target.title}": ${dto.title}`,
      durationMs: 7000,
    });

    return newNonCompliance;
  }

  /**
   * Reabre una asignación no cumplida o concluida con nueva fecha y justificación.
   * Conserva intacto todo el historial anterior de estados e incumplimientos.
   */
  reopenAssignment(dto: ReopenAssignmentDto): AssignmentItem | null {
    const target = this.getAssignmentById(dto.assignmentId);
    if (!target) return null;

    const now = new Date().toISOString();
    let updatedTarget: AssignmentItem | null = null;

    const reopenHistoryItem: AssignmentStatusHistoryItem = {
      id: `hist-${Date.now()}`,
      tenantId: DEFAULT_TENANT_ID,
      assignmentId: target.id,
      changedBy: 'user-admin',
      changedByName: 'Administrador / Asignador',
      previousStatus: target.status,
      newStatus: 'in_progress',
      note: `Reapertura de asignación. Motivo: ${dto.reason.trim()}. Nueva fecha límite: ${dto.newDueDateIso}.`,
      createdAt: now,
    };

    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== target.id) return item;

        const updated: AssignmentItem = {
          ...item,
          status: 'in_progress',
          hasNonCompliance: false, // El estado activo vuelve a en curso
          dueDateIso: dto.newDueDateIso,
          dueDate: this.formatDate(dto.newDueDateIso),
          estimatedMinutes: dto.newEstimatedMinutes ?? item.estimatedMinutes,
          statusHistory: [reopenHistoryItem, ...(item.statusHistory || [])],
          updatedAt: now,
        };

        updatedTarget = updated;
        return updated;
      })
    );

    this.notificationService?.push({
      severity: 'info',
      title: 'Asignación reabierta',
      message: `"${target.title}" reabierta para continuar ejecución hasta el ${this.formatDate(dto.newDueDateIso)}.`,
    });

    return updatedTarget;
  }

  /**
   * Agrega un comentario / reporte de novedad a la asignación (tabla `feedback`).
   */
  addFeedback(dto: AddFeedbackDto): AssignmentFeedback | null {
    const target = this.getAssignmentById(dto.assignmentId);
    if (!target) return null;

    const now = new Date().toISOString();
    const newFeedback: AssignmentFeedback = {
      id: `fb-${Date.now()}`,
      tenantId: DEFAULT_TENANT_ID,
      projectId: target.projectId,
      assignmentId: target.id,
      createdBy: 'collab-2',
      authorName: 'Laura Gómez',
      authorRole: 'Colaborador en campo',
      comment: dto.comment.trim(),
      category: dto.category || 'novedad',
      createdAt: now,
      updatedAt: now,
    };

    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== target.id) return item;
        return {
          ...item,
          feedbacks: [...(item.feedbacks || []), newFeedback],
          updatedAt: now,
        };
      })
    );

    return newFeedback;
  }

  /**
   * Agrega una respuesta anidada a un reporte de novedad (tabla `feedback`).
   */
  addFeedbackReply(
    dto: AddFeedbackReplyDto,
    authorName = 'Laura Gómez',
    authorRole = 'Colaborador en campo'
  ): AssignmentFeedbackReply | null {
    const target = this.getAssignmentById(dto.assignmentId);
    if (!target) return null;

    const now = new Date().toISOString();
    const newReply: AssignmentFeedbackReply = {
      id: `rep-${Date.now()}`,
      authorName,
      authorRole,
      comment: dto.comment.trim(),
      createdAt: now,
    };

    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== target.id) return item;
        const updatedFeedbacks = (item.feedbacks || []).map((fb) => {
          if (fb.id !== dto.feedbackId) return fb;
          return {
            ...fb,
            replies: [...(fb.replies || []), newReply],
            updatedAt: now,
          };
        });
        return {
          ...item,
          feedbacks: updatedFeedbacks,
          updatedAt: now,
        };
      })
    );

    return newReply;
  }

  private denyRecurrentAccess(): void {
    this.notificationService?.push({
      severity: 'error',
      title: 'Acceso restringido',
      message: 'Solo el rol Asignador está autorizado para administrar tareas recurrentes y plantillas.',
    });
  }

  /**
   * Genera o vincula una ejecución diaria a partir de una tarea recurrente configurada.
   * Evita duplicados si ya fue generada para el día actual.
   */
  generateAssignmentsFromRecurrentTask(taskId: string): AssignmentItem | null {
    if (!this.canManageRecurrentTasks()) {
      this.denyRecurrentAccess();
      return null;
    }

    const recurrent = this.recurrentTasksSignal().find((t) => t.id === taskId);
    if (!recurrent) return null;

    const currentState = this.getRecurrentTaskState(recurrent);
    if (currentState !== 'active') {
      this.notificationService?.push({
        severity: 'warning',
        title: currentState === 'pending_config' ? 'Configuración pendiente' : 'Tarea pausada',
        message:
          currentState === 'pending_config'
            ? 'Completa el área operativa y el responsable antes de generar asignaciones.'
            : 'Activa la tarea recurrente para poder generar su ejecución diaria.',
      });
      return null;
    }

    const todayIso = new Date().toISOString().split('T')[0];

    // Verificar si ya existe una asignación para esta tarea hoy
    const existing = this.assignmentsSignal().find(
      (a) => a.taskId === taskId && a.dueDateIso === todayIso
    );
    if (existing) {
      return existing;
    }

    const nowIso = new Date().toISOString();
    const created = this.createAssignment({
      projectId: recurrent.projectId,
      areaId: recurrent.areaId,
      collaboratorId: recurrent.defaultEmployee,
      title: recurrent.title,
      description: recurrent.description,
      priority: 'Media',
      dueDateIso: todayIso,
      startDateIso: todayIso,
      estimatedMinutes: recurrent.estimatedMinutes,
      initialTasks: [recurrent.title],
    });

    // Marcamos la relación con la plantilla recurrente y registramos última generación
    this.assignmentsSignal.update((items) =>
      items.map((item) => (item.id === created.id ? { ...item, taskId } : item))
    );
    this.recurrentTasksSignal.update((items) =>
      items.map((item) => (item.id === taskId ? { ...item, lastGeneratedAt: nowIso } : item))
    );

    this.notificationService?.push({
      severity: 'success',
      title: 'Ejecución recurrente generada',
      message: `Se generó la asignación "${recurrent.title}" para hoy.`,
    });

    return created;
  }

  /**
   * Crea una nueva plantilla de tarea recurrente (uso exclusivo del asignador).
   */
  createRecurrentTask(dto: CreateRecurrentTaskDto): RecurrentTask | null {
    if (!this.canManageRecurrentTasks()) {
      this.denyRecurrentAccess();
      return null;
    }

    const id = `rec-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const periodicity = this.buildRecurrentPeriodicity(
      dto.frequency,
      dto.daysOfWeek,
      dto.dayOfMonth,
    );
    const nowIso = new Date().toISOString();

    const created: RecurrentTask = {
      id,
      tenantId: DEFAULT_TENANT_ID,
      projectId: dto.projectId,
      projectName: dto.projectId ? this.resolveProjectName(dto.projectId) : '',
      areaId: dto.areaId,
      areaName: dto.areaId ? this.resolveAreaName(dto.areaId) : '',
      defaultEmployee: dto.defaultEmployee,
      defaultEmployeeName: dto.defaultEmployee ? this.resolveCollaboratorName(dto.defaultEmployee) : '',
      title: dto.title.trim(),
      description: dto.description?.trim() || '',
      estimatedMinutes: dto.estimatedMinutes || 60,
      isActive: dto.isActive ?? true,
      isTemplate: dto.isTemplate ?? true,
      periodicity,
      icon: 'repeat',
      updatedAt: nowIso,
    };

    this.recurrentTasksSignal.update((items) => [created, ...items]);

    this.notificationService?.push({
      severity: 'success',
      title: 'Tarea recurrente creada',
      message: `"${created.title}" se agregó a las plantillas recurrentes.`,
    });

    return created;
  }

  /**
   * Actualiza una plantilla de tarea recurrente existente.
   */
  updateRecurrentTask(id: string, dto: UpdateRecurrentTaskDto): RecurrentTask | null {
    if (!this.canManageRecurrentTasks()) {
      this.denyRecurrentAccess();
      return null;
    }

    let updatedTarget: RecurrentTask | null = null;
    const nowIso = new Date().toISOString();

    this.recurrentTasksSignal.update((items) =>
      items.map((item) => {
        if (item.id !== id) return item;

        const frequency = dto.frequency ?? item.periodicity.frequency;
        const daysOfWeek =
          dto.daysOfWeek !== undefined ? dto.daysOfWeek : item.periodicity.daysOfWeek;
        const dayOfMonth =
          dto.dayOfMonth !== undefined ? dto.dayOfMonth : item.periodicity.dayOfMonth;

        const periodicity = this.buildRecurrentPeriodicity(frequency, daysOfWeek, dayOfMonth);

        const nextProjectId = dto.projectId ?? item.projectId;
        const nextAreaId = dto.areaId ?? item.areaId;
        const nextEmployee = dto.defaultEmployee ?? item.defaultEmployee;

        const updated: RecurrentTask = {
          ...item,
          projectId: nextProjectId,
          projectName: nextProjectId ? this.resolveProjectName(nextProjectId) : '',
          areaId: nextAreaId,
          areaName: nextAreaId ? this.resolveAreaName(nextAreaId) : '',
          defaultEmployee: nextEmployee,
          defaultEmployeeName: nextEmployee ? this.resolveCollaboratorName(nextEmployee) : '',
          title: dto.title !== undefined ? dto.title.trim() : item.title,
          description: dto.description !== undefined ? dto.description.trim() : item.description,
          estimatedMinutes: dto.estimatedMinutes ?? item.estimatedMinutes,
          isActive: dto.isActive !== undefined ? dto.isActive : item.isActive,
          isTemplate: dto.isTemplate !== undefined ? dto.isTemplate : item.isTemplate,
          periodicity,
          updatedAt: nowIso,
        };

        updatedTarget = updated;
        return updated;
      }),
    );

    if (updatedTarget) {
      this.notificationService?.push({
        severity: 'success',
        title: 'Plantilla actualizada',
        message: `"${(updatedTarget as RecurrentTask).title}" fue actualizada.`,
      });
    }

    return updatedTarget;
  }

  /**
   * Activa o pausa una tarea recurrente existente según su estado operativo.
   */
  toggleRecurrentTaskActive(id: string): RecurrentTask | null {
    if (!this.canManageRecurrentTasks()) {
      this.denyRecurrentAccess();
      return null;
    }

    const target = this.recurrentTasksSignal().find((t) => t.id === id);
    if (!target) return null;

    if (this.getRecurrentTaskState(target) === 'pending_config') {
      this.notificationService?.push({
        severity: 'warning',
        title: 'Configuración incompleta',
        message: 'Asigna área y colaborador responsable antes de activar esta tarea.',
      });
      return null;
    }

    const nextActive = target.isActive === false;
    let updatedTarget: RecurrentTask | null = null;
    const nowIso = new Date().toISOString();

    this.recurrentTasksSignal.update((items) =>
      items.map((item) => {
        if (item.id !== id) return item;
        const updated: RecurrentTask = { ...item, isActive: nextActive, updatedAt: nowIso };
        updatedTarget = updated;
        return updated;
      }),
    );

    if (updatedTarget) {
      this.notificationService?.push({
        severity: nextActive ? 'success' : 'info',
        title: nextActive ? 'Tarea recurrente activada' : 'Tarea recurrente pausada',
        message: `"${(updatedTarget as RecurrentTask).title}" quedó ${nextActive ? 'activa' : 'inactiva'}.`,
      });
    }

    return updatedTarget;
  }

  /**
   * Duplica una plantilla existente para reutilizar su configuración.
   */
  duplicateRecurrentTask(id: string): RecurrentTask | null {
    if (!this.canManageRecurrentTasks()) {
      this.denyRecurrentAccess();
      return null;
    }

    const source = this.recurrentTasksSignal().find((t) => t.id === id);
    if (!source) return null;

    return this.createRecurrentTask({
      projectId: source.projectId,
      areaId: source.areaId,
      defaultEmployee: source.defaultEmployee,
      title: `${source.title} (Copia)`,
      description: source.description,
      estimatedMinutes: source.estimatedMinutes,
      frequency: source.periodicity.frequency,
      daysOfWeek: source.periodicity.daysOfWeek,
      dayOfMonth: source.periodicity.dayOfMonth,
      isActive: false,
      isTemplate: true,
    });
  }

  /**
   * Elimina una plantilla de tarea recurrente.
   */
  deleteRecurrentTask(id: string): boolean {
    if (!this.canManageRecurrentTasks()) {
      this.denyRecurrentAccess();
      return false;
    }

    const target = this.recurrentTasksSignal().find((t) => t.id === id);
    if (!target) return false;

    this.recurrentTasksSignal.update((items) => items.filter((t) => t.id !== id));

    this.notificationService?.push({
      severity: 'info',
      title: 'Plantilla eliminada',
      message: `Se eliminó la tarea recurrente "${target.title}".`,
    });

    return true;
  }

  /**
   * Agrega una evidencia fotográfica asegurando el límite máximo de 5 fotos.
   */
  addEvidence(dto: AddEvidenceDto): { success: boolean; message?: string; evidence?: AssignmentEvidence } {
    const target = this.getAssignmentById(dto.assignmentId);
    if (!target) {
      return { success: false, message: 'Asignación no encontrada.' };
    }

    if (target.evidences.length >= MAX_EVIDENCES_PER_ASSIGNMENT) {
      return {
        success: false,
        message: `Se ha alcanzado el límite máximo de ${MAX_EVIDENCES_PER_ASSIGNMENT} fotos por asignación. Elimina una para continuar.`,
      };
    }

    const newEvidence: AssignmentEvidence = {
      id: `evid-${Date.now()}`,
      tenantId: DEFAULT_TENANT_ID,
      assignmentId: target.id,
      uploadedBy: dto.url ? 'Colaborador en campo' : 'Jesid Clavijo (Admin)',
      storageKey: `evidences/${target.projectCode}/${target.code}/${dto.fileName}`,
      fileName: dto.fileName,
      mimeType: dto.mimeType,
      fileSizeBytes: dto.fileSizeBytes,
      latitude: dto.latitude ?? 10.96854,
      longitude: dto.longitude ?? -74.78132,
      capturedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      url: dto.url || '/assets/images/auth/login-hero-preview.png',
    };

    const statusHistoryNote: AssignmentStatusHistoryItem = {
      id: `hist-${Date.now()}`,
      tenantId: DEFAULT_TENANT_ID,
      assignmentId: target.id,
      changedBy: 'collab-field',
      changedByName: 'Colaborador en campo',
      previousStatus: target.status,
      newStatus: target.status,
      note: `Nueva evidencia fotográfica capturada: ${dto.fileName}.`,
      createdAt: new Date().toISOString(),
    };

    this.assignmentsSignal.update((items) =>
      items.map((item) =>
        item.id === target.id
          ? {
              ...item,
              evidences: [...item.evidences, newEvidence],
              statusHistory: [statusHistoryNote, ...(item.statusHistory || [])],
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );

    return { success: true, evidence: newEvidence };
  }

  /** Elimina una evidencia fotográfica */
  removeEvidence(assignmentId: string, evidenceId: string): boolean {
    let removed = false;
    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== assignmentId && item.code !== assignmentId) return item;
        const filtered = item.evidences.filter((e) => e.id !== evidenceId);
        if (filtered.length !== item.evidences.length) {
          removed = true;
          return {
            ...item,
            evidences: filtered,
            updatedAt: new Date().toISOString(),
          };
        }
        return item;
      })
    );
    return removed;
  }

  /**
   * Asocia una nueva tarea a la asignación.
   */
  addTask(dto: AddTaskDto): AssignmentTask | null {
    const target = this.getAssignmentById(dto.assignmentId);
    if (!target) return null;

    const newTask: AssignmentTask = {
      id: `tsk-${Date.now()}`,
      assignmentId: target.id,
      title: dto.title.trim(),
      description: dto.description?.trim(),
      completed: false,
      estimatedMinutes: dto.estimatedMinutes || 60,
    };

    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== target.id) return item;
        const newTasks = [...item.tasks, newTask];
        const progress = this.calculateTaskProgress(newTasks);
        return {
          ...item,
          tasks: newTasks,
          progress,
          updatedAt: new Date().toISOString(),
        };
      })
    );

    return newTask;
  }

  /**
   * Alterna el estado de una tarea (marcar como completada/pendiente)
   * y recalcula automáticamente el avance de la asignación.
   */
  toggleTask(assignmentId: string, taskId: string): boolean {
    let toggled = false;
    const now = new Date().toISOString();

    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== assignmentId && item.code !== assignmentId) return item;

        const updatedTasks = item.tasks.map((task) => {
          if (task.id === taskId) {
            toggled = true;
            const completed = !task.completed;
            return {
              ...task,
              completed,
              completedAt: completed ? now : undefined,
            };
          }
          return task;
        });

        if (!toggled) return item;

        const progress = this.calculateTaskProgress(updatedTasks);
        return {
          ...item,
          tasks: updatedTasks,
          progress,
          updatedAt: now,
        };
      })
    );

    return toggled;
  }

  /**
   * Elimina una tarea asociada a la asignación.
   */
  removeTask(assignmentId: string, taskId: string): boolean {
    let removed = false;
    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== assignmentId && item.code !== assignmentId) return item;
        const filtered = item.tasks.filter((t) => t.id !== taskId);
        if (filtered.length !== item.tasks.length) {
          removed = true;
          const progress = this.calculateTaskProgress(filtered);
          return {
            ...item,
            tasks: filtered,
            progress,
            updatedAt: new Date().toISOString(),
          };
        }
        return item;
      })
    );
    return removed;
  }

  /**
   * Crea una nueva asignación completa con sus tareas asociadas iniciales.
   */
  createAssignment(dto: CreateAssignmentDto): AssignmentItem {
    const id = `asg-${Date.now()}`;
    const nextNum = 200 + this.assignmentsSignal().length + 1;
    const code = `A-${nextNum}`;
    const now = new Date().toISOString();

    const defaultInitialTasks: AssignmentTask[] =
      dto.initialTasks && dto.initialTasks.length > 0
        ? dto.initialTasks.map((title, idx) => ({
            id: `tsk-${Date.now()}-${idx + 1}`,
            assignmentId: id,
            title: title.trim(),
            completed: false,
            estimatedMinutes: Math.round((dto.estimatedMinutes || 120) / dto.initialTasks!.length),
          }))
        : [
            {
              id: `tsk-${Date.now()}-1`,
              assignmentId: id,
              title: dto.title.trim(),
              completed: false,
              estimatedMinutes: dto.estimatedMinutes || 60,
            },
          ];

    const initialHistory: AssignmentStatusHistoryItem = {
      id: `hist-${Date.now()}`,
      tenantId: DEFAULT_TENANT_ID,
      assignmentId: id,
      changedBy: 'user-admin',
      changedByName: 'Jesid Clavijo (Admin)',
      previousStatus: null,
      newStatus: 'pending',
      note: 'Asignación creada y planificada.',
      createdAt: now,
    };

    const newItem: AssignmentItem = {
      id,
      code,
      tenantId: DEFAULT_TENANT_ID,
      projectId: dto.projectId,
      projectName: this.resolveProjectName(dto.projectId),
      projectCode: this.resolveProjectCode(dto.projectId),
      areaId: dto.areaId || null,
      areaName: dto.areaId ? this.resolveAreaName(dto.areaId) : 'Área general',
      subareaName: dto.subareaId || undefined,
      collaboratorId: dto.collaboratorId,
      collaboratorName: this.resolveCollaboratorName(dto.collaboratorId),
      collaboratorRole: 'Operativo de campo',
      createdBy: 'Jesid Clavijo (Admin)',
      title: dto.title.trim(),
      description: dto.description?.trim() || '',
      status: 'pending',
      priority: dto.priority,
      progress: 0,
      dueDate: this.formatDate(dto.dueDateIso),
      dueDateIso: dto.dueDateIso,
      startDateIso: dto.startDateIso,
      scheduledAt: dto.scheduledAt || (dto.startDateIso ? `${dto.startDateIso}T08:00:00Z` : now),
      estimatedMinutes: dto.estimatedMinutes || 120,
      tasks: defaultInitialTasks,
      evidences: [],
      statusHistory: [initialHistory],
      feedbacks: [],
      createdAt: now,
      updatedAt: now,
    };

    this.assignmentsSignal.update((items) => [newItem, ...items]);
    return newItem;
  }

  /** Actualiza los datos de una asignación existente */
  updateAssignment(id: string, dto: UpdateAssignmentDto): AssignmentItem | null {
    let updatedTarget: AssignmentItem | null = null;
    const now = new Date().toISOString();

    this.assignmentsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== id && item.code !== id) return item;

        const updated: AssignmentItem = {
          ...item,
          title: dto.title !== undefined ? dto.title.trim() : item.title,
          description: dto.description !== undefined ? dto.description.trim() : item.description,
          priority: dto.priority ?? item.priority,
          status: dto.status ?? item.status,
          progress: dto.progress !== undefined ? dto.progress : item.progress,
          dueDateIso: dto.dueDateIso ?? item.dueDateIso,
          dueDate: dto.dueDateIso ? this.formatDate(dto.dueDateIso) : item.dueDate,
          startDateIso: dto.startDateIso ?? item.startDateIso,
          estimatedMinutes: dto.estimatedMinutes !== undefined ? dto.estimatedMinutes : item.estimatedMinutes,
          startedAt: dto.startedAt !== undefined ? dto.startedAt : item.startedAt,
          completedAt: dto.completedAt !== undefined ? dto.completedAt : item.completedAt,
          projectId: dto.projectId ?? item.projectId,
          projectName: dto.projectId ? this.resolveProjectName(dto.projectId) : item.projectName,
          projectCode: dto.projectId ? this.resolveProjectCode(dto.projectId) : item.projectCode,
          areaId: dto.areaId !== undefined ? (dto.areaId ?? null) : item.areaId,
          areaName: dto.areaId ? this.resolveAreaName(dto.areaId) : item.areaName,
          subareaName: dto.subareaId !== undefined ? (dto.subareaId ?? undefined) : item.subareaName,
          collaboratorId: dto.collaboratorId ?? item.collaboratorId,
          collaboratorName: dto.collaboratorId
            ? this.resolveCollaboratorName(dto.collaboratorId)
            : item.collaboratorName,
          updatedAt: now,
        };

        updatedTarget = updated;
        return updated;
      })
    );

    return updatedTarget;
  }

  /** Elimina una asignación */
  deleteAssignment(id: string): boolean {
    const before = this.assignmentsSignal().length;
    this.assignmentsSignal.update((items) => items.filter((i) => i.id !== id && i.code !== id));
    if (this.selectedIdSignal() === id) {
      this.selectedIdSignal.set(null);
    }
    return this.assignmentsSignal().length < before;
  }

  private calculateTaskProgress(tasks: readonly AssignmentTask[]): number {
    if (tasks.length === 0) return 0;
    const completed = tasks.filter((t) => t.completed).length;
    return Math.round((completed / tasks.length) * 100);
  }

  private resolveProjectName(idOrCode: string): string {
    const map: Record<string, string> = {
      'p-1': 'Conjunto Residencial Nuvolí 53',
      'P-1042': 'Conjunto Residencial Nuvolí 53',
      'p-2': 'CC Portal Del Prado',
      'P-1045': 'CC Portal Del Prado',
      'p-3': 'Torre Empresarial',
      'P-1038': 'Torre Empresarial',
      'p-4': 'Teatro Amira de la Rosa',
      'P-1050': 'Teatro Amira de la Rosa',
      'p-5': 'Hospital Barranquilla',
      'P-1052': 'Hospital Barranquilla',
    };
    return map[idOrCode] || 'Proyecto General';
  }

  private resolveProjectCode(idOrCode: string): string {
    const map: Record<string, string> = {
      'p-1': 'P-1042',
      'P-1042': 'P-1042',
      'p-2': 'P-1045',
      'P-1045': 'P-1045',
      'p-3': 'P-1038',
      'P-1038': 'P-1038',
      'p-4': 'P-1050',
      'P-1050': 'P-1050',
      'p-5': 'P-1052',
      'P-1052': 'P-1052',
    };
    return map[idOrCode] || 'P-1000';
  }

  private resolveAreaName(areaId: string): string {
    const map: Record<string, string> = {
      'area-101': 'Torre Residencial A',
      'area-102': 'Zonas Comunes y Recreación',
      'area-201': 'Plaza Central',
      'area-202': 'Locales Comerciales',
      'area-301': 'Pisos Corporativos',
      'area-302': 'Estacionamientos',
      'area-501': 'Urgencias y Pabellón A',
      'area-502': 'Consulta Externa',
      'area-gen': 'Área General de Obra',
    };
    return map[areaId] || areaId;
  }

  private buildRecurrentPeriodicity(
    frequency: RecurrentFrequency,
    daysOfWeek?: readonly number[],
    dayOfMonth?: number,
  ): RecurrentTask['periodicity'] {
    const dayLabels = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;
    const normalizedDays = Array.from(new Set(daysOfWeek ?? []))
      .filter((d) => d >= 0 && d <= 6)
      .sort((a, b) => a - b);

    if (frequency === 'monthly') {
      const day = Math.min(28, Math.max(1, dayOfMonth ?? 1));
      return {
        frequency,
        dayOfMonth: day,
        label: `Mensual (Día ${day})`,
      };
    }

    if (frequency === 'weekly') {
      const effectiveDays = normalizedDays.length > 0 ? normalizedDays : [1];
      const names = effectiveDays.map((d) => dayLabels[d]).join(', ');
      return {
        frequency,
        daysOfWeek: effectiveDays,
        label: `Semanal (${names})`,
      };
    }

    const effectiveDailyDays = normalizedDays.length > 0 ? normalizedDays : [1, 2, 3, 4, 5];
    let label = 'Diaria';
    if (effectiveDailyDays.length === 7) {
      label = 'Diaria (Todos los días)';
    } else if (effectiveDailyDays.join(',') === '1,2,3,4,5') {
      label = 'Diaria (Lunes a Viernes)';
    } else if (effectiveDailyDays.join(',') === '1,2,3,4,5,6') {
      label = 'Diaria (Lunes a Sábado)';
    } else {
      label = `Diaria (${effectiveDailyDays.map((d) => dayLabels[d]).join(', ')})`;
    }

    return {
      frequency,
      daysOfWeek: effectiveDailyDays,
      label,
    };
  }

  private resolveCollaboratorName(collabId: string): string {
    const map: Record<string, string> = {
      'collab-1': 'Carlos Pérez',
      'collab-2': 'Laura Gómez',
      'collab-3': 'Andrés Ruiz',
    };
    return map[collabId] || collabId;
  }

  private formatDate(iso: string): string {
    if (!iso) return '';
    try {
      const [year, month, day] = iso.split('-').map(Number);
      const months = [
        'ene',
        'feb',
        'mar',
        'abr',
        'may',
        'jun',
        'jul',
        'ago',
        'sep',
        'oct',
        'nov',
        'dic',
      ];
      return `${day} ${months[(month || 1) - 1]} ${year}`;
    } catch {
      return iso;
    }
  }
}
