import {
  Controller, Post, Get, Patch, Delete, Body, Param, Req, Query,
  HttpCode, HttpStatus, Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { BookSlotUseCasePort } from '../../domain/ports/inbound/book-slot.use-case.js';
import { BOOK_SLOT_USE_CASE } from '../../domain/ports/inbound/book-slot.use-case.js';
import type { CancelBookingUseCasePort } from '../../domain/ports/inbound/cancel-booking.use-case.js';
import { CANCEL_BOOKING_USE_CASE } from '../../domain/ports/inbound/cancel-booking.use-case.js';
import type { RescheduleBookingUseCasePort } from '../../domain/ports/inbound/reschedule-booking.use-case.js';
import { RESCHEDULE_BOOKING_USE_CASE } from '../../domain/ports/inbound/reschedule-booking.use-case.js';
import type { BookingRepositoryPort } from '../../domain/ports/outbound/booking-repository.port.js';
import { BOOKING_REPOSITORY_PORT } from '../../domain/ports/outbound/booking-repository.port.js';
import { RequireRoles } from '../../../auth/infrastructure/rbac.guard.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import { NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { Principal } from '../../../auth/domain/principal.js';
import type { Channel } from '../../../shared-kernel/infrastructure/http/dto/channel.types.js';
import { CreateBookingRequestSchema } from './dto/create-booking.request.js';
import { RescheduleBookingRequestSchema } from './dto/reschedule-booking.request.js';
import { ListBookingsRequestSchema } from './dto/list-bookings.request.js';
import { z } from 'zod';
import type { BookingResponse, BookingSourceResponse, BookingHandoverStatusResponse } from './dto/booking.response.js';
import type { QueueRepositoryPort } from '../../domain/ports/outbound/queue-repository.port.js';
import { QUEUE_REPOSITORY_PORT } from '../../domain/ports/outbound/queue-repository.port.js';

@ApiTags('Bookings')
@ApiBearerAuth()
@RequireRoles('ADMIN', 'MAINTAINER')
@Controller('api/v1/bookings')
export class BookingController {
  constructor(
    @Inject(BOOK_SLOT_USE_CASE)
    private readonly bookSlot: BookSlotUseCasePort,
    @Inject(CANCEL_BOOKING_USE_CASE)
    private readonly cancelBooking: CancelBookingUseCasePort,
    @Inject(RESCHEDULE_BOOKING_USE_CASE)
    private readonly rescheduleBooking: RescheduleBookingUseCasePort,
    @Inject(BOOKING_REPOSITORY_PORT)
    private readonly bookingRepo: BookingRepositoryPort,
    @Inject(ConfigService)
    private readonly config: ConfigService,
    @Inject(QUEUE_REPOSITORY_PORT)
    private readonly queueRepo: QueueRepositoryPort,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a booking (Org Admin + Maintainer)' })
  @ApiResponse({ status: 201, description: 'Booking confirmed' })
  @ApiResponse({ status: 409, description: 'SLOT_CONFLICT_DETECTED' })
  async create(@Req() req: FastifyRequest & { user: Principal }, @Body() body: unknown): Promise<BookingResponse> {
    const parsed = CreateBookingRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid payload', details: parsed.error.flatten() });
    }
    const principal = req.user;
    const result = await this.bookSlot.execute({
      organizationId:    principal.organizationId!,
      hostId:            parsed.data.hostId,
      meetingTypeId:     parsed.data.meetingTypeId,
      guestEmail:        parsed.data.guestEmail,
      guestName:         parsed.data.guestName,
      startsAt:          new Date(parsed.data.startsAt),
      endsAt:            new Date(parsed.data.endsAt),
      source:            parsed.data.source ?? (this.config.get<Channel>('DEFAULT_BOOKING_SOURCE') ?? 'web'),
      answersJson:       parsed.data.answersJson,
      idempotencyKey:    parsed.data.idempotencyKey,
      requestedByUserId: principal.userId,
    });
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
    return result.value as unknown as BookingResponse;
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single booking by ID (Org Admin + Maintainer)' })
  @ApiResponse({ status: 200, description: 'Booking detail' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async getById(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<BookingResponse> {
    const found = await this.bookingRepo.findById(id, req.user.organizationId!);
    if (!found) throw mapDomainErrorToHttpException(new NotFoundError('Booking', id));
    return found as unknown as BookingResponse;
  }

  @Get(':id/source')
  @ApiOperation({ summary: 'Get booking source channel (Org Admin + Maintainer)' })
  @ApiResponse({ status: 200, description: 'Booking source' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async getSource(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<BookingSourceResponse> {
    const found = await this.bookingRepo.findById(id, req.user.organizationId!);
    if (!found) throw mapDomainErrorToHttpException(new NotFoundError('Booking', id));
    return { bookingId: id, source: found.source };
  }

  @Get(':id/handover-status')
  @ApiOperation({ summary: 'Get booking handover/escalation status (Org Admin + Maintainer)' })
  @ApiResponse({ status: 200, description: 'Handover status' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async getHandoverStatus(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<BookingHandoverStatusResponse> {
    const found = await this.bookingRepo.findById(id, req.user.organizationId!);
    if (!found) throw mapDomainErrorToHttpException(new NotFoundError('Booking', id));
    return { bookingId: id, status: 'none', handedOverAt: null, agentId: null };
  }

  @Get()
  @ApiOperation({ summary: 'List bookings for org (Org Admin + Maintainer)' })
  async list(@Req() req: FastifyRequest & { user: Principal }, @Query() rawQuery: unknown): Promise<BookingResponse[]> {
    const parsed = ListBookingsRequestSchema.safeParse(rawQuery);
    if (!parsed.success) throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid query' });
    const bookings = await this.bookingRepo.listByOrg({
      organizationId: req.user.organizationId!,
      hostId:         parsed.data.hostId,
      status:         parsed.data.status,
      from:           parsed.data.from ? new Date(parsed.data.from) : undefined,
      to:             parsed.data.to   ? new Date(parsed.data.to)   : undefined,
    });
    return bookings as unknown as BookingResponse[];
  }

  @Patch(':id/reschedule')
  @ApiOperation({ summary: 'Reschedule a booking (Org Admin + Maintainer)' })
  @ApiResponse({ status: 409, description: 'SLOT_CONFLICT_DETECTED' })
  async reschedule(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<BookingResponse> {
    const parsed = RescheduleBookingRequestSchema.safeParse(body);
    if (!parsed.success) throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid payload' });
    const result = await this.rescheduleBooking.execute({
      bookingId:         id,
      organizationId:    req.user.organizationId!,
      newStartsAt:       new Date(parsed.data.newStartsAt),
      requestedByUserId: req.user.userId,
    });
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
    return result.value as unknown as BookingResponse;
  }

  @Patch(':id/check-in')
  @ApiOperation({ summary: 'Mark patient as checked in for a confirmed booking' })
  @ApiResponse({ status: 200, description: 'Patient checked in' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiResponse({ status: 409, description: 'Booking is not confirmed or already checked in' })
  async checkIn(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<BookingResponse> {
    const result = await this.bookingRepo.checkIn(id, req.user.organizationId!, req.user.userId);
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);

    // Auto-enqueue: add the patient to today's queue using the appointment date
    const booking = result.value;
    const queueDate = new Date(booking.timeRange.startsAt);
    queueDate.setUTCHours(0, 0, 0, 0);
    await this.queueRepo.enqueue(booking.id, req.user.organizationId!, queueDate).catch(() => { /* idempotent */ });

    return booking as unknown as BookingResponse;
  }

  @Patch(':id/complete')
  @ApiOperation({ summary: 'Mark appointment as complete — sets isVisited and optional remarks, marks queue done' })
  @ApiResponse({ status: 200, description: 'Appointment completed' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiResponse({ status: 409, description: 'Booking is not confirmed' })
  async markComplete(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<BookingResponse> {
    const parsed = z.object({ remarks: z.string().max(500).optional() }).safeParse(body ?? {});
    const remarks = parsed.success ? parsed.data.remarks : undefined;

    const result = await this.bookingRepo.markComplete(id, req.user.organizationId!, req.user.userId, remarks);
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);

    // Opportunistically mark the queue entry done (fire-and-forget)
    const queueEntries = await this.queueRepo.listByOrgAndDate(req.user.organizationId!, new Date(), undefined)
      .catch(() => []);
    const entry = queueEntries.find((e) => e.bookingId === id);
    if (entry) {
      await this.queueRepo.markDone(entry.id, req.user.organizationId!, req.user.userId).catch(() => {});
    }

    return result.value as unknown as BookingResponse;
  }

  @Patch(':id/attended')
  @ApiOperation({ summary: 'Mark a confirmed booking as attended (Org Admin + Maintainer)' })
  @ApiResponse({ status: 200, description: 'Booking marked as attended' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiResponse({ status: 409, description: 'Booking is not in confirmed state' })
  async markAttended(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<BookingResponse> {
    const result = await this.bookingRepo.markAttended(id, req.user.organizationId!, req.user.userId);
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
    return result.value as unknown as BookingResponse;
  }

  @Patch(':id/no-show')
  @ApiOperation({ summary: 'Mark a confirmed booking as no-show (Org Admin + Maintainer)' })
  @ApiResponse({ status: 200, description: 'Booking marked as no-show' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiResponse({ status: 409, description: 'Booking is not in confirmed state' })
  async markNoShow(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<BookingResponse> {
    const result = await this.bookingRepo.markNoShow(id, req.user.organizationId!, req.user.userId);
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
    return result.value as unknown as BookingResponse;
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel a booking (Org Admin + Maintainer)' })
  async cancel(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<void> {
    const result = await this.cancelBooking.execute({
      bookingId:         id,
      organizationId:    req.user.organizationId!,
      requestedByUserId: req.user.userId,
    });
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
  }
}
