import { useEffect, useRef, useState } from 'react';
import { Check, Share2 } from 'lucide-react';

import { useCatalog } from '../context/CatalogContext';
import { ClipSlugInput, getClipPath } from '../utils/clipSlug';

interface ShareLinkButtonProps {
  clipId: string;
  title: string;
  variant?: 'button' | 'icon';
  className?: string;
}

export function buildClipShareUrl(clipId: string, allClips?: ClipSlugInput[]): string {
  const path = getClipPath(clipId, allClips);
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ShareLinkButton({
  clipId,
  title,
  variant = 'button',
  className = '',
}: ShareLinkButtonProps) {
  const { clips } = useCatalog();
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const flashStatus = (next: 'copied' | 'error') => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setStatus(next);
    timerRef.current = window.setTimeout(() => {
      setStatus('idle');
      timerRef.current = null;
    }, 2400);
  };

  const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const url = buildClipShareUrl(clipId, clips);
    const isTouch =
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: none) and (pointer: coarse)').matches;

    if (isTouch && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${title} — Acervo Queer`,
          text: `Assista "${title}" no Acervo Queer`,
          url,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    const copied = await copyTextToClipboard(url);
    flashStatus(copied ? 'copied' : 'error');
  };

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={handleShare}
        title={
          status === 'copied'
            ? 'Link copiado!'
            : status === 'error'
            ? 'Não foi possível copiar'
            : 'Copiar link para compartilhar'
        }
        aria-label={
          status === 'copied'
            ? `Link de ${title} copiado`
            : `Compartilhar link de ${title}`
        }
        className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors shrink-0 ${
          status === 'copied'
            ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
            : status === 'error'
            ? 'border-[#e879a9]/40 bg-[#e879a9]/10 text-[#f5a3c7]'
            : 'border-sky-200/20 bg-white/[0.06] text-[#cbd9ec] hover:text-white hover:bg-white/[0.12]'
        } ${className}`}
      >
        {status === 'copied' ? (
          <Check className="w-4 h-4" aria-hidden="true" />
        ) : (
          <Share2 className="w-4 h-4" aria-hidden="true" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={
        status === 'copied'
          ? `Link de ${title} copiado`
          : `Compartilhar link de ${title}`
      }
      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap ${
        status === 'copied'
          ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
          : status === 'error'
          ? 'border-[#e879a9]/40 bg-[#e879a9]/10 text-[#f5a3c7]'
          : 'border-sky-200/20 bg-white/[0.06] text-[#cbd9ec] hover:text-white hover:bg-white/[0.12]'
      } ${className}`}
    >
      {status === 'copied' ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
          Link copiado!
        </>
      ) : status === 'error' ? (
        <>
          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
          Erro ao copiar
        </>
      ) : (
        <>
          <Share2 className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
          Compartilhar
        </>
      )}
    </button>
  );
}
