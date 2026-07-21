export interface CalendarBookingInfo {
  bookingId:     string;
  patientName:   string;
  bookingStatus: string;
}

export interface CalendarSlot {
  slotId:      string;
  startsAt:    string;   // HH:mm
  endsAt:      string;   // HH:mm
  isAvailable: boolean;
  booking:     CalendarBookingInfo | null;
}

export interface CalendarDoctorSchedule {
  doctorId:       string;
  doctorName:     string;
  departmentId:   string | null;
  departmentName: string | null;
  slots:          CalendarSlot[];
}

export interface CalendarDay {
  date:    string;   // YYYY-MM-DD
  doctors: CalendarDoctorSchedule[];
}

export interface CalendarViewResponse {
  from: string;
  to:   string;
  days: CalendarDay[];
}
