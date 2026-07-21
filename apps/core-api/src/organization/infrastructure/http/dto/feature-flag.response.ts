export interface FeatureFlagResponse {
  id:             string;
  organizationId: string;
  key:            string;
  enabled:        boolean;
  payload:        Record<string, unknown>;
  createdAt:      string;
  updatedAt:      string;
}
