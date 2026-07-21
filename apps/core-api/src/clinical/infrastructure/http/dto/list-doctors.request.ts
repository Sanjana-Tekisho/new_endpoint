import { z } from 'zod';

export const ListDoctorsRequestSchema = z.object({
  departmentId: z.string().uuid().optional(),
});

export type ListDoctorsRequest = z.infer<typeof ListDoctorsRequestSchema>;
