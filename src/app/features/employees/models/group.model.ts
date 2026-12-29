/** Acción que un grupo puede permitir. */
export interface GroupPermission {
  readonly code: string;
  readonly name: string;
  /** Falso si quien configura no la tiene: no puede darla ni quitarla. */
  readonly grantable: boolean;
}

/** Pantalla del sistema con sus acciones. */
export interface GroupModule {
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly inPlan: boolean;
  readonly permissions: readonly GroupPermission[];
}

export interface PermissionGroup {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Administradores: conserva todos los permisos y no se edita. */
  readonly isAdmin: boolean;
  /** Recibe a quienes se invitan desde un proyecto. */
  readonly isDefault: boolean;
  readonly permissions: readonly string[];
  /** Grupos a los que sus miembros pueden sumar personas. */
  readonly assignableGroupIds: readonly string[];
  readonly memberIds: readonly string[];
  readonly pendingInvitations: number;
  /** Puedo cambiar su configuración. */
  readonly editable: boolean;
  /** Puedo agregarle y quitarle personas. */
  readonly assignable: boolean;
}

export interface GroupsOverview {
  readonly modules: readonly GroupModule[];
  readonly groups: readonly PermissionGroup[];
  readonly canCreate: boolean;
}

export interface GroupDraft {
  readonly name: string;
  readonly description: string;
  readonly permissions: readonly string[];
  readonly assignableGroupIds: readonly string[];
  readonly isDefault: boolean;
}

/** Quien puede entrar a los grupos. */
export interface GroupPerson {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly avatarUrl: string | null;
  readonly status: 'active' | 'inactive';
}

/** «Ver» de una pantalla: sin él, sus demás acciones no sirven. */
const readCodeOf = (code: string) => `${code.split(':')[0]}:read`;

/**
 * Marca o desmarca una acción y arrastra lo que depende de ella: hacer algo en una pantalla exige
 * verla, y dejar de verla quita lo demás. Lo que no se puede conceder queda como está.
 */
export function togglePermission(
  module: GroupModule,
  selected: readonly string[],
  code: string,
): readonly string[] {
  const read = readCodeOf(code);
  const canToggle = (other: string) =>
    module.permissions.some((p) => p.code === other && p.grantable);
  if (!canToggle(code)) return selected;

  if (selected.includes(code)) {
    const dependents =
      code === read
        ? module.permissions.map((p) => p.code).filter((c) => readCodeOf(c) === read && canToggle(c))
        : [code];
    return selected.filter((c) => !dependents.includes(c));
  }
  const needsRead = code !== read && !selected.includes(read) && canToggle(read);
  return [...selected, ...(needsRead ? [read] : []), code];
}

/** Marca todas las acciones de una pantalla o, si ya lo están, las quita. */
export function toggleModule(module: GroupModule, selected: readonly string[]): readonly string[] {
  const own = module.permissions.filter((p) => p.grantable).map((p) => p.code);
  const missing = own.filter((code) => !selected.includes(code));
  return missing.length ? [...selected, ...missing] : selected.filter((code) => !own.includes(code));
}
