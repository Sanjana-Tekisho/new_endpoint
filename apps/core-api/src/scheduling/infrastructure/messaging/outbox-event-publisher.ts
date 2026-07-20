import { Injectable, Logger } from '@nestjs/common';
import type { EventPublisherPort, DomainEvent } from '../../domain/ports/outbound/event-publisher.port.js';

@Injectable()
export class OutboxEventPublisher implements EventPublisherPort {
  private readonly logger = new Logger(OutboxEventPublisher.name);

  async publish(event: DomainEvent): Promise<void> {
    this.logger.log(
      `Domain event: ${event.eventType} | aggregate: ${event.aggregateType}:${event.aggregateId} | org: ${event.organizationId}`,
    );
  }
}
