import { FormEvent, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Heart,
  ListPlus,
  Plus,
  Star,
  X,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useLibrary } from '../context/LibraryContext';
import { ProductionType } from '../types';
import { ReportVideoButton } from './ReportVideoButton';

interface ClipActionBarProps {
  clipId: string;
  clipTitle: string;
  productionType?: ProductionType;
  episodeLabel?: string;
}

export function ClipActionBar({
  clipId,
  clipTitle,
  productionType = 'filme',
  episodeLabel = '',
}: ClipActionBarProps) {
  const { user } = useCatalog();
  const {
    library,
    isFavorite,
    isWatchLater,
    isWatched,
    getUserRating,
    getClipStats,
    toggleFavorite,
    toggleWatchLater,
    toggleWatched,
    setRating,
    createCustomList,
    toggleInCustomList,
  } = useLibrary();

  const [listModalOpen, setListModalOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListError, setNewListError] = useState<string | null>(null);

  useEffect(() => {
    if (!ratingOpen && !listModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRatingOpen(false);
        setListModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ratingOpen, listModalOpen]);

  const fav = isFavorite(clipId);
  const later = isWatchLater(clipId);
  const watched = isWatched(clipId);
  const userRating = getUserRating(clipId);
  const stats = getClipStats(clipId);

  const listsContaining = library.customLists.filter((list) =>
    list.clipIds.includes(clipId)
  ).length;

  const handleCreateAndAdd = (e: FormEvent) => {
    e.preventDefault();
    const clean = newListName.trim();
    if (clean.length < 2) {
      setNewListError('Informe um nome com pelo menos 2 caracteres.');
      return;
    }
    setNewListError(null);
    const createdId = createCustomList(clean);
    if (createdId) {
      toggleInCustomList(createdId, clipId);
      setNewListName('');
    }
  };

  return (
    <>
      <section
        aria-label="Ações da minha biblioteca"
        className="mt-4 glass-panel rounded-2xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleFavorite(clipId)}
            aria-pressed={fav}
            className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-xs font-medium border transition-all whitespace-nowrap ${
              fav
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-100'
                : 'bg-white/[0.05] border-white/15 text-[#dbeafe] hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${fav ? 'fill-rose-400 text-rose-400' : 'text-rose-300'}`}
              aria-hidden="true"
            />
            {fav ? 'Favoritado' : 'Favoritar'}
          </button>

          <button
            type="button"
            onClick={() => toggleWatchLater(clipId)}
            aria-pressed={later}
            className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-xs font-medium border transition-all whitespace-nowrap ${
              later
                ? 'bg-[#3b82f6]/25 border-[#38bdf8]/55 text-white'
                : 'bg-white/[0.05] border-white/15 text-[#dbeafe] hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${later ? 'fill-[#38bdf8] text-[#38bdf8]' : 'text-[#7dd3fc]'}`}
              aria-hidden="true"
            />
            {later ? 'Salvo p/ depois' : 'Assistir depois'}
          </button>

          <button
            type="button"
            onClick={() => toggleWatched(clipId)}
            aria-pressed={watched}
            className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-xs font-medium border transition-all whitespace-nowrap ${
              watched
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                : 'bg-white/[0.05] border-white/15 text-[#dbeafe] hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            <CheckCircle2
              className={`w-4 h-4 ${watched ? 'text-emerald-300' : 'text-[#9db0cb]'}`}
              aria-hidden="true"
            />
            {watched ? 'Assistido' : 'Marcar assistido'}
          </button>

          <button
            type="button"
            onClick={() => setRatingOpen(true)}
            aria-expanded={ratingOpen}
            aria-haspopup="dialog"
            className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-xs font-medium border transition-all whitespace-nowrap ${
              userRating !== null
                ? 'bg-amber-400/20 border-amber-300/50 text-amber-100'
                : 'bg-white/[0.05] border-white/15 text-[#dbeafe] hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            <Star
              className={`w-4 h-4 ${userRating !== null ? 'fill-amber-300 text-amber-300' : 'text-amber-200'}`}
              aria-hidden="true"
            />
            <span className="tabular-nums">
              {userRating !== null ? `Sua nota: ${userRating}/10` : 'Avaliar'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setListModalOpen(true)}
            className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-xs font-medium border transition-all whitespace-nowrap ${
              listsContaining > 0
                ? 'bg-violet-500/20 border-violet-300/45 text-violet-100'
                : 'bg-white/[0.05] border-white/15 text-[#dbeafe] hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            <ListPlus className="w-4 h-4 text-violet-300" aria-hidden="true" />
            {listsContaining > 0 ? `Em ${listsContaining} ${listsContaining === 1 ? 'lista' : 'listas'}` : 'Adicionar à lista'}
          </button>

          <ReportVideoButton
            clipId={clipId}
            clipTitle={clipTitle}
            productionType={productionType}
            episodeLabel={episodeLabel}
          />
        </div>

        {/* Real community rating & sync hint */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9db0cb] lg:justify-end">
          {stats && stats.averageRating !== null && (
            <span className="inline-flex items-center gap-1 text-amber-200 tabular-nums font-medium">
              <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" aria-hidden="true" />
              {stats.averageRating.toFixed(1).replace('.', ',')}/10
              <span className="text-[#9db0cb] font-normal">
                · {stats.ratingCount} {stats.ratingCount === 1 ? 'avaliação' : 'avaliações'}
              </span>
            </span>
          )}
          {stats && stats.favoritesCount > 0 && (
            <span className="tabular-nums">
              {stats.favoritesCount} {stats.favoritesCount === 1 ? 'favorito' : 'favoritos'}
            </span>
          )}
          <span className="text-[11px] text-[#7e92b0]">
            {user ? 'Sincronizado na conta' : 'Salvo neste aparelho'}
          </span>
        </div>
      </section>

      {/* Rating Modal (Portal to escape stacking context & never clip on mobile) */}
      {ratingOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020617]/75 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label={`Avaliar ${clipTitle} de 0 a 10`}
            onClick={() => setRatingOpen(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl bg-[#08152e]/95 backdrop-blur-2xl border border-sky-200/25 overflow-hidden shadow-[0_28px_70px_-14px_rgba(2,6,23,0.95)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6" aria-hidden="true">
                <div className="h-[2px] w-full spectrum-rule opacity-90 rounded-full" />
              </div>
              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs tracking-[0.12em] text-amber-300 mb-1">
                      Sua nota (0 a 10)
                    </p>
                    <h2 className="font-serif text-2xl text-[#f4f7fb] truncate">
                      {clipTitle}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRatingOpen(false)}
                    aria-label="Fechar avaliador"
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-6 gap-2">
                  {Array.from({ length: 11 }, (_, score) => {
                    const selected = userRating === score;
                    return (
                      <button
                        key={score}
                        type="button"
                        onClick={() => {
                          setRating(clipId, score);
                          setRatingOpen(false);
                        }}
                        className={`h-11 rounded-xl text-sm font-mono font-semibold tabular-nums border transition-all active:scale-95 ${
                          selected
                            ? 'bg-amber-300 text-[#050811] border-amber-200 shadow-sm'
                            : 'bg-white/[0.06] text-[#f4f7fb] border-white/15 hover:bg-white/[0.16]'
                        }`}
                      >
                        {score}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  {userRating !== null ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRating(clipId, null);
                        setRatingOpen(false);
                      }}
                      className="text-xs font-medium text-[#9db0cb] hover:text-rose-200 transition-colors"
                    >
                      Remover minha nota
                    </button>
                  ) : (
                    <p className="text-xs text-[#7e92b0]">Toque em um número para salvar</p>
                  )}
                  <button
                    type="button"
                    onClick={() => setRatingOpen(false)}
                    className="text-xs font-medium text-[#cbd9ec] hover:text-white px-3 py-1.5 rounded-lg hover:bg-white/10 transition-colors"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Custom Lists Modal (Portal) */}
      {listModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020617]/75 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label={`Adicionar ${clipTitle} a uma lista`}
            onClick={() => setListModalOpen(false)}
          >
            <div
              className="w-full max-w-md glass-panel rounded-3xl overflow-hidden shadow-[0_28px_70px_-14px_rgba(2,6,23,0.95)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6" aria-hidden="true">
                <div className="h-[2px] w-full spectrum-rule opacity-90 rounded-full" />
              </div>
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs tracking-[0.12em] text-[#38bdf8] mb-1">Minhas listas</p>
                  <h2 className="font-serif text-2xl text-[#f4f7fb] truncate">
                    {clipTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setListModalOpen(false)}
                  aria-label="Fechar listas"
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {library.customLists.length === 0 ? (
                <p className="text-xs text-[#9db0cb] leading-relaxed">
                  Você ainda não criou nenhuma lista personalizada. Crie a primeira abaixo!
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {library.customLists.map((list) => {
                    const included = list.clipIds.includes(clipId);
                    return (
                      <button
                        key={list.id}
                        type="button"
                        onClick={() => toggleInCustomList(list.id, clipId)}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                          included
                            ? 'bg-[#3b82f6]/20 border-[#38bdf8]/50 text-white'
                            : 'bg-white/[0.04] border-white/10 text-[#cbd9ec] hover:bg-white/[0.08]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{list.name}</p>
                          <p className="text-[11px] text-[#9db0cb] tabular-nums">
                            {list.clipIds.length} {list.clipIds.length === 1 ? 'título' : 'títulos'}
                          </p>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                            included ? 'bg-[#38bdf8] text-[#050811]' : 'bg-white/10 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <form onSubmit={handleCreateAndAdd} className="pt-3 border-t border-white/10 space-y-2.5">
                <label htmlFor="new-list-modal-input" className="text-xs font-medium text-[#cbd9ec] block">
                  Criar nova lista e adicionar este título
                </label>
                <div className="flex gap-2">
                  <input
                    id="new-list-modal-input"
                    type="text"
                    value={newListName}
                    onChange={(e) => setNewListName(e.target.value)}
                    placeholder="Ex.: Favoritos de verão"
                    maxLength={80}
                    className="flex-1 h-10 px-3 glass-input rounded-xl text-xs text-[#f4f7fb] placeholder:text-[#7e92b0]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 h-10 px-3.5 rounded-xl bg-[#f4f7fb] text-[#050811] text-xs font-semibold hover:bg-white transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Criar
                  </button>
                </div>
                {newListError && (
                  <p role="alert" className="text-xs text-[#e879a9]">
                    {newListError}
                  </p>
                )}
              </form>
            </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
