import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MembershipResolver } from '../membership-resolver.service.js';
import type { PrincipalRepositoryPort } from '../../domain/ports/outbound/principal-repository.port.js';
import type { Principal } from '../../domain/principal.js';

function makePrincipalRepo(): PrincipalRepositoryPort {
  return { resolveFromSub: vi.fn().mockResolvedValue(null) };
}

function makePrincipal(overrides: Partial<Principal> = {}): Principal {
  return {
    userId: 'user-xyz',
    organizationId: 'org-abc',
    role: 'ADMIN',
    subscriptionStatus: 'ACTIVE',
    username: 'Jane Doe',
    email: 'jane@example.com',
    ...overrides,
  };
}

describe('MembershipResolver', () => {
  let principalRepo: PrincipalRepositoryPort;
  let resolver: MembershipResolver;

  beforeEach(() => {
    principalRepo = makePrincipalRepo();
    resolver = new MembershipResolver(principalRepo);
  });

  it('returns null when principalRepo returns null', async () => {
    vi.mocked(principalRepo.resolveFromSub).mockResolvedValue(null);
    const result = await resolver.resolveFromSub('unknown-sub');
    expect(result).toBeNull();
  });

  it('passes through the principal returned by principalRepo', async () => {
    const principal = makePrincipal();
    vi.mocked(principalRepo.resolveFromSub).mockResolvedValue(principal);
    const result = await resolver.resolveFromSub('user-xyz');
    expect(result).toBe(principal);
  });

  it('calls principalRepo.resolveFromSub with the correct sub argument', async () => {
    await resolver.resolveFromSub('my-sub');
    expect(principalRepo.resolveFromSub).toHaveBeenCalledWith('my-sub');
    expect(principalRepo.resolveFromSub).toHaveBeenCalledTimes(1);
  });

  it('works for SUPER_ADMIN principal (organizationId is null)', async () => {
    const superAdmin = makePrincipal({ role: 'SUPER_ADMIN', organizationId: null });
    vi.mocked(principalRepo.resolveFromSub).mockResolvedValue(superAdmin);
    const result = await resolver.resolveFromSub('admin-sub');
    expect(result).not.toBeNull();
    expect(result!.role).toBe('SUPER_ADMIN');
    expect(result!.organizationId).toBeNull();
  });

  it('works for ADMIN principal with organizationId set', async () => {
    const admin = makePrincipal({ role: 'ADMIN', organizationId: 'org-xyz' });
    vi.mocked(principalRepo.resolveFromSub).mockResolvedValue(admin);
    const result = await resolver.resolveFromSub('admin-sub');
    expect(result).not.toBeNull();
    expect(result!.role).toBe('ADMIN');
    expect(result!.organizationId).toBe('org-xyz');
  });
});
