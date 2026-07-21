import type { Enquiry, EnquirySource } from '../../model/enquiry.js';

export interface CreateEnquiryInput {
  patientId?: string | null;
  source: EnquirySource;
  concern?: string | null;
  remarks?: string | null;
  createdBy: string;
}

export interface EnquiryRepositoryPort {
  create(input: CreateEnquiryInput): Promise<Enquiry>;
}

export const ENQUIRY_REPOSITORY_PORT = Symbol('EnquiryRepositoryPort');
