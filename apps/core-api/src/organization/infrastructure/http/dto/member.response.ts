export type MemberRole   = 'SUPER_ADMIN' | 'ADMIN' | 'MAINTAINER' | 'MEMBER';
export type MemberStatus = 'INVITED' | 'ACTIVE' | 'REMOVED';

export interface MemberResponse {
  id:           string;
  userId:       string | null;
  role:         MemberRole;
  status:       MemberStatus;
  invitedEmail: string;
  createdAt:    string;
}

export interface UserProfileResponse {
  id:              string;
  organizationId:  string;
  username:        string;
  email:           string;
  timezone:        string;
  preferencesJson: Record<string, unknown>;
  createdAt:       string;
  updatedAt:       string;
}

export interface InvitePreviewResponse {
  invitedEmail:   string;
  role:           MemberRole;
  organizationId: string;
}
