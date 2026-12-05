interface OtpEmailInput {
  toEmail: string;
  toName: string;
  code: string;
  expiresInMinutes: number;
}

interface BrevoPayload {
  toEmail: string;
  toName: string;
  subject: string;
  htmlContent: string;
  textContent: string;
  devLogLabel: string;
  code?: string;
  expiresInMinutes?: number;
}

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

/**
 * Sends a transactional email via Brevo's HTTP API (no SMTP ports or custom
 * domain required). In non-production environments without BREVO_API_KEY, logs
 * the OTP code to stdout so local development stays unblocked.
 */
async function sendBrevoEmail(payload: BrevoPayload): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || 'HarmonyAI';

  if (!apiKey || !senderEmail) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Email service is not configured (missing BREVO_API_KEY or BREVO_SENDER_EMAIL).');
    }
    console.log(
      payload.code
        ? `[EmailService][DEV] ${payload.devLogLabel} for ${payload.toEmail}: ${payload.code} (expires in ${payload.expiresInMinutes} min)`
        : `[EmailService][DEV] ${payload.devLogLabel} for ${payload.toEmail}`
    );
    return;
  }

  const response = await fetch(BREVO_API_URL, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: payload.toEmail, name: payload.toName }],
      subject: payload.subject,
      htmlContent: payload.htmlContent,
      textContent: payload.textContent,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    console.error(`[EmailService] Brevo API error (${response.status}):`, errorText);
    throw new Error('Failed to send email. Please try again later.');
  }
}

function buildOtpHtml(heading: string, intro: string, code: string, expiresInMinutes: number): string {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #111827;">
      <h2 style="margin: 0 0 12px; font-size: 20px;">${heading}</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #4b5563;">
        ${intro}
      </p>
      <div style="background: #f3f4f6; border-radius: 8px; padding: 16px; text-align: center; margin: 0 0 16px;">
        <span style="font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #111827;">${code}</span>
      </div>
      <p style="margin: 0; font-size: 12px; color: #6b7280;">
        This code expires in ${expiresInMinutes} minutes. If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  `.trim();
}

export async function sendVerificationEmail(input: OtpEmailInput): Promise<void> {
  const safeName = escapeHtml(input.toName);
  await sendBrevoEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: `${input.code} is your HarmonyAI verification code`,
    htmlContent: buildOtpHtml(
      'Verify your HarmonyAI email',
      `Hi ${safeName}, enter the code below to verify your email address and activate your account:`,
      input.code,
      input.expiresInMinutes
    ),
    textContent: `Hi ${input.toName},\n\nYour HarmonyAI verification code is: ${input.code}\n\nThis code expires in ${input.expiresInMinutes} minutes.`,
    devLogLabel: 'Verification code',
    code: input.code,
    expiresInMinutes: input.expiresInMinutes,
  });
}

export async function sendPasswordResetEmail(input: OtpEmailInput): Promise<void> {
  const safeName = escapeHtml(input.toName);
  await sendBrevoEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: `${input.code} is your HarmonyAI password reset code`,
    htmlContent: buildOtpHtml(
      'Reset your HarmonyAI password',
      `Hi ${safeName}, enter the code below to reset your HarmonyAI password:`,
      input.code,
      input.expiresInMinutes
    ),
    textContent: `Hi ${input.toName},\n\nYour HarmonyAI password reset code is: ${input.code}\n\nThis code expires in ${input.expiresInMinutes} minutes.`,
    devLogLabel: 'Password reset code',
    code: input.code,
    expiresInMinutes: input.expiresInMinutes,
  });
}

export async function sendReleaseDigestEmail(input: {
  toEmail: string;
  toName: string;
  releases: string[];
}): Promise<void> {
  const footer = 'You can turn this digest off on the Notifications page.';
  await sendBrevoEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: 'New releases from your favorite artists',
    htmlContent: `<p>Hi ${escapeHtml(input.toName)},</p><ul>${input.releases
      .map((r) => `<li>${escapeHtml(r)}</li>`)
      .join('')}</ul><p style="font-size:12px;color:#6b7280">${footer}</p>`,
    textContent: `Hi ${input.toName},\n\n${input.releases.join('\n')}\n\n${footer}`,
    devLogLabel: 'Release digest',
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
