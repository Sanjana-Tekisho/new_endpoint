import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, Req, HttpCode, HttpStatus, Inject,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import { NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { ConsultationServiceRepositoryPort } from '../../domain/ports/outbound/consultation-service-repository.port.js';
import { CONSULTATION_SERVICE_REPOSITORY_PORT } from '../../domain/ports/outbound/consultation-service-repository.port.js';
import {
  CreateConsultationServiceRequestSchema,
  UpdateConsultationServiceRequestSchema,
  AssignDoctorRequestSchema,
} from './dto/consultation-service.request.js';
import type { ConsultationServiceResponse } from './dto/consultation-service.response.js';
import type { DoctorServiceMapping } from '../../domain/ports/outbound/consultation-service-repository.port.js';

@ApiTags('Consultation Services')
@ApiBearerAuth()
@Controller('api/v1/consultation-services')
export class ConsultationServiceController {
  constructor(
    @Inject(CONSULTATION_SERVICE_REPOSITORY_PORT)
    private readonly repo: ConsultationServiceRepositoryPort,
  ) {}

  @Get()
  @RequirePermission(Permission.CONSULTATION_SERVICES_READ.feature, Permission.CONSULTATION_SERVICES_READ.operation)
  @ApiOperation({ summary: 'List all active consultation services for the organisation' })
  @ApiResponse({ status: 200, description: 'Consultation service list' })
  async list(@Req() req: FastifyRequest & { user: Principal }): Promise<ConsultationServiceResponse[]> {
    const rows = await this.repo.listByOrg(req.user.organizationId!);
    return rows as unknown as ConsultationServiceResponse[];
  }

  @Get(':id')
  @RequirePermission(Permission.CONSULTATION_SERVICES_READ.feature, Permission.CONSULTATION_SERVICES_READ.operation)
  @ApiOperation({ summary: 'Get a consultation service by ID' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async getById(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
  ): Promise<ConsultationServiceResponse> {
    const row = await this.repo.findById(id, req.user.organizationId!);
    if (!row) throw mapDomainErrorToHttpException(new NotFoundError('ConsultationService', id));
    return row as unknown as ConsultationServiceResponse;
  }

  @Post()
  @RequirePermission(Permission.CONSULTATION_SERVICES_WRITE.feature, Permission.CONSULTATION_SERVICES_WRITE.operation)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a consultation service (Admin)' })
  @ApiResponse({ status: 201, description: 'Created' })
  async create(
    @Req() req: FastifyRequest & { user: Principal },
    @Body() body: unknown,
  ): Promise<ConsultationServiceResponse> {
    const parsed = CreateConsultationServiceRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid payload',
        details: parsed.error.flatten(),
      });
    }
    const row = await this.repo.create({
      organisationId:    req.user.organizationId!,
      departmentId:      parsed.data.departmentId,
      name:              parsed.data.name,
      description:       parsed.data.description,
      durationMinutes:   parsed.data.durationMinutes,
      appointmentType:   parsed.data.appointmentType,
      requestedByUserId: req.user.userId,
    });
    return row as unknown as ConsultationServiceResponse;
  }

  @Patch(':id')
  @RequirePermission(Permission.CONSULTATION_SERVICES_WRITE.feature, Permission.CONSULTATION_SERVICES_WRITE.operation)
  @ApiOperation({ summary: 'Update a consultation service (Admin)' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async update(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<ConsultationServiceResponse> {
    const parsed = UpdateConsultationServiceRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid payload',
        details: parsed.error.flatten(),
      });
    }
    const row = await this.repo.update(id, req.user.organizationId!, {
      ...parsed.data,
      requestedByUserId: req.user.userId,
    });
    if (!row) throw mapDomainErrorToHttpException(new NotFoundError('ConsultationService', id));
    return row as unknown as ConsultationServiceResponse;
  }

  @Delete(':id')
  @RequirePermission(Permission.CONSULTATION_SERVICES_WRITE.feature, Permission.CONSULTATION_SERVICES_WRITE.operation)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deactivate a consultation service (soft delete, Admin)' })
  async deactivate(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
  ): Promise<void> {
    const existing = await this.repo.findById(id, req.user.organizationId!);
    if (!existing) throw mapDomainErrorToHttpException(new NotFoundError('ConsultationService', id));
    await this.repo.deactivate(id, req.user.organizationId!, req.user.userId);
  }

  // ── Doctor–service mappings ─────────────────────────────────────────────────

  @Get(':id/doctors')
  @RequirePermission(Permission.CONSULTATION_SERVICES_READ.feature, Permission.CONSULTATION_SERVICES_READ.operation)
  @ApiOperation({ summary: 'List doctors assigned to a consultation service' })
  @ApiResponse({ status: 200, description: 'Doctor mapping list' })
  @ApiResponse({ status: 404, description: 'Consultation service not found' })
  async listDoctors(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
  ): Promise<DoctorServiceMapping[]> {
    const service = await this.repo.findById(id, req.user.organizationId!);
    if (!service) throw mapDomainErrorToHttpException(new NotFoundError('ConsultationService', id));
    return this.repo.listDoctorMappings(id, req.user.organizationId!);
  }

  @Post(':id/doctors')
  @RequirePermission(Permission.CONSULTATION_SERVICES_WRITE.feature, Permission.CONSULTATION_SERVICES_WRITE.operation)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Assign a doctor to a consultation service (Admin)' })
  @ApiResponse({ status: 201, description: 'Mapping created' })
  @ApiResponse({ status: 404, description: 'Consultation service not found' })
  async assignDoctor(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<DoctorServiceMapping> {
    const service = await this.repo.findById(id, req.user.organizationId!);
    if (!service) throw mapDomainErrorToHttpException(new NotFoundError('ConsultationService', id));

    const parsed = AssignDoctorRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid payload',
        details: parsed.error.flatten(),
      });
    }
    return this.repo.assignDoctor({
      consultationServiceId: id,
      doctorId:              parsed.data.doctorId,
      organisationId:        req.user.organizationId!,
      requestedByUserId:     req.user.userId,
    });
  }

  @Delete(':id/doctors/:doctorId')
  @RequirePermission(Permission.CONSULTATION_SERVICES_WRITE.feature, Permission.CONSULTATION_SERVICES_WRITE.operation)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a doctor from a consultation service (Admin)' })
  @ApiResponse({ status: 204, description: 'Removed' })
  @ApiResponse({ status: 404, description: 'Consultation service not found' })
  async removeDoctor(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
    @Param('doctorId') doctorId: string,
  ): Promise<void> {
    const service = await this.repo.findById(id, req.user.organizationId!);
    if (!service) throw mapDomainErrorToHttpException(new NotFoundError('ConsultationService', id));
    await this.repo.removeDoctor(id, doctorId, req.user.organizationId!);
  }
}
