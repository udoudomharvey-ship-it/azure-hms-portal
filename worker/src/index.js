const DEFAULT_FROM_EMAIL = "onboarding@resend.dev";
const RECEIVING_ACCOUNT = "Server Subscription portal / Harvey Udoudom — Lead Bank USD account 217267941108";
const TIERS = {
  510: {
    planName: "Azure HMS Standard (6-Month Plan)",
    checkoutUrl: "https://flutterwave.com/pay/fqpsjqntsevk"
  },
  650: {
    planName: "Azure HMS Annual Plan",
    checkoutUrl: "https://flutterwave.com/pay/kxybvqwdjxr3"
  }
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ""));
}

export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "https://udoudomharvey-ship-it.github.io",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const url = new URL(request.url);
    let payload;
    try {
      payload = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    if (url.pathname === "/api/processor-session") {
      const numericAmount = Number(payload.amount);
      const tier = TIERS[numericAmount];
      if (!tier) {
        return new Response(JSON.stringify({ error: "Invalid subscription tier amount" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const checkoutUrl = numericAmount === 650
        ? (env.PROCESSOR_CHECKOUT_URL_650 || tier.checkoutUrl)
        : (env.PROCESSOR_CHECKOUT_URL_510 || tier.checkoutUrl);

      return new Response(JSON.stringify({
        ok: true,
        invId: payload.invId || ("INV-" + Date.now().toString().slice(-6)),
        planName: tier.planName,
        amount: numericAmount,
        checkoutUrl
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    if (url.pathname === "/api/notify-owner") {
      const { invId, amount, payerName, payerEmail, method, ref } = payload;
      const numericAmount = Number(amount);
      const tier = TIERS[numericAmount];
      const paymentMethod = String(method || "").toLowerCase();
      const invoiceId = String(invId || "").trim();
      const reference = String(ref || "").trim();
      if (!tier || !/^[A-Za-z0-9._-]{1,80}$/.test(invoiceId) || !String(payerName || "").trim() || !validEmail(payerEmail) || !reference || !["transfer", "card"].includes(paymentMethod)) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
      if (!env.DEFAULT_OWNER_EMAIL || !env.RESEND_API_KEY) {
        return new Response(JSON.stringify({ error: "Owner email service is not configured" }), {
          status: 503,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: env.FROM_EMAIL || DEFAULT_FROM_EMAIL,
          to: [env.DEFAULT_OWNER_EMAIL],
          subject: `Verify Payment ${invoiceId} — $${numericAmount.toFixed(2)} USD`,
          html: `
            <h3>Payment Verification Required</h3>
            <p><strong>Invoice ID:</strong> ${escapeHtml(invoiceId)}</p>
            <p><strong>Plan:</strong> ${escapeHtml(tier.planName)}</p>
            <p><strong>Amount:</strong> $${numericAmount.toFixed(2)} USD</p>
            <p><strong>Payer Name / Email:</strong> ${escapeHtml(payerName)} (${escapeHtml(payerEmail)})</p>
            <p><strong>Method / Reference:</strong> ${escapeHtml(paymentMethod.toUpperCase())} — ${escapeHtml(reference)}</p>
            <p><strong>Receiving Account:</strong> ${escapeHtml(RECEIVING_ACCOUNT)}</p>
          `
        })
      });

      const data = await res.json();
      if (!res.ok) {
        return new Response(JSON.stringify({ error: "Resend error", details: data }), {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      return new Response(JSON.stringify({ ok: true, id: data.id }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    if (url.pathname === "/api/send-invoice") {
      const authHeader = request.headers.get("Authorization") || "";
      const token = authHeader.replace(/^Bearer\s+/i, "").trim();
      if (!env.OWNER_VERIFY_KEY || token !== env.OWNER_VERIFY_KEY) {
        return new Response(JSON.stringify({ error: "Unauthorized owner verification key" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const { invId, date, payerName, payerEmail, method, ref } = payload;
      const numericAmount = Number(payload.amount);
      const tier = TIERS[numericAmount];
      const paymentMethod = String(method || "").toLowerCase();
      const invoiceId = String(invId || "").trim();
      const reference = String(ref || "").trim();
      if (!tier || !/^[A-Za-z0-9._-]{1,80}$/.test(invoiceId) || !String(payerName || "").trim() || !validEmail(payerEmail) || !reference || !["transfer", "card"].includes(paymentMethod)) {
        return new Response(JSON.stringify({ error: "Missing invoice fields" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
      if (!env.RESEND_API_KEY) {
        return new Response(JSON.stringify({ error: "Receipt email service is not configured" }), {
          status: 503,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: env.FROM_EMAIL || DEFAULT_FROM_EMAIL,
          to: [payerEmail],
          subject: `Official Payment Receipt ${invoiceId} — ${tier.planName}`,
          html: `
            <h2>OFFICIAL PAYMENT RECEIPT — VERIFIED</h2>
            <p><strong>Receipt #:</strong> ${escapeHtml(invoiceId)} | <strong>Date:</strong> ${escapeHtml(date || new Date().toISOString().slice(0, 10))}</p>
            <p><strong>Paid By:</strong> ${escapeHtml(payerName)} (${escapeHtml(payerEmail)})</p>
            <p><strong>Receiving Account:</strong> ${escapeHtml(RECEIVING_ACCOUNT)}</p>
            <table border="1" cellpadding="10" cellspacing="0" width="100%" style="border-collapse:collapse;margin-top:12px;">
              <tr><th align="left">Plan</th><th align="left">Method / Ref</th><th align="right">Amount</th></tr>
              <tr>
                <td>${escapeHtml(tier.planName)}</td>
                <td>${escapeHtml(paymentMethod.toUpperCase())} — ${escapeHtml(reference)}</td>
                <td align="right">$${numericAmount.toFixed(2)} USD</td>
              </tr>
            </table>
          `
        })
      });

      const data = await res.json();
      if (!res.ok) {
        return new Response(JSON.stringify({ error: "Resend error", details: data }), {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      return new Response(JSON.stringify({ ok: true, id: data.id }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
};
