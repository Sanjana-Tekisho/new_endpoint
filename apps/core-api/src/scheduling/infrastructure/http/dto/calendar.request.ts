import { z } from 'zod';

export const GetCalendarRequestSchema = z.object({
  from:         z.string().date('from must be YYYY-MM-DD'),
  to:           z.string().date('to must be YYYY-MM-DD'),
  doctorId:     z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
})
  .refine(d => d.from <= d.to, { message: 'from must be on or before to', path: ['from'] })
  .refine(d => {
    const diff = (new Date(d.to).getTime() - new Date(d.from).getTime()) / 86_400_000;
    return diff <= 31;
  }, { message: 'Date range cannot exceed 31 days', path: ['to'] });

export type GetCalendarRequest = z.infer<typeof GetCalendarRequestSchema>;
