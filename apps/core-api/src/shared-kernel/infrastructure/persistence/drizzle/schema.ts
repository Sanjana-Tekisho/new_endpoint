// Drizzle schema for the DHP initv2 database.
// Source of truth: migrations/V3__dhp_schema.sql
// CHECK constraint values are expressed as TypeScript unions via .$type<>().

import {
  pgTable,
  uuid,
  varchar,
  boolean,
  jsonb,
  timestamp,
  date,
  time,
} from 'drizzle-orm/pg-core';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const tstz = (col: string) =>
  timestamp(col, { withTimezone: true, mode: 'date' });

// ─── user ─────────────────────────────────────────────────────────────────────
// "user" is a reserved word — Drizzle quotes it automatically.

export const user = pgTable('user', {
  id:          uuid('id').primaryKey(),
  firstName:   varchar('first_name', { length: 25 }).notNull(),
  lastName:    varchar('last_name',  { length: 25 }),
  countryCode: varchar('country_code', { length: 5 }).notNull(),
  phoneNumber: varchar('phone_number', { length: 15 }),
  email:       varchar('email', { length: 100 }),
  addressLine1: varchar('address_line1', { length: 255 }),
  addressLine2: varchar('address_line2', { length: 255 }),
  createdAt:   tstz('created_at').notNull(),
  createdBy:   uuid('created_by').notNull(),
  isActive:    boolean('is_active'),
  pinCode:     varchar('pin_code', { length: 255 }),
});

// ─── role ─────────────────────────────────────────────────────────────────────

export const role = pgTable('role', {
  id:        uuid('id').primaryKey(),
  name:      varchar('name', { length: 25 }),
  createdAt: tstz('created_at').notNull(),
  createdBy: uuid('created_by').notNull(),
  updatedAt: tstz('updated_at'),
  updatedBy: uuid('updated_by'),
  isActive:  boolean('is_active'),
});

// ─── permission ───────────────────────────────────────────────────────────────

export const permission = pgTable('permission', {
  id:        uuid('id').primaryKey(),
  feature:   varchar('feature', { length: 100 }).notNull(),
  operation: varchar('operation', { length: 10 })
               .$type<'write' | 'read'>(),           // CHECK(operation in('write','read'))
  createdBy: uuid('created_by').notNull(),
  createdAt: tstz('created_at').notNull(),
});

// ─── role_permission ──────────────────────────────────────────────────────────

export const rolePermission = pgTable('role_permission', {
  id:           uuid('id').primaryKey(),
  permissionId: uuid('permission_id').notNull(),
  userRoleId:   uuid('user_role_id').notNull(),
  createdAt:    tstz('created_at').notNull(),
  createdBy:    uuid('created_by').notNull(),
  updatedAt:    tstz('updated_at'),
  updatedBy:    uuid('updated_by'),
  isActive:     boolean('is_active').notNull(),
});

// ─── user_role ────────────────────────────────────────────────────────────────

export const userRole = pgTable('user_role', {
  id:             uuid('id').primaryKey(),
  userId:         uuid('user_id').notNull(),
  roleId:         uuid('role_id').notNull(),
  organisationId: uuid('organisation_id').notNull(),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
  isActive:       boolean('is_active').notNull(),
});

// ─── organisation ─────────────────────────────────────────────────────────────

export const organisation = pgTable('organisation', {
  id:          uuid('id').primaryKey(),
  tenantId:    uuid('tenant_id').notNull(),
  name:        varchar('name', { length: 25 }).notNull(),
  city:        varchar('city',  { length: 255 }).notNull(),
  state:       varchar('state', { length: 255 }).notNull(),
  country:     varchar('country', { length: 255 }).notNull(),
  email:       varchar('email',   { length: 100 }).notNull(),
  phoneNumber: varchar('phone_number', { length: 15 }).notNull(),
  pinCode:     varchar('pin_code', { length: 255 }).notNull(),
  branding:    jsonb('branding').$type<Record<string, unknown>>().notNull(),
  description: varchar('description', { length: 4000 }),
  displayName: varchar('display_name', { length: 50 }).notNull(),
  isActive:    boolean('is_active').notNull(),
  createdAt:   tstz('created_at').notNull(),
  createdBy:   uuid('created_by').notNull(),
  updatedBy:   uuid('updated_by'),
  updatedAt:   tstz('updated_at'),
});

// ─── department ───────────────────────────────────────────────────────────────

export const department = pgTable('department', {
  id:        uuid('id').primaryKey(),
  name:      varchar('name', { length: 15 }).notNull(),
  isActive:  boolean('is_active').notNull(),
  createdAt: tstz('created_at').notNull(),
  createdBy: uuid('created_by').notNull(),
  updatedAt: tstz('updated_at'),
  updatedBy: uuid('updated_by'),
});

// ─── doctor ───────────────────────────────────────────────────────────────────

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

// ─── doctor_department ────────────────────────────────────────────────────────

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

// ─── patient ──────────────────────────────────────────────────────────────────

export const patient = pgTable('patient', {
  id:             uuid('id').primaryKey(),
  userId:         uuid('user_id').notNull(),
  organisationId: uuid('organisation_id').notNull(),
  name:           varchar('name', { length: 100 }).notNull(),
  email:          varchar('email', { length: 100 }).notNull(),
  phoneNumber:    varchar('phone_number', { length: 15 }).notNull(),
  dob:            date('dob', { mode: 'date' }).notNull(),
  gender:         varchar('gender', { length: 255 })
                    .$type<'male' | 'female' | 'other'>()
                    .notNull(),                      // CHECK(gender in('male','female','other'))
  lastVisited:    date('last_visited', { mode: 'date' }).notNull(),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});

// ─── booking ──────────────────────────────────────────────────────────────────

export const booking = pgTable('booking', {
  id:             uuid('id').primaryKey(),
  patientId:      uuid('patient_id').notNull(),
  availabilityId: uuid('availability_id').notNull(),
  source:         varchar('source', { length: 10 })
                    .$type<'voice_agent' | 'whatsapp' | 'chatbot' | 'web' | 'walk_in'>()
                    .notNull(),                      // CHECK(source in(...))
  status:         boolean('status').notNull(),       // true = confirmed, false = cancelled
  isVisited:      boolean('is_visited').notNull(),
  concern:        varchar('concern', { length: 255 }),
  remarks:        varchar('remarks',  { length: 500 }),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
  updatedAt:      tstz('updated_at'),
  updatedBy:      uuid('updated_by'),
});

// ─── availability ─────────────────────────────────────────────────────────────

export const availability = pgTable('availability', {
  id:                 uuid('id').primaryKey(),
  doctorDepartmentId: uuid('doctor_department_id').notNull(),
  date:               date('date', { mode: 'date' }).notNull(),
  startTime:          time('start_time').notNull(),  // HH:mm:ss string
  endTime:            time('end_time').notNull(),
  isAvailable:        boolean('is_available').notNull(),
  createdAt:          tstz('created_at').notNull(),
  createdBy:          uuid('created_by').notNull(),
  updatedAt:          tstz('updated_at'),
  updatedBy:          uuid('updated_by'),
});

// ─── chat_log ─────────────────────────────────────────────────────────────────

export const chatLog = pgTable('chat_log', {
  id:             uuid('id').primaryKey(),
  bookingId:      uuid('booking_id').notNull(),
  providerType:   varchar('provider_type', { length: 15 }).notNull(),
  bookingType:    varchar('booking_type', { length: 10 })
                    .$type<'booking' | 'enquiry'>()
                    .notNull(),                      // CHECK(booking_type in('booking','enquiry'))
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
  createdAt:      tstz('created_at'),               // nullable in migration
  createdBy:      uuid('created_by'),
});

// ─── audit_header ─────────────────────────────────────────────────────────────

export const auditHeader = pgTable('audit_header', {
  id:             uuid('id').primaryKey(),
  organisationId: uuid('organisation_id').notNull(),
  tableName:      varchar('table_name', { length: 25 }).notNull(),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
});

// ─── audit_detail ─────────────────────────────────────────────────────────────

export const auditDetail = pgTable('audit_detail', {
  id:            uuid('id').primaryKey(),
  auditHeaderId: uuid('audit_header_id').notNull(),
  columnName:    varchar('column_name',    { length: 25 }).notNull(),
  previousValue: varchar('previous_value', { length: 25 }).notNull(),
  newValue:      varchar('new_value',      { length: 25 }).notNull(),
  createdAt:     tstz('created_at').notNull(),
  createdBy:     uuid('created_by').notNull(),
});

// ─── enquiry ──────────────────────────────────────────────────────────────────

export const enquiry = pgTable('enquiry', {
  id:        uuid('id').primaryKey(),
  patientId: uuid('patient_id'),                    // nullable — walk-in / anonymous
  source:    varchar('source', { length: 10 })
               .$type<'voice_agent' | 'whatsapp' | 'chatbot' | 'web' | 'walk_in'>()
               .notNull(),
  concern:   varchar('concern', { length: 255 }),
  remarks:   varchar('remarks',  { length: 500 }),
  createdAt: tstz('created_at').notNull(),
  createdBy: uuid('created_by').notNull(),
});

// ─── template ─────────────────────────────────────────────────────────────────

export const template = pgTable('template', {
  id:             uuid('id').primaryKey(),
  organisationId: uuid('organisation_id'),          // nullable — NULL = global template
  name:           varchar('name', { length: 25 }).notNull(),
  category:       varchar('category', { length: 255 }).notNull(),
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
