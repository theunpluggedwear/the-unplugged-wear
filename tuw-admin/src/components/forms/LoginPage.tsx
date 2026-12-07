'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Mail, Eye, EyeOff, Check, CircleX, CircleCheck, ArrowRight } from 'lucide-react';
import { loginAction, forgotPasswordAction, resetPasswordAction } from '@/server/auth-actions';


const styles = new Proxy<Record<string, string>>({}, { get: (_t, p) => 'login-' + String(p) });

type AuthView = 'login' | 'reset-password' | 'recovery-sent' | 'set-password';
type StateMode = 'default' | 'filled' | 'error' | 'reset' | 'recovery' | 'new-password';

interface LoginPageProps {
  initialMode?: StateMode | undefined;
}

function LoginPageContent({ initialMode }: LoginPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const stateParam = searchParams.get('state') as StateMode | null;

  const [view, setView] = useState<AuthView>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [hasError, setHasError] = useState(false);
  
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  
  
  const applyState = (mode: StateMode) => {
    setNotice('');
    if (mode === 'default') {
      setView('login');
      setEmail('');
      setPassword('');
      setRememberMe(false);
      setHasError(false);
    } else if (mode === 'filled') {
      setView('login');
      setEmail('admin@example.com');
      setPassword('DemoPassword123!');
      setRememberMe(true);
      setHasError(false);
    } else if (mode === 'error') {
      setView('login');
      setEmail('admin@example.com');
      setPassword('DemoPassword123!');
      setRememberMe(false);
      setHasError(true);
    } else if (mode === 'reset') {
      setView('reset-password');
      setEmail('');
      setHasError(false);
    } else if (mode === 'recovery') {
      setView('recovery-sent');
      setHasError(false);
    } else if (mode === 'new-password') {
      setView('set-password');
      setHasError(false);
    }
  };

  
  useEffect(() => {
    if (stateParam) {
      applyState(stateParam);
    } else if (initialMode) {
      applyState(initialMode);
    }
  }, [stateParam, initialMode]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setNotice('');
    if (!password || !email) {
      setHasError(true);
      setErrorMessage('Enter your email and password.');
      return;
    }
    setPending(true);
    try {
      const next = searchParams.get('next') ?? undefined;
      const result = await loginAction({ email, password, remember: rememberMe, next });
      if (!result.ok) {
        
        setHasError(true);
        setErrorMessage(result.error.message);
        return;
      }
      setHasError(false);
      
      
      setPassword('');
      router.push(result.data.next);
    } catch {
      setHasError(true);
      setErrorMessage('Sign-in is unavailable. Please try again.');
    } finally {
      setPending(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setNotice('');
    setPending(true);
    try {
      const result = await forgotPasswordAction({ email });
      if (!result.ok) {
        setNotice(result.error.message);
        return;
      }
      setDevLink(result.data.devLink);
      applyState('recovery');
    } catch {
      setNotice('The reset link could not be requested. Please try again.');
    } finally {
      setPending(false);
    }
  };

  const handleSetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setNotice('');
    const token = searchParams.get('token');
    if (!token) return setNotice('Open the reset link from your email to set a new password.');
    if (newPassword !== confirmPassword) return setNotice('The two passwords do not match.');
    setPending(true);
    try {
      const result = await resetPasswordAction({ token, password: newPassword });
      if (!result.ok) return setNotice(result.error.message);
      setNewPassword('');
      setConfirmPassword('');
      applyState('default');
      setNotice('Your password was changed. Log in with the new password.');
    } catch {
      setNotice('The password could not be changed. Please try again.');
    } finally {
      setPending(false);
    }
  };

  const socialUnavailable = (provider: string) => () =>
    setNotice(`${provider} sign-in is not available. Log in with your email and password.`);

  const isEmailActive = email.length > 0;

  return (
    <main className="flex min-h-screen w-full max-w-full overflow-x-hidden bg-white max-lg:flex-col">
      {

}

      {

}
      <section className="relative flex min-h-screen w-[49.444%] flex-[0_0_49.444%] flex-col justify-end overflow-hidden bg-auth-hero max-lg:h-[420px] max-lg:min-h-[420px] max-lg:w-full max-lg:flex-none">
        <Image
          src="/images/login-hero.png"
          alt="The Unplugged Wear team at work"
          fill
          priority
          sizes="(max-width: 900px) 100vw, 50vw"
          className="absolute inset-0 h-full w-full object-cover object-top"
        />
        {}
        <div className={styles.heroOverlay} />

        {}
        <div className="relative z-2 flex flex-col gap-4 px-14 pb-17 text-white max-lg:px-6 max-lg:pb-8">
          <div className="text-auth-brand font-bold text-white tracking-auth-title">The Unplugged Wear</div>
          <h1 className="text-auth-headline font-bold leading-auth-headline text-white tracking-auth-hero whitespace-pre-line max-w-auth-hero-head max-lg:text-auth-headline-md">
            Command Your{'\n'}Business with{'\n'}Confidence.
          </h1>
          <p className="text-auth-lead font-medium text-white tracking-auth-wide max-w-auth-hero-sub max-lg:text-auth-hero-sub-md">
            Experience a new standard of efficiency through an intelligent, beautifully designed admin dashboard.
          </p>
        </div>
      </section>

      {

}
      <section className="relative flex min-h-screen w-[50.556%] flex-[0_0_50.556%] flex-col items-center justify-center overflow-y-auto bg-white bg-no-repeat py-[clamp(24px,4vh,48px)] px-6 max-lg:w-full max-lg:flex-none max-lg:px-5 max-lg:py-9 bg-[radial-gradient(circle_520px_at_78%_5%,rgba(229,245,211,0.6)_0%,rgba(255,255,255,0)_100%),radial-gradient(circle_420px_at_98%_8%,rgba(246,198,54,0.1)_0%,rgba(229,245,211,0.05)_50%,rgba(255,255,255,0)_100%)]">
        <div className="flex w-full max-w-auth-form flex-col items-center">
          {}
          <header className="flex flex-col items-center mb-auth-header-gap text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-auth-badge bg-auth-button shadow-auth-badge mb-4">
              <Image
                src="/logos/tuw-stag-white.png"
                alt="The Unplugged Wear"
                width={27}
                height={27}
                className="h-[27px] w-[27px] object-contain"
              />
            </div>

            {view === 'login' && (
              <>
                <h2 className="text-auth-title font-semibold text-auth-ink tracking-auth-title mb-2">Log in</h2>
                <p className="text-auth-lead font-normal text-auth-muted tracking-auth-wide">Welcome to The Unplugged Wear admin</p>
              </>
            )}

            {view === 'reset-password' && (
              <h2 className="text-auth-title font-semibold tracking-auth-title mb-2 text-auth-pure">
                Reset password
              </h2>
            )}

            {view === 'set-password' && (
              <h2 className="text-auth-title font-semibold tracking-auth-title mb-2 text-auth-pure">
                Set a new password
              </h2>
            )}

            {view === 'recovery-sent' && (
              <h2
                className="text-auth-recovery-head font-semibold tracking-auth-recovery-head text-auth-pure"
              >
                Reset password
              </h2>
            )}
          </header>

          {

}
          {view === 'login' && (
            <>
              {}
              <div className="grid w-full max-w-auth-form grid-cols-2 gap-6 mb-auth-social-gap">
                <button
                  type="button"
                  className="flex h-13 w-full items-center gap-2 rounded-auth-social border border-auth-line bg-white px-3.5 select-none transition-colors duration-200 hover:border-auth-line-hover hover:bg-auth-canvas"
                  onClick={socialUnavailable('Apple')}
                  id="apple-login-btn"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-auth-check-line bg-white">
                    <Image
                      src="/images/apple-logo.png"
                      alt="Apple"
                      width={18}
                      height={18}
                      className="h-4.5 w-4.5 object-contain"
                    />
                  </div>
                  <span className="text-auth-social font-medium tracking-auth-social text-auth-ink whitespace-nowrap">Use Apple</span>
                </button>

                <button
                  type="button"
                  className="flex h-13 w-full items-center gap-2 rounded-auth-social border border-auth-line bg-white px-3.5 select-none transition-colors duration-200 hover:border-auth-line-hover hover:bg-auth-canvas"
                  onClick={socialUnavailable('Google')}
                  id="google-login-btn"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-auth-check-line bg-white">
                    <Image
                      src="/images/google-logo.png"
                      alt="Google"
                      width={16}
                      height={16}
                      className="h-4 w-4 object-contain"
                    />
                  </div>
                  <span className="text-auth-social font-medium tracking-auth-social text-auth-ink whitespace-nowrap">Use Google</span>
                </button>
              </div>

              {notice && (
                <p role="status" className="w-full max-w-auth-form mb-4 text-auth-input tracking-auth-input text-auth-muted">{notice}</p>
              )}

              {}
              <div className="flex w-full max-w-auth-form items-center justify-between gap-4 mb-auth-social-gap">
                <div className="h-px flex-1 bg-auth-divider" />
                <span className="shrink-0 px-6 text-center text-auth-divider font-normal text-auth-muted">Or</span>
                <div className="h-px flex-1 bg-auth-divider" />
              </div>

              {}
              <form className="flex w-full max-w-auth-form flex-col" onSubmit={handleLoginSubmit} noValidate>
                {}
                <div className="flex w-full flex-col mb-auth-field-gap">
                  <label htmlFor="email-input" className="text-auth-social font-medium tracking-auth-social text-auth-ink mb-2 text-left">
                    Email
                  </label>
                  <div
                    className={`flex h-12 w-full items-center gap-2.5 rounded-xl border bg-white px-4 transition-colors duration-200 ${isEmailActive ? 'border-auth-teal' : 'border-auth-line'}`}
                  >
                    <input
                      id="email-input"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (hasError) setHasError(false);
                      }}
                      placeholder="Enter your email here"
                      className={`h-full w-full flex-1 border-none bg-transparent tracking-auth-input text-auth-ink placeholder:text-auth-faint placeholder:text-sm ${email ? 'text-auth-input-filled tracking-auth-input-filled' : 'text-auth-input'}`}
                      autoComplete="email"
                    />
                    <div className="flex items-center justify-center shrink-0 text-auth-faint">
                      <Mail size={20} strokeWidth={1.5} />
                    </div>
                  </div>
                </div>

                {}
                <div className="flex w-full flex-col mb-auth-field-gap">
                  <label htmlFor="password-input" className="text-auth-social font-medium tracking-auth-social text-auth-ink mb-2 text-left">
                    Password
                  </label>
                  <div
                    className={`flex h-12 w-full items-center gap-2.5 rounded-xl border px-4 transition-colors duration-200 ${hasError ? 'border-auth-error bg-auth-error-bg' : 'border-auth-line bg-white'}`}
                  >
                    <input
                      id="password-input"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (hasError) setHasError(false);
                      }}
                      placeholder="Input your password"
                      className={`h-full w-full flex-1 border-none bg-transparent tracking-auth-input text-auth-ink placeholder:text-auth-faint placeholder:text-sm ${password ? 'text-auth-input-filled tracking-auth-input-filled' : 'text-auth-input'}`}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="flex items-center justify-center p-0.5 text-auth-faint transition-colors duration-150 hover:text-auth-ink"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      id="toggle-password-btn"
                    >
                      {showPassword ? (
                        <Eye size={20} strokeWidth={1.5} />
                      ) : (
                        <EyeOff size={20} strokeWidth={1.5} />
                      )}
                    </button>
                  </div>

                  {}
                  {hasError && (
                    <div className="flex items-center gap-1.5 mt-1.5 text-auth-input tracking-auth-input text-auth-error" id="password-error">
                      <CircleX size={16} strokeWidth={1.0} className="shrink-0 text-auth-error" />
                      <span>{errorMessage || 'Email or password is incorrect.'}</span>
                    </div>
                  )}
                </div>

                {}
                <div
                  className="flex items-center gap-2 mt-2.5 mb-auth-field-gap cursor-pointer select-none w-fit"
                  onClick={() => setRememberMe(!rememberMe)}
                  id="remember-me-toggle"
                >
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-auth-checkbox border transition-all duration-150 ${rememberMe ? 'bg-auth-button border-auth-button' : 'bg-white border-auth-check-line'}`}
                  >
                    {rememberMe && <Check size={12} strokeWidth={3} color="currentColor" className="text-white" />}
                  </div>
                  <span className="text-auth-input tracking-auth-input font-normal text-auth-ink">Remember me</span>
                </div>

                {}
                <button type="submit" disabled={pending} aria-busy={pending} className="flex h-12 w-full max-w-auth-form items-center justify-center rounded-xl bg-auth-button text-auth-btn font-bold text-white select-none transition-colors duration-150 hover:bg-auth-button-hover disabled:opacity-70" id="login-submit-btn">
                  {pending ? 'Logging in…' : 'Log in'}
                </button>
              </form>

              {}
              <div className="flex w-full items-center justify-center gap-2 my-auth-row-gap text-auth-input tracking-auth-input font-normal text-auth-ink">
                Did you forget your password?{' '}
                <span
                  className="text-auth-teal font-semibold leading-auth-link tracking-auth-input cursor-pointer hover:underline"
                  onClick={() => applyState('reset')}
                  id="goto-reset-btn"
                >
                  Reset password
                </span>
              </div>

              {}
              <Link
                href="/signup"
                className="flex h-12 w-full max-w-auth-form cursor-pointer items-center justify-center rounded-auth-btn text-auth-btn font-bold text-auth-ink no-underline select-none transition-opacity duration-150 hover:opacity-75"
                id="signup-link-btn"
              >
                Sign up for free
              </Link>
            </>
          )}

          {view === 'set-password' && (
            <div className="flex w-full max-w-auth-card flex-col gap-6 rounded-auth-card border border-auth-line bg-white shadow-auth-card py-10 px-8">
              <form className="flex w-full max-w-auth-form flex-col gap-4" onSubmit={handleSetPasswordSubmit} noValidate>
                {notice && <p role="alert" className="text-auth-input tracking-auth-input text-auth-error">{notice}</p>}
                {[
                  { id: 'new-password-input', label: 'New password', value: newPassword, set: setNewPassword },
                  { id: 'confirm-password-input', label: 'Repeat new password', value: confirmPassword, set: setConfirmPassword },
                ].map((field) => (
                  <div key={field.id} className="flex w-full flex-col">
                    <label htmlFor={field.id} className="text-auth-input tracking-auth-input font-semibold text-auth-ink mb-2">{field.label}</label>
                    <div className="flex h-12 w-full max-w-auth-reset items-center rounded-xl border border-auth-line bg-auth-canvas px-4">
                      <input
                        id={field.id}
                        type="password"
                        autoComplete="new-password"
                        value={field.value}
                        onChange={(e) => field.set(e.target.value)}
                        className="h-full w-full flex-1 border-none bg-transparent text-auth-input-filled tracking-auth-input-filled font-normal text-auth-ink"
                      />
                    </div>
                  </div>
                ))}
                <button type="submit" disabled={pending} className="flex h-12 w-full max-w-auth-reset items-center justify-center rounded-xl bg-auth-button text-auth-btn font-bold text-white select-none transition-colors duration-150 hover:bg-auth-button-hover disabled:opacity-70">
                  {pending ? 'Saving…' : 'Save new password'}
                </button>
              </form>
            </div>
          )}

          {


}
          {view === 'reset-password' && (
            <div className="flex w-full max-w-auth-card flex-col gap-6 rounded-auth-card border border-auth-line bg-white shadow-auth-card py-10 px-8">
              <form className="flex w-full max-w-auth-form flex-col" onSubmit={handleResetSubmit}>
                <div className="flex w-full flex-col mb-6">
                  <label
                    htmlFor="reset-email-input"
                    className="text-auth-input tracking-auth-input font-semibold text-auth-ink mb-2"
                  >
                    Email
                  </label>
                  <div className="flex h-12 w-full max-w-auth-reset items-center gap-2.5 rounded-xl border border-auth-line bg-auth-canvas px-4">
                    <input
                      id="reset-email-input"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email here"
                      className="h-full w-full flex-1 border-none bg-transparent text-auth-input-filled tracking-auth-input-filled font-normal text-auth-ink placeholder:text-auth-faint"
                      required
                    />
                    <div className="flex items-center justify-center shrink-0 text-auth-faint">
                      <Mail size={20} strokeWidth={1.5} />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="flex h-12 w-full max-w-auth-reset items-center justify-center rounded-xl bg-auth-button text-auth-btn font-bold text-white select-none transition-colors duration-150 hover:bg-auth-button-hover"
                  id="reset-submit-btn"
                >
                  Reset password
                </button>
              </form>

              <div
                className="mt-4 text-auth-backlink font-medium text-auth-muted cursor-pointer text-center hover:text-auth-ink hover:underline"
                onClick={() => applyState('default')}
              >
                Back to log in
              </div>
            </div>
          )}

          {


}
          {view === 'recovery-sent' && (
            <div className="flex w-full max-w-auth-card flex-col items-center gap-8 rounded-auth-card-lg border border-auth-line bg-white py-[clamp(24px,4vh,40px)] px-[clamp(20px,5vw,80px)]">
              {}
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-auth-success-bg px-4 py-2 text-auth-input-filled tracking-auth-input-filled font-normal text-auth-success whitespace-nowrap">
                <CircleCheck size={20} strokeWidth={1.5} color="currentColor" className="text-auth-success" />
                <span>Sending password reset link was successful</span>
              </div>

              {}
              <div className="flex w-full max-w-auth-recovery flex-col items-center gap-4 text-center">
                <h3 className="text-auth-recovery-head font-semibold tracking-auth-recovery-head text-auth-teal">
                  Check your email
                </h3>
                <p className="text-auth-input-filled tracking-auth-input-filled font-normal text-auth-muted">
                  If an account exists for that email, a reset link is on its way. Open it to change your password.
                </p>
                {devLink && (
                  <p role="note" className="text-auth-input tracking-auth-input text-auth-muted">
                    Email delivery is not connected yet (development).{' '}
                    <a href={devLink} className="font-semibold text-auth-teal underline">Open the reset link</a>
                  </p>
                )}
              </div>

              {}
              <button
                type="button"
                className="flex h-12 w-full max-w-auth-recovery items-center justify-center rounded-xl bg-auth-button text-auth-btn font-bold text-white select-none transition-colors duration-150 hover:bg-auth-button-hover"
                onClick={() => applyState('default')}
                id="back-to-login-btn"
              >
                Back to login
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default function LoginPage({ initialMode }: LoginPageProps) {
  return (
      <Suspense fallback={<div style={{ minHeight: '100vh', background: 'var(--color-surface)' }} />}>
      <LoginPageContent initialMode={initialMode} />
    </Suspense>
  );
}
