import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import { department } from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type { DepartmentRepositoryPort } from '../../domain/ports/outbound/department-repository.port.js';
import type { Department } from '../../domain/model/department.js';

function toDepartment(row: typeof department.$inferSelect): Department {
  return {
    id: row.id,
    name: row.name,
    isActive: row.isActive,
    createdAt: row.createdAt,
  };
}

@Injectable()
export class DrizzleDepartmentRepository implements DepartmentRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async list(): Promise<Department[]> {
    const rows = await this.drizzle.db
      .select()
      .from(department)
      .where(eq(department.isActive, true));

    return rows.map(toDepartment);
  }

  async findById(id: string): Promise<Department | null> {
    const [row] = await this.drizzle.db
      .select()
      .from(department)
      .where(eq(department.id, id))
      .limit(1);

    return row ? toDepartment(row) : null;
  }
}
