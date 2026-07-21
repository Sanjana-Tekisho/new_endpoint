import { z } from 'zod';

export const CreateOrgRequestSchema = z.object({
  slug:         z.string().min(2).max(48),
  name:         z.string().min(1).max(200),
  founderEmail: z.string().email().optional(),
});

export type CreateOrgRequest = z.infer<typeof CreateOrgRequestSchema>;

export const UpdateOrgRequestSchema = z.object({
  name:                z.string().min(1).max(200).optional(),
  slug:                z.string().min(2).max(48).regex(/^[a-z0-9-]+$/).optional(),
  senderDisplayName:   z.string().max(100).nullable().optional(),
});

export type UpdateOrgRequest = z.infer<typeof UpdateOrgRequestSchema>;
