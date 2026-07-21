import { pgTable, uuid, varchar, boolean, integer, jsonb, timestamp, time, date } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const organisation = pgTable('organisation', {
  id:          uuid('id').primaryKey(),
  tenantId:    uuid('tenant_id').notNull(),
  name:        varchar('name',         { length: 25 }).notNull(),
  city:        varchar('city',         { length: 255 }).notNull(),
  state:       varchar('state',        { length: 255 }).notNull(),
  country:     varchar('country',      { length: 255 }).notNull(),
  email:       varchar('email',        { length: 100 }).notNull(),
  phoneNumber: varchar('phone_number', { length: 15 }).notNull(),
  pinCode:     varchar('pin_code',     { length: 255 }).notNull(),
  branding:    jsonb('branding').$type<Record<string, unknown>>().notNull(),
  description: varchar('description',  { length: 4000 }),
  displayName: varchar('display_name', { length: 50 }).notNull(),
  isActive:    boolean('is_active').notNull(),
  createdAt:   tstz('created_at').notNull(),
  createdBy:   uuid('created_by').notNull(),
  updatedBy:   uuid('updated_by'),
  updatedAt:   tstz('updated_at'),
});

export const consultationService = pgTable('consultation_service', {
  id:              uuid('id').primaryKey(),
  organisationId:  uuid('organisation_id').notNull(),
  departmentId:    uuid('department_id'),
  name:            varchar('name',        { length: 100 }).notNull(),
  description:     varchar('description', { length: 4000 }),
  durationMinutes: integer('duration_minutes').notNull(),
  appointmentType: varchar('appointment_type', { length: 10 })
                     .$type<'online' | 'in_person' | 'both'>()
                     .notNull()
                     .default('both'),
  isActive:        boolean('is_active').notNull().default(true),
  createdAt:       tstz('created_at').notNull(),
  createdBy:       uuid('created_by').notNull(),
  updatedAt:       tstz('updated_at'),
  updatedBy:       uuid('updated_by'),
});

export const locationOperatingHours = pgTable('location_operating_hours', {
  id:             uuid('id').primaryKey(),
  organisationId: uuid('organisation_id').notNull(),
  dayOfWeek:      varchar('day_of_week', { length: 3 })
                    .$type<'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN'>()
                    .notNull(),
  opensAt:        time('opens_at').notNull(),
  closesAt:       time('closes_at').notNull(),
  isActive:       boolean('is_active').notNull().default(true),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});

export const locationBreakHours = pgTable('location_break_hours', {
  id:             uuid('id').primaryKey(),
  organisationId: uuid('organisation_id').notNull(),
  dayOfWeek:      varchar('day_of_week', { length: 3 })
                    .$type<'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN'>()
                    .notNull(),
  startsAt:       time('starts_at').notNull(),
  endsAt:         time('ends_at').notNull(),
  label:          varchar('label', { length: 100 }),
  isActive:       boolean('is_active').notNull().default(true),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});

export const locationClosure = pgTable('location_closure', {
  id:             uuid('id').primaryKey(),
  organisationId: uuid('organisation_id').notNull(),
  date:           date('date', { mode: 'date' }).notNull(),
  reason:         varchar('reason', { length: 255 }),
  closureType:    varchar('closure_type', { length: 20 })
                    .$type<'public_holiday' | 'emergency' | 'scheduled'>()
                    .notNull()
                    .default('scheduled'),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
});

export const department = pgTable('department', {
  id:        uuid('id').primaryKey(),
  name:      varchar('name', { length: 15 }).notNull(),
  isActive:  boolean('is_active').notNull(),
  createdAt: tstz('created_at').notNull(),
  createdBy: uuid('created_by').notNull(),
  updatedAt: tstz('updated_at'),
  updatedBy: uuid('updated_by'),
});
