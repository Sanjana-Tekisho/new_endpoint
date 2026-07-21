import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Reflector } from '@nestjs/core';
import { RbacGuard } from './infrastructure/rbac.guard.js';
import { Controller, Get, Module } from '@nestjs/common';
import { RequireRoles } from './infrastructure/rbac.guard.js';
import type { Principal } from './domain/principal.js';
import supertest from 'supertest';

const adminPrincipal: Principal       = { userId: 'u1', organizationId: 'org-1', role: 'ADMIN',       username: null, email: null };
const maintainerPrincipal: Principal  = { userId: 'u2', organizationId: 'org-1', role: 'MAINTAINER',  username: null, email: null };
const superAdminPrincipal: Principal  = { userId: 'u3', organizationId: null,    role: 'SUPER_ADMIN', username: null, email: null };
const memberPrincipal: Principal      = { userId: 'u4', organizationId: 'org-1', role: 'MEMBER',      username: null, email: null };

// Stub controller to test role enforcement end-to-end
@Controller('test')
class TestController {
  @Get('admin-only')
  @RequireRoles('ADMIN')
  adminOnly() { return { ok: true }; }

  @Get('maintainer-only')
  @RequireRoles('MAINTAINER')
  maintainerOnly() { return { ok: true }; }

  @Get('admin-or-maintainer')
  @RequireRoles('ADMIN', 'MAINTAINER')
  adminOrMaintainer() { return { ok: true }; }

  @Get('public')
  publicEndpoint() { return { ok: true }; }
}

@Module({ controllers: [TestController] })
class TestModule {}

async function buildApp(principal: Principal): Promise<NestFastifyApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [TestModule] }).compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  app.useGlobalGuards(new RbacGuard(new Reflector()));
  app.getHttpAdapter().getInstance().addHook('onRequest', async (req: unknown) => {
    (req as Record<string, unknown>)['user'] = principal;
  });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

describe('RbacGuard — HTTP integration', () => {
  let adminApp: NestFastifyApplication;
  let maintainerApp: NestFastifyApplication;
  let superAdminApp: NestFastifyApplication;
  let memberApp: NestFastifyApplication;


  beforeAll(async () => {
    [adminApp, maintainerApp, superAdminApp, memberApp] = await Promise.all([
      buildApp(adminPrincipal),
      buildApp(maintainerPrincipal),
      buildApp(superAdminPrincipal),
      buildApp(memberPrincipal),
    ]);
  });

  afterAll(async () => {
    await Promise.all([adminApp.close(), maintainerApp.close(), superAdminApp.close(), memberApp.close()]);
  });

  it('ADMIN can access admin-only route', async () => {
    const res = await supertest(adminApp.getHttpServer()).get('/test/admin-only');
    expect(res.status).toBe(200);
  });

  it('MEMBER cannot access admin-only route', async () => {
    const res = await supertest(memberApp.getHttpServer()).get('/test/admin-only');
    expect(res.status).toBe(403);
  });

  it('MAINTAINER can access maintainer-only route', async () => {
    const res = await supertest(maintainerApp.getHttpServer()).get('/test/maintainer-only');
    expect(res.status).toBe(200);
  });

  it('ADMIN cannot access maintainer-only route', async () => {
    const res = await supertest(adminApp.getHttpServer()).get('/test/maintainer-only');
    expect(res.status).toBe(403);
  });

  it('SUPER_ADMIN can access admin-only route', async () => {
    const res = await supertest(superAdminApp.getHttpServer()).get('/test/admin-only');
    expect(res.status).toBe(200);
  });

  it('SUPER_ADMIN can access maintainer-only route', async () => {
    const res = await supertest(superAdminApp.getHttpServer()).get('/test/maintainer-only');
    expect(res.status).toBe(200);
  });

  it('both ADMIN and MAINTAINER can access shared route', async () => {
    const [r1, r2] = await Promise.all([
      supertest(adminApp.getHttpServer()).get('/test/admin-or-maintainer'),
      supertest(maintainerApp.getHttpServer()).get('/test/admin-or-maintainer'),
    ]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
  });

  it('MEMBER cannot access admin-or-maintainer route', async () => {
    const res = await supertest(memberApp.getHttpServer()).get('/test/admin-or-maintainer');
    expect(res.status).toBe(403);
  });

  it('any role can access public endpoint (no @RequireRoles)', async () => {
    const [r1, r2, r3, r4] = await Promise.all([
      supertest(adminApp.getHttpServer()).get('/test/public'),
      supertest(maintainerApp.getHttpServer()).get('/test/public'),
      supertest(superAdminApp.getHttpServer()).get('/test/public'),
      supertest(memberApp.getHttpServer()).get('/test/public'),
    ]);
    expect([r1.status, r2.status, r3.status, r4.status]).toEqual([200, 200, 200, 200]);
  });
});
