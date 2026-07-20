import { Injectable, Logger } from '@nestjs/common';
import { eq, and, sql, desc, ilike } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { ok, err, ValidationError, NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { Result, DomainError } from '../../../shared-kernel/domain/result.js';
import type { OrganizationRepositoryPort, DashboardStats } from '../../domain/ports/outbound/organization-repository.port.js';
import type { Organization } from '../../domain/model/organization.js';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import { organisation, user as userTable, booking } from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';

type OrgRow = typeof organisation.$inferSelect;

function toSlug(displayName: string): string {
  return displayName
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

function isPgUniqueViolation(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === '23505';
}

@Injectable()
export class DrizzleOrganizationRepository implements OrganizationRepositoryPort {
  private readonly logger = new Logger(DrizzleOrganizationRepository.name);

  constructor(private readonly drizzle: DrizzleService) {}

  async findById(id: string): Promise<Organization | null> {
    const [row] = await this.drizzle.db
      .select()
      .from(organisation)
      .where(eq(organisation.id, id))
      .limit(1);
    return row && row.isActive ? this.toDomain(row) : null;
  }

  async findBySlug(slug: string): Promise<Organization | null> {
    // Approximate match: lower(display_name) converted to slug equals requested slug.
    // We use ilike with no wildcards to do a case-insensitive exact match on display_name
    // whose slugified form matches the requested slug.
    const rows = await this.drizzle.db
      .select()
      .from(organisation)
      .where(
        and(
          eq(organisation.isActive, true),
          sql`lower(${organisation.displayName}) = ${slug}`,
        ),
      )
      .limit(1);

    if (rows.length > 0) return this.toDomain(rows[0]!);

    // Fallback: find a row whose slugified display_name matches
    const allActive = await this.drizzle.db
      .select()
      .from(organisation)
      .where(eq(organisation.isActive, true));

    const match = allActive.find((r) => toSlug(r.displayName) === slug);
    return match ? this.toDomain(match) : null;
  }

  async slugExists(slug: string): Promise<boolean> {
    const rows = await this.drizzle.db
      .select({ displayName: organisation.displayName })
      .from(organisation)
      .where(eq(organisation.isActive, true));

    return rows.some((r) => toSlug(r.displayName) === slug);
  }

  async listAll(page: number, limit: number): Promise<{ items: Organization[]; total: number }> {
    const [rows, [countResult]] = await Promise.all([
      this.drizzle.db
        .select()
        .from(organisation)
        .where(eq(organisation.isActive, true))
        .orderBy(desc(organisation.createdAt))
        .offset((page - 1) * limit)
        .limit(limit),
      this.drizzle.db
        .select({ count: sql<number>`count(*)::int` })
        .from(organisation)
        .where(eq(organisation.isActive, true)),
    ]);
    return { items: rows.map((r) => this.toDomain(r)), total: countResult?.count ?? 0 };
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      [totalOrgsResult],
      [totalUsersResult],
      [totalBookingsResult],
      [bookingsThisMonthResult],
    ] = await Promise.all([
      this.drizzle.db
        .select({ count: sql<number>`count(*)::int` })
        .from(organisation)
        .where(eq(organisation.isActive, true)),
      this.drizzle.db
        .select({ count: sql<number>`count(*)::int` })
        .from(userTable)
        .where(eq(userTable.isActive, true)),
      this.drizzle.db
        .select({ count: sql<number>`count(*)::int` })
        .from(booking),
      this.drizzle.db
        .select({ count: sql<number>`count(*)::int` })
        .from(booking)
        .where(sql`${booking.createdAt} >= ${startOfMonth}`),
    ]);

    const totalOrganizations = totalOrgsResult?.count ?? 0;

    return {
      totalOrganizations,
      totalUsers:          totalUsersResult?.count        ?? 0,
      totalBookings:       totalBookingsResult?.count     ?? 0,
      // initv2 has no subscription concept — use active org count as a proxy
      activeSubscriptions: totalOrganizations,
      bookingsThisMonth:   bookingsThisMonthResult?.count ?? 0,
    };
  }

  async save(org: Organization): Promise<Result<Organization, DomainError>> {
    try {
      const displayName = (org.senderDisplayName ?? org.name).slice(0, 50);
      const now = new Date();
      const [row] = await this.drizzle.db
        .insert(organisation)
        .values({
          id:          org.id,
          tenantId:    randomUUID(),
          name:        org.name.slice(0, 25),
          city:        'Unknown',
          state:       'Unknown',
          country:     'Unknown',
          email:       'contact@' + org.slug + '.com',
          phoneNumber: '0000000000',
          pinCode:     '000000',
          branding:    (org.brandingJson ?? {}) as Record<string, unknown>,
          description: null,
          displayName,
          isActive:    true,
          createdAt:   org.createdAt ?? now,
          createdBy:   org.id,
          updatedAt:   org.updatedAt ?? now,
          updatedBy:   org.id,
        })
        .returning();
      return ok(this.toDomain(row!));
    } catch (e) {
      this.logger.error('save organisation failed', e);
      if (isPgUniqueViolation(e)) return err(new ValidationError('Slug already taken'));
      throw e;
    }
  }

  async update(
    id: string,
    patch: Partial<Pick<Organization, 'name' | 'slug' | 'brandingJson' | 'senderDisplayName'>>,
  ): Promise<Result<Organization, DomainError>> {
    try {
      const set: Partial<typeof organisation.$inferInsert> = { updatedAt: new Date() };
      if (patch.name !== undefined) set.name = patch.name.slice(0, 25);
      if (patch.senderDisplayName !== undefined)
        set.displayName = (patch.senderDisplayName ?? patch.name ?? '').slice(0, 50);
      if (patch.brandingJson !== undefined)
        set.branding = (patch.brandingJson ?? {}) as Record<string, unknown>;

      const [row] = await this.drizzle.db
        .update(organisation)
        .set(set)
        .where(eq(organisation.id, id))
        .returning();

      if (!row) return err(new NotFoundError('Organization', id));
      return ok(this.toDomain(row));
    } catch (e) {
      this.logger.error('update organisation failed', e);
      if (isPgUniqueViolation(e)) return err(new ValidationError('Slug already taken'));
      throw e;
    }
  }

  async softDelete(id: string): Promise<Result<void, DomainError>> {
    const [row] = await this.drizzle.db
      .update(organisation)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(organisation.id, id))
      .returning({ id: organisation.id });
    if (!row) return err(new NotFoundError('Organization', id));
    return ok(undefined);
  }

  private toDomain(row: OrgRow): Organization {
    return {
      id:                row.id,
      slug:              toSlug(row.displayName),
      name:              row.name,
      brandingJson:      row.branding as Record<string, unknown> | null,
      senderDisplayName: row.displayName,
      deletedAt:         row.isActive ? null : (row.updatedAt ?? new Date()),
      createdAt:         row.createdAt,
      updatedAt:         row.updatedAt ?? row.createdAt,
    };
  }
}
