import { z } from 'zod';

const MEMBER_ROLES = ['ADMIN', 'MAINTAINER', 'MEMBER'] as const;

export const InviteMemberRequestSchema = z.object({
  email: z.string().email(),
  role:  z.enum(MEMBER_ROLES),
});

export type InviteMemberRequest = z.infer<typeof InviteMemberRequestSchema>;

export const AcceptInviteRequestSchema = z.object({
  acceptingUserId: z.string().uuid(),
  acceptingEmail:  z.string().email(),
  username:        z.string().min(1).max(80),
  timezone:        z.string().min(1).max(100).optional().default('UTC'),
});

export type AcceptInviteRequest = z.infer<typeof AcceptInviteRequestSchema>;

export const ChangeMemberRoleRequestSchema = z.object({
  role: z.enum(MEMBER_ROLES),
});

export type ChangeMemberRoleRequest = z.infer<typeof ChangeMemberRoleRequestSchema>;

export const CreateMemberRequestSchema = z.object({
  username: z.string().min(1).max(80),
  email:    z.string().email(),
  timezone: z.string().min(1).max(100).optional().default('UTC'),
  role:     z.enum(MEMBER_ROLES).optional().default('MEMBER'),
});

export type CreateMemberRequest = z.infer<typeof CreateMemberRequestSchema>;

export const UpdateProfileRequestSchema = z.object({
  username:        z.string().min(1).max(80).optional(),
  timezone:        z.string().min(1).max(100).optional(),
  preferencesJson: z.record(z.unknown()).optional(),
});

export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export const UpdateRoleRequestSchema = z.object({
  role: z.enum(MEMBER_ROLES),
});

export type UpdateRoleRequest = z.infer<typeof UpdateRoleRequestSchema>;
