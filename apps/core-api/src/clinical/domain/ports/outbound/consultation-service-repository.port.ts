import type { ConsultationService, AppointmentType } from '../../model/consultation-service.js';

export interface DoctorServiceMapping {
  id: string;
  doctorId: string;
  consultationServiceId: string;
  organisationId: string;
  isActive: boolean;
  createdAt: Date;
}

export interface AssignDoctorInput {
  consultationServiceId: string;
  doctorId: string;
  organisationId: string;
  requestedByUserId: string;
}

export interface CreateConsultationServiceInput {
  organisationId: string;
  departmentId?: string;
  name: string;
  description?: string;
  durationMinutes: number;
  appointmentType: AppointmentType;
  requestedByUserId: string;
}

export interface UpdateConsultationServiceInput {
  departmentId?: string | null;
  name?: string;
  description?: string | null;
  durationMinutes?: number;
  appointmentType?: AppointmentType;
  requestedByUserId: string;
}

export interface ConsultationServiceRepositoryPort {
  listByOrg(organisationId: string): Promise<ConsultationService[]>;
  findById(id: string, organisationId: string): Promise<ConsultationService | null>;
  create(input: CreateConsultationServiceInput): Promise<ConsultationService>;
  update(id: string, organisationId: string, input: UpdateConsultationServiceInput): Promise<ConsultationService | null>;
  deactivate(id: string, organisationId: string, requestedByUserId: string): Promise<void>;

  // Doctor–service mappings
  listDoctorMappings(consultationServiceId: string, organisationId: string): Promise<DoctorServiceMapping[]>;
  assignDoctor(input: AssignDoctorInput): Promise<DoctorServiceMapping>;
  removeDoctor(consultationServiceId: string, doctorId: string, organisationId: string): Promise<void>;
}

export const CONSULTATION_SERVICE_REPOSITORY_PORT = Symbol('ConsultationServiceRepositoryPort');
