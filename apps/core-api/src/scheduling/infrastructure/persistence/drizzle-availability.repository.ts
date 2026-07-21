import { Injectable } from '@nestjs/common';
import { eq, and, asc, desc, gte, lte, inArray } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { ok, err, NotFoundError, ValidationError } from '../../../shared-kernel/domain/result.js';
import type { Result, DomainError } from '../../../shared-kernel/domain/result.js';
import type {
  AvailabilityRepositoryPort,
  AvailabilityScheduleDto,
  AvailabilityOverrideDto,
  CreateScheduleInput,
  CreateOverrideInput,
  FindOpenSlotsParams,
  FindPublishedSlotsParams,
  GetCalendarParams,
  CalendarSlotEntry,
  OpenSlot,
  PublishedSlot,
  ReceptionSlotEntry,
  GetReceptionDayParams,
  LeaveRequestDto,
  CreateLeaveInput,
  UpdateLeaveStatusInput,
  ListLeaveParams,
} from '../../domain/ports/outbound/availability-repository.port.js';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  availability,
  doctorDepartment,
  booking,
  doctor,
  department,
  user,
  patient,
  queueEntry,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';

// ─── Row types ────────────────────────────────────────────────────────────────

type AvailabilityRow  = typeof availability.$inferSelect;
type DoctorDeptRow    = typeof doctorDepartment.$inferSelect;

// ─── Mapping helpers ──────────────────────────────────────────────────────────

/**
 * Maps a joined availability + doctor_department row to AvailabilityScheduleDto.
 * Each slot becomes a schedule whose single rule carries the day-of-week derived
 * from slot.date.
 */
function toScheduleDto(
  slot: AvailabilityRow,
  dept: Pick<DoctorDeptRow, 'organisationId' | 'doctorId'>,
): AvailabilityScheduleDto {
  return {
    id:             slot.id,
    organizationId: dept.organisationId,
    ownerUserId:    dept.doctorId,
    name:           'Availability',
    timezone:       'UTC',
    isDefault:      slot.isAvailable,
    rules: [
      {
        id:         slot.id,
        dayOfWeek:  slot.date.getDay(),
        startTime:  slot.startTime,
        endTime:    slot.endTime,
      },
    ],
    createdAt: slot.createdAt,
    updatedAt: slot.updatedAt ?? slot.createdAt,
  };
}

/**
 * Maps a joined unavailable availability + doctor_department row to AvailabilityOverrideDto.
 */
function toOverrideDto(
  slot: AvailabilityRow,
  dept: Pick<DoctorDeptRow, 'organisationId' | 'doctorId'>,
): AvailabilityOverrideDto {
  return {
    id:             slot.id,
    organizationId: dept.organisationId,
    ownerUserId:    dept.doctorId,
    date:           slot.date,
    available:      slot.isAvailable,
    startTime:      slot.startTime,
    endTime:        slot.endTime,
    overrideType:   slot.overrideType ?? 'other',
    reason:         slot.reason ?? null,
    createdAt:      slot.createdAt,
  };
}

/**
 * Returns the date of the next occurrence of dayOfWeek (0=Sun … 6=Sat) on or
 * after today (UTC).  Used when creating a schedule from a recurring-rule input.
 */
function nextOccurrence(dayOfWeek: number): Date {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const todayDow = today.getUTCDay();
  const delta = (dayOfWeek - todayDow + 7) % 7;
  const result = new Date(today);
  result.setUTCDate(today.getUTCDate() + delta);
  return result;
}

// ─── Repository ───────────────────────────────────────────────────────────────

@Injectable()
export class DrizzleAvailabilityRepository implements AvailabilityRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  // ─── Open slots ────────────────────────────────────────────────────────────

  async findOpenSlots(params: FindOpenSlotsParams): Promise<OpenSlot[]> {
    // Step 1: All availability slots for this doctor in the date range.
    // doctorDepartment.doctorId = doctor.id (the doctor table PK), and
    // the availability.repository uses doctorId = ownerUserId (a pre-existing
    // inconsistency). For this query we follow the booking repo's join pattern:
    // doctorDepartment.doctorId references doctor.id, doctor.userId = user UUID.
    // Here params.doctorUserId IS the user UUID (hostId from the controller),
    // so we must join through the doctor table.
    const slots = await this.drizzle.db
      .select({
        id:                 availability.id,
        date:               availability.date,
        startTime:          availability.startTime,
        endTime:            availability.endTime,
        doctorDepartmentId: availability.doctorDepartmentId,
      })
      .from(availability)
      .innerJoin(
        doctorDepartment,
        eq(availability.doctorDepartmentId, doctorDepartment.id),
      )
      .where(
        and(
          eq(doctorDepartment.organisationId, params.organizationId),
          eq(availability.isAvailable, true),
          gte(availability.date, params.dateFrom),
          lte(availability.date, params.dateTo),
        ),
      )
      .orderBy(asc(availability.date));

    if (slots.length === 0) return [];

    // Step 2: Find confirmed bookings that have consumed any of these slots.
    const slotIds = slots.map((s) => s.id);
    const confirmedBookings = await this.drizzle.db
      .select({ availabilityId: booking.availabilityId })
      .from(booking)
      .where(
        and(
          eq(booking.status, 'confirmed'),
          inArray(booking.availabilityId, slotIds),
        ),
      );

    const bookedIds = new Set(confirmedBookings.map((b) => b.availabilityId));

    return slots.filter((s) => !bookedIds.has(s.id));
  }

  // ─── Patient-facing published slots ────────────────────────────────────────

  async findPublishedSlots(params: FindPublishedSlotsParams): Promise<PublishedSlot[]> {
    const conditions = [
      eq(doctorDepartment.organisationId, params.organisationId),
      eq(availability.isAvailable, true),
      gte(availability.date, params.from),
      lte(availability.date, params.to),
    ];
    if (params.doctorId)     conditions.push(eq(doctor.id,     params.doctorId));
    if (params.departmentId) conditions.push(eq(department.id, params.departmentId));

    const rows = await this.drizzle.db
      .select({
        slotId:         availability.id,
        date:           availability.date,
        startTime:      availability.startTime,
        endTime:        availability.endTime,
        doctorId:       doctor.id,
        firstName:      user.firstName,
        lastName:       user.lastName,
        departmentId:   department.id,
        departmentName: department.name,
      })
      .from(availability)
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,       doctor.id))
      .innerJoin(user,             eq(doctor.userId,                   user.id))
      .leftJoin(department,        eq(doctorDepartment.departmentId,   department.id))
      .where(and(...conditions))
      .orderBy(asc(availability.date), asc(availability.startTime));

    if (rows.length === 0) return [];

    // Exclude slots already booked (confirmed)
    const slotIds = rows.map((r) => r.slotId);
    const booked = await this.drizzle.db
      .select({ availabilityId: booking.availabilityId })
      .from(booking)
      .where(and(eq(booking.status, 'confirmed'), inArray(booking.availabilityId, slotIds)));
    const bookedIds = new Set(booked.map((b) => b.availabilityId));

    return rows
      .filter((r) => !bookedIds.has(r.slotId))
      .map((r) => ({
        slotId:     r.slotId,
        date:       r.date,
        startTime:  r.startTime,
        endTime:    r.endTime,
        doctor: {
          id:   r.doctorId,
          name: [r.firstName, r.lastName].filter(Boolean).join(' '),
        },
        department: r.departmentId
          ? { id: r.departmentId, name: r.departmentName! }
          : null,
      }));
  }

  // ─── Schedules ─────────────────────────────────────────────────────────────

  async listSchedules(organizationId: string, ownerUserId: string): Promise<AvailabilityScheduleDto[]> {
    const rows = await this.drizzle.db
      .select({
        slot: availability,
        dept: {
          organisationId: doctorDepartment.organisationId,
          doctorId:       doctorDepartment.doctorId,
        },
      })
      .from(availability)
      .innerJoin(
        doctorDepartment,
        eq(availability.doctorDepartmentId, doctorDepartment.id),
      )
      .where(
        and(
          eq(doctorDepartment.organisationId, organizationId),
          eq(doctorDepartment.doctorId, ownerUserId),
          eq(availability.isAvailable, true),
        ),
      )
      .orderBy(desc(availability.createdAt));

    return rows.map(({ slot, dept }) => toScheduleDto(slot, dept));
  }

  async findSchedule(id: string, organizationId: string): Promise<AvailabilityScheduleDto | null> {
    const [row] = await this.drizzle.db
      .select({
        slot: availability,
        dept: {
          organisationId: doctorDepartment.organisationId,
          doctorId:       doctorDepartment.doctorId,
        },
      })
      .from(availability)
      .innerJoin(
        doctorDepartment,
        eq(availability.doctorDepartmentId, doctorDepartment.id),
      )
      .where(
        and(
          eq(availability.id, id),
          eq(doctorDepartment.organisationId, organizationId),
        ),
      )
      .limit(1);

    if (!row) return null;
    return toScheduleDto(row.slot, row.dept);
  }

  async createSchedule(input: CreateScheduleInput): Promise<Result<AvailabilityScheduleDto, DomainError>> {
    // Locate the doctor_department record for this owner in this organisation.
    const [dept] = await this.drizzle.db
      .select()
      .from(doctorDepartment)
      .where(
        and(
          eq(doctorDepartment.organisationId, input.organizationId),
          eq(doctorDepartment.doctorId, input.ownerUserId),
          eq(doctorDepartment.isActive, true),
        ),
      )
      .limit(1);

    if (!dept) {
      return err(new ValidationError(
        `No active doctor_department found for doctor ${input.ownerUserId} in organisation ${input.organizationId}`,
      ));
    }

    if (input.rules.length === 0) {
      return err(new ValidationError('At least one rule is required to create a schedule'));
    }

    const now = new Date();
    const insertedRows: AvailabilityRow[] = [];

    for (const rule of input.rules) {
      const [inserted] = await this.drizzle.db
        .insert(availability)
        .values({
          id:                 randomUUID(),
          doctorDepartmentId: dept.id,
          date:               nextOccurrence(rule.dayOfWeek),
          startTime:          rule.startTime,
          endTime:            rule.endTime,
          isAvailable:        input.isDefault,
          createdAt:          now,
          createdBy:          input.ownerUserId,
          updatedAt:          now,
          updatedBy:          input.ownerUserId,
        })
        .returning();
      insertedRows.push(inserted!);
    }

    // Return the first inserted slot mapped as the representative schedule.
    return ok(toScheduleDto(insertedRows[0]!, {
      organisationId: dept.organisationId,
      doctorId:       dept.doctorId,
    }));
  }

  async updateSchedule(
    id: string,
    organizationId: string,
    patch: Partial<Pick<CreateScheduleInput, 'name' | 'timezone' | 'isDefault' | 'rules'>>,
  ): Promise<Result<AvailabilityScheduleDto, DomainError>> {
    // Verify the slot belongs to the correct organisation via join.
    const [existing] = await this.drizzle.db
      .select({
        slot: availability,
        dept: {
          organisationId: doctorDepartment.organisationId,
          doctorId:       doctorDepartment.doctorId,
        },
      })
      .from(availability)
      .innerJoin(
        doctorDepartment,
        eq(availability.doctorDepartmentId, doctorDepartment.id),
      )
      .where(
        and(
          eq(availability.id, id),
          eq(doctorDepartment.organisationId, organizationId),
        ),
      )
      .limit(1);

    if (!existing) return err(new NotFoundError('Schedule', id));

    const set: Partial<typeof availability.$inferInsert> = { updatedAt: new Date() };
    if (patch.isDefault !== undefined) set.isAvailable = patch.isDefault;

    const [updated] = await this.drizzle.db
      .update(availability)
      .set(set)
      .where(eq(availability.id, id))
      .returning();

    if (!updated) return err(new NotFoundError('Schedule', id));

    return ok(toScheduleDto(updated, existing.dept));
  }

  async deleteSchedule(id: string, organizationId: string): Promise<Result<void, DomainError>> {
    // Verify org ownership before deletion via a join-based lookup.
    const [existing] = await this.drizzle.db
      .select({ slotId: availability.id })
      .from(availability)
      .innerJoin(
        doctorDepartment,
        eq(availability.doctorDepartmentId, doctorDepartment.id),
      )
      .where(
        and(
          eq(availability.id, id),
          eq(doctorDepartment.organisationId, organizationId),
        ),
      )
      .limit(1);

    if (!existing) return err(new NotFoundError('Schedule', id));

    await this.drizzle.db
      .delete(availability)
      .where(eq(availability.id, id));

    return ok(undefined);
  }

  // ─── Rules ─────────────────────────────────────────────────────────────────

  /**
   * A slot IS a rule. listRules returns the single rule embedded in the schedule.
   */
  async listRules(
    scheduleId: string,
    organizationId: string,
  ): Promise<AvailabilityScheduleDto['rules'] | null> {
    const schedule = await this.findSchedule(scheduleId, organizationId);
    if (!schedule) return null;
    return schedule.rules;
  }

  /**
   * Adding a rule means inserting a new availability slot for the same
   * doctor_department as the reference slot (scheduleId).
   */
  async addRule(
    scheduleId: string,
    organizationId: string,
    rule: { dayOfWeek: number; startTime: string; endTime: string },
  ): Promise<Result<{ id: string; dayOfWeek: number; startTime: string; endTime: string }, DomainError>> {
    // Look up the reference slot to get doctor_department_id and audit fields.
    const [ref] = await this.drizzle.db
      .select({
        slot: availability,
        dept: {
          id:             doctorDepartment.id,
          doctorId:       doctorDepartment.doctorId,
          organisationId: doctorDepartment.organisationId,
        },
      })
      .from(availability)
      .innerJoin(
        doctorDepartment,
        eq(availability.doctorDepartmentId, doctorDepartment.id),
      )
      .where(
        and(
          eq(availability.id, scheduleId),
          eq(doctorDepartment.organisationId, organizationId),
        ),
      )
      .limit(1);

    if (!ref) return err(new NotFoundError('Schedule', scheduleId));

    const now = new Date();
    const [inserted] = await this.drizzle.db
      .insert(availability)
      .values({
        id:                 randomUUID(),
        doctorDepartmentId: ref.dept.id,
        date:               nextOccurrence(rule.dayOfWeek),
        startTime:          rule.startTime,
        endTime:            rule.endTime,
        isAvailable:        true,
        createdAt:          now,
        createdBy:          ref.dept.doctorId,
        updatedAt:          now,
        updatedBy:          ref.dept.doctorId,
      })
      .returning();

    return ok({
      id:        inserted!.id,
      dayOfWeek: inserted!.date.getDay(),
      startTime: inserted!.startTime,
      endTime:   inserted!.endTime,
    });
  }

  async removeRule(
    scheduleId: string,
    organizationId: string,
    ruleId: string,
  ): Promise<Result<void, DomainError>> {
    // Confirm the parent schedule exists in this org.
    const [ref] = await this.drizzle.db
      .select({ slotId: availability.id })
      .from(availability)
      .innerJoin(
        doctorDepartment,
        eq(availability.doctorDepartmentId, doctorDepartment.id),
      )
      .where(
        and(
          eq(availability.id, scheduleId),
          eq(doctorDepartment.organisationId, organizationId),
        ),
      )
      .limit(1);

    if (!ref) return err(new NotFoundError('Schedule', scheduleId));

    // Delete the rule slot.
    const deleted = await this.drizzle.db
      .delete(availability)
      .where(eq(availability.id, ruleId))
      .returning({ id: availability.id });

    if (deleted.length === 0) return err(new NotFoundError('Rule', ruleId));
    return ok(undefined);
  }

  // ─── Overrides ─────────────────────────────────────────────────────────────

  /**
   * Overrides are slots where is_available=false.
   */
  async listOverrides(organizationId: string, ownerUserId: string): Promise<AvailabilityOverrideDto[]> {
    const rows = await this.drizzle.db
      .select({
        slot: availability,
        dept: {
          organisationId: doctorDepartment.organisationId,
          doctorId:       doctorDepartment.doctorId,
        },
      })
      .from(availability)
      .innerJoin(
        doctorDepartment,
        eq(availability.doctorDepartmentId, doctorDepartment.id),
      )
      .where(
        and(
          eq(doctorDepartment.organisationId, organizationId),
          eq(doctorDepartment.doctorId, ownerUserId),
          eq(availability.isAvailable, false),
        ),
      )
      .orderBy(asc(availability.date));

    return rows.map(({ slot, dept }) => toOverrideDto(slot, dept));
  }

  async createOverride(input: CreateOverrideInput): Promise<Result<AvailabilityOverrideDto, DomainError>> {
    const [dept] = await this.drizzle.db
      .select()
      .from(doctorDepartment)
      .where(
        and(
          eq(doctorDepartment.organisationId, input.organizationId),
          eq(doctorDepartment.doctorId, input.ownerUserId),
          eq(doctorDepartment.isActive, true),
        ),
      )
      .limit(1);

    if (!dept) {
      return err(new ValidationError(
        `No active doctor_department found for doctor ${input.ownerUserId} in organisation ${input.organizationId}`,
      ));
    }

    const now = new Date();
    const [inserted] = await this.drizzle.db
      .insert(availability)
      .values({
        id:                 randomUUID(),
        doctorDepartmentId: dept.id,
        date:               input.date,
        startTime:          input.startTime ?? '00:00',
        endTime:            input.endTime   ?? '23:59',
        isAvailable:        input.available ?? false,
        overrideType:       input.overrideType ?? 'other',
        reason:             input.reason ?? null,
        createdAt:          now,
        createdBy:          input.ownerUserId,
        updatedAt:          now,
        updatedBy:          input.ownerUserId,
      })
      .returning();

    return ok(toOverrideDto(inserted!, {
      organisationId: dept.organisationId,
      doctorId:       dept.doctorId,
    }));
  }

  async deleteOverride(id: string, organizationId: string): Promise<Result<void, DomainError>> {
    const [existing] = await this.drizzle.db
      .select({ slotId: availability.id })
      .from(availability)
      .innerJoin(
        doctorDepartment,
        eq(availability.doctorDepartmentId, doctorDepartment.id),
      )
      .where(
        and(
          eq(availability.id, id),
          eq(doctorDepartment.organisationId, organizationId),
        ),
      )
      .limit(1);

    if (!existing) return err(new NotFoundError('Override', id));

    await this.drizzle.db
      .delete(availability)
      .where(eq(availability.id, id));

    return ok(undefined);
  }

  // ─── Reception day view ────────────────────────────────────────────────────

  async getReceptionDayView(params: GetReceptionDayParams): Promise<ReceptionSlotEntry[]> {
    const conditions = [
      eq(doctorDepartment.organisationId, params.organisationId),
      eq(availability.date, params.date),
    ];
    if (params.doctorId)     conditions.push(eq(doctor.id,       params.doctorId));
    if (params.doctorUserId) conditions.push(eq(doctor.userId,   params.doctorUserId));
    if (params.departmentId) conditions.push(eq(department.id,   params.departmentId));

    const rows = await this.drizzle.db
      .select({
        slotId:          availability.id,
        date:            availability.date,
        startTime:       availability.startTime,
        endTime:         availability.endTime,
        isAvailable:     availability.isAvailable,
        doctorId:        doctor.id,
        firstName:       user.firstName,
        lastName:        user.lastName,
        departmentId:    department.id,
        departmentName:  department.name,
        bookingId:       booking.id,
        bookingStatus:   booking.status,
        source:          booking.source,
        concern:         booking.concern,
        checkedInAt:     booking.checkedInAt,
        isVisited:       booking.isVisited,
        patientId:       patient.id,
        patientName:     patient.name,
        patientPhone:    patient.phoneNumber,
        queueEntryId:    queueEntry.id,
        queuePosition:   queueEntry.position,
        queueStatus:     queueEntry.status,
        calledAt:        queueEntry.calledAt,
      })
      .from(availability)
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,       doctor.id))
      .innerJoin(user,             eq(doctor.userId,                   user.id))
      .leftJoin(department,        eq(doctorDepartment.departmentId,   department.id))
      .leftJoin(booking,           and(
        eq(booking.availabilityId, availability.id),
        inArray(booking.status, ['pending', 'confirmed', 'no_show']),
      ))
      .leftJoin(patient,           eq(booking.patientId,  patient.id))
      .leftJoin(queueEntry,        eq(queueEntry.bookingId, booking.id))
      .where(and(...conditions))
      .orderBy(asc(availability.startTime), asc(doctor.id));

    return rows.map((r) => ({
      slotId:         r.slotId,
      date:           r.date,
      startTime:      r.startTime,
      endTime:        r.endTime,
      isAvailable:    r.isAvailable,
      doctorId:       r.doctorId,
      doctorName:     [r.firstName, r.lastName].filter(Boolean).join(' '),
      departmentId:   r.departmentId   ?? null,
      departmentName: r.departmentName ?? null,
      bookingId:      r.bookingId      ?? null,
      bookingStatus:  r.bookingStatus  ?? null,
      source:         r.source         ?? null,
      concern:        r.concern        ?? null,
      checkedInAt:    r.checkedInAt    ?? null,
      isVisited:      r.isVisited      ?? null,
      patientId:      r.patientId      ?? null,
      patientName:    r.patientName    ?? null,
      patientPhone:   r.patientPhone   ?? null,
      queueEntryId:   r.queueEntryId   ?? null,
      queuePosition:  r.queuePosition  ?? null,
      queueStatus:    r.queueStatus    ?? null,
      calledAt:       r.calledAt       ?? null,
    }));
  }

  // ─── Unified calendar view ─────────────────────────────────────────────────

  async getCalendarView(params: GetCalendarParams): Promise<CalendarSlotEntry[]> {
    const conditions = [
      eq(doctorDepartment.organisationId, params.organisationId),
      gte(availability.date, params.from),
      lte(availability.date, params.to),
    ];
    if (params.doctorId)     conditions.push(eq(doctor.id,     params.doctorId));
    if (params.departmentId) conditions.push(eq(department.id, params.departmentId));

    const rows = await this.drizzle.db
      .select({
        slotId:         availability.id,
        date:           availability.date,
        startTime:      availability.startTime,
        endTime:        availability.endTime,
        isAvailable:    availability.isAvailable,
        doctorId:       doctor.id,
        firstName:      user.firstName,
        lastName:       user.lastName,
        departmentId:   department.id,
        departmentName: department.name,
        bookingId:      booking.id,
        patientName:    patient.name,
        bookingStatus:  booking.status,
      })
      .from(availability)
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,       doctor.id))
      .innerJoin(user,             eq(doctor.userId,                   user.id))
      .leftJoin(department,        eq(doctorDepartment.departmentId,   department.id))
      .leftJoin(booking,           and(
        eq(booking.availabilityId, availability.id),
        inArray(booking.status, ['pending', 'confirmed', 'no_show']),
      ))
      .leftJoin(patient,           eq(booking.patientId, patient.id))
      .where(and(...conditions))
      .orderBy(asc(availability.date), asc(availability.startTime), asc(doctor.id));

    return rows.map((r) => ({
      slotId:         r.slotId,
      date:           r.date,
      startTime:      r.startTime,
      endTime:        r.endTime,
      isAvailable:    r.isAvailable,
      doctorId:       r.doctorId,
      doctorName:     [r.firstName, r.lastName].filter(Boolean).join(' '),
      departmentId:   r.departmentId ?? null,
      departmentName: r.departmentName ?? null,
      bookingId:      r.bookingId ?? null,
      patientName:    r.patientName ?? null,
      bookingStatus:  r.bookingStatus ?? null,
    }));
  }

  // ── Leave (doctor_leave collapsed into availability) ────────────────────────

  async listLeave(params: ListLeaveParams): Promise<LeaveRequestDto[]> {
    const conditions = [
      eq(availability.overrideType, 'leave'),
      eq(doctorDepartment.organisationId, params.organisationId),
    ];
    if (params.from)         conditions.push(gte(availability.date, params.from));
    if (params.to)           conditions.push(lte(availability.date, params.to));
    if (params.leaveStatus)  conditions.push(eq(availability.leaveStatus, params.leaveStatus));
    if (params.doctorUserId) conditions.push(eq(user.id, params.doctorUserId));

    const rows = await this.drizzle.db
      .selectDistinctOn([availability.leaveGroupId], {
        leaveGroupId:   availability.leaveGroupId,
        doctorUserId:   user.id,
        organisationId: doctorDepartment.organisationId,
        date:           availability.date,
        leaveType:      availability.leaveType,
        leaveStatus:    availability.leaveStatus,
        reason:         availability.reason,
        approvedBy:     availability.approvedBy,
        approvedAt:     availability.approvedAt,
        createdAt:      availability.createdAt,
        createdBy:      availability.createdBy,
      })
      .from(availability)
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId, doctor.id))
      .innerJoin(user,             eq(doctor.userId, user.id))
      .where(and(...conditions))
      .orderBy(availability.leaveGroupId, asc(availability.date));

    return rows
      .filter(r => r.leaveGroupId !== null)
      .map(r => this.toLeaveDto(r));
  }

  async createLeave(input: CreateLeaveInput): Promise<LeaveRequestDto> {
    const leaveGroupId = randomUUID();
    const dates = this.expandDateRange(input.startDate, input.endDate);

    const rows = await this.drizzle.db.insert(availability).values(
      dates.map(date => ({
        id:                 randomUUID(),
        doctorDepartmentId: input.doctorDepartmentId,
        date,
        startTime:          '00:00:00',
        endTime:            '23:59:00',
        isAvailable:        false,
        overrideType:       'leave' as const,
        reason:             input.reason ?? null,
        leaveGroupId,
        leaveType:          input.leaveType,
        leaveStatus:        'pending' as const,
        approvedBy:         null,
        approvedAt:         null,
        createdAt:          new Date(),
        createdBy:          input.requestedByUserId,
        updatedAt:          null,
        updatedBy:          null,
      })),
    ).returning();

    const first = rows[0]!;
    return {
      leaveGroupId,
      doctorUserId:   input.doctorUserId,
      organisationId: input.organisationId,
      startDate:      input.startDate,
      endDate:        input.endDate,
      leaveType:      first.leaveType!,
      reason:         first.reason ?? null,
      leaveStatus:    first.leaveStatus!,
      approvedBy:     null,
      approvedAt:     null,
      createdAt:      first.createdAt,
      createdBy:      first.createdBy,
    };
  }

  async updateLeaveStatus(leaveGroupId: string, organisationId: string, input: UpdateLeaveStatusInput): Promise<LeaveRequestDto | null> {
    const validDeptIds = this.drizzle.db
      .select({ id: doctorDepartment.id })
      .from(doctorDepartment)
      .where(eq(doctorDepartment.organisationId, organisationId));

    const rows = await this.drizzle.db
      .update(availability)
      .set({
        leaveStatus: input.leaveStatus,
        approvedBy:  input.approvedByUserId ?? null,
        approvedAt:  input.approvedByUserId ? new Date() : null,
        updatedAt:   new Date(),
        updatedBy:   input.updatedByUserId,
      })
      .where(and(
        eq(availability.leaveGroupId, leaveGroupId),
        inArray(availability.doctorDepartmentId, validDeptIds),
      ))
      .returning();

    if (rows.length === 0) return null;
    const first = rows[0]!;
    const sorted = [...rows].sort((a, b) => (a.date as Date) > (b.date as Date) ? 1 : -1);
    return {
      leaveGroupId,
      doctorUserId:   input.doctorUserId,
      organisationId,
      startDate:      sorted[0]!.date as Date,
      endDate:        sorted[sorted.length - 1]!.date as Date,
      leaveType:      first.leaveType!,
      reason:         first.reason ?? null,
      leaveStatus:    first.leaveStatus!,
      approvedBy:     first.approvedBy ?? null,
      approvedAt:     first.approvedAt ?? null,
      createdAt:      first.createdAt,
      createdBy:      first.createdBy,
    };
  }

  async cancelLeave(leaveGroupId: string, organisationId: string, updatedByUserId: string, doctorUserId: string): Promise<LeaveRequestDto | null> {
    return this.updateLeaveStatus(leaveGroupId, organisationId, {
      leaveStatus: 'cancelled',
      updatedByUserId,
      doctorUserId,
    });
  }

  private expandDateRange(start: Date, end: Date): Date[] {
    const dates: Date[] = [];
    const cur = new Date(start);
    while (cur <= end) {
      dates.push(new Date(cur));
      cur.setDate(cur.getDate() + 1);
    }
    return dates;
  }

  private toLeaveDto(r: {
    leaveGroupId: string | null; doctorUserId: string; organisationId: string;
    date: Date; leaveType: string | null; leaveStatus: string | null;
    reason: string | null; approvedBy: string | null; approvedAt: Date | null;
    createdAt: Date; createdBy: string;
  }): LeaveRequestDto {
    return {
      leaveGroupId:   r.leaveGroupId!,
      doctorUserId:   r.doctorUserId,
      organisationId: r.organisationId,
      startDate:      r.date,
      endDate:        r.date,
      leaveType:      r.leaveType as LeaveRequestDto['leaveType'],
      reason:         r.reason,
      leaveStatus:    (r.leaveStatus ?? 'pending') as LeaveRequestDto['leaveStatus'],
      approvedBy:     r.approvedBy,
      approvedAt:     r.approvedAt,
      createdAt:      r.createdAt,
      createdBy:      r.createdBy,
    };
  }

}
