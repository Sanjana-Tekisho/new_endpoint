import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwksCache } from './infrastructure/jwks.cache.js';
import { AuthplexJwtGuard } from './infrastructure/authplex-jwt.guard.js';
import { RbacGuard } from './infrastructure/rbac.guard.js';
import { PermissionGuard } from './infrastructure/permission.guard.js';
import { ProvisionUserUseCase } from './application/provision-user.use-case.js';
import { ResolvePrincipalService } from './application/resolve-principal.service.js';
import { CheckPermissionService } from './application/check-permission.service.js';
import { DrizzlePermissionRepository } from './infrastructure/persistence/drizzle-permission.repository.js';
import { PERMISSION_REPOSITORY_PORT } from './domain/ports/outbound/permission-repository.port.js';
import { AuthController } from './infrastructure/http/auth.controller.js';
import { DrizzlePrincipalRepository } from './infrastructure/persistence/drizzle-principal.repository.js';
import { DrizzleAuthProvisionRepository } from './infrastructure/persistence/drizzle-auth-provision.repository.js';
import { PRINCIPAL_REPOSITORY_PORT } from './domain/ports/outbound/principal-repository.port.js';
import { AUTH_PROVISION_PORT } from './domain/ports/outbound/auth-provision.port.js';

@Module({
  controllers: [AuthController],
  providers: [
    JwksCache,
    ProvisionUserUseCase,
    ResolvePrincipalService,
    CheckPermissionService,
    { provide: PERMISSION_REPOSITORY_PORT, useClass: DrizzlePermissionRepository },
    { provide: PRINCIPAL_REPOSITORY_PORT, useClass: DrizzlePrincipalRepository },
    { provide: AUTH_PROVISION_PORT, useClass: DrizzleAuthProvisionRepository },
    // Register guards globally via APP_GUARD — order matters:
    // 1. JWT guard runs first (sets req.user)
    // 2. RBAC guard runs second (checks req.user.role)
    // 3. Permission guard — checks DB-stored role→permission mappings for @RequirePermission routes
    { provide: APP_GUARD, useClass: AuthplexJwtGuard },
    { provide: APP_GUARD, useClass: RbacGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
  ],
  exports: [JwksCache],
})
export class AuthModule {}
