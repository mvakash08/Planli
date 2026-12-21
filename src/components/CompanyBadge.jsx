import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BuildingIcon, ChevronRightIcon } from './Icons';

export default function CompanyBadge({ companies = [], onOpenCompany }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const popRef = useRef(null);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popWidth = 216;
    const estimatedHeight = Math.min(280, 44 + companies.length * 36);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const placeAbove = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    const maxHeight = Math.max(120, Math.min(280, placeAbove ? spaceAbove : spaceBelow));
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popWidth - 12));

    setPos({
      width: popWidth,
      left,
      top: placeAbove ? undefined : rect.bottom + 6,
      bottom: placeAbove ? window.innerHeight - rect.top + 6 : undefined,
      maxHeight,
    });
  }, [companies.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e) {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target) &&
        popRef.current &&
        !popRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    function onScrollOrResize() {
      updatePosition();
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, updatePosition]);

  if (!companies || companies.length === 0) return null;

  const visible = companies.slice(0, 2);
  const overflow = companies.length - visible.length;

  return (
    <span className="co-badge-wrap">
      <button
        ref={triggerRef}
        type="button"
        className={`co-chip ${open ? 'open' : ''}`}
        onClick={e => {
          e.stopPropagation();
          setOpen(v => !v);
        }}
        title={`Asked in: ${companies.map(c => c.name).join(', ')}`}
        aria-expanded={open}
      >
        <span className="co-dots">
          {visible.map(c => (
            <span
              key={c.id}
              className="co-mini-letter"
              style={{ color: c.color, background: c.accentBg, borderColor: `${c.color}44` }}
            >
              {c.short}
            </span>
          ))}
        </span>
        {overflow > 0 && <span className="co-more">+{overflow}</span>}
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={popRef}
            className="co-popover co-popover-portal"
            role="menu"
            style={{
              position: 'fixed',
              width: pos.width,
              left: pos.left,
              top: pos.top,
              bottom: pos.bottom,
              maxHeight: pos.maxHeight,
            }}
            onClick={e => e.stopPropagation()}
          >
            <div className="co-popover-head">
              <BuildingIcon size={13} />
              <span>Asked in ({companies.length})</span>
            </div>
            <div className="co-popover-list">
              {companies.map(c => (
                <button
                  key={c.id}
                  type="button"
                  className="co-popover-item"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    if (onOpenCompany) onOpenCompany(c.id);
                  }}
                >
                  <span
                    className="co-pop-dot"
                    style={{ color: c.color, background: c.accentBg, borderColor: `${c.color}55` }}
                  >
                    {c.short}
                  </span>
                  <span className="co-pop-name">{c.name}</span>
                  <ChevronRightIcon size={13} />
                </button>
              ))}
            </div>
          </div>,
          document.body
        )}
    </span>
  );
}
