import { Injectable } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { MemberRole } from '../../../organization/domain/model/org-member.js';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  userRole,
  role as roleTable,
  organisation,
  user as userTable,
  permission,
  rolePermission,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type { Principal } from '../../domain/principal.js';
import type { AuthProvisionPort, ProvisionUserInput } from '../../domain/ports/outbound/auth-provision.port.js';

@Injectable()
export class DrizzleAuthProvisionRepository implements AuthProvisionPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async findExistingPrincipal(sub: string): Promise<Principal | null> {
    const [row] = await this.drizzle.db
      .select({
        userId:         userRole.userId,
        organisationId: userRole.organisationId,
        roleName:       roleTable.name,
        email:          userTable.email,
        firstName:      userTable.firstName,
        lastName:       userTable.lastName,
      })
      .from(userRole)
      .innerJoin(roleTable,     eq(userRole.roleId,         roleTable.id))
      .innerJoin(organisation,  eq(userRole.organisationId, organisation.id))
      .innerJoin(userTable,     eq(userRole.userId,         userTable.id))
      .where(and(eq(userTable.id, sub), eq(userRole.isActive, true)))
      .limit(1);

    if (!row?.userId) return null;

    const role = (row.roleName ?? 'ADMIN') as MemberRole;
    const username = [row.firstName, row.lastName].filter(Boolean).join(' ').trim() || null;

    return {
      userId:             row.userId,
      organizationId:     role === 'SUPER_ADMIN' ? null : row.organisationId,
      role,
      username,
      email:              row.email ?? null,
    };
  }

  async createOrgAndUser(input: ProvisionUserInput): Promise<Principal> {
    const now   = new Date();
    const parts = input.name.split(' ');
    const firstName = (parts[0] ?? '').slice(0, 25) || 'User';
    const lastName  = parts.length > 1 ? parts.slice(1).join(' ').slice(0, 25) || null : null;

    const orgName      = (input.name.slice(0, 25)) || 'New Org';
    const orgDisplay   = (input.name.slice(0, 50)) || 'New Org';
    const orgId        = randomUUID();

    let adminRoleId: string;

    await this.drizzle.db.transaction(async (tx) => {
      // 1. Look up or create the ADMIN role.
      const [existingRole] = await tx
        .select({ id: roleTable.id })
        .from(roleTable)
        .where(eq(roleTable.name, 'ADMIN'))
        .limit(1);

      if (existingRole) {
        adminRoleId = existingRole.id;
      } else {
        adminRoleId = randomUUID();
        await tx.insert(roleTable).values({
          id:        adminRoleId,
          name:      'ADMIN',
          isActive:  true,
          createdAt: now,
          createdBy: input.sub,
        });
      }

      // 2. Create the organisation.
      await tx.insert(organisation).values({
        id:          orgId,
        tenantId:    randomUUID(),
        name:        orgName,
        city:        'Unknown',
        state:       'Unknown',
        country:     'Unknown',
        email:       input.email,
        phoneNumber: '0000000000',
        pinCode:     '000000',
        branding:    {},
        displayName: orgDisplay,
        isActive:    true,
        createdAt:   now,
        createdBy:   input.sub,
      });

      // 3. Create the user (ignore if the row already exists).
      await tx.insert(userTable).values({
        id:          input.sub,
        firstName,
        lastName:    lastName ?? undefined,
        countryCode: 'IN',
        email:       input.email,
        createdAt:   now,
        createdBy:   input.sub,
        isActive:    true,
      }).onConflictDoNothing();

      // 4. Assign the ADMIN role via user_role.
      const userRoleId = randomUUID();
      await tx.insert(userRole).values({
        id:             userRoleId,
        userId:         input.sub,
        roleId:         adminRoleId!,
        organisationId: orgId,
        isActive:       true,
        createdAt:      now,
        createdBy:      input.sub,
      });

      // 5. Grant all seeded permissions to the new user_role.
      const allPermissions = await tx.select({ id: permission.id }).from(permission);
      if (allPermissions.length > 0) {
        await tx.insert(rolePermission).values(
          allPermissions.map(p => ({
            id:           randomUUID(),
            permissionId: p.id,
            userRoleId,
            isActive:     true,
            createdAt:    now,
            createdBy:    input.sub,
          })),
        );
      }
    });

    return {
      userId:             input.sub,
      organizationId:     orgId,
      role:               'ADMIN' as MemberRole,
      username:           input.name,
      email:              input.email,
    };
  }
}
