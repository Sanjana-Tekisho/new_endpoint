import { Injectable } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  consultationService as csTable,
  doctorConsultationService as dcsTable,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type {
  ConsultationServiceRepositoryPort,
  CreateConsultationServiceInput,
  UpdateConsultationServiceInput,
  AssignDoctorInput,
  DoctorServiceMapping,
} from '../../domain/ports/outbound/consultation-service-repository.port.js';
import type { ConsultationService } from '../../domain/model/consultation-service.js';

function toDcsMapping(row: typeof dcsTable.$inferSelect): DoctorServiceMapping {
  return {
    id:                    row.id,
    doctorId:              row.doctorId,
    consultationServiceId: row.consultationServiceId,
    organisationId:        row.organisationId,
    isActive:              row.isActive,
    createdAt:             row.createdAt,
  };
}

function toDomain(row: typeof csTable.$inferSelect): ConsultationService {
  return {
    id:              row.id,
    organisationId:  row.organisationId,
    departmentId:    row.departmentId ?? null,
    name:            row.name,
    description:     row.description ?? null,
    durationMinutes: row.durationMinutes,
    appointmentType: row.appointmentType,
    isActive:        row.isActive,
    createdAt:       row.createdAt,
    updatedAt:       row.updatedAt ?? null,
  };
}

@Injectable()
export class DrizzleConsultationServiceRepository implements ConsultationServiceRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async listByOrg(organisationId: string): Promise<ConsultationService[]> {
    const rows = await this.drizzle.db
      .select()
      .from(csTable)
      .where(and(eq(csTable.organisationId, organisationId), eq(csTable.isActive, true)));
    return rows.map(toDomain);
  }

  async findById(id: string, organisationId: string): Promise<ConsultationService | null> {
    const [row] = await this.drizzle.db
      .select()
      .from(csTable)
      .where(and(eq(csTable.id, id), eq(csTable.organisationId, organisationId)))
      .limit(1);
    return row ? toDomain(row) : null;
  }

  async create(input: CreateConsultationServiceInput): Promise<ConsultationService> {
    const [row] = await this.drizzle.db
      .insert(csTable)
      .values({
        id:              randomUUID(),
        organisationId:  input.organisationId,
        departmentId:    input.departmentId ?? null,
        name:            input.name,
        description:     input.description ?? null,
        durationMinutes: input.durationMinutes,
        appointmentType: input.appointmentType,
        isActive:        true,
        createdAt:       new Date(),
        createdBy:       input.requestedByUserId,
      })
      .returning();
    return toDomain(row!);
  }

  async update(
    id: string,
    organisationId: string,
    input: UpdateConsultationServiceInput,
  ): Promise<ConsultationService | null> {
    const existing = await this.findById(id, organisationId);
    if (!existing) return null;

    const [row] = await this.drizzle.db
      .update(csTable)
      .set({
        ...(input.name            !== undefined && { name: input.name }),
        ...(input.description     !== undefined && { description: input.description ?? null }),
        ...(input.durationMinutes !== undefined && { durationMinutes: input.durationMinutes }),
        ...(input.appointmentType !== undefined && { appointmentType: input.appointmentType }),
        ...(input.departmentId    !== undefined && { departmentId: input.departmentId ?? null }),
        updatedAt: new Date(),
        updatedBy: input.requestedByUserId,
      })
      .where(and(eq(csTable.id, id), eq(csTable.organisationId, organisationId)))
      .returning();
    return toDomain(row!);
  }

  async deactivate(id: string, organisationId: string, requestedByUserId: string): Promise<void> {
    await this.drizzle.db
      .update(csTable)
      .set({ isActive: false, updatedAt: new Date(), updatedBy: requestedByUserId })
      .where(and(eq(csTable.id, id), eq(csTable.organisationId, organisationId)));
  }

  async listDoctorMappings(consultationServiceId: string, organisationId: string): Promise<DoctorServiceMapping[]> {
    const rows = await this.drizzle.db
      .select()
      .from(dcsTable)
      .where(
        and(
          eq(dcsTable.consultationServiceId, consultationServiceId),
          eq(dcsTable.organisationId, organisationId),
          eq(dcsTable.isActive, true),
        ),
      );
    return rows.map(toDcsMapping);
  }

  async assignDoctor(input: AssignDoctorInput): Promise<DoctorServiceMapping> {
    const [row] = await this.drizzle.db
      .insert(dcsTable)
      .values({
        id:                    randomUUID(),
        doctorId:              input.doctorId,
        consultationServiceId: input.consultationServiceId,
        organisationId:        input.organisationId,
        isActive:              true,
        createdAt:             new Date(),
        createdBy:             input.requestedByUserId,
      })
      .returning();
    return toDcsMapping(row!);
  }

  async removeDoctor(consultationServiceId: string, doctorId: string, organisationId: string): Promise<void> {
    await this.drizzle.db
      .update(dcsTable)
      .set({ isActive: false })
      .where(
        and(
          eq(dcsTable.consultationServiceId, consultationServiceId),
          eq(dcsTable.doctorId, doctorId),
          eq(dcsTable.organisationId, organisationId),
        ),
      );
  }
}
