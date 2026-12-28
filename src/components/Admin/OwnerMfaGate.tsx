import React, { useEffect, useState } from 'react';
import { KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { supabase } from '../../services/supabase';

type Step = 'loading' | 'email' | 'otp' | 'enroll' | 'verify' | 'denied';

interface EnrollmentState {
  factorId: string;
  qrCode: string;
  secret: string;
}

async function checkOwnerAccess(accessToken: string): Promise<{ ok: boolean; error?: string }> {
  const response = await fetch('/api/admin/access', {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  const result = (await response.json().catch(() => ({}))) as { authorized?: boolean; error?: string };
  return response.ok && result.authorized === true
    ? { ok: true }
    : { ok: false, error: result.error || 'Owner access was not granted.' };
}

/**
 * Owner sign-in gate. Access requires:
 *  1. an email one-time code (Supabase), then
 *  2. a TOTP code from an authenticator app (enrolled on first use).
 * The server re-checks the email allow-list and AAL2 on every admin request.
 */
export function OwnerMfaGate() {
  const [step, setStep] = useState<Step>('loading');
  const [email, setEmail] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [enrollment, setEnrollment] = useState<EnrollmentState | null>(null);
  const [verifiedFactorId, setVerifiedFactorId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const routeForSession = async () => {
    if (!supabase) throw new Error('Owner sign-in is not configured.');
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setStep('email');
      return;
    }

    const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aalError) throw aalError;

    if (aal.currentLevel === 'aal2') {
      const access = await checkOwnerAccess(token);
      if (access.ok) {
        setMessage('Owner access granted.');
        return;
      }
      setError(access.error || 'This account is not authorized.');
      setStep('denied');
      return;
    }

    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
    if (factorsError) throw factorsError;
    const verified = factors.totp.find((factor) => factor.status === 'verified');
    if (verified) {
      setVerifiedFactorId(verified.id);
      setStep('verify');
      return;
    }

    // Remove abandoned, never-verified enrollments before starting a new one.
    for (const factor of factors.totp.filter((item) => item.status === 'unverified')) {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
    const { data: created, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'AK MALA owner'
    });
    if (enrollError) throw enrollError;
    setEnrollment({ factorId: created.id, qrCode: created.totp.qr_code, secret: created.totp.secret });
    setStep('enroll');
  };

  useEffect(() => {
    if (!supabase) {
      setError('Owner sign-in is not configured.');
      setStep('denied');
      return;
    }
    let active = true;
    routeForSession().catch((routeError: unknown) => {
      if (!active) return;
      setError(routeError instanceof Error ? routeError.message : 'Owner sign-in could not start.');
      setStep('email');
    });
    return () => {
      active = false;
    };
    // routeForSession reads only the Supabase client, which is stable for the page lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const sendEmailCode = () => run(async () => {
    if (!supabase) throw new Error('Owner sign-in is not configured.');
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false }
    });
    if (otpError) throw otpError;
    setStep('otp');
  });

  const verifyEmailCode = () => run(async () => {
    if (!supabase) throw new Error('Owner sign-in is not configured.');
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: emailCode.trim(),
      type: 'email'
    });
    if (verifyError) throw verifyError;
    setEmailCode('');
    await routeForSession();
  });

  const submitTotp = (factorId: string, next: 'enrolled' | 'signed-in') => run(async () => {
    if (!supabase) throw new Error('Owner sign-in is not configured.');
    const { error: totpError } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: totpCode.trim()
    });
    if (totpError) throw totpError;
    setTotpCode('');
    const { error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) throw refreshError;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error('Owner session could not be refreshed. Please sign in again.');
    const access = await checkOwnerAccess(token);
    if (!access.ok) {
      setError(access.error || 'This account is not authorized.');
      setStep('denied');
      return;
    }
    setMessage(next === 'enrolled' ? 'Authenticator app linked. Owner access granted.' : 'Owner access granted.');
  });

  const signOut = () => run(async () => {
    await supabase?.auth.signOut();
    setEnrollment(null);
    setVerifiedFactorId(null);
    setMessage('');
    setStep('email');
  });

  const inputClass = 'w-full rounded-xl border border-white/20 bg-black/50 p-3 text-sm text-white focus:border-amber-400 focus:outline-none';
  const buttonClass = 'w-full rounded-xl bg-gradient-to-r from-fuchsia-600 to-amber-400 p-3 text-sm font-black text-white shadow-lg disabled:opacity-50 cursor-pointer';

  return (
    <div className="m-auto w-full max-w-sm space-y-4 p-6" data-testid="owner-mfa-gate">
      <KeyRound className="mx-auto h-10 w-10 text-amber-300" aria-hidden="true" />
      <div className="text-center space-y-1">
        <h4 className="font-cinzel text-base font-bold text-white">Owner Sign-in</h4>
        <p className="text-xs text-gray-300">Owner access needs your email code and a code from your authenticator app.</p>
      </div>

      {step === 'loading' && <p className="text-center text-xs text-gray-300">Checking owner sign-in…</p>}

      {step === 'email' && (
        <form onSubmit={(event) => { event.preventDefault(); void sendEmailCode(); }} className="space-y-3">
          <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Owner email" autoComplete="email" className={inputClass} />
          <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Sending…' : 'Send email code'}</button>
        </form>
      )}

      {step === 'otp' && (
        <form onSubmit={(event) => { event.preventDefault(); void verifyEmailCode(); }} className="space-y-3">
          <input inputMode="numeric" required value={emailCode} onChange={(event) => setEmailCode(event.target.value)} placeholder="Email code" autoComplete="one-time-code" className={inputClass} />
          <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Verifying…' : 'Verify email code'}</button>
        </form>
      )}

      {step === 'enroll' && enrollment && (
        <div className="space-y-3">
          <p className="text-xs text-gray-300">
            Scan this QR code with Google Authenticator, Authy or a similar app, then enter the 6-digit code it shows.
          </p>
          <img src={enrollment.qrCode} alt="Authenticator app setup QR code" className="mx-auto h-40 w-40 rounded-lg bg-white p-2" />
          <p className="break-all text-center font-mono text-[11px] text-amber-200">Manual key: {enrollment.secret}</p>
          <form onSubmit={(event) => { event.preventDefault(); void submitTotp(enrollment.factorId, 'enrolled'); }} className="space-y-3">
            <input inputMode="numeric" required value={totpCode} onChange={(event) => setTotpCode(event.target.value)} placeholder="6-digit app code" autoComplete="one-time-code" className={inputClass} />
            <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Confirming…' : 'Confirm and continue'}</button>
          </form>
        </div>
      )}

      {step === 'verify' && verifiedFactorId && (
        <form onSubmit={(event) => { event.preventDefault(); void submitTotp(verifiedFactorId, 'signed-in'); }} className="space-y-3">
          <p className="text-xs text-gray-300">Enter the 6-digit code from your authenticator app.</p>
          <input inputMode="numeric" required value={totpCode} onChange={(event) => setTotpCode(event.target.value)} placeholder="6-digit app code" autoComplete="one-time-code" className={inputClass} />
          <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Verifying…' : 'Unlock owner panel'}</button>
        </form>
      )}

      {step === 'denied' && <p className="text-center text-xs text-red-300">This account cannot open the owner panel.</p>}

      {message && <p role="status" className="flex items-center justify-center gap-2 text-center text-xs text-emerald-300"><ShieldCheck className="h-4 w-4" aria-hidden="true" />{message}</p>}
      {error && <p role="alert" className="text-center text-xs text-red-300">{error}</p>}

      {step !== 'loading' && step !== 'email' && (
        <button type="button" onClick={() => void signOut()} disabled={busy} className="mx-auto flex items-center gap-2 text-xs text-gray-300 underline disabled:opacity-50 cursor-pointer">
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Use a different account
        </button>
      )}
    </div>
  );
}
