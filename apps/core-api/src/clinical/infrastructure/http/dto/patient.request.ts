import { z } from 'zod';

export const CreatePatientRequestSchema = z.object({
  name:        z.string().min(1).max(100),
  email:       z.string().email(),
  phoneNumber: z.string().min(7).max(15),
  dob:         z.string().date(),
  gender:      z.enum(['male', 'female', 'other']),
  userId:      z.string().uuid(),
});

export type CreatePatientRequest = z.infer<typeof CreatePatientRequestSchema>;

export const UpdatePatientRequestSchema = z.object({
  name:        z.string().min(1).max(100).optional(),
  email:       z.string().email().optional(),
  phoneNumber: z.string().min(7).max(15).optional(),
  dob:         z.string().date().optional(),
  gender:      z.enum(['male', 'female', 'other']).optional(),
});

export type UpdatePatientRequest = z.infer<typeof UpdatePatientRequestSchema>;

export const ListPatientsRequestSchema = z.object({
  search: z.string().max(100).optional(),
});

export type ListPatientsRequest = z.infer<typeof ListPatientsRequestSchema>;

export const ListAppointmentsRequestSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'cancelled', 'no_show', 'rescheduled']).optional(),
  from:   z.string().date().optional(),
  to:     z.string().date().optional(),
});

export type ListAppointmentsRequest = z.infer<typeof ListAppointmentsRequestSchema>;
