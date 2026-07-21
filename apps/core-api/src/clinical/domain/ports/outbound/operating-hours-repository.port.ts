import type { OperatingHours, LocationClosure, LocationBreakHours } from '../../model/operating-hours.js';

export interface UpsertOperatingHoursInput {
  organisationId: string;
  dayOfWeek: OperatingHours['dayOfWeek'];
  opensAt: string;
  closesAt: string;
  requestedByUserId: string;
}

export interface CreateClosureInput {
  organisationId: string;
  date: Date;
  reason?: string;
  closureType: LocationClosure['closureType'];
  requestedByUserId: string;
}

export interface CreateBreakHoursInput {
  organisationId: string;
  dayOfWeek: OperatingHours['dayOfWeek'];
  startsAt: string;
  endsAt: string;
  label?: string;
  requestedByUserId: string;
}

export interface UpdateBreakHoursInput {
  startsAt?: string;
  endsAt?: string;
  label?: string | null;
  requestedByUserId: string;
}

export interface OperatingHoursRepositoryPort {
  listByLocation(organisationId: string): Promise<OperatingHours[]>;
  upsertDay(input: UpsertOperatingHoursInput): Promise<OperatingHours>;
  listClosures(organisationId: string, from?: Date, to?: Date): Promise<LocationClosure[]>;
  createClosure(input: CreateClosureInput): Promise<LocationClosure>;
  deleteClosure(closureId: string, organisationId: string): Promise<void>;

  // Break hours
  listBreakHours(organisationId: string, dayOfWeek?: OperatingHours['dayOfWeek']): Promise<LocationBreakHours[]>;
  createBreakHours(input: CreateBreakHoursInput): Promise<LocationBreakHours>;
  updateBreakHours(id: string, organisationId: string, input: UpdateBreakHoursInput): Promise<LocationBreakHours | null>;
  deleteBreakHours(id: string, organisationId: string): Promise<void>;
}

export const OPERATING_HOURS_REPOSITORY_PORT = Symbol('OperatingHoursRepositoryPort');
