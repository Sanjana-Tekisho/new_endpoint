import { Controller, Get, Inject, Query, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { AvailabilityRepositoryPort } from '../../domain/ports/outbound/availability-repository.port.js';
import { AVAILABILITY_REPOSITORY_PORT } from '../../domain/ports/outbound/availability-repository.port.js';
import { GetSlotsRequestSchema, GetNextSlotRequestSchema } from './dto/get-slots.request.js';
import type { GetSlotsResponse, GetNextSlotResponse } from './dto/slot.response.js';

@ApiTags('Availability')
@ApiBearerAuth()
@Controller('api/v1/availability')
export class AvailabilityController {
  constructor(
    @Inject(AVAILABILITY_REPOSITORY_PORT)
    private readonly availabilityRepo: AvailabilityRepositoryPort,
  ) {}

  @Get('slots')
  @ApiOperation({ summary: 'Get available slots for a doctor in a date range' })
  @ApiResponse({ status: 200, description: 'List of available time slots' })
  async getSlots(
    @Req() req: FastifyRequest & { user: Principal },
    @Query() rawQuery: unknown,
  ): Promise<GetSlotsResponse> {
    const parsed = GetSlotsRequestSchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid query params',
        details: parsed.error.flatten() as Record<string, unknown>,
      });
    }
    const { hostId, dateFrom, dateTo, timezone } = parsed.data;
    const slots = await this.availabilityRepo.findOpenSlots({
      doctorUserId:   hostId,
      organizationId: req.user.organizationId!,
      dateFrom:       new Date(dateFrom),
      dateTo:         new Date(dateTo),
    });
    return { slots: slots as unknown as GetSlotsResponse['slots'], timezone };
  }

  @Get('next-slot')
  @ApiOperation({ summary: 'Get the next available slot for a doctor' })
  @ApiResponse({ status: 200, description: 'Next available slot or null' })
  async getNextSlot(
    @Req() req: FastifyRequest & { user: Principal },
    @Query() rawQuery: unknown,
  ): Promise<GetNextSlotResponse> {
    const parsed = GetNextSlotRequestSchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid query params',
        details: parsed.error.flatten() as Record<string, unknown>,
      });
    }
    const { doctorId, preferredDate } = parsed.data;
    const dateFrom = preferredDate ? new Date(preferredDate) : new Date();
    const dateTo   = new Date(dateFrom);
    dateTo.setDate(dateTo.getDate() + 30);

    const slots = await this.availabilityRepo.findOpenSlots({
      doctorUserId:   doctorId,
      organizationId: req.user.organizationId!,
      dateFrom,
      dateTo,
    });

    return { slot: (slots[0] ?? null) as unknown as GetNextSlotResponse['slot'] };
  }
}
