export interface PatientVerification {
  id:          string;
  patientId:   string;
  phoneNumber: string;
  otpHash:     string;
  expiresAt:   Date;
  verifiedAt:  Date | null;
  createdAt:   Date;
}
