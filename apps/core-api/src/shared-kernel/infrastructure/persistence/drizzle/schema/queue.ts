import { pgTable, uuid, varchar, boolean, date, integer, timestamp } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const queueEntry = pgTable('queue_entry', {
  id:             uuid('id').primaryKey(),
  bookingId:      uuid('booking_id').notNull().unique(),
  organisationId: uuid('organisation_id').notNull(),
  queueDate:      date('queue_date', { mode: 'date' }).notNull(),
  position:       integer('position').notNull(),
  status:         varchar('status', { length: 10 })
                    .$type<'waiting' | 'called' | 'done' | 'skipped'>()
                    .notNull()
                    .default('waiting'),
  calledAt:       tstz('called_at'),
  createdAt:      tstz('created_at').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});
