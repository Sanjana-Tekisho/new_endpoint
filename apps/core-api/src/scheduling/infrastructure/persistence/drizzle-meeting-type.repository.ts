import { Injectable, Logger } from '@nestjs/common';
import { ok, err, ValidationError, NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { Result, DomainError } from '../../../shared-kernel/domain/result.js';
import type { MeetingTypeRepositoryPort, MeetingTypePatch } from '../../domain/ports/outbound/meeting-type-repository.port.js';
import type { MeetingType, ConferencingType } from '../../domain/model/meeting-type.js';

/**
 * Stub implementation of MeetingTypeRepositoryPort.
 *
 * The initv2 database schema does not include a meeting_types table.
 * All write operations return domain errors; all read operations return
 * empty / not-found results so that the rest of the application can boot
 * without a real persistence layer for meeting types.
 */
@Injectable()
export class DrizzleMeetingTypeRepository implements MeetingTypeRepositoryPort {
  private readonly logger = new Logger(DrizzleMeetingTypeRepository.name);

  constructor() {
    this.logger.warn(
      'DrizzleMeetingTypeRepository is a STUB — meeting_types table does not exist in the initv2 schema. ' +
      'All meeting-type operations are no-ops or return errors.',
    );
  }

  async findById(_id: string, _organizationId: string): Promise<MeetingType | null> {
    return null;
  }

  async findByOwner(_ownerUserId: string, _organizationId: string): Promise<MeetingType[]> {
    return [];
  }

  async slugExists(_slug: string, _ownerUserId: string, _organizationId: string): Promise<boolean> {
    return false;
  }

  async save(_mt: MeetingType): Promise<Result<MeetingType, DomainError>> {
    return err(new ValidationError('Meeting types not supported in initv2 schema'));
  }

  async update(id: string, _organizationId: string, _patch: MeetingTypePatch): Promise<Result<MeetingType, DomainError>> {
    return err(new NotFoundError('MeetingType', id));
  }

  async archive(id: string, _organizationId: string): Promise<Result<void, DomainError>> {
    return err(new NotFoundError('MeetingType', id));
  }
}
