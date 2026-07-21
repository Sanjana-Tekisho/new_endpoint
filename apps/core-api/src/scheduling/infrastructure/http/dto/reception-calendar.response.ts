export interface ReceptionQueueInfo {
  entryId:   string;
  position:  number;
  status:    string;
  calledAt:  string | null;
}

export interface ReceptionBookingInfo {
  bookingId:   string;
  patientId:   string;
  patientName: string;
  patientPhone: string;
  status:      string;
  source:      string;
  concern:     string | null;
  checkedInAt: string | null;
  isVisited:   boolean;
  queue:       ReceptionQueueInfo | null;
}

export interface ReceptionSlotResponse {
  slotId:    string;
  startsAt:  string;
  endsAt:    string;
  isAvailable: boolean;
  booking:   ReceptionBookingInfo | null;
}

export interface ReceptionDoctorSchedule {
  doctorId:       string;
  doctorName:     string;
  departmentId:   string | null;
  departmentName: string | null;
  slots:          ReceptionSlotResponse[];
}

export interface ReceptionCalendarResponse {
  date:    string;
  doctors: ReceptionDoctorSchedule[];
}
