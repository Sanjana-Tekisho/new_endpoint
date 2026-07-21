import type { Channel } from '../../../../shared-kernel/infrastructure/http/dto/channel.types.js';

export interface EnquiryResponse {
  id:        string;
  patientId: string | null;
  source:    Channel;
  concern:   string | null;
  remarks:   string | null;
  createdAt: string;
  createdBy: string;
}
