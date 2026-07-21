import {
  Controller, Get, Put, Delete, Param, Body, Req, HttpCode, HttpStatus, Inject,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { z } from 'zod';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import type { NotificationConfigRepositoryPort } from '../../domain/ports/outbound/notification-config-repository.port.js';
import { NOTIFICATION_CONFIG_REPOSITORY_PORT } from '../../domain/ports/outbound/notification-config-repository.port.js';

// ── Zod schemas ───────────────────────────────────────────────────────────────

const CHANNELS       = ['email', 'sms', 'whatsapp'] as const;
const PROVIDER_TYPES = ['sendgrid', 'twilio', 'meta_cloud', 'custom'] as const;
const EVENT_TYPES    = ['booking_confirmation', 'booking_cancellation', 'booking_reminder', 'no_show_alert'] as const;

const UpsertChannelSchema = z.object({
  isEnabled:      z.boolean(),
  providerType:   z.enum(PROVIDER_TYPES).nullable().optional(),
  providerConfig: z.record(z.string()).nullable().optional(),
});

const UpsertRuleSchema = z.object({
  isEnabled:    z.boolean(),
  delayMinutes: z.number().int().min(0).optional(),
  templateId:   z.string().uuid().nullable().optional(),
});

function validationError(err: z.ZodError) {
  return mapDomainErrorToHttpException({
    code:    'VALIDATION_ERROR',
    message: 'Invalid payload',
    details: err.flatten() as Record<string, unknown>,
  });
}

// ── Controller ────────────────────────────────────────────────────────────────

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('api/v1/notifications')
export class NotificationConfigController {
  constructor(
    @Inject(NOTIFICATION_CONFIG_REPOSITORY_PORT)
    private readonly repo: NotificationConfigRepositoryPort,
  ) {}

  // ── Channel config ────────────────────────────────────────────────────────

  @Get('channels')
  @RequirePermission(Permission.BOOKINGS_READ.feature, Permission.BOOKINGS_READ.operation)
  @ApiOperation({ summary: 'List notification channel configurations for the organisation' })
  async listChannels(@Req() req: FastifyRequest & { user: Principal }) {
    return this.repo.listChannels(req.user.organizationId!);
  }

  @Put('channels/:channel')
  @RequirePermission(Permission.BOOKINGS_WRITE.feature, Permission.BOOKINGS_WRITE.operation)
  @ApiOperation({ summary: 'Enable / disable a notification channel and configure its provider' })
  @ApiResponse({ status: 200, description: 'Channel config saved' })
  async upsertChannel(
    @Req()           req: FastifyRequest & { user: Principal },
    @Param('channel') channel: string,
    @Body()          body: unknown,
  ) {
    if (!CHANNELS.includes(channel as typeof CHANNELS[number])) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: `channel must be one of: ${CHANNELS.join(', ')}`,
      });
    }

    const parsed = UpsertChannelSchema.safeParse(body);
    if (!parsed.success) throw validationError(parsed.error);

    return this.repo.upsertChannel({
      organisationId:    req.user.organizationId!,
      channel:           channel as typeof CHANNELS[number],
      isEnabled:         parsed.data.isEnabled,
      providerType:      parsed.data.providerType,
      providerConfig:    parsed.data.providerConfig,
      requestedByUserId: req.user.userId,
    });
  }

  // ── Event rules ───────────────────────────────────────────────────────────

  @Get('rules')
  @RequirePermission(Permission.BOOKINGS_READ.feature, Permission.BOOKINGS_READ.operation)
  @ApiOperation({ summary: 'List notification event routing rules for the organisation' })
  async listRules(@Req() req: FastifyRequest & { user: Principal }) {
    return this.repo.listRules(req.user.organizationId!);
  }

  @Put('rules/:eventType/:channel')
  @RequirePermission(Permission.BOOKINGS_WRITE.feature, Permission.BOOKINGS_WRITE.operation)
  @ApiOperation({ summary: 'Create or update a notification routing rule — maps an event type to a delivery channel' })
  @ApiResponse({ status: 200, description: 'Rule saved' })
  async upsertRule(
    @Req()              req: FastifyRequest & { user: Principal },
    @Param('eventType') eventType: string,
    @Param('channel')   channel: string,
    @Body()             body: unknown,
  ) {
    if (!EVENT_TYPES.includes(eventType as typeof EVENT_TYPES[number])) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: `eventType must be one of: ${EVENT_TYPES.join(', ')}`,
      });
    }
    if (!CHANNELS.includes(channel as typeof CHANNELS[number])) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: `channel must be one of: ${CHANNELS.join(', ')}`,
      });
    }

    const parsed = UpsertRuleSchema.safeParse(body);
    if (!parsed.success) throw validationError(parsed.error);

    return this.repo.upsertRule({
      organisationId:    req.user.organizationId!,
      eventType:         eventType as typeof EVENT_TYPES[number],
      channel:           channel   as typeof CHANNELS[number],
      isEnabled:         parsed.data.isEnabled,
      delayMinutes:      parsed.data.delayMinutes,
      templateId:        parsed.data.templateId,
      requestedByUserId: req.user.userId,
    });
  }

  @Delete('rules/:eventType/:channel')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission(Permission.BOOKINGS_WRITE.feature, Permission.BOOKINGS_WRITE.operation)
  @ApiOperation({ summary: 'Remove a notification routing rule' })
  @ApiResponse({ status: 204, description: 'Rule removed' })
  async deleteRule(
    @Req()              req: FastifyRequest & { user: Principal },
    @Param('eventType') eventType: string,
    @Param('channel')   channel: string,
  ): Promise<void> {
    if (!EVENT_TYPES.includes(eventType as typeof EVENT_TYPES[number])) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: `eventType must be one of: ${EVENT_TYPES.join(', ')}`,
      });
    }
    if (!CHANNELS.includes(channel as typeof CHANNELS[number])) {
      throw mapDomainErrorToHttpException({
        code: 'VALIDATION_ERROR',
        message: `channel must be one of: ${CHANNELS.join(', ')}`,
      });
    }

    await this.repo.deleteRule(
      req.user.organizationId!,
      eventType as typeof EVENT_TYPES[number],
      channel   as typeof CHANNELS[number],
    );
  }
}
