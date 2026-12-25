import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Play, X } from 'lucide-react';
import { ClipItem } from '../types';
import { formatAudioSummary } from '../utils/audioOptions';
import {
  getContentWarningBadge,
  getContentWarningDescription,
  hasContentWarning,
} from '../utils/contentWarning';
import { useCatalog } from '../context/CatalogContext';
import { getClipPath } from '../utils/clipSlug';
import { PosterImage } from './PosterImage';
import { ShareLinkButton } from './ShareLinkButton';

interface ClipCardProps {
  clip: ClipItem;
  priority?: boolean;
}

interface AnchorPos {
  left: number;
  top: number;
  width: number;
}

function computePopoverPosition(rect: DOMRect): AnchorPos {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(310, vw - 24);
  const estHeight = 332;

  let left = rect.left + rect.width / 2 - width / 2;
  if (rect.left >= 16 && left < rect.left && rect.left + width <= vw - 16) {
    left = rect.left;
  } else if (rect.right <= vw - 16 && left + width > rect.right && rect.right - width >= 16) {
    left = rect.right - width;
  }
  left = Math.max(12, Math.min(vw - width - 12, left));

  let top = rect.top;
  if (top + estHeight > vh - 16) {
    top = vh - estHeight - 16;
  }
  top = Math.max(16, top);

  return { left, top, width };
}

export function ClipCard({ clip, priority = false }: ClipCardProps) {
  const { clips } = useCatalog();
  const clipPath = getClipPath(clip, clips);
  const typeLabel = clip.productionType === 'serie' ? 'Série' : 'Filme';
  const showWarning = hasContentWarning(clip.contentWarning);
  const warningBadge = getContentWarningBadge(clip.contentWarning);
  const cardRef = useRef<HTMLButtonElement>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [previewMode, setPreviewMode] = useState<'closed' | 'hover' | 'modal'>('closed');
  const [anchorPos, setAnchorPos] = useState<AnchorPos>({ left: 16, top: 16, width: 300 });

  const clearTimers = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    if (previewMode === 'closed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearTimers();
        setPreviewMode('closed');
      }
    };
    const onScroll = () => {
      if (previewMode === 'hover') {
        clearTimers();
        setPreviewMode('closed');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll);
    };
  }, [previewMode]);

  const scheduleHoverOpen = () => {
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (previewMode === 'hover' || previewMode === 'modal') return;
    openTimerRef.current = window.setTimeout(() => {
      if (cardRef.current) {
        setAnchorPos(computePopoverPosition(cardRef.current.getBoundingClientRect()));
        setPreviewMode('hover');
      }
    }, 180);
  };

  const scheduleHoverClose = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (previewMode !== 'hover') return;
    closeTimerRef.current = window.setTimeout(() => {
      setPreviewMode('closed');
    }, 140);
  };

  const keepHoverOpen = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleCardClick = () => {
    clearTimers();
    if (cardRef.current) {
      setAnchorPos(computePopoverPosition(cardRef.current.getBoundingClientRect()));
    }
    setPreviewMode('modal');
  };

  const closePreview = () => {
    clearTimers();
    setPreviewMode('closed');
  };

  const previewContent = (isModal: boolean) => (
    <div
      role={isModal ? 'dialog' : 'region'}
      aria-modal={isModal ? true : undefined}
      aria-label={`Prévia de ${clip.title}`}
      onMouseEnter={isModal ? undefined : keepHoverOpen}
      onMouseLeave={isModal ? undefined : scheduleHoverClose}
      onClick={(e) => e.stopPropagation()}
      style={
        isModal
          ? undefined
          : {
              position: 'fixed',
              left: `${anchorPos.left}px`,
              top: `${anchorPos.top}px`,
              width: `${anchorPos.width}px`,
              zIndex: 60,
            }
      }
      className={`preview-pop rounded-2xl overflow-hidden bg-[#07142c]/95 backdrop-blur-2xl border border-sky-200/25 shadow-[0_28px_70px_-14px_rgba(2,6,23,0.96),0_10px_36px_-12px_rgba(56,189,248,0.38)] ${
        isModal ? 'w-full max-w-sm relative z-10' : ''
      }`}
    >
      <div className="px-5" aria-hidden="true">
        <div className="h-[2px] w-full spectrum-rule opacity-90 rounded-full" />
      </div>

      <div className="relative h-40 w-full bg-[#060f20] overflow-hidden">
        <PosterImage
          src={clip.posterUrl}
          alt={clip.title}
          title={clip.title}
          aspectClass="w-full h-full"
          compact
          blurred={showWarning}
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#07142c] via-[#07142c]/35 to-transparent"
          aria-hidden="true"
        />
        {warningBadge && (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0a1020]/80 backdrop-blur-md border border-rose-300/35 text-[10px] font-semibold tracking-wide text-rose-100">
            <AlertTriangle className="w-3 h-3 text-rose-300 shrink-0" aria-hidden="true" />
            {warningBadge}
          </span>
        )}
        {isModal && (
          <button
            type="button"
            onClick={closePreview}
            aria-label="Fechar prévia"
            className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center bg-[#050811]/70 backdrop-blur-md border border-white/20 text-[#f4f7fb] hover:bg-[#050811]/90 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
        <div className="absolute bottom-2.5 left-4 right-4">
          <p className="text-[11px] font-medium text-[#7dd3fc] tabular-nums">
            {typeLabel}
            {clip.seasonEpisode ? ` · ${clip.seasonEpisode}` : ''}
            {clip.year ? ` · ${clip.year}` : ''}
            {clip.duration ? ` · ${clip.duration}` : ''}
            {formatAudioSummary(clip) ? ` · ${formatAudioSummary(clip)}` : ''}
          </p>
          <h3 className="font-serif text-2xl font-medium text-[#f4f7fb] leading-tight line-clamp-1">
            {clip.title}
          </h3>
        </div>
      </div>

      <div className="p-4 pt-3 space-y-3">
        {clip.representation && (
          <p className="text-[11px] font-medium text-[#cbd9ec] truncate">
            {clip.representation}
          </p>
        )}

        {showWarning && (
          <p className="text-[11px] text-rose-200/95 bg-rose-500/10 border border-rose-300/20 rounded-lg px-2.5 py-1.5 leading-snug flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{getContentWarningDescription(clip.contentWarning, clip.contentWarningNote)}</span>
          </p>
        )}

        <p className="text-xs text-[#9db0cb] leading-relaxed line-clamp-3">
          {clip.description}
        </p>

        <div className="pt-1 flex items-center gap-2">
          <Link
            to={clipPath}
            onClick={closePreview}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_10px_24px_-10px_rgba(56,189,248,0.55)] hover:bg-white transition-all whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            Assistir completo
          </Link>
          <ShareLinkButton clipId={clip.id} title={clip.title} variant="icon" />
          <Link
            to={clipPath}
            onClick={closePreview}
            aria-label={`Abrir detalhes de ${clip.title}`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-sky-200/20 bg-white/[0.06] text-[#cbd9ec] hover:text-white hover:bg-white/[0.12] transition-colors shrink-0"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={cardRef}
        type="button"
        onMouseEnter={scheduleHoverOpen}
        onMouseLeave={scheduleHoverClose}
        onClick={handleCardClick}
        aria-haspopup="dialog"
        aria-expanded={previewMode !== 'closed'}
        className="group glass-card rounded-xl overflow-hidden flex flex-col h-full w-full p-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] min-w-0"
      >
        <div className="relative rounded-lg overflow-hidden bg-[#071022] w-full">
          <PosterImage
            src={clip.posterUrl}
            alt={`Pôster de ${clip.title}`}
            title={clip.title}
            aspectClass="aspect-[2/3]"
            priority={priority}
            blurred={showWarning}
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-75 group-hover:opacity-95 transition-opacity"
            aria-hidden="true"
          />
          {warningBadge && (
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#0a1020]/75 border border-rose-300/35 text-[10px] font-semibold leading-tight text-rose-100 max-w-[calc(100%-1rem)]">
              <AlertTriangle className="w-2.5 h-2.5 text-rose-300 shrink-0" aria-hidden="true" />
              <span className="truncate">{warningBadge}</span>
            </span>
          )}
          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1.5 text-[11px] text-white/95 min-w-0">
            <span className="inline-flex items-center gap-1 font-medium px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-md border border-white/15 shrink-0">
              <Play className="w-2.5 h-2.5 fill-current text-[#38bdf8]" aria-hidden="true" />
              Ver
            </span>
            {clip.duration && (
              <span className="font-mono text-[10px] tabular-nums text-white/90 px-1.5 py-0.5 rounded bg-black/50 backdrop-blur-md truncate">
                {clip.duration}
              </span>
            )}
          </div>
        </div>

        <div className="pt-2.5 px-1 pb-1 space-y-0.5 flex-1 flex flex-col w-full min-w-0 overflow-hidden">
          <h3 className="font-sans text-sm font-semibold text-[#f4f7fb] group-hover:text-white leading-snug line-clamp-1 transition-colors break-words">
            {clip.title}
          </h3>
          <p className="text-[11px] text-[#9db0cb] truncate tabular-nums">
            {typeLabel}
            {clip.seasonEpisode ? ` · ${clip.seasonEpisode}` : clip.year ? ` · ${clip.year}` : ''}
          </p>
        </div>
      </button>

      {typeof document !== 'undefined' &&
        previewMode === 'hover' &&
        createPortal(previewContent(false), document.body)}

      {typeof document !== 'undefined' &&
        previewMode === 'modal' &&
        createPortal(
          <div
            onClick={closePreview}
            className="backdrop-fade fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020617]/75 backdrop-blur-md"
          >
            {previewContent(true)}
          </div>,
          document.body
        )}
    </>
  );
}
