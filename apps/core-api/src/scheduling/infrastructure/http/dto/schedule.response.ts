export interface RuleResponse {
  id:         string;
  dayOfWeek:  number;
  startTime:  string;
  endTime:    string;
}

export interface ScheduleResponse {
  id:            string;
  organizationId: string;
  ownerUserId:   string;
  name:          string;
  timezone:      string;
  isDefault:     boolean;
  rules:         RuleResponse[];
  createdAt:     string;
  updatedAt:     string;
}

export interface OverrideResponse {
  id:            string;
  organizationId: string;
  ownerUserId:   string;
  date:          string;
  available:     boolean;
  startTime:     string | null;
  endTime:       string | null;
  reason:        string | null;
  createdAt:     string;
}
