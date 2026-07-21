import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionGuard, PERMISSION_KEY } from '../permission.guard.js';
import type { CheckPermissionService } from '../../application/check-permission.service.js';
import type { Principal } from '../../domain/principal.js';

function makePrincipal(overrides: Partial<Principal> = {}): Principal {
  return { userId: 'u1', organizationId: 'org-1', role: 'ADMIN', username: null, email: null, ...overrides };
}

function makeCtx(principal: Principal | undefined, meta: { feature: string; operation: 'read' | 'write' } | undefined): ExecutionContext {
  const req = { user: principal };
  const reflector = { getAllAndOverride: vi.fn().mockReturnValue(meta) };
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => ({}),
    getClass: () => ({}),
    _reflector: reflector,
  } as unknown as ExecutionContext;
}

function makeReflector(meta: { feature: string; operation: 'read' | 'write' } | undefined): Reflector {
  return { getAllAndOverride: vi.fn().mockReturnValue(meta) } as unknown as Reflector;
}

function makeService(result: boolean): CheckPermissionService {
  return { hasPermission: vi.fn().mockResolvedValue(result) } as unknown as CheckPermissionService;
}

describe('PermissionGuard', () => {
  it('passes through when no @RequirePermission decorator', async () => {
    const guard = new PermissionGuard(makeReflector(undefined), makeService(false));
    const ctx = makeCtx(makePrincipal(), undefined);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('passes through for SUPER_ADMIN without calling the service', async () => {
    const service = makeService(false);
    const guard = new PermissionGuard(makeReflector({ feature: 'billing', operation: 'write' }), service);
    const ctx = makeCtx(makePrincipal({ role: 'SUPER_ADMIN', organizationId: null }), undefined);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(service.hasPermission).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when no principal', async () => {
    const guard = new PermissionGuard(makeReflector({ feature: 'billing', operation: 'read' }), makeService(true));
    const ctx = makeCtx(undefined, undefined);
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('throws ForbiddenException when principal has no organizationId', async () => {
    const guard = new PermissionGuard(makeReflector({ feature: 'billing', operation: 'read' }), makeService(true));
    const ctx = makeCtx(makePrincipal({ organizationId: null }), undefined);
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('allows when service returns true', async () => {
    const guard = new PermissionGuard(makeReflector({ feature: 'reports', operation: 'read' }), makeService(true));
    const ctx = makeCtx(makePrincipal(), undefined);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('throws ForbiddenException when service returns false', async () => {
    const guard = new PermissionGuard(makeReflector({ feature: 'reports', operation: 'write' }), makeService(false));
    const ctx = makeCtx(makePrincipal(), undefined);
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('passes correct check params to service', async () => {
    const service = makeService(true);
    const guard = new PermissionGuard(makeReflector({ feature: 'scheduling', operation: 'write' }), service);
    const ctx = makeCtx(makePrincipal({ userId: 'u-42', organizationId: 'org-99' }), undefined);
    await guard.canActivate(ctx);
    expect(service.hasPermission).toHaveBeenCalledWith({
      userId: 'u-42', organizationId: 'org-99', feature: 'scheduling', operation: 'write',
    });
  });

  it('ForbiddenException message includes feature and operation', async () => {
    const guard = new PermissionGuard(makeReflector({ feature: 'billing', operation: 'write' }), makeService(false));
    const ctx = makeCtx(makePrincipal(), undefined);
    try {
      await guard.canActivate(ctx);
    } catch (e) {
      expect(e).toBeInstanceOf(ForbiddenException);
      const body = (e as ForbiddenException).getResponse() as Record<string, unknown>;
      expect(JSON.stringify(body)).toContain('billing:write');
    }
  });
});
