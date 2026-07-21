import type { Location } from '../../model/location.js';

export interface LocationRepositoryPort {
  list(): Promise<Location[]>;
  findById(id: string): Promise<Location | null>;
}

export const LOCATION_REPOSITORY_PORT = Symbol('LocationRepositoryPort');
