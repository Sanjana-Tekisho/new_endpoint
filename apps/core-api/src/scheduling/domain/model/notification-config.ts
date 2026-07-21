export type NotificationChannel = 'email' | 'sms' | 'whatsapp';
export type NotificationProviderType = 'sendgrid' | 'twilio' | 'meta_cloud' | 'custom';
export type NotificationEventType =
  | 'booking_confirmation'
  | 'booking_cancellation'
  | 'booking_reminder'
  | 'no_show_alert';

export interface NotificationChannelConfig {
  readonly id:             string;
  readonly organisationId: string;
  readonly channel:        NotificationChannel;
  readonly isEnabled:      boolean;
  readonly providerType:   NotificationProviderType | null;
  readonly providerConfig: Record<string, string> | null;
  readonly createdAt:      Date;
  readonly updatedAt:      Date | null;
}

export interface NotificationEventRule {
  readonly id:             string;
  readonly organisationId: string;
  readonly eventType:      NotificationEventType;
  readonly channel:        NotificationChannel;
  readonly isEnabled:      boolean;
  readonly delayMinutes:   number;
  readonly templateId:     string | null;
  readonly createdAt:      Date;
  readonly updatedAt:      Date | null;
}
