export interface QueuePatientInfo {
  id:          string;
  name:        string;
  phoneNumber: string;
}

export interface QueueDoctorInfo {
  userId: string;
  name:   string;
}

export interface QueueBookingInfo {
  concern:     string | null;
  checkedInAt: string | null;
}

export interface QueueEntryResponse {
  id:          string;
  position:    number;
  status:      'waiting' | 'called' | 'done' | 'skipped';
  calledAt:    string | null;
  queueDate:   string;
  patient:     QueuePatientInfo;
  doctor:      QueueDoctorInfo;
  booking:     QueueBookingInfo;
}

export interface QueueResponse {
  date:    string;
  entries: QueueEntryResponse[];
  stats: {
    total:   number;
    waiting: number;
    called:  number;
    done:    number;
    skipped: number;
  };
}
