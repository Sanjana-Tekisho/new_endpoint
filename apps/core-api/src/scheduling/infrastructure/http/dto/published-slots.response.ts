export interface PublishedDoctorInfo {
  id:   string;
  name: string;
}

export interface PublishedDepartmentInfo {
  id:   string;
  name: string;
}

export interface PublishedSlotResponse {
  slotId:     string;
  date:       string;   // YYYY-MM-DD
  startsAt:   string;   // HH:mm
  endsAt:     string;   // HH:mm
  doctor:     PublishedDoctorInfo;
  department: PublishedDepartmentInfo | null;
}
