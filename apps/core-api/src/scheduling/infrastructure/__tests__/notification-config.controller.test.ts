import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { NotificationConfigController } from '../http/notification-config.controller.js';
import type { NotificationConfigRepositoryPort } from '../../domain/ports/outbound/notification-config-repository.port.js';
import type { Principal } from '../../../auth/domain/principal.js';

function makeRepo(): NotificationConfigRepositoryPort {
  return {
    listChannels: vi.fn().mockResolvedValue([]),
    upsertChannel: vi.fn().mockResolvedValue(mockChannel()),
    listRules:     vi.fn().mockResolvedValue([]),
    upsertRule:    vi.fn().mockResolvedValue(mockRule()),
    deleteRule:    vi.fn().mockResolvedValue(undefined),
  };
}

function mockChannel() {
  return {
    id: 'nc1', organisationId: 'org-1', channel: 'email' as const,
    isEnabled: true, providerType: 'sendgrid' as const,
    providerConfig: { fromEmail: 'noreply@clinic.com' },
    createdAt: new Date(), updatedAt: null,
  };
}

function mockRule() {
  return {
    id: 'nr1', organisationId: 'org-1',
    eventType: 'booking_confirmation' as const, channel: 'email' as const,
    isEnabled: true, delayMinutes: 0, templateId: null,
    createdAt: new Date(), updatedAt: null,
  };
}

function makeReq(): { user: Principal } {
  return { user: { userId: 'u1', organizationId: 'org-1', role: 'MAINTAINER', subscriptionStatus: 'ACTIVE' } };
}

describe('NotificationConfigController — unit', () => {
  let repo: NotificationConfigRepositoryPort;
  let controller: NotificationConfigController;

  beforeEach(() => {
    repo = makeRepo();
    controller = new NotificationConfigController(repo);
  });

  // ── listChannels ─────────────────────────────────────────────────────────────

  describe('listChannels', () => {
    it('returns channel list from repo', async () => {
      vi.mocked(repo.listChannels).mockResolvedValue([mockChannel()]);
      const result = await controller.listChannels(makeReq() as never);
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(1);
      expect(repo.listChannels).toHaveBeenCalledWith('org-1');
    });
  });

  // ── upsertChannel ────────────────────────────────────────────────────────────

  describe('upsertChannel', () => {
    it('saves email channel config', async () => {
      const result = await controller.upsertChannel(makeReq() as never, 'email', { isEnabled: true });
      expect(result).toMatchObject({ channel: 'email', isEnabled: true });
      expect(repo.upsertChannel).toHaveBeenCalledWith(
        expect.objectContaining({ channel: 'email', isEnabled: true, organisationId: 'org-1' }),
      );
    });

    it('saves sms channel config with providerType', async () => {
      await controller.upsertChannel(makeReq() as never, 'sms', {
        isEnabled: true, providerType: 'twilio', providerConfig: { senderId: 'CLINIC' },
      });
      expect(repo.upsertChannel).toHaveBeenCalledWith(
        expect.objectContaining({ channel: 'sms', providerType: 'twilio' }),
      );
    });

    it('disables a channel', async () => {
      await controller.upsertChannel(makeReq() as never, 'whatsapp', { isEnabled: false });
      expect(repo.upsertChannel).toHaveBeenCalledWith(
        expect.objectContaining({ channel: 'whatsapp', isEnabled: false }),
      );
    });

    it('throws BadRequestException for unknown channel', async () => {
      await expect(
        controller.upsertChannel(makeReq() as never, 'telegram', { isEnabled: true }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when isEnabled is missing', async () => {
      await expect(
        controller.upsertChannel(makeReq() as never, 'email', {}),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when providerConfig values are not strings', async () => {
      await expect(
        controller.upsertChannel(makeReq() as never, 'email', { isEnabled: true, providerConfig: { count: 42 } }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ── listRules ─────────────────────────────────────────────────────────────────

  describe('listRules', () => {
    it('returns rule list from repo', async () => {
      vi.mocked(repo.listRules).mockResolvedValue([mockRule()]);
      const result = await controller.listRules(makeReq() as never);
      expect(Array.isArray(result)).toBe(true);
      expect(repo.listRules).toHaveBeenCalledWith('org-1');
    });
  });

  // ── upsertRule ────────────────────────────────────────────────────────────────

  describe('upsertRule', () => {
    it('saves a routing rule', async () => {
      const result = await controller.upsertRule(
        makeReq() as never, 'booking_confirmation', 'email', { isEnabled: true },
      );
      expect(result).toMatchObject({ eventType: 'booking_confirmation', channel: 'email' });
      expect(repo.upsertRule).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: 'booking_confirmation', channel: 'email', isEnabled: true }),
      );
    });

    it('saves reminder rule with delay', async () => {
      await controller.upsertRule(
        makeReq() as never, 'booking_reminder', 'sms', { isEnabled: true, delayMinutes: 1440 },
      );
      expect(repo.upsertRule).toHaveBeenCalledWith(
        expect.objectContaining({ delayMinutes: 1440 }),
      );
    });

    it('saves rule with templateId', async () => {
      const templateId = '00000000-0000-0000-0000-000000000099';
      await controller.upsertRule(
        makeReq() as never, 'booking_cancellation', 'whatsapp', { isEnabled: true, templateId },
      );
      expect(repo.upsertRule).toHaveBeenCalledWith(expect.objectContaining({ templateId }));
    });

    it('throws BadRequestException for unknown eventType', async () => {
      await expect(
        controller.upsertRule(makeReq() as never, 'appointment_paid', 'email', { isEnabled: true }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException for unknown channel', async () => {
      await expect(
        controller.upsertRule(makeReq() as never, 'booking_confirmation', 'push', { isEnabled: true }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when isEnabled is missing', async () => {
      await expect(
        controller.upsertRule(makeReq() as never, 'booking_confirmation', 'email', {}),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException for negative delayMinutes', async () => {
      await expect(
        controller.upsertRule(makeReq() as never, 'booking_reminder', 'email', { isEnabled: true, delayMinutes: -10 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ── deleteRule ────────────────────────────────────────────────────────────────

  describe('deleteRule', () => {
    it('calls repo deleteRule', async () => {
      await controller.deleteRule(makeReq() as never, 'booking_confirmation', 'email');
      expect(repo.deleteRule).toHaveBeenCalledWith('org-1', 'booking_confirmation', 'email');
    });

    it('throws BadRequestException for unknown eventType', async () => {
      await expect(
        controller.deleteRule(makeReq() as never, 'unknown_event', 'email'),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException for unknown channel', async () => {
      await expect(
        controller.deleteRule(makeReq() as never, 'booking_confirmation', 'fax'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
