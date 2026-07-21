import type { DayOfWeek, ClosureType } from '../../../domain/model/operating-hours.js';

export interface OperatingHoursResponse {
  id: string;
  organisationId: string;
  dayOfWeek: DayOfWeek;
  opensAt: string;
  closesAt: string;
  isActive: boolean;
}

export interface LocationClosureResponse {
  id: string;
  organisationId: string;
  date: string;
  reason: string | null;
  closureType: ClosureType;
  createdAt: string;
}

export interface LocationBreakHoursResponse {
  id: string;
  organisationId: string;
  dayOfWeek: DayOfWeek;
  startsAt: string;
  endsAt: string;
  label: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}
