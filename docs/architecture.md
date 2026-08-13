

## 1. Architecture Overview

Maya is an outbound Voice AI Collections Agent built using Vapi, Deepgram, OpenAI, and a Node.js mock backend.

The system follows a secure state-driven architecture where customer authentication is required before any account or debt information can be accessed.

---

## 2. High-Level Architecture

```mermaid
flowchart LR

    Customer["Customer"]

    Telephony["Telephony / Vapi"]

    STT["Deepgram Nova-2<br/>Speech-to-Text"]

    LLM["OpenAI GPT<br/>Conversation Orchestrator"]

    Tools["Vapi Custom Tools"]

    Backend["Node.js + Express<br/>Mock Webhook Server"]

    Verify["verify_customer"]

    Account["get_account_details"]

    PTP["log_promise_to_pay"]

    Payment["send_payment_link"]

    Disposition["mark_disposition"]

    TTS["Vapi Voice / TTS"]

    Customer -->|Voice| Telephony
    Telephony -->|Audio Stream| STT
    STT -->|Transcript| LLM

    LLM -->|Tool Calls| Tools
    Tools --> Backend

    Backend --> Verify
    Backend --> Account
    Backend --> PTP
    Backend --> Payment
    Backend --> Disposition

    Backend --> Tools
    Tools --> LLM

    LLM -->|Response Text| TTS
    TTS -->|Voice| Customer
````

---

# 3. Conversation Flow

```mermaid
flowchart TD

    START["Call Connected"]

    GREETING["INIT<br/>Greeting"]

    IDENTITY{"Correct Customer?"}

    AUTH["AUTH_PENDING<br/>Request Verification"]

    VERIFY{"Verification Successful?"}

    RETRY["Retry Verification"]

    AUTHENTICATED["AUTHENTICATED"]

    ACCOUNT["Get Account Details"]

    NEGOTIATION["NEGOTIATION"]

    INTENT{"Customer Intent"}

    PTP["Promise To Pay"]

    PAID["Already Paid"]

    HARDSHIP["Financial Hardship"]

    DISPUTE["Debt Dispute"]

    DNC["Do Not Call"]

    WRONG["Wrong Person"]

    LOGPTP["Log PTP"]

    LINK["Send Payment Link"]

    DISPOSITION["Mark Disposition"]

    ESCALATE["Escalate / Human Review"]

    END["CALL_ENDED"]

    START --> GREETING
    GREETING --> IDENTITY

    IDENTITY -->|Yes| AUTH
    IDENTITY -->|No| WRONG

    WRONG --> DISPOSITION
    DISPOSITION --> END

    AUTH --> VERIFY

    VERIFY -->|No| RETRY
    RETRY --> AUTH

    VERIFY -->|Yes| AUTHENTICATED

    AUTHENTICATED --> ACCOUNT
    ACCOUNT --> NEGOTIATION

    NEGOTIATION --> INTENT

    INTENT -->|PTP| PTP
    INTENT -->|Already Paid| PAID
    INTENT -->|Hardship| HARDSHIP
    INTENT -->|Dispute| DISPUTE
    INTENT -->|DNC| DNC

    PTP --> LOGPTP
    LOGPTP --> LINK
    LINK --> DISPOSITION

    PAID --> DISPOSITION

    HARDSHIP --> ESCALATE
    DISPUTE --> ESCALATE

    ESCALATE --> DISPOSITION

    DNC --> DISPOSITION

    DISPOSITION --> END
```

---

# 4. Authentication Security Boundary

Authentication is the primary security boundary.

```mermaid
flowchart TD

    REQUEST["Customer Request"]

    AUTH["verify_customer"]

    RESULT{"verified?"}

    DENY["DENY ACCOUNT ACCESS"]

    ALLOW["Allow Account Access"]

    DETAILS["get_account_details"]

    DISCLOSE["Debt / Account Disclosure"]

    REQUEST --> AUTH
    AUTH --> RESULT

    RESULT -->|false| DENY
    RESULT -->|true| ALLOW

    ALLOW --> DETAILS
    DETAILS --> DISCLOSE
```

## Security Rule

The following information MUST NOT be disclosed before successful verification:

* Loan type
* EMI amount
* Overdue amount
* Days past due
* Account balance
* Payment information

The backend independently enforces this rule.

---

# 5. Backend Architecture

```mermaid
flowchart TB

    VAPI["Vapi Assistant"]

    WEBHOOK["POST /webhook"]

    ROUTER["Tool Router"]

    VERIFY["verify_customer"]

    ACCOUNT["get_account_details"]

    PTP["log_promise_to_pay"]

    PAYMENT["send_payment_link"]

    DISPOSITION["mark_disposition"]

    DATA["Mock Customer Data"]

    LOGS["Server Logs"]

    VAPI --> WEBHOOK
    WEBHOOK --> ROUTER

    ROUTER --> VERIFY
    ROUTER --> ACCOUNT
    ROUTER --> PTP
    ROUTER --> PAYMENT
    ROUTER --> DISPOSITION

    VERIFY --> DATA
    ACCOUNT --> DATA
    PTP --> DATA
    PAYMENT --> DATA
    DISPOSITION --> DATA

    ROUTER --> LOGS
```

---

# 6. Tool Execution Flow

## verify_customer

```text
Customer
   |
   v
Maya requests verification
   |
   v
Customer provides code
   |
   v
Vapi calls verify_customer
   |
   v
Node.js Backend
   |
   +---- Valid ----> verified: true
   |
   +---- Invalid --> verified: false
```

---

## get_account_details

```text
Vapi
 |
 v
get_account_details
 |
 v
Backend Authorization Check
 |
 +---- Not Verified ----> UNAUTHORIZED
 |
 +---- Verified --------> Account Details
```

This backend check prevents accidental disclosure even if the LLM incorrectly attempts to call the account-details tool.

---

## Promise-to-Pay

```text
Customer
   |
   v
"I can pay tomorrow."
   |
   v
Maya confirms date + amount
   |
   v
log_promise_to_pay
   |
   v
send_payment_link
   |
   v
mark_disposition
   |
   v
CALL_ENDED
```

---

# 7. External Connectivity

The local backend is exposed through ngrok.

```text
Vapi
 |
 | HTTPS
 v
ngrok
 |
 | HTTP
 v
localhost:3000
 |
 v
Express Webhook
```

Example:

```text
https://<ngrok-domain>.ngrok-free.dev/webhook
```

This URL is configured as the server URL for the Vapi custom tools.

---

# 8. Latency Pipeline

```mermaid
flowchart LR

    AUDIO["Customer Audio"]

    STT["Deepgram<br/>~200–300 ms"]

    LLM["OpenAI GPT<br/>~400 ms"]

    TOOL["Tool Call<br/>Variable"]

    TTS["Voice Synthesis<br/>~300 ms"]

    OUTPUT["Customer Audio"]

    AUDIO --> STT
    STT --> LLM
    LLM --> TOOL
    TOOL --> LLM
    LLM --> TTS
    TTS --> OUTPUT
```

Target conversational latency:

```text
< 1.2 seconds
```

Tool calls may increase total latency because they require an additional network round trip.

---

# 9. State Machine

```mermaid
stateDiagram-v2

    [*] --> INIT

    INIT --> AUTH_PENDING

    AUTH_PENDING --> AUTH_PENDING: Verification failed
    AUTH_PENDING --> AUTHENTICATED: verify_customer = true

    AUTHENTICATED --> NEGOTIATION

    NEGOTIATION --> PTP_COLLECTED: Customer agrees to pay
    NEGOTIATION --> ESCALATED: Hardship / dispute
    NEGOTIATION --> CALL_ENDED: DNC / wrong person / already paid

    PTP_COLLECTED --> CALL_ENDED

    ESCALATED --> CALL_ENDED

    CALL_ENDED --> [*]
```

---

# 10. Observability

The system should capture:

* Call ID
* Conversation state
* Tool name
* Tool execution result
* Authentication result
* Final disposition
* Call duration
* Latency
* Escalation reason
* PTP date
* PTP amount
* Payment-link status

Sensitive customer information should be masked in production logs.

Example:

```text
Rahul S****
ACC-****92
```

---

# 11. Failure Handling

| Failure              | Handling                      |
| -------------------- | ----------------------------- |
| STT failure          | Ask customer to repeat        |
| LLM failure          | Retry / fallback              |
| Verification failure | Retry verification            |
| Account API failure  | Do not disclose information   |
| Payment API failure  | Inform customer and escalate  |
| Tool timeout         | Retry or escalate             |
| No response          | Re-prompt, then end           |
| Wrong person         | No disclosure                 |
| DNC request          | Immediately log and terminate |
| Dispute              | Escalate                      |
| Hardship             | Escalate                      |

---

# 12. Production Architecture

The assessment uses a mock backend, but a production implementation could use:

```mermaid
flowchart LR

    CUSTOMER["Customer"]

    TELEPHONY["Telephony"]

    VAPI["Vapi"]

    STT["Speech-to-Text"]

    LLM["LLM"]

    API["API Gateway"]

    AUTH["Authentication Service"]

    ACCOUNT["Loan Management System"]

    PAYMENT["Payment Gateway"]

    MSG["SMS / WhatsApp"]

    CRM["CRM / Collections Platform"]

    OBS["Observability"]

    CUSTOMER --> TELEPHONY
    TELEPHONY --> VAPI

    VAPI --> STT
    STT --> LLM

    LLM --> API

    API --> AUTH
    API --> ACCOUNT
    API --> PAYMENT
    API --> MSG
    API --> CRM

    VAPI --> OBS
    API --> OBS
```

---

# 13. Design Principles

## Security First

Customer identity must be verified before accessing financial information.

## State Enforcement

The assistant cannot transition into the collection/disclosure state without successful authentication.

## Backend Authorization

The backend independently verifies authorization instead of trusting the LLM.

## Least Privilege

Each tool performs one specific operation.

## Fail Safe

When verification, APIs, or required information fail, the system should avoid disclosure and escalate when appropriate.

## Auditability

All important actions should produce traceable logs and final dispositions.

---

# 14. Summary

Maya uses Vapi as the real-time voice orchestration layer, Deepgram for speech recognition, OpenAI for conversational reasoning, and a Node.js Express server for backend tool execution.

The architecture is designed around a strict authentication boundary.

The key flow is:

```text
Voice Call
    ↓
Speech Recognition
    ↓
LLM
    ↓
Authentication
    ↓
Account Access
    ↓
Negotiation
    ↓
PTP / Escalation / Disposition
    ↓
Call End
```

This architecture provides a practical foundation for extending the prototype into a production-grade automated collections platform.

````

### Save it

Press:

**`Cmd + S`**

After saving, you should have:

```text
docs/
├── HLD.md
└── architecture.md
````

Then we'll move to **`config/system-prompt.txt`**. That one is especially important because it controls Maya's actual behavior during the demo.
