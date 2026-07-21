export type LeaveType   = 'sick_leave' | 'annual_leave' | 'emergency' | 'conference' | 'other';
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface DoctorLeave {
  id: string;
  doctorId: string;
  organisationId: string;
  startDate: Date;
  endDate: Date;
  leaveType: LeaveType;
  reason: string | null;
  status: LeaveStatus;
  approvedBy: string | null;
  approvedAt: Date | null;
  createdAt: Date;
  createdBy: string;
  updatedAt: Date | null;
  updatedBy: string | null;
}
