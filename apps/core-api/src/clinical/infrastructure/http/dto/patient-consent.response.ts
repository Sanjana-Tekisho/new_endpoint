import type { ConsentType, Channel } from '../../../domain/model/patient-consent.js';

export interface PatientConsentResponse {
  id: string;
  patientId: string;
  consentType: ConsentType;
  isGranted: boolean;
  grantedAt: string | null;
  withdrawnAt: string | null;
}

export interface CommunicationPreferenceResponse {
  id: string;
  patientId: string;
  channel: Channel;
  isEnabled: boolean;
  updatedAt: string | null;
}
