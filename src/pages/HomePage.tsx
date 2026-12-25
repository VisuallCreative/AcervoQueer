import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Film, Play, Plus, X } from 'lucide-react';
import { ClipCard } from '../components/ClipCard';
import { HeroCarousel } from '../components/HeroCarousel';
import { HorizontalRow } from '../components/HorizontalRow';
import { PersonalizedRecommendationsSection } from '../components/PersonalizedRecommendationsSection';
import { PosterImage } from '../components/PosterImage';
import { useCatalog } from '../context/CatalogContext';
import { getClipPath } from '../utils/clipSlug';
import {
  formatTimestamp,
  getProgressPercent,
  parseTimestampInput,
  resolveContinueWatchingWithProgress,
  shuffleWithSeed,
} from '../utils/watchHistory';

type MediaFilter = 'todos' | 'filme' | 'serie';

const CARD_SLOT_CLASS = 'w-[146px] sm:w-[164px] md:w-[174px] lg:w-[180px] shrink-0 snap-start';

export function HomePage() {
  const {
    clips,
    categories,
    loading,
    isAdmin,
    watchHistory,
    removeHistoryItem,
    clearHistory,
  } = useCatalog();
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('todos');
  const [shuffleSeed] = useState(
    () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  );

  const continueWatching = useMemo(
    () => resolveContinueWatchingWithProgress(watchHistory, clips, 12),
    [watchHistory, clips]
  );

  const canonicalClips = useMemo(
    () => [...clips].sort((a, b) => a.id.localeCompare(b.id)),
    [clips]
  );

  const shuffledClips = useMemo(
    () => shuffleWithSeed(canonicalClips, `${shuffleSeed}:acervo`),
    [canonicalClips, shuffleSeed]
  );

  const filteredClips = useMemo(() => {
    if (mediaFilter === 'todos') return shuffledClips;
    return shuffledClips.filter((clip) => clip.productionType === mediaFilter);
  }, [shuffledClips, mediaFilter]);

  const categoryRows = useMemo(() => {
    return [...categories]
      .sort((a, b) => a.order - b.order)
      .map((cat) => ({
        category: cat,
        items: shuffleWithSeed(
          canonicalClips.filter((clip) => clip.categoryIds.includes(cat.slug)),
          `${shuffleSeed}:cat:${cat.id}`
        ),
      }))
      .filter((row) => row.items.length > 0);
  }, [categories, canonicalClips, shuffleSeed]);

  return (
    <div className="px-3 sm:px-6">
      {/* Carrossel aleatório no topo */}
      <HeroCarousel clips={clips} />

      {/* Continuar assistindo (arrastar para o lado) */}
      <section className="max-w-7xl mx-auto pt-10 sm:pt-12">
        <div className="flex items-center justify-between gap-4 pb-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
            Continuar assistindo
          </h2>
          <div className="flex items-center gap-4 shrink-0">
            <Link
              to="/historico"
              className="text-xs font-medium text-[#38bdf8] hover:text-white transition-colors whitespace-nowrap"
            >
              Ver histórico
            </Link>
            {continueWatching.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="text-xs font-medium text-[#9db0cb] hover:text-white transition-colors whitespace-nowrap"
              >
                Limpar
              </button>
            )}
          </div>
        </div>

        {continueWatching.length === 0 ? (
          <div className="glass-panel rounded-2xl px-5 py-4 flex items-center gap-3.5 text-sm text-[#9db0cb]">
            <Clock className="w-4 h-4 text-[#38bdf8] shrink-0" aria-hidden="true" />
            <p>Nenhum vídeo iniciado ainda. Os filmes e séries que você abrir aparecerão aqui.</p>
          </div>
        ) : (
          <HorizontalRow ariaLabel="Continuar assistindo" gapClass="gap-3.5 sm:gap-4">
            {continueWatching.map(({ clip, entry }) => {
              const parsedDuration = clip.duration
                ? parseTimestampInput(clip.duration) ?? undefined
                : undefined;
              const durationSec = parsedDuration ?? entry.durationSec;
              const pct = getProgressPercent(entry.stoppedAtSec, durationSec);
              const stoppedLabel = formatTimestamp(entry.stoppedAtSec);

              return (
                <div
                  key={clip.id}
                  className="group glass-card rounded-2xl overflow-hidden flex flex-col relative w-[272px] sm:w-[300px] shrink-0 snap-start"
                >
                  <Link
                    to={getClipPath(clip, clips)}
                    className="flex items-center gap-3.5 p-3 flex-1 min-w-0"
                  >
                    <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0">
                      <PosterImage
                        src={clip.posterUrl}
                        alt={clip.title}
                        title={clip.title}
                        aspectClass="w-full h-full"
                        compact
                      />
                    </div>
                    <div className="min-w-0 flex-1 pr-6">
                      <p className="text-[11px] font-medium text-[#7dd3fc]">
                        {clip.productionType === 'serie' ? 'Série' : 'Filme'}
                        {clip.seasonEpisode ? ` · ${clip.seasonEpisode}` : ''}
                      </p>
                      <h3 className="font-serif text-lg font-medium text-[#f4f7fb] group-hover:text-white truncate">
                        {clip.title}
                      </h3>
                      <span className="mt-1 inline-flex items-center gap-1 text-xs text-[#9db0cb] group-hover:text-[#38bdf8] transition-colors tabular-nums">
                        <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                        {stoppedLabel ? `Parou em ${stoppedLabel}` : 'Retomar'}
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
                    aria-label={`Remover ${clip.title} de continuar assistindo`}
                    className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </HorizontalRow>
        )}
      </section>

      {/* Recomendações personalizadas */}
      <PersonalizedRecommendationsSection compact />

      {/* Filmes e séries no acervo (linha horizontal) */}
      <section className="max-w-7xl mx-auto pt-12 sm:pt-14">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
              Filmes e séries no acervo
            </h2>
            {clips.length > 0 && (
              <div className="inline-flex items-center p-1 rounded-xl bg-[#061024]/70 border border-sky-200/15">
                {(['todos', 'filme', 'serie'] as MediaFilter[]).map((item) => {
                  const active = mediaFilter === item;
                  const label = item === 'todos' ? 'Todos' : item === 'filme' ? 'Filmes' : 'Séries';
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setMediaFilter(item)}
                      className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                        active
                          ? 'bg-[#3b82f6] text-white'
                          : 'text-[#9db0cb] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <Link
            to="/catalogo"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#cbd9ec] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Ver catálogo
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="flex gap-3.5 sm:gap-4 overflow-hidden pb-2">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className={`${CARD_SLOT_CLASS} glass-panel rounded-xl p-2 space-y-2.5 animate-pulse`}
              >
                <div className="aspect-[2/3] rounded-lg bg-white/5" />
                <div className="h-3.5 w-3/4 bg-white/5 rounded" />
              </div>
            ))}
          </div>
        ) : filteredClips.length === 0 ? (
          <div className="glass-panel rounded-2xl px-6 py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 text-sm text-[#9db0cb]">
              <Film className="w-5 h-5 text-[#38bdf8] shrink-0" aria-hidden="true" />
              <p>
                {clips.length === 0
                  ? 'Nenhum filme ou série cadastrado ainda.'
                  : 'Nenhum título encontrado para esse filtro.'}
              </p>
            </div>
            {clips.length === 0 && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl hover:bg-white transition-colors whitespace-nowrap shrink-0 w-fit"
              >
                Adicionar primeiro título
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        ) : (
          <HorizontalRow ariaLabel="Filmes e séries no acervo">
            {filteredClips.map((clip, index) => (
              <div key={clip.id} className={CARD_SLOT_CLASS}>
                <ClipCard clip={clip} priority={index < 6} />
              </div>
            ))}
          </HorizontalRow>
        )}
      </section>

      {/* Linhas horizontais por categoria (apenas categorias com pelo menos 1 título) */}
      {!loading &&
        categoryRows.map(({ category, items }) => (
          <section
            key={category.id}
            className="max-w-7xl mx-auto pt-12 sm:pt-14 [content-visibility:auto] [contain-intrinsic-size:0_340px]"
          >
            <div className="flex items-center justify-between gap-4 pb-4">
              <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
                {category.name}
              </h2>
              <Link
                to={`/catalogo?categoria=${encodeURIComponent(category.slug)}`}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#cbd9ec] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Ver todos
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <HorizontalRow ariaLabel={category.name}>
              {items.map((clip) => (
                <div key={`${category.id}-${clip.id}`} className={CARD_SLOT_CLASS}>
                  <ClipCard clip={clip} />
                </div>
              ))}
            </HorizontalRow>
          </section>
        ))}

      {/* Atalho discreto para explorar / gerenciar todas as categorias */}
      <section className="max-w-7xl mx-auto pt-12 sm:pt-14">
        <div className="flex flex-wrap items-center justify-between gap-3 glass-panel rounded-2xl px-5 py-4">
          <Link
            to="/categorias"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#cbd9ec] hover:text-white transition-colors"
          >
            Ver todas as categorias
            <ArrowRight className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
          </Link>
          {isAdmin && (
            <Link
              to="/admin?aba=categorias"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-[#3b82f6]/15 border border-[#38bdf8]/35 text-[#cbd9ec] hover:text-white hover:bg-[#3b82f6]/25 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
              Gerenciar categorias
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
