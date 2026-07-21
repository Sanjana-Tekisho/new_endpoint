import { Injectable } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  patientConsent,
  patientCommunicationPreference,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema/patient-consent.js';
import type {
  PatientConsentRepositoryPort,
  UpsertConsentInput,
  UpsertPreferenceInput,
} from '../../domain/ports/outbound/patient-consent-repository.port.js';
import type { PatientConsent, CommunicationPreference } from '../../domain/model/patient-consent.js';

function toConsentDomain(row: typeof patientConsent.$inferSelect): PatientConsent {
  return {
    id:             row.id,
    patientId:      row.patientId,
    organisationId: row.organisationId,
    consentType:    row.consentType,
    isGranted:      row.isGranted,
    grantedAt:      row.grantedAt ?? null,
    withdrawnAt:    row.withdrawnAt ?? null,
    createdAt:      row.createdAt,
    createdBy:      row.createdBy,
  };
}

function toPrefDomain(row: typeof patientCommunicationPreference.$inferSelect): CommunicationPreference {
  return {
    id:             row.id,
    patientId:      row.patientId,
    organisationId: row.organisationId,
    channel:        row.channel,
    isEnabled:      row.isEnabled,
    updatedAt:      row.updatedAt ?? null,
  };
}

@Injectable()
export class DrizzlePatientConsentRepository implements PatientConsentRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async listConsents(patientId: string, organisationId: string): Promise<PatientConsent[]> {
    const rows = await this.drizzle.db
      .select()
      .from(patientConsent)
      .where(
        and(
          eq(patientConsent.patientId, patientId),
          eq(patientConsent.organisationId, organisationId),
        ),
      );
    return rows.map(toConsentDomain);
  }

  async upsertConsent(input: UpsertConsentInput): Promise<PatientConsent> {
    const now = new Date();
    const [row] = await this.drizzle.db
      .insert(patientConsent)
      .values({
        id:             randomUUID(),
        patientId:      input.patientId,
        organisationId: input.organisationId,
        consentType:    input.consentType,
        isGranted:      input.isGranted,
        grantedAt:      input.isGranted ? now : null,
        withdrawnAt:    input.isGranted ? null : now,
        createdAt:      now,
        createdBy:      input.requestedByUserId,
        updatedAt:      null,
        updatedBy:      null,
      })
      .onConflictDoUpdate({
        target: [
          patientConsent.patientId,
          patientConsent.organisationId,
          patientConsent.consentType,
        ],
        set: {
          isGranted:   input.isGranted,
          grantedAt:   input.isGranted ? now : null,
          withdrawnAt: input.isGranted ? null : now,
          updatedAt:   now,
          updatedBy:   input.requestedByUserId,
        },
      })
      .returning();
    return toConsentDomain(row!);
  }

  async listPreferences(patientId: string, organisationId: string): Promise<CommunicationPreference[]> {
    const rows = await this.drizzle.db
      .select()
      .from(patientCommunicationPreference)
      .where(
        and(
          eq(patientCommunicationPreference.patientId, patientId),
          eq(patientCommunicationPreference.organisationId, organisationId),
        ),
      );
    return rows.map(toPrefDomain);
  }

  async upsertPreference(input: UpsertPreferenceInput): Promise<CommunicationPreference> {
    const now = new Date();
    const [row] = await this.drizzle.db
      .insert(patientCommunicationPreference)
      .values({
        id:             randomUUID(),
        patientId:      input.patientId,
        organisationId: input.organisationId,
        channel:        input.channel,
        isEnabled:      input.isEnabled,
        createdAt:      now,
        updatedAt:      null,
        updatedBy:      null,
      })
      .onConflictDoUpdate({
        target: [
          patientCommunicationPreference.patientId,
          patientCommunicationPreference.organisationId,
          patientCommunicationPreference.channel,
        ],
        set: {
          isEnabled: input.isEnabled,
          updatedAt: now,
          updatedBy: input.requestedByUserId,
        },
      })
      .returning();
    return toPrefDomain(row!);
  }
}
