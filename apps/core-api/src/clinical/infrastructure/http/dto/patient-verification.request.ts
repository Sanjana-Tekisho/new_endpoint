import { z } from 'zod';

export const SendOtpRequestSchema    = z.object({ phoneNumber: z.string().min(7).max(15) });
export const ConfirmOtpRequestSchema = z.object({ otp: z.string().length(6) });
