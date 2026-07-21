import { pgTable, uuid, varchar, boolean, date, time, timestamp, index } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const availability = pgTable('availability', {
  id:                 uuid('id').primaryKey(),
  doctorDepartmentId: uuid('doctor_department_id').notNull(),
  date:               date('date', { mode: 'date' }).notNull(),
  startTime:          time('start_time').notNull(),
  endTime:            time('end_time').notNull(),
  isAvailable:        boolean('is_available').notNull(),
  overrideType:       varchar('override_type', { length: 20 })
                        .$type<'leave' | 'training' | 'personal' | 'admin' | 'other'>(),
  reason:             varchar('reason', { length: 500 }),
  createdAt:          tstz('created_at').notNull(),
  createdBy:          uuid('created_by').notNull(),
  updatedAt:          tstz('updated_at'),
  updatedBy:          uuid('updated_by'),
});

export const slotHold = pgTable('slot_hold', {
  id:             uuid('id').primaryKey(),
  availabilityId: uuid('availability_id').notNull(),
  organisationId: uuid('organisation_id').notNull(),
  heldByUserId:   uuid('held_by_user_id'),
  expiresAt:      tstz('expires_at').notNull(),
  createdAt:      tstz('created_at').notNull(),
}, (t) => [
  index('slot_hold_availability_expires_idx').on(t.availabilityId, t.expiresAt),
]);

export const booking = pgTable('booking', {
  id:             uuid('id').primaryKey(),
  patientId:      uuid('patient_id').notNull(),
  availabilityId: uuid('availability_id').notNull(),
  source:         varchar('source', { length: 10 })
                    .$type<'voice_agent' | 'whatsapp' | 'chatbot' | 'web' | 'walk_in'>()
                    .notNull(),
  status:         varchar('status', { length: 15 })
                    .$type<'pending' | 'confirmed' | 'cancelled' | 'no_show' | 'rescheduled'>()
                    .notNull()
                    .default('pending'),
  isVisited:      boolean('is_visited').notNull(),
  concern:        varchar('concern',  { length: 255 }),
  remarks:        varchar('remarks',  { length: 500 }),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});
