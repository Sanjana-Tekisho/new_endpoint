import { z } from 'zod';

export const WalkInRequestSchema = z.object({
  availabilityId: z.string().uuid(),
  patientId:      z.string().uuid(),
  concern:        z.string().max(500).optional(),
});

export type WalkInRequest = z.infer<typeof WalkInRequestSchema>;
