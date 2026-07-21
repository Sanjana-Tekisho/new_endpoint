import { Controller, Get, Inject, Query, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { AvailabilityRepositoryPort, CalendarSlotEntry } from '../../domain/ports/outbound/availability-repository.port.js';
import { AVAILABILITY_REPOSITORY_PORT } from '../../domain/ports/outbound/availability-repository.port.js';
import { GetCalendarRequestSchema } from './dto/calendar.request.js';
import type { CalendarViewResponse, CalendarDay, CalendarDoctorSchedule } from './dto/calendar.response.js';

@ApiTags('Calendar')
@ApiBearerAuth()
@Controller('api/v1/calendar')
export class CalendarController {
  constructor(
    @Inject(AVAILABILITY_REPOSITORY_PORT)
    private readonly repo: AvailabilityRepositoryPort,
  ) {}

  @Get()
  @RequirePermission(Permission.AVAILABILITY_READ.feature, Permission.AVAILABILITY_READ.operation)
  @ApiOperation({ summary: 'Unified calendar view — all slots and bookings across all doctors (Admin)' })
  @ApiResponse({ status: 200, description: 'Calendar grouped by date → doctor → slot' })
  async getCalendar(
    @Req() req: FastifyRequest & { user: Principal },
    @Query() rawQuery: unknown,
  ): Promise<CalendarViewResponse> {
    const parsed = GetCalendarRequestSchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid query params',
        details: parsed.error.flatten() as Record<string, unknown>,
      });
    }

    const entries = await this.repo.getCalendarView({
      organisationId: req.user.organizationId!,
      from:           new Date(parsed.data.from),
      to:             new Date(parsed.data.to),
      doctorId:       parsed.data.doctorId,
      departmentId:   parsed.data.departmentId,
    });

    return {
      from: parsed.data.from,
      to:   parsed.data.to,
      days: this.groupByDate(entries),
    };
  }

  private groupByDate(entries: CalendarSlotEntry[]): CalendarDay[] {
    const dateMap = new Map<string, Map<string, CalendarDoctorSchedule>>();

    for (const e of entries) {
      const dateKey   = e.date.toISOString().slice(0, 10);
      const doctorKey = e.doctorId;

      if (!dateMap.has(dateKey)) dateMap.set(dateKey, new Map());
      const doctorMap = dateMap.get(dateKey)!;

      if (!doctorMap.has(doctorKey)) {
        doctorMap.set(doctorKey, {
          doctorId:       e.doctorId,
          doctorName:     e.doctorName,
          departmentId:   e.departmentId,
          departmentName: e.departmentName,
          slots:          [],
        });
      }

      doctorMap.get(doctorKey)!.slots.push({
        slotId:      e.slotId,
        startsAt:    e.startTime.slice(0, 5),
        endsAt:      e.endTime.slice(0, 5),
        isAvailable: e.isAvailable,
        booking: e.bookingId
          ? { bookingId: e.bookingId, patientName: e.patientName ?? '', bookingStatus: e.bookingStatus ?? '' }
          : null,
      });
    }

    return Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, doctorMap]) => ({
        date,
        doctors: Array.from(doctorMap.values()),
      }));
  }
}
