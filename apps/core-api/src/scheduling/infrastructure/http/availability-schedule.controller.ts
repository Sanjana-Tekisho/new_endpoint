import { Controller, Get, Post, Patch, Delete, Body, Param, Req, HttpCode, HttpStatus, Inject } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequireRoles } from '../../../auth/infrastructure/rbac.guard.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import { NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { AvailabilityRepositoryPort } from '../../domain/ports/outbound/availability-repository.port.js';
import { AVAILABILITY_REPOSITORY_PORT } from '../../domain/ports/outbound/availability-repository.port.js';
import { CreateScheduleRequestSchema, UpdateScheduleRequestSchema, RuleSchema, CreateOverrideRequestSchema } from './dto/schedule.request.js';
import type { ScheduleResponse, RuleResponse, OverrideResponse } from './dto/schedule.response.js';

@ApiTags('Availability')
@ApiBearerAuth()
@RequireRoles('ADMIN', 'MAINTAINER')
@Controller('api/v1/availability')
export class AvailabilityScheduleController {
  constructor(
    @Inject(AVAILABILITY_REPOSITORY_PORT)
    private readonly repo: AvailabilityRepositoryPort,
  ) {}

  @Get('schedules')
  @ApiOperation({ summary: 'List availability schedules (Maintainer+)' })
  async listSchedules(@Req() req: FastifyRequest & { user: Principal }): Promise<ScheduleResponse[]> {
    const result = await this.repo.listSchedules(req.user.organizationId!, req.user.userId);
    return result as unknown as ScheduleResponse[];
  }

  @Post('schedules')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create availability schedule (Maintainer+)' })
  async createSchedule(@Req() req: FastifyRequest & { user: Principal }, @Body() body: unknown): Promise<ScheduleResponse> {
    const parsed = CreateScheduleRequestSchema.safeParse(body);
    if (!parsed.success) throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid payload', details: parsed.error.flatten() });
    const result = await this.repo.createSchedule({ ...parsed.data, ownerUserId: req.user.userId, organizationId: req.user.organizationId! });
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
    return result.value as unknown as ScheduleResponse;
  }

  @Get('schedules/:id')
  @ApiOperation({ summary: 'Get schedule (Maintainer+)' })
  async getSchedule(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<ScheduleResponse> {
    const s = await this.repo.findSchedule(id, req.user.organizationId!);
    if (!s) throw mapDomainErrorToHttpException(new NotFoundError('Schedule', id));
    return s as unknown as ScheduleResponse;
  }

  @Patch('schedules/:id')
  @ApiOperation({ summary: 'Update availability schedule (Maintainer+)' })
  async updateSchedule(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string, @Body() body: unknown): Promise<ScheduleResponse> {
    const parsed = UpdateScheduleRequestSchema.safeParse(body);
    if (!parsed.success) throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid payload' });
    const result = await this.repo.updateSchedule(id, req.user.organizationId!, parsed.data);
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
    return result.value as unknown as ScheduleResponse;
  }

  @Delete('schedules/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete availability schedule (Maintainer+)' })
  async deleteSchedule(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<void> {
    const result = await this.repo.deleteSchedule(id, req.user.organizationId!);
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
  }

  @Get('schedules/:id/rules')
  @ApiOperation({ summary: 'List rules for a schedule (Maintainer+)' })
  async listRules(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<RuleResponse[]> {
    const rules = await this.repo.listRules(id, req.user.organizationId!);
    if (rules === null) throw mapDomainErrorToHttpException(new NotFoundError('Schedule', id));
    return rules as unknown as RuleResponse[];
  }

  @Post('schedules/:id/rules')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a rule to a schedule (Maintainer+)' })
  async addRule(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string, @Body() body: unknown): Promise<RuleResponse> {
    const parsed = RuleSchema.safeParse(body);
    if (!parsed.success) throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid rule', details: parsed.error.flatten() });
    const result = await this.repo.addRule(id, req.user.organizationId!, parsed.data);
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
    return result.value as unknown as RuleResponse;
  }

  @Delete('schedules/:id/rules/:ruleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a rule from a schedule (Maintainer+)' })
  async removeRule(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string, @Param('ruleId') ruleId: string): Promise<void> {
    const result = await this.repo.removeRule(id, req.user.organizationId!, ruleId);
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
  }

  @Get('overrides')
  @ApiOperation({ summary: 'List availability overrides (Maintainer+)' })
  async listOverrides(@Req() req: FastifyRequest & { user: Principal }): Promise<OverrideResponse[]> {
    const result = await this.repo.listOverrides(req.user.organizationId!, req.user.userId);
    return result as unknown as OverrideResponse[];
  }

  @Post('overrides')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create availability override (Maintainer+)' })
  async createOverride(@Req() req: FastifyRequest & { user: Principal }, @Body() body: unknown): Promise<OverrideResponse> {
    const parsed = CreateOverrideRequestSchema.safeParse(body);
    if (!parsed.success) throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid payload', details: parsed.error.flatten() });
    const result = await this.repo.createOverride({
      ...parsed.data,
      date:           new Date(parsed.data.date),
      ownerUserId:    req.user.userId,
      organizationId: req.user.organizationId!,
    });
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
    return result.value as unknown as OverrideResponse;
  }

  @Delete('overrides/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete availability override (Maintainer+)' })
  async deleteOverride(@Req() req: FastifyRequest & { user: Principal }, @Param('id') id: string): Promise<void> {
    const result = await this.repo.deleteOverride(id, req.user.organizationId!);
    if (!result.ok) throw mapDomainErrorToHttpException(result.error);
  }
}
