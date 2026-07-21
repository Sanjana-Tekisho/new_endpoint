export type ConsentType = 'data_processing' | 'marketing' | 'clinical_care' | 'whatsapp' | 'sms' | 'email';
export type Channel = 'whatsapp' | 'sms' | 'email' | 'voice';

export interface PatientConsent {
  id: string;
  patientId: string;
  organisationId: string;
  consentType: ConsentType;
  isGranted: boolean;
  grantedAt: Date | null;
  withdrawnAt: Date | null;
  createdAt: Date;
  createdBy: string;
}

export interface CommunicationPreference {
  id: string;
  patientId: string;
  organisationId: string;
  channel: Channel;
  isEnabled: boolean;
  updatedAt: Date | null;
}
