import { z } from 'zod';

export const UpsertFeatureFlagRequestSchema = z.object({
  enabled: z.boolean(),
  payload: z.record(z.unknown()).optional().default({}),
});

export type UpsertFeatureFlagRequest = z.infer<typeof UpsertFeatureFlagRequestSchema>;
