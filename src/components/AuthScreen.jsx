import React, { useEffect, useState } from 'react';
import { auth, googleProvider } from '../lib/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithPopup,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  updateProfile,
} from 'firebase/auth';
import { trackEvent } from '../lib/analytics';
import { apiUrl } from '../lib/apiBase';
import { CheckCircleIcon, MoonIcon, SunIcon, TimerIcon, BuildingIcon, CalendarIcon } from './Icons';

function resolveEmail(identifier) {
  const clean = identifier.trim();
  if (clean.includes('@')) return clean.toLowerCase();
  const userSlug = clean.toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return `${userSlug}@planli.app`;
}

function resetRecaptcha() {
  if (window.recaptchaVerifier) {
    try {
      window.recaptchaVerifier.clear();
    } catch {
      // ignore cleanup error
    }
    window.recaptchaVerifier = null;
  }
  const container = document.getElementById('recaptcha-container');
  if (container && container.parentNode) {
    const fresh = document.createElement('div');
    fresh.id = 'recaptcha-container';
    container.parentNode.replaceChild(fresh, container);
  }
}

function getRecaptchaVerifier() {
  if (window.recaptchaVerifier) return window.recaptchaVerifier;
  const container = document.getElementById('recaptcha-container');
  if (container && container.parentNode) {
    const fresh = document.createElement('div');
    fresh.id = 'recaptcha-container';
    container.parentNode.replaceChild(fresh, container);
  }
  try {
    window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible',
      callback: () => {},
      'expired-callback': () => resetRecaptcha(),
    });
  } catch {
    resetRecaptcha();
    window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible',
    });
  }
  return window.recaptchaVerifier;
}

export default function AuthScreen({ initialMode = 'register', theme, onToggleTheme, onAuth, onNavigate }) {
  const [view, setView] = useState(initialMode); // 'register' | 'login' | 'phone' | 'reset'
  const [name, setName] = useState('');
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  // Email OTP verification state (account creation)
  const [otpStep, setOtpStep] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [resendingOtp, setResendingOtp] = useState(false);

  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [otpSent, setOtpSent] = useState(false);

  function clearEmailOtpState() {
    setOtpStep(false);
    setEmailOtpCode('');
    setOtpToken('');
    setResendingOtp(false);
  }

  useEffect(() => {
    setView(initialMode);
    clearEmailOtpState();
    setError('');
    setNotice('');
  }, [initialMode]);

  function switchView(nextView) {
    setView(nextView);
    clearEmailOtpState();
    setError('');
    setNotice('');
    if (nextView === 'register') trackEvent('signup_start', { source: 'auth_tab' });
  }

  function handleError(err, method = 'email') {
    if (!err) return;
    trackEvent('login_error', { method, code: err.code || 'unknown' });
    if (err.message && err.message.includes('reCAPTCHA has already been rendered')) {
      resetRecaptcha();
      setError('Verification session refreshed. Please tap Send Mobile OTP again.');
      return;
    }
    const msgs = {
      'auth/popup-closed-by-user': '',
      'auth/cancelled-popup-request': '',
      'auth/billing-not-enabled': 'Mobile OTP service is currently unavailable. Please sign in with Google or Username & Password.',
      'auth/operation-not-allowed': 'Mobile OTP service is currently unavailable. Please sign in with Google or Username & Password.',
      'auth/quota-exceeded': 'SMS service limit reached. Please sign in with Google or Username & Password.',
      'auth/too-many-requests': 'Too many attempts. Please try again later or sign in with Google / Password.',
      'auth/captcha-check-failed': 'Security verification failed. Please try again or sign in with Google.',
      'auth/invalid-phone-number': 'Please enter a valid 10-digit mobile number.',
      'auth/invalid-verification-code': 'Incorrect OTP code. Please check and try again.',
      'auth/code-expired': 'This OTP code has expired. Please request a new one.',
      'auth/unauthorized-domain': 'Google sign-in is not configured for this domain. Please sign in with Username & Password.',
      'auth/email-already-in-use': 'This username or email is already registered. Try signing in.',
      'auth/invalid-email': 'Please enter a valid username or email address.',
      'auth/weak-password': 'Password must be at least 6 characters.',
      'auth/user-not-found': 'No account found with this username/email. Create an account first.',
      'auth/wrong-password': 'Incorrect password. Please try again.',
      'auth/invalid-credential': 'Incorrect username, email, or password.',
      'auth/network-request-failed': 'Network error. Please check your internet connection.',
    };
    if (msgs[err.code] !== undefined) {
      setError(msgs[err.code]);
    } else if (view === 'phone') {
      setError('Mobile OTP service is currently unavailable. Please sign in with Google or Username & Password.');
    } else {
      setError('Authentication error. Please check your credentials and try again.');
    }
  }

  async function sendRegistrationOtp(cleanEmail) {
    try {
      const res = await fetch(apiUrl('/api/email-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send',
          email: cleanEmail,
          name: name.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        setError(data.error || 'Could not send verification code. Please try again.');
        return false;
      }
      setOtpToken(data.token);
      setOtpStep(true);
      setEmailOtpCode('');
      trackEvent('email_otp_sent');
      setNotice(
        data.message || `We sent a 6-digit verification code to ${cleanEmail}. Enter it below (check spam too).`
      );
      return true;
    } catch {
      setError('Network error while sending verification code. Please try again.');
      return false;
    }
  }

  async function handleResendEmailOtp() {
    setError('');
    setNotice('');
    const cleanEmail = usernameOrEmail.trim().toLowerCase();
    setResendingOtp(true);
    try {
      await sendRegistrationOtp(cleanEmail);
    } catch {
      setError('Network error while resending code. Please try again.');
    }
    setResendingOtp(false);
  }

  async function handleCredentialsSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!usernameOrEmail.trim()) {
      return setError(view === 'register' ? 'Please enter your email address.' : 'Please enter your username or email.');
    }
    if (!password) return setError('Please enter your password.');
    setLoading(true);
    try {
      if (view === 'register') {
        if (!name.trim()) {
          setError('Please enter your name.');
          setLoading(false);
          return;
        }
        const cleanEmail = usernameOrEmail.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          setError('Please enter a valid email address so we can send a verification code.');
          setLoading(false);
          return;
        }
        if (cleanEmail.endsWith('@planli.app')) {
          setError('Please use your real email address to verify your account.');
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }

        // Step 1: Send 6-digit email OTP before creating account
        if (!otpStep) {
          await sendRegistrationOtp(cleanEmail);
          setLoading(false);
          return;
        }

        // Step 2: Verify 6-digit email OTP against server token
        const cleanCode = emailOtpCode.trim();
        if (!/^\d{6}$/.test(cleanCode)) {
          setError('Please enter the 6-digit verification code sent to your email.');
          setLoading(false);
          return;
        }
        let verifyRes;
        try {
          verifyRes = await fetch(apiUrl('/api/email-otp'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'verify',
              email: cleanEmail,
              otp: cleanCode,
              token: otpToken,
            }),
          });
        } catch {
          setError('Network error while verifying code. Please try again.');
          setLoading(false);
          return;
        }
        const verifyData = await verifyRes.json().catch(() => ({}));
        if (!verifyRes.ok || !verifyData.verified) {
          setError(verifyData.error || 'Incorrect or expired verification code. Please check your inbox or resend.');
          setLoading(false);
          return;
        }

        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: name.trim() || cleanEmail.split('@')[0] });
        trackEvent('sign_up', { method: 'email', verified: true });
        clearEmailOtpState();
        onAuth(cred.user);
      } else {
        const emailToUse = resolveEmail(usernameOrEmail);
        const cred = await signInWithEmailAndPassword(auth, emailToUse, password);
        trackEvent('login', { method: 'email' });
        onAuth(cred.user);
      }
    } catch (err) {
      if (err?.code === 'auth/email-already-in-use' && otpStep) {
        clearEmailOtpState();
      }
      handleError(err, 'email');
    }
    setLoading(false);
  }

  async function handlePasswordReset(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    const target = usernameOrEmail.trim();
    if (!target || !target.includes('@')) {
      return setError('Enter the email address linked to your account to receive a reset link.');
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, target.toLowerCase());
      trackEvent('password_reset_request');
      setNotice('Password reset link sent! Check your inbox and spam folder.');
    } catch (err) {
      handleError(err, 'reset');
    }
    setLoading(false);
  }

  async function handleGoogleSignIn() {
    setError('');
    setLoading(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const isNew = res?._tokenResponse?.isNewUser;
      trackEvent(isNew ? 'sign_up' : 'login', { method: 'google' });
      onAuth(res.user);
    } catch (err) {
      handleError(err, 'google');
    }
    setLoading(false);
  }

  async function handleSendPhoneOtp(e) {
    if (e?.preventDefault) e.preventDefault();
    setError('');
    const cleanPhone = phone.trim().replace(/[^0-9]/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length !== 10) {
      return setError('Please enter a valid 10-digit mobile number.');
    }
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/send-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setOtpSent(true);
      } else {
        const fullPhone = `${countryCode.trim()}${cleanPhone}`;
        const verifier = getRecaptchaVerifier();
        const confirmation = await signInWithPhoneNumber(auth, fullPhone, verifier);
        setConfirmationResult(confirmation);
        setOtpSent(true);
      }
    } catch {
      try {
        const fullPhone = `${countryCode.trim()}${cleanPhone}`;
        const verifier = getRecaptchaVerifier();
        const confirmation = await signInWithPhoneNumber(auth, fullPhone, verifier);
        setConfirmationResult(confirmation);
        setOtpSent(true);
      } catch (fbErr) {
        resetRecaptcha();
        handleError(fbErr, 'otp');
      }
    }
    setLoading(false);
  }

  async function handleVerifyPhoneOtp(e) {
    if (e?.preventDefault) e.preventDefault();
    setError('');
    const cleanPhone = phone.trim().replace(/[^0-9]/g, '').slice(-10);
    const code = otpCode.trim();
    if (!code || code.length < 4) {
      return setError('Please enter the 6-digit OTP code.');
    }
    setLoading(true);
    try {
      if (confirmationResult?.confirm) {
        const res = await confirmationResult.confirm(code);
        resetRecaptcha();
        trackEvent('login', { method: 'otp' });
        onAuth(res.user);
        setLoading(false);
        return;
      }
      const res = await fetch(apiUrl('/api/verify-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone, otp: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.verified) {
        const phoneEmail = `phone_${cleanPhone}@planli.app`;
        const phoneSecret = `planli_phone_${cleanPhone}_sec`;
        try {
          const cred = await signInWithEmailAndPassword(auth, phoneEmail, phoneSecret);
          trackEvent('login', { method: 'otp' });
          onAuth(cred.user);
        } catch (loginErr) {
          if (loginErr.code === 'auth/user-not-found' || loginErr.code === 'auth/invalid-credential') {
            const cred = await createUserWithEmailAndPassword(auth, phoneEmail, phoneSecret);
            await updateProfile(cred.user, { displayName: `User ${cleanPhone.slice(-4)}` });
            trackEvent('sign_up', { method: 'otp' });
            onAuth(cred.user);
          } else {
            throw loginErr;
          }
        }
      } else {
        setError(data.error || 'Incorrect or expired OTP. Please check and try again.');
      }
    } catch (err) {
      handleError(err, 'otp');
    }
    setLoading(false);
  }

  function focusSignupCard() {
    switchView('register');
    const card = document.getElementById('auth-entry-card');
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return (
    <div className="landing-page">
      <header className="public-topbar">
        <div className="public-brand-btn">
          <span className="brand-mark brand-mark-sm">P</span>
          <b>Planli</b>
        </div>
        <div className="landing-nav-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              trackEvent('preview_open');
              onNavigate('/preview');
            }}
          >
            Preview Roadmap
          </button>
          {onToggleTheme && (
            <button
              type="button"
              className="icon-circle-btn"
              onClick={onToggleTheme}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? <MoonIcon size={16} /> : <SunIcon size={16} />}
            </button>
          )}
        </div>
      </header>

      <div className="landing-grid">
        {/* Public Offer / Hero Column */}
        <section className="landing-hero">
          <span className="pill pill-green landing-free-pill">Free to use · For students &amp; interview prep</span>

          <h1>DSA study planner for Striver 180 and A-Z</h1>

          <p className="landing-lead">
            Turn Striver&rsquo;s 180 and A-Z sheets into a realistic 7-day sprint schedule that fits your daily hours, tracks company-wise PYQs, and adapts when you take a break.
          </p>

          <div className="landing-hero-ctas">
            <button type="button" className="btn btn-primary landing-cta-lg" onClick={focusSignupCard}>
              Create free account →
            </button>
            <button
              type="button"
              className="btn btn-secondary landing-cta-lg"
              onClick={() => {
                trackEvent('preview_open');
                onNavigate('/preview');
              }}
            >
              Preview roadmap
            </button>
          </div>

          <div className="landing-facts">
            <div>
              <CalendarIcon size={16} />
              <span><b>675 items</b> across Striver 180 &amp; A-Z</span>
            </div>
            <div>
              <BuildingIcon size={16} />
              <span><b>6 company PYQ guides</b> with solutions</span>
            </div>
            <div>
              <TimerIcon size={16} />
              <span><b>Optional timer</b>, notes &amp; LC/TUF sync</span>
            </div>
          </div>

          {/* Authentic mini preview card showing what is inside Planli */}
          <div className="hero-peek-card" aria-label="Sample Planli sprint preview">
            <div className="hero-peek-head">
              <div>
                <span className="hero-eyebrow">INSIDE PLANLI · SPRINT 1</span>
                <b>Striver 180 Roadmap</b>
              </div>
              <span className="status-pill"><i /> Live preview</span>
            </div>
            <div className="hero-peek-rows">
              <div className="hero-peek-row">
                <CheckCircleIcon size={16} />
                <span>Two Sum / Majority Element</span>
                <small>20 min</small>
              </div>
              <div className="hero-peek-row">
                <CheckCircleIcon size={16} />
                <span>Kadane&rsquo;s Algorithm</span>
                <small>25 min</small>
              </div>
              <div className="hero-peek-row muted">
                <span className="peek-box" />
                <span>Maximum Product Subarray</span>
                <small>30 min</small>
              </div>
            </div>
          </div>

          <p className="landing-disclaimer">
            Built by <strong>Akash</strong> · Independent study planner, not affiliated with Striver / takeUforward or LeetCode.
          </p>
        </section>

        {/* Auth Card Column */}
        <section className="auth-card" id="auth-entry-card" aria-label="Account access">
          {(view === 'register' || view === 'login') && (
            <div className="auth-tab-switch" role="tablist" aria-label="Sign in or create account">
              <button
                type="button"
                role="tab"
                aria-selected={view === 'register'}
                className={`auth-tab-btn ${view === 'register' ? 'active' : ''}`}
                onClick={() => switchView('register')}
              >
                Create account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'login'}
                className={`auth-tab-btn ${view === 'login' ? 'active' : ''}`}
                onClick={() => switchView('login')}
              >
                Sign in
              </button>
            </div>
          )}

          {(view === 'login' || view === 'register') && (
            <div>
              <div className="auth-header-block">
                <h2 className="auth-title">
                  {view === 'register'
                    ? otpStep
                      ? 'Verify your email'
                      : 'Create your free account'
                    : 'Welcome back'}
                </h2>
                <p className="auth-sub">
                  {view === 'register'
                    ? otpStep
                      ? `Enter the 6-digit code sent to ${usernameOrEmail.trim().toLowerCase()}`
                      : 'We will email a 6-digit code to verify your account.'
                    : 'Sign in to continue your study plan and synced progress.'}
                </p>
              </div>

              <form onSubmit={handleCredentialsSubmit} className="auth-form">
                {view === 'register' && otpStep ? (
                  <>
                    <label className="auth-field">
                      <span>6-Digit Verification Code</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        autoComplete="one-time-code"
                        className="otp-code-input"
                        value={emailOtpCode}
                        onChange={e => setEmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        autoFocus
                        required
                      />
                    </label>

                    <div className="auth-otp-footer">
                      <button
                        type="button"
                        className="auth-link"
                        disabled={loading || resendingOtp}
                        onClick={() => {
                          clearEmailOtpState();
                          setError('');
                          setNotice('');
                        }}
                      >
                        ← Change email
                      </button>
                      <button
                        type="button"
                        className="auth-link"
                        disabled={loading || resendingOtp}
                        onClick={handleResendEmailOtp}
                      >
                        {resendingOtp ? 'Sending…' : 'Resend code'}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {view === 'register' && (
                      <label className="auth-field">
                        <span>Your Name</span>
                        <input
                          type="text"
                          value={name}
                          onChange={e => setName(e.target.value)}
                          placeholder="Enter your name"
                          autoComplete="name"
                          required
                        />
                      </label>
                    )}

                    <label className="auth-field">
                      <span>{view === 'register' ? 'Email Address' : 'Username or Email'}</span>
                      <input
                        type={view === 'register' ? 'email' : 'text'}
                        value={usernameOrEmail}
                        onChange={e => setUsernameOrEmail(e.target.value)}
                        placeholder={view === 'register' ? 'you@email.com' : 'your_username or you@email.com'}
                        autoComplete={view === 'register' ? 'email' : 'username'}
                        required
                      />
                    </label>

                    <label className="auth-field">
                      <span className="auth-field-row">
                        <span>Password</span>
                        {view === 'login' && (
                          <button
                            type="button"
                            className="auth-forgot-btn"
                            onClick={() => switchView('reset')}
                          >
                            Forgot password?
                          </button>
                        )}
                      </span>
                      <input
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder={view === 'register' ? 'Create password (min 6 chars)' : 'Your password'}
                        autoComplete={view === 'register' ? 'new-password' : 'current-password'}
                        required
                      />
                    </label>
                  </>
                )}

                {error && <div className="auth-error">{error}</div>}
                {notice && <div className="auth-success">{notice}</div>}

                <button type="submit" className="btn btn-primary btn-full landing-submit-btn" disabled={loading || resendingOtp}>
                  {loading
                    ? view === 'register'
                      ? otpStep
                        ? 'Verifying code…'
                        : 'Sending verification code…'
                      : 'Please wait…'
                    : view === 'register'
                    ? otpStep
                      ? 'Verify & create account →'
                      : 'Send verification code →'
                    : 'Sign in →'}
                </button>
              </form>

              <div className="auth-divider"><span>or continue with</span></div>

              <div className="auth-bottom-grid">
                <button type="button" className="alt-auth-btn google-alt-btn" onClick={handleGoogleSignIn} disabled={loading}>
                  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Google</span>
                </button>
                <button
                  type="button"
                  className="alt-auth-btn phone-alt-btn"
                  onClick={() => {
                    switchView('phone');
                    setOtpSent(false);
                    resetRecaptcha();
                  }}
                  disabled={loading}
                >
                  <span>Mobile OTP</span>
                </button>
              </div>
            </div>
          )}

          {view === 'reset' && (
            <div>
              <div className="auth-header-block">
                <h2 className="auth-title">Reset password</h2>
                <p className="auth-sub">Enter your email address and we&rsquo;ll send a reset link.</p>
              </div>
              <form onSubmit={handlePasswordReset} className="auth-form">
                <label className="auth-field">
                  <span>Email Address</span>
                  <input
                    type="email"
                    value={usernameOrEmail}
                    onChange={e => setUsernameOrEmail(e.target.value)}
                    placeholder="you@email.com"
                    required
                  />
                </label>
                {error && <div className="auth-error">{error}</div>}
                {notice && <div className="auth-success">{notice}</div>}
                <button type="submit" className="btn btn-primary btn-full landing-submit-btn" disabled={loading}>
                  {loading ? 'Sending…' : 'Send reset link'}
                </button>
              </form>
              <p className="auth-hint">
                <button type="button" className="auth-link" onClick={() => switchView('login')}>
                  ← Back to sign in
                </button>
              </p>
            </div>
          )}

          {view === 'phone' && (
            <div>
              <div className="auth-header-block">
                <h2 className="auth-title">Mobile OTP Sign In</h2>
                <p className="auth-sub">
                  {!otpSent
                    ? 'We will send a 6-digit verification code to your phone.'
                    : `Enter the 6-digit code sent to ${countryCode} ${phone}`}
                </p>
              </div>

              <div id="recaptcha-container" />

              {!otpSent ? (
                <form onSubmit={handleSendPhoneOtp} className="auth-form">
                  <label className="auth-field">
                    <span>Mobile Phone Number</span>
                    <div className="phone-input-row">
                      <input type="text" className="phone-prefix-input" value={countryCode} onChange={e => setCountryCode(e.target.value)} placeholder="+91" />
                      <input type="tel" className="phone-number-input" value={phone} onChange={e => setPhone(e.target.value)} placeholder="10-digit mobile number" autoComplete="tel" required />
                    </div>
                  </label>

                  {error && <div className="auth-error">{error}</div>}

                  <button type="submit" className="btn btn-primary btn-full landing-submit-btn" disabled={loading}>
                    {loading ? 'Sending SMS OTP…' : 'Send Mobile OTP →'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyPhoneOtp} className="auth-form">
                  <label className="auth-field">
                    <span>Enter 6-Digit SMS Code</span>
                    <input type="text" inputMode="numeric" maxLength={6} className="otp-code-input" value={otpCode} onChange={e => setOtpCode(e.target.value)} placeholder="123456" required />
                  </label>

                  {error && <div className="auth-error">{error}</div>}

                  <button type="submit" className="btn btn-primary btn-full landing-submit-btn" disabled={loading}>
                    {loading ? 'Verifying OTP…' : 'Verify & Sign In →'}
                  </button>

                  <div className="auth-otp-footer">
                    <button type="button" className="auth-link" onClick={() => { setOtpSent(false); setOtpCode(''); setError(''); resetRecaptcha(); }} disabled={loading}>
                      ← Change number
                    </button>
                    <button type="button" className="auth-link" onClick={handleSendPhoneOtp} disabled={loading}>
                      Resend OTP
                    </button>
                  </div>
                </form>
              )}

              <p className="auth-hint" style={{ marginTop: 18 }}>
                <button type="button" className="auth-link" onClick={() => { switchView('login'); setOtpSent(false); resetRecaptcha(); }}>
                  ← Back to email &amp; password
                </button>
              </p>
            </div>
          )}

          {/* Privacy consent notice + Help link */}
          <p className="auth-consent">
            By continuing, you agree to our{' '}
            <button type="button" className="auth-link" onClick={() => onNavigate('/terms')}>Terms</button>{' '}
            and{' '}
            <button type="button" className="auth-link" onClick={() => onNavigate('/privacy')}>Privacy Policy</button>.
          </p>

          <p className="auth-help-row">
            Need help signing in?{' '}
            <button type="button" className="auth-link" onClick={() => onNavigate('/contact')}>
              Contact us
            </button>
          </p>
        </section>
      </div>

      <footer className="public-footer">
        <span>Built by Akash · Planli</span>
        <nav aria-label="Footer links">
          <button type="button" onClick={() => onNavigate('/about')}>About</button>
          <button type="button" onClick={() => onNavigate('/contact')}>Contact</button>
          <button type="button" onClick={() => onNavigate('/privacy')}>Privacy</button>
          <button type="button" onClick={() => onNavigate('/terms')}>Terms</button>
        </nav>
      </footer>
    </div>
  );
}
