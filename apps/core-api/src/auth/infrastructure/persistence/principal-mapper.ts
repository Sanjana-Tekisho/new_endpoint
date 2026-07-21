import type { MemberRole } from '../../../organization/domain/model/org-member.js';
import type { Principal } from '../../domain/principal.js';

export function mapRowToPrincipal(row: {
  userId: string;
  organisationId: string | null;
  roleName: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
}): Principal {
  const role = (row.roleName ?? 'ADMIN') as MemberRole;
  const username = [row.firstName, row.lastName].filter(Boolean).join(' ').trim() || null;
  return {
    userId:         row.userId,
    organizationId: role === 'SUPER_ADMIN' ? null : row.organisationId,
    role,
    username,
    email:          row.email ?? null,
  };
}
