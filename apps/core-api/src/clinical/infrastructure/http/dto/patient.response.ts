export interface PatientResponse {
  id: string;
  userId: string;
  organisationId: string;
  name: string;
  email: string;
  phoneNumber: string;
  dob: string;
  gender: string;
  lastVisited: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface PatientAppointmentResponse {
  bookingId: string;
  date: string;
  startsAt: string;
  endsAt: string;
  status: string;
  source: string;
  concern: string | null;
  doctorName: string;
  isVisited: boolean;
}

export interface DuplicateMatchResponse {
  patient: PatientResponse;
  matchedOn: string[];
}
