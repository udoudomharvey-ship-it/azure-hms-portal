export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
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

    if (url.pathname === "/api/processor-session") {
      const { invId, planName, amount, payerName, payerEmail, method, ref } = payload;
      const numericAmount = Number(amount);
      const allowedAmounts = [510, 650];
      if (!allowedAmounts.includes(numericAmount)) {
        return new Response(JSON.stringify({ error: "Invalid subscription tier amount" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const tierUrl =
        numericAmount === 650
          ? (env.PROCESSOR_CHECKOUT_URL_650 || env.PROCESSOR_CHECKOUT_URL || "")
          : (env.PROCESSOR_CHECKOUT_URL_510 || env.PROCESSOR_CHECKOUT_URL || "");

      return new Response(JSON.stringify({
        ok: true,
        invId: invId || ("INV-" + Date.now().toString().slice(-6)),
        planName: planName || "",
        amount: numericAmount,
        payerName: payerName || "",
        payerEmail: payerEmail || "",
        method: method || "transfer",
        ref: ref || "",
        checkoutUrl: tierUrl || null,
        settlement: {
          beneficiary: "AzureCare Cloud Settlement",
          bank: "Lead Bank",
          account: "217267941108",
          routing: "101019644"
        }
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

);
      }

      const tierUrl =
        numericAmount === 650
          ? (env.PROCESSOR_CHECKOUT_URL_650 || env.PROCESSOR_CHECKOUT_URL || "")
          : (env.PROCESSOR_CHECKOUT_URL_510 || env.PROCESSOR_CHECKOUT_URL || "");

      return new Response(JSON.stringify({
        ok: true,
        invId: invId || ("INV-" + Date.now().toString().slice(-6)),
        planName: planName || "",
        amount: numericAmount,
        payerName: payerName || "",
        payerEmail: payerEmail || "",
        method: method || "transfer",
        ref: ref || "",
        checkoutUrl: tierUrl || null,
        settlement: {
          beneficiary: "AzureCare Cloud Settlement",
          bank: "Lead Bank",
          account: "217267941108",
          routing: "101019644"
        }
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

);
      }

      return new Response(JSON.stringify({
        ok: true,
        invId: invId || ("INV-" + Date.now().toString().slice(-6)),
        planName: planName || "",
        amount: Number(amount),
        payerName: payerName || "",
        payerEmail: payerEmail || "",
        method: method || "transfer",
        ref: ref || "",
        checkoutUrl: env.PROCESSOR_CHECKOUT_URL || null,
        settlement: {
          beneficiary: "AzureCare Cloud Settlement",
          bank: "Lead Bank",
          account: "217267941108",
          routing: "101019644"
        }
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    if (url.pathname === "/api/notify-owner") {
      const { invId, planName, amount, payerName, payerEmail, adminEmail, method, ref } = payload;
      const toAddress = adminEmail || env.DEFAULT_OWNER_EMAIL;

      if (!toAddress || !invId || !amount) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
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
          from: env.FROM_EMAIL,
          to: [toAddress],
          subject: `Verify Payment ${invId} — $${Number(amount).toFixed(2)} USD`,
          html: `
            <h3>Payment Verification Required</h3>
            <p><strong>Invoice ID:</strong> ${invId}</p>
            <p><strong>Plan:</strong> ${planName}</p>
            <p><strong>Amount:</strong> $${Number(amount).toFixed(2)} USD</p>
            <p><strong>Payer:</strong> ${payerName} (${payerEmail})</p>
            <p><strong>Method / Reference:</strong> ${String(method).toUpperCase()} — ${ref}</p>
            <p><strong>Receiving Account:</strong> Server Subscription portal(Harvey Udoudom) — Lead Bank (217267941108)</p>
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

      const { invId, date, planName, amount, payerName, payerEmail, method, ref } = payload;
      if (!payerEmail || !invId || !amount) {
        return new Response(JSON.stringify({ error: "Missing invoice fields" }), {
          status: 400,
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
          from: env.FROM_EMAIL,
          to: [payerEmail],
          subject: `Invoice ${invId} — Payment Confirmed (${planName})`,
          html: `
            <h2>PAYMENT INVOICE — CONFIRMED</h2>
            <p><strong>Invoice #:</strong> ${invId} | <strong>Date:</strong> ${date}</p>
            <p><strong>Billed To:</strong> ${payerName} (${payerEmail})</p>
            <p><strong>Receiving Account:</strong> Server Subscription portal(Harvey Udoudom) — Lead Bank (217267941108)</p>
            <table border="1" cellpadding="10" cellspacing="0" width="100%" style="border-collapse:collapse;margin-top:12px;">
              <tr><th align="left">Plan</th><th align="left">Method / Ref</th><th align="right">Amount</th></tr>
              <tr>
                <td>${planName}</td>
                <td>${String(method).toUpperCase()} — ${ref}</td>
                <td align="right">$${Number(amount).toFixed(2)} USD</td>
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
