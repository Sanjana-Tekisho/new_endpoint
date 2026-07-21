import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';

// ── Cross-cutting modules ─────────────────────────────────────────────────────
import { SharedKernelModule } from './shared-kernel/shared-kernel.module.js';
import { SchedulingModule } from './scheduling/scheduling.module.js';
import { AuthModule } from './auth/auth.module.js';
import { OrganizationModule } from './organization/organization.module.js';
import { ClinicalModule } from './clinical/clinical.module.js';

// ── Shared infrastructure ─────────────────────────────────────────────────────
import { DrizzleModule } from './shared-kernel/infrastructure/persistence/drizzle.module.js';

// ── HTTP controllers ──────────────────────────────────────────────────────────
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get<string>('LOG_LEVEL') ?? 'info',
          ...(config.get<string>('NODE_ENV') !== 'production' && {
            transport: { target: 'pino-pretty', options: { colorize: true, singleLine: true } },
          }),
          customProps: () => ({ service: 'core-api' }),
          redact: ['req.headers.authorization', 'req.headers.cookie'],
          serializers: {
            req: (req: { method: string; url: string; id: string }) => ({
              method: req.method,
              url: req.url,
              id: req.id,
            }),
            res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
          },
        },
      }),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    DrizzleModule,
    SharedKernelModule,
    AuthModule,
    SchedulingModule,
    OrganizationModule,
    ClinicalModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
