// Vercel Serverless Function: Send Automated Welcome Email on First Sign-In
// Supports Brevo (BREVO_API_KEY), Resend (RESEND_API_KEY), EmailJS, or custom webhook (EMAIL_WEBHOOK_URL)

const DEFAULT_FROM_EMAIL = process.env.MAIL_FROM_EMAIL || process.env.PLANLI_EMAIL || "";
const APP_URL = (process.env.APP_URL || "https://planli-study.web.app").replace(/\/+$/, "");

function buildEmailContent({ name, email }) {
  const rawName = (name || email.split("@")[0] || "there").trim();
  const firstName = rawName.split(/\s+/)[0] || rawName;

  const subject = "Welcome to Planli — Your DSA study space is ready";

  const text = [
    `Hey ${firstName},`,
    "",
    "You'll stay consistent with DSA.",
    "Welcome to Planli. Here's how to get value in the next 2 minutes:",
    "",
    "1. Pick your study roadmap",
    `Choose Striver 180 or Striver A-Z, set your weekday study pace, and get a clean sprint schedule: ${APP_URL}`,
    "",
    "2. Keep your daily streak glowing",
    `Solve at least one quest a day to keep your flame lit, star hard problems into your Revision list, and track daily & overall progress: ${APP_URL}`,
    "",
    "3. Adjust anytime without losing progress",
    `Add pause days or adjust weekday minutes in 15-minute steps; completed tasks stay locked and your real finish date updates live: ${APP_URL}`,
    "",
    `Go to dashboard: ${APP_URL}`,
    "",
    "You're set. Open Planli whenever you want a clear view of what to solve next.",
    "",
    `© 2026 Planli · Website: ${APP_URL} · Contact: ${APP_URL}/contact · Privacy Policy: ${APP_URL}/privacy`
  ].join("\n");

  const featureRows = [
    {
      badge: "+",
      title: "Pick your study roadmap",
      desc: "Choose Striver 180 or Striver A-Z, set your daily study hours, and get a structured sprint plan automatically.",
      href: APP_URL,
      cta: "Open roadmap →"
    },
    {
      badge: "★",
      title: "Keep your daily streak glowing",
      desc: "Solve at least one problem a day to light your streak flame, star tricky problems to your Revision list, and watch your progress orbs fill.",
      href: APP_URL,
      cta: "Start today's focus →"
    },
    {
      badge: "↻",
      title: "Adjust anytime without losing progress",
      desc: "Add pause days or tweak weekday time in 15-minute steps—your completed work stays safe and your completion date updates live.",
      href: APP_URL,
      cta: "Manage schedule →"
    }
  ]
    .map(
      f => `
      <tr>
        <td style="padding:14px 0;border-bottom:1px solid #252834;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td width="38" valign="top" style="padding-top:2px;">
                <span style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:8px;background:#1d2536;border:1px solid #2e3b56;color:#7db8ff;font-weight:800;font-size:14px;">${f.badge}</span>
              </td>
              <td valign="top">
                <a href="${f.href}" style="color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;display:block;margin-bottom:4px;">${escapeHtml(f.title)}</a>
                <p style="margin:0 0 6px;font-size:13px;line-height:1.55;color:#aeb3c2;">${escapeHtml(f.desc)}</p>
                <a href="${f.href}" style="color:#7db8ff;font-size:12px;font-weight:600;text-decoration:none;">${escapeHtml(f.cta)}</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    )
    .join("");

  const html = `
<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#0d0e12;font-family:'Segoe UI',Arial,sans-serif;color:#eceef4;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0d0e12;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#14151b;border:1px solid #292a33;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:24px 28px 18px;border-bottom:1px solid #252730;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td>
                      <span style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;border-radius:9px;background:#3b7cff;color:#ffffff;font-weight:800;font-size:17px;vertical-align:middle;">P</span>
                      <span style="margin-left:10px;font-size:18px;font-weight:800;color:#ffffff;vertical-align:middle;">Planli</span>
                    </td>
                    <td align="right">
                      <span style="font-size:11px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:#7db8ff;">Welcome</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 28px 10px;">
                <p style="margin:0 0 8px;font-size:14px;color:#c4c6cf;">Hey ${escapeHtml(firstName)},</p>
                <h1 style="margin:0 0 10px;font-size:21px;line-height:1.3;color:#ffffff;">You'll stay consistent with DSA.</h1>
                <p style="margin:0 0 16px;font-size:13.5px;line-height:1.55;color:#aeb3c2;">
                  Welcome to Planli. Here's how to get value in the next 2 minutes:
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  ${featureRows}
                </table>
                <div style="padding:22px 0 16px;">
                  <a href="${APP_URL}" style="display:inline-block;background:#4388ff;color:#ffffff;text-decoration:none;font-weight:700;font-size:13.5px;padding:12px 22px;border-radius:9px;">
                    Go to dashboard →
                  </a>
                </div>
                <p style="margin:0 0 18px;font-size:12.5px;line-height:1.55;color:#8e94a6;">
                  You're set. Open Planli whenever you want a clear view of what to solve next.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px;border-top:1px solid #252730;font-size:11.5px;color:#787d8c;line-height:1.6;">
                © 2026 Planli · Consistent DSA roadmaps, sprints &amp; revision tracking<br />
                <a href="${APP_URL}" style="color:#7db8ff;text-decoration:none;">Website</a> ·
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

async function dispatchEmail({ to, toName, subject, text, html }) {
  const fromEmail = DEFAULT_FROM_EMAIL;
  const replyToEmail = process.env.MAIL_REPLY_TO || fromEmail;

  if (process.env.BREVO_API_KEY) {
    if (!fromEmail) {
      throw new Error("MAIL_FROM_EMAIL is required to send via Brevo.");
    }
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        sender: {
          name: process.env.MAIL_FROM_NAME || "Planli",
          email: fromEmail
        },
        to: [{ email: to, name: toName || to }],
        replyTo: replyToEmail ? { email: replyToEmail, name: "Planli" } : undefined,
        subject,
        htmlContent: html,
        textContent: text
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Brevo delivery failed");
    return { provider: "brevo", id: data.messageId || null };
  }

  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || (fromEmail ? `Planli <${fromEmail}>` : "Planli <onboarding@resend.dev>"),
        to: [to],
        reply_to: replyToEmail || undefined,
        subject,
        html,
        text
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Resend delivery failed");
    return { provider: "resend", id: data.id || null };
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
          reply_to: replyToEmail || undefined,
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
      body: JSON.stringify({ to, toName, subject, text, html, replyTo: replyToEmail || undefined })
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

    const content = buildEmailContent({ name, email: cleanEmail });
    const result = await dispatchEmail({
      to: cleanEmail,
      toName: name,
      ...content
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
