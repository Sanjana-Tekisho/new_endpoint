import { Injectable } from '@nestjs/common';
import { eq, and, gte, lte } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  locationOperatingHours,
  locationClosure,
  locationBreakHours,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type {
  OperatingHoursRepositoryPort,
  UpsertOperatingHoursInput,
  CreateClosureInput,
  CreateBreakHoursInput,
  UpdateBreakHoursInput,
} from '../../domain/ports/outbound/operating-hours-repository.port.js';
import type { OperatingHours, LocationClosure, LocationBreakHours } from '../../domain/model/operating-hours.js';

function toOperatingHours(row: typeof locationOperatingHours.$inferSelect): OperatingHours {
  return {
    id:             row.id,
    organisationId: row.organisationId,
    dayOfWeek:      row.dayOfWeek,
    opensAt:        row.opensAt,
    closesAt:       row.closesAt,
    isActive:       row.isActive,
  };
}

function toBreakHours(row: typeof locationBreakHours.$inferSelect): LocationBreakHours {
  return {
    id:             row.id,
    organisationId: row.organisationId,
    dayOfWeek:      row.dayOfWeek,
    startsAt:       row.startsAt,
    endsAt:         row.endsAt,
    label:          row.label ?? null,
    isActive:       row.isActive,
    createdAt:      row.createdAt,
    updatedAt:      row.updatedAt ?? null,
  };
}

function toClosure(row: typeof locationClosure.$inferSelect): LocationClosure {
  return {
    id:             row.id,
    organisationId: row.organisationId,
    date:           row.date,
    reason:         row.reason ?? null,
    closureType:    row.closureType,
    createdAt:      row.createdAt,
  };
}

@Injectable()
export class DrizzleOperatingHoursRepository implements OperatingHoursRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async listByLocation(organisationId: string): Promise<OperatingHours[]> {
    const rows = await this.drizzle.db
      .select()
      .from(locationOperatingHours)
      .where(
        and(
          eq(locationOperatingHours.organisationId, organisationId),
          eq(locationOperatingHours.isActive, true),
        ),
      );
    return rows.map(toOperatingHours);
  }

  async upsertDay(input: UpsertOperatingHoursInput): Promise<OperatingHours> {
    const now = new Date();
    const [existing] = await this.drizzle.db
      .select()
      .from(locationOperatingHours)
      .where(
        and(
          eq(locationOperatingHours.organisationId, input.organisationId),
          eq(locationOperatingHours.dayOfWeek, input.dayOfWeek),
        ),
      )
      .limit(1);

    if (existing) {
      const [updated] = await this.drizzle.db
        .update(locationOperatingHours)
        .set({
          opensAt:   input.opensAt,
          closesAt:  input.closesAt,
          isActive:  true,
          updatedAt: now,
          updatedBy: input.requestedByUserId,
        })
        .where(eq(locationOperatingHours.id, existing.id))
        .returning();
      return toOperatingHours(updated!);
    }

    const [inserted] = await this.drizzle.db
      .insert(locationOperatingHours)
      .values({
        id:             randomUUID(),
        organisationId: input.organisationId,
        dayOfWeek:      input.dayOfWeek,
        opensAt:        input.opensAt,
        closesAt:       input.closesAt,
        isActive:       true,
        createdAt:      now,
        createdBy:      input.requestedByUserId,
      })
      .returning();
    return toOperatingHours(inserted!);
  }

  async listClosures(organisationId: string, from?: Date, to?: Date): Promise<LocationClosure[]> {
    const conditions = [eq(locationClosure.organisationId, organisationId)];
    if (from) conditions.push(gte(locationClosure.date, from));
    if (to)   conditions.push(lte(locationClosure.date, to));

    const rows = await this.drizzle.db
      .select()
      .from(locationClosure)
      .where(and(...conditions));
    return rows.map(toClosure);
  }

  async createClosure(input: CreateClosureInput): Promise<LocationClosure> {
    const [row] = await this.drizzle.db
      .insert(locationClosure)
      .values({
        id:             randomUUID(),
        organisationId: input.organisationId,
        date:           input.date,
        reason:         input.reason ?? null,
        closureType:    input.closureType,
        createdAt:      new Date(),
        createdBy:      input.requestedByUserId,
      })
      .returning();
    return toClosure(row!);
  }

  async deleteClosure(closureId: string, organisationId: string): Promise<void> {
    await this.drizzle.db
      .delete(locationClosure)
      .where(
        and(
          eq(locationClosure.id, closureId),
          eq(locationClosure.organisationId, organisationId),
        ),
      );
  }

  async listBreakHours(
    organisationId: string,
    dayOfWeek?: LocationBreakHours['dayOfWeek'],
  ): Promise<LocationBreakHours[]> {
    const conditions = [
      eq(locationBreakHours.organisationId, organisationId),
      eq(locationBreakHours.isActive, true),
    ];
    if (dayOfWeek) conditions.push(eq(locationBreakHours.dayOfWeek, dayOfWeek));

    const rows = await this.drizzle.db
      .select()
      .from(locationBreakHours)
      .where(and(...conditions));
    return rows.map(toBreakHours);
  }

  async createBreakHours(input: CreateBreakHoursInput): Promise<LocationBreakHours> {
    const [row] = await this.drizzle.db
      .insert(locationBreakHours)
      .values({
        id:             randomUUID(),
        organisationId: input.organisationId,
        dayOfWeek:      input.dayOfWeek,
        startsAt:       input.startsAt,
        endsAt:         input.endsAt,
        label:          input.label ?? null,
        isActive:       true,
        createdAt:      new Date(),
        createdBy:      input.requestedByUserId,
      })
      .returning();
    return toBreakHours(row!);
  }

  async updateBreakHours(
    id: string,
    organisationId: string,
    input: UpdateBreakHoursInput,
  ): Promise<LocationBreakHours | null> {
    const [row] = await this.drizzle.db
      .update(locationBreakHours)
      .set({
        ...(input.startsAt !== undefined && { startsAt: input.startsAt }),
        ...(input.endsAt   !== undefined && { endsAt:   input.endsAt }),
        ...(input.label    !== undefined && { label:    input.label ?? null }),
        updatedAt: new Date(),
        updatedBy: input.requestedByUserId,
      })
      .where(
        and(
          eq(locationBreakHours.id, id),
          eq(locationBreakHours.organisationId, organisationId),
          eq(locationBreakHours.isActive, true),
        ),
      )
      .returning();
    return row ? toBreakHours(row) : null;
  }

  async deleteBreakHours(id: string, organisationId: string): Promise<void> {
    await this.drizzle.db
      .update(locationBreakHours)
      .set({ isActive: false })
      .where(
        and(
          eq(locationBreakHours.id, id),
          eq(locationBreakHours.organisationId, organisationId),
        ),
      );
  }
}
