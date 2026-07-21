# SOW Gap Analysis — KVNN Advanced Wound Clinic
**Document:** Statement of Work — Healthcare Platform & AI Preventive-Care Integration, Project 1: Multi Channel Booking System, Phase 1 — Intelligent Booking Implementation  
**Prepared by:** Tekisho  
**Analysis date:** July 2026  
**Branch analysed:** `features/drizzle-initv2-schema`

---

## Status Legend

| Symbol | Meaning |
|---|---|
| ✅ Built | Implemented, wired, and tested |
| ⚠️ Partial | Scaffolding or schema exists; logic or API incomplete |
| 🔧 Stub / No-op | Port defined; adapter does nothing in production |
| ❌ Missing | Not started |

---

## Module 6.2 — Establishment & Location Setup

| Feature | Status | Notes |
|---|---|---|
| Organisation CRUD | ✅ Built | `OrganizationModule`, `DrizzleOrganizationRepository` |
| Location setup | ✅ Built | `LocationController`, `DrizzleLocationRepository` |
| Operating hours, holidays, closures | ❌ Missing | No table or API; `availability` table covers doctor slots only, not clinic-level hours |

---

## Module 6.3 — Department & Consultation Service Setup

| Feature | Status | Notes |
|---|---|---|
| Department CRUD | ✅ Built | `DepartmentController`, `DrizzleDepartmentRepository` |
| Consultation services / meeting types | 🔧 Stub | `DrizzleMeetingTypeRepository` logs: *"meeting_types table does not exist in the initv2 schema — all operations are no-ops or return errors"* |
| Service duration, location–doctor mapping | ❌ Missing | Blocked by meeting types stub |

---

## Module 6.4 — Doctor Profile & Availability

| Feature | Status | Notes |
|---|---|---|
| Doctor profiles, specialization | ✅ Built | `DoctorController`, `doctor` table |
| Weekly schedule, slot duration | ✅ Built | `availability` table, `AvailabilityScheduleController` |
| Break hours | ❌ Missing | No break/pause concept in schema or API |
| Leave / unavailability overrides | ⚠️ Partial | `isAvailable: boolean` on `availability` row; no dedicated leave management API |
| Published availability (patient-facing) | ⚠️ Partial | `AvailabilityController` exists but exposes internal structure |

---

## Module 6.5 — Central Scheduling Engine

| Feature | Status | Notes |
|---|---|---|
| Slot search, earliest availability | ✅ Built | `AvailabilityController`, `AvailabilityEngine` |
| Slot booking, concurrent booking protection | ✅ Built | `BookSlotUseCase`, idempotency key |
| Reschedule | ✅ Built | `RescheduleBookingUseCase` |
| Cancellation | ✅ Built | `CancelBookingUseCase` |
| Temporary slot hold / lock | ❌ Missing | No hold or lock mechanism |
| No-show marking | ⚠️ Partial | `isVisited: boolean` in schema; no API endpoint to mark no-show |
| Booking status enum | ⚠️ Gap | `booking.status` is a raw `boolean` (true/false); needs CONFIRMED / CANCELLED / NO_SHOW / PENDING enum to support reporting and no-show workflows |
| Waitlist | ❌ Missing | |
| Unified calendar view | ❌ Missing | No cross-doctor / cross-date calendar endpoint |

---

## Module 6.6 — Patient Basic Registration

| Feature | Status | Notes |
|---|---|---|
| `patient` table | ⚠️ Partial | Exists in clinical schema; no application layer |
| Patient registration API | ❌ Missing | No `PatientController`, no use case |
| Mobile verification | ❌ Missing | |
| Duplicate detection | ❌ Missing | |
| Appointment history (patient-scoped) | ❌ Missing | No patient-scoped booking lookup endpoint |
| Consent capture, communication preference | ❌ Missing | |

---

## Module 6.7 — Website Booking

| Feature | Status | Notes |
|---|---|---|
| Booking creation via API | ✅ Built | `BookingController.create` |
| Slot selection, date/time handling | ✅ Built | Zod-validated request DTOs |
| Notification trigger on booking | 🔧 Stub | `LogEmailDispatcher` writes to console only; no real email or SMS sent |

---

## Module 6.8 — Web Chatbot Booking

| Feature | Status | Notes |
|---|---|---|
| Channel enum (`chatbot`) in schema | ✅ Built | Shared across booking and enquiry |
| `chatLog` table, `enquiry` table | ✅ Built | Schema and `EnquiryController` in place |
| Chatbot session / state management | ❌ Missing | No conversation state model or adapter |
| Natural date/time handling | ❌ Missing | Depends on AI/NLP layer |
| Human handoff logic | ❌ Missing | |

---

## Module 6.9 — WhatsApp Booking Agent

| Feature | Status | Notes |
|---|---|---|
| `whatsapp` source in schema | ✅ Built | |
| WhatsApp webhook adapter | ❌ Missing | No inbound webhook handler |
| Structured booking flow over WhatsApp | ❌ Missing | |
| Appointment lookup / reschedule / cancel via WhatsApp | ❌ Missing | |
| Fallback to Care Desk | ❌ Missing | |

---

## Module 6.10 — Voice Calling Agent

| Feature | Status | Notes |
|---|---|---|
| `voice_agent` source in schema | ✅ Built | |
| Telephony / voice adapter | ❌ Missing | No integration with any telephony provider |
| Voice booking, lookup, reschedule, cancel | ❌ Missing | |
| Transfer / callback routing | ❌ Missing | |

> **Note on 6.8–6.10:** All three AI channels share the same gap profile. The schema and channel types are ready; all integration adapters are not started. These depend on selection of external providers (WhatsApp Business API, telephony vendor).

---

## Module 6.11 — Care Desk / Reception Portal

| Feature | Status | Notes |
|---|---|---|
| Booking CRUD (create, list, reschedule, cancel) | ✅ Built | `BookingController` |
| Walk-in booking (`source: 'walk_in'`) | ⚠️ Partial | Source value exists; no dedicated walk-in endpoint or workflow |
| Patient search | ❌ Missing | No patient search API |
| Check-in endpoint (`isVisited = true`) | ❌ Missing | No API to mark patient as checked in |
| Queue management | ❌ Missing | No queue model or endpoint |
| Doctor calendar view for reception | ❌ Missing | |

---

## Module 6.12 — Doctor Schedule / Queue View

| Feature | Status | Notes |
|---|---|---|
| Doctor-scoped schedule view | ❌ Missing | No role-scoped schedule endpoint |
| Queue / next patient view | ❌ Missing | |
| Appointment completion status update | ❌ Missing | |
| Utilization statistics | ❌ Missing | |

---

## Module 6.13 — Notifications & Communication

| Feature | Status | Notes |
|---|---|---|
| `template` table | ✅ Built | Supports approved/pending/rejected template statuses |
| `OutboxEventPublisher` | ✅ Built | Transactional outbox pattern wired |
| `RedisRealtimePublisher` | ✅ Built | Real-time event infrastructure ready |
| Email dispatch | 🔧 Stub | `LogEmailDispatcher` — `scheduling.module.ts` has `// TODO: swap for SesEmailDispatcher / SendGridEmailDispatcher` |
| WhatsApp / SMS notification dispatch | ❌ Missing | |
| Reminder scheduling (time-based) | ❌ Missing | No cron or scheduled job |
| Failed delivery tracking and retry | ❌ Missing | |

---

## Module 6.14 — Reports & Audit

| Feature | Status | Notes |
|---|---|---|
| `audit` schema | ✅ Built | Tables defined |
| Daily appointment report | ❌ Missing | No reporting controllers |
| Doctor-wise appointments report | ❌ Missing | |
| Booking channel report | ❌ Missing | |
| No-show / cancellation report | ❌ Missing | Blocked also by boolean status field |
| Patient wait-time report | ❌ Missing | |
| Audit log query API | ❌ Missing | Schema exists; no read endpoint |
| Data exports | ❌ Missing | |

---

## Module 6.15 — Security & Administration

| Feature | Status | Notes |
|---|---|---|
| JWT authentication (AuthPlex OIDC) | ✅ Built | `AuthplexJwtGuard`, JWKS validation |
| Role-based access control | ✅ Built | `RbacGuard`, `PermissionGuard` |
| User / member management | ✅ Built | `MembersController`, invite flow, `DrizzleOrgMemberRepository` |
| Feature flags | ✅ Built | `FeatureFlagsController`, `DrizzleFeatureFlagRepository` |
| Password reset / unlock | ✅ N/A | Correctly delegated to OIDC provider |
| Notification channel configuration | ❌ Missing | No API to configure notification delivery channels per org |

---

## Summary Scorecard

| Module | Completion | Blocker? |
|---|---|---|
| 6.2 — Location Setup | ~67% | No |
| 6.3 — Dept & Consultation Services | ~33% | **Yes** — meeting types broken |
| 6.4 — Doctor Availability | ~60% | No |
| 6.5 — Scheduling Engine | ~60% | **Yes** — status enum gap, hold missing |
| 6.6 — Patient Registration | ~10% | **Yes** — table only, no API |
| 6.7 — Website Booking | ~80% | No (notifications stubbed) |
| 6.8 — Web Chatbot | ~15% | No (external provider dependency) |
| 6.9 — WhatsApp Agent | ~10% | No (external provider dependency) |
| 6.10 — Voice Agent | ~10% | No (external provider dependency) |
| 6.11 — Care Desk | ~40% | **Yes** — no check-in, no queue |
| 6.12 — Doctor Queue View | ~0% | **Yes** — not started |
| 6.13 — Notifications | ~20% | **Yes** — dispatcher is stub |
| 6.14 — Reports & Audit | ~10% | No (post-M4 priority) |
| 6.15 — Security & Admin | ~85% | No |

---

## Critical Blockers for M2 Milestone (SOW Weeks 2–3)

These must be resolved before the M2 staging demo can be signed off:

1. **`meeting_types` table and repository** — All consultation service configuration is broken. `DrizzleMeetingTypeRepository` is an explicit no-op stub. Needs a migration adding the `meeting_type` table and a real repository implementation.

2. **Patient registration API** — Bookings currently use placeholder patient IDs (`drizzle-booking.repository.ts` line 222: `patientId: b.meetingTypeId // placeholder`). A `PatientController` and patient registration use case are needed before bookings can be linked to real patients.

3. **`booking.status` boolean → enum** — The current `boolean` cannot represent CONFIRMED / CANCELLED / NO_SHOW / PENDING states required by the acceptance criteria, no-show workflow, and all reports. This is a schema migration and a breaking change to the booking repository.

4. **Notification dispatcher** — `LogEmailDispatcher` does not send any messages. Booking confirmations, reminders, and cancellation notices will not be delivered. Needs SES or SendGrid wired before UAT.

5. **Check-in endpoint + queue model** — Reception portal UAT (M4) requires `PATCH /bookings/:id/check-in` and a queue view endpoint. Neither the model nor the API exists.

---

## Items Outside Project 1 Scope (confirmed out-of-scope per SOW §7)

- EMR / EHR, clinical notes, prescriptions
- AI wound analysis
- Billing, invoicing, insurance
- ABDM / ABHA integration
- Room / bed / IPD management
- Post-go-live managed services (separate SOW)
- Infrastructure and AI token costs
