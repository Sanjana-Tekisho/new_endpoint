import { z } from 'zod';

const LEAVE_TYPES   = ['sick_leave', 'annual_leave', 'emergency', 'conference', 'other'] as const;
const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;

export const CreateLeaveRequestSchema = z.object({
  startDate: z.string().date('startDate must be YYYY-MM-DD'),
  endDate:   z.string().date('endDate must be YYYY-MM-DD'),
  leaveType: z.enum(LEAVE_TYPES),
  reason:    z.string().max(500).optional(),
}).refine(d => d.startDate <= d.endDate, {
  message: 'startDate must not be after endDate',
  path: ['startDate'],
});

export const UpdateLeaveRequestSchema = z.object({
  startDate:       z.string().date().optional(),
  endDate:         z.string().date().optional(),
  leaveType:       z.enum(LEAVE_TYPES).optional(),
  reason:          z.string().max(500).nullable().optional(),
  status:          z.enum(LEAVE_STATUSES).optional(),
  approvedByUserId: z.string().uuid().optional(),
}).refine(
  d => !(d.startDate && d.endDate) || d.startDate <= d.endDate,
  { message: 'startDate must not be after endDate', path: ['startDate'] },
);

export const ListLeaveRequestSchema = z.object({
  status: z.enum(LEAVE_STATUSES).optional(),
  from:   z.string().date().optional(),
  to:     z.string().date().optional(),
});

export type CreateLeaveRequest = z.infer<typeof CreateLeaveRequestSchema>;
export type UpdateLeaveRequest = z.infer<typeof UpdateLeaveRequestSchema>;
export type ListLeaveRequest   = z.infer<typeof ListLeaveRequestSchema>;
