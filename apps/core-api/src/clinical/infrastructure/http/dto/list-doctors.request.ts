import { z } from 'zod';

export const ListDoctorsRequestSchema = z.object({
  organisationId: z.string().uuid().optional(),
  departmentId:   z.string().uuid().optional(),
});

export type ListDoctorsRequest = z.infer<typeof ListDoctorsRequestSchema>;
