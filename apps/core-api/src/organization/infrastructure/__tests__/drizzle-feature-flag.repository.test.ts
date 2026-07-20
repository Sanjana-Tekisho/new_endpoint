import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DrizzleFeatureFlagRepository } from '../persistence/drizzle-feature-flag.repository.js';
import type { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Builds a fake Drizzle fluent chain.  The terminal method resolves with
 * `terminalResult` so each `db.select()` call can be configured individually.
 */
function makeChain(terminalResult: unknown[] = []) {
  const chain: Record<string, unknown> = {};
  for (const m of ['from', 'innerJoin', 'where']) {
    chain[m] = vi.fn().mockReturnValue(chain);
  }
  chain['limit'] = vi.fn().mockResolvedValue(terminalResult);
  chain['returning'] = vi.fn().mockResolvedValue(terminalResult);
  // Drizzle builders implement .then() so they are directly awaitable without .limit()
  chain['then'] = (
    resolve: (v: unknown) => unknown,
    reject: (e: unknown) => unknown,
  ) => Promise.resolve(terminalResult).then(resolve, reject);
  return chain;
}

function makeDrizzle(selectChains: ReturnType<typeof makeChain>[] = []) {
  let callIndex = 0;
  const db = {
    select: vi.fn(() => {
      const chain = selectChains[callIndex] ?? makeChain([]);
      callIndex++;
      return chain;
    }),
    insert: vi.fn().mockReturnValue({
      values: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ id: 'perm-new' }]),
      }),
    }),
    update: vi.fn().mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([makeFlagRow()]),
        }),
      }),
    }),
    delete: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    }),
  };
  return { db } as unknown as DrizzleService;
}

function makeFlagRow(overrides: Record<string, unknown> = {}) {
  return {
    rpId: 'rp-1',
    feature: 'dark_mode',
    enabled: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-02'),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('DrizzleFeatureFlagRepository — unit', () => {
  describe('listByOrg', () => {
    it('returns empty array when no rows', async () => {
      const drizzle = makeDrizzle([makeChain([])]);
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.listByOrg('org-1');
      expect(result).toEqual([]);
    });

    it('maps rows to FeatureFlag domain objects', async () => {
      const row = makeFlagRow();
      const drizzle = makeDrizzle([makeChain([row])]);
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.listByOrg('org-1');
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: 'rp-1',
        organizationId: 'org-1',
        key: 'dark_mode',
        enabled: true,
        payload: {},
      });
      expect(result[0]!.createdAt).toEqual(new Date('2026-01-01'));
    });

    it('deduplicates rows with the same feature name', async () => {
      const rows = [
        makeFlagRow({ rpId: 'rp-1' }),
        makeFlagRow({ rpId: 'rp-2' }), // same feature 'dark_mode'
        makeFlagRow({ rpId: 'rp-3', feature: 'beta_ui' }),
      ];
      const drizzle = makeDrizzle([makeChain(rows)]);
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.listByOrg('org-1');
      expect(result).toHaveLength(2);
      expect(result.map((f) => f.key)).toEqual(['dark_mode', 'beta_ui']);
    });
  });

  describe('findByKey', () => {
    it('returns null when no row found', async () => {
      const drizzle = makeDrizzle([makeChain([])]);
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.findByKey('org-1', 'missing_flag');
      expect(result).toBeNull();
    });

    it('returns the FeatureFlag when a row is found', async () => {
      const row = makeFlagRow({ feature: 'my_flag' });
      const drizzle = makeDrizzle([makeChain([row])]);
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.findByKey('org-1', 'my_flag');
      expect(result).not.toBeNull();
      expect(result!.key).toBe('my_flag');
      expect(result!.enabled).toBe(true);
      expect(result!.organizationId).toBe('org-1');
    });
  });

  describe('upsert', () => {
    it('returns err(NotFoundError) when no anchor user_role exists', async () => {
      // findAnchorUserRoleId → [] (no user_role)
      const drizzle = makeDrizzle([makeChain([])]);
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.upsert('org-1', 'dark_mode', true, {});
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('NOT_FOUND');
      }
    });

    it('inserts a new role_permission when none exists for the anchor', async () => {
      const anchorChain = makeChain([{ id: 'anchor-ur-1' }]); // findAnchorUserRoleId
      const permChain = makeChain([{ id: 'perm-1' }]);         // findOrCreatePermission (existing)
      const existingRpChain = makeChain([]);                    // no existing role_permission

      const insertedRow = {
        id: 'rp-new',
        permissionId: 'perm-1',
        userRoleId: 'anchor-ur-1',
        isActive: true,
        createdAt: new Date('2026-01-01'),
        updatedAt: null,
        createdBy: 'anchor-ur-1',
        updatedBy: null,
      };
      const db = {
        select: vi.fn()
          .mockReturnValueOnce(anchorChain)
          .mockReturnValueOnce(permChain)
          .mockReturnValueOnce(existingRpChain),
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([insertedRow]),
          }),
        }),
        update: vi.fn(),
        delete: vi.fn(),
      };
      const drizzle = { db } as unknown as DrizzleService;
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.upsert('org-1', 'dark_mode', true, {});
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.key).toBe('dark_mode');
        expect(result.value.enabled).toBe(true);
      }
      expect(db.insert).toHaveBeenCalled();
      expect(db.update).not.toHaveBeenCalled();
    });

    it('updates is_active on an existing role_permission', async () => {
      const anchorChain = makeChain([{ id: 'anchor-ur-1' }]);
      const permChain = makeChain([{ id: 'perm-1' }]);
      const existingRpChain = makeChain([{ id: 'rp-existing' }]);

      const updatedRow = {
        id: 'rp-existing',
        permissionId: 'perm-1',
        userRoleId: 'anchor-ur-1',
        isActive: false,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
        createdBy: 'anchor-ur-1',
        updatedBy: 'anchor-ur-1',
      };
      const updateReturning = vi.fn().mockResolvedValue([updatedRow]);
      const db = {
        select: vi.fn()
          .mockReturnValueOnce(anchorChain)
          .mockReturnValueOnce(permChain)
          .mockReturnValueOnce(existingRpChain),
        insert: vi.fn(),
        update: vi.fn().mockReturnValue({
          set: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({ returning: updateReturning }),
          }),
        }),
        delete: vi.fn(),
      };
      const drizzle = { db } as unknown as DrizzleService;
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.upsert('org-1', 'dark_mode', false, {});
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.enabled).toBe(false);
      }
      expect(db.update).toHaveBeenCalled();
      expect(db.insert).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('returns err(NotFoundError) when permission does not exist', async () => {
      // First select (permission) → [] (not found)
      const drizzle = makeDrizzle([makeChain([])]);
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.delete('org-1', 'missing_flag');
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('NOT_FOUND');
      }
    });

    it('returns err(NotFoundError) when org has no active user_roles', async () => {
      const permChain = makeChain([{ id: 'perm-1' }]); // permission found
      const userRoleChain = makeChain([]);               // no active user_roles

      const db = {
        select: vi.fn()
          .mockReturnValueOnce(permChain)
          .mockReturnValueOnce(userRoleChain),
        delete: vi.fn(),
        insert: vi.fn(),
        update: vi.fn(),
      };
      const drizzle = { db } as unknown as DrizzleService;
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.delete('org-1', 'dark_mode');
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('NOT_FOUND');
      }
    });

    it('returns ok(undefined) on successful delete', async () => {
      const permChain = makeChain([{ id: 'perm-1' }]);
      const userRoleChain = makeChain([{ id: 'ur-1' }, { id: 'ur-2' }]);

      const deleteWhere = vi.fn().mockResolvedValue(undefined);
      const db = {
        select: vi.fn()
          .mockReturnValueOnce(permChain)
          .mockReturnValueOnce(userRoleChain),
        delete: vi.fn().mockReturnValue({ where: deleteWhere }),
        insert: vi.fn(),
        update: vi.fn(),
      };
      const drizzle = { db } as unknown as DrizzleService;
      const repo = new DrizzleFeatureFlagRepository(drizzle);
      const result = await repo.delete('org-1', 'dark_mode');
      expect(result.ok).toBe(true);
      expect(deleteWhere).toHaveBeenCalled();
    });
  });
});
