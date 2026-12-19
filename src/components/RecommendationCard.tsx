import { AlertTriangle, ArrowUpRight } from 'lucide-react';
import { RecommendationItem } from '../types';
import { getContentWarningBadge, hasContentWarning } from '../utils/contentWarning';
import { PosterImage } from './PosterImage';

interface RecommendationCardProps {
  recommendation: RecommendationItem;
}

export function RecommendationCard({ recommendation }: RecommendationCardProps) {
  const typeLabel = recommendation.productionType === 'serie' ? 'Série' : 'Filme';
  const showWarning = hasContentWarning(recommendation.contentWarning);
  const warningBadge = getContentWarningBadge(recommendation.contentWarning);

  return (
    <article className="group glass-card rounded-2xl overflow-hidden flex flex-col h-full p-3.5">
      <div className="relative rounded-xl overflow-hidden bg-[#071022]">
        <PosterImage
          src={recommendation.posterUrl}
          alt={`Pôster de ${recommendation.title}`}
          title={recommendation.title}
          aspectClass="aspect-[3/4]"
          blurred={showWarning}
        />
        {warningBadge && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0a1020]/75 border border-rose-300/35 text-[10px] font-semibold text-rose-100">
            <AlertTriangle className="w-3 h-3 text-rose-300 shrink-0" aria-hidden="true" />
            {warningBadge}
          </span>
        )}
      </div>

      <div className="pt-4 px-1.5 pb-1.5 flex flex-col flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#9db0cb]">
          <span>{typeLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{recommendation.year}</span>
          {recommendation.rating && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#60a5fa] font-semibold tabular-nums">
                {recommendation.rating}
              </span>
            </>
          )}
        </div>

        <h3 className="mt-1.5 font-serif text-2xl font-medium text-[#f4f7fb] leading-tight break-words">
          {recommendation.title}
        </h3>

        <p className="mt-1 text-xs text-[#38bdf8]/95 break-words">{recommendation.representation}</p>

        <p className="mt-3 text-sm text-[#cddbed] leading-relaxed line-clamp-3 break-words">
          {recommendation.synopsis}
        </p>

        <div className="mt-4 pt-3 border-t border-white/10 flex-1 flex flex-col justify-between min-w-0">
          <p className="font-serif italic text-base text-[#f4f7fb]/90 leading-relaxed break-words">
            “{recommendation.curatorReview}”
          </p>

          {recommendation.externalUrl && (
            <a
              href={recommendation.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#f4f7fb] hover:text-[#38bdf8] transition-colors w-fit"
            >
              Saiba mais sobre a obra
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
