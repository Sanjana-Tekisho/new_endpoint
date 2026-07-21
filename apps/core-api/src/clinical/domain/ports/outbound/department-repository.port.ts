import type { Department } from '../../model/department.js';

export interface DepartmentRepositoryPort {
  list(): Promise<Department[]>;
  findById(id: string): Promise<Department | null>;
}

export const DEPARTMENT_REPOSITORY_PORT = Symbol('DepartmentRepositoryPort');
