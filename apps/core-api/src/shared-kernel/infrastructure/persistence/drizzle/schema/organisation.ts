import { pgTable, uuid, varchar, boolean, jsonb, timestamp } from 'drizzle-orm/pg-core';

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

export const department = pgTable('department', {
  id:        uuid('id').primaryKey(),
  name:      varchar('name', { length: 15 }).notNull(),
  isActive:  boolean('is_active').notNull(),
  createdAt: tstz('created_at').notNull(),
  createdBy: uuid('created_by').notNull(),
  updatedAt: tstz('updated_at'),
  updatedBy: uuid('updated_by'),
});
