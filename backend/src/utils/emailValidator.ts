import dns from 'dns';

const DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com',
  '10minutemail.net',
  'burnermail.io',
  'dispostable.com',
  'fakeinbox.com',
  'getnada.com',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'maildrop.cc',
  'mailinator.com',
  'mailnesia.com',
  'mintemail.com',
  'mohmal.com',
  'sharklasers.com',
  'temp-mail.io',
  'temp-mail.org',
  'tempmail.com',
  'tempmail.net',
  'throwawaymail.com',
  'trashmail.com',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
]);

const MX_TIMEOUT_MS = 3000;

/**
 * Checks whether an email domain is non-disposable and has valid DNS MX records.
 * Returns null if valid, or a user-facing error message if invalid.
 */
export async function validateEmailDeliverability(email: string): Promise<string | null> {
  const atIndex = email.lastIndexOf('@');
  if (atIndex === -1) {
    return 'A valid email address is required';
  }

  const domain = email.slice(atIndex + 1).toLowerCase().trim();
  if (!domain || !domain.includes('.')) {
    return 'A valid email domain is required';
  }

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return 'Disposable email addresses are not allowed. Please use a real email address.';
  }

  try {
    const mxRecords = await Promise.race([
      dns.promises.resolveMx(domain),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('DNS_TIMEOUT')), MX_TIMEOUT_MS)
      ),
    ]);

    if (!mxRecords || mxRecords.length === 0) {
      return 'This email domain cannot receive emails. Please check for typos.';
    }
  } catch (err: any) {
    const code = err?.code;
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'SERVFAIL') {
      return 'This email domain does not exist or cannot receive emails.';
    }
    // On transient DNS/network timeouts, allow registration to proceed to OTP delivery.
    if (err?.message !== 'DNS_TIMEOUT') {
      console.warn(`[EmailValidator] MX lookup warning for ${domain}:`, err?.message || err);
    }
  }

  return null;
}
