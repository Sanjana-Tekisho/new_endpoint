import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Req,
  HttpCode,
  HttpStatus,
  Inject,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../../auth/domain/principal.js';
import { RequirePermission } from '../../../auth/infrastructure/permission.guard.js';
import { Permission } from '../../../auth/domain/permissions.js';
import { mapDomainErrorToHttpException } from '../../../shared-kernel/infrastructure/http/error-mapper.js';
import { NotFoundError } from '../../../shared-kernel/domain/result.js';
import type { PatientRepositoryPort } from '../../domain/ports/outbound/patient-repository.port.js';
import { PATIENT_REPOSITORY_PORT } from '../../domain/ports/outbound/patient-repository.port.js';
import {
  CreatePatientRequestSchema,
  UpdatePatientRequestSchema,
  ListPatientsRequestSchema,
  ListAppointmentsRequestSchema,
} from './dto/patient.request.js';
import type {
  PatientResponse,
  PatientAppointmentResponse,
  DuplicateMatchResponse,
} from './dto/patient.response.js';
import type { Patient, PatientAppointment } from '../../domain/model/patient.js';

// ─── Mappers ─────────────────────────────────────────────────────────────────

function toPatientResponse(p: Patient): PatientResponse {
  return {
    id:             p.id,
    userId:         p.userId,
    organisationId: p.organisationId,
    name:           p.name,
    email:          p.email,
    phoneNumber:    p.phoneNumber,
    dob:            p.dob instanceof Date ? p.dob.toISOString().slice(0, 10) : String(p.dob),
    gender:         p.gender,
    lastVisited:    p.lastVisited instanceof Date ? p.lastVisited.toISOString().slice(0, 10) : null,
    createdAt:      p.createdAt.toISOString(),
    updatedAt:      p.updatedAt ? p.updatedAt.toISOString() : null,
  };
}

function toAppointmentResponse(a: PatientAppointment): PatientAppointmentResponse {
  return {
    bookingId:  a.bookingId,
    date:       a.date instanceof Date ? a.date.toISOString().slice(0, 10) : String(a.date),
    startsAt:   a.startsAt,
    endsAt:     a.endsAt,
    status:     a.status,
    source:     a.source,
    concern:    a.concern,
    doctorName: a.doctorName,
    isVisited:  a.isVisited,
  };
}

// ─── Controller ──────────────────────────────────────────────────────────────

@ApiTags('Patients')
@ApiBearerAuth()
@Controller('api/v1/patients')
export class PatientController {
  constructor(
    @Inject(PATIENT_REPOSITORY_PORT)
    private readonly patientRepo: PatientRepositoryPort,
  ) {}

  // POST /api/v1/patients
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(Permission.PATIENTS_WRITE.feature, Permission.PATIENTS_WRITE.operation)
  @ApiOperation({ summary: 'Register a new patient' })
  @ApiResponse({ status: 201, description: 'Patient created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async create(
    @Req() req: FastifyRequest & { user: Principal },
    @Body() rawBody: unknown,
  ): Promise<PatientResponse> {
    const parsed = CreatePatientRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid request body',
        details: parsed.error.flatten() as Record<string, unknown>,
      });
    }

    const organisationId = req.user.organizationId!;
    const { name, email, phoneNumber, dob, gender, userId } = parsed.data;

    const created = await this.patientRepo.create({
      userId,
      organisationId,
      name,
      email,
      phoneNumber,
      dob:               new Date(dob),
      gender,
      requestedByUserId: req.user.userId,
    });

    return toPatientResponse(created);
  }

  // GET /api/v1/patients
  @Get()
  @RequirePermission(Permission.PATIENTS_READ.feature, Permission.PATIENTS_READ.operation)
  @ApiOperation({ summary: 'List patients for the organisation' })
  @ApiResponse({ status: 200, description: 'List of patients' })
  async list(
    @Req() req: FastifyRequest & { user: Principal },
    @Query() rawQuery: unknown,
  ): Promise<PatientResponse[]> {
    const parsed = ListPatientsRequestSchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid query params',
        details: parsed.error.flatten() as Record<string, unknown>,
      });
    }

    const patients = await this.patientRepo.listByOrg({
      organisationId: req.user.organizationId!,
      search:         parsed.data.search,
    });

    return patients.map(toPatientResponse);
  }

  // GET /api/v1/patients/search — must be declared BEFORE /:id
  @Get('search')
  @RequirePermission(Permission.PATIENTS_READ.feature, Permission.PATIENTS_READ.operation)
  @ApiOperation({ summary: 'Search patients by name, phone or email (max 20 results)' })
  @ApiResponse({ status: 200, description: 'Matching patients' })
  async search(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('q') q: string,
  ): Promise<PatientResponse[]> {
    if (!q || q.trim().length < 2) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'q must be at least 2 characters',
      });
    }

    const patients = await this.patientRepo.search(req.user.organizationId!, q.trim());
    return patients.map(toPatientResponse);
  }

  // GET /api/v1/patients/check-duplicates — must be declared BEFORE /:id
  @Get('check-duplicates')
  @RequirePermission(Permission.PATIENTS_READ.feature, Permission.PATIENTS_READ.operation)
  @ApiOperation({ summary: 'Check for duplicate patients by phone or email' })
  @ApiResponse({ status: 200, description: 'List of potential duplicates' })
  async checkDuplicates(
    @Req() req: FastifyRequest & { user: Principal },
    @Query('phone') phone: string,
    @Query('email') email: string,
  ): Promise<DuplicateMatchResponse[]> {
    if (!phone && !email) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'At least one of phone or email is required',
      });
    }

    const matches = await this.patientRepo.findDuplicates(
      req.user.organizationId!,
      phone  ?? '',
      email  ?? '',
    );

    return matches.map((m) => ({
      patient:   toPatientResponse(m.patient),
      matchedOn: m.matchedOn,
    }));
  }

  // GET /api/v1/patients/:id
  @Get(':id')
  @RequirePermission(Permission.PATIENTS_READ.feature, Permission.PATIENTS_READ.operation)
  @ApiOperation({ summary: 'Get a patient by ID' })
  @ApiResponse({ status: 200, description: 'Patient detail' })
  @ApiResponse({ status: 404, description: 'Patient not found' })
  async getById(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
  ): Promise<PatientResponse> {
    const p = await this.patientRepo.findById(id, req.user.organizationId!);
    if (!p) throw mapDomainErrorToHttpException(new NotFoundError('Patient', id));
    return toPatientResponse(p);
  }

  // PATCH /api/v1/patients/:id
  @Patch(':id')
  @RequirePermission(Permission.PATIENTS_WRITE.feature, Permission.PATIENTS_WRITE.operation)
  @ApiOperation({ summary: 'Update a patient profile' })
  @ApiResponse({ status: 200, description: 'Updated patient' })
  @ApiResponse({ status: 404, description: 'Patient not found' })
  async update(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
    @Body() rawBody: unknown,
  ): Promise<PatientResponse> {
    const parsed = UpdatePatientRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid request body',
        details: parsed.error.flatten() as Record<string, unknown>,
      });
    }

    const { name, email, phoneNumber, dob, gender } = parsed.data;

    const updated = await this.patientRepo.update(id, req.user.organizationId!, {
      name,
      email,
      phoneNumber,
      dob:               dob ? new Date(dob) : undefined,
      gender,
      requestedByUserId: req.user.userId,
    });

    if (!updated) throw mapDomainErrorToHttpException(new NotFoundError('Patient', id));
    return toPatientResponse(updated);
  }

  // GET /api/v1/patients/:id/appointments
  @Get(':id/appointments')
  @RequirePermission(Permission.PATIENTS_READ.feature, Permission.PATIENTS_READ.operation)
  @ApiOperation({ summary: 'List appointment history for a patient' })
  @ApiResponse({ status: 200, description: 'List of appointments' })
  @ApiResponse({ status: 404, description: 'Patient not found' })
  async listAppointments(
    @Req() req: FastifyRequest & { user: Principal },
    @Param('id') id: string,
    @Query() rawQuery: unknown,
  ): Promise<PatientAppointmentResponse[]> {
    const parsed = ListAppointmentsRequestSchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw mapDomainErrorToHttpException({
        code:    'VALIDATION_ERROR',
        message: 'Invalid query params',
        details: parsed.error.flatten() as Record<string, unknown>,
      });
    }

    // Verify patient exists and belongs to this org
    const exists = await this.patientRepo.findById(id, req.user.organizationId!);
    if (!exists) throw mapDomainErrorToHttpException(new NotFoundError('Patient', id));

    const { status, from, to } = parsed.data;

    const appointments = await this.patientRepo.listAppointments(id, req.user.organizationId!, {
      status,
      from: from ? new Date(from) : undefined,
      to:   to   ? new Date(to)   : undefined,
    });

    return appointments.map(toAppointmentResponse);
  }
}
