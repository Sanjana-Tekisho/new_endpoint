import { Injectable, Inject } from '@nestjs/common';
import type { PermissionCheck, PermissionRepositoryPort } from '../domain/ports/outbound/permission-repository.port.js';
import { PERMISSION_REPOSITORY_PORT } from '../domain/ports/outbound/permission-repository.port.js';

@Injectable()
export class CheckPermissionService {
  constructor(
    @Inject(PERMISSION_REPOSITORY_PORT)
    private readonly permissionRepo: PermissionRepositoryPort,
  ) {}

  hasPermission(check: PermissionCheck): Promise<boolean> {
    return this.permissionRepo.hasPermission(check);
  }
}
