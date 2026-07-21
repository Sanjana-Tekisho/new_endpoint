import { z } from 'zod';

const DAY_OF_WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
const CLOSURE_TYPE = ['public_holiday', 'emergency', 'scheduled'] as const;

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const UpsertOperatingHoursRequestSchema = z.object({
  dayOfWeek: z.enum(DAY_OF_WEEK),
  opensAt:   z.string().regex(TIME_REGEX, 'opensAt must be HH:MM (24-hour)'),
  closesAt:  z.string().regex(TIME_REGEX, 'closesAt must be HH:MM (24-hour)'),
}).refine(d => d.opensAt < d.closesAt, {
  message: 'opensAt must be before closesAt',
  path: ['opensAt'],
});

export const UpsertOperatingHoursBulkRequestSchema = z.object({
  schedule: z.array(UpsertOperatingHoursRequestSchema).min(1).max(7),
});

export const CreateClosureRequestSchema = z.object({
  date:        z.string().date('date must be YYYY-MM-DD'),
  reason:      z.string().max(255).optional(),
  closureType: z.enum(CLOSURE_TYPE).default('scheduled'),
});

export const ListClosuresRequestSchema = z.object({
  from: z.string().date().optional(),
  to:   z.string().date().optional(),
});

export const CreateBreakHoursRequestSchema = z.object({
  dayOfWeek: z.enum(DAY_OF_WEEK),
  startsAt:  z.string().regex(TIME_REGEX, 'startsAt must be HH:MM (24-hour)'),
  endsAt:    z.string().regex(TIME_REGEX, 'endsAt must be HH:MM (24-hour)'),
  label:     z.string().max(100).optional(),
}).refine(d => d.startsAt < d.endsAt, {
  message: 'startsAt must be before endsAt',
  path: ['startsAt'],
});

export const UpdateBreakHoursRequestSchema = z.object({
  startsAt: z.string().regex(TIME_REGEX, 'startsAt must be HH:MM (24-hour)').optional(),
  endsAt:   z.string().regex(TIME_REGEX, 'endsAt must be HH:MM (24-hour)').optional(),
  label:    z.string().max(100).nullable().optional(),
}).refine(
  d => !(d.startsAt && d.endsAt) || d.startsAt < d.endsAt,
  { message: 'startsAt must be before endsAt', path: ['startsAt'] },
);

export const ListBreakHoursRequestSchema = z.object({
  dayOfWeek: z.enum(DAY_OF_WEEK).optional(),
});

export type UpsertOperatingHoursRequest = z.infer<typeof UpsertOperatingHoursRequestSchema>;
export type UpsertOperatingHoursBulkRequest = z.infer<typeof UpsertOperatingHoursBulkRequestSchema>;
export type CreateClosureRequest = z.infer<typeof CreateClosureRequestSchema>;
export type ListClosuresRequest = z.infer<typeof ListClosuresRequestSchema>;
export type CreateBreakHoursRequest = z.infer<typeof CreateBreakHoursRequestSchema>;
export type UpdateBreakHoursRequest = z.infer<typeof UpdateBreakHoursRequestSchema>;
export type ListBreakHoursRequest = z.infer<typeof ListBreakHoursRequestSchema>;
