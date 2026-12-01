// Vercel Serverless Function: Send Automated Login & Consistency Email
// Supports Resend (RESEND_API_KEY), Brevo (BREVO_API_KEY), EmailJS, or custom webhook (EMAIL_WEBHOOK_URL)

const CONTACT_EMAIL = "mv.akash08@gmail.com";
const APP_URL = process.env.APP_URL || "https://planli-study.web.app";

function buildEmailContent({ name, email, provider }) {
  const safeName = (name || email.split("@")[0] || "there").trim();
  const loginTime = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short"
  });
  const methodLabel = provider ? ` via ${provider}` : "";

  const subject = "Welcome to Planli — Let's stay consistent! ⚡";

  const text = [
    `Hi ${safeName},`,
    "",
    `Welcome to Planli! You just created your study space${methodLabel} (${loginTime} IST).`,
    "",
    "Try to stay consistent with your daily sprint — even solving 1–2 problems a day builds unstoppable momentum and keeps your fire streak glowing.",
    "",
    "If you have any suggestions, feedback, or improvements in mind, feel free to reply to this email or contact me directly:",
    `Email: ${CONTACT_EMAIL}`,
    `Contact Page: ${APP_URL}/contact`,
    "",
    "Happy coding,",
    "Akash MV — Planli",
    APP_URL
  ].join("\n");

  const html = `
<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#0d0e12;font-family:'Segoe UI',Arial,sans-serif;color:#eceef4;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0d0e12;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background:#14151b;border:1px solid #292a33;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:26px 28px 18px;border-bottom:1px solid #252730;">
                <span style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;border-radius:9px;background:#3b7cff;color:#ffffff;font-weight:800;font-size:17px;vertical-align:middle;">P</span>
                <span style="margin-left:10px;font-size:18px;font-weight:800;color:#ffffff;vertical-align:middle;">Planli</span>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 28px;">
                <h1 style="margin:0 0 12px;font-size:21px;color:#ffffff;">Welcome to Planli, ${escapeHtml(safeName)}!</h1>
                <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#c4c6cf;">
                  Thanks for signing in for the first time${escapeHtml(methodLabel)} on <strong style="color:#eceef4;">${escapeHtml(loginTime)} IST</strong>. Your DSA study space is ready!
                </p>
                <div style="background:#191c26;border:1px solid #2d364d;border-left:3px solid #4388ff;border-radius:10px;padding:14px 16px;margin:18px 0;">
                  <p style="margin:0;font-size:13.5px;line-height:1.55;color:#dce5ff;">
                    <strong>Try to stay consistent:</strong> Solve at least one problem a day to keep your daily fire streak alive. Consistency compounds faster than cramming!
                  </p>
                </div>
                <p style="margin:0 0 20px;font-size:13.5px;line-height:1.6;color:#aeb2bf;">
                  Have any ideas for improvements, bug reports, or feature requests? Reply directly or reach me at
                  <a href="mailto:${CONTACT_EMAIL}" style="color:#7db8ff;text-decoration:none;">${CONTACT_EMAIL}</a>.
                </p>
                <a href="${APP_URL}" style="display:inline-block;background:#4388ff;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:11px 18px;border-radius:9px;">
                  Start Your First Sprint →
                </a>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px;border-top:1px solid #252730;font-size:11.5px;color:#787d8c;">
                Planli · Built by Akash MV ·
                <a href="${APP_URL}/contact" style="color:#7db8ff;text-decoration:none;">Contact</a> ·
                <a href="${APP_URL}/privacy" style="color:#7db8ff;text-decoration:none;">Privacy Policy</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  return { subject, text, html };
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function dispatchEmail({ to, toName, subject, text, html, replyTo }) {
  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || "Planli <onboarding@resend.dev>",
        to: [to],
        reply_to: replyTo || CONTACT_EMAIL,
        subject,
        html,
        text
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Resend delivery failed");
    return { provider: "resend", id: data.id || null };
  }

  if (process.env.BREVO_API_KEY) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        sender: {
          name: "Planli",
          email: process.env.MAIL_FROM_EMAIL || CONTACT_EMAIL
        },
        to: [{ email: to, name: toName || to }],
        replyTo: { email: replyTo || CONTACT_EMAIL, name: "Akash MV" },
        subject,
        htmlContent: html,
        textContent: text
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Brevo delivery failed");
    return { provider: "brevo", id: data.messageId || null };
  }

  if (process.env.EMAILJS_SERVICE_ID && process.env.EMAILJS_TEMPLATE_ID && process.env.EMAILJS_PUBLIC_KEY) {
    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: process.env.EMAILJS_SERVICE_ID,
        template_id: process.env.EMAILJS_TEMPLATE_ID,
        user_id: process.env.EMAILJS_PUBLIC_KEY,
        accessToken: process.env.EMAILJS_PRIVATE_KEY || undefined,
        template_params: {
          to_email: to,
          to_name: toName || to,
          reply_to: replyTo || CONTACT_EMAIL,
          subject,
          message: text
        }
      })
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => "EmailJS delivery failed");
      throw new Error(msg);
    }
    return { provider: "emailjs", id: null };
  }

  if (process.env.EMAIL_WEBHOOK_URL) {
    const res = await fetch(process.env.EMAIL_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, toName, subject, text, html, replyTo: replyTo || CONTACT_EMAIL })
    });
    if (!res.ok) throw new Error("Email webhook delivery failed");
    return { provider: "webhook", id: null };
  }

  return null;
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
    const { email, name, provider } = req.body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, error: "Valid recipient email is required." });
    }

    if (cleanEmail.endsWith("@planli.app")) {
      return res.status(200).json({
        success: false,
        skipped: true,
        message: "Skipped automated email for synthetic username/phone account."
      });
    }

    const content = buildEmailContent({ name, email: cleanEmail, provider });
    const result = await dispatchEmail({
      to: cleanEmail,
      toName: name,
      ...content,
      replyTo: CONTACT_EMAIL
    });

    if (!result) {
      return res.status(200).json({
        success: false,
        configured: false,
        message: "Email service not configured. Set RESEND_API_KEY, BREVO_API_KEY, or EMAILJS_* environment variables."
      });
    }

    return res.status(200).json({
      success: true,
      configured: true,
      provider: result.provider,
      message: "Login welcome email sent."
    });
  } catch (err) {
    console.error("Login email error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to send login email." });
  }
}
