import type { BadgeVariant } from '@shared/components/badge/badge.component';

export type InvitationStatus = 'sent' | 'failed' | 'link' | 'opened' | 'visited' | 'accepted' | 'expired' | 'revoked';

export interface TrackedInvitation {
  readonly id: string;
  readonly email: string;
  readonly status: InvitationStatus;
  /** Grupos de permisos, separados por coma; el cargo va en cada proyecto. */
  readonly groupNames: string | null;
  readonly invitedBy: string | null;
  readonly acceptedBy: string | null;
  readonly createdAt: string;
  readonly lastSentAt: string;
  readonly expiresAt: string;
  /** Aproximada: hay correos que bloquean la imagen que la detecta. */
  readonly openedAt: string | null;
  readonly visitedAt: string | null;
  readonly acceptedAt: string | null;
  readonly revokedAt: string | null;
  /** Cuándo se generó el último enlace para entregarlo a mano. */
  readonly linkAt?: string | null;
  /** No hay correo, o el suyo no salió: se le puede entregar el enlace. */
  readonly canCopyLink?: boolean;
  /** Correos que salieron, contando los reenvíos. */
  readonly sends: number;
  readonly projects: readonly { readonly id: string; readonly name: string; readonly position: string }[];
}

export interface InvitationsPage {
  readonly items: readonly TrackedInvitation[];
  readonly total: number;
  readonly emailAvailable: boolean;
}

export const INVITATION_STATUS: Record<InvitationStatus, { readonly label: string; readonly variant: BadgeVariant }> = {
  sent: { label: 'Enviada', variant: 'neutral' },
  failed: { label: 'Sin enviar', variant: 'warning' },
  link: { label: 'Enlace creado', variant: 'info' },
  opened: { label: 'Correo abierto', variant: 'info' },
  visited: { label: 'Entró al enlace', variant: 'primary' },
  accepted: { label: 'Aceptada', variant: 'success' },
  expired: { label: 'Vencida', variant: 'warning' },
  revoked: { label: 'Anulada', variant: 'neutral' },
};

/** Pasos del recorrido, en orden. */
export type InvitationStepId = 'sent' | 'opened' | 'visited' | 'accepted';

export interface InvitationStep {
  readonly id: InvitationStepId;
  readonly label: string;
  readonly done: boolean;
  readonly at: string | null;
}

/** Quien llegó a un paso pasó por los anteriores, aunque no se detectara la apertura. */
export function invitationSteps(invitation: TrackedInvitation): readonly InvitationStep[] {
  const accepted = invitation.acceptedAt !== null;
  const visited = accepted || invitation.visitedAt !== null;
  const opened = visited || invitation.openedAt !== null;
  const byLink = !invitation.sends && !!invitation.linkAt;
  const sent = opened || invitation.sends > 0 || byLink;
  return [
    { id: 'sent', label: byLink ? 'Enlace creado' : 'Enviada', done: sent, at: sent ? (byLink ? invitation.linkAt! : invitation.lastSentAt) : null },
    { id: 'opened', label: 'Abierta', done: opened, at: invitation.openedAt },
    { id: 'visited', label: 'Entró al enlace', done: visited, at: invitation.visitedAt },
    { id: 'accepted', label: 'Aceptada', done: accepted, at: invitation.acceptedAt },
  ];
}

export interface FunnelStage {
  readonly id: InvitationStepId;
  readonly label: string;
  readonly count: number;
  /** Sobre las enviadas, de 0 a 100. */
  readonly percent: number;
}

/** Cuántas invitaciones llegaron a cada paso. */
export function invitationFunnel(invitations: readonly TrackedInvitation[]): readonly FunnelStage[] {
  const labels: Record<InvitationStepId, string> = {
    sent: 'Enviadas o con enlace',
    opened: 'Correo abierto',
    visited: 'Entraron al enlace',
    accepted: 'Aceptadas',
  };
  const steps = invitations.map(invitationSteps);
  const reached = (id: InvitationStepId) => steps.filter((s) => s.some((step) => step.id === id && step.done)).length;
  const sent = reached('sent');
  return (Object.keys(labels) as InvitationStepId[]).map((id) => {
    const count = reached(id);
    return { id, label: labels[id], count, percent: sent ? Math.round((count / sent) * 100) : 0 };
  });
}
