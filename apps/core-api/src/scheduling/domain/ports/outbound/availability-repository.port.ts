import type { Result, DomainError } from '../../../../shared-kernel/domain/result.js';

export interface AvailabilityScheduleDto {
  id: string;
  organizationId: string;
  ownerUserId: string;
  name: string;
  timezone: string;
  isDefault: boolean;
  rules: Array<{ id: string; dayOfWeek: number; startTime: string; endTime: string }>;
  createdAt: Date;
  updatedAt: Date;
}

export type OverrideType = 'leave' | 'training' | 'personal' | 'admin' | 'other';
export type LeaveType   = 'sick_leave' | 'annual_leave' | 'emergency' | 'conference' | 'other';
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface AvailabilityOverrideDto {
  id: string;
  organizationId: string;
  ownerUserId: string;
  date: Date;
  available: boolean;
  startTime: string | null;
  endTime: string | null;
  overrideType: OverrideType;
  reason: string | null;
  createdAt: Date;
}

export interface LeaveRequestDto {
  leaveGroupId: string;
  doctorUserId: string;
  organisationId: string;
  startDate: Date;
  endDate: Date;
  leaveType: LeaveType;
  reason: string | null;
  leaveStatus: LeaveStatus;
  approvedBy: string | null;
  approvedAt: Date | null;
  createdAt: Date;
  createdBy: string;
}

export interface CreateLeaveInput {
  doctorUserId: string;
  organisationId: string;
  doctorDepartmentId: string;
  startDate: Date;
  endDate: Date;
  leaveType: LeaveType;
  reason?: string;
  requestedByUserId: string;
}

export interface UpdateLeaveStatusInput {
  leaveStatus: LeaveStatus;
  approvedByUserId?: string;
  updatedByUserId: string;
  doctorUserId: string;
}

export interface ListLeaveParams {
  organisationId: string;
  doctorUserId?: string;
  leaveStatus?: LeaveStatus;
  from?: Date;
  to?: Date;
}

export interface CreateScheduleInput {
  ownerUserId: string;
  organizationId: string;
  name: string;
  timezone: string;
  isDefault: boolean;
  rules: Array<{ dayOfWeek: number; startTime: string; endTime: string }>;
}

export interface CreateOverrideInput {
  ownerUserId: string;
  organizationId: string;
  date: Date;
  available: boolean;
  startTime?: string | null;
  endTime?: string | null;
  overrideType?: OverrideType;
  reason?: string | null;
}

export interface OpenSlot {
  readonly id: string;
  readonly date: Date;
  readonly startTime: string;
  readonly endTime: string;
  readonly doctorDepartmentId: string;
}

export interface FindOpenSlotsParams {
  readonly doctorUserId: string;
  readonly organizationId: string;
  readonly dateFrom: Date;
  readonly dateTo: Date;
}

export interface PublishedSlot {
  readonly slotId: string;
  readonly date: Date;
  readonly startTime: string;
  readonly endTime: string;
  readonly doctor: { id: string; name: string };
  readonly department: { id: string; name: string } | null;
}

export interface FindPublishedSlotsParams {
  readonly organisationId: string;
  readonly from: Date;
  readonly to: Date;
  readonly doctorId?: string;
  readonly departmentId?: string;
}

export interface CalendarSlotEntry {
  readonly slotId: string;
  readonly date: Date;
  readonly startTime: string;
  readonly endTime: string;
  readonly isAvailable: boolean;
  readonly doctorId: string;
  readonly doctorName: string;
  readonly departmentId: string | null;
  readonly departmentName: string | null;
  readonly bookingId: string | null;
  readonly patientName: string | null;
  readonly bookingStatus: string | null;
}

export interface GetCalendarParams {
  readonly organisationId: string;
  readonly from: Date;
  readonly to: Date;
  readonly doctorId?: string;
  readonly departmentId?: string;
}

export interface ReceptionSlotEntry {
  readonly slotId:         string;
  readonly date:           Date;
  readonly startTime:      string;
  readonly endTime:        string;
  readonly isAvailable:    boolean;
  readonly doctorId:       string;
  readonly doctorName:     string;
  readonly departmentId:   string | null;
  readonly departmentName: string | null;
  // booking fields (null when slot is unbooked)
  readonly bookingId:      string | null;
  readonly bookingStatus:  string | null;
  readonly source:         string | null;
  readonly concern:        string | null;
  readonly checkedInAt:    Date | null;
  readonly isVisited:      boolean | null;
  // patient fields
  readonly patientId:      string | null;
  readonly patientName:    string | null;
  readonly patientPhone:   string | null;
  // queue fields (null when not yet checked in)
  readonly queueEntryId:   string | null;
  readonly queuePosition:  number | null;
  readonly queueStatus:    string | null;
  readonly calledAt:       Date | null;
}

export interface GetReceptionDayParams {
  readonly organisationId: string;
  readonly date:           Date;
  readonly doctorId?:      string;      // filters by doctor.id (PK)
  readonly doctorUserId?:  string;      // filters by doctor.userId (user account UUID)
  readonly departmentId?:  string;
}

export interface AvailabilityRepositoryPort {
  findOpenSlots(params: FindOpenSlotsParams): Promise<OpenSlot[]>;
  findPublishedSlots(params: FindPublishedSlotsParams): Promise<PublishedSlot[]>;
  getCalendarView(params: GetCalendarParams): Promise<CalendarSlotEntry[]>;
  getReceptionDayView(params: GetReceptionDayParams): Promise<ReceptionSlotEntry[]>;
  listSchedules(organizationId: string, ownerUserId: string): Promise<AvailabilityScheduleDto[]>;
  findSchedule(id: string, organizationId: string): Promise<AvailabilityScheduleDto | null>;
  createSchedule(input: CreateScheduleInput): Promise<Result<AvailabilityScheduleDto, DomainError>>;
  updateSchedule(id: string, organizationId: string, patch: Partial<Pick<CreateScheduleInput, 'name' | 'timezone' | 'isDefault' | 'rules'>>): Promise<Result<AvailabilityScheduleDto, DomainError>>;
  deleteSchedule(id: string, organizationId: string): Promise<Result<void, DomainError>>;
  listRules(scheduleId: string, organizationId: string): Promise<AvailabilityScheduleDto['rules'] | null>;
  addRule(scheduleId: string, organizationId: string, rule: { dayOfWeek: number; startTime: string; endTime: string }): Promise<Result<{ id: string; dayOfWeek: number; startTime: string; endTime: string }, DomainError>>;
  removeRule(scheduleId: string, organizationId: string, ruleId: string): Promise<Result<void, DomainError>>;
  listOverrides(organizationId: string, ownerUserId: string): Promise<AvailabilityOverrideDto[]>;
  createOverride(input: CreateOverrideInput): Promise<Result<AvailabilityOverrideDto, DomainError>>;
  deleteOverride(id: string, organizationId: string): Promise<Result<void, DomainError>>;
  listLeave(params: ListLeaveParams): Promise<LeaveRequestDto[]>;
  createLeave(input: CreateLeaveInput): Promise<LeaveRequestDto>;
  updateLeaveStatus(leaveGroupId: string, organisationId: string, input: UpdateLeaveStatusInput): Promise<LeaveRequestDto | null>;
  cancelLeave(leaveGroupId: string, organisationId: string, updatedByUserId: string, doctorUserId: string): Promise<LeaveRequestDto | null>;
}

export const AVAILABILITY_REPOSITORY_PORT = Symbol('AvailabilityRepositoryPort');
