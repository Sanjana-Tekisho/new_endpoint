import { describe, it, expect, vi } from 'vitest';
import { DrizzlePrincipalRepository } from '../drizzle-principal.repository.js';
import type { DrizzleService } from '../../../../shared-kernel/infrastructure/persistence/drizzle.service.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Builds a fake Drizzle fluent chain whose `.limit()` resolves with the
 * given `terminalResult`.
 */
function makeChain(terminalResult: unknown[] = []) {
  const chain: Record<string, unknown> = {};
  for (const m of ['from', 'innerJoin', 'where']) {
    chain[m] = vi.fn().mockReturnValue(chain);
  }
  chain['limit'] = vi.fn().mockResolvedValue(terminalResult);
  return chain;
}

function makeDrizzle(terminalResult: unknown[] = []) {
  const chain = makeChain(terminalResult);
  const db = {
    select: vi.fn().mockReturnValue(chain),
  };
  return { db } as unknown as DrizzleService;
}

function makeRow(overrides: Record<string, unknown> = {}) {
  return {
    userId: 'user-1',
    organisationId: 'org-1',
    roleName: 'ADMIN',
    firstName: 'Jane',
    lastName: 'Doe',
    email: 'jane@example.com',
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('DrizzlePrincipalRepository — unit', () => {
  describe('resolveFromSub', () => {
    it('returns null when no user_role row is found', async () => {
      const drizzle = makeDrizzle([]);
      const repo = new DrizzlePrincipalRepository(drizzle);
      const result = await repo.resolveFromSub('unknown-sub');
      expect(result).toBeNull();
    });

    it('returns principal with organizationId null for SUPER_ADMIN', async () => {
      const drizzle = makeDrizzle([makeRow({ roleName: 'SUPER_ADMIN', organisationId: 'org-1' })]);
      const repo = new DrizzlePrincipalRepository(drizzle);
      const result = await repo.resolveFromSub('admin-sub');
      expect(result).not.toBeNull();
      expect(result!.role).toBe('SUPER_ADMIN');
      expect(result!.organizationId).toBeNull();
    });

    it('returns principal with organizationId set for ADMIN role', async () => {
      const drizzle = makeDrizzle([makeRow({ roleName: 'ADMIN', organisationId: 'org-abc' })]);
      const repo = new DrizzlePrincipalRepository(drizzle);
      const result = await repo.resolveFromSub('admin-sub');
      expect(result).not.toBeNull();
      expect(result!.role).toBe('ADMIN');
      expect(result!.organizationId).toBe('org-abc');
    });

    it('builds username from firstName and lastName', async () => {
      const drizzle = makeDrizzle([makeRow({ firstName: 'John', lastName: 'Smith' })]);
      const repo = new DrizzlePrincipalRepository(drizzle);
      const result = await repo.resolveFromSub('sub');
      expect(result!.username).toBe('John Smith');
    });

    it('uses only firstName when lastName is null', async () => {
      const drizzle = makeDrizzle([makeRow({ firstName: 'Alice', lastName: null })]);
      const repo = new DrizzlePrincipalRepository(drizzle);
      const result = await repo.resolveFromSub('sub');
      expect(result!.username).toBe('Alice');
    });

    it('returns null username when both firstName and lastName are null', async () => {
      const drizzle = makeDrizzle([makeRow({ firstName: null, lastName: null })]);
      const repo = new DrizzlePrincipalRepository(drizzle);
      const result = await repo.resolveFromSub('sub');
      expect(result!.username).toBeNull();
    });

    it('returns null username when firstName and lastName are empty strings', async () => {
      const drizzle = makeDrizzle([makeRow({ firstName: '', lastName: '' })]);
      const repo = new DrizzlePrincipalRepository(drizzle);
      const result = await repo.resolveFromSub('sub');
      expect(result!.username).toBeNull();
    });

    it('sets email to null when row.email is null', async () => {
      const drizzle = makeDrizzle([makeRow({ email: null })]);
      const repo = new DrizzlePrincipalRepository(drizzle);
      const result = await repo.resolveFromSub('sub');
      expect(result!.email).toBeNull();
    });

    it('passes the sub value to the where clause via db.select', async () => {
      const chain = makeChain([makeRow()]);
      const db = { select: vi.fn().mockReturnValue(chain) };
      const drizzle = { db } as unknown as DrizzleService;
      const repo = new DrizzlePrincipalRepository(drizzle);
      await repo.resolveFromSub('my-sub');
      // db.select must have been called (chain is called once per query)
      expect(db.select).toHaveBeenCalledTimes(1);
      // The `where` step in the chain must have been called
      expect(chain['where']).toHaveBeenCalled();
    });

    it('sets subscriptionStatus to ACTIVE', async () => {
      const drizzle = makeDrizzle([makeRow()]);
      const repo = new DrizzlePrincipalRepository(drizzle);
      const result = await repo.resolveFromSub('sub');
      expect(result!.subscriptionStatus).toBe('ACTIVE');
    });

    it('returns the userId from the row', async () => {
      const drizzle = makeDrizzle([makeRow({ userId: 'u-999' })]);
      const repo = new DrizzlePrincipalRepository(drizzle);
      const result = await repo.resolveFromSub('sub');
      expect(result!.userId).toBe('u-999');
    });
  });
});
