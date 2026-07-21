export interface SlotHold {
  readonly id: string;
  readonly availabilityId: string;
  readonly organisationId: string;
  readonly heldByUserId: string | null;
  readonly expiresAt: Date;
  readonly createdAt: Date;
}
