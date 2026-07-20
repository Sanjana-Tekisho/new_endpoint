import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/shared-kernel/infrastructure/persistence/drizzle/schema/*.ts',
  out:    './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env['DATABASE_URL'] ?? 'postgresql://dhp:dhp_dev_password@localhost:5433/dhp',
  },
});
