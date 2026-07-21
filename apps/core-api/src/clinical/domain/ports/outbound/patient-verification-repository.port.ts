import type { PatientVerification } from '../../model/patient-verification.js';

export const OTP_TTL_SECONDS = 10 * 60; // 10 minutes

export interface PatientVerificationRepositoryPort {
  createOtp(patientId: string, phoneNumber: string, otpHash: string): Promise<PatientVerification>;
  findLatestPending(patientId: string): Promise<PatientVerification | null>;
  markVerified(id: string): Promise<PatientVerification | null>;
  deleteForPatient(patientId: string): Promise<void>;
}

export const PATIENT_VERIFICATION_REPOSITORY_PORT = Symbol('PatientVerificationRepositoryPort');
