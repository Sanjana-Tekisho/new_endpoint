# DHP Platform Architecture

Digital Healthcare Platform — Portal / Super-App architecture that composes independent products (SlotQ, BotsQ, VocalQ, WhatsApp) for a client without coupling their codebases, tech stacks, or release cycles.

> **Pattern:** iFrame-based Portal with Single SSO — not Micro-Frontend.
> Each product is a complete, standalone application. DHP is the shell that composes them.

---

## Why iFrame Portal, Not Micro-Frontend

| Concern | iFrame Portal ✅ | Module Federation ❌ |
|---|---|---|
| Products use different tech stacks | Works — each product is isolated | Breaks — must share React version |
| Zero coordination between product teams | Works — no shared runtime | Requires governance board for shared packages |
| Product works standalone AND inside DHP | Works — same deployed URL | Requires federation config in every product |
| Security isolation between products | Full — separate browsing context | None — shared JS memory, shared token store |
| Independent deploy with no shell impact | Full — shell never redeployed | Partial — remoteEntry.js version coupling |
| Cross-product communication | postMessage (explicit, auditable) | Shared JS module (implicit, hard to trace) |

---

## System Overview

```mermaid
graph TB
    subgraph Browser["Client Browser"]
        subgraph Shell["DHP Shell (Portal Host)"]
            Auth["Auth Layer\nSingle SSO · AuthPlex"]
            Nav["Navigation\nClient-configured sidebar"]
            Cfg["Client Config\nEnabled products · Theme · Routing"]
            EB["Error Boundaries\nper product iframe"]
        end

        subgraph Frames["iFrames (sandboxed, same CDN origin)"]
            SQF["SlotQ\niframe :3000\nAppointment Scheduling"]
            BQF["BotsQ\niframe :3001\nChatbot & Conversations"]
            VQF["VocalQ\niframe :3002\nVoice & Transcription"]
            WAF["WhatsApp\niframe :3003\nMessaging & Templates"]
        end

        PM["postMessage Bridge\nCross-product events only"]
    end

    subgraph SSO["Identity (AuthPlex)"]
        AP["AuthPlex OIDC\nIssues tokens per product audience"]
    end

    subgraph GW["API Gateway"]
        AGW["Kong / Custom BFF\nAuth · Rate Limit · Routing"]
    end

    subgraph Backends["Product Backends"]
        SQB["SlotQ API"]
        BQB["BotsQ API"]
        VQB["VocalQ API"]
        WAB["WhatsApp API"]
    end

    subgraph Shared["Shared npm Packages"]
        UI["@dhp/ui\nDesign System"]
        Types["@dhp/types\nShared Contracts"]
    end

    Auth -->|"OIDC login"| AP
    AP -->|"access token"| Auth
    Auth -->|"token via postMessage"| SQF
    Auth -->|"token via postMessage"| BQF
    Auth -->|"token via postMessage"| VQF
    Auth -->|"token via postMessage"| WAF

    Cfg -->|"which products to show"| Nav
    Nav -->|"renders"| Frames
    EB -->|"wraps"| Frames

    SQF -->|"postMessage"| PM
    BQF -->|"postMessage"| PM
    VQF -->|"postMessage"| PM
    WAF -->|"postMessage"| PM
    PM -->|"route event"| SQF
    PM -->|"route event"| BQF

    SQF -->|"REST/WS"| AGW
    BQF -->|"REST/WS"| AGW
    VQF -->|"REST/WS"| AGW
    WAF -->|"REST/WS"| AGW

    AGW -->|"/scheduling"| SQB
    AGW -->|"/bot"| BQB
    AGW -->|"/vocal"| VQB
    AGW -->|"/messaging"| WAB

    SQB & BQB & VQB & WAB -->|"npm install"| UI
    SQB & BQB & VQB & WAB -->|"npm install"| Types
```

---

## Auth Flow — Single SSO, Token Delivered per iFrame

```mermaid
sequenceDiagram
    actor User
    participant Shell as DHP Shell
    participant AP as AuthPlex (OIDC)
    participant SQF as SlotQ iFrame
    participant BQF as BotsQ iFrame
    participant AGW as API Gateway

    User->>Shell: opens DHP (e.g. apollo.dhp.com)
    Shell->>AP: OIDC Authorization Code Flow
    AP-->>Shell: access_token (aud: dhp-shell)

    Shell->>Shell: resolve client config\n(which products are enabled)

    Shell->>AP: exchange for product-scoped token (aud: slotq-api)
    AP-->>Shell: slotq_token

    Shell->>AP: exchange for product-scoped token (aud: botsq-api)
    AP-->>Shell: botsq_token

    Shell->>SQF: postMessage({ type: 'AUTH_TOKEN', token: slotq_token })
    Shell->>BQF: postMessage({ type: 'AUTH_TOKEN', token: botsq_token })

    Note over SQF,BQF: Each product gets a scoped token\nSlotQ cannot use BotsQ's token

    SQF->>AGW: GET /scheduling/appointments\nAuthorization: Bearer slotq_token
    AGW-->>SQF: appointments[]

    BQF->>AGW: GET /bot/conversations\nAuthorization: Bearer botsq_token
    AGW-->>BQF: conversations[]
```

---

## iFrame Sandbox & Security Model

```mermaid
graph TD
    subgraph Shell["DHP Shell (trusted origin: dhp.com)"]
        SM["postMessage Bridge\nverifies origin on every message"]
        TK["Token Manager\nholds all product-scoped tokens\nnever exposed to iframes directly"]
        CSP["Content Security Policy\nframe-src per product CDN only"]
    end

    subgraph SQBox["SlotQ iFrame"]
        SQ["slotq.dhp.com\nsandbox: allow-scripts\nallow-same-origin\nallow-forms"]
    end

    subgraph BQBox["BotsQ iFrame"]
        BQ["botsq.dhp.com\nsandbox: allow-scripts\nallow-same-origin\nallow-forms"]
    end

    subgraph VQBox["VocalQ iFrame"]
        VQ["vocalq.dhp.com\nsandbox: allow-scripts\nallow-same-origin\nallow-microphone\nallow-forms"]
    end

    SM -->|"origin check + type whitelist"| SQBox
    SM -->|"origin check + type whitelist"| BQBox
    SM -->|"origin check + type whitelist"| VQBox

    TK -->|"scoped token only, on demand"| SM

    note1["Each product runs on its own subdomain.\nNo product can read another's DOM or JS memory.\nTokens are scoped — SlotQ token rejected by BotsQ API."]

    style note1 fill:#fffde7,stroke:#f9a825
```

---

## Cross-Product Communication via postMessage Bridge

Only for events that genuinely span products. Keep this surface small.

```mermaid
sequenceDiagram
    participant VQF as VocalQ iFrame
    participant Bridge as postMessage Bridge\n(DHP Shell)
    participant SQF as SlotQ iFrame
    participant BQF as BotsQ iFrame

    Note over VQF: Patient call ends
    VQF->>Bridge: postMessage({ type: 'CALL_ENDED', patientId, duration })

    Bridge->>Bridge: validate origin\ncheck event whitelist\nlog to audit

    Bridge->>SQF: postMessage({ type: 'SUGGEST_FOLLOWUP', patientId })
    Note over SQF: Opens new appointment\nbooking for that patient

    Bridge->>BQF: postMessage({ type: 'CALL_SUMMARY_READY', patientId })
    Note over BQF: Sends post-call summary\nmessage to patient
```

**Event whitelist (only these cross-product events are permitted):**

| Event | Source | Consumers | Purpose |
|---|---|---|---|
| `CALL_ENDED` | VocalQ | SlotQ, BotsQ | Trigger follow-up booking or message |
| `APPOINTMENT_BOOKED` | SlotQ | BotsQ, WhatsApp | Send confirmation via preferred channel |
| `APPOINTMENT_CANCELLED` | SlotQ | BotsQ, WhatsApp | Notify patient |
| `BOT_HANDOFF_REQUESTED` | BotsQ | VocalQ | Escalate chat to live voice call |
| `PATIENT_CONTEXT` | Shell | All products | Share active patient ID after login |

---

## Client Config — Multi-Client Composition

```mermaid
graph TD
    subgraph ConfigStore["Config Store (DB)"]
        C1["apollo-hospital\nproducts: slotq, botsq, vocalq\ntheme: blue\nlayout: sidebar"]
        C2["sunrise-clinic\nproducts: slotq, whatsapp\ntheme: green\nlayout: tabs"]
        C3["citycare\nproducts: botsq, vocalq, whatsapp\ntheme: purple\nlayout: dashboard"]
    end

    subgraph Shell["DHP Shell Boot Sequence"]
        B1["1. SSO login"]
        B2["2. Fetch client config\n(by subdomain or org ID)"]
        B3["3. Apply theme\n(CSS variables)"]
        B4["4. Render nav\n(only enabled products)"]
        B5["5. Mount iFrames\n(only enabled products)"]
        B6["6. Deliver scoped tokens\nper mounted iFrame"]
    end

    C1 -->|"apollo.dhp.com"| B1
    C2 -->|"sunrise.dhp.com"| B1
    C3 -->|"citycare.dhp.com"| B1
    B1 --> B2 --> B3 --> B4 --> B5 --> B6

    note["New client onboarding = DB insert only.\nZero code change. Zero deployment."]
    style note fill:#e8f5e9,stroke:#388e3c
```

---

## Deployment Architecture

```mermaid
graph LR
    subgraph Products["Product Teams (fully independent)"]
        SQT["SlotQ Team\nDeploys to slotq.dhp.com\nown CI/CD, own schedule"]
        BQT["BotsQ Team\nDeploys to botsq.dhp.com\nown CI/CD, own schedule"]
        VQT["VocalQ Team\nDeploys to vocalq.dhp.com\nown CI/CD, own schedule"]
        WAT["WhatsApp Team\nDeploys to whatsapp.dhp.com\nown CI/CD, own schedule"]
    end

    subgraph Platform["DHP Platform Team"]
        SHP["DHP Shell\nDeploys to dhp.com\nrarely changes"]
        PKG["@dhp/ui · @dhp/types\nPublished to GitHub Packages\nversioned independently"]
    end

    subgraph CDN["CDN / Hosting"]
        SQCDN["slotq.dhp.com"]
        BQCDN["botsq.dhp.com"]
        VQCDN["vocalq.dhp.com"]
        WACDN["whatsapp.dhp.com"]
        SHCDN["dhp.com (shell)"]
    end

    SQT -->|"deploy"| SQCDN
    BQT -->|"deploy"| BQCDN
    VQT -->|"deploy"| VQCDN
    WAT -->|"deploy"| WACDN
    SHP -->|"deploy"| SHCDN

    PKG -->|"npm install (build time)"| SQT
    PKG -->|"npm install (build time)"| BQT
    PKG -->|"npm install (build time)"| VQT
    PKG -->|"npm install (build time)"| WAT

    note["Products deploy independently.\nShell never redeployed when a product updates.\nNo coordination required between teams."]
    style note fill:#e3f2fd,stroke:#1565c0
```

---

## Failure Isolation

```mermaid
graph TD
    subgraph Shell["DHP Shell"]
        EB1["ErrorBoundary: SlotQ"]
        EB2["ErrorBoundary: BotsQ"]
        EB3["ErrorBoundary: VocalQ"]
        EB4["ErrorBoundary: WhatsApp"]
        HB["Health Monitor\npings each product /health"]
    end

    subgraph States["iFrame States"]
        OK["✅ Loaded & healthy"]
        SLOW["⚠️ Slow — show skeleton"]
        DOWN["❌ Down — show fallback UI\n'Appointments unavailable.\nCall +91-xxx for support.'"]
    end

    EB1 --> OK
    EB1 --> SLOW
    EB1 --> DOWN

    note["SlotQ being down does NOT affect\nBotsQ, VocalQ, or WhatsApp.\nEach iFrame fails independently."]
    style note fill:#fce4ec,stroke:#c62828
```

---

## Shared Packages — Build-time Only

```mermaid
graph BT
    subgraph Products["Products (build-time consumers)"]
        SQ["SlotQ"]
        BQ["BotsQ"]
        VQ["VocalQ"]
        WA["WhatsApp"]
        SH["DHP Shell"]
    end

    subgraph Pkg["@dhp/* (GitHub Packages — versioned)"]
        UI["@dhp/ui\nDesign tokens · Components\nTailwind config · Icons"]
        Types["@dhp/types\nPostMessage event contracts\nShared API DTOs"]
    end

    SQ -->|"npm install @dhp/ui@x.y.z\nat build time — NOT runtime"| UI
    BQ --> UI
    VQ --> UI
    WA --> UI
    SH --> UI

    SQ --> Types
    BQ --> Types
    VQ --> Types
    WA --> Types
    SH --> Types

    note["Key difference from Module Federation:\nShared packages are bundled INTO each product.\nNo runtime version negotiation.\nNo singleton conflicts.\nEach product can pin its own version."]
    style note fill:#f3e5f5,stroke:#6a1b9a
```

---

## API Gateway Design

```mermaid
graph TD
    subgraph Clients["iFrames"]
        SQF["SlotQ"]
        BQF["BotsQ"]
        VQF["VocalQ"]
        WAF["WhatsApp"]
    end

    subgraph GW["API Gateway (Kong / AWS API Gateway)"]
        Auth["JWT Validation\nverify aud claim matches route"]
        RL["Rate Limiting\nper client tenant"]
        CB["Circuit Breaker\nper product backend"]
        OBS["Observability\nTrace ID injected on every request"]
        Route["Routing\n/scheduling/* → SlotQ API\n/bot/* → BotsQ API\n/vocal/* → VocalQ API\n/messaging/* → WhatsApp API"]
    end

    subgraph Backends["Product Backends"]
        SQB["SlotQ API"]
        BQB["BotsQ API"]
        VQB["VocalQ API"]
        WAB["WhatsApp API"]
    end

    SQF & BQF & VQF & WAF --> Auth
    Auth --> RL --> CB --> OBS --> Route
    Route --> SQB & BQB & VQB & WAB
```

---

## Architecture Decision Summary

| Decision | Choice | Rationale |
|---|---|---|
| Composition pattern | iFrame Portal | Products are independent — true isolation required |
| Cross-product communication | postMessage with whitelist | Explicit, auditable, secure |
| Auth | Single SSO (AuthPlex) + per-product scoped tokens | One login; each product gets only its own token |
| Shared code | `@dhp/ui`, `@dhp/types` — build-time npm packages | Consistency without runtime coupling |
| Client onboarding | DB config (products, theme, routing) | Zero code change per new client |
| Deployment | Each product on its own subdomain, own CI/CD | Zero coordination between product teams |
| Failure isolation | ErrorBoundary per iFrame | One product down never affects others |
| Security | iFrame sandbox + CSP + scoped tokens | Each product in its own browsing context |
| API routing | Central API Gateway | Single auth enforcement, observability, circuit breaking |
| Tech stack constraint | None — each product chooses its own | VocalQ can be Vue, WhatsApp can be Angular |
