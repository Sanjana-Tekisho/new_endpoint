import { Injectable, Inject } from '@nestjs/common';

import type {
  BulkDeleteBookingsCommand,
  BulkDeleteBookingsUseCasePort,
} from '../domain/ports/inbound/bulk-delete-bookings.use-case.js';

import { BULK_DELETE_BOOKINGS_USE_CASE } from '../domain/ports/inbound/bulk-delete-bookings.use-case.js';

import type { BookingRepositoryPort } from '../domain/ports/outbound/booking-repository.port.js';
import { BOOKING_REPOSITORY_PORT } from '../domain/ports/outbound/booking-repository.port.js';

import type { Result, DomainError } from '../../shared-kernel/domain/result.js';

@Injectable()
export class BulkDeleteBookingsUseCase
  implements BulkDeleteBookingsUseCasePort
{
  constructor(
    @Inject(BOOKING_REPOSITORY_PORT)
    private readonly bookingRepo: BookingRepositoryPort,
  ) {}

  async execute(
    command: BulkDeleteBookingsCommand,
  ): Promise<Result<void, DomainError>> {
    return this.bookingRepo.bulkDelete(
      command.organizationId,
      command.bookingIds,
    );
  }
}

export { BULK_DELETE_BOOKINGS_USE_CASE };