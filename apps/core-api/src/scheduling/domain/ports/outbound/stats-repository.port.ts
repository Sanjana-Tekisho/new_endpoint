export interface GetUtilizationParams {
  readonly organisationId: string;
  readonly from:           Date;
  readonly to:             Date;
  readonly doctorId?:      string;
  readonly departmentId?:  string;
}

export interface SlotCounts {
  totalSlots:    number;
  bookedSlots:   number;
  attendedSlots: number;
  noShowSlots:   number;
  cancelledSlots: number;
  utilizationRate: number;  // bookedSlots / totalSlots
  attendanceRate:  number;  // attendedSlots / bookedSlots
}

export interface DoctorUtilization extends SlotCounts {
  doctorId:   string;
  doctorName: string;
}

export interface DateUtilization extends SlotCounts {
  date: string;  // YYYY-MM-DD
}

export interface UtilizationReport {
  from:     string;
  to:       string;
  summary:  SlotCounts;
  byDoctor: DoctorUtilization[];
  byDate:   DateUtilization[];
}

export interface StatsRepositoryPort {
  getUtilization(params: GetUtilizationParams): Promise<UtilizationReport>;
}

export const STATS_REPOSITORY_PORT = Symbol('StatsRepositoryPort');
