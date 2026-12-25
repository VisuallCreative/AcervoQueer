import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Film, Sparkles, Tv } from 'lucide-react';
import { ClipCard } from '../components/ClipCard';
import { HorizontalRow } from '../components/HorizontalRow';
import { PosterImage } from '../components/PosterImage';
import { useCatalog } from '../context/CatalogContext';
import { useLibrary } from '../context/LibraryContext';
import { getClipPath } from '../utils/clipSlug';
import { hasContentWarning } from '../utils/contentWarning';
import { getNotificationTargetHref } from '../utils/notificationPopup';

const CARD_SLOT_CLASS = 'w-[146px] sm:w-[164px] md:w-[174px] lg:w-[180px] shrink-0 snap-start';

export function ReleasesPage() {
  const { clips, loading } = useCatalog();
  const { adminNotifications } = useLibrary();

  const upcomingClips = useMemo(
    () =>
      clips
        .filter((c) => c.isUpcoming)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [clips]
  );

  const newMovies = useMemo(
    () =>
      clips
        .filter((c) => !c.isUpcoming && c.productionType === 'filme')
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, 12),
    [clips]
  );

  const newSeries = useMemo(
    () =>
      clips
        .filter((c) => !c.isUpcoming && c.productionType === 'serie')
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, 12),
    [clips]
  );

  const editorialHighlights = useMemo(
    () =>
      clips
        .filter((c) => !c.isUpcoming && c.isFeatured)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
        .slice(0, 12),
    [clips]
  );

  const catalogUpdates = useMemo(() => {
    const adminUpdates = adminNotifications.slice(0, 5).map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      dateMs: n.createdAtMs,
      href: n.href || n.clipId ? getNotificationTargetHref(n, clips) : '/notificacoes',
      tag: 'Comunicado',
    }));
    const recentlyUpdated = clips
      .filter((c) => !c.isUpcoming && c.updatedAtMs > c.createdAtMs + 60_000)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .slice(0, 6)
      .map((c) => ({
        id: `upd-${c.id}`,
        title: c.title,
        message: `${c.productionType === 'serie' ? 'Série' : 'Filme'} atualizado no acervo${c.seasonEpisode ? ` · ${c.seasonEpisode}` : ''}.`,
        dateMs: c.updatedAtMs,
        href: getClipPath(c, clips),
        tag: 'Catálogo',
      }));
    return [...adminUpdates, ...recentlyUpdated]
      .sort((a, b) => b.dateMs - a.dateMs)
      .slice(0, 8);
  }, [adminNotifications, clips]);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14 pb-12 space-y-12">
      <header className="space-y-2.5">
        <p className="text-xs tracking-[0.14em] text-[#38bdf8]">Radar do acervo</p>
        <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight">
          Lançamentos e novidades
        </h1>
        <p className="text-sm sm:text-base text-[#9db0cb] max-w-2xl leading-relaxed">
          Acompanhe próximas estreias LGBTQIAPN+, filmes e séries recém-chegados, atualizações do catálogo e destaques editoriais.
        </p>
      </header>

      {/* Próximas estreias */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb] inline-flex items-center gap-2.5">
            <Calendar className="w-6 h-6 text-[#38bdf8]" aria-hidden="true" />
            Próximas estreias LGBTQIAPN+
          </h2>
        </div>

        {upcomingClips.length === 0 ? (
          <div className="glass-panel rounded-2xl px-5 py-5 text-sm text-[#9db0cb]">
            Nenhuma estreia futura marcada no momento. Novos anúncios aparecem aqui e na central de notificações assim que cadastrados pela curadoria.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {upcomingClips.map((clip) => (
              <Link
                key={clip.id}
                to={getClipPath(clip, clips)}
                className="group glass-card rounded-2xl p-4 flex items-center gap-4 border border-[#38bdf8]/25"
              >
                <div className="w-16 h-24 rounded-xl overflow-hidden shrink-0">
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
                  <p className="text-[11px] font-medium text-[#7dd3fc] tabular-nums">
                    {clip.releaseDate || 'Em breve'} · {clip.productionType === 'serie' ? 'Série' : 'Filme'}
                  </p>
                  <h3 className="font-serif text-xl text-[#f4f7fb] group-hover:text-white truncate">
                    {clip.title}
                  </h3>
                  <p className="text-xs text-[#9db0cb] line-clamp-2">{clip.description}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Novos filmes */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb] inline-flex items-center gap-2.5">
            <Film className="w-6 h-6 text-[#38bdf8]" aria-hidden="true" />
            Novos filmes adicionados
          </h2>
          <Link
            to="/catalogo?tipo=filme&ordem=newest"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#cbd9ec] hover:text-white whitespace-nowrap"
          >
            Ver todos
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
        {loading ? (
          <div className="h-56 glass-panel rounded-2xl animate-pulse" />
        ) : (
          <HorizontalRow ariaLabel="Novos filmes adicionados">
            {newMovies.map((clip) => (
              <div key={clip.id} className={CARD_SLOT_CLASS}>
                <ClipCard clip={clip} />
              </div>
            ))}
          </HorizontalRow>
        )}
      </section>

      {/* Novas séries */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb] inline-flex items-center gap-2.5">
            <Tv className="w-6 h-6 text-[#38bdf8]" aria-hidden="true" />
            Novas séries adicionadas
          </h2>
          <Link
            to="/catalogo?tipo=serie&ordem=newest"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#cbd9ec] hover:text-white whitespace-nowrap"
          >
            Ver todas
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
        {loading ? (
          <div className="h-56 glass-panel rounded-2xl animate-pulse" />
        ) : (
          <HorizontalRow ariaLabel="Novas séries adicionadas">
            {newSeries.map((clip) => (
              <div key={clip.id} className={CARD_SLOT_CLASS}>
                <ClipCard clip={clip} />
              </div>
            ))}
          </HorizontalRow>
        )}
      </section>

      {/* Destaques editoriais */}
      {editorialHighlights.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb] inline-flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-amber-300" aria-hidden="true" />
            Destaques editoriais
          </h2>
          <HorizontalRow ariaLabel="Destaques editoriais">
            {editorialHighlights.map((clip) => (
              <div key={clip.id} className={CARD_SLOT_CLASS}>
                <ClipCard clip={clip} />
              </div>
            ))}
          </HorizontalRow>
        </section>
      )}

      {/* Atualizações do catálogo */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
            Atualizações do catálogo
          </h2>
          <Link
            to="/notificacoes"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#cbd9ec] hover:text-white whitespace-nowrap"
          >
            Central de notificações
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {catalogUpdates.length === 0 ? (
          <div className="glass-panel rounded-2xl px-5 py-5 text-sm text-[#9db0cb]">
            Sem atualizações recentes para exibir agora.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {catalogUpdates.map((item) => (
              <Link
                key={item.id}
                to={item.href}
                className="glass-card rounded-2xl p-4 flex items-start justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-medium text-[#7dd3fc] tabular-nums">
                    {item.tag} · {new Date(item.dateMs).toLocaleDateString('pt-BR')}
                  </p>
                  <h3 className="text-sm font-semibold text-[#f4f7fb] truncate">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#9db0cb] line-clamp-2">{item.message}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#7e92b0] shrink-0 mt-1" aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
