import { Injectable, Logger } from '@nestjs/common';
import { eq, and, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { ok, err, NotFoundError, ValidationError } from '../../../shared-kernel/domain/result.js';
import type { Result, DomainError } from '../../../shared-kernel/domain/result.js';
import type { OrgMemberRepositoryPort } from '../../domain/ports/outbound/org-member-repository.port.js';
import type { OrgMember } from '../../domain/model/org-member.js';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  userRole,
  role as roleTable,
  user as userTable,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';

// Row type returned by user_role JOIN role queries
interface UserRoleWithRoleName {
  id: string;
  userId: string;
  organisationId: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date | null;
  roleName: string | null;
}

@Injectable()
export class DrizzleOrgMemberRepository implements OrgMemberRepositoryPort {
  private readonly logger = new Logger(DrizzleOrgMemberRepository.name);

  constructor(private readonly drizzle: DrizzleService) {}

  // ─── Private helpers ────────────────────────────────────────────────────────

  /**
   * Get an existing role by name or create it if absent.
   * Returns the role id.
   */
  private async findOrCreateRole(roleName: string): Promise<string> {
    const [existing] = await this.drizzle.db
      .select({ id: roleTable.id })
      .from(roleTable)
      .where(eq(roleTable.name, roleName))
      .limit(1);

    if (existing) return existing.id;

    const now = new Date();
    const newId = randomUUID();
    // created_by is required NOT NULL — use a sentinel system UUID
    const systemId = '00000000-0000-0000-0000-000000000000';

    await this.drizzle.db.insert(roleTable).values({
      id:        newId,
      name:      roleName,
      isActive:  true,
      createdAt: now,
      createdBy: systemId,
      updatedAt: now,
      updatedBy: systemId,
    });

    return newId;
  }

  private toDomain(row: UserRoleWithRoleName): OrgMember {
    return {
      id:             row.id,
      organizationId: row.organisationId,
      userId:         row.userId,
      role:           (row.roleName ?? 'MEMBER') as OrgMember['role'],
      status:         row.isActive ? 'ACTIVE' : 'REMOVED',
      invitedBy:      null,
      invitedEmail:   '',
      inviteToken:    null,
      createdAt:      row.createdAt,
      updatedAt:      row.updatedAt ?? row.createdAt,
    };
  }

  // ─── Port implementation ────────────────────────────────────────────────────

  async findById(id: string): Promise<OrgMember | null> {
    const [row] = await this.drizzle.db
      .select({
        id:             userRole.id,
        userId:         userRole.userId,
        organisationId: userRole.organisationId,
        isActive:       userRole.isActive,
        createdAt:      userRole.createdAt,
        updatedAt:      userRole.updatedAt,
        roleName:       roleTable.name,
      })
      .from(userRole)
      .innerJoin(roleTable, eq(userRole.roleId, roleTable.id))
      .where(eq(userRole.id, id))
      .limit(1);

    return row ? this.toDomain(row) : null;
  }

  async findByOrgAndUser(organizationId: string, userId: string): Promise<OrgMember | null> {
    const [row] = await this.drizzle.db
      .select({
        id:             userRole.id,
        userId:         userRole.userId,
        organisationId: userRole.organisationId,
        isActive:       userRole.isActive,
        createdAt:      userRole.createdAt,
        updatedAt:      userRole.updatedAt,
        roleName:       roleTable.name,
      })
      .from(userRole)
      .innerJoin(roleTable, eq(userRole.roleId, roleTable.id))
      .where(
        and(
          eq(userRole.organisationId, organizationId),
          eq(userRole.userId, userId),
          eq(userRole.isActive, true),
        ),
      )
      .limit(1);

    return row ? this.toDomain(row) : null;
  }

  /** initv2 has no invite concept — always returns null. */
  async findByInviteToken(_token: string): Promise<OrgMember | null> {
    return null;
  }

  async linkUser(membershipId: string, userId: string): Promise<Result<OrgMember, DomainError>> {
    const now = new Date();

    const [updated] = await this.drizzle.db
      .update(userRole)
      .set({ userId, isActive: true, updatedAt: now })
      .where(eq(userRole.id, membershipId))
      .returning();

    if (!updated) return err(new NotFoundError('OrgMember', membershipId));

    const member = await this.findById(membershipId);
    if (!member) return err(new NotFoundError('OrgMember', membershipId));

    return ok(member);
  }

  async findActiveByOrg(organizationId: string): Promise<OrgMember[]> {
    const rows = await this.drizzle.db
      .select({
        id:             userRole.id,
        userId:         userRole.userId,
        organisationId: userRole.organisationId,
        isActive:       userRole.isActive,
        createdAt:      userRole.createdAt,
        updatedAt:      userRole.updatedAt,
        roleName:       roleTable.name,
      })
      .from(userRole)
      .innerJoin(roleTable, eq(userRole.roleId, roleTable.id))
      .where(
        and(
          eq(userRole.organisationId, organizationId),
          eq(userRole.isActive, true),
        ),
      );

    return rows.map((r) => this.toDomain(r));
  }

  async findActiveByOrgWithUser(
    organizationId: string,
  ): Promise<(OrgMember & { userEmail: string | null; username: string | null })[]> {
    const rows = await this.drizzle.db
      .select({
        id:             userRole.id,
        userId:         userRole.userId,
        organisationId: userRole.organisationId,
        isActive:       userRole.isActive,
        createdAt:      userRole.createdAt,
        updatedAt:      userRole.updatedAt,
        roleName:       roleTable.name,
        userEmail:      userTable.email,
        firstName:      userTable.firstName,
        lastName:       userTable.lastName,
      })
      .from(userRole)
      .innerJoin(roleTable, eq(userRole.roleId, roleTable.id))
      .leftJoin(userTable, eq(userRole.userId, userTable.id))
      .where(
        and(
          eq(userRole.organisationId, organizationId),
          eq(userRole.isActive, true),
        ),
      );

    return rows.map((r) => {
      const username =
        r.firstName || r.lastName
          ? `${r.firstName ?? ''}${r.lastName ? ' ' + r.lastName : ''}`.trim()
          : null;

      return {
        ...this.toDomain(r),
        userEmail: r.userEmail ?? null,
        username,
      };
    });
  }

  async countAdminsByOrg(organizationId: string): Promise<number> {
    const [result] = await this.drizzle.db
      .select({ count: sql<number>`count(*)::int` })
      .from(userRole)
      .innerJoin(roleTable, eq(userRole.roleId, roleTable.id))
      .where(
        and(
          eq(userRole.organisationId, organizationId),
          eq(roleTable.name, 'ADMIN'),
          eq(userRole.isActive, true),
        ),
      );

    return result?.count ?? 0;
  }

  async save(membership: OrgMember): Promise<Result<OrgMember, DomainError>> {
    const roleId = await this.findOrCreateRole(membership.role);
    const systemId = '00000000-0000-0000-0000-000000000000';
    const now = new Date();

    await this.drizzle.db.insert(userRole).values({
      id:             membership.id,
      userId:         membership.userId ?? membership.id, // fallback; userId should always be set on save
      roleId,
      organisationId: membership.organizationId,
      isActive:       membership.status === 'ACTIVE',
      createdAt:      membership.createdAt ?? now,
      createdBy:      systemId,
      updatedAt:      membership.updatedAt ?? now,
      updatedBy:      systemId,
    });

    const saved = await this.findById(membership.id);
    if (!saved) return err(new NotFoundError('OrgMember', membership.id));

    return ok(saved);
  }

  async updateStatus(
    id: string,
    organizationId: string,
    status: OrgMember['status'],
  ): Promise<Result<OrgMember, DomainError>> {
    const isActive = status === 'ACTIVE';

    const [updated] = await this.drizzle.db
      .update(userRole)
      .set({ isActive, updatedAt: new Date() })
      .where(
        and(
          eq(userRole.id, id),
          eq(userRole.organisationId, organizationId),
        ),
      )
      .returning({ id: userRole.id });

    if (!updated) return err(new NotFoundError('OrgMember', id));

    const member = await this.findById(id);
    if (!member) return err(new NotFoundError('OrgMember', id));

    return ok(member);
  }

  async updateRole(
    id: string,
    organizationId: string,
    role: OrgMember['role'],
  ): Promise<Result<OrgMember, DomainError>> {
    const roleId = await this.findOrCreateRole(role);

    const [updated] = await this.drizzle.db
      .update(userRole)
      .set({ roleId, updatedAt: new Date() })
      .where(
        and(
          eq(userRole.id, id),
          eq(userRole.organisationId, organizationId),
        ),
      )
      .returning({ id: userRole.id });

    if (!updated) return err(new NotFoundError('OrgMember', id));

    const member = await this.findById(id);
    if (!member) return err(new NotFoundError('OrgMember', id));

    return ok(member);
  }

  async listAdminsByOrg(organizationId: string): Promise<OrgMember[]> {
    const rows = await this.drizzle.db
      .select({
        id:             userRole.id,
        userId:         userRole.userId,
        organisationId: userRole.organisationId,
        isActive:       userRole.isActive,
        createdAt:      userRole.createdAt,
        updatedAt:      userRole.updatedAt,
        roleName:       roleTable.name,
      })
      .from(userRole)
      .innerJoin(roleTable, eq(userRole.roleId, roleTable.id))
      .where(
        and(
          eq(userRole.organisationId, organizationId),
          eq(roleTable.name, 'ADMIN'),
          eq(userRole.isActive, true),
        ),
      )
      .limit(100);

    return rows.map((r) => this.toDomain(r));
  }

  async assignAdmin(
    organizationId: string,
    userId: string,
    _invitedEmail: string,
  ): Promise<Result<OrgMember, DomainError>> {
    const adminRoleId = await this.findOrCreateRole('ADMIN');
    const systemId   = '00000000-0000-0000-0000-000000000000';
    const now        = new Date();

    // Check for an existing user_role record in this org
    const [existing] = await this.drizzle.db
      .select({ id: userRole.id, organisationId: userRole.organisationId })
      .from(userRole)
      .where(
        and(
          eq(userRole.userId, userId),
          eq(userRole.organisationId, organizationId),
        ),
      )
      .limit(1);

    if (existing) {
      // Promote existing record to ADMIN
      await this.drizzle.db
        .update(userRole)
        .set({ roleId: adminRoleId, isActive: true, updatedAt: now })
        .where(eq(userRole.id, existing.id));

      const member = await this.findById(existing.id);
      if (!member) return err(new NotFoundError('OrgMember', existing.id));
      return ok(member);
    }

    // Check the user doesn't already belong to a different organisation
    const [otherOrg] = await this.drizzle.db
      .select({ id: userRole.id })
      .from(userRole)
      .where(eq(userRole.userId, userId))
      .limit(1);

    if (otherOrg) {
      return err(new ValidationError(`User ${userId} already belongs to a different organisation`));
    }

    // Insert new ADMIN record
    const newId = randomUUID();
    await this.drizzle.db.insert(userRole).values({
      id:             newId,
      userId,
      roleId:         adminRoleId,
      organisationId: organizationId,
      isActive:       true,
      createdAt:      now,
      createdBy:      systemId,
      updatedAt:      now,
      updatedBy:      systemId,
    });

    const member = await this.findById(newId);
    if (!member) return err(new NotFoundError('OrgMember', newId));
    return ok(member);
  }

  async revokeAdmin(organizationId: string, userId: string): Promise<Result<void, DomainError>> {
    const adminRoleId = await this.findOrCreateRole('ADMIN');

    const [membership] = await this.drizzle.db
      .select({ id: userRole.id })
      .from(userRole)
      .where(
        and(
          eq(userRole.organisationId, organizationId),
          eq(userRole.userId, userId),
          eq(userRole.roleId, adminRoleId),
        ),
      )
      .limit(1);

    if (!membership) return err(new NotFoundError('OrgAdmin membership', userId));

    await this.drizzle.db
      .update(userRole)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(userRole.id, membership.id));

    return ok(undefined);
  }
}
