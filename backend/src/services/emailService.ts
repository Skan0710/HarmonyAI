interface SendVerificationEmailInput {
  toEmail: string;
  toName: string;
  code: string;
  expiresInMinutes: number;
}

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

/**
 * Sends a 6-digit verification code using Brevo's HTTP API (no SMTP ports or
 * custom domain required). In non-production environments without BREVO_API_KEY,
 * logs the OTP to stdout so local development stays unblocked.
 */
export async function sendVerificationEmail(input: SendVerificationEmailInput): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || 'HarmonyAI';

  if (!apiKey || !senderEmail) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Email service is not configured (missing BREVO_API_KEY or BREVO_SENDER_EMAIL).');
    }
    console.log(
      `[EmailService][DEV] Verification code for ${input.toEmail}: ${input.code} (expires in ${input.expiresInMinutes} min)`
    );
    return;
  }

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #111827;">
      <h2 style="margin: 0 0 12px; font-size: 20px;">Verify your HarmonyAI email</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #4b5563;">
        Hi ${escapeHtml(input.toName)}, enter the code below to verify your email address and activate your account:
      </p>
      <div style="background: #f3f4f6; border-radius: 8px; padding: 16px; text-align: center; margin: 0 0 16px;">
        <span style="font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #111827;">${input.code}</span>
      </div>
      <p style="margin: 0; font-size: 12px; color: #6b7280;">
        This code expires in ${input.expiresInMinutes} minutes. If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  `.trim();

  const textContent = `Hi ${input.toName},\n\nYour HarmonyAI verification code is: ${input.code}\n\nThis code expires in ${input.expiresInMinutes} minutes.`;

  const response = await fetch(BREVO_API_URL, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: input.toEmail, name: input.toName }],
      subject: `${input.code} is your HarmonyAI verification code`,
      htmlContent,
      textContent,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    console.error(`[EmailService] Brevo API error (${response.status}):`, errorText);
    throw new Error('Failed to send verification email. Please try again later.');
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
