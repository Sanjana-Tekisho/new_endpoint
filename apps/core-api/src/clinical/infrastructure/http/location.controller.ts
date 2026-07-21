import { Controller, Get, Inject, Param, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import type { LocationRepositoryPort } from '../../domain/ports/outbound/location-repository.port.js';
import { LOCATION_REPOSITORY_PORT } from '../../domain/ports/outbound/location-repository.port.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import { NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { LocationResponse } from './dto/location.response.js';

@ApiTags('Clinical')
@ApiBearerAuth()
@Controller('api/v1/locations')
export class LocationController {
  constructor(
    @Inject(LOCATION_REPOSITORY_PORT)
    private readonly locationRepo: LocationRepositoryPort,
  ) {}

  @Get()
  @RequirePermission(Permission.LOCATIONS_READ.feature, Permission.LOCATIONS_READ.operation)
  @ApiOperation({ summary: 'List all active locations (organisations)' })
  @ApiResponse({ status: 200, description: 'List of locations' })
  async list(@Req() _req: FastifyRequest & { user: Principal }): Promise<LocationResponse[]> {
    const result = await this.locationRepo.list();
    return result as unknown as LocationResponse[];
  }

  @Get(':id')
  @RequirePermission(Permission.LOCATIONS_READ.feature, Permission.LOCATIONS_READ.operation)
  @ApiOperation({ summary: 'Get a location by ID' })
  @ApiResponse({ status: 200, description: 'Location detail' })
  @ApiResponse({ status: 404, description: 'Location not found' })
  async getById(@Param('id') id: string): Promise<LocationResponse> {
    const location = await this.locationRepo.findById(id);
    if (!location) throw mapDomainErrorToHttpException(new NotFoundError('Location', id));
    return location as unknown as LocationResponse;
  }
}
