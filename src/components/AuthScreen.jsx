import React, { useState } from 'react';
import { auth, googleProvider } from '../lib/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  updateProfile,
} from 'firebase/auth';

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

export default function AuthScreen({ onAuth }) {
  const [view, setView] = useState('login'); // 'login' | 'register' | 'phone'
  const [name, setName] = useState('');
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [otpSent, setOtpSent] = useState(false);

  function handleError(err) {
    if (!err) return;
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

  async function handleCredentialsSubmit(e) {
    e.preventDefault();
    setError('');
    if (!usernameOrEmail.trim()) return setError('Please enter your username or email.');
    if (!password) return setError('Please enter your password.');
    setLoading(true);
    try {
      const emailToUse = resolveEmail(usernameOrEmail);
      if (view === 'register') {
        if (!name.trim()) {
          setError('Please enter your name.');
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, emailToUse, password);
        await updateProfile(cred.user, { displayName: name.trim() || usernameOrEmail.trim() });
        onAuth(cred.user);
      } else {
        const cred = await signInWithEmailAndPassword(auth, emailToUse, password);
        onAuth(cred.user);
      }
    } catch (err) {
      handleError(err);
    }
    setLoading(false);
  }

  async function handleGoogleSignIn() {
    setError('');
    setLoading(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      onAuth(res.user);
    } catch (err) {
      handleError(err);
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
      const res = await fetch('/api/send-otp', {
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
        handleError(fbErr);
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
        onAuth(res.user);
        setLoading(false);
        return;
      }
      const res = await fetch('/api/verify-otp', {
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
          onAuth(cred.user);
        } catch (loginErr) {
          if (loginErr.code === 'auth/user-not-found' || loginErr.code === 'auth/invalid-credential') {
            const cred = await createUserWithEmailAndPassword(auth, phoneEmail, phoneSecret);
            await updateProfile(cred.user, { displayName: `User ${cleanPhone.slice(-4)}` });
            onAuth(cred.user);
          } else {
            throw loginErr;
          }
        }
      } else {
        setError(data.error || 'Incorrect or expired OTP. Please check and try again.');
      }
    } catch (err) {
      handleError(err);
    }
    setLoading(false);
  }

  return (
    <div className="auth-bg">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark">P</div>
          <div>
            <b>Planli</b>
            <small>YOUR STUDY SPACE</small>
          </div>
        </div>

        {(view === 'login' || view === 'register') && (
          <div>
            <div className="auth-header-block">
              <h2 className="auth-title">{view === 'login' ? 'Sign in to Planli' : 'Create your account'}</h2>
              <p className="auth-sub">
                {view === 'login'
                  ? 'Enter your username or email to continue to your roadmap.'
                  : 'Set up your personalized DSA study plan in seconds.'}
              </p>
            </div>

            <form onSubmit={handleCredentialsSubmit} className="auth-form">
              {view === 'register' && (
                <label className="auth-field">
                  <span>Your Name</span>
                  <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Enter your name" autoComplete="name" required />
                </label>
              )}

              <label className="auth-field">
                <span>Username or Email</span>
                <input
                  type="text"
                  value={usernameOrEmail}
                  onChange={e => setUsernameOrEmail(e.target.value)}
                  placeholder="your_username or you@email.com"
                  autoComplete="username"
                  autoFocus
                  required
                />
              </label>

              <label className="auth-field">
                <span>Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={view === 'register' ? 'Create password (min 6 chars)' : 'Your password'}
                  autoComplete={view === 'register' ? 'new-password' : 'current-password'}
                  required
                />
              </label>

              {error && <div className="auth-error">{error}</div>}

              <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
                {loading ? 'Please wait…' : view === 'login' ? 'Sign In →' : 'Create Account & Start →'}
              </button>
            </form>

            <div className="auth-switch-row">
              {view === 'login' ? (
                <p className="auth-hint">
                  Don&apos;t have an account?{' '}
                  <button type="button" className="auth-link" onClick={() => { setView('register'); setError(''); }}>
                    Create one
                  </button>
                </p>
              ) : (
                <p className="auth-hint">
                  Already have an account?{' '}
                  <button type="button" className="auth-link" onClick={() => { setView('login'); setError(''); }}>
                    Sign in
                  </button>
                </p>
              )}
            </div>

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
                onClick={() => { setView('phone'); setError(''); setOtpSent(false); resetRecaptcha(); }}
                disabled={loading}
              >
                <span>Mobile OTP</span>
              </button>
            </div>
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
                    <input type="tel" className="phone-number-input" value={phone} onChange={e => setPhone(e.target.value)} placeholder="10-digit mobile number" autoComplete="tel" autoFocus required />
                  </div>
                </label>

                {error && <div className="auth-error">{error}</div>}

                <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
                  {loading ? 'Sending SMS OTP…' : 'Send Mobile OTP →'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyPhoneOtp} className="auth-form">
                <label className="auth-field">
                  <span>Enter 6-Digit SMS Code</span>
                  <input type="text" inputMode="numeric" maxLength={6} className="otp-code-input" value={otpCode} onChange={e => setOtpCode(e.target.value)} placeholder="123456" autoFocus required />
                </label>

                {error && <div className="auth-error">{error}</div>}

                <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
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

            <p className="auth-hint" style={{ marginTop: 20 }}>
              <button type="button" className="auth-link" onClick={() => { setView('login'); setError(''); setOtpSent(false); resetRecaptcha(); }}>
                ← Back to username &amp; password
              </button>
            </p>
          </div>
        )}

        <p className="auth-note">Your data syncs securely across all your devices.</p>
      </div>
    </div>
  );
}
