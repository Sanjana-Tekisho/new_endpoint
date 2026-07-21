import { z } from 'zod';

export const RescheduleBookingRequestSchema = z.object({
  newStartsAt: z.string().datetime(),
});

export type RescheduleBookingRequest = z.infer<typeof RescheduleBookingRequestSchema>;
