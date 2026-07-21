import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { eq, and } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../domain/principal.js';
import { DrizzleService } from '../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  permission,
  rolePermission,
  userRole,
} from '../../shared-kernel/infrastructure/persistence/drizzle/schema.js';

export interface PermissionMeta {
  feature: string;
  operation: 'read' | 'write';
}

export const PERMISSION_KEY = 'permission';
export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN';

export const RequirePermission = (
  feature: string,
  operation: 'read' | 'write',
): MethodDecorator & ClassDecorator =>
  SetMetadata(PERMISSION_KEY, { feature, operation });

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly drizzle: DrizzleService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const meta = this.reflector.getAllAndOverride<PermissionMeta | undefined>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!meta) return true;

    const req = context.switchToHttp().getRequest<FastifyRequest & { user?: Principal }>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException({ error: { code: 'FORBIDDEN', message: 'Not authenticated' } });
    }

    if (principal.role === SUPER_ADMIN_ROLE) return true;

    if (!principal.organizationId) {
      throw new ForbiddenException({ error: { code: 'FORBIDDEN', message: 'No organisation context' } });
    }

    const [row] = await this.drizzle.db
      .select({ permissionId: permission.id })
      .from(permission)
      .innerJoin(rolePermission, eq(rolePermission.permissionId, permission.id))
      .innerJoin(userRole, eq(rolePermission.userRoleId, userRole.id))
      .where(
        and(
          eq(userRole.userId,         principal.userId),
          eq(userRole.organisationId, principal.organizationId),
          eq(userRole.isActive,       true),
          eq(rolePermission.isActive, true),
          eq(permission.feature,      meta.feature),
          eq(permission.operation,    meta.operation),
        ),
      )
      .limit(1);

    if (!row) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: `Requires permission: ${meta.feature}:${meta.operation}`,
        },
      });
    }

    return true;
  }
}
