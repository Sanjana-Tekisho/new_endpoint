import type { LeaveType, LeaveStatus } from '../../../domain/model/doctor-leave.js';

export interface DoctorLeaveResponse {
  id: string;
  doctorId: string;
  organisationId: string;
  startDate: string;
  endDate: string;
  leaveType: LeaveType;
  reason: string | null;
  status: LeaveStatus;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string | null;
}
