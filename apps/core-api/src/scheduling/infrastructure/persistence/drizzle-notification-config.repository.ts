import { Injectable } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  notificationChannelConfig,
  notificationEventRule,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type {
  NotificationConfigRepositoryPort,
  UpsertChannelConfigInput,
  UpsertEventRuleInput,
} from '../../domain/ports/outbound/notification-config-repository.port.js';
import type {
  NotificationChannelConfig,
  NotificationChannel,
  NotificationEventRule,
  NotificationEventType,
} from '../../domain/model/notification-config.js';

type ChannelRow = typeof notificationChannelConfig.$inferSelect;
type RuleRow    = typeof notificationEventRule.$inferSelect;

function toChannelDomain(r: ChannelRow): NotificationChannelConfig {
  return {
    id:             r.id,
    organisationId: r.organisationId,
    channel:        r.channel,
    isEnabled:      r.isEnabled,
    providerType:   r.providerType ?? null,
    providerConfig: r.providerConfig ?? null,
    createdAt:      r.createdAt,
    updatedAt:      r.updatedAt ?? null,
  };
}

function toRuleDomain(r: RuleRow): NotificationEventRule {
  return {
    id:             r.id,
    organisationId: r.organisationId,
    eventType:      r.eventType,
    channel:        r.channel,
    isEnabled:      r.isEnabled,
    delayMinutes:   r.delayMinutes,
    templateId:     r.templateId ?? null,
    createdAt:      r.createdAt,
    updatedAt:      r.updatedAt ?? null,
  };
}

@Injectable()
export class DrizzleNotificationConfigRepository implements NotificationConfigRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  // ── Channels ──────────────────────────────────────────────────────────────

  async listChannels(organisationId: string): Promise<NotificationChannelConfig[]> {
    const rows = await this.drizzle.db
      .select()
      .from(notificationChannelConfig)
      .where(eq(notificationChannelConfig.organisationId, organisationId));
    return rows.map(toChannelDomain);
  }

  async upsertChannel(input: UpsertChannelConfigInput): Promise<NotificationChannelConfig> {
    const now = new Date();
    const [row] = await this.drizzle.db
      .insert(notificationChannelConfig)
      .values({
        id:             randomUUID(),
        organisationId: input.organisationId,
        channel:        input.channel,
        isEnabled:      input.isEnabled,
        providerType:   input.providerType ?? null,
        providerConfig: input.providerConfig ?? null,
        createdAt:      now,
        createdBy:      input.requestedByUserId,
      })
      .onConflictDoUpdate({
        target: [notificationChannelConfig.organisationId, notificationChannelConfig.channel],
        set: {
          isEnabled:      input.isEnabled,
          providerType:   input.providerType ?? null,
          providerConfig: input.providerConfig ?? null,
          updatedAt:      now,
          updatedBy:      input.requestedByUserId,
        },
      })
      .returning();
    return toChannelDomain(row!);
  }

  // ── Event rules ───────────────────────────────────────────────────────────

  async listRules(organisationId: string): Promise<NotificationEventRule[]> {
    const rows = await this.drizzle.db
      .select()
      .from(notificationEventRule)
      .where(eq(notificationEventRule.organisationId, organisationId));
    return rows.map(toRuleDomain);
  }

  async upsertRule(input: UpsertEventRuleInput): Promise<NotificationEventRule> {
    const now = new Date();
    const [row] = await this.drizzle.db
      .insert(notificationEventRule)
      .values({
        id:             randomUUID(),
        organisationId: input.organisationId,
        eventType:      input.eventType,
        channel:        input.channel,
        isEnabled:      input.isEnabled,
        delayMinutes:   input.delayMinutes ?? 0,
        templateId:     input.templateId ?? null,
        createdAt:      now,
        createdBy:      input.requestedByUserId,
      })
      .onConflictDoUpdate({
        target: [
          notificationEventRule.organisationId,
          notificationEventRule.eventType,
          notificationEventRule.channel,
        ],
        set: {
          isEnabled:    input.isEnabled,
          delayMinutes: input.delayMinutes ?? 0,
          templateId:   input.templateId ?? null,
          updatedAt:    now,
          updatedBy:    input.requestedByUserId,
        },
      })
      .returning();
    return toRuleDomain(row!);
  }

  async deleteRule(
    organisationId: string,
    eventType: NotificationEventType,
    channel: NotificationChannel,
  ): Promise<void> {
    await this.drizzle.db
      .delete(notificationEventRule)
      .where(and(
        eq(notificationEventRule.organisationId, organisationId),
        eq(notificationEventRule.eventType,      eventType),
        eq(notificationEventRule.channel,        channel),
      ));
  }
}
