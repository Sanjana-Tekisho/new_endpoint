import { Controller, Get, Patch, Param, Query, Req, HttpCode, HttpStatus, Inject, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import type { QueueRepositoryPort } from '../../domain/ports/outbound/queue-repository.port.js';
import { QUEUE_REPOSITORY_PORT } from '../../domain/ports/outbound/queue-repository.port.js';
import type { QueueEntryDetail } from '../../domain/model/queue-entry.js';
import type { QueueEntryResponse, QueueResponse } from './dto/queue.response.js';

function toEntryResponse(e: QueueEntryDetail): QueueEntryResponse {
  return {
    id:        e.id,
    position:  e.position,
    status:    e.status,
    calledAt:  e.calledAt ? e.calledAt.toISOString() : null,
    queueDate: e.queueDate instanceof Date ? e.queueDate.toISOString().slice(0, 10) : String(e.queueDate),
    patient:   e.patient,
    doctor:    e.doctor,
    booking: {
      concern:     e.booking.concern,
      checkedInAt: e.booking.checkedInAt ? e.booking.checkedInAt.toISOString() : null,
    },
  };
}

@ApiTags('Queue')
@ApiBearerAuth()
@Controller('api/v1/queue')
export class QueueController {
  constructor(
    @Inject(QUEUE_REPOSITORY_PORT)
    private readonly queueRepo: QueueRepositoryPort,
  ) {}

  // GET /api/v1/queue?date=YYYY-MM-DD&doctorId=
  @Get()
  @RequirePermission(Permission.BOOKINGS_READ.feature, Permission.BOOKINGS_READ.operation)
  @ApiOperation({ summary: 'Get the patient queue for a given date (defaults to today)' })
  @ApiResponse({ status: 200, description: 'Queue entries ordered by position' })
  async getQueue(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('date') dateStr?: string,
    @Query('doctorId') doctorId?: string,
  ): Promise<QueueResponse> {
    const date = dateStr ? new Date(dateStr) : new Date();
    // Normalize to midnight UTC for date-only comparison
    date.setUTCHours(0, 0, 0, 0);

    const entries = await this.queueRepo.listByOrgAndDate(
      req.user.organizationId!,
      date,
      doctorId,
    );

    const dateLabel = date.toISOString().slice(0, 10);
    const mapped    = entries.map(toEntryResponse);

    return {
      date:    dateLabel,
      entries: mapped,
      stats: {
        total:   mapped.length,
        waiting: mapped.filter((e) => e.status === 'waiting').length,
        called:  mapped.filter((e) => e.status === 'called').length,
        done:    mapped.filter((e) => e.status === 'done').length,
        skipped: mapped.filter((e) => e.status === 'skipped').length,
      },
    };
  }

  // GET /api/v1/queue/next — must be declared BEFORE /:id routes
  @Get('next')
  @RequirePermission(Permission.BOOKINGS_READ.feature, Permission.BOOKINGS_READ.operation)
  @ApiOperation({ summary: 'Get the next waiting patient in the queue' })
  @ApiResponse({ status: 200, description: 'Next queue entry or null' })
  async getNext(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('date')     dateStr?: string,
    @Query('doctorId') doctorUserId?: string,
  ): Promise<QueueEntryResponse | null> {
    const date = dateStr ? new Date(dateStr) : new Date();
    date.setUTCHours(0, 0, 0, 0);

    const entry = await this.queueRepo.getNext(req.user.organizationId!, date, doctorUserId);
    return entry ? toEntryResponse(entry) : null;
  }

  // PATCH /api/v1/queue/:id/call
  @Patch(':id/call')
  @RequirePermission(Permission.BOOKINGS_WRITE.feature, Permission.BOOKINGS_WRITE.operation)
  @ApiOperation({ summary: 'Call a patient from the queue (doctor is ready)' })
  @ApiResponse({ status: 200, description: 'Patient called' })
  @ApiResponse({ status: 404, description: 'Queue entry not found' })
  async call(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
  ): Promise<{ id: string; status: string; calledAt: string }> {
    const entry = await this.queueRepo.call(id, req.user.organizationId!, req.user.userId);
    if (!entry) throw new NotFoundException(`Queue entry ${id} not found`);
    return { id: entry.id, status: entry.status, calledAt: entry.calledAt!.toISOString() };
  }

  // PATCH /api/v1/queue/:id/skip
  @Patch(':id/skip')
  @RequirePermission(Permission.BOOKINGS_WRITE.feature, Permission.BOOKINGS_WRITE.operation)
  @ApiOperation({ summary: 'Skip a patient — move to end of queue' })
  @ApiResponse({ status: 200, description: 'Patient moved to end of queue' })
  @ApiResponse({ status: 404, description: 'Queue entry not found' })
  async skip(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
  ): Promise<{ id: string; status: string; position: number }> {
    const entry = await this.queueRepo.skip(id, req.user.organizationId!, req.user.userId);
    if (!entry) throw new NotFoundException(`Queue entry ${id} not found`);
    return { id: entry.id, status: entry.status, position: entry.position };
  }

  // PATCH /api/v1/queue/:id/done
  @Patch(':id/done')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(Permission.BOOKINGS_WRITE.feature, Permission.BOOKINGS_WRITE.operation)
  @ApiOperation({ summary: 'Mark queue entry as done (appointment complete)' })
  @ApiResponse({ status: 200, description: 'Queue entry marked done' })
  @ApiResponse({ status: 404, description: 'Queue entry not found' })
  async markDone(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
  ): Promise<{ id: string; status: string }> {
    const entry = await this.queueRepo.markDone(id, req.user.organizationId!, req.user.userId);
    if (!entry) throw new NotFoundException(`Queue entry ${id} not found`);
    return { id: entry.id, status: entry.status };
  }
}
