import type { Patient, PatientAppointment, DuplicateMatch, PatientGender } from '../../model/patient.js';

export interface CreatePatientInput {
  userId: string;
  organisationId: string;
  name: string;
  email: string;
  phoneNumber: string;
  dob: Date;
  gender: PatientGender;
  requestedByUserId: string;
}

export interface UpdatePatientInput {
  name?: string;
  email?: string;
  phoneNumber?: string;
  dob?: Date;
  gender?: PatientGender;
  requestedByUserId: string;
}

export interface ListPatientsFilter {
  organisationId: string;
  search?: string;
}

export interface ListAppointmentsFilter {
  status?: string;
  from?: Date;
  to?: Date;
}

export interface PatientRepositoryPort {
  create(input: CreatePatientInput): Promise<Patient>;
  findById(id: string, organisationId: string): Promise<Patient | null>;
  update(id: string, organisationId: string, input: UpdatePatientInput): Promise<Patient | null>;
  listByOrg(filter: ListPatientsFilter): Promise<Patient[]>;
  search(organisationId: string, q: string, limit?: number): Promise<Patient[]>;
  findDuplicates(organisationId: string, phoneNumber: string, email: string): Promise<DuplicateMatch[]>;
  listAppointments(patientId: string, organisationId: string, filter: ListAppointmentsFilter): Promise<PatientAppointment[]>;
}

export const PATIENT_REPOSITORY_PORT = Symbol('PatientRepositoryPort');
