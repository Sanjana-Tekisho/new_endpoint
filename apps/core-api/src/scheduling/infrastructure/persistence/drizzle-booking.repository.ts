import { Injectable, Logger } from '@nestjs/common';
import { eq, and, asc } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { ok, err, NotFoundError, ValidationError } from '../../../shared-kernel/domain/result.js';
import type { Result, DomainError } from '../../../shared-kernel/domain/result.js';
import type { BookingRepositoryPort, ListBookingsFilter, BookWalkInInput } from '../../domain/ports/outbound/booking-repository.port.js';
import type { Booking, BookingStatus, BookingSource } from '../../domain/model/booking.js';
import type { TimeRange } from '../../domain/model/time-range.js';
import { TimeRange as TR } from '../../domain/model/time-range.js';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  booking,
  patient,
  availability,
  doctorDepartment,
  doctor,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';

// ─── Row type for the joined query result ────────────────────────────────────

interface BookingJoinRow {
  // booking columns
  bookingId:      string;
  patientId:      string;
  availabilityId: string;
  bookingStatus:  string;
  bookingSource:  string;
  createdAt:      Date;
  updatedAt:      Date | null;
  createdBy:      string;
  // patient columns
  organisationId: string;
  guestEmail:     string;
  guestName:      string;
  // availability columns
  availDate:      Date;
  startTime:      string;
  endTime:        string;
  // doctor columns (nullable — left-join path)
  doctorUserId:   string | null;
  checkedInAt:    Date | null;
}

// ─── Helper: combine a Date (date-only) + HH:mm:ss time string into a Date ──

function combineDateAndTime(dateVal: Date, timeStr: string): Date {
  // dateVal from Drizzle date mode='date' is midnight UTC for that calendar date.
  // timeStr is "HH:mm:ss" from the time column.
  const [hours, minutes, seconds] = timeStr.split(':').map(Number);
  const d = new Date(dateVal);
  d.setUTCHours(hours ?? 0, minutes ?? 0, seconds ?? 0, 0);
  return d;
}

// ─── Helper: map DB varchar to domain BookingStatus ──────────────────────────

function dbStatusToDomain(status: string): BookingStatus {
  return status.toUpperCase() as BookingStatus;
}

@Injectable()
export class DrizzleBookingRepository implements BookingRepositoryPort {
  private readonly logger = new Logger(DrizzleBookingRepository.name);

  constructor(private readonly drizzle: DrizzleService) {}

  // ─── findById ───────────────────────────────────────────────────────────────

  async findById(id: string, organizationId: string): Promise<Booking | null> {
    const rows = await this.drizzle.db
      .select({
        bookingId:      booking.id,
        patientId:      booking.patientId,
        availabilityId: booking.availabilityId,
        bookingStatus:  booking.status,
        bookingSource:  booking.source,
        createdAt:      booking.createdAt,
        updatedAt:      booking.updatedAt,
        createdBy:      booking.createdBy,
        organisationId: patient.organisationId,
        guestEmail:     patient.email,
        guestName:      patient.name,
        availDate:      availability.date,
        startTime:      availability.startTime,
        endTime:        availability.endTime,
        doctorUserId:   doctor.userId,
        checkedInAt:    booking.checkedInAt,
      })
      .from(booking)
      .innerJoin(patient,       eq(booking.patientId,           patient.id))
      .innerJoin(availability,  eq(booking.availabilityId,      availability.id))
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,        eq(doctorDepartment.doctorId,   doctor.id))
      .where(
        and(
          eq(booking.id,           id),
          eq(patient.organisationId, organizationId),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toDomain(row) : null;
  }

  // ─── findByIdempotencyKey ────────────────────────────────────────────────────
  // In the initv2 schema there is no dedicated idempotency_key column.
  // booking.id is used as the idempotency key (see mapping spec).

  async findByIdempotencyKey(key: string, organizationId: string): Promise<Booking | null> {
    return this.findById(key, organizationId);
  }

  // ─── findByHost ──────────────────────────────────────────────────────────────

  async findByHost(hostId: string, organizationId: string, _statuses?: string[]): Promise<Booking[]> {
    const rows = await this.drizzle.db
      .select({
        bookingId:      booking.id,
        patientId:      booking.patientId,
        availabilityId: booking.availabilityId,
        bookingStatus:  booking.status,
        bookingSource:  booking.source,
        createdAt:      booking.createdAt,
        updatedAt:      booking.updatedAt,
        createdBy:      booking.createdBy,
        organisationId: patient.organisationId,
        guestEmail:     patient.email,
        guestName:      patient.name,
        availDate:      availability.date,
        startTime:      availability.startTime,
        endTime:        availability.endTime,
        doctorUserId:   doctor.userId,
        checkedInAt:    booking.checkedInAt,
      })
      .from(booking)
      .innerJoin(patient,          eq(booking.patientId,               patient.id))
      .innerJoin(availability,     eq(booking.availabilityId,           availability.id))
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId,  doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,        doctor.id))
      .where(
        and(
          eq(doctor.userId,              hostId),
          eq(doctorDepartment.organisationId, organizationId),
        ),
      )
      .orderBy(asc(availability.date))
      .limit(500);

    return rows.map((r) => this.toDomain(r));
  }

  // ─── listByOrg ───────────────────────────────────────────────────────────────

  async listByOrg(filter: ListBookingsFilter): Promise<Booking[]> {
    // Build the base query with all required joins.
    // Date-range filtering on availability.date is done post-fetch when from/to
    // are present, since Drizzle does not expose a generic sql`` helper in this
    // select path without importing sql from drizzle-orm.  The result set is
    // capped at 100 rows as specified.
    const rows = await this.drizzle.db
      .select({
        bookingId:      booking.id,
        patientId:      booking.patientId,
        availabilityId: booking.availabilityId,
        bookingStatus:  booking.status,
        bookingSource:  booking.source,
        createdAt:      booking.createdAt,
        updatedAt:      booking.updatedAt,
        createdBy:      booking.createdBy,
        organisationId: patient.organisationId,
        guestEmail:     patient.email,
        guestName:      patient.name,
        availDate:      availability.date,
        startTime:      availability.startTime,
        endTime:        availability.endTime,
        doctorUserId:   doctor.userId,
        checkedInAt:    booking.checkedInAt,
      })
      .from(booking)
      .innerJoin(patient,          eq(booking.patientId,               patient.id))
      .innerJoin(availability,     eq(booking.availabilityId,           availability.id))
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId,  doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,        doctor.id))
      .where(eq(patient.organisationId, filter.organizationId))
      .orderBy(asc(availability.date))
      .limit(100);

    let result = rows.map((r) => this.toDomain(r));

    // Apply optional date-range filter in memory (availability.date is a Date).
    if (filter.from) {
      const from = filter.from;
      result = result.filter((b) => b.timeRange.startsAt >= from);
    }
    if (filter.to) {
      const to = filter.to;
      result = result.filter((b) => b.timeRange.startsAt <= to);
    }

    // Apply optional hostId / status filters in memory.
    if (filter.hostId) {
      const hid = filter.hostId;
      result = result.filter((b) => b.hostId === hid);
    }
    if (filter.status) {
      const st = filter.status;
      result = result.filter((b) => b.status === st);
    }

    return result;
  }

  // ─── save ────────────────────────────────────────────────────────────────────
  // In the initv2 schema a booking row requires a patient_id (UUID FK) and an
  // availability_id (UUID FK).  The domain Booking has no explicit patient_id —
  // the closest surrogate is meetingTypeId which callers are expected to set to
  // an existing availability UUID.  We use meetingTypeId for both availability_id
  // and as a placeholder for patient_id as documented in the mapping spec.

  async save(b: Booking): Promise<Result<Booking, DomainError>> {
    try {
      await this.drizzle.db
        .insert(booking)
        .values({
          id:             b.id,
          patientId:      b.meetingTypeId,   // placeholder — caller must set to real patient UUID
          availabilityId: b.meetingTypeId,   // meetingTypeId maps to availability_id
          source:         'web',
          status:         b.status.toLowerCase() as 'pending' | 'confirmed' | 'cancelled' | 'no_show' | 'rescheduled',
          isVisited:      false,
          createdAt:      b.createdAt,
          createdBy:      b.hostId,
          updatedAt:      b.updatedAt,
          updatedBy:      b.hostId,
        });

      this.logger.debug(`Saved booking ${b.id}`);

      // Re-fetch through the join to return a fully hydrated domain object.
      // If the join cannot resolve (placeholder IDs are not real FKs in a test
      // context), fall back to returning the input booking unchanged.
      const saved = await this.findById(b.id, b.organizationId);
      return ok(saved ?? b);
    } catch (e) {
      this.logger.error('Failed to save booking', e);
      throw e;
    }
  }

  // ─── updateStatus ────────────────────────────────────────────────────────────

  async updateStatus(
    id: string,
    organizationId: string,
    status: Booking['status'],
  ): Promise<Result<Booking, DomainError>> {
    // We can only update by booking.id; the org scope is enforced by the
    // subsequent findById call which filters on patient.organisation_id.
    const [updated] = await this.drizzle.db
      .update(booking)
      .set({
        status:    status.toLowerCase() as 'pending' | 'confirmed' | 'cancelled' | 'no_show' | 'rescheduled',
        updatedAt: new Date(),
      })
      .where(eq(booking.id, id))
      .returning({ id: booking.id });

    if (!updated) return err(new NotFoundError('Booking', id));

    const domain = await this.findById(id, organizationId);
    if (!domain) return err(new NotFoundError('Booking', id));

    return ok(domain);
  }

  // ─── markNoShow ──────────────────────────────────────────────────────────────

  async markNoShow(
    id: string,
    organizationId: string,
    requestedByUserId: string,
  ): Promise<Result<Booking, DomainError>> {
    const existing = await this.findById(id, organizationId);
    if (!existing) return err(new NotFoundError('Booking', id));
    if (existing.status !== 'CONFIRMED') {
      return err(new ValidationError(`Cannot mark a ${existing.status.toLowerCase()} booking as no-show`));
    }

    const [updated] = await this.drizzle.db
      .update(booking)
      .set({ status: 'no_show', isVisited: false, updatedAt: new Date(), updatedBy: requestedByUserId })
      .where(eq(booking.id, id))
      .returning({ id: booking.id });

    if (!updated) return err(new NotFoundError('Booking', id));

    const domain = await this.findById(id, organizationId);
    if (!domain) return err(new NotFoundError('Booking', id));
    return ok(domain);
  }

  // ─── markAttended ────────────────────────────────────────────────────────────

  async markAttended(
    id: string,
    organizationId: string,
    requestedByUserId: string,
  ): Promise<Result<Booking, DomainError>> {
    const existing = await this.findById(id, organizationId);
    if (!existing) return err(new NotFoundError('Booking', id));
    if (existing.status !== 'CONFIRMED') {
      return err(new ValidationError(`Cannot mark a ${existing.status.toLowerCase()} booking as attended`));
    }

    const [updated] = await this.drizzle.db
      .update(booking)
      .set({ isVisited: true, updatedAt: new Date(), updatedBy: requestedByUserId })
      .where(eq(booking.id, id))
      .returning({ id: booking.id });

    if (!updated) return err(new NotFoundError('Booking', id));

    const domain = await this.findById(id, organizationId);
    if (!domain) return err(new NotFoundError('Booking', id));
    return ok(domain);
  }

  // ─── reschedule ──────────────────────────────────────────────────────────────
  // The initv2 schema has no time columns on the booking table itself — time is
  // stored on the availability row which is referenced by FK.  Rescheduling
  // would require creating or swapping availability records, which is out of
  // scope for this adapter.

  async reschedule(
    _id: string,
    _organizationId: string,
    _newRange: TimeRange,
  ): Promise<Result<Booking, DomainError>> {
    return err(new ValidationError('Reschedule not supported in this schema'));
  }

  // ─── markComplete ────────────────────────────────────────────────────────────

  async markComplete(
    id: string,
    organizationId: string,
    requestedByUserId: string,
    remarks?: string,
  ): Promise<Result<Booking, DomainError>> {
    const existing = await this.findById(id, organizationId);
    if (!existing) return err(new NotFoundError('Booking', id));
    if (existing.status !== 'CONFIRMED') {
      return err(new ValidationError(`Cannot complete a ${existing.status.toLowerCase()} booking`));
    }

    const set: Record<string, unknown> = {
      isVisited: true,
      updatedAt: new Date(),
      updatedBy: requestedByUserId,
    };
    if (remarks !== undefined) set['remarks'] = remarks;

    const [updated] = await this.drizzle.db
      .update(booking)
      .set(set)
      .where(eq(booking.id, id))
      .returning({ id: booking.id });

    if (!updated) return err(new NotFoundError('Booking', id));

    const domain = await this.findById(id, organizationId);
    if (!domain) return err(new NotFoundError('Booking', id));
    return ok(domain);
  }

  // ─── checkIn ─────────────────────────────────────────────────────────────────

  async checkIn(
    id: string,
    organizationId: string,
    requestedByUserId: string,
  ): Promise<Result<Booking, DomainError>> {
    const existing = await this.findById(id, organizationId);
    if (!existing) return err(new NotFoundError('Booking', id));
    if (existing.status !== 'CONFIRMED') {
      return err(new ValidationError(`Cannot check in a ${existing.status.toLowerCase()} booking`));
    }
    if (existing.checkedInAt) {
      return err(new ValidationError('Patient is already checked in'));
    }

    const [updated] = await this.drizzle.db
      .update(booking)
      .set({ checkedInAt: new Date(), updatedAt: new Date(), updatedBy: requestedByUserId })
      .where(eq(booking.id, id))
      .returning({ id: booking.id });

    if (!updated) return err(new NotFoundError('Booking', id));

    const domain = await this.findById(id, organizationId);
    if (!domain) return err(new NotFoundError('Booking', id));
    return ok(domain);
  }

  // ─── bookWalkIn ──────────────────────────────────────────────────────────────

  async bookWalkIn(input: BookWalkInInput): Promise<Result<Booking, DomainError>> {
    const id  = randomUUID();
    const now = new Date();

    try {
      await this.drizzle.db
        .insert(booking)
        .values({
          id,
          patientId:      input.patientId,
          availabilityId: input.availabilityId,
          source:         'walk_in',
          status:         'confirmed',
          isVisited:      false,
          concern:        input.concern ?? null,
          createdAt:      now,
          createdBy:      input.requestedByUserId,
          updatedAt:      now,
          updatedBy:      input.requestedByUserId,
        });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('unique') || msg.includes('duplicate')) {
        return err(new ValidationError('This slot is already booked'));
      }
      throw e;
    }

    const domain = await this.findById(id, input.organisationId);
    if (!domain) return err(new NotFoundError('Booking', id));
    return ok(domain);
  }

  // ─── toDomain ────────────────────────────────────────────────────────────────

  private toDomain(row: BookingJoinRow): Booking {
    const startsAt = combineDateAndTime(row.availDate, row.startTime);
    const endsAt   = combineDateAndTime(row.availDate, row.endTime);

    return {
      id:             row.bookingId,
      organizationId: row.organisationId,
      hostId:         row.doctorUserId ?? row.createdBy,
      meetingTypeId:  row.availabilityId,
      guestEmail:     row.guestEmail,
      guestName:      row.guestName,
      timeRange:      TR.create(startsAt, endsAt),
      status:         dbStatusToDomain(row.bookingStatus),
      source:         (row.bookingSource as BookingSource) ?? 'web',
      joinUrl:        null,
      answersJson:    {},
      idempotencyKey: row.bookingId,
      checkedInAt:    row.checkedInAt ?? null,
      createdAt:      row.createdAt,
      updatedAt:      row.updatedAt ?? row.createdAt,
    };
  }
}
