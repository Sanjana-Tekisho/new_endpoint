import { z } from 'zod';

export const AdminCreateOrgRequestSchema = z.object({
  slug:         z.string().min(2).max(48).regex(/^[a-z0-9-]+$/),
  name:         z.string().min(1).max(200),
  founderEmail: z.string().email().optional().default('admin@dhp.app'),
});

export type AdminCreateOrgRequest = z.infer<typeof AdminCreateOrgRequestSchema>;

export const AdminUpdateOrgRequestSchema = z.object({
  name:              z.string().min(1).max(200).optional(),
  senderDisplayName: z.string().max(100).nullable().optional(),
});

export type AdminUpdateOrgRequest = z.infer<typeof AdminUpdateOrgRequestSchema>;

export const AssignAdminRequestSchema = z.object({
  userId: z.string().uuid(),
  email:  z.string().email(),
});

export type AssignAdminRequest = z.infer<typeof AssignAdminRequestSchema>;
