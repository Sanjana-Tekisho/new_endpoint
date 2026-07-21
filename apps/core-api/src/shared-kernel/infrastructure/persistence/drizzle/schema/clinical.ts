import { pgTable, uuid, varchar, boolean, jsonb, date, timestamp } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const doctor = pgTable('doctor', {
  id:            uuid('id').primaryKey(),
  userId:        uuid('user_id').notNull(),
  qualification: jsonb('qualification').$type<Record<string, unknown>>(),
  description:   varchar('description', { length: 4000 }),
  isActive:      boolean('is_active').notNull(),
  createdAt:     tstz('created_at').notNull(),
  createdBy:     uuid('created_by').notNull(),
  updatedAt:     tstz('updated_at'),
  updatedBy:     uuid('updated_by'),
});

export const doctorDepartment = pgTable('doctor_department', {
  id:             uuid('id').primaryKey(),
  departmentId:   uuid('department_id').notNull(),
  doctorId:       uuid('doctor_id').notNull(),
  organisationId: uuid('organisation_id').notNull(),
  isActive:       boolean('is_active').notNull(),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});

export const doctorConsultationService = pgTable('doctor_consultation_service', {
  id:                    uuid('id').primaryKey(),
  doctorId:              uuid('doctor_id').notNull(),
  consultationServiceId: uuid('consultation_service_id').notNull(),
  organisationId:        uuid('organisation_id').notNull(),
  isActive:              boolean('is_active').notNull().default(true),
  createdAt:             tstz('created_at').notNull(),
  createdBy:             uuid('created_by').notNull(),
});

export const patient = pgTable('patient', {
  id:             uuid('id').primaryKey(),
  userId:         uuid('user_id').notNull(),
  organisationId: uuid('organisation_id').notNull(),
  name:           varchar('name',         { length: 100 }).notNull(),
  email:          varchar('email',        { length: 100 }).notNull(),
  phoneNumber:    varchar('phone_number', { length: 15 }).notNull(),
  dob:            date('dob', { mode: 'date' }).notNull(),
  gender:         varchar('gender', { length: 255 })
                    .$type<'male' | 'female' | 'other'>()
                    .notNull(),
  lastVisited:    date('last_visited', { mode: 'date' }).notNull(),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});
