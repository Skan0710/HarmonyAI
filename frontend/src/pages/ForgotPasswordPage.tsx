import React, { useEffect, useState } from 'react';
import { AudioLines, KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/ui/Button';
import { AnimatedLink } from '../components/ui/AnimatedLink';
import { Seo } from '../components/Seo';
import { PublicFooter } from '../components/PublicFooter';

const RESEND_COOLDOWN_SECONDS = 30;

export const ForgotPasswordPage: React.FC = () => {
  const { forgotPassword, resetPassword, isLoading, error, clearError } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    clearError();
  }, [clearError]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setInfoMessage(null);
    const ok = await forgotPassword(email.trim());
    if (ok) {
      setStep('reset');
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMessage('If an account exists for that email, a 6-digit reset code has been sent.');
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || isLoading || !email.trim()) return;
    setInfoMessage(null);
    const ok = await forgotPassword(email.trim());
    if (ok) {
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMessage('A fresh 6-digit reset code has been sent.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6 || newPassword.length < 8) return;
    const ok = await resetPassword(email.trim(), cleaned, newPassword);
    if (ok) {
      navigate('/login?reset=success', { replace: true });
    }
  };

  return (
    <main className="min-h-screen bg-surface-0 flex flex-col items-center justify-center p-4">
      <Seo
        title="Reset Password"
        description="Reset your HarmonyAI password using a 6-digit email verification code."
        path="/forgot-password"
      />
      <div className="text-center mb-7">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-accent-wash text-accent mb-4">
          <AudioLines size={22} strokeWidth={1.75} />
        </div>
        <h1 className="font-display italic text-3xl text-text-primary tracking-tight">
          Harmony<span className="text-accent not-italic">AI</span>
        </h1>
        <p className="text-xs text-text-tertiary mt-2">Recover access to your account</p>
      </div>

      <div className="w-full max-w-md bg-surface-1 border border-border-subtle rounded-[var(--radius-lg)] p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-accent-wash text-accent">
            <KeyRound size={20} strokeWidth={1.75} />
          </div>
          <h2 className="text-xl font-semibold text-text-primary font-body">
            {step === 'request' ? 'Forgot password?' : 'Enter reset code'}
          </h2>
          <p className="text-xs text-text-tertiary">
            {step === 'request'
              ? 'Enter your verified email and we will send you a 6-digit reset code.'
              : `Enter the 6-digit code sent to ${email} and choose a new password.`}
          </p>
          {step === 'reset' && (
            <p className="text-2xs text-text-tertiary">
              Don&apos;t see it? Check your Spam or Promotions folder.
            </p>
          )}
        </div>

        {error && (
          <div role="alert" className="p-3 bg-danger-wash rounded-[var(--radius-sm)] text-danger text-xs">{error}</div>
        )}

        {infoMessage && (
          <div className="p-3 bg-accent-wash rounded-[var(--radius-sm)] text-accent text-xs">{infoMessage}</div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <div>
              <label htmlFor="forgot-password-field-1" className="block text-xs font-medium text-text-secondary mb-1.5">Email Address</label>
              <input id="forgot-password-field-1"
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full px-3.5 py-2.5 bg-surface-2 border border-text-tertiary rounded-[var(--radius-sm)] text-text-primary text-sm focus:outline-none focus:border-border-strong placeholder-text-tertiary transition-colors"
              />
            </div>

            <Button type="submit" disabled={isLoading} className="w-full">
              {isLoading ? 'Sending code…' : 'Send Reset Code'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label htmlFor="forgot-password-field-2" className="block text-xs font-medium text-text-secondary mb-1.5">6-Digit Code</label>
              <input id="forgot-password-field-2"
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

            <div>
              <label htmlFor="forgot-password-field-3" className="block text-xs font-medium text-text-secondary mb-1.5">New Password</label>
              <input id="forgot-password-field-3"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="•••••••• (min 8 characters)"
                autoComplete="new-password"
                className="w-full px-3.5 py-2.5 bg-surface-2 border border-text-tertiary rounded-[var(--radius-sm)] text-text-primary text-sm focus:outline-none focus:border-border-strong placeholder-text-tertiary transition-colors"
              />
            </div>

            <Button type="submit" disabled={isLoading || code.length !== 6 || newPassword.length < 8} className="w-full">
              {isLoading ? 'Resetting…' : 'Reset Password'}
            </Button>

            <div className="flex items-center justify-between text-xs text-text-tertiary pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setCode('');
                  setInfoMessage(null);
                  clearError();
                }}
                className="hover:text-text-primary transition-colors"
              >
                Change email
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
          </form>
        )}

        <div className="text-center text-xs text-text-tertiary">
          Remembered your password?{' '}
          <AnimatedLink to="/login" showArrow={false} className="text-accent hover:text-accent-strong font-medium">
            Sign in
          </AnimatedLink>
        </div>
      </div>

      <PublicFooter />
    </main>
  );
};
