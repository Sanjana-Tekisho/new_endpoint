import { Injectable } from '@nestjs/common';
import { eq, and, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  patient,
  booking,
  availability,
  doctorDepartment,
  doctor,
  user,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type { PatientRepositoryPort, CreatePatientInput, UpdatePatientInput, ListPatientsFilter, ListAppointmentsFilter } from '../../domain/ports/outbound/patient-repository.port.js';
import type { Patient, PatientAppointment, DuplicateMatch } from '../../domain/model/patient.js';

// ─── Row types ───────────────────────────────────────────────────────────────

interface PatientRow {
  id: string;
  userId: string;
  organisationId: string;
  name: string;
  email: string;
  phoneNumber: string;
  dob: Date;
  gender: string;
  lastVisited: Date | null;
  createdAt: Date;
  createdBy: string;
  updatedAt: Date | null;
  updatedBy: string | null;
}

interface AppointmentJoinRow {
  bookingId: string;
  availDate: Date;
  startTime: string;
  endTime: string;
  status: string;
  source: string;
  concern: string | null;
  isVisited: boolean;
  firstName: string;
  lastName: string | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function toDomain(row: PatientRow): Patient {
  return {
    id:             row.id,
    userId:         row.userId,
    organisationId: row.organisationId,
    name:           row.name,
    email:          row.email,
    phoneNumber:    row.phoneNumber,
    dob:            row.dob,
    gender:         row.gender as Patient['gender'],
    lastVisited:    row.lastVisited ?? null,
    createdAt:      row.createdAt,
    createdBy:      row.createdBy,
    updatedAt:      row.updatedAt ?? null,
    updatedBy:      row.updatedBy ?? null,
  };
}

function toAppointment(row: AppointmentJoinRow): PatientAppointment {
  const doctorName = [row.firstName, row.lastName].filter(Boolean).join(' ');
  return {
    bookingId:  row.bookingId,
    date:       row.availDate,
    startsAt:   row.startTime,
    endsAt:     row.endTime,
    status:     row.status,
    source:     row.source,
    concern:    row.concern ?? null,
    doctorName,
    isVisited:  row.isVisited,
  };
}

// ─── Repository ──────────────────────────────────────────────────────────────

@Injectable()
export class DrizzlePatientRepository implements PatientRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  // ─── create ─────────────────────────────────────────────────────────────────

  async create(input: CreatePatientInput): Promise<Patient> {
    const id  = randomUUID();
    const now = new Date();

    const [row] = await this.drizzle.db
      .insert(patient)
      .values({
        id,
        userId:         input.userId,
        organisationId: input.organisationId,
        name:           input.name,
        email:          input.email,
        phoneNumber:    input.phoneNumber,
        dob:            input.dob,
        gender:         input.gender,
        lastVisited:    now,   // set to now on creation
        createdAt:      now,
        createdBy:      input.requestedByUserId,
        updatedAt:      null,
        updatedBy:      null,
      })
      .returning();

    return toDomain(row!);
  }

  // ─── findById ────────────────────────────────────────────────────────────────

  async findById(id: string, organisationId: string): Promise<Patient | null> {
    const [row] = await this.drizzle.db
      .select()
      .from(patient)
      .where(
        and(
          eq(patient.id, id),
          eq(patient.organisationId, organisationId),
        ),
      )
      .limit(1);

    return row ? toDomain(row as PatientRow) : null;
  }

  // ─── update ──────────────────────────────────────────────────────────────────

  async update(id: string, organisationId: string, input: UpdatePatientInput): Promise<Patient | null> {
    const existing = await this.findById(id, organisationId);
    if (!existing) return null;

    const now = new Date();

    const [row] = await this.drizzle.db
      .update(patient)
      .set({
        ...(input.name        !== undefined ? { name:        input.name }        : {}),
        ...(input.email       !== undefined ? { email:       input.email }       : {}),
        ...(input.phoneNumber !== undefined ? { phoneNumber: input.phoneNumber } : {}),
        ...(input.dob         !== undefined ? { dob:         input.dob }         : {}),
        ...(input.gender      !== undefined ? { gender:      input.gender }      : {}),
        updatedAt: now,
        updatedBy: input.requestedByUserId,
      })
      .where(
        and(
          eq(patient.id, id),
          eq(patient.organisationId, organisationId),
        ),
      )
      .returning();

    return row ? toDomain(row as PatientRow) : null;
  }

  // ─── listByOrg ───────────────────────────────────────────────────────────────

  async listByOrg(filter: ListPatientsFilter): Promise<Patient[]> {
    const conditions = [eq(patient.organisationId, filter.organisationId)];

    if (filter.search) {
      const term = '%' + filter.search.toLowerCase() + '%';
      conditions.push(
        or(
          sql`lower(${patient.name}) like ${term}`,
          sql`lower(${patient.email}) like ${term}`,
          sql`lower(${patient.phoneNumber}) like ${term}`,
        ) as ReturnType<typeof eq>,
      );
    }

    const rows = await this.drizzle.db
      .select()
      .from(patient)
      .where(and(...conditions))
      .limit(500);

    return rows.map((r) => toDomain(r as PatientRow));
  }

  // ─── search ──────────────────────────────────────────────────────────────────

  async search(organisationId: string, q: string, limit = 20): Promise<Patient[]> {
    const term = '%' + q.toLowerCase() + '%';
    const rows = await this.drizzle.db
      .select()
      .from(patient)
      .where(
        and(
          eq(patient.organisationId, organisationId),
          or(
            sql`lower(${patient.name}) like ${term}`,
            sql`lower(${patient.email}) like ${term}`,
            sql`lower(${patient.phoneNumber}) like ${term}`,
          ),
        ),
      )
      .limit(limit);

    return rows.map((r) => toDomain(r as PatientRow));
  }

  // ─── findDuplicates ──────────────────────────────────────────────────────────

  async findDuplicates(organisationId: string, phoneNumber: string, email: string): Promise<DuplicateMatch[]> {
    const rows = await this.drizzle.db
      .select()
      .from(patient)
      .where(
        and(
          eq(patient.organisationId, organisationId),
          or(
            eq(patient.phoneNumber, phoneNumber),
            eq(patient.email, email),
          ),
        ),
      )
      .limit(50);

    return rows.map((row) => {
      const matchedOn: string[] = [];
      if (row.phoneNumber === phoneNumber) matchedOn.push('phoneNumber');
      if (row.email       === email)       matchedOn.push('email');
      return {
        patient:   toDomain(row as PatientRow),
        matchedOn,
      };
    });
  }

  // ─── listAppointments ────────────────────────────────────────────────────────

  async listAppointments(patientId: string, organisationId: string, filter: ListAppointmentsFilter): Promise<PatientAppointment[]> {
    const conditions = [
      eq(booking.patientId, patientId),
      eq(patient.organisationId, organisationId),
    ];

    if (filter.status) {
      conditions.push(eq(booking.status, filter.status as 'pending' | 'confirmed' | 'cancelled' | 'no_show' | 'rescheduled'));
    }

    if (filter.from) {
      const from = filter.from;
      conditions.push(sql`${availability.date} >= ${from}`);
    }

    if (filter.to) {
      const to = filter.to;
      conditions.push(sql`${availability.date} <= ${to}`);
    }

    const rows = await this.drizzle.db
      .select({
        bookingId:  booking.id,
        availDate:  availability.date,
        startTime:  availability.startTime,
        endTime:    availability.endTime,
        status:     booking.status,
        source:     booking.source,
        concern:    booking.concern,
        isVisited:  booking.isVisited,
        firstName:  user.firstName,
        lastName:   user.lastName,
      })
      .from(booking)
      .innerJoin(patient,          eq(booking.patientId,               patient.id))
      .innerJoin(availability,     eq(booking.availabilityId,           availability.id))
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId,  doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,        doctor.id))
      .innerJoin(user,             eq(doctor.userId,                    user.id))
      .where(and(...conditions))
      .limit(500);

    return rows.map((r) => toAppointment(r as AppointmentJoinRow));
  }
}
