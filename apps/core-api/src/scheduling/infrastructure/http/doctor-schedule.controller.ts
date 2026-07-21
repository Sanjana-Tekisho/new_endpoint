import { Controller, Get, Inject, Query, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { AvailabilityRepositoryPort, ReceptionSlotEntry } from '../../domain/ports/outbound/availability-repository.port.js';
import { AVAILABILITY_REPOSITORY_PORT } from '../../domain/ports/outbound/availability-repository.port.js';
import type { ReceptionCalendarResponse, ReceptionDoctorSchedule, ReceptionSlotResponse } from './dto/reception-calendar.response.js';

@ApiTags('Doctor Schedule')
@ApiBearerAuth()
@Controller('api/v1/doctors/me/schedule')
export class DoctorScheduleController {
  constructor(
    @Inject(AVAILABILITY_REPOSITORY_PORT)
    private readonly repo: AvailabilityRepositoryPort,
  ) {}

  @Get()
  @RequirePermission(Permission.AVAILABILITY_READ.feature, Permission.AVAILABILITY_READ.operation)
  @ApiOperation({ summary: "Doctor's own schedule for a given date — slots, bookings, check-in and queue status" })
  @ApiResponse({ status: 200, description: 'Schedule grouped by department for the requesting doctor' })
  async getMySchedule(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('date') dateStr?: string,
  ): Promise<ReceptionCalendarResponse> {
    const date = dateStr ? new Date(dateStr) : new Date();
    date.setUTCHours(0, 0, 0, 0);

    if (isNaN(date.getTime())) {
      throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid date — use YYYY-MM-DD' });
    }

    const entries = await this.repo.getReceptionDayView({
      organisationId: req.user.organizationId!,
      date,
      doctorUserId:   req.user.userId,   // scope to the requesting doctor
    });

    return {
      date:    date.toISOString().slice(0, 10),
      doctors: this.groupByDoctor(entries),
    };
  }

  private groupByDoctor(entries: ReceptionSlotEntry[]): ReceptionDoctorSchedule[] {
    const doctorMap = new Map<string, ReceptionDoctorSchedule>();

    for (const e of entries) {
      if (!doctorMap.has(e.doctorId)) {
        doctorMap.set(e.doctorId, {
          doctorId:       e.doctorId,
          doctorName:     e.doctorName,
          departmentId:   e.departmentId,
          departmentName: e.departmentName,
          slots:          [],
        });
      }

      const slot: ReceptionSlotResponse = {
        slotId:      e.slotId,
        startsAt:    e.startTime.slice(0, 5),
        endsAt:      e.endTime.slice(0, 5),
        isAvailable: e.isAvailable,
        booking: e.bookingId ? {
          bookingId:    e.bookingId,
          patientId:    e.patientId!,
          patientName:  e.patientName!,
          patientPhone: e.patientPhone!,
          status:       e.bookingStatus!,
          source:       e.source!,
          concern:      e.concern ?? null,
          checkedInAt:  e.checkedInAt ? e.checkedInAt.toISOString() : null,
          isVisited:    e.isVisited ?? false,
          queue: e.queueEntryId ? {
            entryId:  e.queueEntryId,
            position: e.queuePosition!,
            status:   e.queueStatus!,
            calledAt: e.calledAt ? e.calledAt.toISOString() : null,
          } : null,
        } : null,
      };

      doctorMap.get(e.doctorId)!.slots.push(slot);
    }

    return Array.from(doctorMap.values());
  }
}
