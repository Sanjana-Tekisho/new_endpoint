import { z } from 'zod';

export const ListBookingsRequestSchema = z.object({
  hostId: z.string().uuid().optional(),
  status: z.enum(['CONFIRMED', 'CANCELLED', 'RESCHEDULED', 'PENDING']).optional(),
  from:   z.string().datetime().optional(),
  to:     z.string().datetime().optional(),
});

export type ListBookingsRequest = z.infer<typeof ListBookingsRequestSchema>;
