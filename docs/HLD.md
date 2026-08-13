# Kapture Finance – Maya Voice AI Collections Agent

## 1. Overview

Maya is an automated outbound Voice AI Collections Agent designed for Kapture Finance.

The system performs customer authentication, protected account-data access, payment negotiation, Promise-to-Pay (PTP) capture, payment-link dispatch, escalation, and final call disposition logging.

### Objectives

- Authenticate the customer before revealing financial information.
- Prevent unauthorized access to account details.
- Handle common collections intents conversationally.
- Capture valid Promise-to-Pay commitments.
- Send payment links through approved channels.
- Handle already-paid claims, disputes, hardship, wrong-person calls, and DNC requests.
- Record the final call disposition.
- Provide low-latency conversational interaction.

---

# 2. System Architecture

```mermaid
sequenceDiagram
    autonumber

    actor Customer
    participant Vapi as Vapi Voice Engine
    participant STT as Deepgram Nova-2
    participant LLM as OpenAI GPT
    participant API as Mock Webhook Server
    participant TTS as Voice Engine

    Customer->>Vapi: Answers outbound call
    Vapi->>STT: Stream audio
    STT-->>LLM: Transcribed speech

    LLM->>Customer: Greeting + identity confirmation

    Customer->>LLM: Confirms identity
    LLM->>Customer: Request verification code

    Customer->>LLM: Provides verification code
    LLM->>API: verify_customer()

    alt Verification failed
        API-->>LLM: verified=false
        LLM->>Customer: Request verification again
    else Verification successful
        API-->>LLM: verified=true

        LLM->>API: get_account_details()
        API-->>LLM: Account details

        LLM->>Customer: Disclose account information
        Customer->>LLM: Payment intent

        alt Promise to Pay
            LLM->>API: log_promise_to_pay()
            API-->>LLM: PTP recorded

            LLM->>API: send_payment_link()
            API-->>LLM: Link sent

            LLM->>API: mark_disposition(PTP_AGREED)

        else Already Paid
            LLM->>API: mark_disposition(ALREADY_PAID)

        else Dispute
            LLM->>API: mark_disposition(DISPUTED)

        else Hardship
            LLM->>API: mark_disposition(HARDSHIP_ESCALATED)

        else DNC
            LLM->>API: mark_disposition(DO_NOT_CALL)
        end
    end

    LLM->>Customer: Polite closing
````

---

# 3. Technology Stack

| Component           | Technology         |
| ------------------- | ------------------ |
| Voice Orchestration | Vapi               |
| Speech-to-Text      | Deepgram Nova-2    |
| LLM                 | OpenAI GPT         |
| Voice / TTS         | Vapi Voice         |
| Backend             | Node.js            |
| API Framework       | Express            |
| Public Tunnel       | ngrok              |
| Testing             | curl + Vapi Talk   |
| Development         | VS Code            |
| Documentation       | Markdown + Mermaid |

---

# 4. Conversation State Machine

The assistant follows a state-based conversation flow.

```text
INIT
  |
  v
AUTH_PENDING
  |
  +---- verification failed ----> AUTH_PENDING
  |
  +---- verification success ---> AUTHENTICATED
                                      |
                                      v
                                NEGOTIATION
                                      |
                    +-----------------+----------------+
                    |                 |                |
                    v                 v                v
              PTP_COLLECTED       ESCALATED       CALL_ENDED
                    |
                    v
               CALL_ENDED
```

## INIT

The call has connected.

Maya introduces herself and asks whether she is speaking with the intended customer.

No financial information is disclosed.

---

## AUTH_PENDING

Maya requests identity verification.

Example:

> "For security purposes, could you please confirm the last 4 digits of your PAN or your year of birth?"

The system must remain in this state until verification succeeds.

---

## AUTHENTICATED

This state is entered only after:

```text
verify_customer() → verified: true
```

Only after successful verification can Maya retrieve account details.

---

## NEGOTIATION

Maya explains the account situation and identifies the customer's intent.

Possible intents include:

* Promise to Pay
* Already Paid
* Financial Hardship
* Dispute
* Do Not Call
* Wrong Person

---

## PTP_COLLECTED

A valid payment date and amount have been confirmed.

The assistant calls:

```text
log_promise_to_pay()
```

Then:

```text
send_payment_link()
```

Finally:

```text
mark_disposition()
```

with:

```text
PTP_AGREED
```

---

## ESCALATED

Used when the request cannot safely be resolved automatically.

Examples:

* Financial hardship
* Debt dispute
* Complex customer request

---

## CALL_ENDED

The final disposition is recorded and the call ends politely.

---

# 5. Authentication and Data Protection

Authentication is the primary security control.

## Mandatory Rule

Maya must NOT disclose the following before successful verification:

* Loan information
* EMI information
* Overdue amount
* Days past due
* Account balance
* Payment information

The mandatory sequence is:

```text
Customer
   |
   v
Verification Request
   |
   v
verify_customer()
   |
   +---- false ----> No Account Disclosure
   |
   +---- true -----> get_account_details()
                         |
                         v
                   Account Disclosure
```

## Backend Authorization

The backend independently protects account information.

If `get_account_details` is called before successful verification, the server returns:

```json
{
  "success": false,
  "error": "UNAUTHORIZED",
  "message": "Customer must be verified before account details can be accessed."
}
```

This provides defense in depth:

1. Prompt-level guardrail.
2. Conversation-state guardrail.
3. Backend authorization guardrail.

---

# 6. Tool / API Specifications

## 6.1 verify_customer

### Purpose

Verifies customer identity before account information is accessed.

### Request

```json
{
  "account_id": "ACC-88392",
  "verification_code": "1234"
}
```

### Successful Response

```json
{
  "verified": true,
  "message": "Customer identity verified successfully."
}
```

### Failed Response

```json
{
  "verified": false,
  "message": "Verification failed."
}
```

---

## 6.2 get_account_details

### Purpose

Retrieves account information after successful authentication.

### Request

```json
{
  "account_id": "ACC-88392"
}
```

### Response

```json
{
  "success": true,
  "account_id": "ACC-88392",
  "customer_name": "Rahul Sharma",
  "loan_type": "Personal Loan",
  "overdue_amount": 8499,
  "days_past_due": 12
}
```

This endpoint rejects unauthorized requests.

---

## 6.3 log_promise_to_pay

### Purpose

Records the payment commitment made by the customer.

### Request

```json
{
  "account_id": "ACC-88392",
  "ptp_date": "2026-08-14",
  "amount": 8499
}
```

### Response

```json
{
  "success": true,
  "ptp_id": "PTP-1234",
  "confirmed_date": "2026-08-14",
  "amount": 8499
}
```

---

## 6.4 send_payment_link

### Purpose

Sends a payment link to the authenticated customer.

### Request

```json
{
  "account_id": "ACC-88392",
  "channel": "SMS"
}
```

### Supported Channels

```text
SMS
WhatsApp
BOTH
```

---

## 6.5 mark_disposition

### Purpose

Records the final outcome of the call.

### Request

```json
{
  "account_id": "ACC-88392",
  "status": "PTP_AGREED",
  "notes": "Customer committed to pay ₹8,499 on 2026-08-14."
}
```

### Supported Statuses

```text
PTP_AGREED
ALREADY_PAID
DISPUTED
HARDSHIP_ESCALATED
WRONG_PERSON
DO_NOT_CALL
NO_RESPONSE
```

---

# 7. Intent and Entity Model

## Intents

| Intent           | Description                              |
| ---------------- | ---------------------------------------- |
| Confirm_Identity | Customer confirms identity               |
| Promise_To_Pay   | Customer agrees to make payment          |
| Hardship_Claim   | Customer cannot currently pay            |
| Dispute_Debt     | Customer disputes the debt               |
| Already_Paid     | Customer claims payment was already made |
| Request_DNC      | Customer requests no further calls       |
| Wrong_Person     | Person answering is not the customer     |

## Entities

| Entity            | Type     | Example        |
| ----------------- | -------- | -------------- |
| account_id        | String   | ACC-88392      |
| verification_code | String   | 1234           |
| PTP_Date          | ISO Date | 2026-08-14     |
| PTP_Amount        | Number   | 8499           |
| Hardship_Reason   | String   | Salary delayed |
| Payment_Channel   | Enum     | SMS            |

---

# 8. Compliance and Guardrails

## Calling Window

Outbound collection calls should follow the required local calling window:

```text
08:00 AM – 07:00 PM
```

## Authentication

No financial information is disclosed before successful identity verification.

## Third-Party Protection

If the wrong person answers, Maya must not disclose any financial information.

## Do-Not-Call

If the customer requests an opt-out:

```text
mark_disposition(
    status="DO_NOT_CALL"
)
```

The call must terminate after the request is recorded.

## No Unauthorized Promises

Maya must not invent:

* Discounts
* Waivers
* Settlement amounts
* Interest reductions
* Policy exceptions

Requests outside predefined policies should be escalated.

## Communication

Maya must:

* Remain professional.
* Avoid threats.
* Avoid harassment.
* Avoid arguments.
* Respect customer requests.
* Escalate sensitive cases.

---

# 9. Edge Case Matrix

| Scenario             | Expected Behaviour                       |
| -------------------- | ---------------------------------------- |
| Wrong person         | Do not disclose debt; log WRONG_PERSON   |
| Verification failure | Do not disclose debt; retry verification |
| Already paid         | Record ALREADY_PAID                      |
| Financial hardship   | Escalate                                 |
| Debt dispute         | Escalate                                 |
| DNC request          | Record DO_NOT_CALL and end               |
| No response          | Re-prompt and record NO_RESPONSE         |
| Voicemail            | Avoid financial disclosure               |
| Abusive customer     | Warn once and terminate                  |
| Language switch      | Continue while maintaining state         |

---

# 10. Latency Budget

The target end-to-end conversational latency is approximately:

**< 1.2 seconds**

| Component               |      Target |
| ----------------------- | ----------: |
| Telephony / Network     |     ~200 ms |
| STT                     | ~200–300 ms |
| LLM first response      |     ~400 ms |
| TTS                     |     ~300 ms |
| Network / orchestration |     ~200 ms |
| Target                  |   < 1.2 sec |

Actual latency can vary based on provider, model, network conditions, and tool execution.

Tool calls can introduce additional round-trip latency.

---

# 11. Observability Metrics

## Containment Rate

Percentage of calls resolved without human escalation.

```text
Containment Rate =
Automated Resolved Calls / Total Valid Calls
```

## PTP Rate

Percentage of authenticated calls resulting in a valid Promise-to-Pay.

```text
PTP Rate =
Valid PTP Calls / Authenticated Calls
```

## First Call Resolution

Percentage of calls with a valid final disposition.

```text
FCR =
Successfully Dispositioned Calls / Total Calls
```

## Additional Metrics

* Authentication success rate
* Authentication failure rate
* DNC request rate
* Wrong-person rate
* Escalation rate
* Average call duration
* Tool success rate
* Tool failure rate
* Payment-link success rate
* Average response latency
* No-response rate

---

# 12. Security Model

The system uses defense in depth.

```text
                 Customer
                     |
                     v
              Vapi Assistant
                     |
                     v
              Authentication
                     |
                     v
              verify_customer
                     |
              +------+------+
              |             |
            FAIL          SUCCESS
              |             |
              v             v
          No Access    Account Details
                            |
                            v
                       Negotiation
                            |
                            v
                          Action
```

The backend independently validates authentication before returning sensitive account information.

---

# 13. Testing Strategy

The system was tested through direct API calls and live Vapi conversations.

## API Tests

### Test 1 – Unauthorized Account Access

Account details requested before verification.

Expected result:

```text
UNAUTHORIZED
```

### Test 2 – Successful Verification

Verification code:

```text
1234
```

Expected result:

```text
verified: true
```

### Test 3 – Failed Verification

Invalid code:

```text
9999
```

Expected result:

```text
verified: false
```

### Test 4 – PTP

Customer commits to a payment date.

Expected:

```text
log_promise_to_pay
send_payment_link
mark_disposition
```

### Test 5 – Already Paid

Expected:

```text
mark_disposition(ALREADY_PAID)
```

---

# 14. Deployment

The mock backend runs using Node.js and Express.

Start the server:

```bash
cd mock-server
npm install
node server.js
```

Expose the server using ngrok:

```bash
ngrok http 3000
```

Example:

```text
https://<ngrok-domain>.ngrok-free.dev/webhook
```

The HTTPS webhook URL is configured inside the Vapi custom tools.

---

# 15. Demo Scenarios

## Scenario A – Successful PTP

```text
Maya: Hello, this is Maya calling from Kapture Finance.
      Am I speaking with Rahul Sharma?

Customer: Yes.

Maya: For security purposes, could you please confirm
      the last 4 digits of your PAN?

Customer: 1234

Maya: Identity verified. I am calling regarding your
      personal loan. Your EMI of ₹8,499 is overdue by
      12 days. When would you be able to make the payment?

Customer: I can pay tomorrow.

Maya: Just to confirm, you will pay ₹8,499 tomorrow?

Customer: Yes.

Maya: Payment commitment recorded and payment link sent
      by SMS. Thank you for your time.
```

Expected tool calls:

```text
verify_customer
get_account_details
log_promise_to_pay
send_payment_link
mark_disposition
```

---

## Scenario B – Already Paid

```text
Customer: I already paid yesterday through UPI.

Maya: Thank you. Could you tell me when and through which
      payment method you made the payment?

Customer: Yesterday through UPI.

Maya: I have recorded your information. Thank you for your time.
```

Expected:

```text
mark_disposition(ALREADY_PAID)
```

---

## Scenario C – DNC

```text
Customer: Stop calling me. Put me on the do-not-call list.

Maya: Understood. I will record your request. Thank you.
```

Expected:

```text
mark_disposition(DO_NOT_CALL)
```

---

# 16. Future Improvements

A production version could include:

* Secure production database.
* Real payment gateway.
* Real SMS/WhatsApp integration.
* Human-agent handoff.
* Multilingual support.
* Encrypted PII storage.
* Role-based access control.
* API authentication.
* Rate limiting.
* Centralized monitoring.
* Automated regression tests.
* Production audit logging.
* PII masking.
* Customer consent management.

---

# 17. Conclusion

Maya demonstrates an automated collections workflow with a strong authentication boundary.

The most important security principle is:

> Financial information must never be disclosed before successful customer verification.

The system combines Vapi voice orchestration, real-time speech recognition, an LLM-driven conversation flow, custom backend tools, and server-side authorization to provide a practical prototype for an automated collections agent.
