export interface SlotResponse {
  id:                string;
  date:              string;
  startTime:         string;
  endTime:           string;
  doctorDepartmentId: string;
}

export interface GetSlotsResponse {
  slots:    SlotResponse[];
  timezone: string;
}

export interface GetNextSlotResponse {
  slot: SlotResponse | null;
}
