import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import { enquiry } from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type { EnquiryRepositoryPort, CreateEnquiryInput } from '../../domain/ports/outbound/enquiry-repository.port.js';
import type { Enquiry } from '../../domain/model/enquiry.js';

@Injectable()
export class DrizzleEnquiryRepository implements EnquiryRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async create(input: CreateEnquiryInput): Promise<Enquiry> {
    const id = randomUUID();
    const now = new Date();

    const [row] = await this.drizzle.db
      .insert(enquiry)
      .values({
        id,
        patientId: input.patientId ?? null,
        source: input.source,
        concern: input.concern ?? null,
        remarks: input.remarks ?? null,
        createdAt: now,
        createdBy: input.createdBy,
      })
      .returning();

    return {
      id: row!.id,
      patientId: row!.patientId,
      source: row!.source,
      concern: row!.concern,
      remarks: row!.remarks,
      createdAt: row!.createdAt,
      createdBy: row!.createdBy,
    };
  }
}
