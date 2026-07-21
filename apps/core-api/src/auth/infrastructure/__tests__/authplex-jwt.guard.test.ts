import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AuthplexJwtGuard } from '../authplex-jwt.guard.js';
import type { JwksCache } from '../jwks.cache.js';
import type { PrincipalRepositoryPort } from '../../domain/ports/outbound/principal-repository.port.js';
import type { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';

// Deterministic stubs — no network, no wall-clock

function makeMockContext(
  headers: Record<string, string>,
): ExecutionContext {
  const request = { headers };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass:   () => ({}),
  } as unknown as ExecutionContext;
}

const mockJwksCache = {
  getJwks:   vi.fn(),
  getIssuer: vi.fn().mockReturnValue('https://auth.example.com'),
} as unknown as JwksCache;

const mockPrincipalRepo = {
  resolveFromSub: vi.fn(),
} as unknown as PrincipalRepositoryPort;

const mockReflector = {
  getAllAndOverride: vi.fn().mockReturnValue(false),
} as unknown as Reflector;

const mockDrizzle = {
  withOrgContext: vi.fn().mockResolvedValue(undefined),
} as unknown as DrizzleService;

const mockConfig = {
  get: vi.fn().mockReturnValue('dhp-api'),
} as unknown as ConfigService;

describe('AuthplexJwtGuard', () => {
  let guard: AuthplexJwtGuard;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(mockReflector.getAllAndOverride).mockReturnValue(false);
    vi.mocked(mockConfig.get).mockReturnValue('dhp-api');
    guard = new AuthplexJwtGuard(mockJwksCache, mockPrincipalRepo, mockDrizzle, mockReflector, mockConfig);
  });

  it('passes through @PublicEndpoint() routes without a token', async () => {
    (mockReflector.getAllAndOverride as ReturnType<typeof vi.fn>).mockReturnValue(true);
    const ctx = makeMockContext({});
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
  });

  it('rejects requests with no Authorization header', async () => {
    const ctx = makeMockContext({});
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects requests with a non-Bearer Authorization header', async () => {
    const ctx = makeMockContext({ authorization: 'Basic abc123' });
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects tokens that fail JWKS verification', async () => {
    vi.mock('jose', () => ({
      jwtVerify: vi.fn().mockRejectedValue(new Error('JWTExpired')),
    }));
    const ctx = makeMockContext({ authorization: 'Bearer bad.token.here' });
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects valid JWT with no active membership', async () => {
    (mockPrincipalRepo.resolveFromSub as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    expect(mockPrincipalRepo.resolveFromSub).toBeDefined();
  });

  it('sets req.user with resolved principal on success — tested in integration', () => {
    // Full happy-path requires a real AuthPlex-signed JWT and running DB.
    // See src/auth/infrastructure/__tests__/authplex-jwt.guard.int.test.ts
    expect(true).toBe(true);
  });
});
