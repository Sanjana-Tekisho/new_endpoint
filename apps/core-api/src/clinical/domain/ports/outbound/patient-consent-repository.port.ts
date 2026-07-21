import type { ConsentType, Channel, PatientConsent, CommunicationPreference } from '../../model/patient-consent.js';

export interface UpsertConsentInput {
  patientId: string;
  organisationId: string;
  consentType: ConsentType;
  isGranted: boolean;
  requestedByUserId: string;
}

export interface UpsertPreferenceInput {
  patientId: string;
  organisationId: string;
  channel: Channel;
  isEnabled: boolean;
  requestedByUserId: string;
}

export interface PatientConsentRepositoryPort {
  listConsents(patientId: string, organisationId: string): Promise<PatientConsent[]>;
  upsertConsent(input: UpsertConsentInput): Promise<PatientConsent>;
  listPreferences(patientId: string, organisationId: string): Promise<CommunicationPreference[]>;
  upsertPreference(input: UpsertPreferenceInput): Promise<CommunicationPreference>;
}

export const PATIENT_CONSENT_REPOSITORY_PORT = Symbol('PatientConsentRepositoryPort');
