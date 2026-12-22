import React, { useState } from 'react';
import { apiUrl } from '../lib/apiBase';
import { ArrowLeftIcon } from './Icons';

function LegalShell({ eyebrow, title, subtitle, onNavigate, children }) {
  return (
    <div className="public-page">
      <header className="public-topbar">
        <button type="button" className="public-brand-btn" onClick={() => onNavigate('/')}>
          <span className="brand-mark brand-mark-sm">P</span>
          <b>Planli</b>
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('/')}>
          <ArrowLeftIcon size={14} />
          <span>Back to Planli</span>
        </button>
      </header>

      <main className="legal-card">
        <span className="hero-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {subtitle && <p className="legal-subtitle">{subtitle}</p>}
        <div className="legal-body">{children}</div>
      </main>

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

export function AboutPage({ onNavigate }) {
  return (
    <LegalShell
      eyebrow="ABOUT PLANLI"
      title="Built for calm, consistent DSA prep"
      subtitle="An independent study planner helping students stay on schedule through Striver 180 and Striver A-Z."
      onNavigate={onNavigate}
    >
      <p>
        Planli was created and is maintained by <strong>Akash</strong> as a free, flexible planner for students preparing for technical interviews and campus placements.
      </p>
      <h3>What Planli includes</h3>
      <ul>
        <li><strong>Dynamic 7-day sprint schedules</strong> for Striver 180 (179 items) and Striver A-Z (496 items) tailored to your weekday hours.</li>
        <li><strong>Pause days &amp; 15-minute adjustments</strong> so missed days shift forward cleanly without breaking completed progress.</li>
        <li><strong>Company-wise PYQ guides</strong> covering Google, Accenture, Deloitte, Infosys, Capgemini, and TCS with descriptions, complexity notes, and code references.</li>
        <li><strong>Optional coding timer</strong> (Stopwatch &amp; Countdown), personal notes, revision list bookmarks, and LeetCode / TUF progress sync.</li>
      </ul>
      <h3>Independence notice</h3>
      <p>
        Planli is an independent study tool and is <strong>not affiliated with or endorsed by takeUforward (Striver) or LeetCode</strong>. Links open official public problem pages for your convenience.
      </p>
    </LegalShell>
  );
}

export function ContactPage({ onNavigate, onNotify }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!email.trim() || !message.trim()) {
      setError('Please enter your email and message.');
      return;
    }
    setSending(true);
    try {
      const res = await fetch(apiUrl('/api/contact'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message: message.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.error || 'Unable to send message right now.');
      }
      setSent(true);
      setName('');
      setEmail('');
      setMessage('');
      if (onNotify) onNotify('Message sent! Thank you for reaching out.');
    } catch {
      setError('Unable to reach the contact service right now. Please try again in a moment.');
    }
    setSending(false);
  }

  return (
    <LegalShell
      eyebrow="SUPPORT & FEEDBACK"
      title="Contact & Help"
      subtitle="Stuck signing in, spotted a bug, or have a feature request? Send a message directly to the maintainer."
      onNavigate={onNavigate}
    >
      <p>
        Maintained by <strong>Akash (Planli)</strong>. Typical response time is <strong>24–48 hours</strong>.
      </p>

      {sent ? (
        <div className="legal-success">
          <b>Message received</b>
          <p>Thanks for writing to Planli. We&rsquo;ll reply to your email soon.</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSent(false)}>
            Send another message
          </button>
        </div>
      ) : (
        <form className="contact-form" onSubmit={handleSubmit}>
          <label className="auth-field">
            <span>Your Name (optional)</span>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
          </label>
          <label className="auth-field">
            <span>Your Email</span>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
          </label>
          <label className="auth-field">
            <span>Message</span>
            <textarea
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Share your sign-in issue, bug report, or feedback…"
              rows={4}
              required
            />
          </label>
          {error && <div className="auth-error">{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={sending}>
            {sending ? 'Sending…' : 'Send Message'}
          </button>
        </form>
      )}
    </LegalShell>
  );
}

export function PrivacyPolicyPage({ onNavigate }) {
  return (
    <LegalShell
      eyebrow="LEGAL"
      title="Privacy Policy"
      subtitle="Last updated: December 2026 · What data Planli stores and why."
      onNavigate={onNavigate}
    >
      <p>
        Planli (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;the app&rdquo;) is an independent DSA study planner built and maintained by <strong>Akash</strong>. We collect only what is needed to sync your study plans across devices.
      </p>
      <h3>1. Information we collect</h3>
      <ul>
        <li><strong>Account details:</strong> Email address, display name, or phone number (only if you choose Google Sign-In, Email/Password, or Mobile OTP).</li>
        <li><strong>Study data:</strong> Your plans, weekday availability, pause dates, completed checkboxes, revision stars, personal notes, and optional timer logs.</li>
        <li><strong>Support messages:</strong> Name, email, and message content when you submit the Contact form.</li>
        <li><strong>Preferences:</strong> Light/dark theme and timer toggle are stored locally in your browser&rsquo;s <code>localStorage</code>.</li>
      </ul>
      <h3>2. How we use your data</h3>
      <ul>
        <li>To authenticate you securely and sync your plans between devices.</li>
        <li>To respond to help requests and bug reports submitted via the Contact page.</li>
        <li>To send occasional product updates via email (every email includes an unsubscribe link).</li>
      </ul>
      <h3>3. Infrastructure &amp; security</h3>
      <p>
        Authentication and cloud storage run over HTTPS on Google Firebase. Optional email delivery uses Brevo. We never sell your personal data.
      </p>
      <h3>4. Your controls</h3>
      <p>
        You can export a full JSON backup or delete any study plan inside your Profile tab anytime. To request account deletion, contact us via the{' '}
        <button type="button" className="auth-link" onClick={() => onNavigate('/contact')}>
          Contact page
        </button>
        .
      </p>
    </LegalShell>
  );
}

export function TermsPage({ onNavigate }) {
  return (
    <LegalShell
      eyebrow="LEGAL"
      title="Terms of Service"
      subtitle="Last updated: December 2026 · Simple, transparent terms for using Planli."
      onNavigate={onNavigate}
    >
      <p>
        By accessing or creating an account on Planli, you agree to these terms.
      </p>
      <h3>1. Service scope</h3>
      <p>
        Planli is provided <strong>free of charge</strong> on an &ldquo;as is&rdquo; basis as a personal study planning tool. While we strive for high availability and safe cloud sync, please export periodic JSON backups of your study data.
      </p>
      <h3>2. Independent product</h3>
      <p>
        Planli is not affiliated with, sponsored by, or endorsed by takeUforward (Striver) or LeetCode. Problem links direct you to their respective public platforms.
      </p>
      <h3>3. Acceptable use</h3>
      <p>
        Do not misuse authentication endpoints (such as OTP or contact forms), attempt unauthorized access to other users&rsquo; data, or disrupt the service.
      </p>
      <h3>4. Changes &amp; contact</h3>
      <p>
        We may update features or these terms over time. Questions can be sent through our{' '}
        <button type="button" className="auth-link" onClick={() => onNavigate('/contact')}>
          Contact page
        </button>
        .
      </p>
    </LegalShell>
  );
}

export function NotFoundPage({ onNavigate }) {
  return (
    <div className="public-page">
      <header className="public-topbar">
        <button type="button" className="public-brand-btn" onClick={() => onNavigate('/')}>
          <span className="brand-mark brand-mark-sm">P</span>
          <b>Planli</b>
        </button>
      </header>
      <main className="legal-card not-found-card">
        <span className="hero-eyebrow">ERROR 404</span>
        <h1>Page not found</h1>
        <p className="legal-subtitle">
          That link doesn&rsquo;t exist or may have moved. Head back to Planli to explore the roadmap or sign in.
        </p>
        <div className="not-found-actions">
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('/')}>
            Go to Planli →
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate('/preview')}>
            Preview Roadmap
          </button>
        </div>
      </main>
    </div>
  );
}
