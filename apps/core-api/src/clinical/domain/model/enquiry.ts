export type EnquirySource = 'voice_agent' | 'whatsapp' | 'chatbot' | 'web' | 'walk_in';

export interface Enquiry {
  id: string;
  patientId: string | null;
  source: EnquirySource;
  concern: string | null;
  remarks: string | null;
  createdAt: Date;
  createdBy: string;
}
