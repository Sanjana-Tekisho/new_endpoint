export interface DoctorResponse {
  id:             string;
  userId:         string;
  fullName:       string;
  email:          string | null;
  phoneNumber:    string | null;
  qualification:  Record<string, unknown> | null;
  description:    string | null;
  departmentId:   string | null;
  departmentName: string | null;
  organisationId: string | null;
  isActive:       boolean;
  createdAt:      string;
}
