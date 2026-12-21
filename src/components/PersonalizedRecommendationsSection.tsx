import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Heart, Sparkles, Star } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useLibrary } from '../context/LibraryContext';
import { computePersonalizedRecommendations } from '../utils/personalizedRecommendations';
import { ClipCard } from './ClipCard';
import { HorizontalRow } from './HorizontalRow';

const CARD_SLOT_CLASS = 'w-[146px] sm:w-[164px] md:w-[174px] lg:w-[180px] shrink-0 snap-start';

interface PersonalizedRecommendationsSectionProps {
  compact?: boolean;
}

export function PersonalizedRecommendationsSection({
  compact = false,
}: PersonalizedRecommendationsSectionProps) {
  const { clips, watchHistory, getCategoryName } = useCatalog();
  const { library, statsMap } = useLibrary();

  const shelves = useMemo(
    () =>
      computePersonalizedRecommendations(
        clips,
        library,
        statsMap,
        watchHistory.map((w) => w.clipId),
        10
      ),
    [clips, library, statsMap, watchHistory]
  );

  if (clips.length === 0) return null;

  const hasPersonalSignals =
    shelves.fromFavorites.length > 0 ||
    shelves.fromRatings.length > 0 ||
    shelves.similarToWatched.length > 0 ||
    shelves.fromPreferredGenres.length > 0;

  const topGenreNames = shelves.topPreferredGenreSlugs.map(getCategoryName).join(', ');

  return (
    <section className="max-w-7xl mx-auto pt-12 sm:pt-14 space-y-10">
      {!hasPersonalSignals && (
        <div className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-violet-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="font-serif text-2xl text-[#f4f7fb]">Recomendações personalizadas</h2>
              <p className="text-xs sm:text-sm text-[#9db0cb] mt-0.5">
                Favorite títulos, marque o que assistiu ou dê notas de 0 a 10 para liberarmos sugestões sob medida. Enquanto isso, descubra joias menos conhecidas abaixo.
              </p>
            </div>
          </div>
          <Link
            to="/minha-lista"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38bdf8] hover:text-white whitespace-nowrap shrink-0"
          >
            Minha biblioteca
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {shelves.fromFavorites.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb] inline-flex items-center gap-2.5">
            <Heart className="w-5 h-5 text-rose-300" aria-hidden="true" />
            Baseado nos seus favoritos
          </h2>
          <HorizontalRow ariaLabel="Sugestões baseadas nos favoritos">
            {shelves.fromFavorites.map((clip) => (
              <div key={`fav-${clip.id}`} className={CARD_SLOT_CLASS}>
                <ClipCard clip={clip} />
              </div>
            ))}
          </HorizontalRow>
        </div>
      )}

      {!compact && shelves.fromPreferredGenres.length > 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
              Seus gêneros preferidos
            </h2>
            {topGenreNames && (
              <p className="text-xs text-[#9db0cb] mt-0.5">{topGenreNames}</p>
            )}
          </div>
          <HorizontalRow ariaLabel="Recomendações conforme gêneros preferidos">
            {shelves.fromPreferredGenres.map((clip) => (
              <div key={`genre-${clip.id}`} className={CARD_SLOT_CLASS}>
                <ClipCard clip={clip} />
              </div>
            ))}
          </HorizontalRow>
        </div>
      )}

      {!compact && shelves.fromRatings.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb] inline-flex items-center gap-2.5">
            <Star className="w-5 h-5 text-amber-300" aria-hidden="true" />
            Porque você avaliou bem
          </h2>
          <HorizontalRow ariaLabel="Sugestões baseadas nas avaliações">
            {shelves.fromRatings.map((clip) => (
              <div key={`rate-${clip.id}`} className={CARD_SLOT_CLASS}>
                <ClipCard clip={clip} />
              </div>
            ))}
          </HorizontalRow>
        </div>
      )}

      {!compact && shelves.similarToWatched.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
            Parecidos com o que você assistiu
          </h2>
          <HorizontalRow ariaLabel="Produções semelhantes às assistidas">
            {shelves.similarToWatched.map((clip) => (
              <div key={`sim-${clip.id}`} className={CARD_SLOT_CLASS}>
                <ClipCard clip={clip} />
              </div>
            ))}
          </HorizontalRow>
        </div>
      )}

      {shelves.hiddenGems.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb] inline-flex items-center gap-2.5">
              <Compass className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
              Descobertas menos conhecidas
            </h2>
            <Link
              to="/catalogo"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#cbd9ec] hover:text-white whitespace-nowrap shrink-0"
            >
              Explorar mais
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
          <HorizontalRow ariaLabel="Descoberta de títulos menos conhecidos">
            {shelves.hiddenGems.map((clip) => (
              <div key={`gem-${clip.id}`} className={CARD_SLOT_CLASS}>
                <ClipCard clip={clip} />
              </div>
            ))}
          </HorizontalRow>
        </div>
      )}
    </section>
  );
}
