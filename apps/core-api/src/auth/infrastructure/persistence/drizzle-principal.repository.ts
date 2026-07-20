import { Injectable } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import type { SubscriptionStatus } from '@dhp/types';
import type { MemberRole } from '../../../organization/domain/model/org-member.js';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  userRole,
  role as roleTable,
  organisation,
  user as userTable,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type { Principal } from '../../domain/principal.js';
import type { PrincipalRepositoryPort } from '../../domain/ports/outbound/principal-repository.port.js';

@Injectable()
export class DrizzlePrincipalRepository implements PrincipalRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async resolveFromSub(sub: string): Promise<Principal | null> {
    const [row] = await this.drizzle.db
      .select({
        userId:         userRole.userId,
        organisationId: userRole.organisationId,
        roleName:       roleTable.name,
        firstName:      userTable.firstName,
        lastName:       userTable.lastName,
        email:          userTable.email,
      })
      .from(userRole)
      .innerJoin(roleTable, eq(userRole.roleId, roleTable.id))
      .innerJoin(organisation, eq(userRole.organisationId, organisation.id))
      .innerJoin(userTable, eq(userRole.userId, userTable.id))
      .where(and(eq(userRole.userId, sub), eq(userRole.isActive, true)))
      .limit(1);

    if (!row?.userId) return null;

    const role = row.roleName as MemberRole;
    const username = [row.firstName, row.lastName].filter(Boolean).join(' ').trim() || null;

    return {
      userId:             row.userId,
      organizationId:     role === 'SUPER_ADMIN' ? null : row.organisationId,
      role,
      subscriptionStatus: 'ACTIVE' as SubscriptionStatus,
      username,
      email:              row.email ?? null,
    };
  }
}
