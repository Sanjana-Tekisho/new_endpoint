import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Module } from '@nestjs/common';
import { NotificationConfigController } from './infrastructure/http/notification-config.controller.js';
import { NOTIFICATION_CONFIG_REPOSITORY_PORT } from './domain/ports/outbound/notification-config-repository.port.js';
import type { Principal } from '../auth/domain/principal.js';
import supertest from 'supertest';

const PRINCIPAL: Principal = { userId: 'u1', organizationId: 'org-1', role: 'MAINTAINER', subscriptionStatus: 'ACTIVE' };

const mockChannel = {
  id: 'nc1', organisationId: 'org-1', channel: 'email',
  isEnabled: true, providerType: 'sendgrid',
  providerConfig: { fromEmail: 'noreply@clinic.com' },
  createdAt: new Date().toISOString(), updatedAt: null,
};

const mockRule = {
  id: 'nr1', organisationId: 'org-1',
  eventType: 'booking_confirmation', channel: 'email',
  isEnabled: true, delayMinutes: 0, templateId: null,
  createdAt: new Date().toISOString(), updatedAt: null,
};

const mockRepo = {
  listChannels:  async () => [mockChannel],
  upsertChannel: async () => mockChannel,
  listRules:     async () => [mockRule],
  upsertRule:    async () => mockRule,
  deleteRule:    async () => undefined,
};

@Module({
  controllers: [NotificationConfigController],
  providers: [{ provide: NOTIFICATION_CONFIG_REPOSITORY_PORT, useValue: mockRepo }],
})
class NotifTestModule {}

let app: NestFastifyApplication;

async function buildApp(): Promise<NestFastifyApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [NotifTestModule] }).compile();
  const a = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  a.getHttpAdapter().getInstance().addHook('onRequest', async (req: unknown) => {
    (req as Record<string, unknown>)['user'] = PRINCIPAL;
  });
  await a.init();
  await a.getHttpAdapter().getInstance().ready();
  return a;
}

describe('NotificationConfig HTTP integration', () => {
  beforeAll(async () => { app = await buildApp(); });
  afterAll(async () => { await app.close(); });

  // ── channels ─────────────────────────────────────────────────────────────────

  it('GET /channels returns list (200)', async () => {
    const res = await supertest(app.getHttpServer()).get('/api/v1/notifications/channels');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].channel).toBe('email');
  });

  it('PUT /channels/email saves config (200)', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/channels/email')
      .send({ isEnabled: true, providerType: 'sendgrid', providerConfig: { fromEmail: 'noreply@clinic.com' } });
    expect(res.status).toBe(200);
    expect(res.body.channel).toBe('email');
    expect(res.body.isEnabled).toBe(true);
  });

  it('PUT /channels/sms disables channel (200)', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/channels/sms')
      .send({ isEnabled: false });
    expect(res.status).toBe(200);
  });

  it('PUT /channels/whatsapp with full config (200)', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/channels/whatsapp')
      .send({ isEnabled: true, providerType: 'meta_cloud', providerConfig: { phoneNumberId: '12345' } });
    expect(res.status).toBe(200);
  });

  it('PUT /channels/:channel returns 400 for invalid channel', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/channels/telegram')
      .send({ isEnabled: true });
    expect(res.status).toBe(400);
  });

  it('PUT /channels/email returns 400 when isEnabled is missing', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/channels/email')
      .send({ providerType: 'sendgrid' });
    expect(res.status).toBe(400);
  });

  it('PUT /channels/email returns 400 when isEnabled is not boolean', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/channels/email')
      .send({ isEnabled: 'yes' });
    expect(res.status).toBe(400);
  });

  // ── rules ─────────────────────────────────────────────────────────────────────

  it('GET /rules returns list (200)', async () => {
    const res = await supertest(app.getHttpServer()).get('/api/v1/notifications/rules');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].eventType).toBe('booking_confirmation');
  });

  it('PUT /rules/booking_confirmation/email saves rule (200)', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/rules/booking_confirmation/email')
      .send({ isEnabled: true });
    expect(res.status).toBe(200);
    expect(res.body.eventType).toBe('booking_confirmation');
  });

  it('PUT /rules/booking_reminder/sms with delayMinutes (200)', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/rules/booking_reminder/sms')
      .send({ isEnabled: true, delayMinutes: 1440 });
    expect(res.status).toBe(200);
  });

  it('PUT /rules/no_show_alert/whatsapp (200)', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/rules/no_show_alert/whatsapp')
      .send({ isEnabled: false });
    expect(res.status).toBe(200);
  });

  it('PUT /rules returns 400 for invalid eventType', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/rules/payment_received/email')
      .send({ isEnabled: true });
    expect(res.status).toBe(400);
  });

  it('PUT /rules returns 400 for invalid channel', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/rules/booking_confirmation/push')
      .send({ isEnabled: true });
    expect(res.status).toBe(400);
  });

  it('PUT /rules returns 400 when isEnabled missing', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/rules/booking_confirmation/email')
      .send({ delayMinutes: 30 });
    expect(res.status).toBe(400);
  });

  it('PUT /rules returns 400 for negative delayMinutes', async () => {
    const res = await supertest(app.getHttpServer())
      .put('/api/v1/notifications/rules/booking_reminder/email')
      .send({ isEnabled: true, delayMinutes: -1 });
    expect(res.status).toBe(400);
  });

  it('DELETE /rules/booking_confirmation/email returns 204', async () => {
    const res = await supertest(app.getHttpServer())
      .delete('/api/v1/notifications/rules/booking_confirmation/email');
    expect(res.status).toBe(204);
  });

  it('DELETE /rules returns 400 for invalid eventType', async () => {
    const res = await supertest(app.getHttpServer())
      .delete('/api/v1/notifications/rules/bad_event/email');
    expect(res.status).toBe(400);
  });

  it('DELETE /rules returns 400 for invalid channel', async () => {
    const res = await supertest(app.getHttpServer())
      .delete('/api/v1/notifications/rules/booking_confirmation/fax');
    expect(res.status).toBe(400);
  });
});
