import React, { useState } from 'react';
import { apiUrl } from '../lib/apiBase';

export function ContactPage({ onBack, onNotify, backLabel = '← Back to My plans' }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('Feature Request');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentInfo, setSentInfo] = useState('');
  const [sentError, setSentError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      onNotify?.('Please fill in your name, email, and message.');
      return;
    }

    setSending(true);
    setSentInfo('');
    setSentError('');
    try {
      const res = await fetch(apiUrl('/api/contact'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, category, message }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        setSentInfo('Message sent! The developer will get back to you soon.');
        setMessage('');
        onNotify?.('Message sent successfully');
      } else {
        setSentError(
          data.error ||
          'Direct message relay is not active on this host right now. Please try again later.'
        );
      }
    } catch {
      setSentError('Unable to reach the contact service right now. Please try again in a moment.');
    }
    setSending(false);
  }

  return (
    <div className="info-page">
      <div className="topbar">
        <div>
          <div className="eyebrow">SUPPORT · GET IN TOUCH</div>
          <h1>Contact &amp; Feedback</h1>
          <p>Questions, bug reports, feature suggestions, or study sheet requests — reach the developer directly.</p>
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
            <div className="contact-avatar" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="16 18 22 12 16 6" />
                <polyline points="8 6 2 12 8 18" />
              </svg>
            </div>
            <div>
              <h2>Developer</h2>
              <p>Creator &amp; Maintainer of Planli</p>
            </div>
          </div>

          <div className="contact-detail-list">
            <div className="contact-detail-item">
              <span>HOW TO REACH THE DEVELOPER</span>
              <p className="contact-muted">
                Enter your email and feedback in the form on this page. Your message is routed securely to the developer without exposing personal contact details.
              </p>
            </div>

            <div className="contact-detail-item">
              <span>ACCOUNT &amp; DATA REQUESTS</span>
              <p className="contact-muted">
                Need help with data export, plan recovery, or account deletion? Select &ldquo;Account &amp; Data Inquiry&rdquo; in the topic menu.
              </p>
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
                placeholder="Your name"
                required
              />
            </label>

            <label className="auth-field">
              <span>Your Email</span>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="Add your email here"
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
                <option value="Account & Data">Account &amp; Data Inquiry</option>
                <option value="General">General Question</option>
              </select>
            </label>

            <label className="auth-field">
              <span>Message</span>
              <textarea
                className="info-textarea"
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Tell the developer what we can improve in Planli…"
                rows={4}
                required
              />
            </label>

            {sentInfo && <div className="info-success-banner">{sentInfo}</div>}
            {sentError && <div className="auth-error">{sentError}</div>}

            <button type="submit" className="button primary full" disabled={sending}>
              {sending ? 'Sending…' : 'Send Message →'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage({ onBack, onOpenContact, backLabel = '← Back to My plans' }) {
  return (
    <div className="info-page">
      <div className="topbar">
        <div>
          <div className="eyebrow">LEGAL · PRIVACY POLICY</div>
          <h1>Privacy Policy</h1>
          <p>Last updated: December 2026 · How Planli handles and protects your study data.</p>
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
            Planli (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;the app&rdquo;) is a personal Data Structures &amp; Algorithms (DSA) study planner
            built and maintained by <strong>the Planli Developer</strong>. This Privacy Policy explains what information
            is collected when you use Planli, how it is used, and the controls you have over your data.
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
              completed problem IDs, starred revision items, personal notes, and any linked LeetCode or
              TakeUForward handles you choose to extract/sync are stored in Google Cloud Firestore under
              your user account path.
            </li>
            <li>
              <strong>Local UI Preferences:</strong> Non-sensitive interface preferences (such as theme mode and collapsed sidebar
              state) may be stored in your browser&apos;s <code>localStorage</code> or <code>sessionStorage</code>.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h3>3. How We Use Your Information</h3>
          <ul>
            <li>To authenticate your account and sync your study plans across your devices.</li>
            <li>
              To send an automated welcome email when you sign in for the first time with a valid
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
            <li><strong>Hosting &amp; Email Delivery Providers:</strong> Serves the web application and delivers automated welcome or contact emails when enabled.</li>
          </ul>
        </section>

        <section className="policy-section">
          <h3>5. Data Portability, Backups &amp; Deletion</h3>
          <ul>
            <li>
              <strong>Export &amp; Import:</strong> You can export all your study plans at any time as a portable JSON
              backup file from Settings and re-import them whenever needed.
            </li>
            <li>
              <strong>Plan Deletion:</strong> You can delete any individual study plan directly from the sidebar.
            </li>
            <li>
              <strong>Account Removal:</strong> To request complete deletion of your account and cloud records, submit a
              request to the developer via the{' '}
              {onOpenContact ? (
                <button type="button" className="auth-link" onClick={onOpenContact}>
                  Contact page
                </button>
              ) : (
                'Contact page'
              )}.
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
            If you have questions about this Privacy Policy or your data, please reach out to the{' '}
            <strong>Developer</strong> through the{' '}
            {onOpenContact ? (
              <button type="button" className="auth-link" onClick={onOpenContact}>
                Contact page
              </button>
            ) : (
              'Contact page'
            )}.
          </p>
        </section>
      </article>
    </div>
  );
}
