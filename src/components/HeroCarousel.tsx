import { useEffect, useMemo, useState } from 'react';
import { getClipPath } from '../utils/clipSlug';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { ClipItem } from '../types';
import { getContentWarningBadge, hasContentWarning } from '../utils/contentWarning';
import { resolvePosterSrc } from '../utils/posterCache';
import { shuffleItems } from '../utils/watchHistory';

interface HeroCarouselProps {
  clips: ClipItem[];
}

export function HeroCarousel({ clips }: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const slides = useMemo(() => {
    if (clips.length === 0) return [];
    return shuffleItems(clips).slice(0, 8);
  }, [clips]);

  useEffect(() => {
    setActiveIndex(0);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [slides.length, paused]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  if (slides.length === 0) {
    return (
      <section
        aria-label="Acervo Queer"
        className="max-w-7xl mx-auto mt-5 relative rounded-[2rem] overflow-hidden border border-sky-200/[0.16] shadow-[0_32px_90px_-28px_rgba(2,6,23,0.94),0_14px_48px_-20px_rgba(37,99,235,0.38)] h-[240px] sm:h-[310px] lg:h-[360px] flex items-center justify-center bg-gradient-to-br from-[#07142e] via-[#050a18] to-[#0a1d42]"
      >
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_62%_58%_at_50%_50%,rgba(56,189,248,0.18),transparent_72%)]"
          aria-hidden="true"
        />
        <div
          className="absolute top-0 left-9 right-9 h-[2px] spectrum-rule opacity-90 rounded-full z-10"
          aria-hidden="true"
        />
        <h1 className="relative z-10 px-6 text-center font-display font-extrabold uppercase tracking-[0.08em] text-4xl sm:text-6xl lg:text-7xl leading-none bg-gradient-to-b from-white via-[#eef6ff] to-[#93c5fd] bg-clip-text text-transparent drop-shadow-[0_10px_30px_rgba(56,189,248,0.28)] select-none">
          ACERVO QUEER
        </h1>
      </section>
    );
  }

  return (
    <section
      aria-label="Carrossel de filmes e séries"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="max-w-7xl mx-auto mt-5 relative rounded-[2rem] overflow-hidden border border-sky-200/[0.16] shadow-[0_32px_90px_-28px_rgba(2,6,23,0.94),0_14px_48px_-20px_rgba(37,99,235,0.38)] h-[340px] sm:h-[440px] lg:h-[500px] bg-[#061024]"
    >
      <div
        className="absolute top-0 left-9 right-9 h-[2px] spectrum-rule opacity-90 rounded-full z-20"
        aria-hidden="true"
      />

      {slides.map((clip, index) => {
        const active = index === activeIndex;
        const isNext = slides.length > 1 && index === (activeIndex + 1) % slides.length;
        const shouldRenderPoster = active || isNext;
        const typeLabel = clip.productionType === 'serie' ? 'Série' : 'Filme';
        const showWarning = hasContentWarning(clip.contentWarning);
        const warningBadge = getContentWarningBadge(clip.contentWarning);
        const resolvedPoster = shouldRenderPoster ? resolvePosterSrc(clip.posterUrl) : undefined;
        return (
          <div
            key={clip.id}
            aria-hidden={!active}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${
              active ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
            }`}
          >
            {resolvedPoster && !failedImages[clip.id] ? (
              <img
                src={resolvedPoster}
                alt={clip.title}
                decoding="async"
                fetchPriority={active ? 'high' : 'low'}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [clip.id]: true }))
                }
                className={`w-full h-full object-cover object-center ${
                  showWarning ? 'blur-[6px] scale-[1.04] brightness-95' : ''
                }`}
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#07142e] via-[#050a18] to-[#0a1d42] relative"
                aria-hidden="true"
              >
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_58%_at_50%_46%,rgba(56,189,248,0.18),transparent_72%)]" />
                <span className="relative z-10 px-6 text-center font-display font-extrabold uppercase tracking-[0.08em] text-4xl sm:text-6xl lg:text-7xl leading-none bg-gradient-to-b from-white via-[#eef6ff] to-[#93c5fd] bg-clip-text text-transparent opacity-90 select-none">
                  ACERVO QUEER
                </span>
              </div>
            )}
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#050811]/95 via-[#071636]/35 to-transparent"
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#050811]/70 via-transparent to-transparent"
              aria-hidden="true"
            />

            <div className="absolute bottom-0 left-0 right-0 p-6 pb-11 sm:p-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#7dd3fc] mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    {typeLabel}
                    {clip.seasonEpisode ? ` · ${clip.seasonEpisode}` : ''}
                    {clip.year ? ` · ${clip.year}` : ''}
                  </span>
                  {warningBadge && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0a1020]/75 border border-rose-300/35 text-[10px] font-semibold text-rose-100">
                      <AlertTriangle className="w-3 h-3 text-rose-300 shrink-0" aria-hidden="true" />
                      {warningBadge}
                    </span>
                  )}
                </p>
                <h1 className="font-serif text-3xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight line-clamp-2 drop-shadow-lg">
                  {clip.title}
                </h1>
              </div>

              <Link
                to={getClipPath(clip, clips)}
                tabIndex={active ? 0 : -1}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_12px_28px_-10px_rgba(56,189,248,0.6)] hover:bg-white hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0 w-fit"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                Assistir
              </Link>
            </div>
          </div>
        );
      })}

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Slide anterior"
            className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full items-center justify-center bg-[#061024]/65 backdrop-blur-md border border-sky-200/20 text-[#f4f7fb] hover:bg-[#061024]/90 hover:border-[#38bdf8]/60 transition-all"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Próximo slide"
            className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full items-center justify-center bg-[#061024]/65 backdrop-blur-md border border-sky-200/20 text-[#f4f7fb] hover:bg-[#061024]/90 hover:border-[#38bdf8]/60 transition-all"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>

          <div
            className="absolute bottom-3.5 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5"
            role="tablist"
            aria-label="Selecionar destaque"
          >
            {slides.map((slide, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`Ver ${slide.title}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    isCurrent
                      ? 'w-7 bg-[#38bdf8]'
                      : 'w-1.5 bg-white/40 hover:bg-white/75'
                  }`}
                />
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
