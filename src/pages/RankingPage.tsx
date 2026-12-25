import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Flame, Heart, Star, Trophy } from 'lucide-react';
import { PosterImage } from '../components/PosterImage';
import { useCatalog } from '../context/CatalogContext';
import { getClipPath } from '../utils/clipSlug';
import { useLibrary } from '../context/LibraryContext';
import { computeCommunityRanking, RankingTab } from '../utils/communityRanking';
import { hasContentWarning } from '../utils/contentWarning';

const RANKING_TABS: { id: RankingTab; label: string; icon: typeof Trophy; emptyHint: string }[] = [
  {
    id: 'most_favorited',
    label: 'Mais favoritados',
    icon: Heart,
    emptyHint: 'Favoritar títulos ajuda a construir o ranking real da comunidade.',
  },
  {
    id: 'most_watched',
    label: 'Mais assistidos',
    icon: CheckCircle2,
    emptyHint: 'Marque os filmes e séries que você assistiu para somar ao ranking.',
  },
  {
    id: 'top_rated',
    label: 'Mais bem avaliados',
    icon: Star,
    emptyHint: 'Dê notas de 0 a 10 para aparecerem os títulos mais bem avaliados.',
  },
  {
    id: 'weekly_highlights',
    label: 'Destaques da semana',
    icon: Flame,
    emptyHint: 'Nenhum destaque disponível ainda.',
  },
  {
    id: 'monthly_popular',
    label: 'Populares do mês',
    icon: Trophy,
    emptyHint: 'Ainda não há interações suficientes neste mês.',
  },
];

export function RankingPage() {
  const { clips, loading } = useCatalog();
  const { statsMap } = useLibrary();
  const [activeTab, setActiveTab] = useState<RankingTab>('weekly_highlights');

  const activeConfig = RANKING_TABS.find((t) => t.id === activeTab) ?? RANKING_TABS[0];

  const ranked = useMemo(
    () => computeCommunityRanking(clips, statsMap, activeTab, 20),
    [clips, statsMap, activeTab]
  );

  const hasAnyEngagementForTab = useMemo(() => {
    if (activeTab === 'most_favorited') return ranked.some((r) => r.stats.favoritesCount > 0);
    if (activeTab === 'most_watched') return ranked.some((r) => r.stats.watchedCount > 0);
    if (activeTab === 'top_rated') return ranked.some((r) => r.stats.averageRating !== null);
    return ranked.length > 0;
  }, [activeTab, ranked]);

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14 pb-12 space-y-7">
      <header className="space-y-2.5">
        <p className="text-xs tracking-[0.14em] text-[#38bdf8]">Comunidade</p>
        <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight">
          Ranking da comunidade
        </h1>
        <p className="text-sm sm:text-base text-[#9db0cb] max-w-2xl leading-relaxed">
          Calculado com base apenas em favoritos, assistidos, notas reais (0 a 10) e destaques do catálogo — sem números inventados.
        </p>
      </header>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Critérios de ranking"
        className="glass-panel rounded-2xl p-1.5 inline-flex items-center gap-1 overflow-x-auto max-w-full"
      >
        {RANKING_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl whitespace-nowrap transition-all ${
                active
                  ? 'bg-[#f4f7fb] text-[#050811] shadow-sm'
                  : 'text-[#9db0cb] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {!loading && !hasAnyEngagementForTab && (
        <div className="glass-panel rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#cbd9ec]">
          <p>{activeConfig.emptyHint}</p>
          <Link
            to="/catalogo"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38bdf8] hover:text-white whitespace-nowrap"
          >
            Avaliar títulos
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="glass-panel rounded-2xl h-24" />
          ))}
        </div>
      ) : ranked.length === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center">
          <p className="font-serif text-3xl text-[#f4f7fb]">Ainda sem títulos por aqui</p>
          <p className="mt-2 text-sm text-[#9db0cb]">{activeConfig.emptyHint}</p>
        </div>
      ) : (
        <ol className="space-y-3">
          {ranked.map(({ rank, clip, stats }) => {
            const podium = rank <= 3;
            return (
              <li key={clip.id}>
                <Link
                  to={getClipPath(clip, clips)}
                  className={`group glass-card rounded-2xl p-3.5 sm:p-4 flex items-center gap-4 border transition-all ${
                    podium ? 'border-[#38bdf8]/35' : 'border-white/10'
                  }`}
                >
                  <span
                    className={`w-10 text-center font-serif text-3xl sm:text-4xl font-semibold tabular-nums shrink-0 ${
                      rank === 1
                        ? 'text-amber-300'
                        : rank === 2
                        ? 'text-sky-200'
                        : rank === 3
                        ? 'text-amber-500/90'
                        : 'text-[#7e92b0]'
                    }`}
                  >
                    {rank}
                  </span>

                  <div className="w-14 h-20 sm:w-16 sm:h-24 rounded-xl overflow-hidden shrink-0">
                    <PosterImage
                      src={clip.posterUrl}
                      alt={clip.title}
                      title={clip.title}
                      aspectClass="w-full h-full"
                      compact
                      blurred={hasContentWarning(clip.contentWarning)}
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#7dd3fc]">
                      <span>{clip.productionType === 'serie' ? 'Série' : 'Filme'}</span>
                      {clip.year && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{clip.year}</span>
                        </>
                      )}
                      {clip.isFeatured && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-200">Destaque</span>
                        </>
                      )}
                    </div>

                    <h2 className="font-serif text-xl sm:text-2xl text-[#f4f7fb] group-hover:text-white truncate">
                      {clip.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#9db0cb] tabular-nums">
                      {stats.averageRating !== null && (
                        <span className="inline-flex items-center gap-1 text-amber-200">
                          <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" aria-hidden="true" />
                          {stats.averageRating.toFixed(1).replace('.', ',')}/10 ({stats.ratingCount})
                        </span>
                      )}
                      {stats.favoritesCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
                          {stats.favoritesCount} {stats.favoritesCount === 1 ? 'favorito' : 'favoritos'}
                        </span>
                      )}
                      {stats.watchedCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                          {stats.watchedCount} {stats.watchedCount === 1 ? 'assistiu' : 'assistiram'}
                        </span>
                      )}
                      {stats.averageRating === null && stats.favoritesCount === 0 && stats.watchedCount === 0 && (
                        <span>{clip.representation}</span>
                      )}
                    </div>
                  </div>

                  <ArrowRight className="w-4 h-4 text-[#7e92b0] group-hover:text-[#38bdf8] shrink-0 transition-colors" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
