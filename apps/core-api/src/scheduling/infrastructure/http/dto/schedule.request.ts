import { z } from 'zod';

export const RuleSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime:   z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

export type RuleRequest = z.infer<typeof RuleSchema>;

export const CreateScheduleRequestSchema = z.object({
  name:      z.string().min(1).max(200),
  timezone:  z.string().min(1).max(100),
  isDefault: z.boolean().default(false),
  rules:     z.array(RuleSchema).default([]),
});

export type CreateScheduleRequest = z.infer<typeof CreateScheduleRequestSchema>;

export const UpdateScheduleRequestSchema = CreateScheduleRequestSchema.partial();
export type UpdateScheduleRequest = z.infer<typeof UpdateScheduleRequestSchema>;

const OVERRIDE_TYPES = ['leave', 'training', 'personal', 'admin', 'other'] as const;

export const CreateOverrideRequestSchema = z.object({
  date:         z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  available:    z.boolean(),
  startTime:    z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().nullable(),
  endTime:      z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().nullable(),
  overrideType: z.enum(OVERRIDE_TYPES).default('other'),
  reason:       z.string().max(500).optional().nullable(),
});

export type CreateOverrideRequest = z.infer<typeof CreateOverrideRequestSchema>;
