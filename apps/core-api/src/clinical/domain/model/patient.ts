export type PatientGender = 'male' | 'female' | 'other';

export interface Patient {
  id: string;
  userId: string;
  organisationId: string;
  name: string;
  email: string;
  phoneNumber: string;
  dob: Date;
  gender: PatientGender;
  lastVisited: Date | null;
  createdAt: Date;
  createdBy: string;
  updatedAt: Date | null;
  updatedBy: string | null;
}

export interface PatientAppointment {
  bookingId: string;
  date: Date;
  startsAt: string;
  endsAt: string;
  status: string;
  source: string;
  concern: string | null;
  doctorName: string;
  isVisited: boolean;
}

export interface DuplicateMatch {
  patient: Patient;
  matchedOn: string[];
}
