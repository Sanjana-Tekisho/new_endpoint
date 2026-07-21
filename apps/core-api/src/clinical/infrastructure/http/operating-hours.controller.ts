import {
  Controller, Get, Put, Post, Delete,
  Param, Body, Query, Req, HttpCode, HttpStatus, Inject,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import { NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { OperatingHoursRepositoryPort } from '../../domain/ports/outbound/operating-hours-repository.port.js';
import { OPERATING_HOURS_REPOSITORY_PORT } from '../../domain/ports/outbound/operating-hours-repository.port.js';
import {
  UpsertOperatingHoursBulkRequestSchema,
  CreateClosureRequestSchema,
  ListClosuresRequestSchema,
  CreateBreakHoursRequestSchema,
  UpdateBreakHoursRequestSchema,
  ListBreakHoursRequestSchema,
} from './dto/operating-hours.request.js';
import type {
  OperatingHoursResponse,
  LocationClosureResponse,
  LocationBreakHoursResponse,
} from './dto/operating-hours.response.js';

@ApiTags('Operating Hours')
@ApiBearerAuth()
@Controller('api/v1/locations/:locationId')
export class OperatingHoursController {
  constructor(
    @Inject(OPERATING_HOURS_REPOSITORY_PORT)
    private readonly repo: OperatingHoursRepositoryPort,
  ) {}

  // ── Operating hours ────────────────────────────────────────────────────────

  @Get('operating-hours')
  @RequirePermission(Permission.LOCATIONS_READ.feature, Permission.LOCATIONS_READ.operation)
  @ApiOperation({ summary: 'Get weekly operating hours for a location' })
  @ApiResponse({ status: 200, description: 'Operating hours' })
  async listOperatingHours(
    @Param('locationId') locationId: string,
  ): Promise<OperatingHoursResponse[]> {
    const rows = await this.repo.listByLocation(locationId);
    return rows as unknown as OperatingHoursResponse[];
  }

  @Put('operating-hours')
  @RequirePermission(Permission.LOCATIONS_WRITE.feature, Permission.LOCATIONS_WRITE.operation)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Upsert the weekly operating schedule for a location' })
  @ApiResponse({ status: 200, description: 'Updated schedule' })
  async upsertSchedule(
    @Param('locationId') locationId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<OperatingHoursResponse[]> {
    const parsed = UpsertOperatingHoursBulkRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid operating hours payload',
        details: parsed.error.flatten(),
      });
    }

    const results = await Promise.all(
      parsed.data.schedule.map(day =>
        this.repo.upsertDay({
          organisationId:    locationId,
          dayOfWeek:         day.dayOfWeek,
          opensAt:           day.opensAt,
          closesAt:          day.closesAt,
          requestedByUserId: req.user.userId,
        }),
      ),
    );
    return results as unknown as OperatingHoursResponse[];
  }

  // ── Closures ───────────────────────────────────────────────────────────────

  @Get('closures')
  @RequirePermission(Permission.LOCATIONS_READ.feature, Permission.LOCATIONS_READ.operation)
  @ApiOperation({ summary: 'List closures for a location (holidays, emergency, scheduled)' })
  @ApiResponse({ status: 200, description: 'Closure list' })
  async listClosures(
    @Param('locationId') locationId: string,
    @Query() query: unknown,
  ): Promise<LocationClosureResponse[]> {
    const parsed = ListClosuresRequestSchema.safeParse(query);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid query parameters',
        details: parsed.error.flatten(),
      });
    }
    const from = parsed.data.from ? new Date(parsed.data.from) : undefined;
    const to   = parsed.data.to   ? new Date(parsed.data.to)   : undefined;

    const rows = await this.repo.listClosures(locationId, from, to);
    return rows as unknown as LocationClosureResponse[];
  }

  @Post('closures')
  @RequirePermission(Permission.LOCATIONS_WRITE.feature, Permission.LOCATIONS_WRITE.operation)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a closure date to a location' })
  @ApiResponse({ status: 201, description: 'Closure created' })
  async createClosure(
    @Param('locationId') locationId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<LocationClosureResponse> {
    const parsed = CreateClosureRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid closure payload',
        details: parsed.error.flatten(),
      });
    }

    const closure = await this.repo.createClosure({
      organisationId:    locationId,
      date:              new Date(parsed.data.date),
      reason:            parsed.data.reason,
      closureType:       parsed.data.closureType,
      requestedByUserId: req.user.userId,
    });
    return closure as unknown as LocationClosureResponse;
  }

  @Delete('closures/:closureId')
  @RequirePermission(Permission.LOCATIONS_WRITE.feature, Permission.LOCATIONS_WRITE.operation)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a closure from a location' })
  @ApiResponse({ status: 204, description: 'Closure removed' })
  async deleteClosure(
    @Param('locationId') locationId: string,
    @Param('closureId')  closureId: string,
  ): Promise<void> {
    const exists = await this.repo.listClosures(locationId);
    if (!exists.find(c => c.id === closureId)) {
      throw mapDomainErrorToHttpException(new NotFoundError('Closure', closureId));
    }
    await this.repo.deleteClosure(closureId, locationId);
  }

  // ── Break hours ────────────────────────────────────────────────────────────

  @Get('break-hours')
  @RequirePermission(Permission.LOCATIONS_READ.feature, Permission.LOCATIONS_READ.operation)
  @ApiOperation({ summary: 'List break windows for a location (optionally filtered by day)' })
  @ApiResponse({ status: 200, description: 'Break hours list' })
  async listBreakHours(
    @Param('locationId') locationId: string,
    @Query() query: unknown,
  ): Promise<LocationBreakHoursResponse[]> {
    const parsed = ListBreakHoursRequestSchema.safeParse(query);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid query parameters',
        details: parsed.error.flatten(),
      });
    }
    const rows = await this.repo.listBreakHours(locationId, parsed.data.dayOfWeek);
    return rows as unknown as LocationBreakHoursResponse[];
  }

  @Post('break-hours')
  @RequirePermission(Permission.LOCATIONS_WRITE.feature, Permission.LOCATIONS_WRITE.operation)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a break window to a location schedule (Admin)' })
  @ApiResponse({ status: 201, description: 'Break window created' })
  async createBreakHours(
    @Param('locationId') locationId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<LocationBreakHoursResponse> {
    const parsed = CreateBreakHoursRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid break hours payload',
        details: parsed.error.flatten(),
      });
    }
    const row = await this.repo.createBreakHours({
      organisationId:    locationId,
      dayOfWeek:         parsed.data.dayOfWeek,
      startsAt:          parsed.data.startsAt,
      endsAt:            parsed.data.endsAt,
      label:             parsed.data.label,
      requestedByUserId: req.user.userId,
    });
    return row as unknown as LocationBreakHoursResponse;
  }

  @Put('break-hours/:breakId')
  @RequirePermission(Permission.LOCATIONS_WRITE.feature, Permission.LOCATIONS_WRITE.operation)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a break window (Admin)' })
  @ApiResponse({ status: 200, description: 'Updated break window' })
  @ApiResponse({ status: 404, description: 'Break window not found' })
  async updateBreakHours(
    @Param('locationId') locationId: string,
    @Param('breakId')    breakId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<LocationBreakHoursResponse> {
    const parsed = UpdateBreakHoursRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid break hours payload',
        details: parsed.error.flatten(),
      });
    }
    const row = await this.repo.updateBreakHours(breakId, locationId, {
      ...parsed.data,
      requestedByUserId: req.user.userId,
    });
    if (!row) throw mapDomainErrorToHttpException(new NotFoundError('BreakHours', breakId));
    return row as unknown as LocationBreakHoursResponse;
  }

  @Delete('break-hours/:breakId')
  @RequirePermission(Permission.LOCATIONS_WRITE.feature, Permission.LOCATIONS_WRITE.operation)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a break window from a location schedule (soft delete, Admin)' })
  @ApiResponse({ status: 204, description: 'Break window removed' })
  async deleteBreakHours(
    @Param('locationId') locationId: string,
    @Param('breakId')    breakId: string,
  ): Promise<void> {
    await this.repo.deleteBreakHours(breakId, locationId);
  }
}
