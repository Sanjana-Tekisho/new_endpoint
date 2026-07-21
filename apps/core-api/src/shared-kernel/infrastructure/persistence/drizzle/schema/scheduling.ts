import { pgTable, uuid, varchar, boolean, date, time, timestamp } from 'drizzle-orm/pg-core';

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
  leaveGroupId:       uuid('leave_group_id'),
  leaveType:          varchar('leave_type', { length: 20 })
                        .$type<'sick_leave' | 'annual_leave' | 'emergency' | 'conference' | 'other'>(),
  leaveStatus:        varchar('leave_status', { length: 10 })
                        .$type<'pending' | 'approved' | 'rejected' | 'cancelled'>(),
  approvedBy:         uuid('approved_by'),
  approvedAt:         tstz('approved_at'),
  createdAt:          tstz('created_at').notNull(),
  createdBy:          uuid('created_by').notNull(),
  updatedAt:          tstz('updated_at'),
  updatedBy:          uuid('updated_by'),
});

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
  checkedInAt:    tstz('checked_in_at'),
  concern:        varchar('concern',  { length: 255 }),
  remarks:        varchar('remarks',  { length: 500 }),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});
