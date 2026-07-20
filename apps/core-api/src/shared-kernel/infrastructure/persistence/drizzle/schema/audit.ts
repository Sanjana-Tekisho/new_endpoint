import { pgTable, uuid, varchar, timestamp } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const auditHeader = pgTable('audit_header', {
  id:             uuid('id').primaryKey(),
  organisationId: uuid('organisation_id').notNull(),
  tableName:      varchar('table_name', { length: 25 }).notNull(),
  createdAt:      tstz('created_at').notNull(),
  createdBy:      uuid('created_by').notNull(),
});

export const auditDetail = pgTable('audit_detail', {
  id:            uuid('id').primaryKey(),
  auditHeaderId: uuid('audit_header_id').notNull(),
  columnName:    varchar('column_name',    { length: 25 }).notNull(),
  previousValue: varchar('previous_value', { length: 25 }).notNull(),
  newValue:      varchar('new_value',      { length: 25 }).notNull(),
  createdAt:     tstz('created_at').notNull(),
  createdBy:     uuid('created_by').notNull(),
});
