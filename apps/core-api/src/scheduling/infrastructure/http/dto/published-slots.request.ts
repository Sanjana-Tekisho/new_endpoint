import { z } from 'zod';

export const GetPublishedSlotsRequestSchema = z.object({
  from:         z.string().date('from must be YYYY-MM-DD'),
  to:           z.string().date('to must be YYYY-MM-DD'),
  doctorId:     z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
}).refine(d => d.from <= d.to, {
  message: 'from must be on or before to',
  path: ['from'],
});

export type GetPublishedSlotsRequest = z.infer<typeof GetPublishedSlotsRequestSchema>;
