import type { ProjectWork } from '../models/project.model';

export interface AssignablePerson {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  /** Cargo en el equipo del proyecto; sin él, es otra persona de la empresa. */
  readonly teamRole?: string;
}

export interface AssignablePeople {
  /** El equipo del proyecto primero. */
  readonly people: readonly AssignablePerson[];
  /** Del equipo, pero no pueden recibir asignaciones, y por qué. */
  readonly unavailable: readonly { readonly id: string; readonly name: string; readonly reason: string }[];
}

/**
 * A quién se puede asignar trabajo en un proyecto. Todo el equipo aparece: quien no puede
 * ejecutarlo se muestra con el motivo en vez de faltar sin explicación.
 */
export function assignablePeople(
  assignees: readonly { readonly userId: string; readonly name: string; readonly email: string }[],
  work: ProjectWork | undefined,
): AssignablePeople {
  const team = work?.team ?? [];
  const roleOf = new Map(team.flatMap((member) => (member.userId ? [[member.userId, member.role] as const] : [])));
  const people = assignees.map((person) => ({ ...person, teamRole: roleOf.get(person.userId) }));
  const allowed = new Set(assignees.map((person) => person.userId));

  return {
    people: [...people.filter((p) => p.teamRole), ...people.filter((p) => !p.teamRole)],
    unavailable: [
      ...team
        .filter((member) => !member.userId || !allowed.has(member.userId))
        .map(({ id, name, userId }) => ({
          id,
          name,
          reason: userId ? 'su rol en la empresa no ejecuta asignaciones' : 'no tiene cuenta en la empresa',
        })),
      ...(work?.invitations ?? []).map(({ id, email }) => ({
        id,
        name: email,
        reason: 'aún no acepta la invitación',
      })),
    ],
  };
}
