import { pgTable, uuid, varchar, boolean, integer, timestamp, jsonb } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const notificationChannelConfig = pgTable('notification_channel_config', {
  id:             uuid('id').primaryKey(),
  organisationId: uuid('organisation_id').notNull(),
  channel:        varchar('channel', { length: 20 })
                    .$type<'email' | 'sms' | 'whatsapp'>()
                    .notNull(),
  isEnabled:      boolean('is_enabled').notNull().default(false),
  providerType:   varchar('provider_type', { length: 30 })
                    .$type<'sendgrid' | 'twilio' | 'meta_cloud' | 'custom'>(),
  providerConfig: jsonb('provider_config').$type<Record<string, string>>(),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});

export const notificationEventRule = pgTable('notification_event_rule', {
  id:             uuid('id').primaryKey(),
  organisationId: uuid('organisation_id').notNull(),
  eventType:      varchar('event_type', { length: 40 })
                    .$type<'booking_confirmation' | 'booking_cancellation' | 'booking_reminder' | 'no_show_alert'>()
                    .notNull(),
  channel:        varchar('channel', { length: 20 })
                    .$type<'email' | 'sms' | 'whatsapp'>()
                    .notNull(),
  isEnabled:      boolean('is_enabled').notNull().default(true),
  delayMinutes:   integer('delay_minutes').notNull().default(0),
  templateId:     uuid('template_id'),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});
