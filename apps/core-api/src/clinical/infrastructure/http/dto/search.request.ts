import { z } from 'zod';

export const SearchRequestSchema = z.object({
  type:    z.enum(['doctor', 'department', 'all']),
  query:   z.string().min(0).max(255),
  filters: z.object({
    locationId: z.string().uuid().optional(),
  }).optional(),
});

export type SearchRequest = z.infer<typeof SearchRequestSchema>;
