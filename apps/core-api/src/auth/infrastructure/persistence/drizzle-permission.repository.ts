import { Injectable } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  permission,
  rolePermission,
  userRole,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type { PermissionCheck, PermissionRepositoryPort } from '../../domain/ports/outbound/permission-repository.port.js';

@Injectable()
export class DrizzlePermissionRepository implements PermissionRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async hasPermission({ userId, organizationId, feature, operation }: PermissionCheck): Promise<boolean> {
    const [row] = await this.drizzle.db
      .select({ permissionId: permission.id })
      .from(permission)
      .innerJoin(rolePermission, eq(rolePermission.permissionId, permission.id))
      .innerJoin(userRole, eq(rolePermission.userRoleId, userRole.id))
      .where(
        and(
          eq(userRole.userId,         userId),
          eq(userRole.organisationId, organizationId),
          eq(userRole.isActive,       true),
          eq(rolePermission.isActive, true),
          eq(permission.feature,      feature),
          eq(permission.operation,    operation),
        ),
      )
      .limit(1);

    return row !== undefined;
  }
}
