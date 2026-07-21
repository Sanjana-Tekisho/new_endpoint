export interface PermissionCheck {
  userId: string;
  organizationId: string;
  feature: string;
  operation: 'read' | 'write';
}

export interface PermissionRepositoryPort {
  hasPermission(check: PermissionCheck): Promise<boolean>;
}

export const PERMISSION_REPOSITORY_PORT = Symbol('PermissionRepositoryPort');
