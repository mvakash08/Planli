// Lightweight, safe event tracking helper for Planli.
// Supports Google Analytics 4 (gtag) and Plausible automatically when loaded,
// and never throws when no analytics tag or ad-blocker is active.

const GA_ID = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_GA_MEASUREMENT_ID : '';

export function initAnalytics() {
  if (typeof window === 'undefined' || !GA_ID || document.getElementById('planli-ga-script')) return;
  const s = document.createElement('script');
  s.id = 'planli-ga-script';
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(s);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { anonymize_ip: true });
}

/**
 * Tracks named conversion & activation events:
 *  - signup_start
 *  - sign_up ({ method: 'email' | 'google' | 'otp' })
 *  - login ({ method: 'email' | 'google' | 'otp' })
 *  - login_error ({ method, code })
 *  - first_plan_created ({ sheet_type })
 *  - preview_open
 *  - password_reset_request
 */
export function trackEvent(eventName, params = {}) {
  if (typeof window === 'undefined') return;
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }
    if (typeof window.plausible === 'function') {
      window.plausible(eventName, { props: params });
    }
    if (import.meta.env?.DEV) {
      // Helpful during local verification only
      console.debug('[analytics]', eventName, params);
    }
  } catch {
    // never disrupt user flow
  }
}

export function trackPageView(path) {
  if (typeof window === 'undefined') return;
  try {
    if (typeof window.gtag === 'function' && GA_ID) {
      window.gtag('event', 'page_view', { page_path: path });
    }
  } catch {
    // ignore
  }
}
