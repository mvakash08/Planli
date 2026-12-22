import React, { useEffect, useId, useState } from 'react';

/**
 * Circular liquid-fill progress orb that smoothly animates from 0% up to `value`
 * whenever the dashboard opens or `resetKey` changes.
 */
export function LiquidProgressCircle({
  value = 0,
  tone = 'blue', // 'blue' | 'green'
  size = 112,
  resetKey = '',
}) {
  const target = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const [fillPct, setFillPct] = useState(0);
  const [displayNum, setDisplayNum] = useState(0);
  const uid = useId().replace(/:/g, '');

  // Reset to 0 when opened or plan changes, then animate smoothly up to target
  useEffect(() => {
    setFillPct(0);
    setDisplayNum(0);

    const startTimer = window.setTimeout(() => {
      setFillPct(target);
    }, 60);

    let rafId = 0;
    const duration = 950;
    const startTime = performance.now() + 60;

    function tick(now) {
      if (now < startTime) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayNum(Math.round(target * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    }

    rafId = requestAnimationFrame(tick);

    return () => {
      window.clearTimeout(startTimer);
      cancelAnimationFrame(rafId);
    };
  }, [target, resetKey]);

  const isGreen = tone === 'green';
  const liquidTop = isGreen ? '#4df0a4' : '#73b3ff';
  const liquidBottom = isGreen ? '#159c61' : '#2663e0';
  const backWaveColor = isGreen ? 'rgba(39, 196, 125, 0.42)' : 'rgba(67, 136, 255, 0.42)';
  const ringStroke = target === 100
    ? '#34d399'
    : isGreen
      ? 'rgba(39, 196, 125, 0.45)'
      : 'rgba(84, 146, 255, 0.45)';

  // Visual Y offset inside a 100x100 SVG viewBox:
  // 100 = bottom (0%), 0 = top (100%). Keep a tiny 3px ripple at 0% so the orb feels alive.
  const translateY = fillPct === 0 ? 96 : Math.max(-2, 100 - fillPct);

  return (
    <div
      className={`liquid-orb ${isGreen ? 'orb-green' : 'orb-blue'} ${target === 100 ? 'orb-complete' : ''}`}
      style={{ width: size, height: size }}
      aria-label={`${target}% completed`}
    >
      <svg viewBox="0 0 100 100" className="liquid-orb-svg" aria-hidden="true">
        <defs>
          <clipPath id={`orb-clip-${uid}`}>
            <circle cx="50" cy="50" r="44" />
          </clipPath>
          <linearGradient id={`orb-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={liquidTop} />
            <stop offset="100%" stopColor={liquidBottom} />
          </linearGradient>
          <radialGradient id={`orb-bg-${uid}`} cx="35%" cy="28%" r="75%">
            <stop offset="0%" style={{ stopColor: 'var(--orb-bg-1, #1b2030)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--orb-bg-2, #0b0d14)' }} />
          </radialGradient>
        </defs>

        {/* Inner 3D reservoir */}
        <circle cx="50" cy="50" r="44" fill={`url(#orb-bg-${uid})`} />

        {/* Rising dual liquid waves clipped inside the orb */}
        <g clipPath={`url(#orb-clip-${uid})`}>
          <g
            className="liquid-rise-group"
            style={{ transform: `translateY(${translateY}px)` }}
          >
            {/* Back slower wave */}
            <path
              className="liquid-wave-back"
              d="M -100 4 Q -75 -3 -50 4 T 0 4 T 50 4 T 100 4 T 150 4 T 200 4 L 200 120 L -100 120 Z"
              fill={backWaveColor}
            />
            {/* Front brighter wave */}
            <path
              className="liquid-wave-front"
              d="M -100 6 Q -75 12 -50 6 T 0 6 T 50 6 T 100 6 T 150 6 T 200 6 L 200 120 L -100 120 Z"
              fill={`url(#orb-fill-${uid})`}
            />
          </g>

          {/* Subtle glass highlight arc */}
          <path
            d="M 21 36 A 34 34 0 0 1 56 17"
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>

        {/* Crisp glass outer ring */}
        <circle
          cx="50"
          cy="50"
          r="45.5"
          fill="none"
          stroke={ringStroke}
          strokeWidth="1.6"
        />
      </svg>

      <div className="liquid-orb-readout">
        <strong>{displayNum}<span>%</span></strong>
      </div>
    </div>
  );
}

/**
 * Subtle 3D perspective & spotlight hover card for dashboard bento tiles.
 */
export function TiltCard({ className = '', children }) {
  const [style, setStyle] = useState({});

  function handleMove(e) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * 6;
    const rotateX = (0.5 - py) * 6;
    setStyle({
      transform: `perspective(800px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-1px)`,
      '--spot-x': `${Math.round(px * 100)}%`,
      '--spot-y': `${Math.round(py * 100)}%`,
    });
  }

  function handleLeave() {
    setStyle({});
  }

  return (
    <div
      className={`tilt-card ${className}`}
      style={style}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {children}
    </div>
  );
}
