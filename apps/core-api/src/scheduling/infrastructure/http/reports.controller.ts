import { Controller, Get, Header, Inject, Query, Req, Res } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type {
  ReportsRepositoryPort,
  GetReportParams,
  BookingExportRow,
} from '../../domain/ports/outbound/reports-repository.port.js';
import { REPORTS_REPOSITORY_PORT } from '../../domain/ports/outbound/reports-repository.port.js';

// ── CSV helpers ───────────────────────────────────────────────────────────────

function csvEscape(v: string): string {
  if (/[",\r\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

function toCsv(rows: BookingExportRow[]): string {
  if (rows.length === 0) return '';
  const headers: Array<keyof BookingExportRow> = [
    'bookingId','date','startTime','patientName','patientEmail','patientPhone',
    'doctorName','departmentName','source','status','checkedInAt','attended','concern',
  ];
  const lines = [
    headers.join(','),
    ...rows.map((r) => headers.map((k) => csvEscape(String(r[k] ?? ''))).join(',')),
  ];
  return lines.join('\r\n');
}

// ── Date helpers ──────────────────────────────────────────────────────────────

function parseDateRange(fromStr?: string, toStr?: string): { from: Date; to: Date } {
  const now  = new Date();
  const from = fromStr ? new Date(fromStr) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to   = toStr   ? new Date(toStr)   : new Date(now.getFullYear(), now.getMonth() + 1, 0);
  from.setUTCHours(0, 0, 0, 0);
  to.setUTCHours(23, 59, 59, 999);
  return { from, to };
}

function validateRange(from: Date, to: Date): void {
  if (isNaN(from.getTime()) || isNaN(to.getTime())) {
    throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid date — use YYYY-MM-DD' });
  }
  if (from > to) {
    throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'from must be before to' });
  }
}

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('api/v1/reports')
export class ReportsController {
  constructor(
    @Inject(REPORTS_REPOSITORY_PORT)
    private readonly repo: ReportsRepositoryPort,
  ) {}

  // ── GET /api/v1/reports/daily ─────────────────────────────────────────────

  @Get('daily')
  @RequirePermission(Permission.AVAILABILITY_READ.feature, Permission.AVAILABILITY_READ.operation)
  @ApiOperation({ summary: 'Daily appointment summary — slots, booked, checked-in, attended, no-show, cancelled, queue active' })
  async getDailyReport(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('date')         dateStr?: string,
    @Query('doctorId')     doctorId?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    const base = dateStr ? new Date(dateStr) : new Date();
    base.setUTCHours(0, 0, 0, 0);
    const end = new Date(base);
    end.setUTCHours(23, 59, 59, 999);
    if (isNaN(base.getTime())) {
      throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid date — use YYYY-MM-DD' });
    }
    const params: GetReportParams = { organisationId: req.user.organizationId!, from: base, to: end, doctorId, departmentId };
    return this.repo.getDailyReport(params);
  }

  // ── GET /api/v1/reports/doctors ───────────────────────────────────────────

  @Get('doctors')
  @RequirePermission(Permission.AVAILABILITY_READ.feature, Permission.AVAILABILITY_READ.operation)
  @ApiOperation({ summary: 'Doctor-wise appointment report — utilization, attendance, avg wait time' })
  async getDoctorReport(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('from')         fromStr?: string,
    @Query('to')           toStr?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    const { from, to } = parseDateRange(fromStr, toStr);
    validateRange(from, to);
    return this.repo.getDoctorReport({ organisationId: req.user.organizationId!, from, to, departmentId });
  }

  // ── GET /api/v1/reports/channels ──────────────────────────────────────────

  @Get('channels')
  @RequirePermission(Permission.AVAILABILITY_READ.feature, Permission.AVAILABILITY_READ.operation)
  @ApiOperation({ summary: 'Booking channel breakdown — web, walk_in, whatsapp, voice_agent, chatbot' })
  async getChannelReport(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('from')         fromStr?: string,
    @Query('to')           toStr?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    const { from, to } = parseDateRange(fromStr, toStr);
    validateRange(from, to);
    return this.repo.getChannelReport({ organisationId: req.user.organizationId!, from, to, departmentId });
  }

  // ── GET /api/v1/reports/no-shows ──────────────────────────────────────────

  @Get('no-shows')
  @RequirePermission(Permission.AVAILABILITY_READ.feature, Permission.AVAILABILITY_READ.operation)
  @ApiOperation({ summary: 'No-show and cancellation report — summary, by date, by doctor' })
  async getNoShowReport(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('from')         fromStr?: string,
    @Query('to')           toStr?: string,
    @Query('doctorId')     doctorId?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    const { from, to } = parseDateRange(fromStr, toStr);
    validateRange(from, to);
    return this.repo.getNoShowReport({ organisationId: req.user.organizationId!, from, to, doctorId, departmentId });
  }

  // ── GET /api/v1/reports/wait-time ─────────────────────────────────────────

  @Get('wait-time')
  @RequirePermission(Permission.AVAILABILITY_READ.feature, Permission.AVAILABILITY_READ.operation)
  @ApiOperation({ summary: 'Patient wait-time report — avg, p50, p90 minutes from check-in to call; by doctor and by date' })
  async getWaitTimeReport(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('from')     fromStr?: string,
    @Query('to')       toStr?: string,
    @Query('doctorId') doctorId?: string,
  ) {
    const { from, to } = parseDateRange(fromStr, toStr);
    validateRange(from, to);
    return this.repo.getWaitTimeReport({ organisationId: req.user.organizationId!, from, to, doctorId });
  }

  // ── GET /api/v1/reports/export ────────────────────────────────────────────

  @Get('export')
  @RequirePermission(Permission.AVAILABILITY_READ.feature, Permission.AVAILABILITY_READ.operation)
  @ApiOperation({ summary: 'Export bookings as CSV — date range required' })
  async exportBookings(
    @Req()             req: FastifyRequest & { user: Principal },
    @Res()             res: FastifyReply,
    @Query('from')         fromStr?: string,
    @Query('to')           toStr?: string,
    @Query('doctorId')     doctorId?: string,
    @Query('departmentId') departmentId?: string,
  ): Promise<void> {
    const { from, to } = parseDateRange(fromStr, toStr);
    validateRange(from, to);

    const rows = await this.repo.exportBookings({ organisationId: req.user.organizationId!, from, to, doctorId, departmentId });
    const csv  = toCsv(rows);
    const filename = `bookings_${from.toISOString().slice(0,10)}_${to.toISOString().slice(0,10)}.csv`;

    res
      .type('text/csv')
      .header('Content-Disposition', `attachment; filename="${filename}"`)
      .send(csv);
  }
}
