# DHP Micro-Frontend Architecture

Multi-product integration architecture for the Digital Healthcare Platform. SlotQ, BotsQ, VocalQ, and WhatsApp are independent products composed at runtime inside the DHP shell via Module Federation — no code duplication, no copy-paste.

---

## System Overview

```mermaid
graph TB
    subgraph Client["Client Browser"]
        Shell["DHP Shell (Host App)\nReact + Vite Module Federation"]
    end

    subgraph Remotes["Remote Apps (independently deployed)"]
        SQ["SlotQ Remote\nAppointment Scheduling"]
        BQ["BotsQ Remote\nChatbot & Conversations"]
        VQ["VocalQ Remote\nVoice & Transcription"]
        WA["WhatsApp Remote\nMessaging & Templates"]
    end

    subgraph Shared["Shared Packages (@dhp/*)"]
        UI["@dhp/ui\nDesign System"]
        Auth["@dhp/auth\nSSO · Token Store · Guards"]
        Types["@dhp/types\nShared TypeScript Types"]
        API["@dhp/api-client\nBase HTTP Client"]
        Analytics["@dhp/analytics\nEvent Tracking · Audit"]
    end

    subgraph Gateway["API Gateway / BFF"]
        GW["API Gateway\nAuth · Rate Limiting · Routing"]
    end

    subgraph Backends["Product Backends"]
        SQB["SlotQ API\nNestJS · Port 3000"]
        BQB["BotsQ API\nNestJS · Port 3001"]
        VQB["VocalQ API\nFastAPI · Port 8000"]
        WAB["WhatsApp API\nNode · Port 3002"]
    end

    subgraph Identity["Identity"]
        AP["AuthPlex\nOIDC · SSO · Port 8080"]
    end

    subgraph Data["Data Layer"]
        PG[("PostgreSQL\nper-product schema")]
        RD[("Redis\nQueues · Pub/Sub")]
    end

    subgraph Config["Client Config"]
        CC["Client Feature Config\nEnabled modules · Theme · Routing"]
    end

    Shell -->|"loads at runtime"| SQ
    Shell -->|"loads at runtime"| BQ
    Shell -->|"loads at runtime"| VQ
    Shell -->|"loads at runtime"| WA

    Shell --> UI
    Shell --> Auth
    SQ --> UI
    SQ --> Auth
    SQ --> Types
    SQ --> API
    BQ --> UI
    BQ --> Auth
    BQ --> Types
    BQ --> API
    VQ --> UI
    VQ --> Auth
    VQ --> Types
    VQ --> API
    WA --> UI
    WA --> Auth
    WA --> Types
    WA --> API

    Shell -->|"reads"| CC

    Shell -->|"all API calls"| GW
    GW -->|"/scheduling/*"| SQB
    GW -->|"/bot/*"| BQB
    GW -->|"/vocal/*"| VQB
    GW -->|"/messaging/*"| WAB

    Auth -->|"OIDC token validation"| AP

    SQB --- PG
    BQB --- PG
    VQB --- PG
    WAB --- PG
    SQB --- RD
    BQB --- RD
```

---

## Module Federation — Expose / Consume Map

```mermaid
graph LR
    subgraph DHP["DHP Shell (Host)"]
        R["Client Config\nRouting Table"]
        L["Lazy Remote Loader"]
    end

    subgraph SlotQ["SlotQ (Remote)"]
        SQ1["BookingPage"]
        SQ2["ScheduleWidget"]
        SQ3["AvailabilityCalendar"]
    end

    subgraph BotsQ["BotsQ (Remote)"]
        BQ1["ChatWidget"]
        BQ2["BotDashboard"]
        BQ3["ConversationList"]
    end

    subgraph VocalQ["VocalQ (Remote)"]
        VQ1["VoiceWidget"]
        VQ2["CallHistory"]
        VQ3["TranscriptViewer"]
    end

    subgraph WhatsApp["WhatsApp (Remote)"]
        WA1["WhatsAppInbox"]
        WA2["MessageComposer"]
        WA3["TemplateManager"]
    end

    R --> L
    L -->|"import('slotq/BookingPage')"| SQ1
    L -->|"import('slotq/ScheduleWidget')"| SQ2
    L -->|"import('slotq/AvailabilityCalendar')"| SQ3
    L -->|"import('botsq/ChatWidget')"| BQ1
    L -->|"import('botsq/BotDashboard')"| BQ2
    L -->|"import('vocalq/VoiceWidget')"| VQ1
    L -->|"import('vocalq/CallHistory')"| VQ2
    L -->|"import('whatsapp/WhatsAppInbox')"| WA1
    L -->|"import('whatsapp/MessageComposer')"| WA2
```

---

## Auth Flow (Single SSO Across All Products)

```mermaid
sequenceDiagram
    actor User
    participant Shell as DHP Shell
    participant Auth as @dhp/auth
    participant AP as AuthPlex (OIDC)
    participant Remote as Any Remote (SlotQ / BotsQ / VocalQ / WA)
    participant GW as API Gateway

    User->>Shell: opens DHP
    Shell->>Auth: useAuth()
    Auth->>AP: OIDC login flow
    AP-->>Auth: access_token (JWT)
    Auth-->>Shell: principal + token (stored in memory)

    Shell->>Remote: lazy import remote module
    Remote->>Auth: useToken() — same @dhp/auth instance
    Auth-->>Remote: token (shared, no re-login)

    Remote->>GW: API call + Authorization: Bearer <token>
    GW-->>Remote: response
```

---

## Client Config — Multi-Client Without Code Changes

```mermaid
graph TD
    subgraph ConfigStore["Config Store (DB / JSON)"]
        C1["apollo-hospital\nmodules: slotq, botsq, vocalq\ntheme: blue"]
        C2["sunrise-clinic\nmodules: slotq, whatsapp\ntheme: green"]
        C3["citycare\nmodules: botsq, vocalq, whatsapp\ntheme: purple"]
    end

    subgraph Shell["DHP Shell"]
        Loader["Config Loader\n(reads clientId from subdomain/login)"]
        Router["Dynamic Router\n(builds routes from config)"]
        Lazy["Lazy Remote Loader\n(loads only enabled modules)"]
    end

    C1 -->|"apollo.dhp.com"| Loader
    C2 -->|"sunrise.dhp.com"| Loader
    C3 -->|"citycare.dhp.com"| Loader

    Loader --> Router
    Router --> Lazy
```

---

## Shared Package Dependency Map

```mermaid
graph BT
    subgraph Products["Products (separate repos)"]
        SQ["SlotQ"]
        BQ["BotsQ"]
        VQ["VocalQ"]
        WA["WhatsApp"]
        DS["DHP Shell"]
    end

    subgraph Shared["@dhp/* packages (private registry)"]
        UI["@dhp/ui\nButtons · Cards · Tables\nModals · Forms · Layout"]
        Auth["@dhp/auth\nToken store · useAuth\nuseToken · ProtectedRoute\nRBAC guards"]
        Types["@dhp/types\nShared interfaces\nAPI contracts · DTOs"]
        Client["@dhp/api-client\nBase Axios instance\nAuth header injection\nError handling"]
        Analytics["@dhp/analytics\nuseTrack · Audit events\nError boundaries"]
    end

    SQ --> UI
    SQ --> Auth
    SQ --> Types
    SQ --> Client
    BQ --> UI
    BQ --> Auth
    BQ --> Types
    BQ --> Client
    VQ --> UI
    VQ --> Auth
    VQ --> Types
    VQ --> Client
    WA --> UI
    WA --> Auth
    WA --> Types
    WA --> Client
    DS --> UI
    DS --> Auth
    DS --> Analytics
```

---

## Deployment Pipeline

```mermaid
graph LR
    subgraph CI["CI/CD (per product)"]
        SQP["SlotQ Pipeline"]
        BQP["BotsQ Pipeline"]
        VQP["VocalQ Pipeline"]
        WAP["WhatsApp Pipeline"]
        SHP["DHP Shell Pipeline"]
    end

    subgraph Registry["Private npm Registry\n(GitHub Packages / Verdaccio)"]
        PKG["@dhp/ui\n@dhp/auth\n@dhp/types\n@dhp/api-client"]
    end

    subgraph CDN["CDN (remoteEntry.js per product)"]
        SQCDN["slotq/remoteEntry.js"]
        BQCDN["botsq/remoteEntry.js"]
        VQCDN["vocalq/remoteEntry.js"]
        WACDN["whatsapp/remoteEntry.js"]
    end

    subgraph ShellHost["DHP Shell Host"]
        SHH["shell/index.html\n(loads remotes from CDN at runtime)"]
    end

    SQP -->|"publish"| SQCDN
    BQP -->|"publish"| BQCDN
    VQP -->|"publish"| VQCDN
    WAP -->|"publish"| WACDN
    SHP -->|"deploy"| SHH

    PKG -->|"npm install"| SQP
    PKG -->|"npm install"| BQP
    PKG -->|"npm install"| VQP
    PKG -->|"npm install"| WAP
    PKG -->|"npm install"| SHP
```

---

## Key Decisions

| Concern | Decision | Reason |
|---|---|---|
| UI composition | Vite Module Federation | All products already use Vite |
| Shared packages | Private npm registry | Products in separate repos — monorepo not practical |
| Auth | Single AuthPlex SSO via `@dhp/auth` | No per-product login, one token |
| Styling | Design tokens in `@dhp/ui` | Consistent look, client theming via CSS vars |
| Routing | Client config drives routes | New client = config change, no code change |
| API | Central API Gateway | Single auth enforcement, rate limiting, routing |
| State | No shared global state | Each remote is isolated; auth is the only shared concern |
| Deployment | Each product deploys independently | Remotes loaded from CDN at runtime — no shell redeploy needed |
