import { Injectable } from '@nestjs/common';
import { eq, and, gte, lte } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import { doctorLeave as leaveTable } from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type {
  DoctorLeaveRepositoryPort,
  CreateLeaveInput,
  UpdateLeaveInput,
  ListLeaveParams,
} from '../../domain/ports/outbound/doctor-leave-repository.port.js';
import type { DoctorLeave } from '../../domain/model/doctor-leave.js';

function toDomain(row: typeof leaveTable.$inferSelect): DoctorLeave {
  return {
    id:             row.id,
    doctorId:       row.doctorId,
    organisationId: row.organisationId,
    startDate:      row.startDate,
    endDate:        row.endDate,
    leaveType:      row.leaveType,
    reason:         row.reason ?? null,
    status:         row.status,
    approvedBy:     row.approvedBy ?? null,
    approvedAt:     row.approvedAt ?? null,
    createdAt:      row.createdAt,
    createdBy:      row.createdBy,
    updatedAt:      row.updatedAt ?? null,
    updatedBy:      row.updatedBy ?? null,
  };
}

@Injectable()
export class DrizzleDoctorLeaveRepository implements DoctorLeaveRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async list(params: ListLeaveParams): Promise<DoctorLeave[]> {
    const conditions = [eq(leaveTable.organisationId, params.organisationId)];
    if (params.doctorId) conditions.push(eq(leaveTable.doctorId,  params.doctorId));
    if (params.status)   conditions.push(eq(leaveTable.status,    params.status));
    if (params.from)     conditions.push(gte(leaveTable.startDate, params.from));
    if (params.to)       conditions.push(lte(leaveTable.endDate,   params.to));

    const rows = await this.drizzle.db
      .select()
      .from(leaveTable)
      .where(and(...conditions));
    return rows.map(toDomain);
  }

  async findById(id: string, organisationId: string): Promise<DoctorLeave | null> {
    const [row] = await this.drizzle.db
      .select()
      .from(leaveTable)
      .where(and(eq(leaveTable.id, id), eq(leaveTable.organisationId, organisationId)))
      .limit(1);
    return row ? toDomain(row) : null;
  }

  async create(input: CreateLeaveInput): Promise<DoctorLeave> {
    const [row] = await this.drizzle.db
      .insert(leaveTable)
      .values({
        id:             randomUUID(),
        doctorId:       input.doctorId,
        organisationId: input.organisationId,
        startDate:      input.startDate,
        endDate:        input.endDate,
        leaveType:      input.leaveType,
        reason:         input.reason ?? null,
        status:         'pending',
        createdAt:      new Date(),
        createdBy:      input.requestedByUserId,
      })
      .returning();
    return toDomain(row!);
  }

  async update(id: string, organisationId: string, input: UpdateLeaveInput): Promise<DoctorLeave | null> {
    const set: Record<string, unknown> = {
      updatedAt: new Date(),
      updatedBy: input.requestedByUserId,
    };
    if (input.startDate  !== undefined) set['startDate']  = input.startDate;
    if (input.endDate    !== undefined) set['endDate']    = input.endDate;
    if (input.leaveType  !== undefined) set['leaveType']  = input.leaveType;
    if (input.reason     !== undefined) set['reason']     = input.reason ?? null;
    if (input.status     !== undefined) set['status']     = input.status;
    if (input.approvedByUserId !== undefined) {
      set['approvedBy'] = input.approvedByUserId;
      set['approvedAt'] = new Date();
    }

    const [row] = await this.drizzle.db
      .update(leaveTable)
      .set(set)
      .where(and(eq(leaveTable.id, id), eq(leaveTable.organisationId, organisationId)))
      .returning();
    return row ? toDomain(row) : null;
  }

  async cancel(id: string, organisationId: string, requestedByUserId: string): Promise<DoctorLeave | null> {
    const [row] = await this.drizzle.db
      .update(leaveTable)
      .set({ status: 'cancelled', updatedAt: new Date(), updatedBy: requestedByUserId })
      .where(and(eq(leaveTable.id, id), eq(leaveTable.organisationId, organisationId)))
      .returning();
    return row ? toDomain(row) : null;
  }
}
