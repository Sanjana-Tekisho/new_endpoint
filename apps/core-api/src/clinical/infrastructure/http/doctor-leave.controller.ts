import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, Query, Req, HttpCode, HttpStatus, Inject,
  BadRequestException, NotFoundException,
} from '@nestjs/common';
import { z } from 'zod';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import type { AvailabilityRepositoryPort } from '../../../scheduling/domain/ports/outbound/availability-repository.port.js';
import { AVAILABILITY_REPOSITORY_PORT } from '../../../scheduling/domain/ports/outbound/availability-repository.port.js';

const LEAVE_TYPES = ['sick_leave', 'annual_leave', 'emergency', 'conference', 'other'] as const;
const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;

const CreateLeaveSchema = z.object({
  doctorDepartmentId: z.string().uuid(),
  startDate:          z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate:            z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  leaveType:          z.enum(LEAVE_TYPES),
  reason:             z.string().max(500).optional(),
}).refine(d => d.startDate <= d.endDate, { message: 'startDate must be <= endDate' });

const UpdateLeaveStatusSchema = z.object({
  leaveStatus:      z.enum(LEAVE_STATUSES),
  approvedByUserId: z.string().uuid().optional(),
});

const ListLeaveSchema = z.object({
  leaveStatus: z.enum(LEAVE_STATUSES).optional(),
  from:        z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to:          z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

@Controller('api/v1/doctors/:doctorId/leave')
export class DoctorLeaveController {
  constructor(
    @Inject(AVAILABILITY_REPOSITORY_PORT)
    private readonly availabilityRepo: AvailabilityRepositoryPort,
  ) {}

  @Get()
  @RequirePermission(Permission.LEAVE_READ.feature, Permission.LEAVE_READ.operation)
  async list(
    @Param('doctorId') doctorId: string,
    @Req() req: FastifyRequest & { user: Principal },
    @Query() query: unknown,
  ) {
    const parsed = ListLeaveSchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    return this.availabilityRepo.listLeave({
      organisationId: req.user.organizationId!,
      doctorUserId:   doctorId,
      leaveStatus:    parsed.data.leaveStatus,
      from:           parsed.data.from ? new Date(parsed.data.from) : undefined,
      to:             parsed.data.to   ? new Date(parsed.data.to)   : undefined,
    });
  }

  @Post()
  @RequirePermission(Permission.LEAVE_WRITE.feature, Permission.LEAVE_WRITE.operation)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Param('doctorId') doctorId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest & { user: Principal },
  ) {
    const parsed = CreateLeaveSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    return this.availabilityRepo.createLeave({
      doctorUserId:       doctorId,
      organisationId:     req.user.organizationId!,
      doctorDepartmentId: parsed.data.doctorDepartmentId,
      startDate:          new Date(parsed.data.startDate),
      endDate:            new Date(parsed.data.endDate),
      leaveType:          parsed.data.leaveType,
      reason:             parsed.data.reason,
      requestedByUserId:  req.user.userId,
    });
  }

  @Patch(':leaveGroupId')
  @RequirePermission(Permission.LEAVE_WRITE.feature, Permission.LEAVE_WRITE.operation)
  async updateStatus(
    @Param('doctorId') doctorId: string,
    @Param('leaveGroupId') leaveGroupId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest & { user: Principal },
  ) {
    const parsed = UpdateLeaveStatusSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const result = await this.availabilityRepo.updateLeaveStatus(leaveGroupId, req.user.organizationId!, {
      leaveStatus:      parsed.data.leaveStatus,
      approvedByUserId: parsed.data.approvedByUserId,
      updatedByUserId:  req.user.userId,
      doctorUserId:     doctorId,
    });
    if (!result) throw new NotFoundException(`Leave group ${leaveGroupId} not found`);
    return result;
  }

  @Delete(':leaveGroupId')
  @RequirePermission(Permission.LEAVE_WRITE.feature, Permission.LEAVE_WRITE.operation)
  @HttpCode(HttpStatus.OK)
  async cancel(
    @Param('doctorId') doctorId: string,
    @Param('leaveGroupId') leaveGroupId: string,
    @Req() req: FastifyRequest & { user: Principal },
  ) {
    const result = await this.availabilityRepo.cancelLeave(leaveGroupId, req.user.organizationId!, req.user.userId, doctorId);
    if (!result) throw new NotFoundException(`Leave group ${leaveGroupId} not found`);
    return result;
  }
}
