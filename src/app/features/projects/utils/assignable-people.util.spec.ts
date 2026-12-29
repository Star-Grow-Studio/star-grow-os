import { describe, expect, it } from 'vitest';

import type { ProjectTeamMember, ProjectWork } from '../models/project.model';
import { assignablePeople } from './assignable-people.util';

const member = (id: string, name: string, userId?: string): ProjectTeamMember =>
  ({ id, name, userId, role: 'Residente', initials: '', taskCount: 0 }) as ProjectTeamMember;

const WORK: ProjectWork = {
  team: [member('m-1', 'Ana', 'u-ana'), member('m-2', 'Edras'), member('m-3', 'Lía', 'u-lia')],
  invitations: [{ id: 'i-1', email: 'nueva@acme.co', role: 'Residente', expired: false }],
  tasks: [],
  activities: [],
};
const ASSIGNEES = [
  { userId: 'u-1', name: 'Abel', email: 'abel@acme.co' },
  { userId: 'u-ana', name: 'Ana', email: 'ana@acme.co' },
];

describe('assignablePeople', () => {
  it('pone primero al equipo del proyecto, con su cargo', () => {
    expect(assignablePeople(ASSIGNEES, WORK).people.map((p) => [p.name, p.teamRole])).toEqual([
      ['Ana', 'Residente'],
      ['Abel', undefined],
    ]);
  });

  it('explica por qué no se puede asignar al resto del equipo', () => {
    expect(assignablePeople(ASSIGNEES, WORK).unavailable.map((p) => [p.name, p.reason])).toEqual([
      ['Edras', 'no tiene cuenta en la empresa'],
      ['Lía', 'su rol en la empresa no ejecuta asignaciones'],
      ['nueva@acme.co', 'aún no acepta la invitación'],
    ]);
  });

  it('sin datos del equipo (por ejemplo, sin conexión) ofrece a los colaboradores', () => {
    expect(assignablePeople(ASSIGNEES, undefined)).toMatchObject({ people: ASSIGNEES, unavailable: [] });
  });
});
