import type { DoctorResponse } from './doctor.response.js';
import type { DepartmentResponse } from './department.response.js';

export interface SearchResponse {
  doctors?:     DoctorResponse[];
  departments?: DepartmentResponse[];
}
