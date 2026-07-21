import { Injectable } from '@nestjs/common';
import { eq, and, gt, lt, inArray } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import { slotHold } from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type {
  SlotHoldRepositoryPort,
  CreateHoldInput,
} from '../../domain/ports/outbound/slot-hold-repository.port.js';
import { HOLD_TTL_SECONDS } from '../../domain/ports/outbound/slot-hold-repository.port.js';
import type { SlotHold } from '../../domain/model/slot-hold.js';

function toDomain(row: typeof slotHold.$inferSelect): SlotHold {
  return {
    id:             row.id,
    availabilityId: row.availabilityId,
    organisationId: row.organisationId,
    heldByUserId:   row.heldByUserId ?? null,
    expiresAt:      row.expiresAt,
    createdAt:      row.createdAt,
  };
}

@Injectable()
export class DrizzleSlotHoldRepository implements SlotHoldRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async create(input: CreateHoldInput): Promise<SlotHold> {
    const now       = new Date();
    const expiresAt = new Date(now.getTime() + HOLD_TTL_SECONDS * 1000);

    const [row] = await this.drizzle.db
      .insert(slotHold)
      .values({
        id:             randomUUID(),
        availabilityId: input.availabilityId,
        organisationId: input.organisationId,
        heldByUserId:   input.heldByUserId ?? null,
        expiresAt,
        createdAt:      now,
      })
      .returning();
    return toDomain(row!);
  }

  async release(holdId: string, organisationId: string): Promise<boolean> {
    const [deleted] = await this.drizzle.db
      .delete(slotHold)
      .where(and(eq(slotHold.id, holdId), eq(slotHold.organisationId, organisationId)))
      .returning({ id: slotHold.id });
    return !!deleted;
  }

  async activeHeldSlotIds(availabilityIds: string[]): Promise<Set<string>> {
    if (availabilityIds.length === 0) return new Set();
    const now = new Date();
    const rows = await this.drizzle.db
      .select({ availabilityId: slotHold.availabilityId })
      .from(slotHold)
      .where(
        and(
          inArray(slotHold.availabilityId, availabilityIds),
          gt(slotHold.expiresAt, now),
        ),
      );
    return new Set(rows.map((r) => r.availabilityId));
  }

  async deleteExpired(): Promise<number> {
    const now = new Date();
    const deleted = await this.drizzle.db
      .delete(slotHold)
      .where(lt(slotHold.expiresAt, now))
      .returning({ id: slotHold.id });
    return deleted.length;
  }
}
