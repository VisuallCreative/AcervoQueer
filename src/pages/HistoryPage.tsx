import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Play, Search, Trash2, X } from 'lucide-react';
import { ClipCard } from '../components/ClipCard';
import { HorizontalRow } from '../components/HorizontalRow';
import { PosterImage } from '../components/PosterImage';
import { useCatalog } from '../context/CatalogContext';
import { getClipPath } from '../utils/clipSlug';
import { useLibrary } from '../context/LibraryContext';
import { computePersonalizedRecommendations } from '../utils/personalizedRecommendations';
import {
  formatTimestamp,
  getProgressPercent,
  parseTimestampInput,
  resolveContinueWatchingWithProgress,
} from '../utils/watchHistory';

const CARD_SLOT_CLASS = 'w-[146px] sm:w-[164px] md:w-[174px] lg:w-[180px] shrink-0 snap-start';

export function HistoryPage() {
  const { clips, watchHistory, removeHistoryItem, clearHistory } = useCatalog();
  const { library, statsMap, removeSearchQuery, clearSearchHistory } = useLibrary();
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const recentViewed = useMemo(
    () => resolveContinueWatchingWithProgress(watchHistory, clips, 24),
    [watchHistory, clips]
  );

  const continueExploring = useMemo(() => {
    const viewedIds = recentViewed.map((r) => r.clip.id);
    const shelves = computePersonalizedRecommendations(clips, library, statsMap, viewedIds, 10);
    if (shelves.similarToWatched.length > 0) return shelves.similarToWatched;
    if (shelves.fromFavorites.length > 0) return shelves.fromFavorites;
    return shelves.hiddenGems;
  }, [clips, library, statsMap, recentViewed]);

  const handleClearEverything = () => {
    clearHistory();
    clearSearchHistory();
    setConfirmClearAll(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14 pb-12 space-y-10">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2.5">
          <p className="text-xs tracking-[0.14em] text-[#38bdf8]">Sua jornada</p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight">
            Histórico de navegação
          </h1>
          <p className="text-sm sm:text-base text-[#9db0cb] max-w-2xl leading-relaxed">
            Retome os últimos títulos visualizados, reveja suas pesquisas recentes e continue explorando produções parecidas.
          </p>
        </div>

        {(recentViewed.length > 0 || library.searchHistory.length > 0) && (
          confirmClearAll ? (
            <div className="inline-flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleClearEverything}
                className="h-9 px-3.5 rounded-xl bg-rose-500/25 border border-rose-400/50 text-xs font-semibold text-rose-100 hover:bg-rose-500/35"
              >
                Confirmar limpeza
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="h-9 px-3 rounded-xl border border-white/15 text-xs text-[#cbd9ec] hover:bg-white/10"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white/[0.05] border border-white/15 text-xs font-medium text-[#cbd9ec] hover:text-rose-200 hover:border-rose-300/30 transition-colors w-fit shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Limpar histórico
            </button>
          )
        )}
      </header>

      {/* Últimos títulos visualizados */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb] inline-flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
            Últimos títulos visualizados
          </h2>
          {recentViewed.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              className="text-xs font-medium text-[#9db0cb] hover:text-white transition-colors"
            >
              Limpar visualizados
            </button>
          )}
        </div>

        {recentViewed.length === 0 ? (
          <div className="glass-panel rounded-2xl px-5 py-6 text-sm text-[#9db0cb]">
            Nenhum título visualizado ainda. Quando você abrir um filme ou série, ele aparecerá aqui com o minuto onde parou.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {recentViewed.map(({ clip, entry }) => {
              const parsedDuration = clip.duration
                ? parseTimestampInput(clip.duration) ?? undefined
                : undefined;
              const pct = getProgressPercent(entry.stoppedAtSec, parsedDuration ?? entry.durationSec);
              const stoppedLabel = formatTimestamp(entry.stoppedAtSec);
              return (
                <div
                  key={clip.id}
                  className="relative glass-card rounded-2xl overflow-hidden flex flex-col"
                >
                  <Link
                    to={getClipPath(clip, clips)}
                    className="flex items-center gap-3.5 p-3 pr-10 flex-1 min-w-0"
                  >
                    <div className="w-14 h-20 rounded-xl overflow-hidden shrink-0">
                      <PosterImage
                        src={clip.posterUrl}
                        alt={clip.title}
                        title={clip.title}
                        aspectClass="w-full h-full"
                        compact
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[11px] font-medium text-[#7dd3fc] tabular-nums">
                        {clip.productionType === 'serie' ? 'Série' : 'Filme'}
                        {stoppedLabel ? ` · Parou em ${stoppedLabel}` : ''}
                      </p>
                      <h3 className="font-serif text-xl text-[#f4f7fb] truncate">
                        {clip.title}
                      </h3>
                      <span className="inline-flex items-center gap-1 text-xs text-[#9db0cb]">
                        <Play className="w-3 h-3 fill-current text-[#38bdf8]" aria-hidden="true" />
                        Retomar
                      </span>
                    </div>
                  </Link>
                  {pct > 0 && (
                    <div className="h-1 w-full bg-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-[#38bdf8] to-[#3b82f6]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeHistoryItem(clip.id)}
                    aria-label={`Remover ${clip.title} do histórico`}
                    className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Histórico de pesquisas */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb] inline-flex items-center gap-2.5">
            <Search className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
            Histórico de pesquisas
          </h2>
          {library.searchHistory.length > 0 && (
            <button
              type="button"
              onClick={clearSearchHistory}
              className="text-xs font-medium text-[#9db0cb] hover:text-white transition-colors"
            >
              Limpar pesquisas
            </button>
          )}
        </div>

        {library.searchHistory.length === 0 ? (
          <div className="glass-panel rounded-2xl px-5 py-6 text-sm text-[#9db0cb]">
            Suas buscas feitas no catálogo ou na lupa do topo aparecerão aqui para acesso rápido.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {library.searchHistory.map((entry) => (
              <div
                key={entry.query}
                className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-xl bg-white/[0.06] border border-sky-200/15 text-xs text-[#e6eef8]"
              >
                <Link
                  to={`/catalogo?q=${encodeURIComponent(entry.query)}`}
                  className="hover:text-[#38bdf8] transition-colors"
                >
                  {entry.query}
                </Link>
                <button
                  type="button"
                  onClick={() => removeSearchQuery(entry.query)}
                  aria-label={`Remover pesquisa ${entry.query}`}
                  className="w-5 h-5 rounded-md flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Continuar explorando */}
      {continueExploring.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
              Continuar explorando
            </h2>
            <Link
              to="/catalogo"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#cbd9ec] hover:text-white whitespace-nowrap"
            >
              Ver catálogo
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
          <HorizontalRow ariaLabel="Continuar explorando">
            {continueExploring.map((clip) => (
              <div key={clip.id} className={CARD_SLOT_CLASS}>
                <ClipCard clip={clip} />
              </div>
            ))}
          </HorizontalRow>
        </section>
      )}
    </div>
  );
}
