import type { OperatingHours, LocationClosure } from '../../model/operating-hours.js';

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

export interface OperatingHoursRepositoryPort {
  listByLocation(organisationId: string): Promise<OperatingHours[]>;
  upsertDay(input: UpsertOperatingHoursInput): Promise<OperatingHours>;
  listClosures(organisationId: string, from?: Date, to?: Date): Promise<LocationClosure[]>;
  createClosure(input: CreateClosureInput): Promise<LocationClosure>;
  deleteClosure(closureId: string, organisationId: string): Promise<void>;
}

export const OPERATING_HOURS_REPOSITORY_PORT = Symbol('OperatingHoursRepositoryPort');
