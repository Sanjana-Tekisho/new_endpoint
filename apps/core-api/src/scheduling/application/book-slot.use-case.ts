import { Inject, Injectable } from '@nestjs/common';
import { ok } from '../../shared-kernel/domain/result.js';
import type { Result, DomainError } from '../../shared-kernel/domain/result.js';
import type { BookSlotCommand, BookSlotUseCasePort } from '../domain/ports/inbound/book-slot.use-case.js';
import { BOOK_SLOT_USE_CASE } from '../domain/ports/inbound/book-slot.use-case.js';
import type { Booking } from '../domain/model/booking.js';
import type { BookingRepositoryPort } from '../domain/ports/outbound/booking-repository.port.js';
import { BOOKING_REPOSITORY_PORT } from '../domain/ports/outbound/booking-repository.port.js';
import type { EventPublisherPort } from '../domain/ports/outbound/event-publisher.port.js';
import { EVENT_PUBLISHER_PORT, BOOKING_EVENTS } from '../domain/ports/outbound/event-publisher.port.js';
import type { ClockPort } from '../../shared-kernel/domain/clock.port.js';
import { CLOCK_PORT } from '../../shared-kernel/domain/clock.port.js';
import type { IdGeneratorPort } from '../../shared-kernel/domain/id-generator.port.js';
import { ID_GENERATOR_PORT } from '../../shared-kernel/domain/id-generator.port.js';
import { TimeRange } from '../domain/model/time-range.js';
import type { EmailDispatcherPort } from '../domain/ports/outbound/email-dispatcher.port.js';
import { EMAIL_DISPATCHER_PORT } from '../domain/ports/outbound/email-dispatcher.port.js';

@Injectable()
export class BookSlotUseCase implements BookSlotUseCasePort {
  constructor(
    @Inject(BOOKING_REPOSITORY_PORT)
    private readonly bookingRepo: BookingRepositoryPort,
    @Inject(EVENT_PUBLISHER_PORT)
    private readonly eventPublisher: EventPublisherPort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
    @Inject(ID_GENERATOR_PORT)
    private readonly idGen: IdGeneratorPort,
    @Inject(EMAIL_DISPATCHER_PORT)
    private readonly emailDispatcher: EmailDispatcherPort,
  ) {}

  async execute(command: BookSlotCommand): Promise<Result<Booking, DomainError>> {
    const existing = await this.bookingRepo.findByIdempotencyKey(
      command.idempotencyKey,
      command.organizationId,
    );
    if (existing) return ok(existing);

    const id       = this.idGen.generate();
    const now      = this.clock.nowUtc();
    const timeRange = TimeRange.create(command.startsAt, command.endsAt);

    const booking: Booking = {
      id,
      organizationId: command.organizationId,
      hostId:         command.hostId,
      meetingTypeId:  command.meetingTypeId,
      guestEmail:     command.guestEmail,
      guestName:      command.guestName,
      timeRange,
      status:         'CONFIRMED',
      source:         command.source ?? 'web',
      joinUrl:        null,
      answersJson:    command.answersJson,
      idempotencyKey: command.idempotencyKey,
      checkedInAt:    null,
      createdAt:      now,
      updatedAt:      now,
    };

    const saveResult = await this.bookingRepo.save(booking);
    if (!saveResult.ok) return saveResult;

    // Fire-and-forget confirmation email — must not break the booking flow
    this.emailDispatcher.send({
      to:           command.guestEmail,
      subject:      '',
      templateName: 'booking_confirmation',
      variables: {
        guest_name:      command.guestName,
        clinic_name:     command.organizationId,   // overridden by org-level config in future
        clinic_address:  '',
        starts_at:       command.startsAt.toISOString(),
        booking_id:      booking.id,
      },
      organizationId: command.organizationId,
    }).catch(() => {});

    await this.eventPublisher.publish({
      eventType:      BOOKING_EVENTS.CONFIRMED,
      aggregateType:  'booking',
      aggregateId:    booking.id,
      organizationId: booking.organizationId,
      payload:        { bookingId: booking.id, hostId: booking.hostId },
      idempotencyKey: `${BOOKING_EVENTS.CONFIRMED}:${booking.id}`,
    });

    return ok(saveResult.value);
  }
}

export { BOOK_SLOT_USE_CASE };
