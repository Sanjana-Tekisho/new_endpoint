import { z } from 'zod';

export const GetSlotsRequestSchema = z.object({
  hostId:   z.string().uuid(),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dateTo:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timezone: z.string().min(1).max(100).default('UTC'),
});

export type GetSlotsRequest = z.infer<typeof GetSlotsRequestSchema>;

export const GetNextSlotRequestSchema = z.object({
  doctorId:      z.string().uuid(),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export type GetNextSlotRequest = z.infer<typeof GetNextSlotRequestSchema>;
