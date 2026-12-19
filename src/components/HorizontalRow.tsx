import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HorizontalRowProps {
  children: ReactNode;
  ariaLabel?: string;
  gapClass?: string;
}

export function HorizontalRow({
  children,
  ariaLabel,
  gapClass = 'gap-3.5 sm:gap-4',
}: HorizontalRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    updateScrollState();

    const onScroll = () => updateScrollState();
    el.addEventListener('scroll', onScroll, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateScrollState);
      resizeObserver.observe(el);
    }
    window.addEventListener('resize', updateScrollState);

    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateScrollState);
      resizeObserver?.disconnect();
    };
  }, [updateScrollState, children]);

  const scrollByDirection = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <div className="relative group/row">
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByDirection(-1)}
          aria-label="Rolar para a esquerda"
          className="hidden md:flex absolute -left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full items-center justify-center bg-[#061024]/88 backdrop-blur-xl border border-sky-200/25 text-[#f4f7fb] shadow-[0_14px_30px_-10px_rgba(2,6,23,0.9)] hover:bg-[#0d1f42] hover:border-sky-300/50 transition-all"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>
      )}

      <div
        ref={scrollerRef}
        role="region"
        aria-label={ariaLabel}
        className={`flex ${gapClass} overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pt-3 pb-5 -mt-3 -mb-1 -mx-1 px-1`}
      >
        {children}
      </div>

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByDirection(1)}
          aria-label="Rolar para a direita"
          className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full items-center justify-center bg-[#061024]/88 backdrop-blur-xl border border-sky-200/25 text-[#f4f7fb] shadow-[0_14px_30px_-10px_rgba(2,6,23,0.9)] hover:bg-[#0d1f42] hover:border-sky-300/50 transition-all"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
