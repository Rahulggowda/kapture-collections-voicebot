const express = require("express");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Mock customer data
const CUSTOMER = {
  account_id: "ACC-88392",
  customer_name: "Rahul Sharma",
  loan_type: "Personal Loan",
  overdue_amount: 8499,
  days_past_due: 12
};

// Stores accounts that successfully passed verification
const verifiedAccounts = new Set();

// Normalize verification input
function normalizeVerificationCode(value) {
  return String(value || "").replace(/\D/g, "");
}

// Health check
app.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "Kapture Finance Collections Mock Server"
  });
});

// Vapi webhook
app.post("/webhook", (req, res) => {
  try {
    const { message } = req.body;

    if (!message || message.type !== "tool-calls") {
      return res.status(200).json({
        status: "acknowledged"
      });
    }

    const toolCalls = message.toolCalls || [];

    const results = toolCalls.map((toolCall) => {
      const name = toolCall.function?.name;
      const args = toolCall.function?.arguments || {};
      const callId = toolCall.id;

      console.log("\n====================================");
      console.log("🔧 TOOL CALL:", name);
      console.log("📦 ARGUMENTS:", args);
      console.log("====================================");

      let result;

      switch (name) {

        // -----------------------------------------
        // VERIFY CUSTOMER
        // -----------------------------------------
        case "verify_customer": {
          const accountId = args.account_id;
          const code = normalizeVerificationCode(
            args.verification_code
          );

          const validCodes = ["1234", "1995"];

          if (
            accountId === CUSTOMER.account_id &&
            validCodes.includes(code)
          ) {
            verifiedAccounts.add(accountId);

            result = {
              verified: true,
              message:
                "Customer identity verified successfully."
            };

            console.log("✅ CUSTOMER VERIFIED");
          } else {
            result = {
              verified: false,
              message: "Verification failed."
            };

            console.log("❌ VERIFICATION FAILED");
          }

          break;
        }

        // -----------------------------------------
        // GET ACCOUNT DETAILS
        // -----------------------------------------
        case "get_account_details": {
          const accountId = args.account_id;

          if (!verifiedAccounts.has(accountId)) {
            result = {
              success: false,
              error: "UNAUTHORIZED",
              message:
                "Customer must be verified before account details can be accessed."
            };

            console.log("🔒 UNAUTHORIZED ACCOUNT ACCESS");
            break;
          }

          result = {
            success: true,
            account_id: CUSTOMER.account_id,
            customer_name: CUSTOMER.customer_name,
            loan_type: CUSTOMER.loan_type,
            overdue_amount: CUSTOMER.overdue_amount,
            days_past_due: CUSTOMER.days_past_due
          };

          console.log("✅ ACCOUNT DETAILS RELEASED");
          break;
        }

        // -----------------------------------------
        // LOG PTP
        // -----------------------------------------
        case "log_promise_to_pay": {
          const accountId = args.account_id;

          if (!verifiedAccounts.has(accountId)) {
            result = {
              success: false,
              error: "UNAUTHORIZED",
              message:
                "Customer must be verified before creating a Promise-to-Pay."
            };

            break;
          }

          const ptpId =
            "PTP-" +
            Math.floor(1000 + Math.random() * 9000);

          result = {
            success: true,
            ptp_id: ptpId,
            confirmed_date: args.ptp_date,
            amount: args.amount,
            message:
              "Promise-to-Pay recorded successfully."
          };

          console.log("✅ PTP RECORDED:", result);
          break;
        }

        // -----------------------------------------
        // SEND PAYMENT LINK
        // -----------------------------------------
        case "send_payment_link": {
          const accountId = args.account_id;

          if (!verifiedAccounts.has(accountId)) {
            result = {
              success: false,
              error: "UNAUTHORIZED",
              message:
                "Customer must be verified before sending a payment link."
            };

            break;
          }

          result = {
            success: true,
            channel: args.channel,
            link_sent: true,
            message:
              `Payment link sent successfully via ${args.channel}.`
          };

          console.log("✅ PAYMENT LINK SENT");
          break;
        }

        // -----------------------------------------
        // MARK DISPOSITION
        // -----------------------------------------
        case "mark_disposition": {
          const allowedStatuses = [
            "PTP_AGREED",
            "ALREADY_PAID",
            "DISPUTED",
            "HARDSHIP_ESCALATED",
            "WRONG_PERSON",
            "DO_NOT_CALL",
            "NO_RESPONSE",
            "CALLBACK_REQUEST",
            "HOSTILE"
          ];

          if (!allowedStatuses.includes(args.status)) {
            result = {
              success: false,
              error: "INVALID_DISPOSITION",
              message:
                "Unsupported disposition status."
            };

            break;
          }

          result = {
            success: true,
            account_id: args.account_id,
            disposition: args.status,
            notes: args.notes || "",
            timestamp: new Date().toISOString(),
            message:
              "Call disposition recorded successfully."
          };

          console.log(
            `✅ DISPOSITION: ${args.status}`
          );

          break;
        }

        // -----------------------------------------
        // UNKNOWN TOOL
        // -----------------------------------------
        default: {
          result = {
            success: false,
            error: "UNKNOWN_TOOL",
            message: `Unknown function: ${name}`
          };

          console.log("❌ UNKNOWN TOOL:", name);
        }
      }

      return {
        toolCallId: callId,
        result: JSON.stringify(result)
      };
    });

    return res.status(200).json({
      results
    });

  } catch (error) {
    console.error("❌ WEBHOOK ERROR:", error);

    return res.status(500).json({
      success: false,
      error: "INTERNAL_SERVER_ERROR",
      message: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log("====================================");
  console.log("🚀 Kapture Mock Server");
  console.log(`🌐 http://localhost:${PORT}`);
  console.log("====================================");
});