import type {
  NotificationChannelConfig,
  NotificationChannel,
  NotificationProviderType,
  NotificationEventRule,
  NotificationEventType,
} from '../../model/notification-config.js';

export interface UpsertChannelConfigInput {
  readonly organisationId: string;
  readonly channel:        NotificationChannel;
  readonly isEnabled:      boolean;
  readonly providerType?:  NotificationProviderType | null;
  readonly providerConfig?: Record<string, string> | null;
  readonly requestedByUserId: string;
}

export interface UpsertEventRuleInput {
  readonly organisationId: string;
  readonly eventType:      NotificationEventType;
  readonly channel:        NotificationChannel;
  readonly isEnabled:      boolean;
  readonly delayMinutes?:  number;
  readonly templateId?:    string | null;
  readonly requestedByUserId: string;
}

export interface NotificationConfigRepositoryPort {
  listChannels(organisationId: string): Promise<NotificationChannelConfig[]>;
  upsertChannel(input: UpsertChannelConfigInput): Promise<NotificationChannelConfig>;

  listRules(organisationId: string): Promise<NotificationEventRule[]>;
  upsertRule(input: UpsertEventRuleInput): Promise<NotificationEventRule>;
  deleteRule(organisationId: string, eventType: NotificationEventType, channel: NotificationChannel): Promise<void>;
}

export const NOTIFICATION_CONFIG_REPOSITORY_PORT = Symbol('NotificationConfigRepositoryPort');
