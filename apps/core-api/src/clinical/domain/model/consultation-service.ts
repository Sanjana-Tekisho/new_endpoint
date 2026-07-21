export type AppointmentType = 'online' | 'in_person' | 'both';

export interface ConsultationService {
  id: string;
  organisationId: string;
  departmentId: string | null;
  name: string;
  description: string | null;
  durationMinutes: number;
  appointmentType: AppointmentType;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date | null;
}
