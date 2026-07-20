import { Injectable } from '@nestjs/common';
import { eq, and, like, or } from 'drizzle-orm';
import { ok, err, NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { Result, DomainError } from '../../../shared-kernel/domain/result.js';
import type { UserRepositoryPort } from '../../domain/ports/outbound/user-profile-repository.port.js';
import type { UserProfile } from '../../domain/model/org-member.js';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import { user as userTable, userRole } from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';

type UserRow = typeof userTable.$inferSelect;

function buildUsername(row: UserRow): string {
  const firstName = (row.firstName ?? '').trim();
  const lastName  = (row.lastName  ?? '').trim();
  const full = [firstName, lastName].filter(Boolean).join(' ');
  if (full) return full;
  // Fall back to email prefix
  return (row.email ?? '').split('@')[0] ?? row.id;
}

@Injectable()
export class DrizzleUserRepository implements UserRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  // ─── Helpers ────────────────────────────────────────────────────────────────

  /** Confirm the user belongs to the given organisation via an active user_role row. */
  private async memberOfOrg(userId: string, organisationId: string): Promise<boolean> {
    const [row] = await this.drizzle.db
      .select({ id: userRole.id })
      .from(userRole)
      .where(
        and(
          eq(userRole.userId, userId),
          eq(userRole.organisationId, organisationId),
          eq(userRole.isActive, true),
        ),
      )
      .limit(1);
    return !!row;
  }

  /** Resolve the organisation for a user from their first active user_role. */
  private async orgIdForUser(userId: string): Promise<string | null> {
    const [row] = await this.drizzle.db
      .select({ organisationId: userRole.organisationId })
      .from(userRole)
      .where(and(eq(userRole.userId, userId), eq(userRole.isActive, true)))
      .limit(1);
    return row?.organisationId ?? null;
  }

  // ─── Port implementation ─────────────────────────────────────────────────────

  async findById(id: string, organizationId: string): Promise<UserProfile | null> {
    const [row] = await this.drizzle.db
      .select()
      .from(userTable)
      .where(eq(userTable.id, id))
      .limit(1);

    if (!row) return null;
    const member = await this.memberOfOrg(id, organizationId);
    if (!member) return null;
    return this.toDomain(row, organizationId);
  }

  async findByIdGlobal(id: string): Promise<UserProfile | null> {
    const [row] = await this.drizzle.db
      .select()
      .from(userTable)
      .where(and(eq(userTable.id, id), eq(userTable.isActive, true)))
      .limit(1);

    if (!row) return null;
    const orgId = await this.orgIdForUser(id);
    return this.toDomain(row, orgId ?? '');
  }

  async findByEmail(email: string, organizationId: string): Promise<UserProfile | null> {
    const [row] = await this.drizzle.db
      .select()
      .from(userTable)
      .where(eq(userTable.email, email))
      .limit(1);

    if (!row) return null;
    const member = await this.memberOfOrg(row.id, organizationId);
    if (!member) return null;
    return this.toDomain(row, organizationId);
  }

  async findByUsername(username: string, organizationId: string): Promise<UserProfile | null> {
    // Try email-prefix match or first_name match
    const rows = await this.drizzle.db
      .select()
      .from(userTable)
      .where(
        or(
          eq(userTable.firstName, username),
          like(userTable.email, `${username}%`),
        ),
      )
      .limit(10);

    for (const row of rows) {
      const member = await this.memberOfOrg(row.id, organizationId);
      if (member) return this.toDomain(row, organizationId);
    }
    return null;
  }

  async upsert(profile: UserProfile): Promise<Result<UserProfile, DomainError>> {
    const nameParts  = profile.username.split(' ');
    const firstName  = (nameParts[0] ?? '').trim() || (profile.email.split('@')[0] ?? 'user');
    const lastName   = nameParts.slice(1).join(' ').trim() || undefined;
    const isActive   = profile.deletedAt === null;

    const insertValues = {
      id:          profile.id,
      firstName,
      lastName,
      countryCode: 'IN' as const,
      email:       profile.email,
      createdBy:   profile.id,
      createdAt:   profile.createdAt,
      isActive,
    };

    const updateSet = {
      firstName,
      lastName,
      isActive,
    };

    const [row] = await this.drizzle.db
      .insert(userTable)
      .values(insertValues)
      .onConflictDoUpdate({ target: userTable.id, set: updateSet })
      .returning();

    return ok(this.toDomain(row!, profile.organizationId));
  }

  async updateProfile(
    id: string,
    organizationId: string,
    patch: Partial<Pick<UserProfile, 'username' | 'timezone' | 'preferencesJson'>>,
  ): Promise<Result<UserProfile, DomainError>> {
    const member = await this.memberOfOrg(id, organizationId);
    if (!member) return err(new NotFoundError('User', id));

    const set: Partial<typeof userTable.$inferInsert> = {};

    if (patch.username !== undefined) {
      const nameParts = patch.username.split(' ');
      set.firstName   = (nameParts[0] ?? '').trim() || undefined;
      const rest      = nameParts.slice(1).join(' ').trim();
      if (rest) set.lastName = rest;
    }

    // timezone and preferencesJson have no initv2 column — silently ignored

    if (Object.keys(set).length === 0) {
      // Nothing persisted — re-fetch and return current state
      const [row] = await this.drizzle.db
        .select()
        .from(userTable)
        .where(eq(userTable.id, id))
        .limit(1);
      if (!row) return err(new NotFoundError('User', id));
      return ok(this.toDomain(row, organizationId));
    }

    const [row] = await this.drizzle.db
      .update(userTable)
      .set(set)
      .where(eq(userTable.id, id))
      .returning();

    if (!row) return err(new NotFoundError('User', id));
    return ok(this.toDomain(row, organizationId));
  }

  async softDelete(id: string, organizationId: string): Promise<Result<void, DomainError>> {
    const member = await this.memberOfOrg(id, organizationId);
    if (!member) return err(new NotFoundError('User', id));

    const [row] = await this.drizzle.db
      .update(userTable)
      .set({ isActive: false })
      .where(eq(userTable.id, id))
      .returning({ id: userTable.id });

    if (!row) return err(new NotFoundError('User', id));
    return ok(undefined);
  }

  // ─── Mapping ─────────────────────────────────────────────────────────────────

  private toDomain(row: UserRow, orgId?: string): UserProfile {
    const now = new Date();
    return {
      id:              row.id,
      organizationId:  orgId ?? '',
      username:        buildUsername(row),
      email:           row.email ?? '',
      timezone:        'UTC',
      preferencesJson: {},
      deletedAt:       row.isActive ? null : new Date(0),
      createdAt:       row.createdAt,
      updatedAt:       row.createdAt,   // no updated_at column in initv2 user table
    };
  }
}
