// Vercel Serverless Function: Contact / Feedback Submission

const OWNER_EMAIL = "mv.akash08@gmail.com";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Credentials", true);
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS,POST");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed. Use POST." });
  }

  try {
    const { name, email, category, message } = req.body || {};
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim();
    const cleanCategory = String(category || "Feedback").trim();
    const cleanMessage = String(message || "").trim();

    if (!cleanName || !cleanEmail || !cleanMessage) {
      return res.status(400).json({ success: false, error: "Please fill in your name, email, and message." });
    }

    const subject = `[Planli ${cleanCategory}] Message from ${cleanName}`;
    const text = `Name: ${cleanName}\nEmail: ${cleanEmail}\nCategory: ${cleanCategory}\n\nMessage:\n${cleanMessage}`;
    const html = `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#1f2328;">
        <h2 style="margin:0 0 12px;">New Planli Contact Message</h2>
        <p><strong>Name:</strong> ${escapeHtml(cleanName)}</p>
        <p><strong>Email:</strong> ${escapeHtml(cleanEmail)}</p>
        <p><strong>Category:</strong> ${escapeHtml(cleanCategory)}</p>
        <hr style="border:0;border-top:1px solid #e1e4e8;margin:16px 0;" />
        <p style="white-space:pre-wrap;">${escapeHtml(cleanMessage)}</p>
      </div>
    `;

    if (process.env.RESEND_API_KEY) {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: process.env.MAIL_FROM || "Planli Contact <onboarding@resend.dev>",
          to: [OWNER_EMAIL],
          reply_to: cleanEmail,
          subject,
          text,
          html
        })
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.message || "Failed to send message via Resend.");
      }
      return res.status(200).json({ success: true, configured: true, message: "Message sent to Akash MV!" });
    }

    if (process.env.BREVO_API_KEY) {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": process.env.BREVO_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          sender: { name: "Planli Contact", email: process.env.MAIL_FROM_EMAIL || OWNER_EMAIL },
          to: [{ email: OWNER_EMAIL, name: "Akash MV" }],
          replyTo: { email: cleanEmail, name: cleanName },
          subject,
          textContent: text,
          htmlContent: html
        })
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.message || "Failed to send message via Brevo.");
      }
      return res.status(200).json({ success: true, configured: true, message: "Message sent to Akash MV!" });
    }

    return res.status(200).json({
      success: false,
      configured: false,
      message: "Direct email relay is not configured on the server; opening your email client instead."
    });
  } catch (err) {
    console.error("Contact API error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to send message." });
  }
}
