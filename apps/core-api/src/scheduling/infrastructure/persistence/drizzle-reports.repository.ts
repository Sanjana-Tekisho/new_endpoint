import { Injectable } from '@nestjs/common';
import { eq, and, gte, lte, sql, count, inArray, desc } from 'drizzle-orm';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  availability,
  booking,
  doctor,
  doctorDepartment,
  department,
  user,
  patient,
  queueEntry,
  auditHeader,
  auditDetail,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type {
  ReportsRepositoryPort,
  GetReportParams,
  DailyReport,
  DailyDoctorRow,
  DoctorReportRow,
  ChannelReportRow,
  NoShowReport,
  WaitTimeReport,
  WaitTimeRow,
  BookingExportRow,
  AuditEntry,
  AuditQueryParams,
} from '../../domain/ports/outbound/reports-repository.port.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

function toDateStr(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'string') return v.slice(0, 10);
  return String(v);
}

function n(v: unknown): number { return Number(v ?? 0); }

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil(p * sorted.length) - 1;
  return +(sorted[Math.max(0, idx)]!.toFixed(2));
}

function calcWaitRow(minutes: number[]): WaitTimeRow {
  const sorted = [...minutes].sort((a, b) => a - b);
  const avg = sorted.length > 0
    ? +(sorted.reduce((s, x) => s + x, 0) / sorted.length).toFixed(2)
    : 0;
  return {
    avgMinutes: avg,
    p50Minutes: percentile(sorted, 0.5),
    p90Minutes: percentile(sorted, 0.9),
    sampleSize: sorted.length,
  };
}

// ── Shared base conditions (availability → doctorDepartment join) ─────────────

function baseConditions(params: GetReportParams) {
  const conds = [
    eq(doctorDepartment.organisationId, params.organisationId),
    gte(availability.date, params.from),
    lte(availability.date, params.to),
    eq(availability.isAvailable, true),
  ];
  if (params.doctorId)     conds.push(eq(doctor.id,     params.doctorId));
  if (params.departmentId) conds.push(eq(department.id, params.departmentId));
  return conds;
}

@Injectable()
export class DrizzleReportsRepository implements ReportsRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  // ── Daily report ────────────────────────────────────────────────────────────

  async getDailyReport(params: GetReportParams): Promise<DailyReport> {
    const conds = baseConditions(params);

    const [summaryRow] = await this.drizzle.db
      .select({
        totalSlots: sql<number>`count(distinct ${availability.id})`,
        booked:     sql<number>`count(distinct case when ${booking.status} in ('confirmed','pending','no_show','rescheduled') then ${booking.id} end)`,
        checkedIn:  sql<number>`count(distinct case when ${booking.checkedInAt} is not null then ${booking.id} end)`,
        attended:   sql<number>`count(distinct case when ${booking.isVisited} = true then ${booking.id} end)`,
        noShow:     sql<number>`count(distinct case when ${booking.status} = 'no_show' then ${booking.id} end)`,
        cancelled:  sql<number>`count(distinct case when ${booking.status} = 'cancelled' then ${booking.id} end)`,
      })
      .from(availability)
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,       doctor.id))
      .innerJoin(user,             eq(doctor.userId,                   user.id))
      .leftJoin(department,        eq(doctorDepartment.departmentId,   department.id))
      .leftJoin(booking,           eq(booking.availabilityId,          availability.id))
      .where(and(...conds));

    const [queueRow] = await this.drizzle.db
      .select({ active: sql<number>`count(*)` })
      .from(queueEntry)
      .where(and(
        eq(queueEntry.organisationId, params.organisationId),
        gte(queueEntry.queueDate, params.from),
        lte(queueEntry.queueDate, params.to),
        sql`${queueEntry.status} in ('waiting','called')`,
      ));

    const doctorRows = await this.drizzle.db
      .select({
        doctorId:   doctor.id,
        firstName:  user.firstName,
        lastName:   user.lastName,
        totalSlots: sql<number>`count(distinct ${availability.id})`,
        booked:     sql<number>`count(distinct case when ${booking.status} in ('confirmed','pending','no_show','rescheduled') then ${booking.id} end)`,
        checkedIn:  sql<number>`count(distinct case when ${booking.checkedInAt} is not null then ${booking.id} end)`,
        attended:   sql<number>`count(distinct case when ${booking.isVisited} = true then ${booking.id} end)`,
        noShow:     sql<number>`count(distinct case when ${booking.status} = 'no_show' then ${booking.id} end)`,
        cancelled:  sql<number>`count(distinct case when ${booking.status} = 'cancelled' then ${booking.id} end)`,
      })
      .from(availability)
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,       doctor.id))
      .innerJoin(user,             eq(doctor.userId,                   user.id))
      .leftJoin(department,        eq(doctorDepartment.departmentId,   department.id))
      .leftJoin(booking,           eq(booking.availabilityId,          availability.id))
      .where(and(...conds))
      .groupBy(doctor.id, user.firstName, user.lastName);

    const byDoctor: DailyDoctorRow[] = doctorRows.map((r) => ({
      doctorId:   r.doctorId,
      doctorName: [r.firstName, r.lastName].filter(Boolean).join(' '),
      totalSlots: n(r.totalSlots),
      booked:     n(r.booked),
      checkedIn:  n(r.checkedIn),
      attended:   n(r.attended),
      noShow:     n(r.noShow),
      cancelled:  n(r.cancelled),
    }));

    return {
      date: toDateStr(params.from),
      summary: {
        totalSlots:  n(summaryRow?.totalSlots),
        booked:      n(summaryRow?.booked),
        checkedIn:   n(summaryRow?.checkedIn),
        attended:    n(summaryRow?.attended),
        noShow:      n(summaryRow?.noShow),
        cancelled:   n(summaryRow?.cancelled),
        queueActive: n(queueRow?.active),
      },
      byDoctor,
    };
  }

  // ── Doctor report ───────────────────────────────────────────────────────────

  async getDoctorReport(params: GetReportParams): Promise<DoctorReportRow[]> {
    const conds = baseConditions(params);

    const doctorRows = await this.drizzle.db
      .select({
        doctorId:       doctor.id,
        firstName:      user.firstName,
        lastName:       user.lastName,
        departmentName: department.name,
        totalSlots:     sql<number>`count(distinct ${availability.id})`,
        booked:         sql<number>`count(distinct case when ${booking.status} in ('confirmed','pending','no_show','rescheduled') then ${booking.id} end)`,
        attended:       sql<number>`count(distinct case when ${booking.isVisited} = true then ${booking.id} end)`,
        noShow:         sql<number>`count(distinct case when ${booking.status} = 'no_show' then ${booking.id} end)`,
        cancelled:      sql<number>`count(distinct case when ${booking.status} = 'cancelled' then ${booking.id} end)`,
      })
      .from(availability)
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,       doctor.id))
      .innerJoin(user,             eq(doctor.userId,                   user.id))
      .leftJoin(department,        eq(doctorDepartment.departmentId,   department.id))
      .leftJoin(booking,           eq(booking.availabilityId,          availability.id))
      .where(and(...conds))
      .groupBy(doctor.id, user.firstName, user.lastName, department.name);

    // Wait times per doctor (separate query — only rows where both timestamps exist)
    const waitRows = await this.drizzle.db
      .select({
        doctorId:    doctor.id,
        waitMinutes: sql<number>`extract(epoch from (${queueEntry.calledAt} - ${booking.checkedInAt})) / 60`,
      })
      .from(queueEntry)
      .innerJoin(booking,          eq(booking.id,                      queueEntry.bookingId))
      .innerJoin(availability,     eq(availability.id,                 booking.availabilityId))
      .innerJoin(doctorDepartment, eq(doctorDepartment.id,             availability.doctorDepartmentId))
      .innerJoin(doctor,           eq(doctor.id,                       doctorDepartment.doctorId))
      .where(and(
        eq(doctorDepartment.organisationId, params.organisationId),
        gte(queueEntry.queueDate, params.from),
        lte(queueEntry.queueDate, params.to),
        sql`${queueEntry.calledAt} is not null`,
        sql`${booking.checkedInAt} is not null`,
        ...(params.doctorId ? [eq(doctor.id, params.doctorId)] : []),
      ));

    const waitByDoctor = new Map<string, number[]>();
    for (const r of waitRows) {
      const list = waitByDoctor.get(r.doctorId) ?? [];
      list.push(Number(r.waitMinutes));
      waitByDoctor.set(r.doctorId, list);
    }

    return doctorRows.map((r) => {
      const total   = n(r.totalSlots);
      const booked  = n(r.booked);
      const attended = n(r.attended);
      const minutes = waitByDoctor.get(r.doctorId);
      const avgWait = minutes && minutes.length > 0
        ? +(minutes.reduce((s, x) => s + x, 0) / minutes.length).toFixed(2)
        : null;

      return {
        doctorId:        r.doctorId,
        doctorName:      [r.firstName, r.lastName].filter(Boolean).join(' '),
        departmentName:  r.departmentName ?? null,
        totalSlots:      total,
        booked,
        attended,
        noShow:          n(r.noShow),
        cancelled:       n(r.cancelled),
        utilizationRate: total    > 0 ? +(booked   / total).toFixed(4)   : 0,
        attendanceRate:  booked   > 0 ? +(attended / booked).toFixed(4)  : 0,
        avgWaitMinutes:  avgWait,
      };
    });
  }

  // ── Channel report ──────────────────────────────────────────────────────────

  async getChannelReport(params: GetReportParams): Promise<ChannelReportRow[]> {
    const rows = await this.drizzle.db
      .select({
        source:   booking.source,
        total:    sql<number>`count(*)`,
        attended: sql<number>`count(case when ${booking.isVisited} = true then 1 end)`,
        noShow:   sql<number>`count(case when ${booking.status} = 'no_show' then 1 end)`,
        cancelled:sql<number>`count(case when ${booking.status} = 'cancelled' then 1 end)`,
      })
      .from(booking)
      .innerJoin(availability,     eq(availability.id,                 booking.availabilityId))
      .innerJoin(doctorDepartment, eq(doctorDepartment.id,             availability.doctorDepartmentId))
      .leftJoin(department,        eq(department.id,                   doctorDepartment.departmentId))
      .where(and(
        eq(doctorDepartment.organisationId, params.organisationId),
        gte(availability.date, params.from),
        lte(availability.date, params.to),
        ...(params.departmentId ? [eq(department.id, params.departmentId)] : []),
      ))
      .groupBy(booking.source)
      .orderBy(sql`count(*) desc`);

    return rows.map((r) => ({
      source:    r.source ?? 'unknown',
      total:     n(r.total),
      attended:  n(r.attended),
      noShow:    n(r.noShow),
      cancelled: n(r.cancelled),
    }));
  }

  // ── No-show / cancellation report ───────────────────────────────────────────

  async getNoShowReport(params: GetReportParams): Promise<NoShowReport> {
    const conds = [
      eq(doctorDepartment.organisationId, params.organisationId),
      gte(availability.date, params.from),
      lte(availability.date, params.to),
    ];
    if (params.doctorId)     conds.push(eq(doctor.id,     params.doctorId));
    if (params.departmentId) conds.push(eq(department.id, params.departmentId));

    const [summaryRow] = await this.drizzle.db
      .select({
        totalBooked: sql<number>`count(case when ${booking.status} in ('confirmed','pending','no_show','rescheduled') then 1 end)`,
        noShow:      sql<number>`count(case when ${booking.status} = 'no_show' then 1 end)`,
        cancelled:   sql<number>`count(case when ${booking.status} = 'cancelled' then 1 end)`,
      })
      .from(booking)
      .innerJoin(availability,     eq(availability.id,              booking.availabilityId))
      .innerJoin(doctorDepartment, eq(doctorDepartment.id,          availability.doctorDepartmentId))
      .innerJoin(doctor,           eq(doctor.id,                    doctorDepartment.doctorId))
      .leftJoin(department,        eq(department.id,                doctorDepartment.departmentId))
      .where(and(...conds));

    const totalBooked = n(summaryRow?.totalBooked);
    const noShowTotal = n(summaryRow?.noShow);
    const cancelledTotal = n(summaryRow?.cancelled);

    const byDateRows = await this.drizzle.db
      .select({
        date:      availability.date,
        booked:    sql<number>`count(case when ${booking.status} in ('confirmed','pending','no_show','rescheduled') then 1 end)`,
        noShow:    sql<number>`count(case when ${booking.status} = 'no_show' then 1 end)`,
        cancelled: sql<number>`count(case when ${booking.status} = 'cancelled' then 1 end)`,
      })
      .from(booking)
      .innerJoin(availability,     eq(availability.id,              booking.availabilityId))
      .innerJoin(doctorDepartment, eq(doctorDepartment.id,          availability.doctorDepartmentId))
      .innerJoin(doctor,           eq(doctor.id,                    doctorDepartment.doctorId))
      .leftJoin(department,        eq(department.id,                doctorDepartment.departmentId))
      .where(and(...conds))
      .groupBy(availability.date)
      .orderBy(availability.date);

    const byDoctorRows = await this.drizzle.db
      .select({
        doctorId:  doctor.id,
        firstName: user.firstName,
        lastName:  user.lastName,
        booked:    sql<number>`count(case when ${booking.status} in ('confirmed','pending','no_show','rescheduled') then 1 end)`,
        noShow:    sql<number>`count(case when ${booking.status} = 'no_show' then 1 end)`,
        cancelled: sql<number>`count(case when ${booking.status} = 'cancelled' then 1 end)`,
      })
      .from(booking)
      .innerJoin(availability,     eq(availability.id,              booking.availabilityId))
      .innerJoin(doctorDepartment, eq(doctorDepartment.id,          availability.doctorDepartmentId))
      .innerJoin(doctor,           eq(doctor.id,                    doctorDepartment.doctorId))
      .innerJoin(user,             eq(user.id,                      doctor.userId))
      .leftJoin(department,        eq(department.id,                doctorDepartment.departmentId))
      .where(and(...conds))
      .groupBy(doctor.id, user.firstName, user.lastName);

    return {
      summary: {
        totalBooked,
        noShow:           noShowTotal,
        cancelled:        cancelledTotal,
        noShowRate:       totalBooked > 0 ? +(noShowTotal    / totalBooked).toFixed(4) : 0,
        cancellationRate: totalBooked > 0 ? +(cancelledTotal / totalBooked).toFixed(4) : 0,
      },
      byDate: byDateRows.map((r) => ({
        date:      toDateStr(r.date),
        booked:    n(r.booked),
        noShow:    n(r.noShow),
        cancelled: n(r.cancelled),
      })),
      byDoctor: byDoctorRows.map((r) => ({
        doctorId:   r.doctorId,
        doctorName: [r.firstName, r.lastName].filter(Boolean).join(' '),
        booked:     n(r.booked),
        noShow:     n(r.noShow),
        cancelled:  n(r.cancelled),
      })),
    };
  }

  // ── Wait-time report ────────────────────────────────────────────────────────

  async getWaitTimeReport(params: GetReportParams): Promise<WaitTimeReport> {
    const baseConds = [
      eq(doctorDepartment.organisationId, params.organisationId),
      gte(queueEntry.queueDate, params.from),
      lte(queueEntry.queueDate, params.to),
      sql`${queueEntry.calledAt} is not null`,
      sql`${booking.checkedInAt} is not null`,
    ];
    if (params.doctorId) baseConds.push(eq(doctor.id, params.doctorId));

    const allRows = await this.drizzle.db
      .select({
        doctorId:    doctor.id,
        firstName:   user.firstName,
        lastName:    user.lastName,
        date:        queueEntry.queueDate,
        waitMinutes: sql<number>`extract(epoch from (${queueEntry.calledAt} - ${booking.checkedInAt})) / 60`,
      })
      .from(queueEntry)
      .innerJoin(booking,          eq(booking.id,                queueEntry.bookingId))
      .innerJoin(availability,     eq(availability.id,           booking.availabilityId))
      .innerJoin(doctorDepartment, eq(doctorDepartment.id,       availability.doctorDepartmentId))
      .innerJoin(doctor,           eq(doctor.id,                 doctorDepartment.doctorId))
      .innerJoin(user,             eq(user.id,                   doctor.userId))
      .where(and(...baseConds));

    const allMinutes = allRows.map((r) => Number(r.waitMinutes)).filter((m) => m >= 0);

    // Group by doctor
    const doctorMap = new Map<string, { name: string; minutes: number[] }>();
    for (const r of allRows) {
      const key = r.doctorId;
      const entry = doctorMap.get(key) ?? {
        name: [r.firstName, r.lastName].filter(Boolean).join(' '),
        minutes: [],
      };
      const m = Number(r.waitMinutes);
      if (m >= 0) entry.minutes.push(m);
      doctorMap.set(key, entry);
    }

    // Group by date
    const dateMap = new Map<string, number[]>();
    for (const r of allRows) {
      const dateKey = toDateStr(r.date);
      const list = dateMap.get(dateKey) ?? [];
      const m = Number(r.waitMinutes);
      if (m >= 0) list.push(m);
      dateMap.set(dateKey, list);
    }

    const byDoctor = [...doctorMap.entries()].map(([doctorId, { name, minutes }]) => ({
      doctorId,
      doctorName: name,
      ...calcWaitRow(minutes),
    }));

    const byDate = [...dateMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, minutes]) => ({ date, ...calcWaitRow(minutes) }));

    return { overall: calcWaitRow(allMinutes), byDoctor, byDate };
  }

  // ── Export ──────────────────────────────────────────────────────────────────

  async exportBookings(params: GetReportParams): Promise<BookingExportRow[]> {
    const rows = await this.drizzle.db
      .select({
        bookingId:      booking.id,
        date:           availability.date,
        startTime:      availability.startTime,
        patientName:    patient.name,
        patientEmail:   patient.email,
        patientPhone:   patient.phoneNumber,
        doctorFirst:    user.firstName,
        doctorLast:     user.lastName,
        departmentName: department.name,
        source:         booking.source,
        status:         booking.status,
        checkedInAt:    booking.checkedInAt,
        isVisited:      booking.isVisited,
        concern:        booking.concern,
      })
      .from(booking)
      .innerJoin(availability,     eq(availability.id,              booking.availabilityId))
      .innerJoin(doctorDepartment, eq(doctorDepartment.id,          availability.doctorDepartmentId))
      .innerJoin(doctor,           eq(doctor.id,                    doctorDepartment.doctorId))
      .innerJoin(user,             eq(user.id,                      doctor.userId))
      .innerJoin(patient,          eq(patient.id,                   booking.patientId))
      .leftJoin(department,        eq(department.id,                doctorDepartment.departmentId))
      .where(and(
        eq(doctorDepartment.organisationId, params.organisationId),
        gte(availability.date, params.from),
        lte(availability.date, params.to),
        ...(params.doctorId     ? [eq(doctor.id,     params.doctorId)]     : []),
        ...(params.departmentId ? [eq(department.id, params.departmentId)] : []),
      ))
      .orderBy(availability.date, availability.startTime);

    return rows.map((r) => ({
      bookingId:      r.bookingId,
      date:           toDateStr(r.date),
      startTime:      r.startTime ?? '',
      patientName:    r.patientName ?? '',
      patientEmail:   r.patientEmail ?? '',
      patientPhone:   r.patientPhone ?? '',
      doctorName:     [r.doctorFirst, r.doctorLast].filter(Boolean).join(' '),
      departmentName: r.departmentName ?? '',
      source:         r.source ?? '',
      status:         r.status ?? '',
      checkedInAt:    r.checkedInAt ? r.checkedInAt.toISOString() : '',
      attended:       r.isVisited ? 'yes' : 'no',
      concern:        r.concern ?? '',
    }));
  }

  // ── Audit log ───────────────────────────────────────────────────────────────

  async queryAudit(params: AuditQueryParams): Promise<{ data: AuditEntry[]; total: number }> {
    const conds = [eq(auditHeader.organisationId, params.organisationId)];
    if (params.tableName) conds.push(eq(auditHeader.tableName, params.tableName));
    if (params.from)      conds.push(gte(auditHeader.createdAt, params.from));
    if (params.to)        conds.push(lte(auditHeader.createdAt, params.to));
    if (params.createdBy) conds.push(eq(auditHeader.createdBy, params.createdBy));

    const [countRow] = await this.drizzle.db
      .select({ total: count() })
      .from(auditHeader)
      .where(and(...conds));
    const total = countRow?.total ?? 0;

    const headers = await this.drizzle.db
      .select()
      .from(auditHeader)
      .where(and(...conds))
      .orderBy(desc(auditHeader.createdAt))
      .limit(params.limit)
      .offset(params.offset);

    if (headers.length === 0) return { data: [], total: Number(total) };

    const headerIds = headers.map((h) => h.id);
    const details = await this.drizzle.db
      .select()
      .from(auditDetail)
      .where(inArray(auditDetail.auditHeaderId, headerIds));

    const detailMap = new Map<string, typeof details>();
    for (const d of details) {
      const list = detailMap.get(d.auditHeaderId) ?? [];
      list.push(d);
      detailMap.set(d.auditHeaderId, list);
    }

    const data: AuditEntry[] = headers.map((h) => ({
      id:        h.id,
      tableName: h.tableName,
      createdAt: h.createdAt.toISOString(),
      createdBy: h.createdBy,
      changes:   (detailMap.get(h.id) ?? []).map((d) => ({
        columnName:    d.columnName,
        previousValue: d.previousValue,
        newValue:      d.newValue,
      })),
    }));

    return { data, total: Number(total) };
  }
}
