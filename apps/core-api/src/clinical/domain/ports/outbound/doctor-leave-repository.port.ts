import type { DoctorLeave, LeaveType, LeaveStatus } from '../../model/doctor-leave.js';

export interface CreateLeaveInput {
  doctorId: string;
  organisationId: string;
  startDate: Date;
  endDate: Date;
  leaveType: LeaveType;
  reason?: string;
  requestedByUserId: string;
}

export interface UpdateLeaveInput {
  startDate?: Date;
  endDate?: Date;
  leaveType?: LeaveType;
  reason?: string | null;
  status?: LeaveStatus;
  approvedByUserId?: string;
  requestedByUserId: string;
}

export interface ListLeaveParams {
  doctorId?: string;
  organisationId: string;
  status?: LeaveStatus;
  from?: Date;
  to?: Date;
}

export interface DoctorLeaveRepositoryPort {
  list(params: ListLeaveParams): Promise<DoctorLeave[]>;
  findById(id: string, organisationId: string): Promise<DoctorLeave | null>;
  create(input: CreateLeaveInput): Promise<DoctorLeave>;
  update(id: string, organisationId: string, input: UpdateLeaveInput): Promise<DoctorLeave | null>;
  cancel(id: string, organisationId: string, requestedByUserId: string): Promise<DoctorLeave | null>;
}

export const DOCTOR_LEAVE_REPOSITORY_PORT = Symbol('DoctorLeaveRepositoryPort');
