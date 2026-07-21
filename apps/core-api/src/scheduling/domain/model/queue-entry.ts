export type QueueStatus = 'waiting' | 'called' | 'done' | 'skipped';

export interface QueueEntry {
  readonly id:             string;
  readonly bookingId:      string;
  readonly organisationId: string;
  readonly queueDate:      Date;
  readonly position:       number;
  readonly status:         QueueStatus;
  readonly calledAt:       Date | null;
  readonly createdAt:      Date;
  readonly updatedAt:      Date | null;
}

export interface QueueEntryDetail extends QueueEntry {
  readonly patient: { id: string; name: string; phoneNumber: string };
  readonly doctor:  { userId: string; name: string };
  readonly booking: { concern: string | null; checkedInAt: Date | null };
}
