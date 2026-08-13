An AI-powered outbound voice collections agent built as part of the Kapture AI Delivery Intern take-home assignment.

Maya is designed to conduct polite and compliant loan collection conversations, authenticate customers before disclosing financial information, understand payment intent, record Promise-to-Pay commitments, send payment links, handle edge cases, and record final call dispositions.

---

## 1. Project Overview

### Problem

Kapture Finance wants to automate routine outbound calls to customers with overdue loan EMIs while maintaining:

- Customer privacy
- Identity verification
- Respectful collection practices
- Accurate disposition logging
- Human escalation for sensitive cases

### Example Customer

```text
Customer: Rahul Sharma
Account ID: ACC-88392
Loan Type: Personal Loan
Overdue EMI: ₹8,499
Days Past Due: 12
````

Financial information is only disclosed after successful customer verification.

---

# 2. Key Features

* Voice-based conversational collections agent
* Customer identity verification
* Verification-before-disclosure security gate
* Backend authorization checks
* Account detail retrieval
* Promise-to-Pay capture
* Payment-link dispatch
* Already-paid handling
* Financial hardship handling
* Debt dispute handling
* Wrong-person handling
* Do-not-call handling
* Final call disposition
* No-response handling
* Tool execution through Vapi webhooks
* English conversational flow
* Hindi/Hinglish switching design
* Mock backend for safe testing

---

# 3. Architecture

```text
Customer
   |
   v
Vapi Voice Agent - Maya
   |
   +--------------------+
   |                    |
   v                    v
Deepgram STT         OpenAI GPT
   |                    |
   +---------+----------+
             |
             v
        Vapi Tools
             |
             v
     Node.js / Express
       Mock Webhook
             |
     +-------+--------+
     |       |        |
     v       v        v
  Verify  Account   Actions
  Customer Details
```

Detailed architecture diagrams are available in:

```text
docs/HLD.md
docs/architecture.md
```

---

# 4. Technology Stack

| Component      | Technology             |
| -------------- | ---------------------- |
| Voice Platform | Vapi                   |
| STT            | Deepgram Nova-2        |
| LLM            | OpenAI GPT-4.1         |
| Voice          | Vapi Voice / Elliot v2 |
| Backend        | Node.js                |
| API Framework  | Express                |
| Tunnel         | ngrok                  |
| Testing        | curl + Vapi Talk       |
| IDE            | VS Code                |

---

# 5. Project Structure

```text
kapture-collections-voicebot/
│
├── README.md
│
├── config/
│   ├── system-prompt.txt
│   ├── tool-definitions.json
│   └── test-cases.json
│
├── docs/
│   ├── HLD.md
│   └── architecture.md
│
└── mock-server/
    ├── server.js
    ├── package.json
    └── package-lock.json
```

---

# 6. Mock Backend

The backend is implemented using Node.js and Express.

It exposes a single webhook endpoint:

```text
POST /webhook
```

The webhook receives Vapi tool calls and executes the corresponding mock operation.

---

# 7. Backend Tools

The assistant uses five custom tools.

## 7.1 verify_customer

Verifies the customer's identity.

Example:

```json
{
  "account_id": "ACC-88392",
  "verification_code": "1234"
}
```

Successful response:

```json
{
  "verified": true,
  "message": "Customer identity verified successfully."
}
```

---

## 7.2 get_account_details

Retrieves account information.

This tool has an important server-side security check.

If the customer has not been verified:

```json
{
  "success": false,
  "error": "UNAUTHORIZED"
}
```

Therefore, the LLM cannot bypass authentication simply by attempting to call the account-details tool.

---

## 7.3 log_promise_to_pay

Records a confirmed payment commitment.

Example:

```json
{
  "account_id": "ACC-88392",
  "ptp_date": "2026-08-14",
  "amount": 8499
}
```

---

## 7.4 send_payment_link

Simulates sending a payment link.

Supported channels:

```text
SMS
WhatsApp
BOTH
```

---

## 7.5 mark_disposition

Records the final outcome.

Supported statuses:

```text
PTP_AGREED
ALREADY_PAID
DISPUTED
HARDSHIP_ESCALATED
WRONG_PERSON
DO_NOT_CALL
NO_RESPONSE
CALLBACK_REQUEST
HOSTILE
```

---

# 8. Security Design

The most important design principle is:

> Financial information must never be disclosed before successful customer authentication.

The flow is:

```text
Customer
   |
   v
Identity confirmation
   |
   v
verify_customer
   |
   +---- FAILED ----> No account disclosure
   |
   +---- SUCCESS ---> get_account_details
                           |
                           v
                    Account disclosure
```

There are three security layers:

### Layer 1 – System Prompt

The assistant is instructed not to disclose financial information before authentication.

### Layer 2 – Conversation State

The assistant must remain in the authentication state until verification succeeds.

### Layer 3 – Backend Authorization

The Express server independently prevents account access before verification.

This third layer is particularly important because an LLM prompt should not be treated as the only security boundary.

---

# 9. Running the Project

## Prerequisites

Install:

* Node.js
* npm
* ngrok

Check Node.js:

```bash
node --version
```

Check npm:

```bash
npm --version
```

---

# 10. Start Mock Server

Navigate to:

```bash
cd mock-server
```

Install dependencies:

```bash
npm install
```

Start the server:

```bash
node server.js
```

Expected output:

```text
🚀 Kapture Mock Server running at http://localhost:3000
```

---

# 11. Test Backend

Health check:

```bash
curl http://localhost:3000/
```

Expected:

```json
{
  "status": "ok",
  "service": "Kapture Finance Collections Mock Server"
}
```

---

# 12. Test Authentication

The valid demo verification values are:

```text
1234
1995
```

Example verification request:

```bash
curl -X POST http://localhost:3000/webhook \
-H "Content-Type: application/json" \
-d '{
  "message": {
    "type": "tool-calls",
    "toolCalls": [
      {
        "id": "test-001",
        "function": {
          "name": "verify_customer",
          "arguments": {
            "account_id": "ACC-88392",
            "verification_code": "1234"
          }
        }
      }
    ]
  }
}'
```

Expected:

```text
verified: true
```

---

# 13. Test Unauthorized Account Access

Before verification, call:

```text
get_account_details
```

Expected result:

```json
{
  "success": false,
  "error": "UNAUTHORIZED"
}
```

This demonstrates that the backend protects financial information independently of the LLM.

---

# 14. Expose Backend Using ngrok

Start:

```bash
ngrok http 3000
```

ngrok will provide an HTTPS URL similar to:

```text
https://example.ngrok-free.dev
```

The Vapi webhook URL is:

```text
https://example.ngrok-free.dev/webhook
```

Use your actual generated ngrok URL.

---

# 15. Vapi Configuration

The Maya assistant was configured with:

### Assistant

```text
Maya - Kapture Finance Collections
```

### Model

```text
OpenAI GPT-4.1
```

### Transcriber

```text
Deepgram Nova-2
```

### Voice

```text
Elliot v2
```

### First Message

```text
Hello, this is Maya calling from Kapture Finance. Am I speaking with Rahul Sharma?
```

### Tools

```text
verify_customer
get_account_details
log_promise_to_pay
send_payment_link
mark_disposition
```

---

# 16. Vapi Tool Configuration

Each custom Vapi function points to the public webhook:

```text
https://<ngrok-domain>.ngrok-free.dev/webhook
```

The backend receives the tool call and returns the corresponding result to Vapi.

---

# 17. Main Conversation Flow

```text
INIT
  |
  v
Identity Confirmation
  |
  v
AUTH_PENDING
  |
  v
verify_customer
  |
  +---- Failed ----> Retry / End
  |
  +---- Success ---> AUTHENTICATED
                         |
                         v
                  get_account_details
                         |
                         v
                    NEGOTIATION
                         |
            +------------+-------------+
            |            |             |
            v            v             v
           PTP        Already Paid   Dispute
            |            |             |
            v            v             v
         Actions     Disposition    Escalation
            |
            v
         Disposition
            |
            v
        CALL_ENDED
```

---

# 18. Demo Scenarios

## Scenario A – Successful Promise-to-Pay

Conversation:

```text
Maya:
Hello, this is Maya calling from Kapture Finance.
Am I speaking with Rahul Sharma?

Customer:
Yes.

Maya:
For security purposes, could you please confirm
the last four digits of your PAN?

Customer:
One, two, three, four.

Maya:
Thank you for verifying your identity...
[Account information is disclosed]

Customer:
I can pay the full amount tomorrow.

Maya:
Just to confirm, you will pay ₹8,499 tomorrow?

Customer:
Yes.

Maya:
[Records PTP]
[ Sends payment link ]

Thank you for your time. Have a good day.
```

Expected tools:

```text
verify_customer
get_account_details
log_promise_to_pay
send_payment_link
mark_disposition
```

Expected final status:

```text
PTP_AGREED
```

---

# 19. Demo Scenario B – Already Paid

Conversation:

```text
Customer:
I already paid yesterday through UPI.

Maya:
Thank you for letting me know.
I'll record that information for review.

[mark_disposition(ALREADY_PAID)]

Maya:
Thank you for your time. Have a good day.
```

Expected tools:

```text
verify_customer
get_account_details
mark_disposition
```

Expected final status:

```text
ALREADY_PAID
```

---

# 20. Edge Case – Do Not Call

If the customer says:

```text
Stop calling me.
Put me on the do-not-call list.
```

Maya should:

1. Acknowledge the request.
2. Call `mark_disposition`.
3. Use status `DO_NOT_CALL`.
4. End the call.

No further collection conversation should occur.

---

# 21. Testing

Automated/manual test cases are documented in:

```text
config/test-cases.json
```

Important tests include:

* Authentication guardrail
* Failed authentication
* Unauthorized backend access
* Successful PTP
* Already paid
* Do-not-call
* Wrong person
* Financial hardship
* Debt dispute
* Hindi/Hinglish switching

---

# 22. Debugging and Issues Encountered

## Issue 1 – Backend Authentication

Initially, the backend needed to ensure that account information could not be retrieved before verification.

### Solution

A verified-account state was added to the backend.

```text
verify_customer
       |
       v
verifiedAccounts
       |
       v
get_account_details
```

If the account is not present in the verified set, the backend returns:

```text
UNAUTHORIZED
```

---

## Issue 2 – Voice Verification Format

During the first Vapi test, the customer said:

```text
1, 2, 3, 4
```

The speech-to-text result contained separators instead of the exact string:

```text
1234
```

The backend initially compared the raw string directly and verification failed.

### Solution

Verification input was normalized by removing non-digit characters.

For example:

```text
1, 2, 3, 4
```

becomes:

```text
1234
```

This made voice verification more robust.

---

## Issue 3 – ngrok Authentication

Initially ngrok returned an authentication error because the local client was not authenticated.

### Solution

An ngrok account was configured and an authentication token was added locally.

After authentication, the tunnel successfully exposed:

```text
localhost:3000
```

through HTTPS.

---

## Issue 4 – ngrok Duplicate Tunnel

Starting a second tunnel produced an error because an existing endpoint was already online.

### Solution

The existing tunnel was reused instead of starting another one.

---

## Issue 5 – Vapi Conversation Branching

During one test, the customer first said:

```text
I can't pay this Friday.
```

Maya correctly entered the hardship/cannot-pay flow.

When the customer later changed the statement to:

```text
I can pay this Friday.
```

the call had already entered the hardship branch.

### Learning

Voice agents need explicit confirmation when a customer changes intent.

A production version should re-confirm the latest commitment before performing payment actions.

---

# 23. What Was Successfully Tested

The following live flows were successfully tested through Vapi:

### Authentication

```text
verify_customer
SUCCESS
```

### Account Retrieval

```text
get_account_details
SUCCESS
```

### Promise-to-Pay

```text
log_promise_to_pay
SUCCESS
```

### Payment Link

```text
send_payment_link
SUCCESS
```

### Final Disposition

```text
mark_disposition
SUCCESS
```

### Already Paid

```text
mark_disposition
ALREADY_PAID
```

The live Vapi assistant successfully completed both the main payment flow and the already-paid edge case.

---

# 24. Design Decisions

## Why Vapi?

Vapi provides:

* Real-time voice orchestration
* Tool calling
* STT/TTS integration
* Call testing
* Conversation transcripts
* Fast prototyping

## Why Deepgram Nova-2?

It provides low-latency speech recognition suitable for conversational telephony.

## Why GPT-4.1?

The model provides strong instruction following and reliable tool-use behavior for a structured conversational workflow.

## Why Node.js + Express?

The backend is lightweight and easy to deploy as a webhook service.

## Why a Mock Backend?

The assessment does not require production banking APIs. Mock endpoints demonstrate the complete integration safely without exposing real customer data.

---

# 25. Compliance Approach

The system follows these principles:

* Authenticate before disclosure.
* Never disclose financial information to third parties.
* Respect do-not-call requests.
* Avoid threats and harassment.
* Do not invent financial policies.
* Do not fabricate payment status.
* Escalate disputes and complex hardship cases.
* Record a final disposition for each completed interaction.

---

# 26. Observability

A production implementation should track:

```text
Authentication Success Rate
Authentication Failure Rate
PTP Rate
Containment Rate
Escalation Rate
DNC Rate
Wrong Person Rate
Average Call Duration
Average Response Latency
Tool Failure Rate
Payment Link Success Rate
Final Disposition Rate
```

Sensitive data should be masked in logs.

---

# 27. Future Improvements

With more development time, I would add:

1. Real CRM integration.
2. Real payment gateway integration.
3. Real SMS/WhatsApp payment links.
4. Human-agent transfer.
5. Production authentication service.
6. Customer consent management.
7. Secure database.
8. Encryption for PII.
9. Role-based access control.
10. Centralized observability.
11. Automated conversation evaluation.
12. Hindi/English multilingual STT/TTS.
13. More robust intent recovery when customers change their mind.
14. Automated load and regression testing.

---

# 28. Repository

```text
kapture-collections-voicebot/
│
├── README.md
│
├── config/
│   ├── system-prompt.txt
│   ├── tool-definitions.json
│   └── test-cases.json
│
├── docs/
│   ├── HLD.md
│   └── architecture.md
│
└── mock-server/
    ├── server.js
    ├── package.json
    └── package-lock.json
```

---

# 29. Final Assessment Status

| Requirement              | Status          |
| ------------------------ | --------------- |
| HLD                      | Complete        |
| Architecture diagram     | Complete        |
| Vapi assistant           | Complete        |
| System prompt            | Complete        |
| Custom tools             | Complete        |
| Mock webhook             | Complete        |
| Authentication guardrail | Tested          |
| PTP flow                 | Tested          |
| Already-paid flow        | Tested          |
| DNC flow                 | Designed        |
| Test cases               | Complete        |
| README                   | Complete        |
| Demo recording           | To be recorded  |
| GitHub repository        | To be finalized |

---

# 30. Conclusion

Maya demonstrates an end-to-end Voice AI collections workflow with a strict authentication boundary and backend-enforced authorization.

The prototype successfully connects:

```text
Customer
    ↓
Vapi
    ↓
Speech Recognition
    ↓
LLM
    ↓
Custom Tools
    ↓
Node.js Backend
    ↓
Disposition / Payment Action
```

The key design principle is:

> Never trust the LLM alone with authorization decisions.

Authentication is enforced both conversationally and at the backend API layer, providing a safer foundation for a production collections voice agent.

````

Then press:

```text
Cmd + S
````

### After saving

Run these two checks from your project root:

```bash
python3 -m json.tool config/tool-definitions.json > /dev/null && echo "TOOLS JSON VALID"
```

and:

```bash
python3 -m json.tool config/test-cases.json > /dev/null && echo "TEST CASES JSON VALID"
```

You should get:

```text
TOOLS JSON VALID
TEST CASES JSON VALID
```
