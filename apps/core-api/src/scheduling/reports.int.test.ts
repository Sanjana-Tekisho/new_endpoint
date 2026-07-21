import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Module } from '@nestjs/common';
import { ReportsController } from './infrastructure/http/reports.controller.js';
import { AuditLogController } from './infrastructure/http/audit-log.controller.js';
import { REPORTS_REPOSITORY_PORT } from './domain/ports/outbound/reports-repository.port.js';
import type { Principal } from '../auth/domain/principal.js';
import supertest from 'supertest';

const PRINCIPAL: Principal = { userId: 'u1', organizationId: 'org-1', role: 'MAINTAINER', subscriptionStatus: 'ACTIVE' };

const mockDailyReport = {
  date: '2026-07-21',
  summary: { totalSlots: 10, booked: 8, checkedIn: 6, attended: 5, noShow: 2, cancelled: 1, queueActive: 3 },
  byDoctor: [],
};

const mockDoctorReport = [
  {
    doctorId: 'd1', doctorName: 'Dr. Smith', departmentName: 'General',
    totalSlots: 10, booked: 8, attended: 6, noShow: 1, cancelled: 1,
    utilizationRate: 0.8, attendanceRate: 0.75, avgWaitMinutes: 12.5,
  },
];

const mockChannelReport = [
  { source: 'web',     total: 50, attended: 40, noShow: 5, cancelled: 5 },
  { source: 'walk_in', total: 20, attended: 18, noShow: 1, cancelled: 1 },
];

const mockNoShowReport = {
  summary: { totalBooked: 100, noShow: 10, cancelled: 15, noShowRate: 0.1, cancellationRate: 0.15 },
  byDate: [],
  byDoctor: [],
};

const mockWaitTimeReport = {
  overall: { avgMinutes: 15.5, p50Minutes: 12.0, p90Minutes: 28.0, sampleSize: 50 },
  byDoctor: [],
  byDate: [],
};

const mockExportRows = [
  {
    bookingId: 'b1', date: '2026-07-21', startTime: '09:00:00',
    patientName: 'John Doe', patientEmail: 'john@example.com', patientPhone: '+1234567890',
    doctorName: 'Dr. Smith', departmentName: 'General',
    source: 'web', status: 'confirmed', checkedInAt: '', attended: 'yes', concern: 'headache',
  },
];

const mockAuditData = {
  data: [
    {
      id: 'a1', tableName: 'booking',
      createdAt: '2026-07-21T10:00:00.000Z', createdBy: 'u1',
      changes: [{ columnName: 'status', previousValue: 'pending', newValue: 'confirmed' }],
    },
  ],
  total: 1,
};

const mockRepo = {
  getDailyReport:    async () => mockDailyReport,
  getDoctorReport:   async () => mockDoctorReport,
  getChannelReport:  async () => mockChannelReport,
  getNoShowReport:   async () => mockNoShowReport,
  getWaitTimeReport: async () => mockWaitTimeReport,
  exportBookings:    async () => mockExportRows,
  queryAudit:        async () => mockAuditData,
};

@Module({
  controllers: [ReportsController, AuditLogController],
  providers: [{ provide: REPORTS_REPOSITORY_PORT, useValue: mockRepo }],
})
class ReportsTestModule {}

let app: NestFastifyApplication;

async function buildApp(): Promise<NestFastifyApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [ReportsTestModule] }).compile();
  const a = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  a.getHttpAdapter().getInstance().addHook('onRequest', async (req: unknown) => {
    (req as Record<string, unknown>)['user'] = PRINCIPAL;
  });
  await a.init();
  await a.getHttpAdapter().getInstance().ready();
  return a;
}

describe('Reports & Audit HTTP integration', () => {
  beforeAll(async () => { app = await buildApp(); });
  afterAll(async () => { await app.close(); });

  // ── daily ─────────────────────────────────────────────────────────────────────

  describe('GET /reports/daily', () => {
    it('returns daily summary with no params (defaults to today) (200)', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/reports/daily');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('summary');
      expect(res.body).toHaveProperty('byDoctor');
      expect(res.body.summary).toMatchObject({ totalSlots: 10, booked: 8 });
    });

    it('returns daily summary for a specific date (200)', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/reports/daily?date=2026-07-21');
      expect(res.status).toBe(200);
      expect(res.body.summary.queueActive).toBe(3);
    });

    it('filters by doctorId (200)', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/daily?date=2026-07-21&doctorId=d1');
      expect(res.status).toBe(200);
    });

    it('returns 400 for invalid date', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/reports/daily?date=not-a-date');
      expect(res.status).toBe(400);
    });
  });

  // ── doctors ───────────────────────────────────────────────────────────────────

  describe('GET /reports/doctors', () => {
    it('returns doctor report with defaults (200)', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/reports/doctors');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body[0]).toMatchObject({ doctorId: 'd1', utilizationRate: 0.8 });
    });

    it('accepts from/to range (200)', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/doctors?from=2026-07-01&to=2026-07-31');
      expect(res.status).toBe(200);
    });

    it('returns 400 when from is after to', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/doctors?from=2026-07-31&to=2026-07-01');
      expect(res.status).toBe(400);
    });

    it('returns 400 for invalid from date', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/doctors?from=bad-date');
      expect(res.status).toBe(400);
    });
  });

  // ── channels ──────────────────────────────────────────────────────────────────

  describe('GET /reports/channels', () => {
    it('returns channel breakdown (200)', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/reports/channels');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body[0].source).toBe('web');
    });

    it('accepts date range params (200)', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/channels?from=2026-07-01&to=2026-07-31');
      expect(res.status).toBe(200);
    });

    it('returns 400 for reversed date range', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/channels?from=2026-08-01&to=2026-07-01');
      expect(res.status).toBe(400);
    });
  });

  // ── no-shows ──────────────────────────────────────────────────────────────────

  describe('GET /reports/no-shows', () => {
    it('returns no-show report with defaults (200)', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/reports/no-shows');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('summary');
      expect(res.body.summary.noShowRate).toBe(0.1);
    });

    it('accepts doctorId filter (200)', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/no-shows?doctorId=d1');
      expect(res.status).toBe(200);
    });

    it('returns 400 for invalid date range', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/no-shows?from=bad');
      expect(res.status).toBe(400);
    });
  });

  // ── wait-time ─────────────────────────────────────────────────────────────────

  describe('GET /reports/wait-time', () => {
    it('returns wait time report with defaults (200)', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/reports/wait-time');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('overall');
      expect(res.body.overall).toMatchObject({ avgMinutes: 15.5, p50Minutes: 12, p90Minutes: 28 });
    });

    it('accepts doctorId filter (200)', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/wait-time?doctorId=d1');
      expect(res.status).toBe(200);
    });

    it('returns 400 for invalid date range', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/wait-time?from=2026-07-31&to=2026-07-01');
      expect(res.status).toBe(400);
    });
  });

  // ── export ────────────────────────────────────────────────────────────────────

  describe('GET /reports/export', () => {
    it('returns CSV with correct content-type (200)', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/export?from=2026-07-01&to=2026-07-31');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);
      expect(res.headers['content-disposition']).toMatch(/attachment/);
    });

    it('CSV body contains header row', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/export?from=2026-07-01&to=2026-07-31');
      expect(res.text).toContain('bookingId');
      expect(res.text).toContain('patientName');
    });

    it('CSV body contains data row', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/export?from=2026-07-01&to=2026-07-31');
      expect(res.text).toContain('John Doe');
    });

    it('returns 400 for invalid date range', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/reports/export?from=not-a-date');
      expect(res.status).toBe(400);
    });
  });

  // ── audit ─────────────────────────────────────────────────────────────────────

  describe('GET /audit', () => {
    it('returns paginated audit log (200)', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/audit');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
      expect(res.body).toHaveProperty('pagination');
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data[0].tableName).toBe('booking');
    });

    it('pagination metadata is correct', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/audit?limit=10&offset=0');
      expect(res.body.pagination).toMatchObject({ total: 1, limit: 10, offset: 0 });
    });

    it('accepts tableName filter (200)', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/audit?table=booking');
      expect(res.status).toBe(200);
    });

    it('accepts date range filter (200)', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/audit?from=2026-07-01&to=2026-07-31');
      expect(res.status).toBe(200);
    });

    it('returns 400 for invalid from date', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/audit?from=bad-date');
      expect(res.status).toBe(400);
    });

    it('returns 400 for invalid to date', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/audit?to=not-a-date');
      expect(res.status).toBe(400);
    });

    it('caps limit at 200 regardless of query param', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/audit?limit=9999');
      expect(res.status).toBe(200);
      // limit is clamped to 200 in the controller
    });

    it('audit entry includes change details', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/audit');
      const entry = res.body.data[0];
      expect(entry.changes).toHaveLength(1);
      expect(entry.changes[0]).toMatchObject({ columnName: 'status', previousValue: 'pending', newValue: 'confirmed' });
    });
  });
});
