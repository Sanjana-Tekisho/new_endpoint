export interface GetReportParams {
  readonly organisationId: string;
  readonly from:           Date;
  readonly to:             Date;
  readonly doctorId?:      string;
  readonly departmentId?:  string;
}

// ── Daily report ──────────────────────────────────────────────────────────────

export interface DailyReportSummary {
  totalSlots:  number;
  booked:      number;
  checkedIn:   number;
  attended:    number;
  noShow:      number;
  cancelled:   number;
  queueActive: number; // waiting + called in queue
}

export interface DailyDoctorRow {
  doctorId:   string;
  doctorName: string;
  totalSlots: number;
  booked:     number;
  checkedIn:  number;
  attended:   number;
  noShow:     number;
  cancelled:  number;
}

export interface DailyReport {
  date:     string;
  summary:  DailyReportSummary;
  byDoctor: DailyDoctorRow[];
}

// ── Doctor report ─────────────────────────────────────────────────────────────

export interface DoctorReportRow {
  doctorId:        string;
  doctorName:      string;
  departmentName:  string | null;
  totalSlots:      number;
  booked:          number;
  attended:        number;
  noShow:          number;
  cancelled:       number;
  utilizationRate: number;
  attendanceRate:  number;
  avgWaitMinutes:  number | null;
}

// ── Channel report ────────────────────────────────────────────────────────────

export interface ChannelReportRow {
  source:    string;
  total:     number;
  attended:  number;
  noShow:    number;
  cancelled: number;
}

// ── No-show / cancellation report ─────────────────────────────────────────────

export interface NoShowSummary {
  totalBooked:      number;
  noShow:           number;
  cancelled:        number;
  noShowRate:       number;
  cancellationRate: number;
}

export interface NoShowByDateRow {
  date:      string;
  booked:    number;
  noShow:    number;
  cancelled: number;
}

export interface NoShowByDoctorRow {
  doctorId:   string;
  doctorName: string;
  booked:     number;
  noShow:     number;
  cancelled:  number;
}

export interface NoShowReport {
  summary:  NoShowSummary;
  byDate:   NoShowByDateRow[];
  byDoctor: NoShowByDoctorRow[];
}

// ── Wait-time report ──────────────────────────────────────────────────────────

export interface WaitTimeRow {
  avgMinutes: number;
  p50Minutes: number;
  p90Minutes: number;
  sampleSize: number;
}

export interface WaitTimeDoctorRow extends WaitTimeRow {
  doctorId:   string;
  doctorName: string;
}

export interface WaitTimeDateRow extends WaitTimeRow {
  date: string;
}

export interface WaitTimeReport {
  overall:  WaitTimeRow;
  byDoctor: WaitTimeDoctorRow[];
  byDate:   WaitTimeDateRow[];
}

// ── Booking export ────────────────────────────────────────────────────────────

export interface BookingExportRow {
  bookingId:      string;
  date:           string;
  startTime:      string;
  patientName:    string;
  patientEmail:   string;
  patientPhone:   string;
  doctorName:     string;
  departmentName: string;
  source:         string;
  status:         string;
  checkedInAt:    string;
  attended:       string;
  concern:        string;
}

// ── Audit log ─────────────────────────────────────────────────────────────────

export interface AuditEntry {
  id:        string;
  tableName: string;
  createdAt: string;
  createdBy: string;
  changes:   Array<{ columnName: string; previousValue: string; newValue: string }>;
}

export interface AuditQueryParams {
  readonly organisationId: string;
  readonly tableName?:     string;
  readonly from?:          Date;
  readonly to?:            Date;
  readonly createdBy?:     string;
  readonly limit:          number;
  readonly offset:         number;
}

// ── Port ──────────────────────────────────────────────────────────────────────

export interface ReportsRepositoryPort {
  getDailyReport(params: GetReportParams): Promise<DailyReport>;
  getDoctorReport(params: GetReportParams): Promise<DoctorReportRow[]>;
  getChannelReport(params: GetReportParams): Promise<ChannelReportRow[]>;
  getNoShowReport(params: GetReportParams): Promise<NoShowReport>;
  getWaitTimeReport(params: GetReportParams): Promise<WaitTimeReport>;
  exportBookings(params: GetReportParams): Promise<BookingExportRow[]>;
  queryAudit(params: AuditQueryParams): Promise<{ data: AuditEntry[]; total: number }>;
}

export const REPORTS_REPOSITORY_PORT = Symbol('ReportsRepositoryPort');
