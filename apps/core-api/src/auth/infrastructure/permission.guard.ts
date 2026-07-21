import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../domain/principal.js';
import { CheckPermissionService } from '../application/check-permission.service.js';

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
    private readonly checkPermission: CheckPermissionService,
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

    const allowed = await this.checkPermission.hasPermission({
      userId:         principal.userId,
      organizationId: principal.organizationId,
      feature:        meta.feature,
      operation:      meta.operation,
    });

    if (!allowed) {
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
