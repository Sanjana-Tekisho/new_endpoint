export type DayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export type ClosureType = 'public_holiday' | 'emergency' | 'scheduled';

export interface OperatingHours {
  id: string;
  organisationId: string;
  dayOfWeek: DayOfWeek;
  opensAt: string;
  closesAt: string;
  isActive: boolean;
}

export interface LocationClosure {
  id: string;
  organisationId: string;
  date: Date;
  reason: string | null;
  closureType: ClosureType;
  createdAt: Date;
}

export interface LocationBreakHours {
  id: string;
  organisationId: string;
  dayOfWeek: DayOfWeek;
  startsAt: string;
  endsAt: string;
  label: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date | null;
}
