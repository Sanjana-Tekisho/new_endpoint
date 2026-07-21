import { z } from 'zod';
import { CHANNEL_VALUES } from '../../../../shared-kernel/infrastructure/http/dto/channel.types.js';

export const CreateEnquiryRequestSchema = z.object({
  patientId: z.string().uuid().optional().nullable(),
  source:    z.enum(CHANNEL_VALUES),
  concern:   z.string().max(255).optional().nullable(),
  remarks:   z.string().max(500).optional().nullable(),
});

export type CreateEnquiryRequest = z.infer<typeof CreateEnquiryRequestSchema>;
