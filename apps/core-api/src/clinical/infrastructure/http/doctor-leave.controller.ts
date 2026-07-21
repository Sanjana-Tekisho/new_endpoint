import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, Query, Req, HttpCode, HttpStatus, Inject,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import { NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { DoctorLeaveRepositoryPort } from '../../domain/ports/outbound/doctor-leave-repository.port.js';
import { DOCTOR_LEAVE_REPOSITORY_PORT } from '../../domain/ports/outbound/doctor-leave-repository.port.js';
import {
  CreateLeaveRequestSchema,
  UpdateLeaveRequestSchema,
  ListLeaveRequestSchema,
} from './dto/doctor-leave.request.js';
import type { DoctorLeaveResponse } from './dto/doctor-leave.response.js';

@ApiTags('Doctor Leave')
@ApiBearerAuth()
@Controller('api/v1/doctors/:doctorId/leave')
export class DoctorLeaveController {
  constructor(
    @Inject(DOCTOR_LEAVE_REPOSITORY_PORT)
    private readonly repo: DoctorLeaveRepositoryPort,
  ) {}

  @Get()
  @RequirePermission(Permission.LEAVE_READ.feature, Permission.LEAVE_READ.operation)
  @ApiOperation({ summary: 'List leave/unavailability records for a doctor' })
  @ApiResponse({ status: 200, description: 'Leave list' })
  async list(
    @Param('doctorId') doctorId: string,
    @Req() req: FastifyRequest & { user: Principal },
    @Query() query: unknown,
  ): Promise<DoctorLeaveResponse[]> {
    const parsed = ListLeaveRequestSchema.safeParse(query);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid query parameters',
        details: parsed.error.flatten(),
      });
    }
    const rows = await this.repo.list({
      doctorId,
      organisationId: req.user.organizationId!,
      status: parsed.data.status,
      from:   parsed.data.from ? new Date(parsed.data.from) : undefined,
      to:     parsed.data.to   ? new Date(parsed.data.to)   : undefined,
    });
    return rows as unknown as DoctorLeaveResponse[];
  }

  @Get(':leaveId')
  @RequirePermission(Permission.LEAVE_READ.feature, Permission.LEAVE_READ.operation)
  @ApiOperation({ summary: 'Get a single leave record' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async getById(
    @Param('doctorId') _doctorId: string,
    @Param('leaveId')   leaveId: string,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<DoctorLeaveResponse> {
    const row = await this.repo.findById(leaveId, req.user.organizationId!);
    if (!row) throw mapDomainErrorToHttpException(new NotFoundError('DoctorLeave', leaveId));
    return row as unknown as DoctorLeaveResponse;
  }

  @Post()
  @RequirePermission(Permission.LEAVE_WRITE.feature, Permission.LEAVE_WRITE.operation)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a leave / unavailability request for a doctor (Admin)' })
  @ApiResponse({ status: 201, description: 'Leave created with status pending' })
  async create(
    @Param('doctorId') doctorId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<DoctorLeaveResponse> {
    const parsed = CreateLeaveRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid leave payload',
        details: parsed.error.flatten(),
      });
    }
    const row = await this.repo.create({
      doctorId,
      organisationId:    req.user.organizationId!,
      startDate:         new Date(parsed.data.startDate),
      endDate:           new Date(parsed.data.endDate),
      leaveType:         parsed.data.leaveType,
      reason:            parsed.data.reason,
      requestedByUserId: req.user.userId,
    });
    return row as unknown as DoctorLeaveResponse;
  }

  @Patch(':leaveId')
  @RequirePermission(Permission.LEAVE_WRITE.feature, Permission.LEAVE_WRITE.operation)
  @ApiOperation({ summary: 'Update or approve/reject a leave record (Admin)' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async update(
    @Param('doctorId') _doctorId: string,
    @Param('leaveId')   leaveId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<DoctorLeaveResponse> {
    const parsed = UpdateLeaveRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid leave payload',
        details: parsed.error.flatten(),
      });
    }
    const row = await this.repo.update(leaveId, req.user.organizationId!, {
      startDate:         parsed.data.startDate ? new Date(parsed.data.startDate) : undefined,
      endDate:           parsed.data.endDate   ? new Date(parsed.data.endDate)   : undefined,
      leaveType:         parsed.data.leaveType,
      reason:            parsed.data.reason,
      status:            parsed.data.status,
      approvedByUserId:  parsed.data.approvedByUserId,
      requestedByUserId: req.user.userId,
    });
    if (!row) throw mapDomainErrorToHttpException(new NotFoundError('DoctorLeave', leaveId));
    return row as unknown as DoctorLeaveResponse;
  }

  @Delete(':leaveId')
  @RequirePermission(Permission.LEAVE_WRITE.feature, Permission.LEAVE_WRITE.operation)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a leave request (soft cancel, Admin)' })
  @ApiResponse({ status: 200, description: 'Cancelled leave record' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async cancel(
    @Param('doctorId') _doctorId: string,
    @Param('leaveId')   leaveId: string,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<DoctorLeaveResponse> {
    const row = await this.repo.cancel(leaveId, req.user.organizationId!, req.user.userId);
    if (!row) throw mapDomainErrorToHttpException(new NotFoundError('DoctorLeave', leaveId));
    return row as unknown as DoctorLeaveResponse;
  }
}
