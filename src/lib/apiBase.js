// Resolves backend API origin cleanly across local dev, Vercel, and Firebase Hosting
const DEFAULT_API_ORIGIN = 'https://planli-web.vercel.app';

export function apiUrl(path) {
  const envBase = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_BASE : '';
  if (envBase) return `${envBase.replace(/\/+$/, '')}${path}`;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.vercel.app')) {
      return path;
    }
  }
  return `${DEFAULT_API_ORIGIN}${path}`;
}
