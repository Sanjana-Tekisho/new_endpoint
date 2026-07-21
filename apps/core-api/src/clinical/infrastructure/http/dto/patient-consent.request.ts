import { z } from 'zod';

export const CONSENT_TYPES = ['data_processing', 'marketing', 'clinical_care', 'whatsapp', 'sms', 'email'] as const;
export const CHANNELS = ['whatsapp', 'sms', 'email', 'voice'] as const;

export const UpsertConsentRequestSchema = z.object({
  consentType: z.enum(CONSENT_TYPES),
  isGranted:   z.boolean(),
});

export const UpsertPreferenceRequestSchema = z.object({
  channel:   z.enum(CHANNELS),
  isEnabled: z.boolean(),
});

export type UpsertConsentRequest    = z.infer<typeof UpsertConsentRequestSchema>;
export type UpsertPreferenceRequest = z.infer<typeof UpsertPreferenceRequestSchema>;
