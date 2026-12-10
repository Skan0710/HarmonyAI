import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { supabase } from '../config/supabase.js';
import { generateToken } from '../utils/jwt.js';
import { sendPasswordResetEmail, sendVerificationEmail } from './emailService.js';

export interface RegisterInput {
  name: string;
  email: string;
  password?: string;
  profilePicture?: string;
}

export interface RegisterPendingResult {
  requiresVerification: true;
  email: string;
}

export interface LoginInput {
  email: string;
  password?: string;
}

export interface OAuthLoginInput {
  provider: 'google' | 'discord';
  providerId: string;
  email: string | null;
  emailVerified?: boolean;
  name: string;
  profilePicture?: string;
}

const VERIFICATION_CODE_TTL_MINUTES = 15;
const MAX_OTP_ATTEMPTS = 5;

function generateVerificationCode(): { code: string; codeHash: string; expiresAt: string } {
  const code = crypto.randomInt(100000, 1000000).toString();
  const codeHash = hashVerificationCode(code);
  const expiresAt = new Date(Date.now() + VERIFICATION_CODE_TTL_MINUTES * 60 * 1000).toISOString();
  return { code, codeHash, expiresAt };
}

function hashVerificationCode(code: string): string {
  return crypto.createHash('sha256').update(code.trim()).digest('hex');
}

export interface AuthResult {
  user: {
    id: string;
    name: string;
    email: string;
    profilePicture?: string;
    createdAt: Date;
  };
  token: string;
}

interface FailedAttemptRecord {
  count: number;
  windowStart: number;
  lockedUntil?: number;
}

const FAILED_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const FAILED_ATTEMPT_LIMIT = 10;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

// Per-account failed-login tracking, independent of IP — an attacker
// distributing attempts across many IPs against one email is not slowed by
// the IP-based route limiter alone. In-memory is sufficient here since this
// process is the sole auth authority (no distributed session store).
const failedAttemptsByEmail = new Map<string, FailedAttemptRecord>();

// Every entry here is otherwise permanent for the process's lifetime (a
// record is only ever deleted on a successful login), so a steady stream of
// failed/nonexistent-email login attempts grows this map without bound.
// Periodically evict anything whose tracking window and lockout have both
// expired, since it no longer affects the rate-limit decision anyway.
setInterval(() => {
  const now = Date.now();
  for (const [email, record] of failedAttemptsByEmail) {
    const windowExpired = now - record.windowStart > FAILED_ATTEMPT_WINDOW_MS;
    const lockExpired = !record.lockedUntil || record.lockedUntil <= now;
    if (windowExpired && lockExpired) {
      failedAttemptsByEmail.delete(email);
    }
  }
}, FAILED_ATTEMPT_WINDOW_MS).unref();

export class AuthService {
  static async register(input: RegisterInput): Promise<RegisterPendingResult> {
    const { name, email, password, profilePicture } = input;
    const normalizedEmail = email.toLowerCase().trim();

    // Check if user already exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('id, email_verified')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingUser?.email_verified) {
      const error = new Error('User with this email already exists');
      (error as Error & { statusCode?: number }).statusCode = 400;
      throw error;
    }

    const passwordHash = password ? await bcrypt.hash(password, 10) : null;
    const { code, codeHash, expiresAt } = generateVerificationCode();

    if (existingUser && !existingUser.email_verified) {
      // Allow restarting registration for an unverified account so the user
      // isn't locked out if they closed the tab before verifying.
      const { error: updateError } = await supabase
        .from('users')
        .update({
          name,
          password_hash: passwordHash,
          profile_picture: profilePicture || '',
          verification_code_hash: codeHash,
          verification_expires_at: expiresAt,
          verification_attempts: 0,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingUser.id);

      if (updateError) {
        throw new Error(`Registration failed: ${updateError.message}`);
      }
    } else {
      const { error: insertError } = await supabase.from('users').insert({
        name,
        email: normalizedEmail,
        password_hash: passwordHash,
        profile_picture: profilePicture || '',
        email_verified: false,
        verification_code_hash: codeHash,
        verification_expires_at: expiresAt,
        verification_attempts: 0,
      });

      if (insertError) {
        throw new Error(`Registration failed: ${insertError.message}`);
      }
    }

    await sendVerificationEmail({
      toEmail: normalizedEmail,
      toName: name,
      code,
      expiresInMinutes: VERIFICATION_CODE_TTL_MINUTES,
    });

    return {
      requiresVerification: true,
      email: normalizedEmail,
    };
  }

  static async verifyEmail(email: string, code: string): Promise<AuthResult> {
    const normalizedEmail = email.toLowerCase().trim();

    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (error || !user) {
      const err = new Error('No account found for this email address.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    if (user.email_verified) {
      const err = new Error('This email is already verified. Please sign in.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    if (!user.verification_code_hash || !user.verification_expires_at) {
      const err = new Error('No active verification code. Please request a new one.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    if (new Date(user.verification_expires_at).getTime() <= Date.now()) {
      const err = new Error('Verification code has expired. Please request a new one.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    const incomingHash = hashVerificationCode(code);
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(incomingHash, 'hex'),
      Buffer.from(user.verification_code_hash, 'hex')
    );

    if (!isMatch) {
      const nextAttempts = (user.verification_attempts ?? 0) + 1;
      const lockedOut = nextAttempts >= MAX_OTP_ATTEMPTS;

      await supabase
        .from('users')
        .update(
          lockedOut
            ? {
                verification_code_hash: null,
                verification_expires_at: null,
                verification_attempts: 0,
                updated_at: new Date().toISOString(),
              }
            : {
                verification_attempts: nextAttempts,
                updated_at: new Date().toISOString(),
              }
        )
        .eq('id', user.id);

      const err = new Error(
        lockedOut
          ? 'Too many invalid verification attempts. Please request a new code.'
          : `Invalid verification code. ${MAX_OTP_ATTEMPTS - nextAttempts} attempt(s) remaining.`
      );
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    const { data: verifiedUser, error: updateError } = await supabase
      .from('users')
      .update({
        email_verified: true,
        verification_code_hash: null,
        verification_expires_at: null,
        verification_attempts: 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id)
      .select()
      .single();

    if (updateError || !verifiedUser) {
      throw new Error(`Verification failed: ${updateError?.message}`);
    }

    return this.toAuthResult(verifiedUser);
  }

  static async resendVerification(email: string): Promise<void> {
    const normalizedEmail = email.toLowerCase().trim();

    const { data: user, error } = await supabase
      .from('users')
      .select('id, name, email, email_verified')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (error || !user) {
      const err = new Error('No account found for this email address.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    if (user.email_verified) {
      const err = new Error('This email is already verified. Please sign in.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    const { code, codeHash, expiresAt } = generateVerificationCode();

    const { error: updateError } = await supabase
      .from('users')
      .update({
        verification_code_hash: codeHash,
        verification_expires_at: expiresAt,
        verification_attempts: 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (updateError) {
      throw new Error(`Failed to regenerate verification code: ${updateError.message}`);
    }

    await sendVerificationEmail({
      toEmail: user.email,
      toName: user.name,
      code,
      expiresInMinutes: VERIFICATION_CODE_TTL_MINUTES,
    });
  }

  static async requestPasswordReset(email: string): Promise<void> {
    const normalizedEmail = email.toLowerCase().trim();

    const { data: user, error } = await supabase
      .from('users')
      .select('id, name, email, email_verified')
      .eq('email', normalizedEmail)
      .maybeSingle();

    // Return silently if account doesn't exist or isn't verified so callers
    // cannot enumerate registered email addresses.
    if (error || !user || !user.email_verified) {
      return;
    }

    const { code, codeHash, expiresAt } = generateVerificationCode();

    const { error: updateError } = await supabase
      .from('users')
      .update({
        password_reset_code_hash: codeHash,
        password_reset_expires_at: expiresAt,
        password_reset_attempts: 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (updateError) {
      throw new Error(`Failed to create password reset code: ${updateError.message}`);
    }

    await sendPasswordResetEmail({
      toEmail: user.email,
      toName: user.name,
      code,
      expiresInMinutes: VERIFICATION_CODE_TTL_MINUTES,
    });
  }

  static async resetPassword(email: string, code: string, newPassword: string): Promise<void> {
    const normalizedEmail = email.toLowerCase().trim();

    const { data: user, error } = await supabase
      .from('users')
      .select('id, email_verified, password_reset_code_hash, password_reset_expires_at, password_reset_attempts')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (error || !user || !user.email_verified || !user.password_reset_code_hash || !user.password_reset_expires_at) {
      const err = new Error('Invalid or expired password reset code.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    if (new Date(user.password_reset_expires_at).getTime() <= Date.now()) {
      const err = new Error('Password reset code has expired. Please request a new one.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    const incomingHash = hashVerificationCode(code);
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(incomingHash, 'hex'),
      Buffer.from(user.password_reset_code_hash, 'hex')
    );

    if (!isMatch) {
      const nextAttempts = (user.password_reset_attempts ?? 0) + 1;
      const lockedOut = nextAttempts >= MAX_OTP_ATTEMPTS;

      await supabase
        .from('users')
        .update(
          lockedOut
            ? {
                password_reset_code_hash: null,
                password_reset_expires_at: null,
                password_reset_attempts: 0,
                updated_at: new Date().toISOString(),
              }
            : {
                password_reset_attempts: nextAttempts,
                updated_at: new Date().toISOString(),
              }
        )
        .eq('id', user.id);

      const err = new Error(
        lockedOut
          ? 'Too many invalid reset attempts. Please request a new code.'
          : `Invalid reset code. ${MAX_OTP_ATTEMPTS - nextAttempts} attempt(s) remaining.`
      );
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    const { error: updateError } = await supabase
      .from('users')
      .update({
        password_hash: passwordHash,
        password_reset_code_hash: null,
        password_reset_expires_at: null,
        password_reset_attempts: 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (updateError) {
      throw new Error(`Password reset failed: ${updateError.message}`);
    }

    failedAttemptsByEmail.delete(normalizedEmail);
  }

  static async changePassword(
    userId: string,
    currentPassword: string | undefined,
    newPassword: string
  ): Promise<void> {
    const { data: user, error } = await supabase
      .from('users')
      .select('id, password_hash')
      .eq('id', userId)
      .maybeSingle();

    if (error || !user) {
      const err = new Error('User account not found.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    if (user.password_hash) {
      const isMatch = currentPassword
        ? await bcrypt.compare(currentPassword, user.password_hash)
        : false;
      if (!isMatch) {
        const err = new Error('Current password is incorrect.');
        (err as Error & { statusCode?: number }).statusCode = 401;
        throw err;
      }
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    const { error: updateError } = await supabase
      .from('users')
      .update({
        password_hash: newHash,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (updateError) {
      throw new Error(`Failed to update password: ${updateError.message}`);
    }
  }

  static async deleteAccount(userId: string, password?: string): Promise<void> {
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, password_hash')
      .eq('id', userId)
      .maybeSingle();

    if (error || !user) {
      const err = new Error('User account not found.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    if (user.password_hash) {
      const isMatch = password ? await bcrypt.compare(password, user.password_hash) : false;
      if (!isMatch) {
        const err = new Error('Password is incorrect.');
        (err as Error & { statusCode?: number }).statusCode = 401;
        throw err;
      }
    }

    const { error: deleteError } = await supabase.from('users').delete().eq('id', user.id);
    if (deleteError) {
      throw new Error(`Failed to delete account: ${deleteError.message}`);
    }

    if (user.email) {
      failedAttemptsByEmail.delete(user.email.toLowerCase());
    }
  }

  static async login(input: LoginInput): Promise<AuthResult> {
    const { email, password } = input;
    const normalizedEmail = email.toLowerCase().trim();

    const now = Date.now();
    const existingRecord = failedAttemptsByEmail.get(normalizedEmail);
    if (existingRecord?.lockedUntil && existingRecord.lockedUntil > now) {
      const authErr = new Error('Too many failed login attempts for this account. Please try again later.');
      (authErr as Error & { statusCode?: number }).statusCode = 429;
      throw authErr;
    }

    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (error || !user || !password) {
      this.registerFailedLoginAttempt(normalizedEmail, now);
      const authErr = new Error('Invalid email or password');
      (authErr as Error & { statusCode?: number }).statusCode = 401;
      throw authErr;
    }

    // Compare password
    const isMatch = user.password_hash ? await bcrypt.compare(password, user.password_hash) : false;
    if (!isMatch) {
      this.registerFailedLoginAttempt(normalizedEmail, now);
      const authErr = new Error('Invalid email or password');
      (authErr as Error & { statusCode?: number }).statusCode = 401;
      throw authErr;
    }

    failedAttemptsByEmail.delete(normalizedEmail);

    if (!user.email_verified) {
      const unverifiedErr = new Error('Please verify your email address before signing in.');
      (unverifiedErr as Error & { statusCode?: number; errorCode?: string }).statusCode = 403;
      (unverifiedErr as Error & { statusCode?: number; errorCode?: string }).errorCode = 'EMAIL_NOT_VERIFIED';
      throw unverifiedErr;
    }

    const token = generateToken(user.id);

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        profilePicture: user.profile_picture || undefined,
        createdAt: user.created_at ? new Date(user.created_at) : new Date(),
      },
      token,
    };
  }

  /**
   * Finds or creates a user for a "Sign in with Google/Discord" login.
   * Lookup order: existing account already linked to this exact provider ID,
   * then an existing local-password (or other-provider) account with the
   * same verified email (linking it rather than creating a duplicate),
   * then a brand-new OAuth-only account (no password_hash).
   */
  static async loginOrRegisterWithOAuth(input: OAuthLoginInput): Promise<AuthResult> {
    const { provider, providerId, email, emailVerified = false, name, profilePicture } = input;
    const providerColumn = provider === 'google' ? 'google_id' : 'discord_id';
    const normalizedEmail = email ? email.toLowerCase().trim() : null;

    const { data: existingByProvider } = await supabase
      .from('users')
      .select('*')
      .eq(providerColumn, providerId)
      .maybeSingle();

    if (existingByProvider) {
      return this.toAuthResult(existingByProvider);
    }

    // Only auto-link by email when both the OAuth provider and the existing
    // local account have verified ownership of that email address.
    if (normalizedEmail && emailVerified) {
      const { data: existingByEmail } = await supabase
        .from('users')
        .select('*')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (existingByEmail && existingByEmail.email_verified) {
        const { data: linked, error: linkError } = await supabase
          .from('users')
          .update({ [providerColumn]: providerId, updated_at: new Date().toISOString() } as any)
          .eq('id', existingByEmail.id)
          .select()
          .single();

        if (linkError || !linked) {
          throw new Error(`Failed to link ${provider} account: ${linkError?.message}`);
        }
        return this.toAuthResult(linked);
      }

      // If an unverified local placeholder exists with this email, replace it
      // with the verified OAuth user rather than creating a duplicate row.
      if (existingByEmail && !existingByEmail.email_verified) {
        const { data: claimed, error: claimError } = await supabase
          .from('users')
          .update({
            name,
            password_hash: null,
            profile_picture: profilePicture || existingByEmail.profile_picture || '',
            email_verified: true,
            verification_code_hash: null,
            verification_expires_at: null,
            [providerColumn]: providerId,
            updated_at: new Date().toISOString(),
          } as any)
          .eq('id', existingByEmail.id)
          .select()
          .single();

        if (claimError || !claimed) {
          throw new Error(`Failed to link ${provider} account: ${claimError?.message}`);
        }
        return this.toAuthResult(claimed);
      }
    }

    const safeEmail =
      normalizedEmail && emailVerified
        ? normalizedEmail
        : `${provider}-${providerId}@no-email.harmonyai.local`;

    const { data: created, error: insertError } = await supabase
      .from('users')
      .insert({
        name,
        email: safeEmail,
        password_hash: null,
        profile_picture: profilePicture || '',
        email_verified: Boolean(normalizedEmail && emailVerified),
        [providerColumn]: providerId,
      } as any)
      .select()
      .single();

    if (insertError || !created) {
      throw new Error(`${provider} sign-in failed: ${insertError?.message}`);
    }

    return this.toAuthResult(created);
  }

  private static toAuthResult(user: any): AuthResult {
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        profilePicture: user.profile_picture || undefined,
        createdAt: user.created_at ? new Date(user.created_at) : new Date(),
      },
      token: generateToken(user.id),
    };
  }

  private static registerFailedLoginAttempt(normalizedEmail: string, now: number): void {
    const record = failedAttemptsByEmail.get(normalizedEmail);

    if (!record || now - record.windowStart > FAILED_ATTEMPT_WINDOW_MS) {
      failedAttemptsByEmail.set(normalizedEmail, { count: 1, windowStart: now });
      return;
    }

    record.count += 1;
    if (record.count >= FAILED_ATTEMPT_LIMIT) {
      record.lockedUntil = now + LOCKOUT_DURATION_MS;
    }
  }
}
