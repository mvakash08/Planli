import React, { useState } from 'react';

export const CONTACT_DETAILS = {
  ownerName: 'Akash MV',
  fullName: 'Muntha Venkata Akash',
  email: 'mv.akash08@gmail.com',
  githubProfile: 'https://github.com/mvakash08',
  githubRepo: 'https://github.com/mvakash08/Planli',
  siteUrl: 'https://planli-study.web.app',
};

export function ContactPage({ user, onBack, onNotify, backLabel = '← Back to My plans' }) {
  const defaultName = user?.displayName || '';
  const defaultEmail = user?.email && !user.email.endsWith('@planli.app') ? user.email : '';

  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [category, setCategory] = useState('Feature Request');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentInfo, setSentInfo] = useState('');

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(CONTACT_DETAILS.email);
      onNotify?.('Email copied to clipboard');
    } catch {
      onNotify?.(`Email: ${CONTACT_DETAILS.email}`);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      onNotify?.('Please fill in your name, email, and message.');
      return;
    }

    setSending(true);
    setSentInfo('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, category, message }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        setSentInfo('Message sent! Akash will get back to you soon.');
        setMessage('');
        onNotify?.('Message sent successfully');
        setSending(false);
        return;
      }

      // Fallback to prefilled mailto if email relay isn't configured on this host
      const subject = encodeURIComponent(`[Planli ${category}] Feedback from ${name.trim()}`);
      const body = encodeURIComponent(`Name: ${name.trim()}\nEmail: ${email.trim()}\nCategory: ${category}\n\n${message.trim()}`);
      window.location.href = `mailto:${CONTACT_DETAILS.email}?subject=${subject}&body=${body}`;
      setSentInfo(`Opening your email app to send directly to ${CONTACT_DETAILS.email}.`);
    } catch {
      const subject = encodeURIComponent(`[Planli ${category}] Feedback from ${name.trim()}`);
      const body = encodeURIComponent(`Name: ${name.trim()}\nEmail: ${email.trim()}\nCategory: ${category}\n\n${message.trim()}`);
      window.location.href = `mailto:${CONTACT_DETAILS.email}?subject=${subject}&body=${body}`;
      setSentInfo(`Opening your email app to send directly to ${CONTACT_DETAILS.email}.`);
    }
    setSending(false);
  }

  return (
    <div className="info-page">
      <div className="topbar">
        <div>
          <div className="eyebrow">SUPPORT · GET IN TOUCH</div>
          <h1>Contact & Feedback</h1>
          <p>Questions, bug reports, feature suggestions, or DSA sheet requests — reach out anytime.</p>
        </div>
        {onBack && (
          <div className="top-actions">
            <button type="button" className="button secondary" onClick={onBack}>
              {backLabel}
            </button>
          </div>
        )}
      </div>

      <div className="info-grid">
        <section className="info-card">
          <div className="info-card-head">
            <div className="contact-avatar">AM</div>
            <div>
              <h2>{CONTACT_DETAILS.ownerName}</h2>
              <p>{CONTACT_DETAILS.fullName} · Creator of Planli</p>
            </div>
          </div>

          <div className="contact-detail-list">
            <div className="contact-detail-item">
              <span>DIRECT EMAIL</span>
              <div className="contact-value-row">
                <a href={`mailto:${CONTACT_DETAILS.email}`}>{CONTACT_DETAILS.email}</a>
                <button type="button" className="button secondary small" onClick={copyEmail}>
                  Copy
                </button>
              </div>
            </div>

            <div className="contact-detail-item">
              <span>GITHUB REPOSITORY</span>
              <div className="contact-value-row">
                <a href={CONTACT_DETAILS.githubRepo} target="_blank" rel="noreferrer">
                  github.com/mvakash08/Planli ↗
                </a>
              </div>
            </div>

            <div className="contact-detail-item">
              <span>DEVELOPER PROFILE</span>
              <div className="contact-value-row">
                <a href={CONTACT_DETAILS.githubProfile} target="_blank" rel="noreferrer">
                  github.com/mvakash08 ↗
                </a>
              </div>
            </div>

            <div className="contact-detail-item">
              <span>TYPICAL RESPONSE TIME</span>
              <p className="contact-muted">Usually within 24–48 hours for bugs, improvements, and feature requests.</p>
            </div>
          </div>
        </section>

        <section className="info-card">
          <h3>Send a message</h3>
          <p className="info-card-sub">
            Share any improvement ideas, UI feedback, or issues you encountered while studying.
          </p>

          <form className="contact-form" onSubmit={handleSubmit}>
            <label className="auth-field">
              <span>Your Name</span>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Akash MV"
                required
              />
            </label>

            <label className="auth-field">
              <span>Your Email</span>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>

            <label className="auth-field">
              <span>Topic</span>
              <select
                className="info-select"
                value={category}
                onChange={e => setCategory(e.target.value)}
              >
                <option value="Feature Request">Feature Request / Improvement</option>
                <option value="Bug Report">Bug Report</option>
                <option value="Study Sheet Request">Study Sheet / Curriculum Request</option>
                <option value="Account & Data">Account & Data Inquiry</option>
                <option value="General">General Question</option>
              </select>
            </label>

            <label className="auth-field">
              <span>Message</span>
              <textarea
                className="info-textarea"
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Tell me what we can improve in Planli…"
                rows={4}
                required
              />
            </label>

            {sentInfo && <div className="info-success-banner">{sentInfo}</div>}

            <button type="submit" className="button primary full" disabled={sending}>
              {sending ? 'Sending…' : 'Send Message →'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage({ onBack, backLabel = '← Back to My plans' }) {
  return (
    <div className="info-page">
      <div className="topbar">
        <div>
          <div className="eyebrow">LEGAL · PRIVACY POLICY</div>
          <h1>Privacy Policy</h1>
          <p>Last updated: November 2026 · How Planli handles and protects your study data.</p>
        </div>
        {onBack && (
          <div className="top-actions">
            <button type="button" className="button secondary" onClick={onBack}>
              {backLabel}
            </button>
          </div>
        )}
      </div>

      <article className="policy-card">
        <section className="policy-section">
          <h3>1. Overview</h3>
          <p>
            Planli ("we", "our", or "the app") is a personal Data Structures &amp; Algorithms (DSA) study planner
            created and maintained by <strong>{CONTACT_DETAILS.fullName} ({CONTACT_DETAILS.ownerName})</strong>.
            This Privacy Policy explains what information is collected when you use Planli at{' '}
            <a href={CONTACT_DETAILS.siteUrl} target="_blank" rel="noreferrer">{CONTACT_DETAILS.siteUrl}</a>,
            how it is used, and the controls you have over your data.
          </p>
        </section>

        <section className="policy-section">
          <h3>2. Information We Collect</h3>
          <ul>
            <li>
              <strong>Account Information:</strong> When you sign in using Google, Email/Username &amp; Password, or
              Mobile OTP, Firebase Authentication stores your basic account identifiers (such as display name, email
              address, or phone number) solely to authenticate your session.
            </li>
            <li>
              <strong>Study Plan Data:</strong> Your created roadmaps, weekly time availability, pause dates,
              completed problem IDs, starred revision items, and personal notes are stored in Google Cloud Firestore
              under your private user account path.
            </li>
            <li>
              <strong>Local UI Preferences:</strong> Non-sensitive interface preferences (such as collapsed sidebar
              state) may be stored in your browser&apos;s <code>localStorage</code> or <code>sessionStorage</code>.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h3>3. How We Use Your Information</h3>
          <ul>
            <li>To authenticate your account and sync your study plans across your devices.</li>
            <li>
              To send an automated login notification and consistency reminder email when you sign in with a valid
              email address.
            </li>
            <li>To respond to feedback, bug reports, or support requests submitted through the Contact page.</li>
          </ul>
          <p>We do <strong>not</strong> sell, rent, or share your personal data with advertisers or data brokers.</p>
        </section>

        <section className="policy-section">
          <h3>4. Third-Party Services</h3>
          <p>Planli relies on trusted infrastructure providers to operate:</p>
          <ul>
            <li><strong>Google Firebase (Authentication &amp; Cloud Firestore):</strong> Manages secure sign-in and cloud plan storage.</li>
            <li><strong>Fast2SMS (when Mobile OTP is used):</strong> Dispatches and verifies one-time SMS login codes.</li>
            <li><strong>Hosting &amp; Email Delivery Providers:</strong> Serves the web application and delivers automated login or contact emails when enabled.</li>
          </ul>
        </section>

        <section className="policy-section">
          <h3>5. Data Portability, Backups &amp; Deletion</h3>
          <ul>
            <li>
              <strong>Export &amp; Import:</strong> You can export all your study plans at any time as a portable JSON
              backup file from the sidebar and re-import them whenever needed.
            </li>
            <li>
              <strong>Plan Deletion:</strong> You can delete any individual study plan directly from the sidebar.
            </li>
            <li>
              <strong>Account Removal:</strong> To request complete deletion of your account and cloud records, email{' '}
              <a href={`mailto:${CONTACT_DETAILS.email}`}>{CONTACT_DETAILS.email}</a>.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h3>6. Security</h3>
          <p>
            All communication with Planli and Firebase services occurs over HTTPS. While no online system can guarantee
            absolute security, we follow standard access-control practices so your study records remain scoped to your
            authenticated account.
          </p>
        </section>

        <section className="policy-section">
          <h3>7. Contact</h3>
          <p>
            If you have questions about this Privacy Policy or your data, contact{' '}
            <strong>{CONTACT_DETAILS.ownerName}</strong> at{' '}
            <a href={`mailto:${CONTACT_DETAILS.email}`}>{CONTACT_DETAILS.email}</a> or via{' '}
            <a href={CONTACT_DETAILS.githubRepo} target="_blank" rel="noreferrer">GitHub</a>.
          </p>
        </section>
      </article>
    </div>
  );
}
