import { z } from 'zod';

const APPOINTMENT_TYPES = ['online', 'in_person', 'both'] as const;

export const CreateConsultationServiceRequestSchema = z.object({
  name:            z.string().min(1).max(100),
  description:     z.string().max(4000).optional(),
  durationMinutes: z.number().int().positive(),
  appointmentType: z.enum(APPOINTMENT_TYPES).default('both'),
  departmentId:    z.string().uuid().optional(),
});

export const UpdateConsultationServiceRequestSchema = z.object({
  name:            z.string().min(1).max(100).optional(),
  description:     z.string().max(4000).nullable().optional(),
  durationMinutes: z.number().int().positive().optional(),
  appointmentType: z.enum(APPOINTMENT_TYPES).optional(),
  departmentId:    z.string().uuid().nullable().optional(),
});

export const AssignDoctorRequestSchema = z.object({
  doctorId: z.string().uuid(),
});

export type CreateConsultationServiceRequest = z.infer<typeof CreateConsultationServiceRequestSchema>;
export type UpdateConsultationServiceRequest = z.infer<typeof UpdateConsultationServiceRequestSchema>;
export type AssignDoctorRequest = z.infer<typeof AssignDoctorRequestSchema>;
