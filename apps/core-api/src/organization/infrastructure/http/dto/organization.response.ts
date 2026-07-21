export interface OrganizationResponse {
  id:                string;
  slug:              string;
  name:              string;
  brandingJson:      Record<string, unknown> | null;
  senderDisplayName: string | null;
  createdAt:         string;
  updatedAt:         string;
}

export interface SetupStatusResponse {
  setupRequired: boolean;
}

export interface DashboardStatsResponse {
  totalOrganizations: number;
  totalMembers:       number;
  [key: string]:      unknown;
}

export interface PaginatedOrgsResponse {
  data:  OrganizationResponse[];
  total: number;
  page:  number;
  limit: number;
}
