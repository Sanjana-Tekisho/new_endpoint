import type { Result } from '../../../../shared-kernel/domain/result.js';
import type { DomainError } from '../../../../shared-kernel/domain/result.js';

export interface BulkDeleteBookingsCommand {
  readonly bookingIds: string[];
  readonly organizationId: string;
  readonly requestedByUserId: string;
}

export interface BulkDeleteBookingsUseCasePort {
  execute(command: BulkDeleteBookingsCommand): Promise<Result<void, DomainError>>;
}

export const BULK_DELETE_BOOKINGS_USE_CASE = Symbol(
  'BulkDeleteBookingsUseCasePort',
);