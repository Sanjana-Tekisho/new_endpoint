import type { MemberRole } from '@dhp/types';

export interface Principal {
  readonly userId: string;
  readonly organizationId: string | null; // null for SUPER_ADMIN
  readonly role: MemberRole;
  readonly username: string | null;
  readonly email: string | null;
}
