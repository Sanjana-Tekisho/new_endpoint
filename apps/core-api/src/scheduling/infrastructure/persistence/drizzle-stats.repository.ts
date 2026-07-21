import { Injectable } from '@nestjs/common';
import { eq, and, gte, lte, sql } from 'drizzle-orm';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  availability,
  doctorDepartment,
  booking,
  doctor,
  department,
  user,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type {
  StatsRepositoryPort,
  GetUtilizationParams,
  UtilizationReport,
  SlotCounts,
  DoctorUtilization,
  DateUtilization,
} from '../../domain/ports/outbound/stats-repository.port.js';

function calcRates(counts: Omit<SlotCounts, 'utilizationRate' | 'attendanceRate'>): SlotCounts {
  return {
    ...counts,
    utilizationRate: counts.totalSlots   > 0 ? +(counts.bookedSlots   / counts.totalSlots).toFixed(4)   : 0,
    attendanceRate:  counts.bookedSlots  > 0 ? +(counts.attendedSlots / counts.bookedSlots).toFixed(4)  : 0,
  };
}

@Injectable()
export class DrizzleStatsRepository implements StatsRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async getUtilization(params: GetUtilizationParams): Promise<UtilizationReport> {
    const baseConditions = [
      eq(doctorDepartment.organisationId, params.organisationId),
      gte(availability.date, params.from),
      lte(availability.date, params.to),
      eq(availability.isAvailable, true),
    ];
    if (params.doctorId)     baseConditions.push(eq(doctor.id,     params.doctorId));
    if (params.departmentId) baseConditions.push(eq(department.id, params.departmentId));

    // ── Summary ───────────────────────────────────────────────────────────────
    const [summaryRow] = await this.drizzle.db
      .select({
        totalSlots:     sql<number>`count(distinct ${availability.id})`,
        bookedSlots:    sql<number>`count(distinct case when ${booking.status} in ('confirmed','pending','no_show','rescheduled') then ${booking.id} end)`,
        attendedSlots:  sql<number>`count(distinct case when ${booking.isVisited} = true then ${booking.id} end)`,
        noShowSlots:    sql<number>`count(distinct case when ${booking.status} = 'no_show' then ${booking.id} end)`,
        cancelledSlots: sql<number>`count(distinct case when ${booking.status} = 'cancelled' then ${booking.id} end)`,
      })
      .from(availability)
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,       doctor.id))
      .innerJoin(user,             eq(doctor.userId,                   user.id))
      .leftJoin(department,        eq(doctorDepartment.departmentId,   department.id))
      .leftJoin(booking,           eq(booking.availabilityId,          availability.id))
      .where(and(...baseConditions));

    const summary = calcRates({
      totalSlots:     Number(summaryRow?.totalSlots    ?? 0),
      bookedSlots:    Number(summaryRow?.bookedSlots   ?? 0),
      attendedSlots:  Number(summaryRow?.attendedSlots ?? 0),
      noShowSlots:    Number(summaryRow?.noShowSlots   ?? 0),
      cancelledSlots: Number(summaryRow?.cancelledSlots ?? 0),
    });

    // ── By doctor ─────────────────────────────────────────────────────────────
    const doctorRows = await this.drizzle.db
      .select({
        doctorId:       doctor.id,
        firstName:      user.firstName,
        lastName:       user.lastName,
        totalSlots:     sql<number>`count(distinct ${availability.id})`,
        bookedSlots:    sql<number>`count(distinct case when ${booking.status} in ('confirmed','pending','no_show','rescheduled') then ${booking.id} end)`,
        attendedSlots:  sql<number>`count(distinct case when ${booking.isVisited} = true then ${booking.id} end)`,
        noShowSlots:    sql<number>`count(distinct case when ${booking.status} = 'no_show' then ${booking.id} end)`,
        cancelledSlots: sql<number>`count(distinct case when ${booking.status} = 'cancelled' then ${booking.id} end)`,
      })
      .from(availability)
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,       doctor.id))
      .innerJoin(user,             eq(doctor.userId,                   user.id))
      .leftJoin(department,        eq(doctorDepartment.departmentId,   department.id))
      .leftJoin(booking,           eq(booking.availabilityId,          availability.id))
      .where(and(...baseConditions))
      .groupBy(doctor.id, user.firstName, user.lastName);

    const byDoctor: DoctorUtilization[] = doctorRows.map((r) => ({
      doctorId:   r.doctorId,
      doctorName: [r.firstName, r.lastName].filter(Boolean).join(' '),
      ...calcRates({
        totalSlots:     Number(r.totalSlots),
        bookedSlots:    Number(r.bookedSlots),
        attendedSlots:  Number(r.attendedSlots),
        noShowSlots:    Number(r.noShowSlots),
        cancelledSlots: Number(r.cancelledSlots),
      }),
    }));

    // ── By date ───────────────────────────────────────────────────────────────
    const dateRows = await this.drizzle.db
      .select({
        date:           availability.date,
        totalSlots:     sql<number>`count(distinct ${availability.id})`,
        bookedSlots:    sql<number>`count(distinct case when ${booking.status} in ('confirmed','pending','no_show','rescheduled') then ${booking.id} end)`,
        attendedSlots:  sql<number>`count(distinct case when ${booking.isVisited} = true then ${booking.id} end)`,
        noShowSlots:    sql<number>`count(distinct case when ${booking.status} = 'no_show' then ${booking.id} end)`,
        cancelledSlots: sql<number>`count(distinct case when ${booking.status} = 'cancelled' then ${booking.id} end)`,
      })
      .from(availability)
      .innerJoin(doctorDepartment, eq(availability.doctorDepartmentId, doctorDepartment.id))
      .innerJoin(doctor,           eq(doctorDepartment.doctorId,       doctor.id))
      .innerJoin(user,             eq(doctor.userId,                   user.id))
      .leftJoin(department,        eq(doctorDepartment.departmentId,   department.id))
      .leftJoin(booking,           eq(booking.availabilityId,          availability.id))
      .where(and(...baseConditions))
      .groupBy(availability.date)
      .orderBy(availability.date);

    const byDate: DateUtilization[] = dateRows.map((r) => ({
      date: r.date instanceof Date ? r.date.toISOString().slice(0, 10) : String(r.date),
      ...calcRates({
        totalSlots:     Number(r.totalSlots),
        bookedSlots:    Number(r.bookedSlots),
        attendedSlots:  Number(r.attendedSlots),
        noShowSlots:    Number(r.noShowSlots),
        cancelledSlots: Number(r.cancelledSlots),
      }),
    }));

    return {
      from:     params.from instanceof Date ? params.from.toISOString().slice(0, 10) : String(params.from),
      to:       params.to   instanceof Date ? params.to.toISOString().slice(0, 10)   : String(params.to),
      summary,
      byDoctor,
      byDate,
    };
  }
}
