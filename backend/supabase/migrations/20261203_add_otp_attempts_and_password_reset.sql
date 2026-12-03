-- Adds per-account OTP attempt counters and password-reset OTP columns to users.

alter table users
  add column if not exists verification_attempts integer not null default 0,
  add column if not exists password_reset_code_hash text,
  add column if not exists password_reset_expires_at timestamptz,
  add column if not exists password_reset_attempts integer not null default 0;
