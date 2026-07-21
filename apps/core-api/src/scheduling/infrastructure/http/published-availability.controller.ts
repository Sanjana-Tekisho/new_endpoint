import { Controller, Get, Inject, Query, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { AvailabilityRepositoryPort } from '../../domain/ports/outbound/availability-repository.port.js';
import { AVAILABILITY_REPOSITORY_PORT } from '../../domain/ports/outbound/availability-repository.port.js';
import { GetPublishedSlotsRequestSchema } from './dto/published-slots.request.js';
import type { PublishedSlotResponse } from './dto/published-slots.response.js';

@ApiTags('Published Availability')
@ApiBearerAuth()
@Controller('api/v1/public/availability')
export class PublishedAvailabilityController {
  constructor(
    @Inject(AVAILABILITY_REPOSITORY_PORT)
    private readonly repo: AvailabilityRepositoryPort,
  ) {}

  @Get('slots')
  @ApiOperation({ summary: 'List available slots (patient-facing) — no internal IDs exposed' })
  @ApiResponse({ status: 200, description: 'Available slots with doctor and department info' })
  async getSlots(
    @Req() req: FastifyRequest & { user: Principal },
    @Query() rawQuery: unknown,
  ): Promise<PublishedSlotResponse[]> {
    const parsed = GetPublishedSlotsRequestSchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid query params',
        details: parsed.error.flatten() as Record<string, unknown>,
      });
    }

    const slots = await this.repo.findPublishedSlots({
      organisationId: req.user.organizationId!,
      from:           new Date(parsed.data.from),
      to:             new Date(parsed.data.to),
      doctorId:       parsed.data.doctorId,
      departmentId:   parsed.data.departmentId,
    });

    return slots.map((s) => ({
      slotId:     s.slotId,
      date:       s.date.toISOString().slice(0, 10),
      startsAt:   s.startTime.slice(0, 5),
      endsAt:     s.endTime.slice(0, 5),
      doctor:     s.doctor,
      department: s.department,
    }));
  }
}
