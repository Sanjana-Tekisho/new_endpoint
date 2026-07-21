export const CHANNEL_VALUES = ['voice_agent', 'whatsapp', 'chatbot', 'web', 'walk_in'] as const;
export type Channel = typeof CHANNEL_VALUES[number];
