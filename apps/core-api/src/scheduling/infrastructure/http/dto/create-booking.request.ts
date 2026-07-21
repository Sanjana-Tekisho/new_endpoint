import { z } from 'zod';
import { CHANNEL_VALUES } from '../../../../shared-kernel/infrastructure/http/dto/channel.types.js';

export const CreateBookingRequestSchema = z.object({
  hostId:          z.string().uuid(),
  meetingTypeId:   z.string().uuid(),
  guestEmail:      z.string().email(),
  guestName:       z.string().min(1).max(200),
  startsAt:        z.string().datetime(),
  endsAt:          z.string().datetime(),
  source:          z.enum(CHANNEL_VALUES).optional(),
  appointmentType: z.enum(['online', 'in_person']).default('online'),
  answersJson:     z.record(z.unknown()).optional().default({}),
  idempotencyKey:  z.string().min(1).max(255),
});

export type CreateBookingRequest = z.infer<typeof CreateBookingRequestSchema>;
