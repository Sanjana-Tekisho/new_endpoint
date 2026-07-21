import {
  Controller, Get, Post, Patch,
  Param, Body, Req, HttpCode, HttpStatus, Inject,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { PatientConsentRepositoryPort } from '../../domain/ports/outbound/patient-consent-repository.port.js';
import { PATIENT_CONSENT_REPOSITORY_PORT } from '../../domain/ports/outbound/patient-consent-repository.port.js';
import {
  UpsertConsentRequestSchema,
  UpsertPreferenceRequestSchema,
} from './dto/patient-consent.request.js';
import type {
  PatientConsentResponse,
  CommunicationPreferenceResponse,
} from './dto/patient-consent.response.js';
import type { PatientConsent, CommunicationPreference } from '../../domain/model/patient-consent.js';

function toConsentResponse(c: PatientConsent): PatientConsentResponse {
  return {
    id:          c.id,
    patientId:   c.patientId,
    consentType: c.consentType,
    isGranted:   c.isGranted,
    grantedAt:   c.grantedAt   ? c.grantedAt.toISOString()   : null,
    withdrawnAt: c.withdrawnAt ? c.withdrawnAt.toISOString() : null,
  };
}

function toPrefResponse(p: CommunicationPreference): CommunicationPreferenceResponse {
  return {
    id:        p.id,
    patientId: p.patientId,
    channel:   p.channel,
    isEnabled: p.isEnabled,
    updatedAt: p.updatedAt ? p.updatedAt.toISOString() : null,
  };
}

@ApiTags('Patient Consent')
@ApiBearerAuth()
@Controller('api/v1/patients/:patientId')
export class PatientConsentController {
  constructor(
    @Inject(PATIENT_CONSENT_REPOSITORY_PORT)
    private readonly repo: PatientConsentRepositoryPort,
  ) {}

  @Get('consents')
  @RequirePermission(Permission.PATIENTS_READ.feature, Permission.PATIENTS_READ.operation)
  @ApiOperation({ summary: 'List consents for a patient' })
  @ApiResponse({ status: 200, description: 'List of patient consents' })
  async listConsents(
    @Param('patientId') patientId: string,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<PatientConsentResponse[]> {
    const consents = await this.repo.listConsents(patientId, req.user.organizationId!);
    return consents.map(toConsentResponse);
  }

  @Post('consents')
  @RequirePermission(Permission.PATIENTS_WRITE.feature, Permission.PATIENTS_WRITE.operation)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Upsert a consent record for a patient' })
  @ApiResponse({ status: 200, description: 'Upserted consent record' })
  async upsertConsent(
    @Param('patientId') patientId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<PatientConsentResponse> {
    const parsed = UpsertConsentRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid consent payload',
        details: parsed.error.flatten(),
      });
    }
    const consent = await this.repo.upsertConsent({
      patientId,
      organisationId:    req.user.organizationId!,
      consentType:       parsed.data.consentType,
      isGranted:         parsed.data.isGranted,
      requestedByUserId: req.user.userId,
    });
    return toConsentResponse(consent);
  }

  @Get('communication-preferences')
  @RequirePermission(Permission.PATIENTS_READ.feature, Permission.PATIENTS_READ.operation)
  @ApiOperation({ summary: 'List communication preferences for a patient' })
  @ApiResponse({ status: 200, description: 'List of communication preferences' })
  async listPreferences(
    @Param('patientId') patientId: string,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<CommunicationPreferenceResponse[]> {
    const prefs = await this.repo.listPreferences(patientId, req.user.organizationId!);
    return prefs.map(toPrefResponse);
  }

  @Patch('communication-preferences')
  @RequirePermission(Permission.PATIENTS_WRITE.feature, Permission.PATIENTS_WRITE.operation)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Upsert a communication preference for a patient' })
  @ApiResponse({ status: 200, description: 'Upserted communication preference' })
  async upsertPreference(
    @Param('patientId') patientId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<CommunicationPreferenceResponse> {
    const parsed = UpsertPreferenceRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid preference payload',
        details: parsed.error.flatten(),
      });
    }
    const pref = await this.repo.upsertPreference({
      patientId,
      organisationId:    req.user.organizationId!,
      channel:           parsed.data.channel,
      isEnabled:         parsed.data.isEnabled,
      requestedByUserId: req.user.userId,
    });
    return toPrefResponse(pref);
  }
}
