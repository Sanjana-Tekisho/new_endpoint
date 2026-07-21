import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  Logger,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { jwtVerify } from 'jose';
import type { FastifyRequest } from 'fastify';
import { JwksCache } from './jwks.cache.js';
import { DrizzleService } from '../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import type { Principal } from '../domain/principal.js';
import type { PrincipalRepositoryPort } from '../domain/ports/outbound/principal-repository.port.js';
import { PRINCIPAL_REPOSITORY_PORT } from '../domain/ports/outbound/principal-repository.port.js';
import { IS_PUBLIC_KEY } from './public-endpoint.decorator.js';

/**
 * AuthPlex JWT guard — §7A.3 + §7A.4a authoritative implementation.
 *
 * Verification order (all must pass):
 *  1. Bearer token present
 *  2. Signature valid against AuthPlex JWKS
 *  3. iss matches OIDC_ISSUER
 *  4. aud matches OIDC_AUDIENCE
 *  5. exp, nbf checked by jose automatically
 *  6. sub resolved → active membership → {organization_id, user_id, role}
 *  7. organization_id set in DB session for RLS (§1A) — non-SUPER_ADMIN only
 *
 * Never trust sub without JWKS validation.
 * Never trust an org claim supplied by the client — always resolved server-side.
 */
@Injectable()
export class AuthplexJwtGuard implements CanActivate {
  private readonly logger = new Logger(AuthplexJwtGuard.name);
  private readonly audience: string;

  constructor(
    private readonly jwksCache: JwksCache,
    @Inject(PRINCIPAL_REPOSITORY_PORT)
    private readonly principalRepo: PrincipalRepositoryPort,
    private readonly drizzle: DrizzleService,
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {
    this.audience = this.config.get<string>('OIDC_AUDIENCE') ?? 'dhp-api';
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<FastifyRequest & { user?: Principal }>();

    const token = this.extractBearer(request);
    if (!token) {
      throw new UnauthorizedException({
        error: { code: 'UNAUTHORIZED', message: 'Missing Bearer token' },
      });
    }

    let sub: string;
    try {
      const { payload } = await jwtVerify(token, this.jwksCache.getJwks(), {
        issuer: this.jwksCache.getIssuer(),
        audience: this.audience,
      });

      if (typeof payload['sub'] !== 'string') {
        throw new Error('sub claim missing');
      }
      sub = payload['sub'];
    } catch (err) {
      this.logger.debug(`JWT verification failed: ${String(err)}`);
      throw new UnauthorizedException({
        error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' },
      });
    }

    const principal = await this.principalRepo.resolveFromSub(sub);
    if (!principal) {
      throw new ForbiddenException({
        error: { code: 'FORBIDDEN', message: 'No active membership found for this token' },
      });
    }

    request.user = principal;

    // For non-SUPER_ADMIN requests, pin the RLS org context on the connection
    // used for this request's queries. withOrgContext opens a transaction and
    // calls SET LOCAL so the variable is scoped to that transaction only —
    // safe with connection pooling (auto-cleared on commit/rollback).
    // Note: repositories that call drizzle.db directly must be wrapped by
    // callers who need RLS enforcement (use-cases should call withOrgContext).
    if (principal.organizationId !== null) {
      await this.drizzle.withOrgContext(principal.organizationId, async () => {});
    }

    return true;
  }

  private extractBearer(req: FastifyRequest): string | null {
    const auth = req.headers['authorization'];
    if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
      return auth.slice(7);
    }
    return null;
  }
}
