import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Plus, Search, Sparkles, X } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { getClipPath } from '../utils/clipSlug';
import { useLibrary } from '../context/LibraryContext';
import { hasContentWarning } from '../utils/contentWarning';
import { searchCatalogFuzzy } from '../utils/fuzzySearch';
import { shouldShowSeparateOriginalTitle } from '../utils/originalTitles';
import { PosterImage } from './PosterImage';
import { SuggestTitleForm } from './SuggestTitleForm';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function GlobalSearchModal({ open, onClose }: GlobalSearchModalProps) {
  const { clips, recommendations } = useCatalog();
  const { library, addSearchQuery, removeSearchQuery } = useLibrary();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [showSuggestForm, setShowSuggestForm] = useState(false);

  useEffect(() => {
    if (!open) return;
    setShowSuggestForm(false);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const results = useMemo(
    () => searchCatalogFuzzy(clips, recommendations, query, 6),
    [clips, recommendations, query]
  );

  const trimmedQuery = query.trim();
  const hasExact = results.exactClips.length > 0 || results.exactRecs.length > 0;
  const hasSimilar = results.similarClips.length > 0 || results.similarRecs.length > 0;
  const hasAny = hasExact || hasSimilar;

  if (!open) return null;

  const goToCatalogSearch = () => {
    if (trimmedQuery) {
      addSearchQuery(trimmedQuery);
    }
    const target = trimmedQuery ? `/catalogo?q=${encodeURIComponent(trimmedQuery)}` : '/catalogo';
    onClose();
    navigate(target);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-20 bg-[#020617]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Buscar filmes e séries"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl glass-panel rounded-3xl overflow-hidden shadow-[0_28px_70px_-16px_rgba(2,6,23,0.95)] flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6" aria-hidden="true">
          <div className="h-[2px] w-full spectrum-rule opacity-90 rounded-full" />
        </div>

        {/* Input bar */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 flex items-center gap-3">
          <Search className="w-5 h-5 text-[#38bdf8] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (showSuggestForm) setShowSuggestForm(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results.exactClips.length === 1) {
                onClose();
                navigate(getClipPath(results.exactClips[0].item, clips));
              }
            }}
            placeholder="Buscar filme ou série pelo nome (aceita erros de digitação)..."
            className="flex-1 bg-transparent text-sm sm:text-base text-[#f4f7fb] placeholder:text-[#7e92b0] focus:outline-none min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Limpar busca"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca"
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#9db0cb] hover:text-white bg-white/[0.06] hover:bg-white/[0.12] transition-colors shrink-0"
          >
            Esc
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-5">
          {!trimmedQuery ? (
            showSuggestForm ? (
              <SuggestTitleForm
                compact
                onCancel={() => setShowSuggestForm(false)}
              />
            ) : (
              <div className="py-5 space-y-5">
                {library.searchHistory.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7dd3fc]">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Pesquisas recentes
                      </span>
                      <Link
                        to="/historico"
                        onClick={onClose}
                        className="text-[11px] text-[#9db0cb] hover:text-white transition-colors"
                      >
                        Ver histórico
                      </Link>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {library.searchHistory.slice(0, 8).map((entry) => (
                        <div
                          key={entry.query}
                          className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1.5 rounded-xl bg-white/[0.06] border border-sky-200/15 text-xs text-[#e6eef8]"
                        >
                          <button
                            type="button"
                            onClick={() => setQuery(entry.query)}
                            className="hover:text-[#38bdf8] transition-colors"
                          >
                            {entry.query}
                          </button>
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
                  </div>
                )}

                <div className="text-center space-y-4">
                  <p className="text-sm text-[#9db0cb] max-w-md mx-auto leading-relaxed">
                    Digite o nome do filme, série ou personagem. Mesmo que você erre uma letra ou acento, mostramos os títulos parecidos.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={goToCatalogSearch}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-white/[0.07] border border-white/15 text-[#f4f7fb] hover:bg-white/[0.12] transition-colors"
                    >
                      Busca avançada no catálogo
                      <ArrowRight className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSuggestForm(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#3b82f6]/18 border border-[#38bdf8]/35 text-[#dbeafe] hover:text-white hover:bg-[#3b82f6]/28 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
                      Sugerir um título
                    </button>
                  </div>
                </div>
              </div>
            )
          ) : (
            <>
              {/* Exact clip matches */}
              {results.exactClips.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7dd3fc] px-1">
                    No acervo ({results.exactClips.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.exactClips.slice(0, 8).map(({ item: clip }) => (
                      <Link
                        key={clip.id}
                        to={getClipPath(clip, clips)}
                        onClick={() => {
                          if (trimmedQuery) addSearchQuery(trimmedQuery);
                          onClose();
                        }}
                        className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.08] border border-transparent hover:border-sky-200/15 transition-all group"
                      >
                        <div className="w-11 h-16 rounded-lg overflow-hidden shrink-0">
                          <PosterImage
                            src={clip.posterUrl}
                            alt={clip.title}
                            title={clip.title}
                            aspectClass="w-full h-full"
                            compact
                            blurred={hasContentWarning(clip.contentWarning)}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#f4f7fb] group-hover:text-white truncate">
                            {clip.title}
                          </p>
                          <p className="text-xs text-[#9db0cb] truncate">
                            {shouldShowSeparateOriginalTitle(clip.title, clip.originalTitle)
                              ? `${clip.originalTitle} · `
                              : ''}
                            {clip.productionType === 'serie' ? 'Série' : 'Filme'}
                            {clip.year ? ` · ${clip.year}` : ''}
                            {clip.characters ? ` · ${clip.characters}` : ''}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#7e92b0] group-hover:text-[#38bdf8] shrink-0 transition-colors" aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Exact recommendation matches */}
              {results.exactRecs.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9db0cb] px-1">
                    Nas recomendações ({results.exactRecs.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.exactRecs.slice(0, 4).map(({ item: rec }) => (
                      <Link
                        key={rec.id}
                        to="/recomendacoes"
                        onClick={onClose}
                        className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.08] transition-colors group"
                      >
                        <div className="w-10 h-14 rounded-lg overflow-hidden shrink-0">
                          <PosterImage
                            src={rec.posterUrl}
                            alt={rec.title}
                            title={rec.title}
                            aspectClass="w-full h-full"
                            compact
                            blurred={hasContentWarning(rec.contentWarning)}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#f4f7fb] truncate">{rec.title}</p>
                          <p className="text-xs text-[#9db0cb] truncate">
                            Indicação · {rec.productionType === 'serie' ? 'Série' : 'Filme'}
                            {rec.year ? ` · ${rec.year}` : ''}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#7e92b0] group-hover:text-[#38bdf8] shrink-0" aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Fuzzy / similar matches */}
              {hasSimilar && (!hasExact || results.similarClips.length > 0) && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 px-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" aria-hidden="true" />
                    <p className="text-xs font-medium text-[#cbd9ec]">
                      {hasExact
                        ? 'Títulos parecidos'
                        : `Não encontramos exatamente “${trimmedQuery}”. Você quis dizer:`}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    {results.similarClips.slice(0, hasExact ? 3 : 6).map(({ item: clip }) => (
                      <Link
                        key={`sim-${clip.id}`}
                        to={getClipPath(clip, clips)}
                        onClick={onClose}
                        className="flex items-center gap-3 p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-sky-200/10 hover:border-sky-200/25 transition-all group"
                      >
                        <div className="w-11 h-16 rounded-lg overflow-hidden shrink-0">
                          <PosterImage
                            src={clip.posterUrl}
                            alt={clip.title}
                            title={clip.title}
                            aspectClass="w-full h-full"
                            compact
                            blurred={hasContentWarning(clip.contentWarning)}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#f4f7fb] group-hover:text-white truncate">
                            {clip.title}
                          </p>
                          <p className="text-xs text-[#9db0cb] truncate">
                            {shouldShowSeparateOriginalTitle(clip.title, clip.originalTitle)
                              ? `${clip.originalTitle} · `
                              : ''}
                            {clip.productionType === 'serie' ? 'Série' : 'Filme'}
                            {clip.year ? ` · ${clip.year}` : ''}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#7e92b0] group-hover:text-[#38bdf8] shrink-0" aria-hidden="true" />
                      </Link>
                    ))}

                    {!hasExact &&
                      results.similarRecs.slice(0, 3).map(({ item: rec }) => (
                        <Link
                          key={`sim-rec-${rec.id}`}
                          to="/recomendacoes"
                          onClick={onClose}
                          className="flex items-center gap-3 p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 transition-all group"
                        >
                          <div className="w-10 h-14 rounded-lg overflow-hidden shrink-0">
                            <PosterImage
                              src={rec.posterUrl}
                              alt={rec.title}
                              title={rec.title}
                              aspectClass="w-full h-full"
                              compact
                              blurred={hasContentWarning(rec.contentWarning)}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#f4f7fb] truncate">{rec.title}</p>
                            <p className="text-xs text-[#9db0cb] truncate">
                              Indicação · {rec.productionType === 'serie' ? 'Série' : 'Filme'}
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-[#7e92b0] group-hover:text-[#38bdf8] shrink-0" aria-hidden="true" />
                        </Link>
                      ))}
                  </div>
                </div>
              )}

              {/* Missing title suggestion prompt or inline form */}
              {!hasAny ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#cbd9ec] text-center py-2">
                    Não encontramos <strong className="text-white">“{trimmedQuery}”</strong> no acervo ainda.
                  </p>
                  <SuggestTitleForm initialTitle={trimmedQuery} compact onCancel={onClose} />
                </div>
              ) : showSuggestForm ? (
                <SuggestTitleForm
                  initialTitle={trimmedQuery}
                  compact
                  onCancel={() => setShowSuggestForm(false)}
                />
              ) : (
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={goToCatalogSearch}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#cbd9ec] hover:text-white transition-colors"
                  >
                    Ver busca no catálogo
                    <ArrowRight className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSuggestForm(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-[#3b82f6]/18 border border-[#38bdf8]/35 text-[#dbeafe] hover:text-white hover:bg-[#3b82f6]/28 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
                    {hasExact
                      ? 'Não era esse? Sugerir título'
                      : `Não é nenhum desses? Sugerir “${trimmedQuery}”`}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
