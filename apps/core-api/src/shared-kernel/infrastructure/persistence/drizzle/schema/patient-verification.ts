import { pgTable, uuid, varchar, timestamp } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const patientVerification = pgTable('patient_verification', {
  id:          uuid('id').primaryKey(),
  patientId:   uuid('patient_id').notNull(),
  phoneNumber: varchar('phone_number', { length: 15 }).notNull(),
  otpHash:     varchar('otp_hash', { length: 64 }).notNull(),
  expiresAt:   tstz('expires_at').notNull(),
  verifiedAt:  tstz('verified_at'),
  createdAt:   tstz('created_at').notNull(),
});
