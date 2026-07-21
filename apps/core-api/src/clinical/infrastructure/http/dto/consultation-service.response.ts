import type { AppointmentType } from '../../../domain/model/consultation-service.js';

export interface ConsultationServiceResponse {
  id:              string;
  organisationId:  string;
  departmentId:    string | null;
  name:            string;
  description:     string | null;
  durationMinutes: number;
  appointmentType: AppointmentType;
  isActive:        boolean;
  createdAt:       string;
  updatedAt:       string | null;
}
