import { Controller, Post, Param, Body, Inject, HttpCode, HttpStatus, BadRequestException, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { createHash } from 'node:crypto';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import type { PatientVerificationRepositoryPort } from '../../domain/ports/outbound/patient-verification-repository.port.js';
import { PATIENT_VERIFICATION_REPOSITORY_PORT } from '../../domain/ports/outbound/patient-verification-repository.port.js';
import { SendOtpRequestSchema, ConfirmOtpRequestSchema } from './dto/patient-verification.request.js';
import type { SendOtpResponse, ConfirmOtpResponse } from './dto/patient-verification.response.js';

@ApiTags('Clinical')
@ApiBearerAuth()
@Controller('api/v1/patients/:patientId/verify')
export class PatientVerificationController {
  private readonly logger = new Logger(PatientVerificationController.name);

  constructor(
    @Inject(PATIENT_VERIFICATION_REPOSITORY_PORT)
    private readonly verificationRepo: PatientVerificationRepositoryPort,
  ) {}

  @Post('send')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('patients', 'write')
  @ApiOperation({ summary: 'Send OTP to patient phone number' })
  @ApiResponse({ status: 200, description: 'OTP sent' })
  async sendOtp(
    @Param('patientId') patientId: string,
    @Body() rawBody: unknown,
  ): Promise<SendOtpResponse> {
    const parsed = SendOtpRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const { phoneNumber } = parsed.data;

    const otp     = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = createHash('sha256').update(otp).digest('hex');

    const record = await this.verificationRepo.createOtp(patientId, phoneNumber, otpHash);

    this.logger.log(`OTP sent for patient ${patientId}`);

    return {
      message:   'OTP sent',
      expiresAt: record.expiresAt.toISOString(),
    };
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('patients', 'write')
  @ApiOperation({ summary: 'Confirm OTP and mark patient phone number as verified' })
  @ApiResponse({ status: 200, description: 'Phone number verified' })
  @ApiResponse({ status: 400, description: 'No pending OTP, OTP expired, or invalid OTP' })
  async confirmOtp(
    @Param('patientId') patientId: string,
    @Body() rawBody: unknown,
  ): Promise<ConfirmOtpResponse> {
    const parsed = ConfirmOtpRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const { otp } = parsed.data;

    const record = await this.verificationRepo.findLatestPending(patientId);
    if (!record) {
      throw new BadRequestException('No pending OTP or OTP expired');
    }

    const submittedHash = createHash('sha256').update(otp).digest('hex');
    if (submittedHash !== record.otpHash) {
      throw new BadRequestException('Invalid OTP');
    }

    const updated = await this.verificationRepo.markVerified(record.id);

    return {
      message:    'Phone number verified',
      verifiedAt: updated!.verifiedAt!.toISOString(),
    };
  }
}
