import { FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  CheckCircle2,
  Heart,
  List,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { ClipCard } from '../components/ClipCard';
import { PosterImage } from '../components/PosterImage';
import { useCatalog } from '../context/CatalogContext';
import { useLibrary } from '../context/LibraryContext';
import { ClipItem } from '../types';
import { getClipPath } from '../utils/clipSlug';

type LibraryTab = 'favorites' | 'watchLater' | 'watched' | 'rated' | 'lists';

export function LibraryPage() {
  const { clips, user, loading } = useCatalog();
  const {
    library,
    toggleFavorite,
    toggleWatchLater,
    toggleWatched,
    setRating,
    createCustomList,
    renameCustomList,
    deleteCustomList,
    toggleInCustomList,
    moveInCustomList,
  } = useLibrary();

  const [activeTab, setActiveTab] = useState<LibraryTab>('favorites');
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [listError, setListError] = useState<string | null>(null);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [editListName, setEditListName] = useState('');
  const [editListDesc, setEditListDesc] = useState('');

  const clipMap = useMemo(() => new Map(clips.map((c) => [c.id, c])), [clips]);

  const resolveClips = (ids: string[]): ClipItem[] =>
    ids.map((id) => clipMap.get(id)).filter((c): c is ClipItem => Boolean(c));

  const favoriteClips = useMemo(() => resolveClips(library.favorites), [library.favorites, clipMap]);
  const watchLaterClips = useMemo(() => resolveClips(library.watchLater), [library.watchLater, clipMap]);
  const watchedClips = useMemo(() => resolveClips(library.watched), [library.watched, clipMap]);
  const ratedEntries = useMemo(
    () =>
      Object.entries(library.ratings)
        .map(([id, score]) => ({ clip: clipMap.get(id), score }))
        .filter((entry): entry is { clip: ClipItem; score: number } => Boolean(entry.clip))
        .sort((a, b) => b.score - a.score || a.clip.title.localeCompare(b.clip.title, 'pt-BR')),
    [library.ratings, clipMap]
  );

  const selectedList = useMemo(() => {
    if (library.customLists.length === 0) return null;
    return library.customLists.find((l) => l.id === selectedListId) ?? library.customLists[0];
  }, [library.customLists, selectedListId]);

  const handleCreateList = (e: FormEvent) => {
    e.preventDefault();
    const clean = newListName.trim();
    if (clean.length < 2) {
      setListError('Dê um nome com pelo menos 2 caracteres para a lista.');
      return;
    }
    setListError(null);
    const createdId = createCustomList(clean, newListDesc);
    if (createdId) {
      setSelectedListId(createdId);
      setNewListName('');
      setNewListDesc('');
    }
  };

  const startRename = (id: string, name: string, description = '') => {
    setEditingListId(id);
    setEditListName(name);
    setEditListDesc(description);
  };

  const handleSaveRename = (e: FormEvent) => {
    e.preventDefault();
    if (!editingListId || editListName.trim().length < 2) return;
    renameCustomList(editingListId, editListName, editListDesc);
    setEditingListId(null);
  };

  const stillLoading = loading && clips.length === 0;
  const tabs: { id: LibraryTab; label: string; count: number; icon: typeof Heart }[] = [
    { id: 'favorites', label: 'Favoritos', count: stillLoading ? library.favorites.length : favoriteClips.length, icon: Heart },
    { id: 'watchLater', label: 'Assistir depois', count: stillLoading ? library.watchLater.length : watchLaterClips.length, icon: Bookmark },
    { id: 'watched', label: 'Assistidos', count: stillLoading ? library.watched.length : watchedClips.length, icon: CheckCircle2 },
    { id: 'rated', label: 'Avaliados', count: stillLoading ? Object.keys(library.ratings).length : ratedEntries.length, icon: Star },
    { id: 'lists', label: 'Minhas listas', count: library.customLists.length, icon: List },
  ];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14 pb-12 space-y-7">
      <header className="space-y-2.5">
        <p className="text-xs tracking-[0.14em] text-[#38bdf8]">Central pessoal</p>
        <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight">
          Favoritos e listas
        </h1>
        <p className="text-sm sm:text-base text-[#9db0cb] max-w-2xl leading-relaxed">
          Organize seus filmes e séries favoritos, títulos para ver depois, produções já assistidas, notas de 0 a 10 e listas personalizadas.{' '}
          <span className="text-[#cbd9ec]">
            {user
              ? 'Tudo é sincronizado automaticamente na sua conta.'
              : 'Salvo neste aparelho — entre com Google para sincronizar em outros dispositivos.'}
          </span>
        </p>
      </header>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Seções da minha biblioteca"
        className="glass-panel rounded-2xl p-1.5 inline-flex items-center gap-1 overflow-x-auto max-w-full"
      >
        {tabs.map((tab) => {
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
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? 'text-[#050811]/70' : 'text-[#7e92b0]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {stillLoading && activeTab !== 'lists' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="glass-panel rounded-xl p-2 space-y-2.5 animate-pulse">
              <div className="aspect-[2/3] rounded-lg bg-white/5" />
              <div className="h-3.5 w-3/4 bg-white/5 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {activeTab === 'favorites' && (
            <LibraryGridSection
              items={favoriteClips}
              emptyTitle="Nenhum favorito ainda"
              emptyText="Toque no botão Favoritar na página de qualquer filme ou série para guardar aqui."
              removeLabel={(clip) => `Remover ${clip.title} dos favoritos`}
              onRemove={(clip) => toggleFavorite(clip.id)}
            />
          )}

          {activeTab === 'watchLater' && (
            <LibraryGridSection
              items={watchLaterClips}
              emptyTitle="Sua fila está vazia"
              emptyText="Use Assistir depois em qualquer produção para montar sua lista de próximas sessões."
              removeLabel={(clip) => `Remover ${clip.title} de assistir depois`}
              onRemove={(clip) => toggleWatchLater(clip.id)}
            />
          )}

          {activeTab === 'watched' && (
            <LibraryGridSection
              items={watchedClips}
              emptyTitle="Nenhum título marcado como assistido"
              emptyText="Marque os filmes e séries que você já terminou para melhorar suas recomendações."
              removeLabel={(clip) => `Desmarcar ${clip.title} como assistido`}
              onRemove={(clip) => toggleWatched(clip.id)}
            />
          )}
        </>
      )}

      {activeTab === 'rated' && (
        ratedEntries.length === 0 ? (
          <EmptyState
            title="Você ainda não avaliou nenhum título"
            text="Dê notas de 0 a 10 para filmes e séries que você assistiu e acompanhe seu ranking pessoal."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ratedEntries.map(({ clip, score }) => (
              <div
                key={clip.id}
                className="glass-panel rounded-2xl p-3.5 flex items-center gap-3.5"
              >
                <Link to={getClipPath(clip, clips)} className="w-16 h-24 rounded-xl overflow-hidden shrink-0">
                  <PosterImage
                    src={clip.posterUrl}
                    alt={clip.title}
                    title={clip.title}
                    aspectClass="w-full h-full"
                    compact
                  />
                </Link>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Link
                    to={getClipPath(clip, clips)}
                    className="font-serif text-xl text-[#f4f7fb] hover:text-white truncate block"
                  >
                    {clip.title}
                  </Link>
                  <p className="text-xs text-[#9db0cb]">
                    {clip.productionType === 'serie' ? 'Série' : 'Filme'}
                    {clip.year ? ` · ${clip.year}` : ''}
                  </p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="inline-flex items-center gap-1 text-sm font-mono font-semibold text-amber-200 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" aria-hidden="true" />
                      {score}/10
                    </span>
                    <button
                      type="button"
                      onClick={() => setRating(clip.id, null)}
                      className="text-xs text-[#9db0cb] hover:text-rose-200 transition-colors ml-auto"
                    >
                      Remover nota
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'lists' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Sidebar: create + select lists */}
          <div className="lg:col-span-4 space-y-4">
            <form onSubmit={handleCreateList} className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
              <h2 className="font-serif text-2xl text-[#f4f7fb]">Nova lista</h2>
              <div>
                <label htmlFor="create-list-name" className="text-xs text-[#9db0cb] block mb-1">
                  Nome da lista
                </label>
                <input
                  id="create-list-name"
                  type="text"
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="Ex.: Romances leves para domingo"
                  maxLength={80}
                  className="w-full h-10 px-3 glass-input rounded-xl text-sm text-[#f4f7fb] placeholder:text-[#7e92b0]"
                />
              </div>
              <div>
                <label htmlFor="create-list-desc" className="text-xs text-[#9db0cb] block mb-1">
                  Descrição (opcional)
                </label>
                <input
                  id="create-list-desc"
                  type="text"
                  value={newListDesc}
                  onChange={(e) => setNewListDesc(e.target.value)}
                  placeholder="Uma nota curta sobre o tema"
                  maxLength={240}
                  className="w-full h-10 px-3 glass-input rounded-xl text-xs text-[#f4f7fb] placeholder:text-[#7e92b0]"
                />
              </div>
              {listError && (
                <p role="alert" className="text-xs text-[#e879a9]">
                  {listError}
                </p>
              )}
              <button
                type="submit"
                className="w-full h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#f4f7fb] text-[#050811] text-xs font-semibold hover:bg-white transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Criar lista
              </button>
            </form>

            {library.customLists.length > 0 && (
              <div className="glass-panel rounded-2xl p-2.5 space-y-1.5">
                {library.customLists.map((list) => {
                  const selected = selectedList?.id === list.id;
                  return (
                    <button
                      key={list.id}
                      type="button"
                      onClick={() => setSelectedListId(list.id)}
                      className={`w-full text-left px-3.5 py-3 rounded-xl border transition-all ${
                        selected
                          ? 'bg-[#3b82f6]/20 border-[#38bdf8]/45 text-white'
                          : 'bg-transparent border-transparent text-[#cbd9ec] hover:bg-white/[0.06]'
                      }`}
                    >
                      <p className="text-sm font-medium truncate">{list.name}</p>
                      <p className="text-[11px] text-[#9db0cb] tabular-nums">
                        {list.clipIds.length} {list.clipIds.length === 1 ? 'título' : 'títulos'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right pane: selected list items + reorder/remove */}
          <div className="lg:col-span-8">
            {!selectedList ? (
              <EmptyState
                title="Crie sua primeira lista personalizada"
                text="Separe filmes por humor, temática, maratonas com amigos ou recomendações para compartilhar."
              />
            ) : (
              <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
                {editingListId === selectedList.id ? (
                  <form onSubmit={handleSaveRename} className="space-y-3 pb-4 border-b border-white/10">
                    <input
                      type="text"
                      value={editListName}
                      onChange={(e) => setEditListName(e.target.value)}
                      aria-label="Novo nome da lista"
                      className="w-full h-10 px-3 glass-input rounded-xl text-sm text-[#f4f7fb]"
                    />
                    <input
                      type="text"
                      value={editListDesc}
                      onChange={(e) => setEditListDesc(e.target.value)}
                      aria-label="Nova descrição da lista"
                      placeholder="Descrição opcional"
                      className="w-full h-10 px-3 glass-input rounded-xl text-xs text-[#f4f7fb]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="h-9 px-4 rounded-xl bg-[#f4f7fb] text-[#050811] text-xs font-semibold hover:bg-white"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingListId(null)}
                        className="h-9 px-4 rounded-xl border border-white/15 text-xs text-[#cbd9ec] hover:bg-white/10"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/10">
                    <div className="min-w-0">
                      <h2 className="font-serif text-3xl text-[#f4f7fb] break-words">
                        {selectedList.name}
                      </h2>
                      {selectedList.description && (
                        <p className="mt-1 text-sm text-[#9db0cb] break-words">
                          {selectedList.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          startRename(selectedList.id, selectedList.name, selectedList.description)
                        }
                        aria-label={`Renomear lista ${selectedList.name}`}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white/[0.06] border border-white/15 text-xs text-[#dbeafe] hover:bg-white/[0.12]"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Renomear
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteCustomList(selectedList.id);
                          setSelectedListId(null);
                        }}
                        aria-label={`Excluir lista ${selectedList.name}`}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-100 hover:bg-rose-500/25"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Excluir
                      </button>
                    </div>
                  </div>
                )}

                {selectedList.clipIds.length === 0 ? (
                  <div className="py-8 text-center space-y-3">
                    <p className="text-sm text-[#9db0cb]">
                      Esta lista ainda não tem títulos. Abra qualquer filme ou série e clique em “Adicionar à lista”.
                    </p>
                    <Link
                      to="/catalogo"
                      className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-white/[0.08] border border-white/15 text-xs font-medium text-[#f4f7fb] hover:bg-white/[0.14]"
                    >
                      Explorar catálogo
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedList.clipIds.map((clipId, idx) => {
                      const clip = clipMap.get(clipId);
                      if (!clip) return null;
                      return (
                        <div
                          key={clipId}
                          className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/[0.03] border border-white/10"
                        >
                          <span className="w-6 text-center font-mono text-xs text-[#7e92b0] tabular-nums shrink-0">
                            {idx + 1}
                          </span>
                          <Link
                            to={getClipPath(clip, clips)}
                            className="w-12 h-16 rounded-lg overflow-hidden shrink-0"
                          >
                            <PosterImage
                              src={clip.posterUrl}
                              alt={clip.title}
                              title={clip.title}
                              aspectClass="w-full h-full"
                              compact
                            />
                          </Link>
                          <div className="min-w-0 flex-1">
                            <Link
                              to={getClipPath(clip, clips)}
                              className="text-sm font-medium text-[#f4f7fb] hover:text-white truncate block"
                            >
                              {clip.title}
                            </Link>
                            <p className="text-xs text-[#9db0cb] truncate">
                              {clip.productionType === 'serie' ? 'Série' : 'Filme'}
                              {clip.year ? ` · ${clip.year}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveInCustomList(selectedList.id, clipId, 'up')}
                              aria-label={`Subir ${clip.title}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === selectedList.clipIds.length - 1}
                              onClick={() => moveInCustomList(selectedList.id, clipId, 'down')}
                              aria-label={`Descer ${clip.title}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleInCustomList(selectedList.id, clipId)}
                              aria-label={`Remover ${clip.title} de ${selectedList.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-rose-200 hover:bg-rose-500/15"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function LibraryGridSection({
  items,
  emptyTitle,
  emptyText,
  removeLabel,
  onRemove,
}: {
  items: ClipItem[];
  emptyTitle: string;
  emptyText: string;
  removeLabel: (clip: ClipItem) => string;
  onRemove: (clip: ClipItem) => void;
}) {
  if (items.length === 0) {
    return <EmptyState title={emptyTitle} text={emptyText} />;
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
      {items.map((clip) => (
        <div key={clip.id} className="relative group/wrap">
          <ClipCard clip={clip} />
          <button
            type="button"
            onClick={() => onRemove(clip)}
            aria-label={removeLabel(clip)}
            className="absolute top-3.5 right-3.5 z-10 w-7 h-7 rounded-lg bg-[#050811]/80 border border-white/20 text-[#dbeafe] hover:text-rose-200 hover:border-rose-300/40 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover/wrap:opacity-100 focus:opacity-100 transition-opacity"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="glass-panel rounded-3xl py-12 px-6 text-center max-w-xl mx-auto space-y-3">
      <h2 className="font-serif text-3xl text-[#f4f7fb]">{title}</h2>
      <p className="text-sm text-[#9db0cb] leading-relaxed">{text}</p>
      <div className="pt-2">
        <Link
          to="/catalogo"
          className="inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl hover:bg-white transition-colors"
        >
          Explorar catálogo
        </Link>
      </div>
    </div>
  );
}
