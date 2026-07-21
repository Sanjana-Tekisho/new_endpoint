import { pgTable, uuid, varchar, jsonb, timestamp } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const chatLog = pgTable('chat_log', {
  id:             uuid('id').primaryKey(),
  bookingId:      uuid('booking_id'),
  enquiryId:      uuid('enquiry_id'),
  providerType:   varchar('provider_type', { length: 15 }).notNull(),
  bookingType:    varchar('booking_type',  { length: 10 })
                    .$type<'booking' | 'enquiry'>()
                    .notNull(),
  source:         varchar('source', { length: 10 })
                    .$type<'voice_agent' | 'whatsapp' | 'chatbot' | 'web' | 'walk_in'>()
                    .notNull(),
  messageContent: jsonb('message_content').$type<Record<string, unknown>>().notNull(),
  messageStatus:  varchar('message_status', { length: 20 })
                    .$type<'sent' | 'failed' | 'pending' | 'answered' | 'not-answered' | 'rejected'>()
                    .notNull(),
  messageType:    varchar('message_type', { length: 10 })
                    .$type<'inbound' | 'outbound'>()
                    .notNull(),
  createdAt:      tstz('created_at'),
  createdBy:      uuid('created_by'),
});

export const enquiry = pgTable('enquiry', {
  id:        uuid('id').primaryKey(),
  patientId: uuid('patient_id'),
  source:    varchar('source', { length: 10 })
               .$type<'voice_agent' | 'whatsapp' | 'chatbot' | 'web' | 'walk_in'>()
               .notNull(),
  concern:   varchar('concern', { length: 255 }),
  remarks:   varchar('remarks', { length: 500 }),
  createdAt: tstz('created_at').notNull(),
  createdBy: uuid('created_by').notNull(),
});

export const template = pgTable('template', {
  id:             uuid('id').primaryKey(),
  organisationId: uuid('organisation_id'),
  name:           varchar('name',        { length: 25 }).notNull(),
  category:       varchar('category',    { length: 255 }).notNull(),
  templateId:     varchar('template_id', { length: 255 }).notNull(),
  status:         varchar('status', { length: 15 })
                    .$type<'approved' | 'pending' | 'rejected' | 'received' | 'paused' | 'disabled' | 'unsubmitted'>()
                    .notNull(),
  variables:      jsonb('variables').$type<Record<string, unknown>>().notNull(),
  body:           varchar('body', { length: 255 }).notNull(),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});
