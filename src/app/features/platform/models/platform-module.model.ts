/** Plan vinculado a un módulo en el catálogo de plataforma. */
export interface PlatformModulePlanRef {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly isActive: boolean;
}

/** Permiso declarado en código para un módulo. */
export interface PlatformModulePermissionRef {
  readonly code: string;
  readonly name: string;
  readonly type: 'module_access' | 'action';
}

/** Elemento completo del catálogo de módulos (`GET /api/platform/modules/catalog`). */
export interface PlatformModuleCatalogItem {
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
  readonly scope: 'platform' | 'tenant';
  readonly assignable: boolean;
  readonly plans: readonly PlatformModulePlanRef[];
  readonly permissions: readonly PlatformModulePermissionRef[];
}
