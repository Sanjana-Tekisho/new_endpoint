import { Controller, Get, Inject, Query, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { StatsRepositoryPort, UtilizationReport } from '../../domain/ports/outbound/stats-repository.port.js';
import { STATS_REPOSITORY_PORT } from '../../domain/ports/outbound/stats-repository.port.js';

@ApiTags('Stats')
@ApiBearerAuth()
@Controller('api/v1/stats')
export class StatsController {
  constructor(
    @Inject(STATS_REPOSITORY_PORT)
    private readonly statsRepo: StatsRepositoryPort,
  ) {}

  @Get('utilization')
  @RequirePermission(Permission.AVAILABILITY_READ.feature, Permission.AVAILABILITY_READ.operation)
  @ApiOperation({ summary: 'Slot utilization statistics — total/booked/attended/no-show, by doctor and by date' })
  @ApiResponse({ status: 200, description: 'Utilization report' })
  async getUtilization(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('from')         fromStr?: string,
    @Query('to')           toStr?: string,
    @Query('doctorId')     doctorId?: string,
    @Query('departmentId') departmentId?: string,
  ): Promise<UtilizationReport> {
    const now   = new Date();
    const from  = fromStr ? new Date(fromStr) : new Date(now.getFullYear(), now.getMonth(), 1);
    const to    = toStr   ? new Date(toStr)   : new Date(now.getFullYear(), now.getMonth() + 1, 0);

    from.setUTCHours(0, 0, 0, 0);
    to.setUTCHours(23, 59, 59, 999);

    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid date — use YYYY-MM-DD' });
    }

    if (from > to) {
      throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'from must be before to' });
    }

    return this.statsRepo.getUtilization({
      organisationId: req.user.organizationId!,
      from,
      to,
      doctorId,
      departmentId,
    });
  }
}
