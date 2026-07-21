import { Controller, Get, Inject, Param, Query, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import { NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { DoctorRepositoryPort } from '../../domain/ports/outbound/doctor-repository.port.js';
import { DOCTOR_REPOSITORY_PORT } from '../../domain/ports/outbound/doctor-repository.port.js';
import { ListDoctorsRequestSchema } from './dto/list-doctors.request.js';
import type { DoctorResponse } from './dto/doctor.response.js';

@ApiTags('Clinical')
@ApiBearerAuth()
@Controller('api/v1/doctors')
export class DoctorController {
  constructor(
    @Inject(DOCTOR_REPOSITORY_PORT)
    private readonly doctorRepo: DoctorRepositoryPort,
  ) {}

  @Get()
  @RequirePermission(Permission.DOCTORS_READ.feature, Permission.DOCTORS_READ.operation)
  @ApiOperation({ summary: 'List doctors for an organisation' })
  @ApiResponse({ status: 200, description: 'List of doctors' })
  async list(
    @Req() req: FastifyRequest & { user: Principal },
    @Query() rawQuery: unknown,
  ): Promise<DoctorResponse[]> {
    const parsed = ListDoctorsRequestSchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid query params',
        details: parsed.error.flatten(),
      });
    }

    const organisationId = parsed.data.organisationId ?? req.user.organizationId;
    if (!organisationId) {
      throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'organisationId is required' });
    }

    const doctors = await this.doctorRepo.list({ organisationId, departmentId: parsed.data.departmentId });
    return doctors as unknown as DoctorResponse[];
  }

  @Get(':id')
  @RequirePermission(Permission.DOCTORS_READ.feature, Permission.DOCTORS_READ.operation)
  @ApiOperation({ summary: 'Get a doctor by ID' })
  @ApiResponse({ status: 200, description: 'Doctor detail' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async getById(@Param('id') id: string): Promise<DoctorResponse> {
    const doctor = await this.doctorRepo.findById(id);
    if (!doctor) throw mapDomainErrorToHttpException(new NotFoundError('Doctor', id));
    return doctor as unknown as DoctorResponse;
  }
}
