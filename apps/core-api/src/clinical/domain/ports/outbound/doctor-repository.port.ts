import type { Doctor } from '../../model/doctor.js';

export interface ListDoctorsFilter {
  organisationId: string;
  departmentId?: string;
}

export interface DoctorRepositoryPort {
  list(filter: ListDoctorsFilter): Promise<Doctor[]>;
  findById(id: string): Promise<Doctor | null>;
}

export const DOCTOR_REPOSITORY_PORT = Symbol('DoctorRepositoryPort');
