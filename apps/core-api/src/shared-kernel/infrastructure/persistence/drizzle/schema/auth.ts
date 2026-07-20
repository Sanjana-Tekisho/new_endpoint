import { pgTable, uuid, varchar, boolean, timestamp } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const user = pgTable('user', {
  id:           uuid('id').primaryKey(),
  firstName:    varchar('first_name',  { length: 25 }).notNull(),
  lastName:     varchar('last_name',   { length: 25 }),
  countryCode:  varchar('country_code', { length: 5 }).notNull(),
  phoneNumber:  varchar('phone_number', { length: 15 }),
  email:        varchar('email',        { length: 100 }),
  addressLine1: varchar('address_line1', { length: 255 }),
  addressLine2: varchar('address_line2', { length: 255 }),
  createdAt:    tstz('created_at').notNull(),
  createdBy:    uuid('created_by').notNull(),
  isActive:     boolean('is_active'),
  pinCode:      varchar('pin_code', { length: 255 }),
});

export const role = pgTable('role', {
  id:        uuid('id').primaryKey(),
  name:      varchar('name', { length: 25 }),
  createdAt: tstz('created_at').notNull(),
  createdBy: uuid('created_by').notNull(),
  updatedAt: tstz('updated_at'),
  updatedBy: uuid('updated_by'),
  isActive:  boolean('is_active'),
});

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
