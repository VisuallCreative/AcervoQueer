import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, BookmarkCheck, Clock, Film, Folder, Lock, Pencil, Play, RotateCcw } from 'lucide-react';
import { ClipActionBar } from '../components/ClipActionBar';
import { ClipCard } from '../components/ClipCard';
import { RecommendationCard } from '../components/RecommendationCard';
import { ShareLinkButton } from '../components/ShareLinkButton';
import { VideoPlayer, VideoPlayerEpisodeNav } from '../components/VideoPlayer';
import { WatchAuthPromptModal } from '../components/WatchAuthPromptModal';
import { useCatalog } from '../context/CatalogContext';
import { recordTitleViewIfNeeded } from '../services/analyticsService';
import { getEndingTypeLabel } from '../utils/advancedFilters';
import { formatAudioSummary } from '../utils/audioOptions';
import { getRelatedClips, getSimilarRecommendations } from '../utils/catalogFilters';
import { getClipPath, resolveClipBySlugOrId } from '../utils/clipSlug';
import {
  getContentWarningDescription,
  getContentWarningTitle,
  hasContentWarning,
} from '../utils/contentWarning';
import { buildSeasonSelectorItems } from '../utils/seriesSeasons';
import { shouldShowSeparateOriginalTitle } from '../utils/originalTitles';
import { parseVideoLink } from '../utils/videoParser';
import { formatReportEpisodeLabel } from '../utils/videoReports';
import {
  formatTimestamp,
  getProgressPercent,
  parseTimestampInput,
} from '../utils/watchHistory';

export function ClipDetailPage() {
  const { id, slug } = useParams<{ id?: string; slug?: string }>();
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const {
    clips,
    recommendations,
    getCategoryName,
    loading,
    authReady,
    isAdmin,
    user,
    watchHistory,
    recordProgress,
  } = useCatalog();

  const routeParam = slug ?? id;
  const clip = useMemo(() => resolveClipBySlugOrId(routeParam, clips), [clips, routeParam]);
  const savedEntry = useMemo(
    () => (clip ? watchHistory.find((entry) => entry.clipId === clip.id) : undefined),
    [watchHistory, clip]
  );

  // Seamlessly upgrade legacy /trecho/clip-... or unnormalized slugs to the clean canonical /:slug URL
  useEffect(() => {
    if (!clip) return;
    const canonicalPath = getClipPath(clip, clips);
    const currentCleanPath = pathname.replace(/\/+$/, '') || '/';
    if (currentCleanPath !== canonicalPath) {
      navigate(`${canonicalPath}${search}${hash}`, { replace: true });
    }
  }, [clip, clips, pathname, search, hash, navigate]);

  const [timeInput, setTimeInput] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);
  const [activeSeason, setActiveSeason] = useState<string>('');

  const episodesList = useMemo(() => buildSeasonSelectorItems(clip), [clip]);
  const seasonNames = useMemo(() => {
    const names = Array.from(
      new Set(episodesList.map((ep) => ep.season.trim() || 'Episódios'))
    );
    return names;
  }, [episodesList]);

  useEffect(() => {
    if (episodesList.length > 0) {
      setActiveEpisodeId(episodesList[0].id);
      setActiveSeason(episodesList[0].season.trim() || 'Episódios');
    } else {
      setActiveEpisodeId(null);
      setActiveSeason('');
    }
  }, [clip?.id, episodesList]);

  const activeEpisode = useMemo(() => {
    if (episodesList.length === 0) return null;
    return episodesList.find((ep) => ep.id === activeEpisodeId) ?? episodesList[0];
  }, [episodesList, activeEpisodeId]);

  const seasonEpisodes = useMemo(() => {
    if (seasonNames.length <= 1) return episodesList;
    return episodesList.filter((ep) => (ep.season.trim() || 'Episódios') === activeSeason);
  }, [episodesList, seasonNames, activeSeason]);

  const activePlayerClip = useMemo(() => {
    if (!clip) return null;
    if (!activeEpisode) return clip;
    const epPrimary =
      activeEpisode.videoUrlSubtitled?.trim() ||
      activeEpisode.videoUrlDubbed?.trim() ||
      clip.videoUrl;
    const epLabel = [activeEpisode.season, activeEpisode.episode, activeEpisode.title]
      .filter(Boolean)
      .join(' · ');
    return {
      ...clip,
      title: epLabel ? `${clip.title} — ${epLabel}` : clip.title,
      videoUrl: epPrimary,
      videoUrlSubtitled: activeEpisode.videoUrlSubtitled || '',
      videoUrlDubbed: activeEpisode.videoUrlDubbed || '',
    };
  }, [clip, activeEpisode]);

  const activeEpisodeIndex = useMemo(() => {
    if (!activeEpisode || episodesList.length === 0) return -1;
    return episodesList.findIndex((ep) => ep.id === activeEpisode.id);
  }, [episodesList, activeEpisode]);

  const episodeNav = useMemo<VideoPlayerEpisodeNav | null>(() => {
    if (!activeEpisode || episodesList.length <= 1 || activeEpisodeIndex === -1) return null;
    const prevEp = activeEpisodeIndex > 0 ? episodesList[activeEpisodeIndex - 1] : null;
    const nextEp =
      activeEpisodeIndex < episodesList.length - 1 ? episodesList[activeEpisodeIndex + 1] : null;
    const formatShort = (ep: typeof activeEpisode) =>
      [ep.episode, ep.title].filter(Boolean).join(' · ') || ep.season || 'Episódio';

    return {
      label: formatShort(activeEpisode),
      currentIndex: activeEpisodeIndex,
      total: episodesList.length,
      prevLabel: prevEp ? formatShort(prevEp) : undefined,
      nextLabel: nextEp ? formatShort(nextEp) : undefined,
      onPrev: prevEp
        ? () => {
            setActiveEpisodeId(prevEp.id);
            setActiveSeason(prevEp.season.trim() || 'Episódios');
          }
        : undefined,
      onNext: nextEp
        ? () => {
            setActiveEpisodeId(nextEp.id);
            setActiveSeason(nextEp.season.trim() || 'Episódios');
          }
        : undefined,
    };
  }, [activeEpisode, episodesList, activeEpisodeIndex]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [clip?.id, routeParam]);

  useEffect(() => {
    if (authReady && user && clip?.id) {
      recordProgress(clip.id);
    }
  }, [authReady, user, clip?.id, recordProgress]);

  useEffect(() => {
    if (authReady && clip?.id) {
      void recordTitleViewIfNeeded(clip.id, isAdmin);
    }
  }, [authReady, clip?.id, isAdmin]);

  useEffect(() => {
    if (savedEntry?.stoppedAtSec) {
      setTimeInput(formatTimestamp(savedEntry.stoppedAtSec));
    } else {
      setTimeInput('');
    }
  }, [savedEntry?.stoppedAtSec, clip?.id]);

  const parsedDurationSec = useMemo(() => {
    if (!clip?.duration) return undefined;
    return parseTimestampInput(clip.duration) ?? undefined;
  }, [clip?.duration]);

  const progressPct = useMemo(
    () => getProgressPercent(savedEntry?.stoppedAtSec, parsedDurationSec ?? savedEntry?.durationSec),
    [savedEntry?.stoppedAtSec, savedEntry?.durationSec, parsedDurationSec]
  );

  const handleSaveTimestamp = (e: FormEvent) => {
    e.preventDefault();
    if (!clip) return;
    setTimeError(null);
    setSavedNotice(null);

    const parsed = parseTimestampInput(timeInput);
    if (parsed === null) {
      setTimeError('Use formato como 42:15, 1:15:30 ou apenas os minutos (ex.: 42).');
      return;
    }

    recordProgress(clip.id, {
      stoppedAtSec: parsed,
      durationSec: parsedDurationSec ?? savedEntry?.durationSec,
    });
    setSavedNotice(
      user
        ? `Salvo na sua conta: ${formatTimestamp(parsed) || '00:00'}`
        : `Salvo neste aparelho: ${formatTimestamp(parsed) || '00:00'}`
    );
    window.setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleQuickAdjust = (deltaSec: number) => {
    if (!clip) return;
    const base = savedEntry?.stoppedAtSec ?? 0;
    const next = Math.max(0, Math.min(86400, base + deltaSec));
    recordProgress(clip.id, {
      stoppedAtSec: next,
      durationSec: parsedDurationSec ?? savedEntry?.durationSec,
    });
    setTimeInput(formatTimestamp(next));
    setTimeError(null);
    setSavedNotice(
      next === 0
        ? 'Marcação zerada.'
        : user
        ? `Salvo na sua conta: ${formatTimestamp(next)}`
        : `Salvo neste aparelho: ${formatTimestamp(next)}`
    );
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  const relatedClips = useMemo(
    () => (clip ? getRelatedClips(clip, clips, 4) : []),
    [clip, clips]
  );

  const similarRecs = useMemo(
    () => (clip ? getSimilarRecommendations(clip, recommendations, 3) : []),
    [clip, recommendations]
  );

  if (loading && !clip) {
    return (
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-12 animate-pulse space-y-6">
        <div className="h-4 w-32 bg-white/5 rounded" />
        <div className="h-12 w-2/3 bg-white/5 rounded" />
        <div className="aspect-video w-full bg-white/5 rounded-3xl" />
      </div>
    );
  }

  if (!clip) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20">
        <div className="glass-panel rounded-3xl p-10 sm:p-12 text-center">
          <Film className="w-10 h-10 text-[#60a5fa]/80 mx-auto mb-4" aria-hidden="true" />
          <h1 className="font-serif text-4xl text-[#f4f7fb]">Título não encontrado</h1>
          <p className="mt-3 text-sm text-[#9db0cb] leading-relaxed">
            Esta publicação pode ter sido removida ou o endereço está incorreto.
          </p>
          <Link
            to="/catalogo"
            className="mt-7 inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-lg hover:bg-white transition-all"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Voltar ao catálogo
          </Link>
        </div>
      </div>
    );
  }

  const typeLabel = clip.productionType === 'serie' ? 'Série' : 'Filme';

  return (
    <article className="max-w-7xl mx-auto px-3 sm:px-6 pt-8 sm:pt-12 [@media(orientation:landscape)_and_(max-height:560px)]:pt-3">
      <WatchAuthPromptModal
        clipId={clip.id}
        clipTitle={clip.title}
        productionType={clip.productionType}
      />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/catalogo"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#9db0cb] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Voltar ao catálogo
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <ShareLinkButton clipId={clip.id} title={clip.title} variant="button" />
          {isAdmin && (
            <Link
              to={`/admin?editar=${encodeURIComponent(clip.id)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-[#3b82f6]/15 border border-[#38bdf8]/35 text-[#cbd9ec] hover:text-white hover:bg-[#3b82f6]/25 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
              Editar título
            </Link>
          )}
        </div>
      </div>

      {/* Header */}
      <header className="mb-7 [@media(orientation:landscape)_and_(max-height:560px)]:mb-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#9db0cb] mb-3">
          <span>{typeLabel}</span>
          {clip.seasonEpisode && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{clip.seasonEpisode}</span>
            </>
          )}
          {clip.year && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{clip.year}</span>
            </>
          )}
          {clip.duration && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{clip.duration}</span>
            </>
          )}
        </div>

        <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-medium text-[#f4f7fb] leading-[1.06]">
          {clip.title}
        </h1>
        {shouldShowSeparateOriginalTitle(clip.title, clip.originalTitle) && (
          <p className="mt-2 font-serif italic text-lg sm:text-xl text-[#9db0cb]">
            Título original: {clip.originalTitle}
          </p>
        )}
      </header>

      {/* Aviso de conteúdo */}
      {hasContentWarning(clip.contentWarning) && (
        <div
          role="note"
          aria-label="Aviso de conteúdo"
          className="mb-5 rounded-2xl border border-rose-300/30 bg-rose-950/25 px-4 py-3 sm:px-5 sm:py-3.5 flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-rose-100 leading-snug">
              {getContentWarningTitle(clip.contentWarning)}
            </p>
            <p className="text-xs text-rose-200/85 mt-0.5 leading-relaxed break-words">
              {getContentWarningDescription(clip.contentWarning, clip.contentWarningNote)}
            </p>
          </div>
        </div>
      )}

      {/* Player */}
      <section
        id="player-section"
        aria-label="Reprodutor de vídeo"
        className="scroll-mt-24 [@media(orientation:landscape)_and_(max-height:560px)]:scroll-mt-0"
      >
        {!authReady ? (
          <div className="aspect-video w-full rounded-3xl glass-panel flex items-center justify-center">
            <div className="w-7 h-7 rounded-full border-2 border-white/15 border-t-[#60a5fa] animate-spin" />
          </div>
        ) : !user ? (
          <div className="relative aspect-video w-full rounded-3xl overflow-hidden glass-panel border border-white/12 flex items-center justify-center p-6 text-center">
            {clip.posterUrl && (
              <img
                src={clip.posterUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-25 blur-md scale-105"
              />
            )}
            <div className="relative z-10 max-w-sm space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5 text-[#fde68a]" aria-hidden="true" />
              </div>
              <p className="font-serif text-xl sm:text-2xl text-[#f4f7fb]">
                Faça login para assistir
              </p>
              <p className="text-xs sm:text-sm text-[#cbd9ec] leading-relaxed">
                Entre com sua conta gratuita do Google para liberar a reprodução.
              </p>
            </div>
          </div>
        ) : (
          activePlayerClip && <VideoPlayer clip={activePlayerClip} episodeNav={episodeNav} />
        )}
      </section>

      {/* Ações pessoais e avaliação da comunidade */}
      <ClipActionBar
        clipId={clip.id}
        clipTitle={clip.title}
        productionType={clip.productionType}
        episodeLabel={formatReportEpisodeLabel(activeEpisode)}
      />

      {/* Temporadas e episódios (quando cadastrados) */}
      {episodesList.length > 0 && (
        <section
          aria-label="Temporadas e episódios"
          className="mt-5 glass-panel rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl sm:text-2xl font-medium text-[#f4f7fb]">
              Temporadas e episódios
            </h2>

            {seasonNames.length > 1 && (
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#061024]/70 border border-sky-200/15">
                {seasonNames.map((season) => {
                  const selected = season === activeSeason;
                  return (
                    <button
                      key={season}
                      type="button"
                      onClick={() => setActiveSeason(season)}
                      className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                        selected
                          ? 'bg-[#3b82f6] text-white'
                          : 'text-[#9db0cb] hover:text-white'
                      }`}
                    >
                      {season}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {seasonEpisodes.map((ep) => {
              const isSelected = activeEpisode?.id === ep.id;
              const isFolderEp = Boolean(
                (ep.videoUrlSubtitled && parseVideoLink(ep.videoUrlSubtitled).isFolder) ||
                  (ep.videoUrlDubbed && parseVideoLink(ep.videoUrlDubbed).isFolder)
              );
              const audioLabel = formatAudioSummary({
                videoUrl: '',
                videoUrlSubtitled: ep.videoUrlSubtitled,
                videoUrlDubbed: ep.videoUrlDubbed,
              });
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => {
                    setActiveEpisodeId(ep.id);
                    setActiveSeason(ep.season.trim() || 'Episódios');
                    document
                      .getElementById('player-section')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`text-left rounded-xl p-3 flex items-center gap-3 border transition-all min-w-0 overflow-hidden ${
                    isSelected
                      ? 'bg-[#3b82f6]/20 border-[#38bdf8]/55 shadow-[0_8px_24px_-12px_rgba(56,189,248,0.5)]'
                      : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07] hover:border-sky-200/25'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-[#3b82f6] text-white' : 'bg-white/[0.06] text-[#38bdf8]'
                    }`}
                  >
                    {isFolderEp ? (
                      <Folder className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-[#7dd3fc] truncate tabular-nums">
                      {ep.episode || (isFolderEp ? 'Pasta completa' : 'Episódio')}
                      {audioLabel ? ` · ${audioLabel}` : ''}
                    </p>
                    <p className="text-sm font-medium text-[#f4f7fb] truncate">
                      {ep.title || ep.season || (isFolderEp ? 'Temporada completa' : 'Assistir')}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="text-[11px] font-medium text-[#7dd3fc] shrink-0">Agora</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Barra "Onde parei" */}
      <section
        aria-label="Salvar onde parei"
        className="mt-4 glass-panel rounded-2xl p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#3b82f6]/18 border border-[#38bdf8]/30 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#f4f7fb]">
                {savedEntry?.stoppedAtSec
                  ? `Você parou em ${formatTimestamp(savedEntry.stoppedAtSec)}`
                  : 'Guardar onde parei'}
              </p>
              <p className="text-xs text-[#9db0cb]">
                {user
                  ? 'Sincronizado na sua conta em qualquer aparelho.'
                  : 'Salvo neste aparelho · Entre na sua conta para sincronizar.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveTimestamp} className="flex flex-wrap items-center gap-2 shrink-0">
            <label htmlFor="stopped-at-input" className="sr-only">
              Minuto onde parei
            </label>
            <input
              id="stopped-at-input"
              type="text"
              value={timeInput}
              onChange={(e) => setTimeInput(e.target.value)}
              placeholder="Ex.: 42:15"
              className="w-28 h-9 px-3 glass-input rounded-xl text-xs font-mono text-[#f4f7fb] placeholder:text-[#7e92b0] tabular-nums"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl hover:bg-white transition-colors"
            >
              <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Salvar
            </button>
            <button
              type="button"
              onClick={() => handleQuickAdjust(600)}
              className="h-9 px-2.5 text-xs font-medium rounded-xl border border-sky-200/20 bg-white/[0.05] text-[#cbd9ec] hover:text-white hover:bg-white/[0.1] transition-colors tabular-nums"
            >
              +10m
            </button>
            {savedEntry?.stoppedAtSec ? (
              <button
                type="button"
                onClick={() => handleQuickAdjust(-savedEntry.stoppedAtSec!)}
                aria-label="Zerar marcação"
                className="h-9 px-2.5 rounded-xl border border-white/15 text-[#9db0cb] hover:text-white hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </form>
        </div>

        {progressPct > 0 && (
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#3b82f6] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] font-mono text-[#7dd3fc] tabular-nums">
              {progressPct}% assistido
            </p>
          </div>
        )}

        {savedNotice && (
          <p role="status" className="text-xs text-emerald-300">
            {savedNotice}
          </p>
        )}
        {timeError && (
          <p role="alert" className="text-xs text-[#e879a9]">
            {timeError}
          </p>
        )}
      </section>

      {/* Scene details */}
      <section className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-7">
        <div className="lg:col-span-8 glass-panel rounded-3xl p-7 sm:p-9 space-y-6 overflow-hidden">
          <div>
            <h2 className="text-xs font-semibold tracking-[0.12em] text-[#9db0cb] mb-3">
              Sinopse
            </h2>
            <p className="text-base sm:text-lg text-[#e6eef8] leading-[1.75] max-w-prose break-words">
              {clip.description}
            </p>
          </div>

          {clip.curatorNote && (
            <div className="pt-6 border-t border-white/10">
              <h2 className="text-xs font-semibold tracking-[0.12em] text-[#38bdf8] mb-2">
                Nota da curadoria
              </h2>
              <p className="font-serif italic text-xl text-[#f4f7fb]/90 leading-relaxed max-w-prose break-words">
                “{clip.curatorNote}”
              </p>
            </div>
          )}
        </div>

        <aside className="lg:col-span-4 glass-panel rounded-3xl p-7 overflow-hidden">
          <dl className="divide-y divide-white/10 text-sm">
            {clip.originalTitle && (
              <div className="pb-4">
                <dt className="text-xs text-[#9db0cb] mb-1">Título original</dt>
                <dd className="text-[#f4f7fb] italic break-words">{clip.originalTitle}</dd>
              </div>
            )}

            {clip.characters && (
              <div className={clip.originalTitle ? 'py-4' : 'pb-4'}>
                <dt className="text-xs text-[#9db0cb] mb-1">Personagens</dt>
                <dd className="text-[#f4f7fb] font-medium break-words">{clip.characters}</dd>
              </div>
            )}

            <div className="py-4">
              <dt className="text-xs text-[#9db0cb] mb-1">Representatividade</dt>
              <dd className="text-[#f4f7fb] break-words">{clip.representation}</dd>
            </div>

            {clip.country && (
              <div className="py-4">
                <dt className="text-xs text-[#9db0cb] mb-1">País de origem</dt>
                <dd className="text-[#f4f7fb] break-words">{clip.country}</dd>
              </div>
            )}

            {getEndingTypeLabel(clip.endingType) && (
              <div className="py-4">
                <dt className="text-xs text-[#9db0cb] mb-1">Tipo de final</dt>
                <dd className="text-[#f4f7fb] break-words">{getEndingTypeLabel(clip.endingType)}</dd>
              </div>
            )}

            {clip.isUpcoming && (
              <div className="py-4">
                <dt className="text-xs text-[#9db0cb] mb-1">Estreia prevista</dt>
                <dd className="text-[#7dd3fc] font-medium break-words">
                  {clip.releaseDate || 'Em breve'}
                </dd>
              </div>
            )}

            <div className="pt-4">
              <dt className="text-xs text-[#9db0cb] mb-1">Categorias</dt>
              <dd className="flex flex-wrap gap-x-2 gap-y-1 text-[#cbd9ec]">
                {clip.categoryIds.length > 0 ? (
                  clip.categoryIds.map((slug, idx) => (
                    <span key={slug} className="inline-flex items-center gap-2">
                      {idx > 0 && <span aria-hidden="true" className="text-[#7e92b0]">·</span>}
                      <Link
                        to={`/catalogo?categoria=${encodeURIComponent(slug)}`}
                        className="hover:text-[#38bdf8] transition-colors underline decoration-white/15 underline-offset-4"
                      >
                        {getCategoryName(slug)}
                      </Link>
                    </span>
                  ))
                ) : (
                  <span>Geral</span>
                )}
              </dd>
            </div>
          </dl>
        </aside>
      </section>

      {/* Related clips */}
      {relatedClips.length > 0 && (
        <section className="pt-16">
          <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#f4f7fb] mb-7">
            Outros títulos relacionados
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
            {relatedClips.map((item) => (
              <ClipCard key={item.id} clip={item} />
            ))}
          </div>
        </section>
      )}

      {/* Similar recommendations */}
      {similarRecs.length > 0 && (
        <section className="pt-20">
          <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#f4f7fb] mb-7">
            Recomendações semelhantes
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {similarRecs.map((rec) => (
              <RecommendationCard key={rec.id} recommendation={rec} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
