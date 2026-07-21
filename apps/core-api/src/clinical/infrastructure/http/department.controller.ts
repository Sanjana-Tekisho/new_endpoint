import { Controller, Get, Inject, Param, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import type { DepartmentRepositoryPort } from '../../domain/ports/outbound/department-repository.port.js';
import { DEPARTMENT_REPOSITORY_PORT } from '../../domain/ports/outbound/department-repository.port.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import { NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { DepartmentResponse } from './dto/department.response.js';

@ApiTags('Clinical')
@ApiBearerAuth()
@Controller('api/v1/departments')
export class DepartmentController {
  constructor(
    @Inject(DEPARTMENT_REPOSITORY_PORT)
    private readonly departmentRepo: DepartmentRepositoryPort,
  ) {}

  @Get()
  @RequirePermission(Permission.DEPARTMENTS_READ.feature, Permission.DEPARTMENTS_READ.operation)
  @ApiOperation({ summary: 'List all active departments' })
  @ApiResponse({ status: 200, description: 'List of departments' })
  async list(@Req() _req: FastifyRequest & { user: Principal }): Promise<DepartmentResponse[]> {
    const result = await this.departmentRepo.list();
    return result as unknown as DepartmentResponse[];
  }

  @Get(':id')
  @RequirePermission(Permission.DEPARTMENTS_READ.feature, Permission.DEPARTMENTS_READ.operation)
  @ApiOperation({ summary: 'Get a department by ID' })
  @ApiResponse({ status: 200, description: 'Department detail' })
  @ApiResponse({ status: 404, description: 'Department not found' })
  async getById(@Param('id') id: string): Promise<DepartmentResponse> {
    const dept = await this.departmentRepo.findById(id);
    if (!dept) throw mapDomainErrorToHttpException(new NotFoundError('Department', id));
    return dept as unknown as DepartmentResponse;
  }
}
