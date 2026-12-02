-- Adds email verification state and 6-digit OTP storage to users.
-- Existing accounts are backfilled to email_verified = true so current users
-- and previously linked OAuth accounts are not locked out.

alter table users
  add column if not exists email_verified boolean not null default false,
  add column if not exists verification_code_hash text,
  add column if not exists verification_expires_at timestamptz;

update users
set email_verified = true
where email_verified = false
  and verification_code_hash is null;
