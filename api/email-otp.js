// Vercel Serverless Function: Stateless HMAC-signed 6-digit Email OTP for Sign-Up
import crypto from "crypto";

const DEFAULT_FROM_EMAIL = process.env.MAIL_FROM_EMAIL || process.env.PLANLI_EMAIL || "";
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes

function getSecret() {
  return (
    process.env.OTP_SIGNING_SECRET ||
    process.env.BREVO_API_KEY ||
    process.env.RESEND_API_KEY ||
    "planli-local-dev-otp-secret"
  );
}

function signOtpToken(email, otp, expiresAt) {
  const payload = `${email.toLowerCase()}|${otp}|${expiresAt}`;
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("hex");
  return `${expiresAt}.${sig}`;
}

export function verifyOtpToken(email, otp, token) {
  if (!email || !otp || !token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const expiresAt = Number(parts[0]);
  const providedSig = parts[1];
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false;

  const expectedToken = signOtpToken(email.trim().toLowerCase(), otp.trim(), expiresAt);
  const expectedSig = expectedToken.split(".")[1];
  if (providedSig.length !== expectedSig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(providedSig, "utf8"), Buffer.from(expectedSig, "utf8"));
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildOtpEmail({ name, otp }) {
  const firstName = (name || "there").trim().split(/\s+/)[0] || "there";
  const subject = `${otp} is your Planli verification code`;
  const text = [
    `Hey ${firstName},`,
    "",
    `Your Planli email verification code is: ${otp}`,
    "",
    "This code expires in 10 minutes. Enter it in Planli to finish creating your account.",
    "",
    "If you didn't request this code, you can safely ignore this email."
  ].join("\n");

  const html = `
<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#0d0e12;font-family:'Segoe UI',Arial,sans-serif;color:#eceef4;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0d0e12;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#14151b;border:1px solid #292a33;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:22px 26px;border-bottom:1px solid #252730;">
                <span style="display:inline-block;width:30px;height:30px;line-height:30px;text-align:center;border-radius:8px;background:#3b7cff;color:#fff;font-weight:800;font-size:16px;vertical-align:middle;">P</span>
                <span style="margin-left:10px;font-size:18px;font-weight:800;color:#fff;vertical-align:middle;">Planli</span>
              </td>
            </tr>
            <tr>
              <td style="padding:26px;">
                <p style="margin:0 0 8px;font-size:14px;color:#c4c6cf;">Hey ${escapeHtml(firstName)},</p>
                <h1 style="margin:0 0 10px;font-size:20px;color:#ffffff;">Verify your email address</h1>
                <p style="margin:0 0 20px;font-size:13.5px;line-height:1.55;color:#aeb3c2;">
                  Enter this 6-digit code in Planli to verify your email and create your study space:
                </p>
                <div style="background:#191d2b;border:1px solid #2e3b56;border-radius:12px;padding:16px;text-align:center;margin-bottom:20px;">
                  <span style="font-size:30px;font-weight:800;letter-spacing:8px;color:#7db8ff;font-family:monospace;">${escapeHtml(otp)}</span>
                </div>
                <p style="margin:0;font-size:12px;color:#8e94a6;line-height:1.5;">
                  This code expires in 10 minutes. If you didn&apos;t request this, you can safely ignore this email.
                </p>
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

async function dispatchOtpEmail({ to, toName, subject, text, html }) {
  if (process.env.BREVO_API_KEY) {
    if (!DEFAULT_FROM_EMAIL) {
      throw new Error("MAIL_FROM_EMAIL is required to send verification emails via Brevo.");
    }
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        sender: { name: process.env.MAIL_FROM_NAME || "Planli", email: DEFAULT_FROM_EMAIL },
        to: [{ email: to, name: toName || to }],
        subject,
        htmlContent: html,
        textContent: text
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Brevo OTP delivery failed.");
    return { provider: "brevo" };
  }

  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || (DEFAULT_FROM_EMAIL ? `Planli <${DEFAULT_FROM_EMAIL}>` : "Planli <onboarding@resend.dev>"),
        to: [to],
        subject,
        html,
        text
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Resend OTP delivery failed.");
    return { provider: "resend" };
  }

  return null;
}

export default async function handler(req, res) {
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
    const { action = "send", email, name, otp, token } = req.body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, error: "Please enter a valid email address." });
    }
    if (cleanEmail.endsWith("@planli.app")) {
      return res.status(400).json({ success: false, error: "Please use your real email address to verify your account." });
    }

    if (action === "verify") {
      const cleanOtp = String(otp || "").trim();
      if (!/^\d{6}$/.test(cleanOtp)) {
        return res.status(400).json({ success: false, error: "Please enter the 6-digit verification code." });
      }
      const valid = verifyOtpToken(cleanEmail, cleanOtp, token);
      if (!valid) {
        return res.status(400).json({ success: false, error: "Incorrect or expired verification code." });
      }
      return res.status(200).json({ success: true, verified: true });
    }

    // action === "send"
    const code = String(crypto.randomInt(100000, 1000000));
    const expiresAt = Date.now() + OTP_TTL_MS;
    const signedToken = signOtpToken(cleanEmail, code, expiresAt);
    const content = buildOtpEmail({ name, otp: code });
    const sent = await dispatchOtpEmail({
      to: cleanEmail,
      toName: name,
      ...content
    });

    if (!sent) {
      // Allow local dev testing via terminal log when not running on Vercel and no provider key is set
      if (!process.env.VERCEL) {
        console.log(`\n[Planli Local Dev OTP] Email: ${cleanEmail} -> Code: ${code}\n`);
        return res.status(200).json({
          success: true,
          devMode: true,
          token: signedToken,
          message: "Dev mode: check the local server terminal for your 6-digit verification code."
        });
      }
      return res.status(503).json({
        success: false,
        error: "Email verification service is not configured on the server."
      });
    }

    return res.status(200).json({
      success: true,
      provider: sent.provider,
      token: signedToken,
      message: "Verification code sent to your email."
    });
  } catch (err) {
    console.error("Email OTP error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to process email verification." });
  }
}
