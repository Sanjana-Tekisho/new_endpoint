import { Injectable } from '@nestjs/common';
import { eq, and, isNull, gt, desc } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import { patientVerification } from '../../../shared-kernel/infrastructure/persistence/drizzle/schema/patient-verification.js';
import type { PatientVerificationRepositoryPort } from '../../domain/ports/outbound/patient-verification-repository.port.js';
import { OTP_TTL_SECONDS } from '../../domain/ports/outbound/patient-verification-repository.port.js';
import type { PatientVerification } from '../../domain/model/patient-verification.js';

function toModel(row: typeof patientVerification.$inferSelect): PatientVerification {
  return {
    id:          row.id,
    patientId:   row.patientId,
    phoneNumber: row.phoneNumber,
    otpHash:     row.otpHash,
    expiresAt:   row.expiresAt,
    verifiedAt:  row.verifiedAt,
    createdAt:   row.createdAt,
  };
}

@Injectable()
export class DrizzlePatientVerificationRepository implements PatientVerificationRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async createOtp(patientId: string, phoneNumber: string, otpHash: string): Promise<PatientVerification> {
    const id  = randomUUID();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_SECONDS * 1000);

    const [row] = await this.drizzle.db
      .insert(patientVerification)
      .values({
        id,
        patientId,
        phoneNumber,
        otpHash,
        expiresAt,
        verifiedAt: null,
        createdAt:  now,
      })
      .returning();

    return toModel(row!);
  }

  async findLatestPending(patientId: string): Promise<PatientVerification | null> {
    const [row] = await this.drizzle.db
      .select()
      .from(patientVerification)
      .where(
        and(
          eq(patientVerification.patientId, patientId),
          isNull(patientVerification.verifiedAt),
          gt(patientVerification.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(patientVerification.createdAt))
      .limit(1);

    return row ? toModel(row) : null;
  }

  async markVerified(id: string): Promise<PatientVerification | null> {
    const [row] = await this.drizzle.db
      .update(patientVerification)
      .set({ verifiedAt: new Date() })
      .where(eq(patientVerification.id, id))
      .returning();

    return row ? toModel(row) : null;
  }

  async deleteForPatient(patientId: string): Promise<void> {
    await this.drizzle.db
      .delete(patientVerification)
      .where(eq(patientVerification.patientId, patientId));
  }
}
