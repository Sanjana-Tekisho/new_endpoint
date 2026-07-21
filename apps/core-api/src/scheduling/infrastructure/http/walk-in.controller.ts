import { Controller, Post, Body, Req, HttpCode, HttpStatus, Inject } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { BookingRepositoryPort } from '../../domain/ports/outbound/booking-repository.port.js';
import { BOOKING_REPOSITORY_PORT } from '../../domain/ports/outbound/booking-repository.port.js';
import { WalkInRequestSchema } from './dto/walk-in.request.js';
import type { BookingResponse } from './dto/booking.response.js';

@ApiTags('Walk-in')
@ApiBearerAuth()
@Controller('api/v1/walk-in')
export class WalkInController {
  constructor(
    @Inject(BOOKING_REPOSITORY_PORT)
    private readonly bookingRepo: BookingRepositoryPort,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(Permission.BOOKINGS_WRITE.feature, Permission.BOOKINGS_WRITE.operation)
  @ApiOperation({ summary: 'Register a walk-in patient appointment against an available slot' })
  @ApiResponse({ status: 201, description: 'Walk-in booking confirmed' })
  @ApiResponse({ status: 409, description: 'Slot already booked' })
  async create(
    @Req() req: FastifyRequest & { user: Principal },
    @Body() body: unknown,
  ): Promise<BookingResponse> {
    const parsed = WalkInRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid payload',
        details: parsed.error.flatten() as Record<string, unknown>,
      });
    }

    const result = await this.bookingRepo.bookWalkIn({
      availabilityId:    parsed.data.availabilityId,
      patientId:         parsed.data.patientId,
      organisationId:    req.user.organizationId!,
      concern:           parsed.data.concern,
      requestedByUserId: req.user.userId,
    });

    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
    return result.value as unknown as BookingResponse;
  }
}
