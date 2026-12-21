import React, { useEffect, useState } from 'react';
import {
  CloseIcon,
  CopyIcon,
  LeetCodeIcon,
  YouTubeIcon,
  TufIcon,
  CodeIcon,
  BuildingIcon,
} from './Icons';

const LANG_LABELS = {
  cpp: 'C++',
  java: 'Java',
  python: 'Python',
};

export default function QuestionDrawer({ item, companies = [], onClose, onOpenCompany, onCopyNotify }) {
  const langs = Object.keys(item?.solutions || {}).filter(k => Boolean(item.solutions[k]));
  const [activeLang, setActiveLang] = useState(langs[0] || 'cpp');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const available = Object.keys(item?.solutions || {}).filter(k => Boolean(item.solutions[k]));
    if (available.length) setActiveLang(available[0]);
    setCopied(false);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = e => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  const code = item.solutions?.[activeLang] || '';
  const isMatched = (item.matchedTaskIds?.length || 0) > 0;

  async function handleCopy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (onCopyNotify) onCopyNotify('Code copied to clipboard');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      if (onCopyNotify) onCopyNotify('Could not copy automatically');
    }
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="q-drawer" role="dialog" aria-modal="true" aria-label={item.title} onClick={e => e.stopPropagation()}>
        <div className="q-drawer-head">
          <div className="q-drawer-meta-top">
            {item.topic && <span className="pill pill-indigo">{item.topic}</span>}
            {isMatched ? (
              <span className="pill pill-green">In Striver Sheet</span>
            ) : item.leetcodeUrl ? (
              <span className="pill pill-amber">LeetCode</span>
            ) : (
              <span className="pill pill-muted">PDF Guide Only</span>
            )}
            {item.leetcodeNumber && <span className="pill pill-subtle">LC #{item.leetcodeNumber}</span>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close reader">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="q-drawer-body">
          <h2 className="q-drawer-title">{item.title}</h2>
          {item.originalTitle && item.originalTitle !== item.title && (
            <p className="q-drawer-orig">PDF heading: {item.originalTitle}</p>
          )}

          {companies.length > 0 && (
            <div className="q-drawer-companies">
              <span className="q-section-label">
                <BuildingIcon size={12} /> ASKED IN
              </span>
              <div className="q-co-pills">
                {companies.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    className="q-co-pill"
                    style={{ color: c.color, background: c.accentBg, borderColor: `${c.color}44` }}
                    onClick={() => {
                      onClose();
                      if (onOpenCompany) onOpenCompany(c.id);
                    }}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(item.leetcodeUrl || item.youtubeUrl || item.tufSheetUrl) && (
            <div className="q-ext-links">
              {item.leetcodeUrl && (
                <a href={item.leetcodeUrl} target="_blank" rel="noreferrer" className="ext-chip">
                  <LeetCodeIcon />
                  <span>Open on LeetCode ↗</span>
                </a>
              )}
              {item.youtubeUrl && (
                <a href={item.youtubeUrl} target="_blank" rel="noreferrer" className="ext-chip">
                  <YouTubeIcon />
                  <span>Watch Video ↗</span>
                </a>
              )}
              {item.tufSheetUrl && (
                <a href={item.tufSheetUrl} target="_blank" rel="noreferrer" className="ext-chip">
                  <TufIcon />
                  <span>Striver Sheet ↗</span>
                </a>
              )}
            </div>
          )}

          {item.description && (
            <section className="q-section">
              <span className="q-section-label">PROBLEM STATEMENT</span>
              <div className="q-prose">{item.description}</div>
            </section>
          )}

          {item.explanation && (
            <section className="q-section">
              <span className="q-section-label">APPROACH &amp; EXPLANATION</span>
              <div className="q-prose">{item.explanation}</div>
            </section>
          )}

          {(item.timeComplexity || item.spaceComplexity) && (
            <div className="q-complexity-row">
              {item.timeComplexity && (
                <div className="q-cx-card">
                  <span>TIME</span>
                  <b>{item.timeComplexity}</b>
                </div>
              )}
              {item.spaceComplexity && (
                <div className="q-cx-card">
                  <span>SPACE</span>
                  <b>{item.spaceComplexity}</b>
                </div>
              )}
            </div>
          )}

          {langs.length > 0 ? (
            <section className="q-section">
              <div className="q-code-head">
                <div className="q-lang-tabs" role="tablist">
                  {langs.map(lang => (
                    <button
                      key={lang}
                      type="button"
                      role="tab"
                      aria-selected={activeLang === lang}
                      className={`q-lang-tab ${activeLang === lang ? 'active' : ''}`}
                      onClick={() => setActiveLang(lang)}
                    >
                      <CodeIcon size={13} />
                      <span>{LANG_LABELS[lang] || lang}</span>
                    </button>
                  ))}
                </div>
                <button type="button" className="q-copy-btn" onClick={handleCopy}>
                  <CopyIcon size={13} />
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="q-code-block">
                <code>{code}</code>
              </pre>
            </section>
          ) : item.codeIsImage ? (
            <section className="q-section">
              <div className="q-image-note">
                <b>Code snippet stored as an image in the source PDF</b>
                <p>
                  This TCS PYQ PDF embeds code screenshots instead of selectable text. Use the approach &amp; complexity above, or click Open on LeetCode if matched.
                </p>
              </div>
            </section>
          ) : null}

          <p className="q-disclaimer">
            Content extracted from your uploaded PYQ study PDF guide for personal prep.
          </p>
        </div>
      </aside>
    </div>
  );
}
