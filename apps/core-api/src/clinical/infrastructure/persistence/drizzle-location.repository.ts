import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import { organisation } from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type { LocationRepositoryPort } from '../../domain/ports/outbound/location-repository.port.js';
import type { Location } from '../../domain/model/location.js';

function toLocation(row: typeof organisation.$inferSelect): Location {
  return {
    id: row.id,
    name: row.name,
    displayName: row.displayName,
    city: row.city,
    state: row.state,
    country: row.country,
    pinCode: row.pinCode,
    email: row.email,
    phoneNumber: row.phoneNumber,
    isActive: row.isActive,
  };
}

@Injectable()
export class DrizzleLocationRepository implements LocationRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async list(): Promise<Location[]> {
    const rows = await this.drizzle.db
      .select()
      .from(organisation)
      .where(eq(organisation.isActive, true));

    return rows.map(toLocation);
  }

  async findById(id: string): Promise<Location | null> {
    const [row] = await this.drizzle.db
      .select()
      .from(organisation)
      .where(eq(organisation.id, id))
      .limit(1);

    return row ? toLocation(row) : null;
  }
}
