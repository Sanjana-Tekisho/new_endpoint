import {
  Controller, Post, Delete,
  Param, Req, HttpCode, HttpStatus, Inject, NotFoundException, ConflictException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import type { SlotHoldRepositoryPort } from '../../domain/ports/outbound/slot-hold-repository.port.js';
import { SLOT_HOLD_REPOSITORY_PORT, HOLD_TTL_SECONDS } from '../../domain/ports/outbound/slot-hold-repository.port.js';

export interface SlotHoldResponse {
  holdId:     string;
  slotId:     string;
  expiresAt:  string;
  ttlSeconds: number;
}

@ApiTags('Slot Hold')
@ApiBearerAuth()
@Controller('api/v1/public/availability/slots/:slotId/hold')
export class SlotHoldController {
  constructor(
    @Inject(SLOT_HOLD_REPOSITORY_PORT)
    private readonly holdRepo: SlotHoldRepositoryPort,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Temporarily hold a slot for 5 minutes while completing booking' })
  @ApiResponse({ status: 201, description: 'Hold created' })
  @ApiResponse({ status: 409, description: 'Slot already held by another session' })
  async hold(
    @Param('slotId') slotId: string,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<SlotHoldResponse> {
    const organisationId = req.user.organizationId!;

    const heldIds = await this.holdRepo.activeHeldSlotIds([slotId]);
    if (heldIds.has(slotId)) {
      throw new ConflictException('Slot is already held by another session');
    }

    try {
      const hold = await this.holdRepo.create({
        availabilityId: slotId,
        organisationId,
        heldByUserId:   req.user.userId ?? null,
      });
      return {
        holdId:     hold.id,
        slotId:     hold.availabilityId,
        expiresAt:  hold.expiresAt.toISOString(),
        ttlSeconds: HOLD_TTL_SECONDS,
      };
    } catch {
      throw new NotFoundException('Slot not found');
    }
  }

  @Delete(':holdId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Release a slot hold early' })
  @ApiResponse({ status: 204, description: 'Hold released' })
  @ApiResponse({ status: 404, description: 'Hold not found' })
  async release(
    @Param('slotId')  _slotId: string,
    @Param('holdId')   holdId: string,
    @Req() req: FastifyRequest & { user: Principal },
  ): Promise<void> {
    const released = await this.holdRepo.release(holdId, req.user.organizationId!);
    if (!released) throw new NotFoundException('Hold not found');
  }
}
