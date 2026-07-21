import { Injectable, Inject } from '@nestjs/common';
import type { Principal } from '../domain/principal.js';
import type { PrincipalRepositoryPort } from '../domain/ports/outbound/principal-repository.port.js';
import { PRINCIPAL_REPOSITORY_PORT } from '../domain/ports/outbound/principal-repository.port.js';

@Injectable()
export class ResolvePrincipalService {
  constructor(
    @Inject(PRINCIPAL_REPOSITORY_PORT)
    private readonly principalRepo: PrincipalRepositoryPort,
  ) {}

  fromSub(sub: string): Promise<Principal | null> {
    return this.principalRepo.resolveFromSub(sub);
  }
}
