import { Injectable } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { DrizzleService } from '../../../shared-kernel/infrastructure/persistence/drizzle.service.js';
import {
  doctor,
  doctorDepartment,
  department,
  user,
} from '../../../shared-kernel/infrastructure/persistence/drizzle/schema.js';
import type { DoctorRepositoryPort, ListDoctorsFilter } from '../../domain/ports/outbound/doctor-repository.port.js';
import type { Doctor } from '../../domain/model/doctor.js';

interface DoctorJoinRow {
  doctorId: string;
  userId: string;
  qualification: Record<string, unknown> | null;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phoneNumber: string | null;
  departmentId: string | null;
  departmentName: string | null;
  organisationId: string | null;
}

function toDoctor(row: DoctorJoinRow): Doctor {
  return {
    id: row.doctorId,
    userId: row.userId,
    fullName: [row.firstName, row.lastName].filter(Boolean).join(' '),
    email: row.email,
    phoneNumber: row.phoneNumber,
    qualification: row.qualification,
    description: row.description,
    departmentId: row.departmentId,
    departmentName: row.departmentName,
    organisationId: row.organisationId,
    isActive: row.isActive,
    createdAt: row.createdAt,
  };
}

@Injectable()
export class DrizzleDoctorRepository implements DoctorRepositoryPort {
  constructor(private readonly drizzle: DrizzleService) {}

  async list(filter: ListDoctorsFilter): Promise<Doctor[]> {
    const rows = await this.drizzle.db
      .select({
        doctorId: doctor.id,
        userId: doctor.userId,
        qualification: doctor.qualification,
        description: doctor.description,
        isActive: doctor.isActive,
        createdAt: doctor.createdAt,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        departmentId: department.id,
        departmentName: department.name,
        organisationId: doctorDepartment.organisationId,
      })
      .from(doctor)
      .innerJoin(user, eq(doctor.userId, user.id))
      .innerJoin(doctorDepartment, eq(doctorDepartment.doctorId, doctor.id))
      .innerJoin(department, eq(doctorDepartment.departmentId, department.id))
      .where(
        and(
          eq(doctorDepartment.organisationId, filter.organisationId),
          eq(doctorDepartment.isActive, true),
          ...(filter.departmentId ? [eq(department.id, filter.departmentId)] : []),
        ),
      );

    return rows.map(toDoctor);
  }

  async findById(id: string): Promise<Doctor | null> {
    const [row] = await this.drizzle.db
      .select({
        doctorId: doctor.id,
        userId: doctor.userId,
        qualification: doctor.qualification,
        description: doctor.description,
        isActive: doctor.isActive,
        createdAt: doctor.createdAt,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        departmentId: department.id,
        departmentName: department.name,
        organisationId: doctorDepartment.organisationId,
      })
      .from(doctor)
      .innerJoin(user, eq(doctor.userId, user.id))
      .leftJoin(doctorDepartment, eq(doctorDepartment.doctorId, doctor.id))
      .leftJoin(department, eq(doctorDepartment.departmentId, department.id))
      .where(eq(doctor.id, id))
      .limit(1);

    return row ? toDoctor(row as DoctorJoinRow) : null;
  }
}
