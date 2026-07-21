import { Controller, Post, Body, Inject, Req, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { DoctorRepositoryPort } from '../../domain/ports/outbound/doctor-repository.port.js';
import { DOCTOR_REPOSITORY_PORT } from '../../domain/ports/outbound/doctor-repository.port.js';
import type { DepartmentRepositoryPort } from '../../domain/ports/outbound/department-repository.port.js';
import { DEPARTMENT_REPOSITORY_PORT } from '../../domain/ports/outbound/department-repository.port.js';
import { SearchRequestSchema } from './dto/search.request.js';
import type { SearchResponse } from './dto/search.response.js';

@ApiTags('Clinical')
@ApiBearerAuth()
@Controller('api/v1/search')
export class SearchController {
  constructor(
    @Inject(DOCTOR_REPOSITORY_PORT)
    private readonly doctorRepo: DoctorRepositoryPort,
    @Inject(DEPARTMENT_REPOSITORY_PORT)
    private readonly departmentRepo: DepartmentRepositoryPort,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @RequirePermission(Permission.SEARCH_READ.feature, Permission.SEARCH_READ.operation)
  @ApiOperation({ summary: 'Search doctors and/or departments' })
  @ApiResponse({ status: 200, description: 'Search results' })
  async search(
    @Req() req: FastifyRequest & { user: Principal },
    @Body() body: unknown,
  ): Promise<SearchResponse> {
    const parsed = SearchRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid search payload',
        details: parsed.error.flatten(),
      });
    }

    const { type, query, filters } = parsed.data;
    const organisationId   = filters?.locationId ?? req.user.organizationId ?? '';
    const normalizedQuery  = query.toLowerCase();
    const result: SearchResponse = {};

    if (type === 'doctor' || type === 'all') {
      const doctors = await this.doctorRepo.list({ organisationId });
      result.doctors = (normalizedQuery
        ? doctors.filter((d) => d.fullName.toLowerCase().includes(normalizedQuery))
        : doctors) as unknown as SearchResponse['doctors'];
    }

    if (type === 'department' || type === 'all') {
      const departments = await this.departmentRepo.list();
      result.departments = (normalizedQuery
        ? departments.filter((d) => d.name.toLowerCase().includes(normalizedQuery))
        : departments) as unknown as SearchResponse['departments'];
    }

    return result;
  }
}
