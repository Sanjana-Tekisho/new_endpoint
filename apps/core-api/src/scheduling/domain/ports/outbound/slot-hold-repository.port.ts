import type { SlotHold } from '../../model/slot-hold.js';

export const HOLD_TTL_SECONDS = 5 * 60; // 5 minutes

export interface CreateHoldInput {
  availabilityId: string;
  organisationId: string;
  heldByUserId:   string | null;
}

export interface SlotHoldRepositoryPort {
  create(input: CreateHoldInput): Promise<SlotHold>;
  release(holdId: string, organisationId: string): Promise<boolean>;
  activeHeldSlotIds(availabilityIds: string[]): Promise<Set<string>>;
  deleteExpired(): Promise<number>;
}

export const SLOT_HOLD_REPOSITORY_PORT = Symbol('SlotHoldRepositoryPort');
