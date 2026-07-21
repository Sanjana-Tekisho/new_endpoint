import { Controller, Post, Body, Inject, Req, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { EnquiryRepositoryPort } from '../../domain/ports/outbound/enquiry-repository.port.js';
import { ENQUIRY_REPOSITORY_PORT } from '../../domain/ports/outbound/enquiry-repository.port.js';
import { CreateEnquiryRequestSchema } from './dto/create-enquiry.request.js';
import type { EnquiryResponse } from './dto/enquiry.response.js';

@ApiTags('Clinical')
@ApiBearerAuth()
@Controller('api/v1/enquiries')
export class EnquiryController {
  constructor(
    @Inject(ENQUIRY_REPOSITORY_PORT)
    private readonly enquiryRepo: EnquiryRepositoryPort,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(Permission.ENQUIRIES_WRITE.feature, Permission.ENQUIRIES_WRITE.operation)
  @ApiOperation({ summary: 'Create an enquiry' })
  @ApiResponse({ status: 201, description: 'Enquiry created' })
  async create(
    @Req() req: FastifyRequest & { user: Principal },
    @Body() body: unknown,
  ): Promise<EnquiryResponse> {
    const parsed = CreateEnquiryRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid enquiry payload',
        details: parsed.error.flatten(),
      });
    }

    const enquiry = await this.enquiryRepo.create({
      patientId: parsed.data.patientId,
      source:    parsed.data.source,
      concern:   parsed.data.concern,
      remarks:   parsed.data.remarks,
      createdBy: req.user.userId,
    });

    return enquiry as unknown as EnquiryResponse;
  }
}
