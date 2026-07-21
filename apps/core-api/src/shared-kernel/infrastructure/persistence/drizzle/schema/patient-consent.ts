import { pgTable, uuid, varchar, boolean, timestamp } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const patientConsent = pgTable('patient_consent', {
  id:             uuid('id').primaryKey(),
  patientId:      uuid('patient_id').notNull(),
  organisationId: uuid('organisation_id').notNull(),
  consentType:    varchar('consent_type', { length: 30 })
                    .$type<'data_processing' | 'marketing' | 'clinical_care' | 'whatsapp' | 'sms' | 'email'>()
                    .notNull(),
  isGranted:      boolean('is_granted').notNull(),
  grantedAt:      tstz('granted_at'),
  withdrawnAt:    tstz('withdrawn_at'),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});

export const patientCommunicationPreference = pgTable('patient_communication_preference', {
  id:             uuid('id').primaryKey(),
  patientId:      uuid('patient_id').notNull(),
  organisationId: uuid('organisation_id').notNull(),
  channel:        varchar('channel', { length: 15 })
                    .$type<'whatsapp' | 'sms' | 'email' | 'voice'>()
                    .notNull(),
  isEnabled:      boolean('is_enabled').notNull().default(true),
  createdAt:      tstz('created_at').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});
