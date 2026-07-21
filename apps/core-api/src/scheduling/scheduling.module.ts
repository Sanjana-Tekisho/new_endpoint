import { Module } from '@nestjs/common';

// ── Booking — inbound ports ───────────────────────────────────────────────────
import { BOOK_SLOT_USE_CASE } from './domain/ports/inbound/book-slot.use-case.js';
import { CANCEL_BOOKING_USE_CASE } from './domain/ports/inbound/cancel-booking.use-case.js';
import { RESCHEDULE_BOOKING_USE_CASE } from './domain/ports/inbound/reschedule-booking.use-case.js';

// ── Outbound ports ────────────────────────────────────────────────────────────
import { BOOKING_REPOSITORY_PORT } from './domain/ports/outbound/booking-repository.port.js';
import { AVAILABILITY_REPOSITORY_PORT } from './domain/ports/outbound/availability-repository.port.js';
import { EVENT_PUBLISHER_PORT } from './domain/ports/outbound/event-publisher.port.js';
import { REALTIME_PUBLISHER_PORT } from './domain/ports/outbound/realtime-publisher.port.js';
import { EMAIL_DISPATCHER_PORT } from './domain/ports/outbound/email-dispatcher.port.js';
import { CALENDAR_PROVIDER_PORT } from './domain/ports/outbound/calendar-provider.port.js';
import { MEETING_PROVIDER_PORT } from './domain/ports/outbound/meeting-provider.port.js';
import { TOKEN_VAULT_PORT } from './domain/ports/outbound/token-vault.port.js';

// ── Application use cases ─────────────────────────────────────────────────────
import { BookSlotUseCase } from './application/book-slot.use-case.js';
import { CancelBookingUseCase } from './application/cancel-booking.use-case.js';
import { RescheduleBookingUseCase } from './application/reschedule-booking.use-case.js';

// ── Infrastructure adapters ───────────────────────────────────────────────────
import { DrizzleBookingRepository } from './infrastructure/persistence/drizzle-booking.repository.js';
import { DrizzleAvailabilityRepository } from './infrastructure/persistence/drizzle-availability.repository.js';
import { OutboxEventPublisher } from './infrastructure/messaging/outbox-event-publisher.js';
import { RedisProvider } from './infrastructure/messaging/redis.provider.js';
import { RedisRealtimePublisher } from './infrastructure/messaging/redis-realtime-publisher.js';
import { SendGridEmailDispatcher } from './infrastructure/email/sendgrid-email-dispatcher.js';
import { NoOpCalendarProvider } from './infrastructure/calendar/no-op-calendar-provider.js';
import { NoOpMeetingProvider } from './infrastructure/meeting/no-op-meeting-provider.js';
import { AesTokenVault } from './infrastructure/vault/aes-token-vault.js';

// ── HTTP controllers ──────────────────────────────────────────────────────────
import { BookingController } from './infrastructure/http/booking.controller.js';
import { AvailabilityController } from './infrastructure/http/availability.controller.js';
import { AvailabilityScheduleController } from './infrastructure/http/availability-schedule.controller.js';
import { PublishedAvailabilityController } from './infrastructure/http/published-availability.controller.js';
import { CalendarController } from './infrastructure/http/calendar.controller.js';
import { WalkInController } from './infrastructure/http/walk-in.controller.js';
import { QueueController } from './infrastructure/http/queue.controller.js';
import { ReceptionCalendarController } from './infrastructure/http/reception-calendar.controller.js';
import { DoctorScheduleController } from './infrastructure/http/doctor-schedule.controller.js';
import { StatsController } from './infrastructure/http/stats.controller.js';
import { STATS_REPOSITORY_PORT } from './domain/ports/outbound/stats-repository.port.js';
import { DrizzleStatsRepository } from './infrastructure/persistence/drizzle-stats.repository.js';
import { QUEUE_REPOSITORY_PORT } from './domain/ports/outbound/queue-repository.port.js';
import { DrizzleQueueRepository } from './infrastructure/persistence/drizzle-queue.repository.js';
import { REPORTS_REPOSITORY_PORT } from './domain/ports/outbound/reports-repository.port.js';
import { DrizzleReportsRepository } from './infrastructure/persistence/drizzle-reports.repository.js';
import { ReportsController } from './infrastructure/http/reports.controller.js';
import { AuditLogController } from './infrastructure/http/audit-log.controller.js';
import { NOTIFICATION_CONFIG_REPOSITORY_PORT } from './domain/ports/outbound/notification-config-repository.port.js';
import { DrizzleNotificationConfigRepository } from './infrastructure/persistence/drizzle-notification-config.repository.js';
import { NotificationConfigController } from './infrastructure/http/notification-config.controller.js';

@Module({
  providers: [
    // ── Redis client (shared by realtime publisher + future SSE adapter) ───
    RedisProvider,

    // ── Booking outbound adapters ───────────────────────────────────────────
    { provide: BOOKING_REPOSITORY_PORT,   useClass: DrizzleBookingRepository },
    { provide: EVENT_PUBLISHER_PORT,      useClass: OutboxEventPublisher },
    { provide: REALTIME_PUBLISHER_PORT,   useClass: RedisRealtimePublisher },
    { provide: EMAIL_DISPATCHER_PORT,     useClass: SendGridEmailDispatcher },
    // TODO: swap NoOpCalendarProvider → GoogleCalendarProvider / MicrosoftCalendarProvider
    { provide: CALENDAR_PROVIDER_PORT,    useClass: NoOpCalendarProvider },
    // TODO: swap NoOpMeetingProvider → ZoomMeetingProvider / GoogleMeetProvider
    { provide: MEETING_PROVIDER_PORT,     useClass: NoOpMeetingProvider },
    { provide: TOKEN_VAULT_PORT,          useClass: AesTokenVault },

    // ── Availability outbound adapters ──────────────────────────────────────
    { provide: AVAILABILITY_REPOSITORY_PORT, useClass: DrizzleAvailabilityRepository },
    { provide: QUEUE_REPOSITORY_PORT,        useClass: DrizzleQueueRepository },
    { provide: STATS_REPOSITORY_PORT,        useClass: DrizzleStatsRepository },
    { provide: REPORTS_REPOSITORY_PORT,           useClass: DrizzleReportsRepository },
    { provide: NOTIFICATION_CONFIG_REPOSITORY_PORT, useClass: DrizzleNotificationConfigRepository },

    // ── Booking use cases ───────────────────────────────────────────────────
    { provide: BOOK_SLOT_USE_CASE,         useClass: BookSlotUseCase },
    { provide: CANCEL_BOOKING_USE_CASE,    useClass: CancelBookingUseCase },
    { provide: RESCHEDULE_BOOKING_USE_CASE, useClass: RescheduleBookingUseCase },
  ],
  controllers: [BookingController, AvailabilityController, AvailabilityScheduleController, PublishedAvailabilityController, CalendarController, WalkInController, QueueController, ReceptionCalendarController, DoctorScheduleController, StatsController, ReportsController, AuditLogController, NotificationConfigController],
})
export class SchedulingModule {}
