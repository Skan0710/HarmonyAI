import React, { useEffect, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { Button } from './ui/Button';

interface EmailVerificationFormProps {
  email: string;
  isLoading: boolean;
  error: string | null;
  onVerify: (code: string) => Promise<void>;
  onResend: () => Promise<boolean>;
  onBack: () => void;
}

const RESEND_COOLDOWN_SECONDS = 30;

export const EmailVerificationForm: React.FC<EmailVerificationFormProps> = ({
  email,
  isLoading,
  error,
  onVerify,
  onResend,
  onBack,
}) => {
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) return;
    await onVerify(cleaned);
  };

  const handleResend = async () => {
    if (cooldown > 0 || isLoading) return;
    setResendMessage(null);
    const ok = await onResend();
    if (ok) {
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setResendMessage('A fresh 6-digit code has been sent.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-accent-wash text-accent">
          <MailCheck size={20} strokeWidth={1.75} />
        </div>
        <h2 className="text-xl font-semibold text-text-primary font-body">Verify your email</h2>
        <p className="text-xs text-text-tertiary">
          We sent a 6-digit verification code to <span className="text-text-primary font-medium">{email}</span>
        </p>
        <p className="text-2xs text-text-tertiary">
          Don&apos;t see it? Check your Spam or Promotions folder.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-danger-wash rounded-[var(--radius-sm)] text-danger text-xs">{error}</div>
      )}

      {resendMessage && (
        <div className="p-3 bg-accent-wash rounded-[var(--radius-sm)] text-accent text-xs">{resendMessage}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email-verification-field-1" className="block text-xs font-medium text-text-secondary mb-1.5">Verification Code</label>
          <input id="email-verification-field-1"
            type="text"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="123456"
            className="w-full px-3.5 py-2.5 bg-surface-2 border border-text-tertiary rounded-[var(--radius-sm)] text-text-primary text-center text-lg tracking-[0.4em] font-mono focus:outline-none focus:border-border-strong placeholder-text-tertiary transition-colors"
          />
        </div>

        <Button type="submit" disabled={isLoading || code.length !== 6} className="w-full">
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-text-on-accent/30 border-t-text-on-accent rounded-full animate-spin" />
              <span>Verifying…</span>
            </>
          ) : (
            <span>Verify &amp; Continue</span>
          )}
        </Button>
      </form>

      <div className="flex items-center justify-between text-xs text-text-tertiary pt-1">
        <button
          type="button"
          onClick={onBack}
          className="hover:text-text-primary transition-colors"
        >
          Use a different email
        </button>
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || isLoading}
          className="text-accent hover:text-accent-strong disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
      </div>
    </div>
  );
};
