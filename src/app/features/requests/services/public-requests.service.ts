import { Injectable, inject } from '@angular/core';
import { RequestsService } from './requests.service';
import type {
  ContactLookupType,
  CreatePublicRequestDto,
  ProjectPortalConfig,
  PublicRequestSummary,
  RequestActivity,
  RequestAttachment,
  RequestItem,
  VerificationCodeResponse,
} from '../models/request.model';
import { REQUEST_CATEGORY_LABELS } from '../models/request.model';

export interface PublicTrackingResult {
  readonly request: {
    readonly radicado: string;
    readonly projectName: string;
    readonly requesterName: string;
    readonly spaceLocation: string;
    readonly category: string;
    readonly categoryLabel: string;
    readonly description: string;
    readonly status: string;
    readonly createdAt: string;
    readonly resolvedAt?: string;
    readonly resolutionDescription?: string;
    readonly attachments: readonly RequestAttachment[];
  };
  readonly publicActivities: readonly RequestActivity[];
}

interface VerificationRecord {
  readonly code: string;
  readonly expiresAt: number;
  attempts: number;
}

@Injectable({ providedIn: 'root' })
export class PublicRequestsService {
  private readonly requestsService: RequestsService;

  // Mapa de códigos OTP y limitación de intentos en memoria
  private readonly verificationCodes = new Map<string, VerificationRecord>();
  private readonly requestAttemptCounts = new Map<string, { count: number; windowStart: number }>();

  constructor(requestsService?: RequestsService | null) {
    if (requestsService) {
      this.requestsService = requestsService;
    } else {
      let injected: RequestsService | null = null;
      try {
        injected = inject(RequestsService, { optional: true });
      } catch {
        injected = null;
      }
      this.requestsService = injected ?? new RequestsService();
    }
  }

  getPortalConfig(slug: string): ProjectPortalConfig | null {
    return this.requestsService.getPortalConfigBySlug(slug);
  }

  async submitRequest(
    slug: string,
    dto: CreatePublicRequestDto
  ): Promise<{ success: boolean; radicado?: string; trackingToken?: string; error?: string }> {
    const config = this.getPortalConfig(slug);
    if (!config) {
      return { success: false, error: 'El portal del proyecto solicitado no existe o no fue encontrado.' };
    }

    if (!config.isEnabled) {
      return {
        success: false,
        error: 'El portal de solicitudes para este proyecto se encuentra temporalmente deshabilitado.',
      };
    }

    if (config.isReceptionEnabled === false) {
      return {
        success: false,
        error: 'La recepción de nuevas solicitudes para este proyecto se encuentra temporalmente pausada.',
      };
    }

    // Validar que la categoría esté habilitada para este proyecto específico
    const catConfig = config.categories.find((c) => c.id === dto.category);
    if (catConfig && !catConfig.isEnabled) {
      return {
        success: false,
        error: `La categoría seleccionada no se encuentra habilitada para el proyecto ${config.projectName}.`,
      };
    }

    if (!dto.requesterName || !dto.requesterName.trim()) {
      return { success: false, error: 'El nombre del solicitante es obligatorio.' };
    }

    if (!dto.requesterEmail?.trim() && !dto.requesterPhone?.trim()) {
      return {
        success: false,
        error: 'Debes proporcionar al menos un medio de contacto (correo electrónico o teléfono).',
      };
    }

    if (dto.requesterEmail?.trim() && !this.isValidEmail(dto.requesterEmail.trim())) {
      return { success: false, error: 'El formato del correo electrónico ingresado no es válido.' };
    }

    if (!dto.spaceLocation || !dto.spaceLocation.trim()) {
      return { success: false, error: 'El local, oficina o espacio reportado es obligatorio.' };
    }

    if (!dto.description || !dto.description.trim()) {
      return { success: false, error: 'La descripción de la novedad o requerimiento es obligatoria.' };
    }

    // Generar radicado correlativo seguro por proyecto
    const all = this.requestsService.requests();
    const projectRequests = all.filter((r) => r.projectId === config.projectId);
    const nextNumber = projectRequests.length + 1;
    const projectCodeNum = config.projectId.replace(/[^0-9]/g, '') || '1';
    const radicado = `NOV-104${projectCodeNum}-${String(nextNumber).padStart(2, '0')}`;
    const token = `trk-${Math.random().toString(36).substring(2, 8)}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const attachments: RequestAttachment[] = (dto.attachments ?? []).map((att, idx) => ({
      id: `att-pub-${Date.now()}-${idx + 1}`,
      name: att.name,
      sizeBytes: att.sizeBytes,
      mimeType: att.mimeType,
      url: att.url,
      uploadedAt: now,
    }));

    const initialActivity: RequestActivity = {
      id: `act-${Date.now()}`,
      requestId: `req-${Date.now()}`,
      type: 'status_change',
      authorId: 'system',
      authorName: 'Portal Público de Solicitudes',
      content: `Solicitud radicada con éxito por ${dto.requesterName.trim()}.`,
      createdAt: now,
      metadata: { newStatus: 'RECEIVED' },
    };

    const newRequest: RequestItem = {
      id: `req-${Date.now()}`,
      radicado,
      tenantId: 'tenant-opera-01',
      projectId: config.projectId,
      projectName: config.projectName,
      requesterName: dto.requesterName.trim(),
      requesterEmail: dto.requesterEmail?.trim() || undefined,
      requesterPhone: dto.requesterPhone?.trim() || undefined,
      spaceLocation: dto.spaceLocation.trim(),
      category: dto.category,
      categoryLabel: REQUEST_CATEGORY_LABELS[dto.category] || 'Requerimiento',
      description: dto.description.trim(),
      status: 'RECEIVED',
      priority: 'medium',
      attachments,
      activities: [initialActivity],
      privateTrackingToken: token,
      createdAt: now,
      updatedAt: now,
    };

    this.requestsService.saveRequest(newRequest);

    return {
      success: true,
      radicado,
      trackingToken: token,
    };
  }

  /**
   * Mecanismo de seguridad y limitación de intentos para solicitar código de verificación OTP.
   */
  async requestVerificationCode(
    slug: string,
    contactType: ContactLookupType,
    contactValue: string
  ): Promise<VerificationCodeResponse> {
    const config = this.getPortalConfig(slug);
    if (!config) {
      return { success: false, message: 'Portal del proyecto no encontrado.' };
    }

    const cleanContact = contactValue.trim().toLowerCase();
    if (contactType === 'email' && !this.isValidEmail(cleanContact)) {
      return { success: false, message: 'El correo electrónico no tiene un formato válido.' };
    }

    if (contactType === 'phone') {
      const cleanPhone = contactValue.replace(/[^0-9]/g, '');
      if (cleanPhone.length < 7) {
        return { success: false, message: 'El número de teléfono debe contener al menos 7 dígitos.' };
      }
    }

    // Limitación de intentos (Rate limiting): máximo 5 solicitudes cada 10 minutos
    const rateKey = `${config.projectId}:${contactType}:${cleanContact}`;
    const now = Date.now();
    const rateData = this.requestAttemptCounts.get(rateKey) || { count: 0, windowStart: now };

    if (now - rateData.windowStart > 10 * 60 * 1000) {
      rateData.count = 0;
      rateData.windowStart = now;
    }

    if (rateData.count >= 5) {
      return {
        success: false,
        message: 'Has superado el límite de intentos permitidos. Por seguridad, espera unos minutos.',
        remainingAttempts: 0,
      };
    }

    rateData.count += 1;
    this.requestAttemptCounts.set(rateKey, rateData);

    // Generar código OTP numérico de 6 dígitos
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = now + 10 * 60 * 1000; // 10 minutos de validez

    this.verificationCodes.set(rateKey, {
      code,
      expiresAt,
      attempts: 0,
    });

    return {
      success: true,
      message: `Código de verificación enviado a tu ${contactType === 'email' ? 'correo' : 'teléfono'}.`,
      simulatedCode: code,
      expiresAt: new Date(expiresAt).toISOString(),
      remainingAttempts: 5 - rateData.count,
    };
  }

  /**
   * Verificación de código OTP y consulta segura de solicitudes correspondientes al proyecto y contacto.
   */
  async verifyAndLookupRequests(
    slug: string,
    contactType: ContactLookupType,
    contactValue: string,
    code: string
  ): Promise<{ success: boolean; error?: string; requests?: readonly PublicRequestSummary[] }> {
    const config = this.getPortalConfig(slug);
    if (!config) {
      return { success: false, error: 'Portal del proyecto no encontrado.' };
    }

    const cleanContact = contactValue.trim().toLowerCase();
    const rateKey = `${config.projectId}:${contactType}:${cleanContact}`;
    const record = this.verificationCodes.get(rateKey);

    if (!record) {
      return {
        success: false,
        error: 'No se ha solicitado un código de verificación para este contacto o ya ha expirado.',
      };
    }

    if (Date.now() > record.expiresAt) {
      this.verificationCodes.delete(rateKey);
      return { success: false, error: 'El código de verificación ha expirado. Solicita uno nuevo.' };
    }

    if (record.attempts >= 5) {
      this.verificationCodes.delete(rateKey);
      return { success: false, error: 'Demasiados intentos erróneos. Solicita un nuevo código.' };
    }

    if (record.code !== code.trim()) {
      record.attempts += 1;
      return {
        success: false,
        error: `El código ingresado es incorrecto. Intentos restantes: ${5 - record.attempts}.`,
      };
    }

    // Código validado exitosamente: eliminar el código usado
    this.verificationCodes.delete(rateKey);

    // Recuperar solicitudes ESTRICTAMENTE restringidas al proyecto actual y al contacto proporcionado
    const all = this.requestsService.requests();
    const projectRequests = all.filter((r) => r.projectId === config.projectId);

    const matched = projectRequests.filter((r) => {
      if (contactType === 'email') {
        return r.requesterEmail && r.requesterEmail.trim().toLowerCase() === cleanContact;
      } else {
        const cleanReqPhone = (r.requesterPhone || '').replace(/[^0-9]/g, '');
        const cleanQueryPhone = cleanContact.replace(/[^0-9]/g, '');
        return cleanReqPhone.length > 0 && cleanReqPhone.endsWith(cleanQueryPhone);
      }
    });

    // Ordenar de más reciente a más antiguo
    const sorted = [...matched].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    // Mapear a formato público seguro (SIN exponer notas internas ni datos sensibles)
    const summaries: readonly PublicRequestSummary[] = sorted.map((r) => {
      const publicActivities = r.activities.filter((act) => act.type === 'public_response');
      const latestPublic = publicActivities.length > 0 ? publicActivities[0].content : undefined;

      return {
        id: r.id,
        radicado: r.radicado,
        projectId: r.projectId,
        projectName: r.projectName,
        category: r.category,
        categoryLabel: r.categoryLabel,
        description: r.description,
        spaceLocation: r.spaceLocation,
        status: r.status,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        resolvedAt: r.resolvedAt,
        resolutionDescription: r.resolutionDescription,
        privateTrackingToken: r.privateTrackingToken,
        publicRepliesCount: publicActivities.length,
        latestPublicReply: latestPublic,
      };
    });

    return {
      success: true,
      requests: summaries,
    };
  }

  getTrackingData(query: string): PublicTrackingResult | null {
    if (!query || !query.trim()) {
      return null;
    }

    const clean = query.trim().toUpperCase();
    const list = this.requestsService.requests();

    // Buscar por token exacto o por número de radicado
    const found = list.find(
      (r) =>
        r.privateTrackingToken.toUpperCase() === clean ||
        r.radicado.toUpperCase() === clean
    );

    if (!found) {
      return null;
    }

    // AISLAMIENTO DE SEGURIDAD CRÍTICO:
    // Filtramos ESTRICTAMENTE para que NINGUNA nota interna (internal_note) ni metadata sensible
    // sea expuesta al solicitante externo.
    const publicActivities = found.activities
      .filter((act) => act.type !== 'internal_note')
      .map((act) => ({
        id: act.id,
        requestId: act.requestId,
        type: act.type,
        authorId: act.authorId,
        authorName: act.type === 'public_response' ? act.authorName : 'Equipo de Operaciones',
        authorRole: act.type === 'public_response' ? act.authorRole : undefined,
        content: act.content,
        createdAt: act.createdAt,
        attachments: act.attachments,
        metadata: act.metadata ? { newStatus: act.metadata.newStatus } : undefined,
      }));

    return {
      request: {
        radicado: found.radicado,
        projectName: found.projectName,
        requesterName: found.requesterName,
        spaceLocation: found.spaceLocation,
        category: found.category,
        categoryLabel: found.categoryLabel,
        description: found.description,
        status: found.status,
        createdAt: found.createdAt,
        resolvedAt: found.resolvedAt,
        resolutionDescription: found.resolutionDescription,
        attachments: found.attachments,
      },
      publicActivities,
    };
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}
