import { Controller, Get, Inject, Query, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { ReportsRepositoryPort } from '../../domain/ports/outbound/reports-repository.port.js';
import { REPORTS_REPOSITORY_PORT } from '../../domain/ports/outbound/reports-repository.port.js';

@ApiTags('Audit')
@ApiBearerAuth()
@Controller('api/v1/audit')
export class AuditLogController {
  constructor(
    @Inject(REPORTS_REPOSITORY_PORT)
    private readonly repo: ReportsRepositoryPort,
  ) {}

  @Get()
  @RequirePermission(Permission.AVAILABILITY_READ.feature, Permission.AVAILABILITY_READ.operation)
  @ApiOperation({ summary: 'Query audit log — filter by table, date range, actor; paginated' })
  async queryAudit(
    @Req()              req: FastifyRequest & { user: Principal },
    @Query('table')     tableName?: string,
    @Query('from')      fromStr?: string,
    @Query('to')        toStr?: string,
    @Query('createdBy') createdBy?: string,
    @Query('limit')     limitStr?: string,
    @Query('offset')    offsetStr?: string,
  ) {
    const limit  = Math.min(Math.max(1, parseInt(limitStr  ?? '50',  10) || 50),  200);
    const offset = Math.max(0,               parseInt(offsetStr ?? '0',   10) || 0);

    const from = fromStr ? new Date(fromStr) : undefined;
    const to   = toStr   ? new Date(toStr)   : undefined;

    if (from && isNaN(from.getTime())) {
      throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid from date' });
    }
    if (to && isNaN(to.getTime())) {
      throw mapDomainErrorToHttpException({ code: 'VALIDATION_ERROR', message: 'Invalid to date' });
    }
    if (from) from.setUTCHours(0,  0,  0,   0);
    if (to)   to.setUTCHours(23, 59, 59, 999);

    const { data, total } = await this.repo.queryAudit({
      organisationId: req.user.organizationId!,
      tableName,
      from,
      to,
      createdBy,
      limit,
      offset,
    });

    return {
      data,
      pagination: { total, limit, offset, hasMore: offset + data.length < total },
    };
  }
}
