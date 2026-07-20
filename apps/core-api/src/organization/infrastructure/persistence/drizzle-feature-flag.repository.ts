import { Injectable, Logger } from '@nestjs/common';
import { eq, and, inArray } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { ok, err, NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { Result, DomainError } from '../../../shared-kernel/domain/result.js';
import type { FeatureFlagRepositoryPort } from '../../domain/ports/outbound/feature-flag-repository.port.js';
import type { FeatureFlag } from '../../domain/model/feature-flag.js';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  permission,
  rolePermission,
  userRole,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';

@Injectable()
export class DrizzleFeatureFlagRepository implements FeatureFlagRepositoryPort {
  private readonly logger = new Logger(DrizzleFeatureFlagRepository.name);

  constructor(private readonly drizzle: DrizzleService) {}

  // Returns the first active user_role id for the org — used as anchor for org-level flags.
  private async findAnchorUserRoleId(organisationId: string): Promise<string | null> {
    const [row] = await this.drizzle.db
      .select({ id: userRole.id })
      .from(userRole)
      .where(and(eq(userRole.organisationId, organisationId), eq(userRole.isActive, true)))
      .limit(1);
    return row?.id ?? null;
  }

  // Finds or creates a permission record for the given feature key.
  private async findOrCreatePermission(feature: string, createdBy: string): Promise<string> {
    const [existing] = await this.drizzle.db
      .select({ id: permission.id })
      .from(permission)
      .where(eq(permission.feature, feature))
      .limit(1);
    if (existing) return existing.id;

    const [created] = await this.drizzle.db
      .insert(permission)
      .values({ id: randomUUID(), feature, operation: 'write', createdBy, createdAt: new Date() })
      .returning({ id: permission.id });
    return created!.id;
  }

  async listByOrg(organisationId: string): Promise<FeatureFlag[]> {
    const rows = await this.drizzle.db
      .select({
        rpId:      rolePermission.id,
        feature:   permission.feature,
        enabled:   rolePermission.isActive,
        createdAt: rolePermission.createdAt,
        updatedAt: rolePermission.updatedAt,
      })
      .from(rolePermission)
      .innerJoin(permission, eq(rolePermission.permissionId, permission.id))
      .innerJoin(
        userRole,
        and(eq(rolePermission.userRoleId, userRole.id), eq(userRole.organisationId, organisationId), eq(userRole.isActive, true)),
      );

    // Deduplicate by feature (a feature may link to multiple user_roles in the org).
    const seen = new Set<string>();
    return rows
      .filter((r) => { if (seen.has(r.feature)) return false; seen.add(r.feature); return true; })
      .map((r) => this.toDomain(r.rpId, organisationId, r.feature, r.enabled, r.createdAt, r.updatedAt));
  }

  async findByKey(organisationId: string, key: string): Promise<FeatureFlag | null> {
    const [row] = await this.drizzle.db
      .select({
        rpId:      rolePermission.id,
        feature:   permission.feature,
        enabled:   rolePermission.isActive,
        createdAt: rolePermission.createdAt,
        updatedAt: rolePermission.updatedAt,
      })
      .from(rolePermission)
      .innerJoin(permission, and(eq(rolePermission.permissionId, permission.id), eq(permission.feature, key)))
      .innerJoin(
        userRole,
        and(eq(rolePermission.userRoleId, userRole.id), eq(userRole.organisationId, organisationId), eq(userRole.isActive, true)),
      )
      .limit(1);

    if (!row) return null;
    return this.toDomain(row.rpId, organisationId, row.feature, row.enabled, row.createdAt, row.updatedAt);
  }

  async upsert(
    organisationId: string,
    key: string,
    enabled: boolean,
    _payload: Record<string, unknown>,
  ): Promise<Result<FeatureFlag, DomainError>> {
    const anchorId = await this.findAnchorUserRoleId(organisationId);
    if (!anchorId) return err(new NotFoundError('UserRole for organisation', organisationId));

    const permissionId = await this.findOrCreatePermission(key, anchorId);
    const now = new Date();

    // Upsert the role_permission for the anchor user_role.
    const [existing] = await this.drizzle.db
      .select({ id: rolePermission.id })
      .from(rolePermission)
      .where(and(eq(rolePermission.permissionId, permissionId), eq(rolePermission.userRoleId, anchorId)))
      .limit(1);

    let row: typeof rolePermission.$inferSelect;

    if (existing) {
      const [updated] = await this.drizzle.db
        .update(rolePermission)
        .set({ isActive: enabled, updatedAt: now, updatedBy: anchorId })
        .where(eq(rolePermission.id, existing.id))
        .returning();
      row = updated!;
    } else {
      const [inserted] = await this.drizzle.db
        .insert(rolePermission)
        .values({ id: randomUUID(), permissionId, userRoleId: anchorId, isActive: enabled, createdAt: now, createdBy: anchorId })
        .returning();
      row = inserted!;
    }

    return ok(this.toDomain(row.id, organisationId, key, row.isActive, row.createdAt, row.updatedAt));
  }

  async delete(organisationId: string, key: string): Promise<Result<void, DomainError>> {
    const [perm] = await this.drizzle.db
      .select({ id: permission.id })
      .from(permission)
      .where(eq(permission.feature, key))
      .limit(1);

    if (!perm) return err(new NotFoundError('FeatureFlag', key));

    const orgUserRoles = await this.drizzle.db
      .select({ id: userRole.id })
      .from(userRole)
      .where(and(eq(userRole.organisationId, organisationId), eq(userRole.isActive, true)));

    if (orgUserRoles.length === 0) return err(new NotFoundError('FeatureFlag', key));

    await this.drizzle.db
      .delete(rolePermission)
      .where(and(
        eq(rolePermission.permissionId, perm.id),
        inArray(rolePermission.userRoleId, orgUserRoles.map((r) => r.id)),
      ));

    return ok(undefined);
  }

  private toDomain(
    id: string,
    organizationId: string,
    key: string,
    enabled: boolean,
    createdAt: Date,
    updatedAt: Date | null,
  ): FeatureFlag {
    return { id, organizationId, key, enabled, payload: {}, createdAt, updatedAt: updatedAt ?? createdAt };
  }
}
