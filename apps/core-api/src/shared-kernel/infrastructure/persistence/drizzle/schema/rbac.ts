import { pgTable, uuid, varchar, boolean, timestamp } from 'drizzle-orm/pg-core';

const tstz = (col: string) => timestamp(col, { withTimezone: true, mode: 'date' });

export const permission = pgTable('permission', {
  id:        uuid('id').primaryKey(),
  feature:   varchar('feature',   { length: 100 }).notNull(),
  operation: varchar('operation', { length: 10 })
               .$type<'write' | 'read'>(),
  createdBy: uuid('created_by').notNull(),
  createdAt: tstz('created_at').notNull(),
});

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
