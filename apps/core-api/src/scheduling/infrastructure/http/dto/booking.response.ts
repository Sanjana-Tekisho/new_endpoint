import type { Channel } from '../../../../shared-kernel/infrastructure/http/dto/channel.types.js';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED' | 'RESCHEDULED' | 'PENDING';

export interface TimeRangeResponse {
  startsAt: string;
  endsAt:   string;
}

export interface BookingResponse {
  id:             string;
  organizationId: string;
  hostId:         string;
  meetingTypeId:  string;
  guestEmail:     string;
  guestName:      string;
  timeRange:      TimeRangeResponse;
  status:         BookingStatus;
  source:         Channel;
  joinUrl:        string | null;
  answersJson:    Record<string, unknown>;
  idempotencyKey: string;
  createdAt:      string;
  updatedAt:      string;
}

export interface BookingSourceResponse {
  bookingId: string;
  source:    Channel;
}

export interface BookingHandoverStatusResponse {
  bookingId:    string;
  status:       'none' | 'handed_over';
  handedOverAt: string | null;
  agentId:      string | null;
}
