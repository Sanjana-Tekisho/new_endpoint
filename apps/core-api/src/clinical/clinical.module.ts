import { Module } from '@nestjs/common';
import { DOCTOR_REPOSITORY_PORT } from './domain/ports/outbound/doctor-repository.port.js';
import { DEPARTMENT_REPOSITORY_PORT } from './domain/ports/outbound/department-repository.port.js';
import { LOCATION_REPOSITORY_PORT } from './domain/ports/outbound/location-repository.port.js';
import { ENQUIRY_REPOSITORY_PORT } from './domain/ports/outbound/enquiry-repository.port.js';
import { OPERATING_HOURS_REPOSITORY_PORT } from './domain/ports/outbound/operating-hours-repository.port.js';
import { CONSULTATION_SERVICE_REPOSITORY_PORT } from './domain/ports/outbound/consultation-service-repository.port.js';
import { PATIENT_REPOSITORY_PORT } from './domain/ports/outbound/patient-repository.port.js';
import { PATIENT_VERIFICATION_REPOSITORY_PORT } from './domain/ports/outbound/patient-verification-repository.port.js';
import { PATIENT_CONSENT_REPOSITORY_PORT } from './domain/ports/outbound/patient-consent-repository.port.js';
import { AVAILABILITY_REPOSITORY_PORT } from '../scheduling/domain/ports/outbound/availability-repository.port.js';
import { DrizzleDoctorRepository } from './infrastructure/persistence/drizzle-doctor.repository.js';
import { DrizzleDepartmentRepository } from './infrastructure/persistence/drizzle-department.repository.js';
import { DrizzleLocationRepository } from './infrastructure/persistence/drizzle-location.repository.js';
import { DrizzleEnquiryRepository } from './infrastructure/persistence/drizzle-enquiry.repository.js';
import { DrizzleOperatingHoursRepository } from './infrastructure/persistence/drizzle-operating-hours.repository.js';
import { DrizzleConsultationServiceRepository } from './infrastructure/persistence/drizzle-consultation-service.repository.js';
import { DrizzlePatientRepository } from './infrastructure/persistence/drizzle-patient.repository.js';
import { DrizzlePatientVerificationRepository } from './infrastructure/persistence/drizzle-patient-verification.repository.js';
import { DrizzlePatientConsentRepository } from './infrastructure/persistence/drizzle-patient-consent.repository.js';
import { DrizzleAvailabilityRepository } from '../scheduling/infrastructure/persistence/drizzle-availability.repository.js';
import { DoctorController } from './infrastructure/http/doctor.controller.js';
import { DepartmentController } from './infrastructure/http/department.controller.js';
import { LocationController } from './infrastructure/http/location.controller.js';
import { SearchController } from './infrastructure/http/search.controller.js';
import { EnquiryController } from './infrastructure/http/enquiry.controller.js';
import { OperatingHoursController } from './infrastructure/http/operating-hours.controller.js';
import { ConsultationServiceController } from './infrastructure/http/consultation-service.controller.js';
import { DoctorLeaveController } from './infrastructure/http/doctor-leave.controller.js';
import { PatientController } from './infrastructure/http/patient.controller.js';
import { PatientVerificationController } from './infrastructure/http/patient-verification.controller.js';
import { PatientConsentController } from './infrastructure/http/patient-consent.controller.js';

@Module({
  providers: [
    { provide: DOCTOR_REPOSITORY_PORT,                useClass: DrizzleDoctorRepository },
    { provide: DEPARTMENT_REPOSITORY_PORT,             useClass: DrizzleDepartmentRepository },
    { provide: LOCATION_REPOSITORY_PORT,               useClass: DrizzleLocationRepository },
    { provide: ENQUIRY_REPOSITORY_PORT,                useClass: DrizzleEnquiryRepository },
    { provide: OPERATING_HOURS_REPOSITORY_PORT,        useClass: DrizzleOperatingHoursRepository },
    { provide: CONSULTATION_SERVICE_REPOSITORY_PORT,   useClass: DrizzleConsultationServiceRepository },
    { provide: PATIENT_REPOSITORY_PORT,                useClass: DrizzlePatientRepository },
    { provide: PATIENT_VERIFICATION_REPOSITORY_PORT,   useClass: DrizzlePatientVerificationRepository },
    { provide: PATIENT_CONSENT_REPOSITORY_PORT,        useClass: DrizzlePatientConsentRepository },
    { provide: AVAILABILITY_REPOSITORY_PORT,           useClass: DrizzleAvailabilityRepository },
  ],
  controllers: [
    DoctorController,
    DepartmentController,
    LocationController,
    SearchController,
    EnquiryController,
    OperatingHoursController,
    ConsultationServiceController,
    DoctorLeaveController,
    PatientController,
    PatientVerificationController,
    PatientConsentController,
  ],
})
export class ClinicalModule {}
