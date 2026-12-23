import { useEffect, useMemo, useState } from 'react';
import {
  buildFairyLights,
  buildSnowflakes,
  loadSnowPreference,
  saveSnowPreference,
} from '../utils/christmasTheme';

const SNOW_EVENT = 'acervo-snow-toggle';

export function useSnowEnabled(): [boolean, () => void] {
  const [enabled, setEnabled] = useState<boolean>(() => loadSnowPreference());

  useEffect(() => {
    const onToggle = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') {
        setEnabled(detail);
      } else {
        setEnabled(loadSnowPreference());
      }
    };
    window.addEventListener(SNOW_EVENT, onToggle);
    return () => window.removeEventListener(SNOW_EVENT, onToggle);
  }, []);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    saveSnowPreference(next);
    window.dispatchEvent(new CustomEvent(SNOW_EVENT, { detail: next }));
  };

  return [enabled, toggle];
}

export function ChristmasSnowfall() {
  const [enabled] = useSnowEnabled();
  const flakes = useMemo(() => buildSnowflakes(32), []);

  if (!enabled) return null;

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-none overflow-hidden select-none"
      aria-hidden="true"
    >
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className="christmas-flake"
          style={{
            left: `${flake.leftPct}%`,
            width: `${flake.sizePx}px`,
            height: `${flake.sizePx}px`,
            opacity: flake.opacity,
            animationDuration: `${flake.durationSec}s`,
            animationDelay: `${flake.delaySec}s`,
            ['--snow-drift' as string]: `${flake.driftPx}px`,
          }}
        />
      ))}
    </div>
  );
}

export function ChristmasLightsBar({ count = 24 }: { count?: number }) {
  const lights = useMemo(() => buildFairyLights(count), [count]);

  return (
    <div
      className="relative h-3 w-full flex items-start justify-between px-4 sm:px-7 overflow-hidden pointer-events-none"
      aria-hidden="true"
    >
      <div className="absolute top-[1px] left-4 right-4 sm:left-7 sm:right-7 h-[1px] bg-gradient-to-r from-rose-400/35 via-amber-200/45 to-emerald-400/35" />
      {lights.map((light) => (
        <span
          key={light.id}
          className={`christmas-bulb shrink-0 ${light.id % 2 === 1 ? 'hidden sm:inline-flex' : 'inline-flex'}`}
          style={{
            backgroundColor: light.color,
            boxShadow: `0 0 8px 1px ${light.glow}`,
            animationDuration: `${light.durationSec}s`,
            animationDelay: `${light.delaySec}s`,
          }}
        />
      ))}
    </div>
  );
}

export function SantaHatAccent({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M3 14.5C3.8 7.6 8.9 3.2 14.7 3.8C18.2 4.1 20.6 6.4 21 9.5C19.6 8.3 17.8 7.6 15.8 7.9C13.8 8.2 12.1 9.8 11.4 12.2L3 14.5Z"
        fill="#e11d48"
      />
      <path
        d="M15.8 7.9C17.8 7.6 19.6 8.3 21 9.5"
        stroke="#fb7185"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      <circle cx="20.8" cy="10.1" r="2.2" fill="#f8fafc" />
      <rect
        x="1.8"
        y="13.2"
        width="12.2"
        height="3.4"
        rx="1.7"
        transform="rotate(-10 1.8 13.2)"
        fill="#f8fafc"
      />
    </svg>
  );
}
