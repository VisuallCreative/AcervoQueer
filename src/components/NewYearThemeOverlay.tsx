import { useEffect, useMemo, useState } from 'react';
import {
  buildFireworkBursts,
  buildNewYearConfetti,
  buildNewYearLights,
  loadNewYearPreference,
  saveNewYearPreference,
} from '../utils/newYearTheme';

const NEW_YEAR_EVENT = 'acervo-newyear-toggle';

export function useNewYearEffectsEnabled(): [boolean, () => void] {
  const [enabled, setEnabled] = useState<boolean>(() => loadNewYearPreference());

  useEffect(() => {
    const onToggle = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') {
        setEnabled(detail);
      } else {
        setEnabled(loadNewYearPreference());
      }
    };
    window.addEventListener(NEW_YEAR_EVENT, onToggle);
    return () => window.removeEventListener(NEW_YEAR_EVENT, onToggle);
  }, []);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    saveNewYearPreference(next);
    window.dispatchEvent(new CustomEvent(NEW_YEAR_EVENT, { detail: next }));
  };

  return [enabled, toggle];
}

export function NewYearCelebrationOverlay() {
  const [enabled] = useNewYearEffectsEnabled();
  const particles = useMemo(() => buildNewYearConfetti(30), []);
  const bursts = useMemo(() => buildFireworkBursts(), []);

  if (!enabled) return null;

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-none overflow-hidden select-none"
      aria-hidden="true"
    >
      {bursts.map((burst) => (
        <span
          key={`burst-${burst.id}`}
          className="newyear-burst"
          style={{
            top: `${burst.topPct}%`,
            left: `${burst.leftPct}%`,
            width: `${burst.sizePx}px`,
            height: `${burst.sizePx}px`,
            animationDuration: `${burst.durationSec}s`,
            animationDelay: `${burst.delaySec}s`,
            ['--burst-color' as string]: burst.color,
            ['--burst-glow' as string]: burst.glow,
          }}
        >
          <span className="newyear-burst-ring" />
        </span>
      ))}

      {particles.map((item) => {
        if (item.kind === 'sparkle') {
          return (
            <svg
              key={item.id}
              viewBox="0 0 16 16"
              fill="none"
              className="newyear-sparkle"
              style={{
                left: `${item.leftPct}%`,
                width: `${item.widthPx}px`,
                height: `${item.heightPx}px`,
                color: item.color,
                opacity: item.opacity,
                animationDuration: `${item.durationSec}s`,
                animationDelay: `${item.delaySec}s`,
                ['--ny-drift' as string]: `${item.driftPx}px`,
                ['--ny-rot' as string]: `${item.rotateDeg}deg`,
              }}
            >
              <path
                d="M8 0.5L9.4 6.6L15.5 8L9.4 9.4L8 15.5L6.6 9.4L0.5 8L6.6 6.6L8 0.5Z"
                fill="currentColor"
              />
            </svg>
          );
        }

        return (
          <span
            key={item.id}
            className="newyear-confetti"
            style={{
              left: `${item.leftPct}%`,
              width: `${item.widthPx}px`,
              height: `${item.heightPx}px`,
              backgroundColor: item.color,
              borderRadius: item.kind === 'dot' ? '9999px' : '2px',
              boxShadow: `0 0 6px ${item.color}88`,
              opacity: item.opacity,
              animationDuration: `${item.durationSec}s`,
              animationDelay: `${item.delaySec}s`,
              ['--ny-drift' as string]: `${item.driftPx}px`,
              ['--ny-rot' as string]: `${item.rotateDeg}deg`,
            }}
          />
        );
      })}
    </div>
  );
}

export function NewYearLightsBar({ count = 24 }: { count?: number }) {
  const lights = useMemo(() => buildNewYearLights(count), [count]);

  return (
    <div
      className="relative h-3 w-full flex items-start justify-between px-4 sm:px-7 overflow-hidden pointer-events-none"
      aria-hidden="true"
    >
      <div className="absolute top-[1px] left-4 right-4 sm:left-7 sm:right-7 h-[1px] bg-gradient-to-r from-amber-200/20 via-yellow-100/60 to-amber-300/25" />
      {lights.map((light) => (
        <span
          key={light.id}
          className={`newyear-bulb shrink-0 ${light.id % 2 === 1 ? 'hidden sm:inline-flex' : 'inline-flex'}`}
          style={{
            backgroundColor: light.color,
            boxShadow: `0 0 9px 1.5px ${light.glow}`,
            animationDuration: `${light.durationSec}s`,
            animationDelay: `${light.delaySec}s`,
          }}
        />
      ))}
    </div>
  );
}

export function NewYearSparkleAccent({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M11 2L12.7 8.3L19 10L12.7 11.7L11 18L9.3 11.7L3 10L9.3 8.3L11 2Z"
        fill="#fde68a"
      />
      <path
        d="M19.5 14L20.3 16.7L23 17.5L20.3 18.3L19.5 21L18.7 18.3L16 17.5L18.7 16.7L19.5 14Z"
        fill="#fff8e7"
      />
      <circle cx="5.2" cy="18.2" r="1.15" fill="#f5c451" />
    </svg>
  );
}
