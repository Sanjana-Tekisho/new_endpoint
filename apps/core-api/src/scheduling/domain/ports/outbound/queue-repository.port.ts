import type { QueueEntry, QueueEntryDetail } from '../../model/queue-entry.js';

export interface QueueRepositoryPort {
  enqueue(bookingId: string, organisationId: string, queueDate: Date): Promise<QueueEntry>;
  listByOrgAndDate(organisationId: string, date: Date, doctorUserId?: string): Promise<QueueEntryDetail[]>;
  getNext(organisationId: string, date: Date, doctorUserId?: string): Promise<QueueEntryDetail | null>;
  call(id: string, organisationId: string, requestedByUserId: string): Promise<QueueEntry | null>;
  skip(id: string, organisationId: string, requestedByUserId: string): Promise<QueueEntry | null>;
  markDone(id: string, organisationId: string, requestedByUserId: string): Promise<QueueEntry | null>;
}

export const QUEUE_REPOSITORY_PORT = Symbol('QueueRepositoryPort');
