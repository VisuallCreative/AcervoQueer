import { useEffect, useMemo, useState } from 'react';
import { Film } from 'lucide-react';
import { resolvePosterSrc } from '../utils/posterCache';

interface PosterImageProps {
  src?: string;
  alt: string;
  title: string;
  className?: string;
  aspectClass?: string;
  compact?: boolean;
  priority?: boolean;
  blurred?: boolean;
}

export function PosterImage({
  src,
  alt,
  title,
  className = '',
  aspectClass = 'aspect-[3/4]',
  compact = false,
  priority = false,
  blurred = false,
}: PosterImageProps) {
  const resolvedSrc = useMemo(() => resolvePosterSrc(src), [src]);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  const failed = Boolean(resolvedSrc && failedSrc === resolvedSrc);
  const loaded = Boolean(resolvedSrc && loadedSrc === resolvedSrc);

  useEffect(() => {
    if (resolvedSrc && failedSrc && failedSrc !== resolvedSrc) {
      setFailedSrc(null);
    }
  }, [resolvedSrc, failedSrc]);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`${aspectClass} ${className} w-full relative overflow-hidden bg-gradient-to-br from-[#0c1e42] via-[#0a1224] to-[#11254d] flex flex-col items-center justify-center ${compact ? 'p-2' : 'p-4'} text-center`}
      >
        <Film className={`${compact ? 'w-5 h-5' : 'w-7 h-7 mb-2.5'} text-[#8fa4c2]/65`} aria-hidden="true" />
        {!compact && (
          <p className="font-serif text-base text-[#f0f5fc]/85 leading-snug line-clamp-3">
            {title}
          </p>
        )}
        <div className="absolute bottom-0 left-3.5 right-3.5 h-[2px] spectrum-rule opacity-65 rounded-full" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className={`${aspectClass} ${className} w-full relative overflow-hidden bg-[#0a1224]`}>
      {!loaded && (
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#0c1e42] via-[#0f2448] to-[#0a1224] animate-pulse"
          aria-hidden="true"
        />
      )}
      <img
        src={resolvedSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : undefined}
        referrerPolicy="no-referrer"
        onLoad={() => setLoadedSrc(resolvedSrc)}
        onError={() => setFailedSrc(resolvedSrc)}
        className={`w-full h-full object-cover transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          loaded ? 'opacity-100' : 'opacity-0'
        } ${
          blurred
            ? 'blur-[5px] scale-[1.06] brightness-95 group-hover:scale-[1.09]'
            : 'group-hover:scale-[1.03]'
        }`}
      />
    </div>
  );
}
