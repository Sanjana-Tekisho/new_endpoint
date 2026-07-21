import { Injectable } from '@nestjs/common';
import { eq, and, asc, sql, inArray } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  queueEntry,
  booking,
  patient,
  availability,
  doctorDepartment,
  doctor,
  user,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type { QueueRepositoryPort } from '../../domain/ports/outbound/queue-repository.port.js';
import type { QueueEntry, QueueEntryDetail, QueueStatus } from '../../domain/model/queue-entry.js';

// ─── Row types ────────────────────────────────────────────────────────────────

interface QueueRow {
  id:             string;
  bookingId:      string;
  organisationId: string;
  queueDate:      Date;
  position:       number;
  status:         string;
  calledAt:       Date | null;
  createdAt:      Date;
  updatedAt:      Date | null;
}

interface QueueDetailRow extends QueueRow {
  patientId:    string;
  patientName:  string;
  phoneNumber:  string;
  doctorUserId: string;
  firstName:    string;
  lastName:     string | null;
  concern:      string | null;
  checkedInAt:  Date | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toDomain(row: QueueRow): QueueEntry {
  return {
    id:             row.id,
    bookingId:      row.bookingId,
    organisationId: row.organisationId,
    queueDate:      row.queueDate,
    position:       row.position,
    status:         row.status as QueueStatus,
    calledAt:       row.calledAt ?? null,
    createdAt:      row.createdAt,
    updatedAt:      row.updatedAt ?? null,
  };
}

function toDetail(row: QueueDetailRow): QueueEntryDetail {
  return {
    ...toDomain(row),
    patient: {
      id:          row.patientId,
      name:        row.patientName,
      phoneNumber: row.phoneNumber,
    },
    doctor: {
      userId: row.doctorUserId,
      name:   [row.firstName, row.lastName].filter(Boolean).join(' '),
    },
    booking: {
      concern:     row.concern ?? null,
      checkedInAt: row.checkedInAt ?? null,
    },
  };
}

// ─── Repository ───────────────────────────────────────────────────────────────

@Injectable()
export class DrizzleQueueRepository implements QueueRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  // ─── enqueue ─────────────────────────────────────────────────────────────────

  async enqueue(bookingId: string, organisationId: string, queueDate: Date): Promise<QueueEntry> {
    // Idempotent: if already enqueued, return existing entry
    const [existing] = await this.drizzle.db
      .select()
      .from(queueEntry)
      .where(eq(queueEntry.bookingId, bookingId))
      .limit(1);

    if (existing) return toDomain(existing as QueueRow);

    const [maxRow] = await this.drizzle.db
      .select({ maxPos: sql<number>`coalesce(max(${queueEntry.position}), 0)` })
      .from(queueEntry)
      .where(
        and(
          eq(queueEntry.organisationId, organisationId),
          eq(queueEntry.queueDate,      queueDate),
        ),
      );

    const position = (maxRow?.maxPos ?? 0) + 1;
    const id       = randomUUID();
    const now      = new Date();

    const [row] = await this.drizzle.db
      .insert(queueEntry)
      .values({ id, bookingId, organisationId, queueDate, position, status: 'waiting', createdAt: now })
      .returning();

    return toDomain(row! as QueueRow);
  }

  // ─── listByOrgAndDate ─────────────────────────────────────────────────────────

  async listByOrgAndDate(organisationId: string, date: Date, doctorUserId?: string): Promise<QueueEntryDetail[]> {
    const rows = await this.drizzle.db
      .select({
        id:             queueEntry.id,
        bookingId:      queueEntry.bookingId,
        organisationId: queueEntry.organisationId,
        queueDate:      queueEntry.queueDate,
        position:       queueEntry.position,
        status:         queueEntry.status,
        calledAt:       queueEntry.calledAt,
        createdAt:      queueEntry.createdAt,
        updatedAt:      queueEntry.updatedAt,
        patientId:      patient.id,
        patientName:    patient.name,
        phoneNumber:    patient.phoneNumber,
        doctorUserId:   doctor.userId,
        firstName:      user.firstName,
        lastName:       user.lastName,
        concern:        booking.concern,
        checkedInAt:    booking.checkedInAt,
      })
      .from(queueEntry)
      .innerJoin(booking,          eq(queueEntry.bookingId,              booking.id))
      .innerJoin(patient,          eq(booking.patientId,                 patient.id))
      .innerJoin(availability,     eq(booking.availabilityId,            availability.id))
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId,   doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,         doctor.id))
      .innerJoin(user,             eq(doctor.userId,                     user.id))
      .where(
        and(
          eq(queueEntry.organisationId, organisationId),
          eq(queueEntry.queueDate,      date),
          ...(doctorUserId ? [eq(doctor.userId, doctorUserId)] : []),
        ),
      )
      .orderBy(asc(queueEntry.position));

    return rows.map((r) => toDetail(r as QueueDetailRow));
  }

  // ─── getNext ──────────────────────────────────────────────────────────────────

  async getNext(organisationId: string, date: Date, doctorUserId?: string): Promise<QueueEntryDetail | null> {
    const rows = await this.drizzle.db
      .select({
        id:             queueEntry.id,
        bookingId:      queueEntry.bookingId,
        organisationId: queueEntry.organisationId,
        queueDate:      queueEntry.queueDate,
        position:       queueEntry.position,
        status:         queueEntry.status,
        calledAt:       queueEntry.calledAt,
        createdAt:      queueEntry.createdAt,
        updatedAt:      queueEntry.updatedAt,
        patientId:      patient.id,
        patientName:    patient.name,
        phoneNumber:    patient.phoneNumber,
        doctorUserId:   doctor.userId,
        firstName:      user.firstName,
        lastName:       user.lastName,
        concern:        booking.concern,
        checkedInAt:    booking.checkedInAt,
      })
      .from(queueEntry)
      .innerJoin(booking,          eq(queueEntry.bookingId,             booking.id))
      .innerJoin(patient,          eq(booking.patientId,                patient.id))
      .innerJoin(availability,     eq(booking.availabilityId,           availability.id))
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId,  doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,        doctor.id))
      .innerJoin(user,             eq(doctor.userId,                    user.id))
      .where(
        and(
          eq(queueEntry.organisationId, organisationId),
          eq(queueEntry.queueDate,      date),
          inArray(queueEntry.status,    ['waiting', 'skipped']),
          ...(doctorUserId ? [eq(doctor.userId, doctorUserId)] : []),
        ),
      )
      .orderBy(asc(queueEntry.position))
      .limit(1);

    const row = rows[0];
    return row ? toDetail(row as QueueDetailRow) : null;
  }

  // ─── call ─────────────────────────────────────────────────────────────────────

  async call(id: string, organisationId: string, requestedByUserId: string): Promise<QueueEntry | null> {
    const [row] = await this.drizzle.db
      .update(queueEntry)
      .set({ status: 'called', calledAt: new Date(), updatedAt: new Date(), updatedBy: requestedByUserId })
      .where(and(eq(queueEntry.id, id), eq(queueEntry.organisationId, organisationId)))
      .returning();

    return row ? toDomain(row as QueueRow) : null;
  }

  // ─── skip ─────────────────────────────────────────────────────────────────────
  // Move to end of today's queue by bumping position to MAX + 1.

  async skip(id: string, organisationId: string, requestedByUserId: string): Promise<QueueEntry | null> {
    const [current] = await this.drizzle.db
      .select({ queueDate: queueEntry.queueDate })
      .from(queueEntry)
      .where(and(eq(queueEntry.id, id), eq(queueEntry.organisationId, organisationId)))
      .limit(1);

    if (!current) return null;

    const [maxRow] = await this.drizzle.db
      .select({ maxPos: sql<number>`coalesce(max(${queueEntry.position}), 0)` })
      .from(queueEntry)
      .where(
        and(
          eq(queueEntry.organisationId, organisationId),
          eq(queueEntry.queueDate,      current.queueDate),
        ),
      );

    const newPos = (maxRow?.maxPos ?? 0) + 1;

    const [row] = await this.drizzle.db
      .update(queueEntry)
      .set({ position: newPos, status: 'skipped', updatedAt: new Date(), updatedBy: requestedByUserId })
      .where(and(eq(queueEntry.id, id), eq(queueEntry.organisationId, organisationId)))
      .returning();

    return row ? toDomain(row as QueueRow) : null;
  }

  // ─── markDone ─────────────────────────────────────────────────────────────────

  async markDone(id: string, organisationId: string, requestedByUserId: string): Promise<QueueEntry | null> {
    const [row] = await this.drizzle.db
      .update(queueEntry)
      .set({ status: 'done', updatedAt: new Date(), updatedBy: requestedByUserId })
      .where(and(eq(queueEntry.id, id), eq(queueEntry.organisationId, organisationId)))
      .returning();

    return row ? toDomain(row as QueueRow) : null;
  }
}
