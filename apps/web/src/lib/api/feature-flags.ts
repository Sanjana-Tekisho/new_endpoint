import { api } from './client.js';

export interface FeatureFlagDto {
  id: string;
  key: string;
  enabled: boolean;
  payload: unknown;
  createdAt: string;
  updatedAt: string;
}

export const listFeatureFlags = () => api.get<FeatureFlagDto[]>('/feature-flags');
export const upsertFeatureFlag = (
  key: string,
  p: { enabled: boolean; payload?: unknown },
) => api.put<FeatureFlagDto>(`/feature-flags/${key}`, p);
export const deleteFeatureFlag = (key: string) => api.delete(`/feature-flags/${key}`);

// Super admin — manage flags for any org
export const listOrgFeatureFlags = (orgId: string) =>
  api.get<FeatureFlagDto[]>(`/admin/organizations/${orgId}/feature-flags`);
export const upsertOrgFeatureFlag = (
  orgId: string,
  key: string,
  p: { enabled: boolean; payload?: unknown },
) => api.put<FeatureFlagDto>(`/admin/organizations/${orgId}/feature-flags/${key}`, p);
