import React, { useEffect, useRef, useState } from 'react';
import {
  DownloadIcon,
  LogOutIcon,
  MailIcon,
  MoonIcon,
  RefreshIcon,
  ShieldIcon,
  SunIcon,
  UploadIcon,
} from './Icons.jsx';

function getUserInitials(user) {
  const source = (user?.displayName || user?.email || 'U').trim();
  if (!source) return 'U';
  const clean = source.includes('@') ? source.split('@')[0] : source;
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function ProfileMenu({
  user,
  theme,
  onToggleTheme,
  onExport,
  onImport,
  onOpenSync,
  syncedCount = 0,
  onUnsync,
  onOpenContact,
  onOpenPrivacy,
  onSignOut,
}) {
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Student';
  const secondaryLabel = user?.email || 'Signed in to Planli';
  const showPhoto = Boolean(user?.photoURL) && !avatarFailed;
  const initials = getUserInitials(user);

  function handleAction(callback) {
    setOpen(false);
    if (callback) callback();
  }

  return (
    <div className="profile-menu" ref={menuRef}>
      <button
        type="button"
        className={`profile-trigger ${open ? 'open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open profile and settings menu"
        title={displayName}
      >
        <span className="profile-avatar" aria-hidden="true">
          {showPhoto ? (
            <img
              src={user.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
            />
          ) : (
            <span>{initials}</span>
          )}
        </span>
        <span className="profile-trigger-name">{displayName}</span>
        <svg
          className={`profile-chevron ${open ? 'rotated' : ''}`}
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        style={{ display: 'none' }}
        onChange={(event) => {
          setOpen(false);
          if (onImport) onImport(event);
        }}
      />

      {open && (
        <div className="profile-dropdown" role="menu" aria-label="Account and utilities">
          <div className="profile-dropdown-header">
            <span className="profile-avatar lg" aria-hidden="true">
              {showPhoto ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <span>{initials}</span>
              )}
            </span>
            <div className="profile-dropdown-identity">
              <strong>{displayName}</strong>
              <small title={secondaryLabel}>{secondaryLabel}</small>
            </div>
          </div>

          <div className="profile-dropdown-divider" />

          <div className="profile-dropdown-group">
            <span className="profile-group-label">Preferences &amp; Backups</span>
            {onOpenSync && (
              <button
                type="button"
                role="menuitem"
                className="profile-menu-item"
                onClick={() => handleAction(onOpenSync)}
              >
                <span className="profile-menu-icon"><RefreshIcon /></span>
                <span className="profile-menu-text">Sync LeetCode / TUF</span>
              </button>
            )}
            {onUnsync && syncedCount > 0 && (
              <button
                type="button"
                role="menuitem"
                className="profile-menu-item danger"
                onClick={() => handleAction(onUnsync)}
              >
                <span className="profile-menu-icon"><RefreshIcon /></span>
                <span className="profile-menu-text">Unsync LC / TUF ({syncedCount})</span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className="profile-menu-item"
              onClick={() => {
                if (onToggleTheme) onToggleTheme();
              }}
            >
              <span className="profile-menu-icon">
                {theme === 'light' ? <MoonIcon /> : <SunIcon />}
              </span>
              <span className="profile-menu-text">
                {theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              </span>
              <span className="profile-theme-pill">
                {theme === 'light' ? 'Light' : 'Dark'}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              className="profile-menu-item"
              onClick={() => handleAction(onExport)}
            >
              <span className="profile-menu-icon"><DownloadIcon /></span>
              <span className="profile-menu-text">Export backup (.json)</span>
            </button>

            <button
              type="button"
              role="menuitem"
              className="profile-menu-item"
              onClick={() => {
                if (fileInputRef.current) {
                  fileInputRef.current.value = '';
                  fileInputRef.current.click();
                }
              }}
            >
              <span className="profile-menu-icon"><UploadIcon /></span>
              <span className="profile-menu-text">Import backup (.json)</span>
            </button>
          </div>

          <div className="profile-dropdown-divider" />

          <div className="profile-dropdown-group">
            <span className="profile-group-label">Support &amp; Legal</span>
            <button
              type="button"
              role="menuitem"
              className="profile-menu-item"
              onClick={() => handleAction(onOpenContact)}
            >
              <span className="profile-menu-icon"><MailIcon /></span>
              <span className="profile-menu-text">Contact &amp; Feedback</span>
            </button>

            <button
              type="button"
              role="menuitem"
              className="profile-menu-item"
              onClick={() => handleAction(onOpenPrivacy)}
            >
              <span className="profile-menu-icon"><ShieldIcon /></span>
              <span className="profile-menu-text">Privacy Policy</span>
            </button>
          </div>

          <div className="profile-dropdown-divider" />

          <button
            type="button"
            role="menuitem"
            className="profile-menu-item danger"
            onClick={() => handleAction(onSignOut)}
          >
            <span className="profile-menu-icon"><LogOutIcon /></span>
            <span className="profile-menu-text">Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
}
